# Feature Specification: Live Two-Way Bridge & 3-Tier Stylized 2.5D Sign Avatar

**Feature Branch**: `feat/signbridge-v2`  
**Created**: 2026-12-12  
**Status**: Implemented & Verified  
**Constitution**: [.specify/memory/constitution.md](../../.specify/memory/constitution.md)

## User Scenarios & Testing

### User Story 1 - Deaf Signer to Hearing Listener (Sign → Natural English + Speech) (Priority: P1)

A Deaf signer performs a sequence of ASL signs before the front or back camera on **Live Translator**, previews the grammatically complete English sentence in real time, selects tone (`Statement`, `Question ?`, `Negative`), and taps **Speak** to play clear audio aloud for the hearing partner.

**Why this priority**: Bridges real-world conversation directly on one device instead of outputting disconnected gloss fragments.

**Independent Test**: Sign `HELLO`, `MORNING`, `WATER`, `PLEASE` (or `HELLO`, `HOME`) in `TranslationScreen.tsx`, toggle tone pills, tap `Speak`, and confirm natural English generation and audio playback (plus offline fallback when offline).

**Acceptance Scenarios**:

1. **Given** offline recognized gloss tokens (`HELLO`, `HOME`), **When** `600 ms` elapses or the user switches tone (`Statement | Question ? | Negative`), **Then** `TranslationScreen.tsx` previews a complete English sentence immediately using `glossToOfflineEnglish` / `naturalizeAslGloss`.
2. **Given** a recent partner choice question in `recentTurns` (e.g., `"Do you want a hot drink or food?"`) and signer input `NO WATER`, **When** naturalized in `statement` tone, **Then** the bridge translates contextually as `"No, just some water, please."` rather than `"I do not want water."`.
3. **Given** TTS playback via `speakTextWithGeminiTts`, **When** a key is configured, **Then** `fetchFastMp3TtsDataUri` plays MP3 audio in `< 600 ms` with fallback to `gemini-2.5-flash-preview-tts` PCM-to-WAV, or vibrates `40 ms` and keeps readable text when unavailable.

---

### User Story 2 - Hearing Listener to Deaf Signer (Voice/Text → ASL Video & Avatar Reply) (Priority: P2)

A hearing partner taps **Reply**, types text or records up to `10s` of speech (`expo-av` `.m4a`), sends the reply, and plays a synchronized ASL video/avatar sequence with **Flip 180°** Partner View and progressive word-by-word sentence highlighting.

**Why this priority**: Completes the two-way loop cleanly without mic/camera contention on Samsung OneUI.

**Independent Test**: Tap `Reply`, submit a sentence (e.g., `"Wait a moment please. Do you want a hot drink or food?"`), inspect aligned video/avatar tokens, toggle `Flip 180°`, and confirm camera auto-resumes when closing the reply modal.

**Acceptance Scenarios**:

1. **Given** the `Reply` modal is opened, **When** voice recording or video playback runs, **Then** `useLiveBridge.ts` pauses camera capture cleanly and `exclusive()` + `generation` tokens prevent mic/speaker race conditions.
2. **Given** a hearing reply with mixed video availability, **When** rendered in `SignSequencePlayer.tsx`, **Then** bundled local `.mp4` videos (`62` signs) play automatically per token, falling back seamlessly to **Sign Avatar** for non-video tokens or fingerspelling (`A–Z`) only for uncatalogued proper nouns, while highlighting `spokenEnglish` words progressively.

---

### User Story 3 - Offline Stylized 2.5D Sign Avatar Catalog (Priority: P3)

Across both **Live Bridge** and **ASL Dictionary** (`VideoModal.tsx`), learners can switch to **Sign Avatar** to study smooth interpolated upper-body & finger signing offline at `0.25x–1.0x` speed, scrub any timeline position, toggle `Loop`, `Zoom 1.35x`, and color-coded hand `Skeleton` + motion ribbon trails.

**Why this priority**: Ensures all `250` ISLR classes and all `62` local video signs have interactive, slow-motion visual instruction offline.

