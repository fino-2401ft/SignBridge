# Feature Specification: Live Two-Way Bridge, Offline ASL Grammar & Audio Pipeline

**Feature Branch**: `feat/signbridge-v2`  
**Created**: 2026-12-13  
**Status**: Implemented & Verified  
**Constitution**: [.specify/memory/constitution.md](../../.specify/memory/constitution.md)

## User Scenarios & Testing

### User Story 1 - Deaf Signer to Hearing Listener (Sign → Context-Aware English + Speech) (Priority: P1)

A Deaf signer performs ASL signs in front of the front or back camera inside the unified **Live Translator** screen (`TranslationScreen.tsx`), sees an immediate English sentence synthesis (`600 ms` preview cadence) with selectable grammatical tone (`Statement`, `Question ?`, `Negative`), and taps **Speak** to play clear synthesized speech aloud for the hearing conversation partner.

**Why this priority**: Transforms disconnected gloss recognition into fluid, grammatically accurate real-world communication — even in Airplane Mode via `aslToEnglishGrammar.ts`.

**Independent Test**: Sign `HELLO`, `MORNING`, `WATER`, `PLEASE` (or `HELLO`, `HOME`) in `TranslationScreen.tsx`, toggle tone (`Statement | Question ? | Negative`), tap `Speak`, and verify natural English generation and audio playback (plus offline fallback when offline).

**Acceptance Scenarios**:

1. **Given** offline recognized gloss tokens (`HELLO`, `HOME`), **When** `600 ms` elapses or the user switches tone (`Statement | Question ? | Negative`), **Then** `TranslationScreen.tsx` previews a complete English sentence immediately using `glossToOfflineEnglish` and refines via `naturalizeAslGloss`.
2. **Given** a recent hearing partner question in `ConversationTurnContext` (e.g., `"Do you want a hot drink or food?"`) and signer input `NO WATER`, **When** naturalized in `statement` tone, **Then** the bridge interprets the conversational decline contextually (`"No, just water, please."`) instead of `"I do not want water."`.
3. **Given** TTS playback via `speakTextWithGeminiTts`, **When** a valid key is configured, **Then** `fetchFastMp3TtsDataUri` plays MP3 audio in `< 600 ms` (`~427 ms` benchmarked) with automatic fallback to `gemini-2.5-flash-preview-tts` PCM-to-WAV, or triggers `40 ms` vibration and preserves readable text if offline/unavailable.

---

### User Story 2 - Hearing Listener to Deaf Signer (Voice/Text → ASL Video & Avatar Reply) (Priority: P1)

A hearing partner taps **Reply** inside `TranslationScreen.tsx`, types a message or records up to `10s` of voice audio (`expo-av` `.m4a`), sends it to Gemini multimodal translation (`translateToAslSequence`), and plays the synchronized ASL reply with **Flip 180°** Partner View and progressive word-by-word sentence highlighting.

**Why this priority**: Closes the two-way conversation loop cleanly on a single handheld phone without audio/camera hardware contention on Samsung OneUI.

**Independent Test**: Tap `Reply`, submit text or record speech (e.g., `"Wait a moment please. Do you want a hot drink or food?"`), inspect `SignSequencePlayer.tsx` token resolution (`Video` vs `Sign Avatar`), toggle `Flip 180°`, and confirm camera auto-resumes when the modal closes.

**Acceptance Scenarios**:

1. **Given** the `Reply` sheet is open, **When** voice recording or video playback is active, **Then** `useLiveBridge.ts` pauses camera capture cleanly and `exclusive()` + `generation` serialization prevent microphone/speaker race conditions.
2. **Given** a multi-sign hearing reply with mixed video availability, **When** rendered in `SignSequencePlayer.tsx`, **Then** bundled local `.mp4` clips (`62` signs) play seamlessly per token, falling back cleanly per-token to **Sign Avatar** (Spec `005`) or fingerspelling (`A–Z`) for uncatalogued proper nouns while highlighting `spokenEnglish` progressively.
3. **Given** ongoing conversation turns, **When** tapping the `History` pill, **Then** `BridgeConversationList.tsx` renders chronological `DeafSignMessage` and `HearingReplyMessage` bubbles with replay controls.

---

