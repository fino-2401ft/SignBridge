# SignBridge — Google ISLR Migration Plan (250-Word ASL · On-Device TFLite & Web)

> **Mục đích tài liệu:** Đặc tả kỹ thuật tự chứa (self-contained) để bất kỳ AI agent hoặc kỹ sư nào chưa có ngữ cảnh trước đó đều có thể đọc, hiểu toàn bộ hiện trạng dự án SignBridge, kiểm chứng checkpoint Google ISLR, chuyển đổi nhận diện sang **TFLite offline 20–30 FPS trên Android**, nâng cấp UX `PracticeScreen` / `TranslationScreen`, và mở rộng sang **Web đa nền tảng** mà không cần suy đoán.

---

## 0. Agent Hand-off & Project Snapshot (Đọc kỹ trước khi đụng code)

### 0.1. Thư mục & Tech Stack đã xác minh
- **Workspace root:** `d:\PROJECT\SignBridge\2SignBridgeApp`
- **Mobile Framework:** React Native `0.81.5`, Expo SDK `~54.0.35`, React `19.1.0`, TypeScript `~5.9.2`, React Navigation v7 (`@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/native-stack`), Zustand `^5.0.13`.
- **Android Build Flags (`app.json` & `android/gradle.properties`):**
  - `applicationId` / `namespace`: `com.anonymous.SignBridgeApp`
  - `newArchEnabled=true`, `hermesEnabled=true`, `edgeToEdgeEnabled: true`
  - `expo-dev-client: ~6.0.21` (có sẵn `android/` đã prebuild và `google-services.json`).
  - `metro.config.js`: **chưa tồn tại** ở root — bắt buộc tạo khi nhúng file `.tflite` vào `assets/`.
- **Backend / Cloud:**
  - `firebase: ^12.13.0` (Firebase Auth Email + `@react-native-google-signin/google-signin` + Cloud Firestore).
  - Video mẫu lưu trên Cloudinary / YouTube ID (`src/utils/videoMap.ts` cho local fallback).
  - Chatbot AI (`src/services/ai.service.ts`): hỗ trợ cả Google Gemini REST API (`gemini-3.5-flash-lite`) và OpenRouter (`sk-or-...`), đọc key từ `process.env.EXPO_PUBLIC_GEMINI_API_KEY`.
- **Python Environment (đã cài sẵn cho AI server hiện tại):**
  - Interpreter: `.\.venv\Scripts\python.exe` (Python `3.11.11`).
  - Thư viện trong `scripts/requirements-ai.txt`: `torch==2.5.1+cpu`, `numpy<2` (`1.26.4`), `mediapipe==0.10.21`, `opencv-python==4.10.0.84`, `fastapi`, `uvicorn[standard]`, `nltk`, `pandas`, `tqdm`.

### 0.2. Quy tắc cứng của dự án (Non-Negotiable Constraints)
1. **100% English UI:** Toàn bộ giao diện người dùng (nút, tiêu đề, nhãn badge, HUD camera, cảnh báo lỗi, bài học) **phải viết bằng tiếng Anh**. Tuyệt đối không chèn chuỗi tiếng Việt hiển thị trên app.
2. **Không dùng Expo Go:** App dùng native Google Sign-In và `expo-dev-client`; khi thêm native modules (`react-native-vision-camera`, `react-native-fast-tflite`), phải chạy `npx expo prebuild --platform android` và build lại dev client.
3. **Môi trường Windows PowerShell 5.1:** Mọi lệnh shell phải dùng `;` thay cho `&&` / `||` (PowerShell 5.1 không hỗ trợ `&&`).
4. **JDK 17 bắt buộc cho Android build:** Máy dev hiện có `JAVA_HOME` trỏ JDK 23. React Native `0.81` / Gradle không tương thích tốt với JDK 23 — bắt buộc trỏ `JAVA_HOME` sang **JDK 17** trước khi chạy `npx expo run:android`.
5. **Strict TypeScript Gate:** Mọi giai đoạn sửa code TypeScript phải kết thúc bằng `npx tsc --noEmit` với **exit code 0**.

