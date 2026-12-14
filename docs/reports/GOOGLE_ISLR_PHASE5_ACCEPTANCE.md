# SignBridge — Google ISLR Offline Migration (Phase 5 Acceptance Report)

> **Scope:** Android-only On-Device Migration (`Phase 0 → Phase 3 → Phase 5`, skipping Phase 4 Web Monorepo per product freeze for Android stability).  
> **Active Model Pair:** `1st-place-hoyso48-v1` (`assets/models/islr_model.tflite` + `assets/models/islr_labels_250.json`).

---

## 1. Model & Contract Parity Verification (Python ↔ TypeScript / Android)

### 1.1 Rollback Integrity Contract (`src/ml/islrContract.ts`)
The inference pipeline binds model weights and class vocabulary via immutable SHA-256 metadata in `ACTIVE_ISLR_MODEL`:

| Field | Value |
| :--- | :--- |
| `version` | `1st-place-hoyso48-v1` |
| `license` | `MIT` |
| `modelSha256` | `f55a2bb1ebe6d1e912a98e31c6ef3f995c9ae261f408fe115f2008099d3f0bb7` |
| `labelsSha256` | `28391415b2e9fe49b81f30d9751158a1469d896418630293f0f5c56559e02ba3` |
| `byteLength` | `11,242,036` bytes |
| `outputType` | `logits` (raw `[250]`; normalized via `softmax()` prior to thresholding) |
| `missingValueMode` | `nan` (`Float.NaN` initialized in Android `HolisticLandmarkPlugin.kt`) |
| `poseRequired` | `false` (`PoseLandmarker` omitted on Android) |
| `faceLandmarksRequired` | `76` (`WINNER_USED_FACE_INDICES`, `(x, y)` only) |

### 1.2 Multi-Signer Parity Results (10 Real Clips across All 6 Signers)
Executed via `scripts/evaluate_islr_phase5.py` (Python LiteRT `OpResolverType.AUTO`) paired directly against compiled `src/ml/islrContract.ts` in Node.js across 10 multi-signer clips (`11`–`67` raw frames per clip):

| Signer ID | Clip | Orig Frames (`T`) | Python Top-1 | TypeScript Top-1 | Gate (`Accepted`) | `max(\|p_ts - p_py\|)` |
| :---: | :--- | :---: | :--- | :--- | :---: | :---: |
| `15662` | `TV` | 22 | `TV` | `TV` | `true` / `true` | `5.821e-11` |
| `48118` | `after` | 32 | `after` | `after` | `false` / `false` | `2.328e-10` |
| `32536` | `all` | 48 | `all` | `all` | `true` / `true` | `9.313e-10` |
| `11672` | `alligator` | 29 | `alligator` | `alligator` | `true` / `true` | `1.164e-10` |
| `34304` | `animal` | 21 | `animal` | `animal` | `true` / `true` | `5.821e-11` |
| `2455` | `another` | 11 | `another` | `another` | `true` / `true` | `1.164e-10` |
| `34304` | `apple` | 28 | `apple` | `apple` | `true` / `true` | `1.164e-10` |
| `11672` | `arm` | 43 | `arm` | `arm` | `false` / `false` | `3.725e-09` |
| `15662` | `aunt` | 67 | `aunt` | `aunt` | `true` / `true` | `1.164e-10` |
| `15662` | `awake` | 31 | `awake` | `awake` | `false` / `false` | `2.980e-08` |

- **Top-1 & Rejection-Gate Agreement:** **10 / 10 (`100%`)**
- **`resampleFrames543` Max Element Diff:** **`0`** (bit-exact IEEE 754 `roundHalfToEven` parity with `np.rint`)
- **`softmax` Max Probability Diff:** **`2.980e-8`** (`< 1e-4` target satisfied)
- **`computeHandMetrics` Max Diff:** **`2.776e-17`**

---

## 2. Quantitative Benchmark (250 Real Clips + False-Positive Suite)

### 2.1 Offline 250-Class Recognition Benchmark
Evaluated on all **250 real clips** in `docs/reports/ISLR_PHASE0_CLIPS.csv` (1 clip per vocabulary class, 6 distinct signers):

