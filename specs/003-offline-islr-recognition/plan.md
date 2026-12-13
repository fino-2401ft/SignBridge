# Implementation Plan: Offline On-Device ISLR Sign Recognition

**Branch**: `feat/signbridge-v2` | **Date**: 2026-12-13 | **Spec**: [spec.md](./spec.md)

## Summary

Replace slow cloud/PC-dependent `takePictureAsync` recognition (28 BiLSTM classes, ~2–4 FPS) with a 100% offline Android inference pipeline built on `react-native-vision-camera`, a custom Kotlin MediaPipe Frame Processor (`HolisticLandmarkPlugin.kt`), and LiteRT running the 250-class Google ISLR 1st-place checkpoint (`hoyso48`), paired with a hands-free gesture capture state machine and `COVER`-aligned HUD overlays.

## Technical Context

- **Language/Version**: TypeScript `5.9` (React Native `0.81.5`, Expo SDK `54`), Kotlin / Android Gradle (JDK `17`), Python `3.11` (offline verification)
- **Primary Dependencies**: `react-native-vision-camera@4.7.3`, `react-native-worklets-core@1.6.3`, `react-native-fast-tflite@2.0.0`, `com.google.mediapipe:tasks-vision`
- **Storage**: Bundled `.tflite` & `.json` in `assets/models/`; `.task` assets in `android/app/src/main/assets/` (`noCompress` configured)
- **Testing**: `npx tsc --noEmit`, `scripts/evaluate_islr_phase5.py`, `scripts/verify_reference_videos.py`
- **Target Platform**: Android `arm64-v8a` (verified on Samsung Galaxy S23, Android 16 / API 36)
- **Project Type**: Mobile App with Custom Native Android ML Frame Processor Plugin
- **Performance Goals**: Preview `>= 20 FPS` at `640x480`; TFLite inference `< 100 ms` on device (`4.44 ms` p50 XNNPACK PC benchmark)
- **Constraints**: Offline-only execution in Airplane Mode; zero camera frame persistence/uploads; `Float.NaN` missing-value handling

## Constitution Check

- **Principle I (Offline-First Edge AI)**: PASS — runs fully offline on Samsung S23 with no LAN/server requirement.
- **Principle II (Camera Privacy-on-RAM)**: PASS — `HolisticLandmarkPlugin.kt` inspects YUV frames transiently in RAM and discards bitmaps after extracting floats.
- **Principle III (Strict TypeScript & ML Parity)**: PASS — `tsc --noEmit` exits `0`; Python–TS parity verified at `max_prob_diff = 2.98e-8`.
- **Principle V (Anti-AI-Slop English UI)**: PASS — all Practice & Camera HUD alerts are 100% English.

## Project Structure

### Documentation (this feature)

```text
specs/003-offline-islr-recognition/
├── spec.md
├── plan.md
├── data-model.md
├── quickstart.md
├── tasks.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
android/app/src/main/
├── assets/
│   ├── face_landmarker.task
│   └── hand_landmarker.task
└── java/com/anonymous/SignBridgeApp/ml/
    ├── HolisticLandmarkPlugin.kt
    └── HolisticLandmarkPluginPackage.kt

assets/models/
├── islr_model.tflite            # hoyso48 1st-place MIT checkpoint (11,242,036 bytes)
└── islr_labels_250.json         # 250 ASL gloss labels (index 0..249)

scripts/
├── compare_islr_checkpoint.py   # Phase 0 benchmark (Dense v25 vs hoyso48 vs chack3)
├── evaluate_islr_phase5.py      # Phase 5 Python-TS parity & 0/100 FP acceptance audit
├── patch-fast-tflite.cjs        # Ensures stable LiteRT build compatibility
└── verify_islr_tflite.py        # TFLite clip evaluator

src/
├── ml/
│   ├── islrContract.ts          # Constants, SHA-256 contract, softmax, resampleFrames543, gate
│   └── useOnDeviceIslr.ts       # Native VisionCamera plugin bridge & LiteRT model runner
├── hooks/
│   └── useFreeSignDetector.ts   # Wrist-velocity start/end detector + hesheit->go remap
├── components/
│   ├── camera/
│   │   ├── CameraHudAlerts.tsx  # Missing hands / low luma visual alerts
│   │   ├── LiveCameraHud.tsx    # Imperative ref-isolated telemetry wrapper (avoids 30Hz React churn)
│   │   └── SkeletonOverlay.tsx  # Portrait COVER aspect-ratio hand skeleton overlay
│   └── practice/
│       └── FreeSignPractice.tsx # Free-signing 250-class ISLR mode embedded inside PracticeScreen
└── screens/
    └── PracticeScreen.tsx       # 3-mode Practice (Units hands-free auto-detect | Roleplay | Free)
```