### 0.3. Bản đồ mã nguồn & Firestore Schema hiện tại
| Nhóm | File chính | Vai trò & Trạng thái hiện tại |
| :--- | :--- | :--- |
| **Camera / AI UI** | `src/screens/PracticeScreen.tsx` | Luyện từ theo lộ trình; đang dùng `expo-camera` + `takePictureAsync` gửi WebSocket tới `:8000/ws/practice`. |
| **Camera / AI UI** | `src/screens/TranslationScreen.tsx` | Dịch trực tiếp; hỗ trợ Phone Camera (`takePictureAsync`) và PC Webcam qua `:8000/ws/translate`. |
| **AI Server cũ (PC)** | `scripts/ai_websocket_server.py` | FastAPI WebSocket nạp `models/best_bilstm.pth` (24 lớp, 829.080 params) + MediaPipe Holistic `[30, 258]`. |
| **AI Model cũ** | `ai_model/config.py`, `model.py`, `utils.py`, `sentence_builder.py` | Pipeline PyTorch 258 chiều (`pose 132 + left 63 + right 63`, `KEEP_FACE=False`). |
| **Học liệu 4 chặng** | `src/data/aslCurriculum.ts` | `UNIT_GUIDES` (11 units), `SIGN_GUIDES`, `AI_SUPPORTED_SIGN_IDS` (hiện đang lock ở **24 từ**), `enrichSign()`. |
| **Types & Services** | `src/types/data.types.ts`, `src/services/dictionary.service.ts`, `learning.service.ts` | Định nghĩa `Sign`, `LearningPath`, `Lesson`, `UnitGuide`; `dictionary.service.ts` gọi `enrichSign()`. |
| **Firestore Collections** | `dictionary`, `learningPaths`, `learningPaths/{pathId}/lessons`, `userProgress`, `users` | Schema hiện hành trong `scripts/seed.cjs` và `learning.service.ts`. Không phá cấu trúc collection khi nâng cấp. |

---

## 1. Phân tích 3 Nút cổ chai chí mạng của Pipeline hiện tại

Nếu giữ nguyên pipeline cũ, việc thay model mạnh hơn vẫn sẽ thất bại vì 3 lỗi kiến trúc sau:

1. **`takePictureAsync` quá chậm & sai hướng xoay ảnh:**
   - `PracticeScreen.tsx` (dòng 180–199) và `TranslationScreen.tsx` (dòng 125–141) gọi `cameraRef.current.takePictureAsync({ quality: 0.1, base64: true, skipProcessing: true })` mỗi `100ms`.
   - Thực tế trên Android, `takePictureAsync` chỉ đạt **~2–4 FPS**. Với `NUM_FRAMES = 30`, server phải chờ **8–15 giây** mới ra 1 dự đoán — cử chỉ của người dùng đã kết thúc từ lâu.
   - `skipProcessing: true` bỏ qua bước xoay ảnh theo EXIF orientation, khiến ảnh gửi lên server bị xoay 90°/270° và MediaPipe không phát hiện được bàn tay.
2. **Lệch tập từ vựng giữa Model và App:**
   - `models/best_bilstm.pth` chỉ huấn luyện **24 nhãn** (`book`, `buy`, `coffee`, `drink`, `food`, `game`, `go`, `he`, `home`, `i`, `like`, `market`, `morning`, `movie`, `play`, `read`, `school`, `study`, `today`, `tomorrow`, `watch`, `water`, `we`, `you`).
   - App hiển thị 56 từ (bao gồm A–Z, chào hỏi, số, màu sắc). Khi luyện từ ngoài 24 lớp, server không bao giờ match.
3. **Thiếu phản hồi khung xương (Skeleton) & trạng thái tay:**
   - Người dùng không thấy app có đang bắt được tay hay không, tay có bị cắt khỏi khung hình hay thiếu sáng không. Chế độ đoán liên tục dễ nhảy chữ khi người dùng đang giơ tay vào vị trí.

---

## 2. Nguồn Model Google ISLR & Chuẩn Tensor `[T, 543, 3]`