**Independent Test**: Open any sign in `DictionaryScreen.tsx` -> `Sign Avatar`, switch speed to `0.25x`, drag the scrubber, toggle `Skeleton` and `Zoom`, and verify `PROGRESS` sync and offline rendering under `default-src 'none'`.

**Acceptance Scenarios**:

1. **Given** any sign in ISLR-250 or local videos, **When** queried via `getAvatarSignMotion`, **Then** `avatarMotionCatalog.ts` resolves across 3 tiers (`demo_studio_avatar.json` > `islr_avatar_250.json` > `video_avatar_extras.json`).
2. **Given** prolonged elbow occlusion during source clips, **When** compiled by `scripts/build_avatar_250.py`, **Then** `resting_elbow` smoothly eases missing elbows toward rest without velocity spikes (`scripts/test_avatar_motion.py`).

---

### Edge Cases

- Rapid Play/Stop or modal dismiss mid-audio: `generation` counter cancels stale TTS promises cleanly before playback starts.
- Multi-phrase partner replies containing `'or'`/`'and'` filler words: `bridgeAi.service.ts` prompt strips unnecessary conjunctions to prevent unnatural fingerspelling of `OR`.
- Missing local video for a single token in a multi-sign sequence: `SignSequencePlayer.tsx` switches smoothly to the Sign Avatar fallback for that token without aborting the sequence.

## Requirements

### Functional Requirements

- **FR-001**: System MUST translate ASL Gloss to natural English via `naturalizeAslGloss` (Gemini `gemini-3.5-flash-lite` / `2.5-flash` / `2.0-flash` + OpenRouter) with `aslToEnglishGrammar.ts` deterministic offline fallback.
- **FR-002**: System MUST translate English/Vietnamese text or `.m4a` voice audio (max `10s`) into ASL Gloss sequences with `NmmCue` metadata via `translateToAslSequence`.
- **FR-003**: System MUST serialize speaker playback and microphone capture using an `exclusive()` promise queue and `generation` cancellation token in `bridgeAudio.service.ts`.
- **FR-004**: `SignAvatarPlayer.tsx` MUST host `avatarCanvasHtml.ts` inside a sandboxed `WebView` with `Content-Security-Policy: default-src 'none'`, Catmull-Rom spline blending, `stabilizeClip`, `0.25x–1.0x` playback speeds, `Loop`, `Zoom 1.35x`, interactive scrubbing, and color-coded `Skeleton` overlays.
- **FR-005**: `avatarMotionCatalog.ts` MUST serve 3 tiers: 250 ISLR-250 signs (`18` keyframes each), 39 extra local video signs, and 23 trimmed 36-keyframe studio demo signs.
- **FR-006**: `SignSequencePlayer.tsx` MUST support `Video` / `Sign Avatar` mode toggle, `Flip 180°` Partner View, and progressive word highlighting over `spokenEnglish`.

### Key Entities

- **`BridgeMessage`**: Union of `SignerTurnMessage` (gloss words, English sentence, tone, audio URI/fallback status) and `HearingReplyMessage` (inputKind, spokenEnglish, aslGloss, `SequencerToken[]`, NMM/grammar notes).
- **`AvatarSignMotion`**: `{ label, durationMs, keyframes: [pose, leftHand, rightHand, face][], nmmOverride? }`.

## Success Criteria

### Measurable Outcomes

- **SC-001**: `8 / 8` unit tests in `scripts/test-live-bridge.cjs` pass covering WAV packing, mic/speaker mutual exclusion, hyphen normalization, `250 + 39` avatar lookup, and offline grammar rules.
- **SC-002**: `2 / 2` unit tests in `scripts/test_avatar_motion.py` pass for `resting_elbow` interpolation.
- **SC-003**: Total offline avatar catalog stays compact (`~1.24 MB` across 3 JSON assets) with `0` external CDN dependencies (`default-src 'none'`).
- **SC-004**: Fast MP3 TTS resolves English speech in `< 500 ms` (~`427 ms` benchmarked) with zero unhandled promise rejections offline.
