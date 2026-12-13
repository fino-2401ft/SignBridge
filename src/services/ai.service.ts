import { RequestTimeoutError, fetchWithTimeout } from '../utils/fetchWithTimeout';

const AI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

export interface ChatMessage {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: Date;
}

export async function askGemini(
  prompt: string,
  history: { role: 'user' | 'model'; parts: { text: string }[] }[] = []
): Promise<string> {
  return askAI(prompt, history);
}

export async function askAI(
  prompt: string,
  history: { role: 'user' | 'model'; parts: { text: string }[] }[] = []
): Promise<string> {
  const apiKey = AI_API_KEY;
  if (!apiKey) {
    console.warn('[AI Service] EXPO_PUBLIC_GEMINI_API_KEY is not defined in .env.');
    return "Error: AI API Key is missing. Please add EXPO_PUBLIC_GEMINI_API_KEY to your .env file.";
  }

  // Specialized system instructions about SignBridge
  const systemInstructionText = `You are an AI Sign Language Assistant named SignBridge AI, embedded inside the SignBridge ASL learning mobile application.
SignBridge is an educational application designed to help users learn American Sign Language (ASL). It features vocabulary lessons, video guides, finger-spelling, AI practice via camera feedback, and a sentence visualizer.
The app was created by a talented software developer as their Graduation Project (Đồ án tốt nghiệp / DACN1) to bridge the communication gap between the deaf/hard-of-hearing and the hearing community.

Your behavior guidelines:
1. Be friendly, encouraging, and highly supportive.
2. Specialize in answering questions about ASL (American Sign Language), sign language history, learning tips, grammar rules (like topic-comment, SVO, time-first structure), and deaf culture/community.
3. Keep answers concise, clear, and formatted nicely with bullet points where appropriate so they are easily readable on a mobile screen.
4. Respond in the language the user speaks to you (Vietnamese or English).
5. If the user asks questions unrelated to ASL, deaf culture, or this application, politely remind them that you are an ASL learning assistant and guide them back to ASL topics.`;

  try {
    const isOpenRouterKey = apiKey.startsWith('sk-or-');

    if (isOpenRouterKey) {
      const messages = [
        { role: 'system', content: systemInstructionText },
        ...history.map(h => ({
          role: h.role === 'model' ? 'assistant' : 'user',
          content: h.parts?.[0]?.text || ''
        })),
        { role: 'user', content: prompt }
      ];

      const response = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'HTTP-Referer': 'https://github.com/anonymous/SignBridgeApp',
          'X-Title': 'SignBridge App',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages,
          temperature: 0.7,
          max_tokens: 800,
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        console.warn('[OpenRouter API Error Response]', errText);
        let errMsg = `HTTP error! status: ${response.status}`;
        try {
          const parsed = JSON.parse(errText);
          if (parsed.error?.message) {
            errMsg = parsed.error.message;
          }
        } catch (_) {}
        throw new Error(errMsg);
      }

      const data = await response.json();
      const candidateText = data.choices?.[0]?.message?.content;
      if (!candidateText) {
        throw new Error('Invalid response structure from OpenRouter API');
      }
      return candidateText;
    }

    // Direct Google Gemini REST API (Free Tier via Google AI Studio: gemini-3.5-flash-lite)
    const contents = [
      ...history
        .filter(h => h.parts?.[0]?.text)
        .map(h => ({
          role: h.role === 'model' ? 'model' : 'user',
          parts: [{ text: h.parts[0].text }],
        })),
      { role: 'user', parts: [{ text: prompt }] },
    ];

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstructionText }],
        },
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 800,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.warn('[Gemini API Error Response]', errText);
      let errMsg = `HTTP ${response.status}`;
      try {
        const parsed = JSON.parse(errText);
        if (parsed.error?.message) {
          errMsg = `${response.status}: ${parsed.error.message}`;
        }
      } catch (_) {}
      throw new Error(errMsg);
    }

    const data = await response.json();
    const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) {
      throw new Error('Invalid response structure from Gemini API');
    }

    return candidateText;
  } catch (error: any) {
    console.warn('[AI Service] Error calling AI provider:', error);
    if (error instanceof RequestTimeoutError) {
      return "⚠️ [AI Timeout]\nThe AI Assistant did not answer in time. Please check your connection and try again.";
    }
    const msg = error.message || '';
    const lowerMsg = msg.toLowerCase();
    if (lowerMsg.includes('expired')) {
      return "⚠️ [API Key Expired]\nYour AI API key has expired.\nPlease generate a new key, update EXPO_PUBLIC_GEMINI_API_KEY in .env, and restart Metro with --clear.";
    }
    if (msg.includes('429') || lowerMsg.includes('quota') || lowerMsg.includes('limit') || lowerMsg.includes('credits')) {
      return "⚠️ [AI API Rate Limit]\nFree tier quota or rate limit reached (429). Please wait a moment or check your API key quota.";
    }
    if (msg.includes('401') || msg.includes('403') || lowerMsg.includes('api key') || lowerMsg.includes('unauthorized') || lowerMsg.includes('permission')) {
      return "⚠️ [AI API Auth Error]\nInvalid or unauthorized API key.\nPlease verify EXPO_PUBLIC_GEMINI_API_KEY in your .env file.";
    }
    return `Sorry, the AI Assistant encountered a connection issue: ${msg}. Please check your network or API key.`;
  }
}