### 2.1. So sánh 3 nguồn tham chiếu chính
| Repo / Nguồn | Kiến trúc & Ngôn ngữ | Vai trò trong SignBridge | Đầu ra & Ghi chú |
| :--- | :--- | :--- | :--- |
| **[JosephZahar/Google-Isolated-Sign-Language-Recognition-Kaggle](https://github.com/JosephZahar/Google-Isolated-Sign-Language-Recognition-Kaggle)** (`models/gru_asl_model.ipynb`) | GRU / Temporal pooling, TensorFlow + TFLite | **Nhánh chính cho Android & Web** (nhẹ, cấu trúc tương tự Google PopSign) | `.tflite`, nhận `[T, 543, 3]` |
| **[swethasubu93/Google-Isolated-Sign-Language-Recognition](https://github.com/swethasubu93/Google-Isolated-Sign-Language-Recognition)** (`Code/`) | LSTM, TensorFlow + TFLite | **Nhánh đối chứng TFLite** (so sánh độ chính xác & độ trễ) | `.tflite`, nhận `[T, 543, 3]` |
| **[jaganov/google_asl_recognition](https://github.com/jaganov/google_asl_recognition)** | TCN + BiLSTM + Transformer, PyTorch + MediaPipe | **Mốc đối chứng trên PC/Python** (test nhanh webcam PC 30 FPS) | `.pth` (nặng hơn khi port xuống mobile) |
| **[Kaggle Competition: asl-signs](https://www.kaggle.com/competitions/asl-signs)** | Dataset gốc 250 lớp ASL + `sign_to_prediction_index_map.json` | Nguồn bảng 250 nhãn chuẩn & điều khoản cuộc thi | 250 isolated ASL signs |

### 2.2. Hợp đồng thứ tự 543 Landmarks (Bắt buộc khớp 100%)
Trong dataset Google ASL Signs (Parquet chuẩn MediaPipe Holistic), mỗi frame có **543 điểm `(x, y, z)`** xếp cố định theo thứ tự sau (tuyệt đối không dùng thứ tự 258 chiều của `ai_model/config.py`):

| Dải chỉ số (0-indexed) | Số điểm | Thành phần MediaPipe Holistic | Ghi chú chuẩn hóa |
| :--- | :--- | :--- | :--- |
| `0 .. 467` | `468` | **Face Mesh** | Lấy `468` điểm đầu nếu Face Landmarker trả `478` điểm (bỏ 10 điểm iris). |
| `468 .. 488` | `21` | **Left Hand** | Thứ tự chuẩn MediaPipe Hand (`0` wrist → `20` pinky tip). |
| `489 .. 521` | `33` | **Pose** | Lấy `(x, y, z)`, bỏ `visibility` (khác với 132 features v1). |
| `522 .. 542` | `21` | **Right Hand** | Thứ tự chuẩn MediaPipe Hand. |
| **Tổng** | **`543`** | **Tensor `[T, 543, 3]`** | `float32`; chuẩn hóa `x, y, z` trong `[0, 1]` theo khung hình. |

> **Cảnh báo xử lý Mirror (Camera trước):** Selfie camera bị lật ngang sẽ biến tay phải ngoài đời thành bàn tay trái trên ảnh (và ngược lại). Phải kiểm tra `handedness` và chiều `x` (`1 - x` nếu cần) trong Stage 0/2 để khớp đúng cách dữ liệu Kaggle được thu (thường là camera trước đã chuẩn hóa theo MediaPipe).

---

## 3. Lộ trình Triển khai chi tiết (5 Giai đoạn)

### Phase 0 — Kiểm chứng Model, License & Benchmark trên Python (2–3 ngày)

- **Inputs:** Repo `JosephZahar` (ưu tiên), `swethasubu93` (đối chứng), `jaganov`, Python venv tại `.\.venv\Scripts\python.exe`.
- **Exact Files to Create:**
  - `scripts/verify_islr_tflite.py` — nạp `.tflite`, in `input_details` / `output_details`, test với tensor giả `[30, 543, 3]`, chạy webcam PC 30 FPS bằng MediaPipe Holistic trích đúng 543 điểm, log Top-3 nhãn + inference latency (ms).
  - `assets/models/islr_labels_250.json` — bảng ánh xạ `{ "0": "tv", ... }` đúng 250 lớp.
  - `assets/models/islr_model.tflite` — artifact TFLite đã kiểm chứng.
- **Decision Tree khi lấy Artifact:**
  1. Kiểm tra trong repo `JosephZahar` / `swethasubu93` có file `.tflite` + `sign_to_prediction_index_map.json` commit sẵn hay không, kèm LICENSE (MIT/Apache 2.0/Kaggle).
  2. **Nếu có sẵn `.tflite`:** Tải vào `assets/models/` và chạy `verify_islr_tflite.py`.
  3. **Nếu chỉ có notebook + weights `.h5`/SavedModel:** Dùng Python/Colab chạy phần export `TFLiteConverter` (lưu ý `Select TF ops` nếu GRU/LSTM dùng dynamic tensorlist — ưu tiên unrolled hoặc fixed `T` để chạy mượt trên `react-native-fast-tflite` mà không cần `flex-delegate`).
  4. **Nếu không có weights công khai:** Huấn luyện lại bằng notebook `JosephZahar` trên Kaggle ASL Signs dataset (dùng GPU T4/P100) và lưu lại checksum SHA-256 + training config.
- **Exact Commands (PowerShell 5.1):**
  ```powershell
  .\.venv\Scripts\python.exe -m pip install ai-edge-litert
  .\.venv\Scripts\python.exe scripts\verify_islr_tflite.py --model assets\models\islr_model.tflite --labels assets\models\islr_labels_250.json --webcam
  ```
- **Verification Gate (Điều kiện qua cổng):**
  - Model nạp không lỗi FlexOps (hoặc đã ghi nhận rõ yêu cầu delegate nếu cần).
  - Thời gian inference trên CPU PC `< 50 ms` mỗi clip.
  - Nhận diện đúng ít nhất **10/10 từ thử nghiệm** qua webcam PC với độ tin cậy rõ ràng; khi bỏ tay khỏi khung hình, bộ lọc không tự báo từ sai.

---

### Phase 1 — Hợp đồng ML Dùng chung (`ML Contract`) (1–2 ngày)

- **Inputs:** Kết quả `input_details` (chính xác `T`, xử lý `NaN` hay `0.0` cho missing landmarks) từ Phase 0.
- **Exact Files to Create / Edit:**
  - **Create `src/ml/islrContract.ts`:**
    - Hằng số layout 543 (`FACE_START = 0`, `LEFT_HAND_START = 468`, `POSE_START = 489`, `RIGHT_HAND_START = 522`, `TOTAL_LANDMARKS = 543`).
    - Interface `IslrModelMetadata` (`version`, `checksumSha256`, `sequenceLength`, `missingValueMode: 'nan' | 'zero'`, `labelCount: 250`).
    - Interface `IslrPrediction` (`label`, `index`, `confidence`, `top3`, `latencyMs`).
    - `RejectionConfig` & hàm pure TypeScript `evaluatePrediction(logitsOrProbs, handPresentRatio, motionScore)` áp dụng:
      - `minHandPresentRatio = 0.25` (ít nhất 25% số frame thấy tay).
      - `minMotionScore = 0.012` (loại bỏ trạng thái đứng yên).
      - `minConfidence = 0.65` và `minMargin = 0.15` (`top1 - top2 >= 0.15`).
    - Hàm `resampleFrames543(frames: Float32Array[], targetT: number, missingMode: 'nan' | 'zero'): Float32Array` để lấy mẫu đều về đúng chiều dài `T` mà không làm sai lệch động học.
  - **Edit `src/data/aslCurriculum.ts`:**
    - Cập nhật `AI_SUPPORTED_SIGN_IDS` theo tập giao giữa 250 nhãn trong `islr_labels_250.json` và từ vựng hiện có (đồng thời mở đường thêm các từ mới từ 250 nhãn vào `scripts/seed.cjs`).
- **Exact Commands:**
  ```powershell
  npx tsc --noEmit
  ```
- **Verification Gate:**
  - `npx tsc --noEmit` exit `0`.
  - Đối chiếu số học hàm `resampleFrames543` giữa TypeScript và Python trên cùng 1 mảng 543×3 cho sai số `< 1e-5`.

---

### Phase 2 — Pipeline On-Device Android 20–30 FPS (4–5 ngày)

- **Inputs:** `assets/models/islr_model.tflite` đã test không cần FlexOps (hoặc đã xác định rõ delegate), **JDK 17** đã cài trên máy.
- **Exact Files to Create / Edit:**
  - **Create `metro.config.js`** ở project root:
    - Mở rộng `getDefaultConfig(__dirname)` từ `expo/metro-config`, thêm `'tflite'` (và `'task'` nếu nhúng MediaPipe `.task`) vào `config.resolver.assetExts`.
  - **Edit `package.json`** (qua `npx expo install`):
    - Cài `react-native-vision-camera`, `react-native-worklets-core`, `react-native-fast-tflite` (tương thích Expo SDK 54 / RN 0.81 New Architecture).
  - **Edit `app.json`:**
    - Thêm plugin `react-native-vision-camera` (cấp quyền `cameraPermissionText` bằng tiếng Anh) và cấu hình asset bundling nếu cần.
  - **Edit `android/app/build.gradle`:**
    - Thêm dependency `com.google.mediapipe:tasks-vision` (chỉ định version cụ thể đã test ổn định).
    - Đặt `androidResources { noCompress += ["tflite", "task"] }` để Android không nén model trong APK.
  - **Create Kotlin Frame Processor Plugin** tại `android/app/src/main/java/com/anonymous/SignBridgeApp/ml/`:
    - `HolisticLandmarkPlugin.kt` + `HolisticLandmarkPluginPackage.kt` (đăng ký vào `MainApplication.kt`).
    - Trích xuất 468 Face + 21 Left Hand + 33 Pose + 21 Right Hand từ `MPImage` (xoay đúng theo `frame.orientation` và `isMirrored` cho camera trước).
    - Tính luôn `luma` (độ sáng trung bình 0..255) từ mặt phẳng Y của YUV frame để cảnh báo thiếu sáng.
    - Trả về buffer `543 * 3` số float + 21 điểm tay cho overlay + `luma` + `hasLeftHand` / `hasRightHand`.
  - **Create `src/ml/useOnDeviceIslr.ts`:**
    - Custom hook nạp `useTensorflowModel(require('../../assets/models/islr_model.tflite'))`, gom buffer từ Frame Processor, gọi `resampleFrames543`, chạy `model.runSync([inputBuffer])` và trả kết quả qua `evaluatePrediction`.
- **Exact Commands:**
  ```powershell
  $env:JAVA_HOME = "C:\Path\To\jdk-17"
  npx expo install react-native-vision-camera react-native-worklets-core react-native-fast-tflite
  npx expo prebuild --platform android
  npx expo run:android
  ```
- **Verification Gate:**
  - APK build thành công với JDK 17 (`app-debug.apk`), cài lên thiết bị Android thật.
  - Preview đạt **≥ 24 FPS**, log frame processor không crash hay rò rỉ bộ nhớ khi chạy liên tục 5 phút.
  - TFLite chạy inference cục bộ `< 80 ms` trên thiết bị thật khi **bật Airplane Mode (Offline 100%)**.

---

### Phase 3 — Nâng cấp UX `PracticeScreen` & `TranslationScreen` (3 ngày)

- **Inputs:** `useOnDeviceIslr` hook + tọa độ 21 điểm tay realtime từ Phase 2.
- **Exact Files to Create / Edit:**
  - **Create `src/components/camera/SkeletonOverlay.tsx`:**
    - Vẽ 21 khớp tay (chấm tròn + đoạn nối xương chuẩn MediaPipe) đè lên `<Camera>` ở tỷ lệ màn hình chính xác (xử lý aspect ratio `COVER` và mirror camera trước).
  - **Create `src/components/camera/CameraHudAlerts.tsx`:**
    - Hiển thị HUD cảnh báo trực quan **100% tiếng Anh**:
      - `Low light — move to a brighter area` (`luma < 45`)
      - `No hands detected — keep both hands in frame` (`!hasLeftHand && !hasRightHand`)
      - `Hands near edge — step back slightly` (tọa độ cổ tay sát rìa `< 0.08` hoặc `> 0.92`)
  - **Rewrite `src/screens/PracticeScreen.tsx`:**
    - Áp dụng **Discriminated Union State Machine** rõ ràng:
      ```ts
      type PracticeCaptureState =
        | { status: 'idle' }
        | { status: 'countdown'; secondsLeft: number }
        | { status: 'recording'; progress: number; framesCollected: number }
        | { status: 'evaluating' }
        | { status: 'feedback'; matched: boolean; predictedLabel: string | null; confidence: number; hint: string };
      ```
    - Luồng chuẩn: Bấm **Start Practice** → `Countdown 3–2–1` → `Recording 2.5s` (vòng tròn tiến độ + Skeleton Overlay) → `Evaluating (< 200ms)` → `Feedback` (hiển thị từ mô hình nghe được + độ tự tin + gợi ý sửa nếu sai).
    - Lọc hàng đợi từ: ưu tiên những từ có `aiCameraSupported === true`; nếu user chọn bài chưa có trong 250 lớp, hiện badge `"Video Practice Mode"` mở `VideoPlayerCard` thay vì chạy AI chấm sai.
  - **Rewrite `src/screens/TranslationScreen.tsx`:**
    - Chuyển luồng phone camera sang VisionCamera + `useOnDeviceIslr` offline.
    - Cài **Start/End Gesture Detector** theo vận tốc cổ tay (`wristVelocity`):
      - `Waiting for sign...` → khi tay bắt đầu di chuyển nhanh vượt ngưỡng → `Signing...` → khi tay dừng/hạ xuống `0.5s` hoặc đủ `T` frame → chạy inference + Rejection Gate → thêm từ chốt vào câu (có cooldown chống lặp từ).
    - Giữ bộ nút thao tác câu (tiếng Anh): **Undo**, **Clear**, **Speak**.
    - Giữ tùy chọn kết nối PC Webcam làm chế độ phụ trợ khi demo màn hình lớn.
- **Exact Commands:**
  ```powershell
  npx tsc --noEmit
  ```
- **Verification Gate:**
  - `npx tsc --noEmit` exit `0`.
  - Test trên điện thoại thật ở chế độ **Airplane Mode**:
    - `PracticeScreen`: Đếm ngược 3–2–1 → ghi 2.5s → hiện điểm đúng/sai rõ ràng, xương tay khớp vị trí tay thật.
    - `TranslationScreen`: Ký từng từ có khoảng nghỉ → câu hiển thị ổn định, không tự nhảy từ khi hạ tay xuống bàn.

---

### Phase 4 — Phiên bản Web Đa Nền Tảng & Bảo mật Gemini Proxy (1–2 tuần)

- **Inputs:** Shared domain (`data.types.ts`, `aslCurriculum.ts`, `islrContract.ts`) đã ổn định ở Phase 1–3.
- **Exact Architecture (Monorepo):**
  ```text
  SignBridge/
  ├── apps/
  │   ├── mobile/          # App Expo / React Native (code hiện tại)
  │   └── web/             # Next.js (App Router + TypeScript + Tailwind CSS)
  ├── packages/
  │   └── shared/          # types, aslCurriculum, islrContract, SM-2, aslGrammarParser
  └── backend/             # Firebase Rules + Proxy Endpoint (Cloud Function / Next.js Route)
  ```
- **Exact Web ML Pipeline (`apps/web/`):**
  - Camera: `navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' } })` (chạy trên HTTPS hoặc `localhost`).
  - Landmarks: `@mediapipe/tasks-vision` (WASM/WebGL) trích đủ 543 landmarks theo đúng `islrContract.ts`.
  - Model Inference: Chạy trong **Web Worker** (`onnxruntime-web` với model `.onnx` convert từ cùng nguồn, hoặc `@litertjs/core` chạy trực tiếp `.tflite`) để giữ UI React 60 FPS.
  - Nếu dùng SharedArrayBuffer / multi-thread WASM, cấu hình headers `Cross-Origin-Opener-Policy: same-origin` và `Cross-Origin-Embedder-Policy: require-corp` trong `next.config.ts`.
- **Bảo mật API Key Gemini (`src/services/ai.service.ts`):**
  - Không bundle `EXPO_PUBLIC_GEMINI_API_KEY` vào mã nguồn client Web/Production.
  - Tạo endpoint `/api/assistant` (Next.js Route Handler hoặc Firebase Cloud Function) giữ key ở server env, kiểm tra Firebase ID Token (`Authorization: Bearer <idToken>`) và giới hạn tốc độ theo `uid`.
- **Verification Gate:**
  - Học 1 bài trên Web → đăng nhập cùng tài khoản Google/Email trên Android → thấy tiến độ và XP khớp ngay lập tức.
  - Chạy cùng 10 video test qua Web Worker và Python (`verify_islr_tflite.py`) → nhãn Top-1 trùng khớp ≥ 95%.

---

### Phase 5 — Kiểm thử Tương đương, Nghiệm thu & Rollback (2–3 ngày)

1. **Parity Check (Python vs. Android vs. Web):**
   - Dùng 10 clip chuẩn đã trích landmark, đẩy qua Python TFLite, Android `react-native-fast-tflite` và Web Worker.
   - Đảm bảo sai số xác suất đầu ra `max(|p_android - p_python|) < 1e-4`.
2. **Tiêu chí Go/No-Go (Định lượng):**
   - [ ] **Macro-F1 ≥ 0.85** trên tập kiểm thử ngoài huấn luyện (tối thiểu 3 người ký khác nhau, mỗi người 10 từ × 3 lượt).
   - [ ] **False Positive Rate ≤ 5%** trên 100 lượt thử nghiệm đứng yên, gãi đầu, hoặc ký động tác ngoài 250 lớp.
   - [ ] **Android Latency p95 ≤ 800 ms** (tính từ lúc kết thúc ghi động tác đến khi hiện kết quả lên UI), preview ≥ **24 FPS**.
   - [ ] **Offline 100%:** Toàn bộ tính năng Practice & Translate chạy bình thường khi tắt Wi-Fi / bật Airplane Mode.
   - [ ] **100% English UI:** Không còn chuỗi tiếng Việt ở màn hình người dùng.
3. **Kế hoạch Rollback:**
   - Giữ nhánh/tag git trước khi tích hợp VisionCamera (`git tag pre-islr-migration`).
   - Lưu bảng đối chiếu `islr_labels_250.json` gắn chặt với `version` + `checksumSha256` của `islr_model.tflite`; nếu một bản model mới giảm độ chính xác hoặc crash trên một dòng máy, quay về đúng cặp `(model, labels)` trước đó.

---

## 4. Cẩm nang tránh bẫy cho Agent (Pitfalls & Stop Triggers)

### 4.1. Các bẫy kỹ thuật thực tế cần tránh
- **MediaPipe Python version:** Không nâng `mediapipe` lên `>= 0.10.30` trong `.venv` nếu dùng `mp.solutions.holistic` (các bản `0.10.30+` đã bỏ `mp.solutions`). Giữ `mediapipe==0.10.21` hoặc chuyển hẳn sang `mp.tasks.vision`.
- **TFLite Select TF Ops (`FlexTensorListReserve`):** Một số notebook GRU/LSTM trên Keras xuất ra file `.tflite` đòi `Flex` ops (làm APK phình lớn và `react-native-fast-tflite` báo lỗi không chạy được). Phải test ngay ở **Phase 0** bằng interpreter chuẩn không Flex; nếu dính Flex, dùng `unroll=True` / `Conv1D` / export lại với fixed `T`.
- **Thiếu `metro.config.js`:** Metro mặc định không bundle đuôi `.tflite`. Không thêm `'tflite'` vào `resolver.assetExts` sẽ gây lỗi `Unable to resolve module ... .tflite`.
- **Android Face Mesh 478 vs 468 điểm:** `FaceLandmarker` mới của MediaPipe Tasks trả 478 điểm (thêm 10 điểm tròng mắt). Khi ghép tensor `[T, 543, 3]`, **chỉ lấy 468 điểm đầu tiên** (`0..467`).
- **Đảo tay trái/phải ở camera trước:** Đảm bảo thứ tự `Left Hand (468..488)` và `Right Hand (522..542)` trên Android/Web nhất quán với hướng ảnh mà model Kaggle đã học.

### 4.2. Điều kiện dừng lại hỏi người dùng (Stop & Escalate)
Agent thực thi **phải dừng và báo cáo** (không tự ý đoán) nếu gặp một trong các tình huống sau:
1. Không tải được file trọng số/TFLite có sẵn từ cả `JosephZahar` và `swethasubu93` (cần hỏi người dùng có muốn chạy train lại trên Colab/Kaggle hay dùng nhánh PyTorch `jaganov`).
2. Máy dev chưa cài **JDK 17** hoặc thiết bị Android thật không có kết nối `adb` khi bước vào Phase 2.
3. File `.tflite` xuất ra bắt buộc dùng Flex delegate làm thay đổi cấu trúc build Android vượt phạm vi `react-native-fast-tflite` chuẩn.
