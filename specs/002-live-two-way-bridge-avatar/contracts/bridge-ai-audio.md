# Contracts: Bridge AI, Audio Serialization & Offline Canvas Protocol

## 1. Gemini LLM Contracts (`src/services/bridgeAi.service.ts`)

- **Model Priority Order**: `['gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash']` (automatically skips HTTP `404`; supports OpenRouter `sk-or-*` text fallback).
- **`naturalizeAslGloss(words, { tone, recentTurns })`**:
  - **Input**: Last `3` conversation turns (`Signer:` / `Partner:`), `Tone: statement | question | negative`, and `ASL Gloss`.
  - **Expected JSON**: `{ "sentence": string }`.
  - **Offline Fallback**: `glossToOfflineEnglish(words, tone, recentTurns)` in `src/utils/aslToEnglishGrammar.ts`.
- **`translateToAslSequence(input, signs)`**:
  - **Input**: Text string or `.m4a` base64 audio (`mimeType: 'audio/mp4'`, max `10s`).
  - **Expected JSON**: `{ spokenEnglish, aslGloss, facialExpression, grammarNote, tokens: [{ gloss, signId, nmm }] }`.
  - **Token Resolution (`resolve`)**: Prefers bundled local `.mp4` → remote HTTPS video → 3-tier `AvatarSignMotion` → single-letter `asl_<ch>` fingerspelling fallback for uncatalogued ASCII words (`1..14` chars).

## 2. Audio Serialization & TTS Fallback Chain (`src/services/bridgeAudio.service.ts`)

- **Mutual Exclusion**: `exclusive(task)` chains all `Audio.Sound` and `Audio.Recording` calls sequentially; `generation` token invalidates superseded playback requests before `playAsync()`.
- **TTS Resolution Pipeline**:
  1. Check `ttsCache` Map (instant replay, FIFO max 30 entries).
  2. Require valid Gemini key presence (`key && !key.startsWith('sk-or-')`).
  3. Primary fast endpoint: `fetchFastMp3TtsDataUri(text)` (`data:audio/mpeg;base64,...`, `6s` timeout, ~`427 ms`).
  4. Fallback endpoint: `fetchGeminiTtsDataUri(text, key)` (`gemini-2.5-flash-preview-tts`, voice `Kore`, `12s` timeout) → PCM 16-bit LE (`parsePcmSampleRate`) wrapped into `data:audio/wav;base64,...` (`pcmBase64ToWavDataUri`).
  5. Offline / Failure behavior: `Vibration.vibrate(40)` and returns `{ ok: false, reason: 'Voice unavailable. Text is ready.' }`.

## 3. Isolated 2.5D Canvas WebView Protocol (`SignAvatarPlayer.tsx` ↔ `avatarCanvasHtml.ts`)

- **Sandbox**: `Content-Security-Policy: default-src 'none'`; `allowFileAccess={false}`; `mixedContentMode="never"`; URL guard allows only `about:blank` or `data:text/html`.
- **RN → WebView Commands (`injectJavaScript` on `window.avatar`)**:
  - `playSequence({ sequence, startIndex, speed, playing, showSkeleton, loop, zoom })`
  - `seekToken(index)`, `seekProgress(progress)`
  - `setSpeed(speed)`, `resume()`, `pause()`
  - `setSkeleton(boolean)`, `setLoop(boolean)`, `setZoom(boolean)`
- **WebView → RN Events (`window.ReactNativeWebView.postMessage`)**:
  - `{ type: 'TOKEN_CHANGE', index: number }`
  - `{ type: 'PROGRESS', progress: number }` (`0..1`)
  - `{ type: 'SEQUENCE_COMPLETE' }`