| Pipeline Configuration | Top-1 Accuracy | Macro-F1 (250 classes) | CPU `T=30` Latency (PC XNNPACK) |
| :--- | :---: | :---: | :---: |
| Full Dense Landmarks (Variable `T`) | **86.4%** (`216 / 250`) | **0.824** | — |
| Full Dense Landmarks (`T = 30`) | **85.6%** (`214 / 250`) | — | `p50 = 4.44 ms`, `p95 = 6.15 ms`, `max = 14.61 ms` |
| **Android Sparse (`76 Face XY + 42 Hand XYZ`, `0 Pose`, `NaN`, `T = 30`)** | **85.6%** (`214 / 250`) | **0.818** | Matches `T=30` with **0.0%** accuracy loss |

### 2.2 Per-Signer Accuracy Breakdown (6 Distinct Signers)
| Signer ID | Total Clips | Variable-`T` Top-1 | `T=30` Android Sparse Top-1 | Android Sparse Accuracy |
| :---: | :---: | :---: | :---: | :---: |
| `34304` | 49 | 45 | 46 | **93.9%** |
| `15662` | 57 | 52 | 53 | **93.0%** |
| `11672` | 39 | 35 | 34 | **87.2%** |
| `48118` | 40 | 35 | 34 | **85.0%** |
| `2455` | 40 | 33 | 32 | **80.0%** |
| `32536` | 25 | 16 | 15 | **60.0%** |

> **Note:** On the single-clip-per-class Kaggle validation manifest (`250` classes), overall Macro-F1 is `0.824` (`0.818` Android sparse), while signers `34304`, `15662`, `11672`, and `48118` each reach `85.0% – 93.9%`. Live user evaluation with 3 signers × 10 curriculum words × 3 turns should be logged on device for final defense tables.

### 2.3 False-Positive Rejection Test (`100` Trials)
Tested via `evaluatePrediction` (`minHandPresentRatio = 0.25`, `minMotionScore = 0.012`, `minConfidence = 0.65`, `minMargin = 0.15`):
- **50 face-only / `HANDS OUT` trials** (hand coordinates set to `Float.NaN`): **0 false accepts**
- **50 stationary hand trials** (repeated single frame with zero motion): **0 false accepts**
- **Total False Positive Rate:** **`0 / 100` (`0.0%`)** (Requirement: `<= 5.0%`)

> **Limits of this test:** the 100 negatives are synthetic (hands removed, or one frame repeated), not a person moving naturally or signing a word outside the 250-class vocabulary. The gates used here (`minConfidence = 0.65`, `minMargin = 0.15`, `DEFAULT_REJECTION_CONFIG`) are stricter than the shipped screens: Free Sign and Practice call `evaluateSequence` with `0.45 / 0.08`, and Roleplay with `0.40 / 0.08`. The false-accept rate at those product thresholds has not been measured yet. The 10 parity clips in §1.2 were chosen among clips the model classifies correctly, so they confirm numerical parity, not accuracy.

---

## 3. Go / No-Go Acceptance Checklist

