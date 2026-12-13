# Tasks: Live Two-Way Bridge & 3-Tier Stylized 2.5D Sign Avatar

**Feature**: `002-live-two-way-bridge-avatar` | **Status**: All tasks verified complete against current `src/` and `assets/`.

## Phase 1: Live Two-Way Bridge Core (`TranslationScreen` + Audio + AI)

- [x] T001 Define union message, `NmmCue`, and `SequencerToken` types in `src/types/bridge.types.ts`.
- [x] T002 Implement `src/utils/aslToEnglishGrammar.ts` for offline Time-First, Topic-Comment, WH/Yes-No, polite, and choice-declining (`NO <item>`) English sentence synthesis.
- [x] T003 Implement `src/services/bridgeAi.service.ts` (`naturalizeAslGloss`, `translateToAslSequence`, `recentTurns` context, conjunction suppression, OpenRouter & offline fallback).
- [x] T004 Implement `src/services/bridgeAudio.service.ts` (`exclusive()` + `generation` serialization, `startVoiceRecording` / `stopVoiceRecordingToBase64`, Fast MP3 TTS primary, Gemini PCM→WAV fallback, `40 ms` vibration offline cue).
- [x] T005 Implement `src/hooks/useLiveBridge.ts` and unify `src/screens/TranslationScreen.tsx` (Front/Back camera switch, `600 ms` live preview, `Statement | Question ? | Negative` bar, `Undo`, `Clear`, `Speak`, `Reply`, `History` drawer).
- [x] T006 Implement `src/components/bridge/SignSequencePlayer.tsx` with `Video` | `Sign Avatar` mode switch, single-token Avatar fallback, `Flip 180°`, and Progressive Full-Sentence Karaoke Card.

## Phase 2: Offline Stylized 2.5D Sign Avatar & Studio Assets

- [x] T007 Implement `scripts/build_avatar_250.py` (`resting_elbow` fallback) and generate `assets/avatar/islr_avatar_250.json`.
- [x] T008 Implement `scripts/build_video_avatar_extras.py` and generate `assets/avatar/video_avatar_extras.json` (39 non-ISLR signs).
- [x] T009 Implement `scripts/build_demo_studio_avatar.py` and generate `assets/avatar/demo_studio_avatar.json` (23 trimmed 36-keyframe studio signs).
- [x] T010 Implement `src/data/avatarMotionCatalog.ts` merging all 3 tiers (`hasAvatarSign`, `hasStudioAvatarSign`, `buildAvatarSequence`).
- [x] T011 Implement `src/components/avatar/avatarCanvasHtml.ts` (offline CSP `default-src 'none'`, Catmull-Rom splines, `stabilizeClip`, wrist-anchored forearms, `0.25x–1.0x`, `Loop`, `Zoom 1.35x`, scrubber, color-coded `Skeleton` + motion ribbon) and `SignAvatarPlayer.tsx`.
- [x] T012 Expand local `.mp4` videos and `.jpg` thumbnails to `62` signs (`src/utils/videoMap.ts`, `src/utils/signThumbMap.ts`).

## Phase 3: Automated Verification

- [x] T013 Pass `8 / 8` unit tests in `scripts/test-live-bridge.cjs` and `2 / 2` tests in `scripts/test_avatar_motion.py`.
