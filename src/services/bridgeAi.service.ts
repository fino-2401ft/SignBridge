import { getVideoAsset } from '../utils/videoMap';
import { parseSentenceToASLGloss } from '../utils/aslGrammarParser';
import type { Sign } from '../types/data.types';
import type { HearingReplyMessage, NmmCue, SequencerToken } from '../types/bridge.types';

type Input = { kind: 'text'; text: string } | { kind: 'audio'; base64: string; mimeType: string };
type Sequence = Omit<HearingReplyMessage, 'id' | 'sender' | 'createdAt' | 'inputKind'>;
const neutral: NmmCue = { eyebrows: 'neutral', headMovement: 'none', label: 'Neutral expression' };
const key = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
const models = ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-3.5-flash-lite'] as const;
const normalize = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}
function string(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

async function request(prompt: string, input: Input) {
  if (!key) throw new Error('Translation unavailable.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const options = { method: 'POST', signal: controller.signal };
  try {
    let raw = '';
    const router = key.startsWith('sk-or-');
    if (router) {
      if (input.kind !== 'text') throw new Error('Please type your reply.');
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        ...options,
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'google/gemini-2.0-flash-001',
          messages: [
            { role: 'system', content: prompt },
            { role: 'user', content: input.text },
          ],
          temperature: 0.2,
        }),
      });
      if (!res.ok) throw new Error('Translation unavailable.');
      raw = string((await res.json()).choices?.[0]?.message?.content);
    } else {
      const part =
        input.kind === 'text'
          ? { text: input.text }
          : { inlineData: { mimeType: input.mimeType, data: input.base64 } };
      for (const model of models) {
        const res = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
          {
            ...options,
            headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: prompt }] },
              contents: [{ role: 'user', parts: [part] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
            }),
          },
        );
        if (res.status === 404) continue;
        if (!res.ok) throw new Error('Translation unavailable.');
        raw = string((await res.json()).candidates?.[0]?.content?.parts?.[0]?.text);
        break;
      }
    }
    if (!raw) throw new Error('Translation unavailable.');
    const json: unknown = JSON.parse(raw.replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, ''));
    return { data: record(json), provider: router ? ('openrouter' as const) : ('gemini' as const) };
  } finally {
    clearTimeout(timeout);
  }
}

export async function naturalizeAslGloss(words: readonly string[]) {
  const text = words.join(' ');
  try {
    const { data, provider } = await request(
      'Convert ASL gloss into concise natural English. Preserve meaning. Return JSON {"sentence":"..."}.',
      { kind: 'text', text },
    );
    const naturalEnglish = string(data.sentence);
    if (!naturalEnglish) throw new Error('Empty sentence.');
    return { naturalEnglish, provider };
  } catch {
    return {
      naturalEnglish: text.charAt(0).toUpperCase() + text.slice(1),
      provider: 'offline_fallback' as const,
    };
  }
}

function cue(value: unknown): NmmCue {
  const { eyebrows, headMovement, label } = record(value);
  return {
    eyebrows: eyebrows === 'raised' || eyebrows === 'furrowed' ? eyebrows : 'neutral',
    headMovement:
      headMovement === 'nod' || headMovement === 'tilt' || headMovement === 'shake'
        ? headMovement
        : 'none',
    label: string(label) || neutral.label,
  };
}

function resolve(gloss: string, id: string, nmm: NmmCue, signs: readonly Sign[]): SequencerToken[] {
  const sign = signs.find((s) => normalize(s.id) === id || normalize(s.title) === id);
  const localId = [id, normalize(sign?.title || gloss), sign?.id || id].find((k) =>
    getVideoAsset(k),
  );
  const remoteUri =
    sign?.videoURL && /^https?:\/\//i.test(sign.videoURL) ? sign.videoURL : undefined;
  const token = {
    gloss,
    signId: localId || id,
    nmm,
    hasLocalVideo: Boolean(localId),
    hasRemoteVideo: Boolean(remoteUri),
    remoteUri,
    hasAvatarMotion: false,
    isFingerspelled: false,
  };
  if (localId || remoteUri || !/^[a-z]{1,14}$/.test(id)) return [token];
  return Array.from(id, (ch) => {
    const signId = 'asl_' + ch;
    const hasLocalVideo = Boolean(getVideoAsset(signId));
    return {
      ...token,
      signId,
      gloss: ch.toUpperCase(),
      hasLocalVideo,
      isFingerspelled: true,
      missingLetterChar: hasLocalVideo ? undefined : ch.toUpperCase(),
    };
  });
}

export async function translateToAslSequence(
  input: Input,
  signs: readonly Sign[],
): Promise<Sequence> {
  try {
    const prompt =
      'Translate English or Vietnamese to ASL. Transcribe speech in English. Return only JSON with spokenEnglish, aslGloss, facialExpression, grammarNote, tokens:[{gloss,signId,nmm:{eyebrows:neutral|raised|furrowed,headMovement:none|nod|shake|tilt,label}}]. All descriptions in English. Use these IDs where accurate: ' +
      signs.map((s) => s.id).join(', ');
    const { data, provider } = await request(prompt, input);
    const tokens = Array.isArray(data.tokens)
      ? data.tokens.flatMap((item) => {
          const obj = record(item);
          const gloss = string(obj.gloss).toUpperCase();
          return gloss
            ? resolve(gloss, normalize(string(obj.signId) || gloss), cue(obj.nmm), signs)
            : [];
        })
      : [];
    const spokenEnglish = input.kind === 'text' ? input.text : string(data.spokenEnglish);
    if (!tokens.length || !spokenEnglish) throw new Error('Empty translation.');
    return {
      spokenEnglish,
      aslGloss: string(data.aslGloss) || tokens.map((t) => t.gloss).join(' '),
      tokens,
      provider,
      facialExpression: string(data.facialExpression),
      grammarNote: string(data.grammarNote),
    };
  } catch {
    if (input.kind === 'audio')
      throw new Error('Voice translation requires a connected Gemini key. Please type your reply.');
    const { parsedGloss } = parseSentenceToASLGloss(input.text, [...signs]);
    return {
      spokenEnglish: input.text,
      provider: 'offline_fallback',
      aslGloss: parsedGloss.join(' ').toUpperCase(),
      tokens: parsedGloss.flatMap((word) =>
        resolve(word.toUpperCase(), normalize(word), neutral, signs),
      ),
      grammarNote: 'Offline English gloss',
      facialExpression: '',
    };
  }
}
