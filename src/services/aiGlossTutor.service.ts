import { fetchWithTimeout } from '../utils/fetchWithTimeout';

export interface GlossTutorToken {
  gloss: string;
  signId: string;
  available: boolean;
}

export interface GlossTutorResult {
  aslGloss: string;
  tokens: GlossTutorToken[];
  facialExpression: string;
  grammarNote: string;
  provider: 'gemini' | 'openrouter';
}

export type GlossTutorResponse =
  | { ok: true; result: GlossTutorResult }
  | { ok: false; error: string; isOffline: boolean };

const AI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
// Each model in the cascade gets its own fetchWithTimeout deadline (18 s).
const GEMINI_MODELS = ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-3.5-flash-lite'] as const;

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function parseTutorJson(
  rawText: string,
  availableSet: ReadonlySet<string>,
  provider: 'gemini' | 'openrouter',
): GlossTutorResult {
  const cleaned = stripMarkdownFences(rawText);
  const jsonStart = cleaned.indexOf('{');
  const jsonEnd = cleaned.lastIndexOf('}');
  const slice =
    jsonStart >= 0 && jsonEnd > jsonStart ? cleaned.slice(jsonStart, jsonEnd + 1) : cleaned;

  const parsed = JSON.parse(slice) as {
    aslGloss?: unknown;
    tokens?: unknown;
    facialExpression?: unknown;
    grammarNote?: unknown;
  };

  const rawTokens = Array.isArray(parsed.tokens) ? parsed.tokens : [];
  const tokens: GlossTutorToken[] = rawTokens
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const gloss = typeof obj.gloss === 'string' ? obj.gloss.trim().toUpperCase() : '';
      if (!gloss) return null;
      const rawSignId =
        typeof obj.signId === 'string' ? obj.signId.trim().toLowerCase() : gloss.toLowerCase();
      const signId = rawSignId.replace(/\s+/g, '');
      const available = availableSet.has(signId);
      return { gloss, signId, available };
    })
    .filter((t): t is GlossTutorToken => t !== null);

  const aslGloss =
    typeof parsed.aslGloss === 'string' && parsed.aslGloss.trim()
      ? parsed.aslGloss.trim().toUpperCase()
      : tokens.map((t) => t.gloss).join(' ');

  if (!aslGloss) {
    throw new Error('AI Tutor returned an empty ASL Gloss translation.');
  }

  return {
    aslGloss,
    tokens,
    facialExpression:
      typeof parsed.facialExpression === 'string' && parsed.facialExpression.trim()
        ? parsed.facialExpression.trim()
        : 'Maintain natural eye contact and match your facial tone to the message.',
    grammarNote:
      typeof parsed.grammarNote === 'string' && parsed.grammarNote.trim()
        ? parsed.grammarNote.trim()
        : 'ASL uses concise Topic-Comment order and omits linking verbs such as is/am/are.',
    provider,
  };
}

function buildSystemPrompt(availableSignIds: readonly string[]): string {
  const sampleIds = availableSignIds.slice(0, 85).join(', ');
  return `You are an American Sign Language (ASL) linguistics tutor inside SignBridge.
Convert the learner's English or Vietnamese sentence into natural ASL Gloss and provide concise English coaching.

Available sign IDs in the SignBridge library:
[${sampleIds}]

Rules:
1. Return ONLY raw JSON matching this exact schema (no markdown fences, no commentary):
{
  "aslGloss": "MORNING, WATER PLEASE",
  "tokens": [
    { "gloss": "MORNING", "signId": "morning", "available": true }
  ],
  "facialExpression": "Raise eyebrows politely; warm nod on PLEASE.",
  "grammarNote": "ASL drops filler words and places time markers first."
}
2. All explanations ("facialExpression", "grammarNote") MUST be written in clear, concise English even if the user input is Vietnamese.
3. Map each gloss token's "signId" to a lowercase library ID when possible, setting "available": true only if it is in the provided list.`;
}

export async function translateToAslGloss(
  inputText: string,
  availableSignIds: readonly string[],
): Promise<GlossTutorResponse> {
  const prompt = inputText.trim();
  if (!prompt) {
    return {
      ok: false,
      error: 'Enter an English or Vietnamese phrase to translate into ASL Gloss.',
      isOffline: false,
    };
  }

  const apiKey = AI_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      error: 'AI API key is missing. Add EXPO_PUBLIC_GEMINI_API_KEY to .env to enable AI Gloss Tutor.',
      isOffline: false,
    };
  }

  const availableSet = new Set(availableSignIds.map((id) => id.toLowerCase()));
  const systemPrompt = buildSystemPrompt(availableSignIds);

  try {
    if (apiKey.startsWith('sk-or-')) {
      const response = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          'HTTP-Referer': 'https://github.com/anonymous/SignBridgeApp',
          'X-Title': 'SignBridge AI Gloss Tutor',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.0-flash-001',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt },
          ],
          temperature: 0.2,
          max_tokens: 450,
        }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const text = data.choices?.[0]?.message?.content;
      if (!text) {
        throw new Error('Empty response from OpenRouter');
      }
      return {
        ok: true,
        result: parseTutorJson(text, availableSet, 'openrouter'),
      };
    }

    let lastStatusError = 'Gemini request failed';
    for (const modelName of GEMINI_MODELS) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetchWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 450,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (response.status === 404) {
        lastStatusError = `Model ${modelName} unavailable (404)`;
        continue;
      }

      if (!response.ok) {
        const bodyText = await response.text();
        throw new Error(`HTTP ${response.status}: ${bodyText.slice(0, 120)}`);
      }

      const data = (await response.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error('Empty candidate response from Gemini.');
      }

      return {
        ok: true,
        result: parseTutorJson(text, availableSet, 'gemini'),
      };
    }

    throw new Error(lastStatusError);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const lower = message.toLowerCase();
    const isOffline =
      lower.includes('network request failed') ||
      lower.includes('failed to fetch') ||
      lower.includes('timed out') ||
      lower.includes('network');

    return {
      ok: false,
      isOffline,
      error: isOffline
        ? 'You appear to be offline. Reconnect to the internet to use AI Gloss Tutor, or continue practicing scenarios offline.'
        : `AI Gloss Tutor could not process that request (${message}).`,
    };
  }
}

