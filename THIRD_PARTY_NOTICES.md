# Third-Party Notices & Model Attribution

SignBridge v2 integrates open-source machine learning models, landmark pipelines, and mobile runtime frameworks. All proprietary code in this repository is licensed under the [MIT License](LICENSE), while third-party components retain their respective upstream licenses and attributions documented below.

---

## 1. Machine Learning Models & Datasets

### Google Isolated Sign Language Recognition (ISLR) 1st-Place Checkpoint (`hoyso48`)
- **Artifact:** `assets/models/islr_model.tflite` (`11,242,036` bytes, 250 ASL sign classes, 0 FlexOps / pure standard TFLite built-in ops)
- **Author:** Hoyeon Lee (`hoyso48`) — 1st Place Solution, Kaggle *Google - Isolated Sign Language Recognition* (2023)
- **License:** MIT License
- **SHA-256:** `f55a2bb1ebe6d1e912a98e31c6ef3f995c9ae261f408fe115f2008099d3f0bb7`
- **Notes:** Used directly for offline on-device inference via `react-native-fast-tflite` (LiteRT) and paired with `assets/models/islr_labels_250.json` (SHA-256 `28391415b2e9fe49b81f30d9751158a1469d896418630293f0f5c56559e02ba3`, hashed over LF line endings). Both hashes are pinned in `src/ml/islrContract.ts` and checked on every CI run by `scripts/test-islr-contract.cjs`.

### Google Kaggle Isolated Sign Language Recognition Dataset (Label Taxonomy & Motion Reference)
- **Artifact:** `assets/models/islr_labels_250.json` and 250-sign normalized avatar keyframes in `assets/avatar/islr_avatar_250.json`
- **Source:** Google Research / Kaggle *Google - Isolated Sign Language Recognition* (2023)
- **License:** Creative Commons Attribution 4.0 International (CC BY 4.0)

### Google MediaPipe Tasks (`HandLandmarker` & `FaceLandmarker`)
- **Artifacts:** `android/app/src/main/assets/hand_landmarker.task` & `face_landmarker.task`
- **Source:** Google MediaPipe Solutions (`com.google.mediapipe:tasks-vision`)
- **License:** Apache License 2.0
- **Notes:** Runs locally on Android GPU/CPU delegates via `HolisticLandmarkPlugin.kt` to extract normalized `76 Face XY + 42 Hand XYZ` landmarks transiently in RAM without transmitting camera frames externally.

---

## 2. Mobile Runtime & Open-Source Dependencies

- **React Native (`0.81.5`) & React (`19.1.0`)** — MIT License (Meta Platforms, Inc.)
- **Expo SDK (`54`), `expo-av`, `expo-image-picker`, `expo-linear-gradient`, `expo-notifications`** — MIT License (650 Industries, Inc.)
- **`react-native-vision-camera` (`4.7.3`) & `react-native-worklets-core` (`1.6.3`)** — MIT License (Marc Rousavy / Margelo)
- **`react-native-fast-tflite` (`2.0.0`)** — MIT License (Marc Rousavy / LiteRT)
- **`react-native-webview` (`13.15.0`)** — MIT License (hosts the isolated offline 2.5D HTML5 Canvas Sign Avatar under `Content-Security-Policy: default-src 'none'`)
- **Firebase JS SDK (`12.x`)** — Apache License 2.0 (Google LLC)
- **Zustand (`5.x`) & `@expo/vector-icons`** — MIT License
