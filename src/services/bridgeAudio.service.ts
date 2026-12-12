import { Audio } from 'expo-av';
import { Vibration } from 'react-native';
import { fromByteArray, toByteArray } from 'base64-js';

let activeSound: Audio.Sound | null = null;
let activeRecording: Audio.Recording | null = null;
let generation = 0;
let pending = Promise.resolve();
function exclusive<T>(task: () => Promise<T>): Promise<T> {
  const result = pending.then(task);
  pending = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
const playbackMode = { allowsRecordingIOS: false, playsInSilentModeIOS: true };

async function unloadSound() {
  const sound = activeSound;
  if (!sound) return;
  sound.setOnPlaybackStatusUpdate(null);
  await sound.unloadAsync();
  activeSound = null;
}
export function stopActiveAudioPlayback() {
  generation++;
  return exclusive(unloadSound);
}

export function startVoiceRecording(): Promise<Audio.Recording> {
  generation++;
  return exclusive(async () => {
    await unloadSound();
    if (activeRecording) throw new Error('Microphone already in use.');
    const permission = await Audio.requestPermissionsAsync();
    if (!permission.granted) throw new Error('Allow microphone access or type your reply.');
    try {
      await Audio.setAudioModeAsync({ ...playbackMode, allowsRecordingIOS: true });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      activeRecording = recording;
      return recording;
    } finally {
      if (!activeRecording) await Audio.setAudioModeAsync(playbackMode);
    }
  });
}

export function releaseRecording(recording: Audio.Recording) {
  return exclusive(async () => {
    if (recording !== activeRecording) return;
    try {
      await recording.stopAndUnloadAsync();
    } finally {
      activeRecording = null;
      await Audio.setAudioModeAsync(playbackMode);
    }
  });
}

async function readRecording(uri: string): Promise<string> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', uri);
    xhr.responseType = 'blob';
    xhr.timeout = 8000;
    xhr.onload = () =>
      xhr.response && (xhr.status === 0 || xhr.status === 200)
        ? resolve(xhr.response)
        : reject(new Error('Could not read recording.'));
    xhr.onerror = xhr.ontimeout = () => reject(new Error('Could not read recording.'));
    xhr.send();
  });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if ('close' in blob && typeof blob.close === 'function') blob.close();
    };
    reader.onload = () => {
      const data = typeof reader.result === 'string' ? reader.result.split(',')[1] : '';
      if (data) resolve(data);
      else reject(new Error('Empty recording.'));
    };
    reader.onerror = () => reject(new Error('Could not decode recording.'));
    reader.readAsDataURL(blob);
  });
}

export async function stopVoiceRecordingToBase64(recording: Audio.Recording) {
  await releaseRecording(recording);
  const uri = recording.getURI();
  if (!uri) throw new Error('No recording found.');
  return { base64: await readRecording(uri), mimeType: 'audio/mp4' };
}

export function parsePcmSampleRate(mimeType?: unknown): number {
  if (typeof mimeType !== 'string') return 24000;
  const match = mimeType.match(/rate=(\d+)/i);
  if (!match) return 24000;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed >= 8000 && parsed <= 48000 ? parsed : 24000;
}

export function pcmBase64ToWavDataUri(pcm: string, sampleRate = 24000): string {
  const samples = toByteArray(pcm);
  if (!samples.length || samples.length % 2) throw new Error('Invalid PCM audio.');
  const wav = new Uint8Array(44 + samples.length);
  const view = new DataView(wav.buffer);
  function tag(offset: number, value: string) {
    Array.from(value).forEach((c, i) => {
      wav[offset + i] = c.charCodeAt(0);
    });
  }
  tag(0, 'RIFF');
  view.setUint32(4, wav.length - 8, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, samples.length, true);
  wav.set(samples, 44);
  return 'data:audio/wav;base64,' + fromByteArray(wav);
}

function play(uri: string, ticket: number) {
  return exclusive(async () => {
    if (ticket !== generation || activeRecording) return;
    await unloadSound();
    const { sound } = await Audio.Sound.createAsync({ uri }, { shouldPlay: false });
    activeSound = sound;
    if (ticket !== generation) {
      await unloadSound();
      return;
    }
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish && activeSound === sound) {
        void exclusive(async () => {
          if (activeSound === sound) await unloadSound();
        }).catch(() => undefined);
      }
    });
    try {
      await sound.playAsync();
    } catch (error) {
      await unloadSound();
      throw error;
    }
  });
}

export function replayAudioUri(uri: string) {
  return play(uri, ++generation);
}

export async function speakTextWithGeminiTts(
  text: string,
): Promise<{ ok: boolean; audioUri?: string; reason?: string }> {
  const ticket = ++generation;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const key = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
    if (!key || key.startsWith('sk-or-')) throw new Error('Voice unavailable.');
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent',
      {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ parts: [{ text }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          },
        }),
      },
    );
    if (!res.ok) throw new Error('Voice unavailable.');
    const inlinePart = (await res.json()).candidates?.[0]?.content?.parts?.[0]?.inlineData;
    const pcm: unknown = inlinePart?.data;
    if (typeof pcm !== 'string') throw new Error('Empty audio.');
    const sampleRate = parsePcmSampleRate(inlinePart?.mimeType);
    const audioUri = pcmBase64ToWavDataUri(pcm, sampleRate);
    await play(audioUri, ticket);
    return { ok: true, audioUri };
  } catch {
    if (ticket === generation) Vibration.vibrate(40);
    return { ok: false, reason: 'Voice unavailable. Text is ready.' };
  } finally {
    clearTimeout(timeout);
  }
}
