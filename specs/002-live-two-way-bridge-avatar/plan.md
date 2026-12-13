# Implementation Plan: Live Two-Way Bridge & 2.5D Sign Avatar

**Branch**: `feat/signbridge-v2` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

## Summary

Build an end-to-end two-way Deaf ↔ Hearing communication screen (`TranslationScreen.tsx`) combining offline on-device ISLR gesture detection, a context-aware ASL-to-English grammar engine (`aslToEnglishGrammar.ts`) + Gemini multimodal LLM, low-latency Fast MP3 / Gemini TTS audio synthesis (`bridgeAudio.service.ts`), `62` bundled local sign videos, and a stylized 2.5D HTML5 Canvas Sign Avatar (`avatarCanvasHtml.ts`) operating strictly offline inside an isolated WebView.

## Technical Context

- **Language/Version**: TypeScript `5.9` (React Native `0.81.5`, Expo SDK `54`), HTML5 Canvas JS (offline inline HTML), Python `3.11` (offline keyframe extraction)
- **Primary Dependencies**: `expo-av@16.0.8`, `react-native-webview@13.15.0`, `base64-js`, Google Gemini REST API (`gemini-3.5-flash-lite`, `2.5-flash`, `2.0-flash`, `2.5-flash-preview-tts`), MediaPipe Holistic + `pyarrow`/`pandas`/`numpy` (asset build scripts)
- **Storage**: 3 offline avatar JSON libraries (`assets/avatar/`), `62` `.mp4` videos (`assets/extracted_videos/`), `62` `.jpg` thumbs (`assets/sign_thumbs/`), in-memory `ttsCache` Map (up to 30 URIs)
- **Testing**: `node scripts/test-live-bridge.cjs` (8/8 tests), `python -m unittest scripts/test_avatar_motion.py` (2/2 tests), `npx tsc --noEmit`
- **Target Platform**: Android (`arm64-v8a` Samsung S23 tested) with zero `expo-speech` or `expo-file-system` native additions
- **Constraints**: Zero-Native-Breakage relative to `pre-live-bridge`; `Content-Security-Policy: default-src 'none'` inside WebView HTML; `max 10s` voice recording

## Constitution Check

- **Principle I (Offline-First Edge AI)**: PASS — Sign recognition, `aslToEnglishGrammar.ts`, 62 local `.mp4` videos, and 2.5D Sign Avatar all work offline.
- **Principle II (Camera Privacy-on-RAM)**: PASS — only text glosses or user-initiated `Reply` voice recordings are sent to Gemini; camera frames never leave the device.
- **Principle IV (Stylized 2.5D CSP-Offline Avatar)**: PASS — `avatarCanvasHtml.ts` enforces `default-src 'none'` and blocks external navigation in `onShouldStartLoadWithRequest`.
- **Principle VI (Automated Verification Gate)**: PASS — `8/8` JS tests and `2/2` Python tests enforce contract guarantees.

## Project Structure

### Documentation (this feature)

```text
specs/002-live-two-way-bridge-avatar/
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
assets/
├── avatar/
│   ├── islr_avatar_250.json          # 250 ISLR signs x 18 keyframes (941,174 bytes)
│   ├── video_avatar_extras.json      # 39 non-ISLR local video signs (133,990 bytes)
│   └── demo_studio_avatar.json       # 23 trimmed 36-keyframe studio signs (220,449 bytes)
├── extracted_videos/                 # 62 local .mp4 reference videos
└── sign_thumbs/                      # 62 extracted .jpg video thumbnails

scripts/
├── build_avatar_250.py               # Extracts 250 parquet motion clips with resting_elbow
├── build_video_avatar_extras.py      # Extracts isotropic landmarks from non-ISLR videos
├── build_demo_studio_avatar.py       # Trims idle frames & bridges 14-frame occlusions (36 kf)
├── test_avatar_motion.py             # Python unittest for resting_elbow
└── test-live-bridge.cjs              # 8 Node tests for audio, AI fallbacks, avatar catalog & grammar

src/
├── types/bridge.types.ts
├── data/avatarMotionCatalog.ts
├── utils/
│   ├── aslToEnglishGrammar.ts
│   ├── aslGrammarParser.ts
│   ├── videoMap.ts
│   └── signThumbMap.ts
├── services/
│   ├── bridgeAi.service.ts
│   └── bridgeAudio.service.ts
├── hooks/useLiveBridge.ts
├── components/
│   ├── avatar/
│   │   ├── avatarCanvasHtml.ts
│   │   └── SignAvatarPlayer.tsx
│   ├── bridge/
│   │   ├── BridgeConversationList.tsx
│   │   └── SignSequencePlayer.tsx
│   └── ui/
│       └── VideoModal.tsx
└── screens/
    └── TranslationScreen.tsx
```
