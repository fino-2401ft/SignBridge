import { useCallback, useEffect, useRef, useState } from 'react';
import type { Audio } from 'expo-av';
import type { BridgeMessage, DeafSignMessage, HearingReplyMessage } from '../types/bridge.types';
import { useSignsList } from './useDictionary';
import { naturalizeAslGloss, translateToAslSequence } from '../services/bridgeAi.service';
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
export function useLiveBridge(active: boolean, live: boolean) {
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
  const id = () => String(++serial.current);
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

  async function sendSigned(words: string[]) {
    if (!words.length || micLock.current || partner) return;
    const epoch = session.current;
    const voice = ++voiceTurn.current;
    const messageId = id();
    setMessages((prev) => [
      ...prev,
      {
        id: messageId,
        sender: 'deaf_sign',
        rawGloss: words,
        naturalEnglish: words.join(' '),
        createdAt: Date.now(),
        provider: 'offline_fallback',
      },
    ]);
    const natural = await naturalizeAslGloss(words);
    if (session.current !== epoch) return;
    updateSigned(messageId, natural);
    if (voice !== voiceTurn.current) return;
    updateSigned(messageId, { voiceStatus: 'Preparing voice...' });
    const result = await speakTextWithGeminiTts(natural.naturalEnglish);
    if (session.current === epoch)
      updateSigned(messageId, { audioUri: result.audioUri, voiceStatus: result.reason });
  }

  async function translate(input: ReplyInput, epoch: number) {
    const sequence = await translateToAslSequence(input, signs);
    if (session.current !== epoch) return;
    const message: HearingReplyMessage = {
      ...sequence,
      id: id(),
      createdAt: Date.now(),
      sender: 'hearing_reply',
      inputKind: input.kind === 'audio' ? 'voice' : 'text',
    };
    setMessages((prev) => [...prev, message]);
    if (input.kind === 'text') setDraft((value) => (value.trim() === input.text ? '' : value));
  }

  async function sendText() {
    if (replyLock.current || micLock.current || !draft.trim()) return;
    const epoch = session.current;
    replyLock.current = true;
    setBusy(true);
    setNotice('');
    try {
      await translate({ kind: 'text', text: draft.trim() }, epoch);
    } catch {
      if (epoch === session.current) setNotice('Could not translate. Please try again.');
    } finally {
      if (epoch === session.current) {
        replyLock.current = false;
        setBusy(false);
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
    try {
      const data = await stopVoiceRecordingToBase64(current);
      if (epoch === session.current) await translate({ kind: 'audio', ...data }, epoch);
    } catch {
      if (epoch === session.current)
        setNotice('Voice reply unavailable. Check your Gemini connection or type your reply.');
    } finally {
      if (epoch === session.current) {
        micLock.current = false;
        setMic('idle');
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
    } catch {
      if (epoch === session.current) {
        micLock.current = false;
        setMic('idle');
        setNotice('Microphone unavailable. Check permission or type your reply.');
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
  return {
    messages,
    draft,
    setDraft,
    sendText,
    sendSigned,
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
