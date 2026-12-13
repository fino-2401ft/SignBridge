import { getVideoAsset } from '../utils/videoMap';
import { AVATAR_SIGN_LABELS, hasAvatarSign } from '../data/avatarMotionCatalog';
import { parseSentenceToASLGloss } from '../utils/aslGrammarParser';
import { glossToOfflineEnglish, type SignTone } from '../utils/aslToEnglishGrammar';
import type { Sign } from '../types/data.types';
import type { HearingReplyMessage, NmmCue, SequencerToken } from '../types/bridge.types';

export interface ConversationTurnContext {
  role: 'signer' | 'partner';
  text: string;
}

export interface NaturalizeOptions {
  tone?: SignTone;
  recentTurns?: readonly ConversationTurnContext[];
}

type Input = { kind: 'text'; text: string } | { kind: 'audio'; base64: string; mimeType: string };
type Sequence = Omit<HearingReplyMessage, 'id' | 'sender' | 'createdAt' | 'inputKind'>;
const neutral: NmmCue = { eyebrows: 'neutral', headMovement: 'none', label: 'Neutral expression' };
const key = (process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '').trim();
const models = ['gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash'] as const;
const DEMO_PRIORITY_IDS = [
  'hello',
  'morning',
  'water',
  'please',
  'wait',
  'hot',
  'drink',
  'food',
  'give',
  'yes',
  'no',
  'thankyou',
  'home',
  'go',
  'hungry',
  'sleep',
  'tomorrow',
  'night',
  'bye',
  'like',
  'red',
  'blue',
  'green',
] as const;
const normalize = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
function record(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}
function string(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

async function request(prompt: string, input: Input) {
  if (!key) throw new Error('Gemini API key is missing.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), input.kind === 'audio' ? 30000 : 18000);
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
      if (!res.ok) throw new Error(`Translation unavailable (HTTP ${res.status}).`);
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
        if (!res.ok) {
          const errBody = await res.text().catch(() => '');
          console.warn('[BridgeAI] Gemini HTTP error:', model, res.status, errBody.slice(0, 180));
          throw new Error(`Gemini error (HTTP ${res.status}).`);
        }
        raw = string((await res.json()).candidates?.[0]?.content?.parts?.[0]?.text);
        break;
      }
    }
    if (!raw) throw new Error('Empty AI response.');
    const json: unknown = JSON.parse(raw.replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, ''));
    return { data: record(json), provider: router ? ('openrouter' as const) : ('gemini' as const) };
  } finally {
    clearTimeout(timeout);
  }
}

export async function naturalizeAslGloss(
  words: readonly string[],
  options?: NaturalizeOptions,
) {
  const tone: SignTone = options?.tone ?? 'statement';
  const recentTurns = (options?.recentTurns ?? []).slice(-3).filter((t) => t.text.trim().length > 0);
  const glossText = words.join(' ');
  const contextLines = recentTurns.map(
    (t) => `${t.role === 'partner' ? 'Partner' : 'Signer'}: ${t.text.trim()}`,
  );
  const userInput = [
    contextLines.length ? `Recent conversation:\n${contextLines.join('\n')}` : '',
    `Tone: ${tone}`,
    `ASL Gloss: ${glossText}`,
  ]
    .filter(Boolean)
    .join('\n');

  const prompt =
    'You are translating isolated American Sign Language (ASL) gloss tokens from a Deaf signer into ONE concise, natural, grammatically complete English sentence. ' +
    'Account for ASL Time-First order (e.g. TOMORROW MORNING), Topic-Comment structure, omitted subjects/articles/prepositions/linking verbs (e.g., "HELLO HOME" without a verb means "Hello, I am going home."), the requested Tone (statement, question, or negative), and the recent conversation context if present. ' +
    'CRITICAL ASL DISCOURSE RULE: When Tone is "statement" and the Partner recently asked an offering or choice question (e.g., "Do you want a hot drink or food?"), a leading NO followed by a noun/preference (e.g., "NO WATER") declines the partner\'s offer and selects that preference instead — translate naturally as "No, just some water, please." or "No thanks, just water is fine." Only translate "NO <item>" as "I do not want <item>" when Tone is "negative" or no alternative offer was made. ' +
    'Preserve the exact intended meaning without inventing unrelated facts. Return ONLY JSON {"sentence":"..."}.';

  try {
    const { data, provider } = await request(prompt, { kind: 'text', text: userInput });
    const naturalEnglish = string(data.sentence);
    if (!naturalEnglish) throw new Error('Empty sentence.');
    return { naturalEnglish, provider };
  } catch {
    return {
      naturalEnglish: glossToOfflineEnglish(words, tone, recentTurns),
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
    hasAvatarMotion: hasAvatarSign(localId || id) || hasAvatarSign(gloss),
    isFingerspelled: false,
  };
  if (localId || remoteUri || token.hasAvatarMotion || !/^[a-z]{1,14}$/.test(id)) return [token];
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
    const canonicalIds = Array.from(
      new Set([...DEMO_PRIORITY_IDS, ...signs.map((s) => s.id), ...AVATAR_SIGN_LABELS]),
    );
    const prompt =
      'Translate English or Vietnamese to concise ASL Gloss. If input is audio, transcribe what was spoken into spokenEnglish first. ' +
      'Follow real ASL grammar by dropping filler English conjunctions/pronouns/articles/auxiliaries (do, are, is, a, the, or, and, just, moment, anything, else) when implied (using shoulder-shift / brow raise rather than fingerspelling OR), and ONLY choose IDs from this Studio Video + Avatar library whenever possible (for example: "Wait a moment please. Do you want a hot drink or food?" -> tokens WAIT, PLEASE, HOT, DRINK, FOOD; "Hungry? Food or sleep home?" -> tokens HUNGRY, FOOD, SLEEP, HOME): ' +
      canonicalIds.join(', ') +
      '. Return ONLY JSON {"spokenEnglish":"...","aslGloss":"...","facialExpression":"...","grammarNote":"...","tokens":[{"gloss":"WAIT","signId":"wait","nmm":{"eyebrows":"neutral|raised|furrowed","headMovement":"none|nod|shake|tilt","label":"..."}}]}. All descriptions in English.';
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
  } catch (err) {
    if (input.kind === 'audio') {
      const msg = err instanceof Error ? err.message : 'Voice translation failed.';
      console.warn('[BridgeAI] Voice translation error:', msg);
      throw new Error(`${msg} Try speaking clearly or type your reply.`);
    }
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
