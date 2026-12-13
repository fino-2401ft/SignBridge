import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Audio } from 'expo-av';
import type { BridgeMessage, DeafSignMessage, HearingReplyMessage } from '../types/bridge.types';
import type { SignTone } from '../utils/aslToEnglishGrammar';
import { glossToOfflineEnglish } from '../utils/aslToEnglishGrammar';
import { useSignsList } from './useDictionary';
import {
  type ConversationTurnContext,
  naturalizeAslGloss,
  translateToAslSequence,
} from '../services/bridgeAi.service';
import {
  releaseRecording,
  replayAudioUri,
  speakTextWithGeminiTts,
  startVoiceRecording,
  stopActiveAudioPlayback,
  stopVoiceRecordingToBase64,
} from '../services/bridgeAudio.service';

type Mic = 'idle' | 'starting' | 'recording' | 'processing';
type ReplyInput = Parameters<typeof translateToAslSequence>[0];
export function useLiveBridge(active: boolean, live = true, onReplyReady?: () => void) {
  const { signs } = useSignsList();
  const [messages, setMessages] = useState<BridgeMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [mic, setMic] = useState<Mic>('idle');
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [partner, setPartner] = useState<{ message: HearingReplyMessage; flipped: boolean } | null>(
    null,
  );
  const recording = useRef<Audio.Recording | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const session = useRef(0);
  const voiceTurn = useRef(0);
  const serial = useRef(0);
  const replyLock = useRef(false);
  const micLock = useRef(false);
  const messagesRef = useRef<BridgeMessage[]>(messages);
  messagesRef.current = messages;
  const id = () => String(++serial.current);

  const getRecentContext = useCallback((): ConversationTurnContext[] => {
    return messagesRef.current.slice(-3).map((m) => ({
      role: m.sender === 'deaf_sign' ? 'signer' : 'partner',
      text: m.sender === 'deaf_sign' ? m.naturalEnglish : m.spokenEnglish,
    }));
  }, []);

  const previewSignedSentence = useCallback(
    (words: readonly string[], tone: SignTone) =>
      naturalizeAslGloss(words, { tone, recentTurns: getRecentContext() }),
    [getRecentContext],
  );
  const clearTimer = () => {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
  };

  useEffect(() => {
    setBusy(false);
    setMic('idle');
    setPartner(null);
    setNotice('');
    setMessages((prev) =>
      prev.map((m) =>
        m.sender === 'deaf_sign' && m.voiceStatus === 'Preparing voice...'
          ? { ...m, voiceStatus: undefined }
          : m,
      ),
    );
    return () => {
      session.current++;
      voiceTurn.current++;
      replyLock.current = false;
      micLock.current = false;
      clearTimer();
      const old = recording.current;
      recording.current = null;
      if (old) void releaseRecording(old).catch(() => undefined);
      void stopActiveAudioPlayback().catch(() => undefined);
    };
  }, [active, live]);

  const updateSigned = (
    messageId: string,
    patch: Partial<Omit<DeafSignMessage, 'sender' | 'id'>>,
  ) =>
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId && m.sender === 'deaf_sign' ? { ...m, ...patch } : m)),
    );

  async function sendSigned(
    words: string[],
    options?: {
      tone?: SignTone;
      precomputed?: {
        naturalEnglish: string;
        provider: 'gemini' | 'openrouter' | 'offline_fallback';
      };
    },
  ) {
    if (!words.length || micLock.current || partner) return;
    const epoch = session.current;
    const voice = ++voiceTurn.current;
    const messageId = id();
    const tone: SignTone = options?.tone ?? 'statement';
    const initialSentence =
      options?.precomputed?.naturalEnglish || glossToOfflineEnglish(words, tone);
    setMessages((prev) => [
      ...prev,
      {
        id: messageId,
        sender: 'deaf_sign',
        rawGloss: words,
        naturalEnglish: initialSentence,
        createdAt: Date.now(),
        provider: options?.precomputed?.provider ?? 'offline_fallback',
      },
    ]);
    const natural =
      options?.precomputed && options.precomputed.provider !== 'offline_fallback'
        ? options.precomputed
        : await naturalizeAslGloss(words, { tone, recentTurns: getRecentContext() });
    if (session.current !== epoch) return;
    updateSigned(messageId, natural);
    if (voice !== voiceTurn.current) return;
    updateSigned(messageId, { voiceStatus: 'Preparing voice...' });
    const result = await speakTextWithGeminiTts(natural.naturalEnglish);
    if (session.current === epoch)
      updateSigned(messageId, { audioUri: result.audioUri, voiceStatus: result.reason });
  }

  async function translate(input: ReplyInput, epoch: number): Promise<HearingReplyMessage | null> {
    const sequence = await translateToAslSequence(input, signs);
    if (session.current !== epoch) return null;
    const message: HearingReplyMessage = {
      ...sequence,
      id: id(),
      createdAt: Date.now(),
      sender: 'hearing_reply',
      inputKind: input.kind === 'audio' ? 'voice' : 'text',
    };
    setMessages((prev) => [...prev, message]);
    if (input.kind === 'text') setDraft((value) => (value.trim() === input.text ? '' : value));
    return message;
  }

  async function sendText() {
    if (replyLock.current || micLock.current || !draft.trim()) return;
    const epoch = session.current;
    replyLock.current = true;
    setBusy(true);
    setNotice('');
    let created: HearingReplyMessage | null = null;
    try {
      created = await translate({ kind: 'text', text: draft.trim() }, epoch);
    } catch {
      if (epoch === session.current) setNotice('Could not translate. Please try again.');
    } finally {
      if (epoch === session.current) {
        replyLock.current = false;
        setBusy(false);
        if (created) {
          onReplyReady?.();
          openPartner(created, false);
        }
      }
    }
  }

  async function finishRecording() {
    const current = recording.current;
    if (!current) return;
    const epoch = session.current;
    recording.current = null;
    clearTimer();
    setMic('processing');
    let created: HearingReplyMessage | null = null;
    try {
      const data = await stopVoiceRecordingToBase64(current);
      if (epoch === session.current) created = await translate({ kind: 'audio', ...data }, epoch);
    } catch (err) {
      const detail = err instanceof Error && err.message ? err.message : '';
      console.warn('[useLiveBridge] finishRecording failed:', detail);
      if (epoch === session.current) {
        setNotice(
          detail && detail.length <= 90
            ? detail
            : 'Voice reply unavailable. Check your Gemini connection or type your reply.',
        );
      }
    } finally {
      if (epoch === session.current) {
        micLock.current = false;
        setMic('idle');
        if (created) {
          onReplyReady?.();
          openPartner(created, false);
        }
      }
    }
  }

  async function toggleMic() {
    if (recording.current) {
      await finishRecording();
      return;
    }
    if (micLock.current || replyLock.current || partner) return;
    const epoch = session.current;
    micLock.current = true;
    voiceTurn.current++;
    setMic('starting');
    setNotice('');
    setSeconds(0);
    try {
      const current = await startVoiceRecording();
      if (epoch !== session.current) {
        await releaseRecording(current);
        return;
      }
      recording.current = current;
      setMic('recording');
      const started = Date.now();
      timer.current = setInterval(() => {
        const elapsed = Math.min(10, Math.floor((Date.now() - started) / 1000));
        setSeconds(elapsed);
        if (elapsed === 10) void finishRecording();
      }, 100);
    } catch (err) {
      const detail = err instanceof Error && err.message ? err.message : '';
      console.warn('[useLiveBridge] toggleMic failed:', detail);
      if (epoch === session.current) {
        micLock.current = false;
        setMic('idle');
        setNotice(
          detail && detail.length <= 90
            ? detail
            : 'Microphone unavailable (another app may hold mic). Check permission or type.',
        );
      }
    }
  }

  const openPartner = useCallback((message: HearingReplyMessage, flipped: boolean) => {
    if (micLock.current) return;
    voiceTurn.current++;
    void stopActiveAudioPlayback().catch(() => undefined);
    setPartner({ message, flipped });
  }, []);
  function replay(uri: string) {
    if (micLock.current || partner) return;
    voiceTurn.current++;
    void replayAudioUri(uri).catch(() => setNotice('Audio playback unavailable.'));
  }
  const latestSignedMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const item = messages[i];
      if (item.sender === 'deaf_sign') return item;
    }
    return null;
  }, [messages]);

  return {
    messages,
    latestSignedMessage,
    draft,
    setDraft,
    sendText,
    sendSigned,
    previewSignedSentence,
    mic,
    seconds,
    toggleMic,
    busy,
    notice,
    partner,
    closePartner: () => setPartner(null),
    openPartner,
    replay,
  };
}
