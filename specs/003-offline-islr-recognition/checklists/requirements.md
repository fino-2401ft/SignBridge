# Specification Quality Checklist: Offline On-Device ISLR Recognition

**Purpose**: Validate completeness and codebase alignment for `003-offline-islr-recognition`  
**Verified**: 2026-12-13

## Content Quality

- [x] User scenarios separated by priority (P1 Hands-Free Practice, P2 Skeleton HUD, P3 Rejection Gate)
- [x] All requirements testable and linked directly to implemented source files
- [x] Edge cases documented (`Float.NaN` vs `0.0f` landmark centering, non-ISLR Video fallback, unit locks)

## Codebase Parity Checks

- [x] `assets/models/islr_model.tflite` & `islr_labels_250.json` match SHA-256 values in `src/ml/islrContract.ts`
- [x] `HolisticLandmarkPlugin.kt` omits `PoseLandmarker` and initializes `Float.NaN` buffer
- [x] `PracticeScreen.tsx` auto-detects signs hands-free without 3-2-1 countdown (`Pause` / `Start` toggle)
- [x] `docs/reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md` confirms parity & `0/100` false positive tests
