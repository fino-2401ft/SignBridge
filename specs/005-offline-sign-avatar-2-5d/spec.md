# Feature Specification: Offline 3-Tier Stylized 2.5D Sign Avatar Engine

**Feature Branch**: `feat/signbridge-v2`  
**Created**: 2026-12-13  
**Status**: Implemented & Verified  
**Constitution**: [.specify/memory/constitution.md](../../.specify/memory/constitution.md)

## User Scenarios & Testing

### User Story 1 - Interactive Slow-Motion Sign Avatar in Dictionary & Lessons (Priority: P1)

Across **ASL Dictionary** (`VideoModal.tsx`), **Lesson 1 Introduction** (`LessonScreen.tsx`), and **Live Bridge Partner Replies** (`SignSequencePlayer.tsx`), learners switch cleanly to **Sign Avatar** to study articulated upper-body, elbow, hand, and non-manual expression playback completely offline at adjustable speeds (`0.25x`, `0.5x`, `0.75x`, `1.0x`), toggle `Loop`, `Zoom 1.35x`, inspect hand `Skeleton` + motion ribbon trails, and scrub across any timeline point.

**Why this priority**: Guarantees every vocabulary sign in ISLR-250 and all local `.mp4` signs has crisp, inspectable slow-motion visual guidance without heavy 3D engine native dependencies or external CDNs.

**Independent Test**: Open `DictionaryScreen.tsx` → select `Morning` or `Hello` → switch to `Sign Avatar` → adjust speed (`0.25x`), enable `Skeleton`, toggle `Zoom`, and drag the bottom progress scrubber while Airplane Mode is active.

**Acceptance Scenarios**:

1. **Given** any sign inside the 3-tier motion library (`250` ISLR + `39` extras + `23` studio 36-keyframe signs), **When** `getAvatarSignMotion` resolves the sign, **Then** `SignAvatarPlayer.tsx` plays smoothly at ~60 FPS (`requestAnimationFrame`) with zero network access (`Content-Security-Policy: default-src 'none'`).
2. **Given** an updated speed (`0.25x..1.0x`), `Loop`, `Zoom 1.35x`, or `Skeleton` toggle in `VideoModal.tsx` or `SignSequencePlayer.tsx`, **When** toggled during playback, **Then** `SignAvatarPlayer.tsx` invokes the matching `window.avatar.*` method via `injectJavaScript` without reloading the WebView.

---

### User Story 2 - 3-Tier Landmark Extraction Pipeline & Occlusion Recovery (Priority: P1)

Motion assets are compiled ahead of time by Python extraction scripts (`build_avatar_250.py`, `build_video_avatar_extras.py`, `build_demo_studio_avatar.py`) using MediaPipe landmarks into compact `[pose, leftHand, rightHand, face]` keyframe JSONs with anatomical stabilization (`resting_elbow` interpolation and WebView-side `stabilizeClip`).

**Why this priority**: Raw competition clips and self-recorded clips frequently drop elbows or fingers briefly during fast transitions; smoothing prevents robotic jitter and "vanishing arms".

**Independent Test**: Run `python -m unittest scripts/test_avatar_motion.py` to confirm `resting_elbow` easing returns elbows safely toward rest during prolonged occlusion and merges seamlessly when landmarks return.

**Acceptance Scenarios**:

1. **Given** `assets/avatar/demo_studio_avatar.json` (`23` demo signs × `36` keyframes), `assets/avatar/islr_avatar_250.json` (`250` signs × `18` keyframes), and `assets/avatar/video_avatar_extras.json` (`39` signs × `18` keyframes), **When** merged by `avatarMotionCatalog.ts`, **Then** studio 36-keyframe clips always override coarser 18-keyframe tiers (`extras < islr_250 < studio`).
2. **Given** temporary landmark drop-outs (`<= 6` keyframes) or single-hand noise (`<= 2` keyframes), **When** processed by `stabilizeClip` inside `avatarCanvasHtml.ts`, **Then** `Catmull-Rom` splines and linear gap bridging keep arms connected smoothly at the wrist.

---

### User Story 3 - Non-Manual Marker (NMM) Expression Cues (Priority: P2)

During multi-sign replies (`SignSequencePlayer.tsx`), `SequencerToken.nmm` passes eyebrow (`neutral`, `raised`, `furrowed`) and head movement (`none`, `nod`, `shake`, `tilt`) cues dynamically into `cued(clip, frame)` on the 2.5D head renderer so grammatical facial expressions animate alongside hand signs.

**Why this priority**: Non-manual markers distinguish ASL statements, yes/no questions, and WH-questions just as critically as manual handshapes.

**Independent Test**: Send a question reply through Live Bridge (e.g., `"Do you want hot tea?"`) and verify raised/furrowed eyebrows or head tilt animate in `avatarCanvasHtml.ts`.

---

### Edge Cases

- Single-letter fingerspelling lookups (`asl_a`..`asl_w`): `avatarMotionCatalog.ts` automatically strips the `asl` prefix so bare letters `A..W` resolve cleanly without duplicating JSON payloads.
- WebView external navigation attempt: `SignAvatarPlayer.tsx` `onShouldStartLoadWithRequest` strictly blocks URLs other than `about:blank` or `data:text/html`.

## Requirements

### Functional Requirements

- **FR-001**: `src/data/avatarMotionCatalog.ts` MUST merge all three offline JSON tiers with strict precedence (`video_avatar_extras.json` < `islr_avatar_250.json` < `demo_studio_avatar.json`), exposing `getAvatarSignMotion`, `hasAvatarSign`, `hasStudioAvatarSign`, and `buildAvatarSequence`.
- **FR-002**: `src/components/avatar/avatarCanvasHtml.ts` MUST enforce `Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'` with zero remote fonts, images, or CDN scripts.
- **FR-003**: `avatarCanvasHtml.ts` MUST render the stylized 2.5D signer (`drawBackdrop`, `drawTorso`, `drawHead`, `drawArm`, `drawHand`, `drawHandSkeleton`, `drawMotionTrail`), Catmull-Rom frame blending (`blendCatmull`), and `stabilizeClip`.
- **FR-004**: `SignAvatarPlayer.tsx` MUST implement deterministic `window.avatar` control commands (`playSequence`, `seekToken`, `seekProgress`, `setSpeed`, `setSkeleton`, `setLoop`, `setZoom`, `pause`, `resume`) and listen for `TOKEN_CHANGE`, `PROGRESS`, and `SEQUENCE_COMPLETE` messages.
- **FR-005**: Offline extraction pipelines (`scripts/build_avatar_250.py`, `build_video_avatar_extras.py`, `build_demo_studio_avatar.py`) MUST maintain `test_avatar_motion.py` (`resting_elbow`) invariants.

### Key Entities

- **`AvatarKeyframe`** (`src/data/avatarMotionCatalog.ts`): `[pose: number[], leftHand: number[] | null, rightHand: number[] | null, face: number[]]`.
- **`AvatarSignMotion`**: `{ label: string, durationMs: number, keyframes: AvatarKeyframe[], nmmOverride?: NmmCue }`.

## Success Criteria

### Measurable Outcomes

- **SC-001**: `2 / 2` Python unit tests in `scripts/test_avatar_motion.py` pass for `resting_elbow` interpolation.
- **SC-002**: Offline avatar asset bundle stays compact at `~1.24 MB` total (`941,174` + `133,990` + `220,449` bytes) covering `250` ISLR labels + `39` extra video signs + `23` studio 36-kf demo signs.
- **SC-003**: Lookup & sequence building checks in `scripts/test-live-bridge.cjs` and `npx tsc --noEmit` pass cleanly.
