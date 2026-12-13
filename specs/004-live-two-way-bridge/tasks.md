# Tasks: Live Two-Way Bridge, Offline ASL Grammar & Audio Pipeline

**Feature**: `004-live-two-way-bridge` | **Status**: All tasks verified complete against current `src/`.

## Phase 1: Types, Grammar Engine & Multimodal Services

- [x] T001 Define `BridgeMessage` (`DeafSignMessage | HearingReplyMessage`), `NmmCue`, `SequencerToken`, and `BridgePlaybackSpeed` in `src/types/bridge.types.ts`.
- [x] T002 Implement `src/utils/aslToEnglishGrammar.ts` (`glossToOfflineEnglish` + `SignTone`) supporting Time-First, Topic-Comment, WH/Yes-No questions, polite phrasing, and context-aware decline rules (`NO <item>`).
- [x] T003 Implement `src/services/bridgeAi.service.ts` (`naturalizeAslGloss`, `translateToAslSequence`, `recentTurns` context, conjunction suppression, OpenRouter & offline fallback).
- [x] T004 Implement `src/services/bridgeAudio.service.ts` (`exclusive()` + `generation` locking, `startVoiceRecording`/`stopVoiceRecordingToBase64`, Fast MP3 TTS primary, Gemini PCM→WAV fallback, `40 ms` vibration cue).

## Phase 2: Unified Bridge UI & Partner Playback

- [x] T005 Implement `src/hooks/useLiveBridge.ts` and unify `src/screens/TranslationScreen.tsx` (Front/Back camera toggle, `600 ms` grammar preview, `Statement | Question ? | Negative` tone bar, `Undo`, `Clear`, `Speak`, `Reply`, `History` badge).
- [x] T006 Implement `src/components/bridge/BridgeConversationList.tsx` and `src/components/bridge/SignSequencePlayer.tsx` (`Video` | `Sign Avatar` switcher, single-token Avatar fallback, `Flip 180°`, and Progressive Full-Sentence Karaoke Card).

## Phase 3: Automated Verification

- [x] T007 Pass `8 / 8` unit tests in `scripts/test-live-bridge.cjs` validating WAV header generation, audio serialization, offline grammar, and token lookup.
