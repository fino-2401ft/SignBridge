# Contracts: Bridge AI & Audio Serialization (`004-live-two-way-bridge`)

## 1. Gemini LLM Contracts (`src/services/bridgeAi.service.ts`)

- **Model Cascade**: `['gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash']` (skips HTTP `404`; supports OpenRouter `sk-or-*` via `google/gemini-2.0-flash-001` fallback).
- **`naturalizeAslGloss(words, options)`**:
  - **Input**: Last `3` conversation turns (`ConversationTurnContext[]`), `SignTone` (`statement | question | negative`), and `rawGloss` word array.
  - **Expected JSON**: `{ "sentence": string }`.
  - **Offline Fallback**: `glossToOfflineEnglish(words, tone, recentTurns)` in `src/utils/aslToEnglishGrammar.ts`.
- **`translateToAslSequence(input, signs)`**:
  - **Input**: Text string or recorded `.m4a` base64 audio (`mimeType: 'audio/mp4'`, max `10s`).
  - **Expected JSON**: `{ spokenEnglish, aslGloss, facialExpression, grammarNote, tokens: [{ gloss, signId, nmm }] }`.
  - **Token Resolution**: Bundled local `.mp4` (`videoMap.ts`) → HTTPS `videoURL` → `AvatarSignMotion` (Spec `005`) → single-letter `asl_<ch>` fingerspelling fallback for uncatalogued ASCII words (`1..14` chars).

## 2. Audio Serialization & TTS Fallback Chain (`src/services/bridgeAudio.service.ts`)

- **Mutual Exclusion**: `exclusive(task)` serializes all `Audio.Sound` and `Audio.Recording` lifecycle operations; `generation` token invalidates superseded speech requests prior to `playAsync()`.
- **TTS Resolution Pipeline**:
  1. Check `ttsCache` Map (instant replay, max `30` entries).
  2. Verify non-OpenRouter Gemini key availability (`key && !key.startsWith('sk-or-')`).
  3. Primary low-latency endpoint: `fetchFastMp3TtsDataUri(text)` (`translate.google.com/translate_tts`, `6s` timeout, ~`427 ms`).
  4. Secondary Gemini TTS endpoint: `fetchGeminiTtsDataUri(text, key)` (`gemini-2.5-flash-preview-tts`, voice `Kore`, `12s` timeout) → wraps PCM 16-bit LE (`parsePcmSampleRate`) into RIFF WAV (`pcmBase64ToWavDataUri`).
  5. Offline / Failure behavior: `Vibration.vibrate(40)` and returns `{ ok: false, reason: 'Voice unavailable. Text is ready.' }` while preserving generated text.
