# Data Model & ML Contract: Offline ISLR Recognition

## 1. Landmark Tensor Layout (`[T, 543, 3]`)

Each video frame produces `FLOATS_PER_FRAME = 1629` normalized `Float32` coordinates (`[x, y, z]` per landmark):

| Slice Range | Count | Landmark Source | Stored Components in Android Sparse Mode |
| :--- | :---: | :--- | :--- |
| `0..467` | `468` | MediaPipe `FaceLandmarker` | Only `76` indices (`WINNER_USED_FACE_INDICES`: 40 lip + 32 eye + 4 nose) write `(x, y)`; `z` and unused indices remain `Float.NaN` |
| `468..488` | `21` | MediaPipe `HandLandmarker` (Left) | All `21` `(x, y, z)` coordinates (or `Float.NaN` if absent) |
| `489..521` | `33` | Pose | All `Float.NaN` (`WINNER_POSE_REQUIRED = false`) |
| `522..542` | `21` | MediaPipe `HandLandmarker` (Right) | All `21` `(x, y, z)` coordinates (or `Float.NaN` if absent) |

> **Why `Float.NaN` is Mandatory:** Centering landmark `17` shifts coordinates toward `(0, 0)` when zeros are substituted, collapsing Top-1 accuracy from `85.6%` to `18.8%` (vs `70.8%` when face is `NaN`).

## 2. Cryptographic Model Contract (`src/ml/islrContract.ts`)

| Field | Verified Value |
| :--- | :--- |
| `version` | `1st-place-hoyso48-v1` |
| `license` | `MIT` |
| `modelSha256` | `f55a2bb1ebe6d1e912a98e31c6ef3f995c9ae261f408fe115f2008099d3f0bb7` |
| `labelsSha256` | `28391415b2e9fe49b81f30d9751158a1469d896418630293f0f5c56559e02ba3` |
| `byteLength` | `11,242,036` bytes |
| `sequenceLength` | `30` frames (nearest-neighbor `resampleFrames543` matching `np.rint`) |
| `outputType` | `logits` (must pass through `softmax` prior to threshold gates) |

## 3. Practice & Detector State Machines

- **`PracticeScreen.tsx` (Units Hands-Free Auto-Detect):**
  - `listening`: camera active, monitoring `hasLeftHand || hasRightHand`.
  - `capturing`: collecting frames up to `2200 ms` (`AUTO_CAPTURE_MAX_MS`) or early completion after `500 ms` (`AUTO_PAUSE_END_MS`) of wrist stillness (`delta < 0.014`) once `>= 10` frames (`AUTO_MIN_SIGN_FRAMES`) are buffered.
  - `evaluating`: `trimIdleHandFrames` → `evaluateSequence` (`minConfidence: 0.45`, `minMargin: 0.08`, Top-2 fallback `>= 0.25`, `hesheit -> go`).
  - `feedback`: displays score & XP, then automatically resets to `listening` after `1350 ms` (retry) or `1800 ms` (matched).
  - `paused`: active only when user explicitly taps `Pause`.