### User Story 3 - Deterministic Audio Queue, Offline Grammar Rules & Replay Integrity (Priority: P2)

Microphone recording (`startVoiceRecording`), TTS audio (`speakTextWithGeminiTts`, `replayAudioUri`), and modal dismissal synchronize strictly so rapid user actions never overlap audio streams, leak recordings, or stall future speech.

**Why this priority**: Prevents Expo AV / Android ExoPlayer hangs when users switch rapidly between recording a reply and playing TTS audio.

**Independent Test**: Run `node scripts/test-live-bridge.cjs` to exercise WAV packing (`pcmBase64ToWavDataUri`), sample-rate parsing (`parsePcmSampleRate`), offline grammar rules (`glossToOfflineEnglish`), and exclusive audio serialization.

**Acceptance Scenarios**:

1. **Given** overlapping speech or recording triggers, **When** routed through `exclusive(task)` and `generation` counters in `bridgeAudio.service.ts`, **Then** stale requests abort safely without throwing unhandled rejections.
2. **Given** Airplane Mode (`offline_fallback`), **When** `naturalizeAslGloss` or `speakTextWithGeminiTts` runs, **Then** `aslToEnglishGrammar.ts` produces grammatical English locally and audio failure produces `40 ms` haptic feedback cleanly.

---

### Edge Cases

- Rapid Play/Stop or closing `TranslationScreen` mid-playback: `stopActiveAudioPlayback` increments `generation` and unloads active `Audio.Sound`.
- Partner sentences containing filler conjunctions (`or`, `and`): `bridgeAi.service.ts` system prompt omits unnecessary conjunction tokens to prevent unnatural fingerspelling of `OR`.
- Hyphenated or punctuation-heavy user glosses (e.g., `thank-you`): token normalization strips separators before resolving `.mp4` videos and Avatar clips.

## Requirements

### Functional Requirements

- **FR-001**: `src/screens/TranslationScreen.tsx` and `src/hooks/useLiveBridge.ts` MUST unify live camera translation with Front/Back camera switching, `600 ms` grammar preview, `Statement | Question ? | Negative` tone bar, `Undo`, `Clear`, `Speak`, `Reply`, and `History` drawer.
- **FR-002**: `src/services/bridgeAi.service.ts` MUST implement `naturalizeAslGloss` and `translateToAslSequence` using Gemini cascade `['gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash']` + OpenRouter (`google/gemini-2.0-flash-001`) fallback + `aslToEnglishGrammar.ts` deterministic offline fallback.
- **FR-003**: `src/utils/aslToEnglishGrammar.ts` MUST handle Time-First ordering, WH/Yes-No questions (`Question ?`), negation (`Negative`), polite requests (`PLEASE`), and choice-declining responses (`NO <item>`).
- **FR-004**: `src/services/bridgeAudio.service.ts` MUST serialize all recording and playback calls via `exclusive()` + `generation` without adding `expo-speech` or `expo-file-system`.
- **FR-005**: `src/components/bridge/SignSequencePlayer.tsx` MUST support `Video` | `Sign Avatar` switching, `Flip 180°` rotation, and progressive karaoke highlighting over `spokenEnglish`.

### Key Entities

- **`DeafSignMessage` & `HearingReplyMessage`** (`src/types/bridge.types.ts`): Discriminated union `BridgeMessage` stored in conversation state.
- **`SequencerToken`**: Resolved token `{ gloss, signId, nmm, hasLocalVideo, hasRemoteVideo, remoteUri?, hasAvatarMotion, isFingerspelled, missingLetterChar? }`.
- **`SignTone`**: `'statement' | 'question' | 'negative'`.

## Success Criteria

### Measurable Outcomes

- **SC-001**: `8 / 8` unit tests in `scripts/test-live-bridge.cjs` pass covering WAV packing, mic/speaker serialization, token normalization, offline grammar synthesis, and avatar catalog alignment.
- **SC-002**: Primary Fast MP3 TTS resolves natural speech in `< 500 ms` (~`427 ms` benchmarked), falling back cleanly to Gemini PCM-to-WAV or `40 ms` haptic offline cue.
- **SC-003**: `npx tsc --noEmit` exits `0` with `0` forbidden `expo-speech` or `expo-file-system` native dependencies.
