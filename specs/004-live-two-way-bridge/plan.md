# Implementation Plan: Live Two-Way Bridge, Offline ASL Grammar & Audio Pipeline

**Branch**: `feat/signbridge-v2` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

## Summary

Deliver a unified two-way Deaf ↔ Hearing translation experience inside `TranslationScreen.tsx` powered by on-device ISLR recognition (`Spec 003`), deterministic offline ASL-to-English grammar (`aslToEnglishGrammar.ts`), context-aware Gemini multimodal services (`bridgeAi.service.ts`), serialized Fast MP3 + Gemini PCM-to-WAV audio playback & `.m4a` voice capture (`bridgeAudio.service.ts`), and `SignSequencePlayer.tsx` with `Flip 180°` Partner View and progressive karaoke subtitles.

## Technical Context

- **Language/Version**: TypeScript `5.9` (React Native `0.81.5`, Expo SDK `54`)
- **Primary Dependencies**: `expo-av@16.0.8`, `base64-js`, Google Gemini REST API (`gemini-3.5-flash-lite`, `2.5-flash`, `2.0-flash`, `2.5-flash-preview-tts`), OpenRouter (`google/gemini-2.0-flash-001`)
- **Storage**: In-memory session conversation history (`BridgeMessage[]`) and bounded `ttsCache` Map (`max 30` URIs)
- **Testing**: `node scripts/test-live-bridge.cjs` (8/8 unit tests), `npx tsc --noEmit`
- **Target Platform**: Android (`arm64-v8a` Samsung Galaxy S23 tested) with zero `expo-speech` or `expo-file-system` additions
- **Constraints**: Camera pauses automatically during `Reply` voice capture (`max 10s`) or sequence playback; `exclusive()` + `generation` audio safety

## Constitution Check

- **Principle I (Offline-First Edge AI)**: PASS — `aslToEnglishGrammar.ts` synthesizes grammatical English offline when Gemini is unreachable, while camera ISLR stays on-device.
- **Principle II (Camera Privacy-on-RAM)**: PASS — Only text glosses or explicit user-recorded `Reply` audio clips are transmitted to Gemini.
- **Principle III (Zero-Native-Breakage Audio)**: PASS — No `expo-speech` or `expo-file-system` native modules added; `pcmBase64ToWavDataUri` builds standard RIFF/WAV URIs in pure TS.
- **Principle VI (Automated Verification Gate)**: PASS — `8/8` tests in `scripts/test-live-bridge.cjs` verify core grammar, AI fallback, and audio invariants.

## Project Structure

### Documentation (this feature)

```text
specs/004-live-two-way-bridge/
├── spec.md
├── plan.md
├── data-model.md
├── tasks.md
├── contracts/
│   └── bridge-ai-audio.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
scripts/
└── test-live-bridge.cjs               # 8 Node tests for WAV packing, mic/speaker serialization & grammar

src/
├── types/bridge.types.ts              # DeafSignMessage, HearingReplyMessage, SequencerToken, NmmCue
├── utils/aslToEnglishGrammar.ts       # glossToOfflineEnglish & SignTone ('statement' | 'question' | 'negative')
├── services/
│   ├── bridgeAi.service.ts            # naturalizeAslGloss & translateToAslSequence
│   └── bridgeAudio.service.ts         # exclusive() queue, voice .m4a capture, Fast MP3 & Gemini WAV TTS
├── hooks/
│   └── useLiveBridge.ts               # Conversation state, Front/Back cam coordination, reply lifecycle
├── components/bridge/
│   ├── BridgeConversationList.tsx     # Chronological two-way chat bubbles modal/drawer
│   └── SignSequencePlayer.tsx         # Synchronized Video | Sign Avatar player + Flip 180° + Karaoke
└── screens/
    └── TranslationScreen.tsx          # Unified Live Translator screen
```
