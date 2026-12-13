# Tasks: Offline On-Device ISLR Sign Recognition

**Feature**: `003-offline-islr-recognition` | **Status**: All tasks verified complete against current `src/`, `android/`, and `scripts/`.

## Phase 1: Model Selection & Offline Contract

- [x] T001 Benchmark Dense v25 vs 1st-place (`hoyso48`) vs 4th-place (`chack3`) ISLR `.tflite` models across 250 real Kaggle clips using `scripts/compare_islr_checkpoint.py` and `scripts/verify_islr_tflite.py` (`docs/reports/GOOGLE_ISLR_PHASE0.md`).
- [x] T002 Bundle `assets/models/islr_model.tflite` (`11,242,036` bytes) and `assets/models/islr_labels_250.json` with `metro.config.js` asset extensions.
- [x] T003 Implement `src/ml/islrContract.ts` with `ACTIVE_ISLR_MODEL` SHA-256 verification, `WINNER_USED_FACE_INDICES`, `softmax`, `resampleFrames543`, `trimIdleHandFrames`, and rejection thresholds.

## Phase 2: Native Android Frame Processor

- [x] T004 Bundle `hand_landmarker.task` and `face_landmarker.task` in `android/app/src/main/assets/` with `noCompress` in Gradle.
- [x] T005 Implement `HolisticLandmarkPlugin.kt` & `HolisticLandmarkPluginPackage.kt` using `HandLandmarker` + alternating-frame `FaceLandmarker` (`Delegate.GPU` + CPU fallback), `PoseLandmarker` omitted, `Float.NaN` buffer initialization, YUV rotation/downscale (`240px`), and Y-plane `luma`.
- [x] T006 Implement `src/ml/useOnDeviceIslr.ts` hook bridging VisionCamera Frame Processors to LiteRT (`react-native-fast-tflite`).

## Phase 3: Real-Time Camera UX & Practice Modes

- [x] T007 Implement `src/components/camera/SkeletonOverlay.tsx` with accurate portrait `COVER` aspect-ratio projection.
- [x] T008 Implement `src/components/camera/CameraHudAlerts.tsx` and imperative ref-isolated `LiveCameraHud.tsx` (`640x480 @ 30 FPS`).
- [x] T009 Implement `src/hooks/useFreeSignDetector.ts` (wrist-velocity gesture segmentation + `hesheit -> go` label normalization) and `src/components/practice/FreeSignPractice.tsx`.
- [x] T010 Upgrade `src/screens/PracticeScreen.tsx` to 3 modes (`Units` | `Roleplay` | `Free`), hands-free auto-detection (`Pause` / `Start` toggle, no 3-2-1 countdown), `Video Practice Mode` fallback, and unit lock parity with Learn.

## Phase 4: Verification & Acceptance

- [x] T011 Run `scripts/evaluate_islr_phase5.py` confirming Python ↔ TS parity (`2.98e-8`), 250-clip accuracy (`86.4%` / `85.6%`), and `0 / 100` False Positives (`docs/reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md`).
- [x] T012 Create `scripts/verify_reference_videos.py` to audit local reference videos against `islr_model.tflite`.
