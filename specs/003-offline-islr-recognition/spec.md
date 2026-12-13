# Feature Specification: Offline On-Device ISLR Sign Recognition

**Feature Branch**: `feat/signbridge-v2`  
**Created**: 2026-12-12  
**Status**: Implemented & Verified  
**Constitution**: [.specify/memory/constitution.md](../../.specify/memory/constitution.md)

## User Scenarios & Testing

### User Story 1 - Hands-Free On-Device Sign Recognition in Practice (Priority: P1)

A learner opens the **Practice** tab (`Units` mode) and immediately performs the target ASL sign in front of the phone camera without tapping a start button or waiting through a countdown timer.

**Why this priority**: Eliminating manual button taps and removing the dependency on an external Python WebSocket server is essential for natural, low-latency ASL practice anywhere—including offline.

**Independent Test**: Open `PracticeScreen.tsx` in `Units` mode with Airplane Mode enabled, perform a supported sign (`hello`, `water`, `please`, `go`), and confirm automatic capture, local TFLite scoring, and XP persistence.

**Acceptance Scenarios**:

1. **Given** an `aiCameraSupported` target sign and loaded LiteRT model, **When** the learner enters Practice (`Units`), **Then** auto-detection starts immediately in `Auto-Detect Active` state with a single `Pause` / `Start` toggle.
2. **Given** `Auto-Detect Active` state, **When** hands enter the camera frame, **Then** the app transitions from `listening` to `capturing` automatically, collects frames up to `2.2s` or stops early `500ms` after wrist movement pauses (`>= 10` frames), and runs `evaluateSequence` on-device.
3. **Given** a valid match (or Top-2 fallback `>= 0.25` for valid hand motion, including `hesheit -> go` normalization), **When** evaluation finishes, **Then** XP is credited locally and to Firestore without blocking UI interaction.

---

### User Story 2 - Real-Time Skeleton HUD & Framing Guardrails (Priority: P2)

While signing before the front or back camera, the learner sees smooth green/cyan hand landmarks aligned accurately over their fingers, real-time FPS telemetry, and alerts when hands leave the frame or lighting is poor.

**Why this priority**: Deaf/hard-of-hearing and beginner learners need immediate visual feedback to confirm camera framing and hand visibility before recognition runs.

**Independent Test**: Cover hands or dim room lighting in front of the camera and verify `CameraHudAlerts.tsx` warns `No hands detected` or low light, while restoring hands renders aligned fingers in `SkeletonOverlay.tsx`.

**Acceptance Scenarios**:

1. **Given** portrait Android camera preview with `COVER` scaling (`640x480 @ 30 FPS`), **When** hands move across the screen, **Then** `SkeletonOverlay.tsx` maps normalized `(x, y)` coordinates using `COVER` aspect math matching real finger positions.
2. **Given** Y-plane average `luma` below threshold or missing hands, **When** frames arrive via Worklet callback, **Then** `LiveCameraHud.tsx` displays concise, non-overlapping visual guidance without triggering full-screen React re-renders per frame.

---

### User Story 3 - Deterministic Parity & Anti-False-Positive Guardrail (Priority: P3)

When no hands are visible or hands remain stationary without signing motion, the offline evaluator MUST reject spurious classifications instead of emitting hallucinated words.

**Why this priority**: Prevents noisy false positives (`<= 5%` requirement) in classroom demos and real conversations.

**Independent Test**: Run `scripts/evaluate_islr_phase5.py` across 250 real Kaggle parquet clips plus 100 stationary/no-hand trials and inspect `docs/reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md`.

**Acceptance Scenarios**:

1. **Given** `50` no-hand sequences and `50` stationary hand sequences, **When** passed through the quality gate, **Then** false positives remain `<= 5%` (verified `0 / 100`).
2. **Given** identical normalized clip landmarks in Python and TypeScript (`src/ml/islrContract.ts`), **When** resampled and scored, **Then** `softmax` probability delta stays `< 1e-4` (verified `2.98e-8`).

---

### Edge Cases

- Missing landmarks from occluded fingers or alternating FaceLandmarker frames: buffer MUST hold `Float.NaN` (NEVER `0.0f`, which drops accuracy from `85.6%` to `18.8%` due to landmark `17` centering distortion).
- Signs outside the 250 ISLR classes: `PracticeScreen.tsx` gracefully renders `Video Practice Mode` with reference video playback and `Mark Practiced & Next`.
- Unit lock progression: `PracticeScreen.tsx` synchronizes unit access with `progress.completedPaths` and XP-unlocked `progress.unlockedPaths`.

## Requirements

### Functional Requirements

- **FR-001**: System MUST run the MIT-licensed Google ISLR 1st-place `hoyso48` model (`assets/models/islr_model.tflite`) offline on Android via `react-native-fast-tflite`.
- **FR-002**: Native plugin `HolisticLandmarkPlugin.kt` MUST initialize `HandLandmarker` and `FaceLandmarker` (with GPU delegate + CPU fallback), omit `PoseLandmarker` (`WINNER_POSE_REQUIRED = false`), and populate `[T, 543, 3]` with `Float.NaN` for unused/missing coordinates while recording `76` Face `(x, y)` landmarks and `42` Hand `(x, y, z)` landmarks.
- **FR-003**: System MUST compute frame luminance `luma` on the Y-plane and return `hasLeftHand` / `hasRightHand` flags per processed frame.
- **FR-004**: System MUST bind `(model, labels)` immutably via SHA-256 digests (`modelSha256`, `labelsSha256`) inside `src/ml/islrContract.ts`.
- **FR-005**: System MUST resample sequences via `resampleFrames543`, apply `softmax` to raw logits, trim idle start/end frames via `trimIdleHandFrames`, and reject empty/low-motion sequences.
- **FR-006**: `PracticeScreen.tsx` MUST provide three modes (`Units`, `Roleplay`, `Free`) and hands-free auto-detection in `Units` mode with `Pause` / `Start` control.
- **FR-007**: `useFreeSignDetector.ts` and `PracticeScreen.tsx` MUST normalize raw class `'hesheit'` to `'go'` for consistent live demo recognition.

### Key Entities

- **`ACTIVE_ISLR_MODEL`**: Immutable descriptor (`version`, `modelSha256`, `labelsSha256`, `byteLength`, `sequenceLength: 30`, `missingValueMode: 'nan'`, `outputType: 'logits'`).
- **`IslrEvaluationResult`**: Accepted prediction or explicit rejection (`no_hands`, `low_motion`, `low_confidence`, `low_margin`) with Top-3 candidates and latency ms.

## Success Criteria

### Measurable Outcomes

- **SC-001**: **250-clip Top-1 Accuracy**: `86.4%` (`216/250`, Variable-T) and `85.6%` (`214/250`, Sparse `76 Face XY + 42 Hand XYZ` at `T = 30`).
- **SC-002**: **False Positive Rate**: `0 / 100` (`0.0%`, target `<= 5.0%`) on `HANDS OUT` + stationary tests.
- **SC-003**: **Python ↔ TypeScript Parity**: `10 / 10` Top-1 agreement and `max_prob_diff = 2.98e-8` (`< 1e-4`).
- **SC-004**: **Real-Time Device UX**: `20–26+ FPS` preview reported on Samsung Galaxy S23 (`640x480`), fully functional in Airplane Mode.