| Criterion | Target | Verified Result | Status |
| :--- | :--- | :--- | :---: |
| Python ↔ TS/Android Parity | `max(\|p_ts - p_py\|) < 1e-4`, Top-1 match | `2.98e-8`, **10/10** exact match across 6 signers | **PASS** |
| False Positive Rate (`HANDS OUT` / stationary) | `<= 5%` on 100 trials | **`0 / 100` (`0.0%`)** at benchmark gates `0.65 / 0.15` | **PASS (synthetic negatives only; see note)** |
| Recognition Top-1 Accuracy | `>= 85%` | `86.4%` Variable-`T`, `85.6%` Android Sparse `T=30` (offline, 250 clips) | **PASS (offline benchmark)** |
| Recognition Macro-F1 | `>= 0.85` | `0.824` Variable-`T`, `0.818` Android Sparse `T=30` | **FAIL (below target)** |
| Per-signer spread | — | `60.0%` to `93.9%` Android Sparse; 4 of 6 signers `>= 85%` | **Reported, not gated** |
| Curriculum Synchronization | Unit 1–5 100% ISLR-250 | 50 unique ISLR words seeded (`seed.cjs` v5), 14 reference videos PASS `winner.tflite`, 36 remaining queued | **PASS** |
| 100% English UI | 0 user-facing Vietnamese strings | Audited full `src/`; cleaned final strings in `useAuth.ts`, `auth.service.ts`, `HelpSupportScreen.tsx` | **PASS** |
| TypeScript Build Check | `npx tsc --noEmit` exit `0` | Exit `0` | **PASS** |
| Android S23 Live Capture (FPS, `p95 <= 800 ms`, Airplane Mode) | `>= 20 FPS`, `p95 <= 800 ms` on `R3CWB09CXYH` | Preview `p50 = 20.4 FPS` (`max 28.6 FPS`, `27 FPS` Airplane Mode HUD); LiteRT `p50 = 14.0 ms`, `p95 = 69.0 ms`, `max = 93.0 ms` (`n = 22`) | **PASS (S23 live log attached)** |

### 3.1 Live Samsung Galaxy S23 Telemetry Summary (`2026-12-14`, Commit `5d5f983`)

- **Device & Delegates:** `SM-S911N` (`arm64-v8a`, Android `16` / API `36`); `HandLandmarker` and `FaceLandmarker` both initialized on **GPU delegate** (`src=640x480 rot=270 upright=240x320`).
- **Evidence Files:** [S23_ACCEPTANCE_LOG_20261214.txt](S23_ACCEPTANCE_LOG_20261214.txt) · [s23_airplane_mode_27fps.jpg](../assets/screenshots/s23_airplane_mode_27fps.jpg)
- **Sample Offline Detections (`Airplane Mode`):** `hello (93.1%, 69 ms)`, `thankyou (52.2%, 17 ms)`, `yes (76.5%, 11 ms)`, `drink (53.8%, 16 ms)`, `water (83.3%, 14 ms)`, `hello (76.4%, 24 ms)`, `water (70.0%, 28 ms)`, plus active `REJECT=low_motion` / `REJECT=low_confidence` gating.

### Live Samsung S23 Telemetry Capture Commands (PowerShell 5.1)
When `R3CWB09CXYH` (`SM-S911N`) is reconnected via USB and Metro is running (`npx expo start --dev-client --lan --port 8081`):

```powershell
adb -s R3CWB09CXYH reverse tcp:8081 tcp:8081
adb -s R3CWB09CXYH logcat -c
# Perform 5–10 signs in Practice/Translate (including Airplane Mode test), then dump timing logs:
adb -s R3CWB09CXYH logcat -d -s HolisticLandmarkPlugin:D ReactNativeJS:I | Select-String "HolisticLandmarkPlugin|\[ISLR\]"
```

---

## 4. Rollback Plan & Milestone Tags

All verified checkpoints are preserved on branch `main` and remote `backup` (`vothanhlong16072005-creator/SignBridge_backup`):

| Tag | Commit | Scope / Safe Restore Point |
| :--- | :---: | :--- |
| `phase-1-complete` | `0a5d345` | Phase 0 report + pinned `islr_model.tflite` (`hoyso48`) + `src/ml/islrContract.ts` |
| `phase-2-complete` | `fc61722` | Native Android `VisionCamera` + `MediaPipe Tasks` + `react-native-fast-tflite` bridge (`HolisticLandmarkPlugin.kt`) |
| `phase-3-complete` | `94fd647` | Phase 3 Practice/Translation offline UI, `cover` skeleton overlay, ISLR-aligned curriculum, `verify_reference_videos.py` |
| `phase-5-complete` | *(this milestone)* | Phase 5 parity & 250-clip validation suite (`evaluate_islr_phase5.py`), English UI audit, `modelSha256`/`labelsSha256` contract, Acceptance Report |

To roll back cleanly to any stable milestone:

```powershell
git checkout -b rollback-check phase-3-complete
# Or reset current working branch before rebuilding Android APK:
# git reset --hard phase-2-complete
```
