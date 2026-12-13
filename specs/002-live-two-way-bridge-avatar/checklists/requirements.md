# Specification Quality Checklist: Live Two-Way Bridge & 2.5D Sign Avatar

**Purpose**: Validate completeness and codebase alignment for `002-live-two-way-bridge-avatar`  
**Verified**: 2026-12-13

## Content Quality

- [x] User stories cover Deaf → Hearing (`Speak`) and Hearing → Deaf (`Reply`) plus 2.5D Avatar study
- [x] Accurately describes WebView HTML5 2D Canvas 2.5D rendering (not mislabeled as WebGL)
- [x] Contracts capture Fast MP3 TTS (`~427 ms`) + Gemini PCM→WAV fallback chain cleanly

## Codebase Parity Checks

- [x] `bridgeAudio.service.ts` implements `fetchFastMp3TtsDataUri`, `fetchGeminiTtsDataUri`, `pcmBase64ToWavDataUri`, and `exclusive()`
- [x] `avatarMotionCatalog.ts` merges 39 extras, 250 ISLR, and 23 studio demo motions
- [x] `SignSequencePlayer.tsx` includes `Flip 180°`, per-token fallback, and Progressive Karaoke Highlighting
- [x] `scripts/test-live-bridge.cjs` passes `8/8` and `scripts/test_avatar_motion.py` passes `2/2`
