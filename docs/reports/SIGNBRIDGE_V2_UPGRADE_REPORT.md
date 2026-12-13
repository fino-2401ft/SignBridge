# Báo cáo Tổng hợp Nâng cấp Toàn diện — SignBridge v2

> **Tài liệu đối chiếu:** Mốc cơ sở *Đồ án Chuyên ngành 1 (`DACN1_VoThanhLong23IT147_NguyenLeQuocAnh23IT005`)* so với phiên bản **SignBridge v2** hiện tại (ngày cập nhật: `2026-12-13`).  
> **Mục đích sử dụng:** Tổng hợp đầy đủ toàn bộ nâng cấp về kiến trúc AI, thuật toán nhận diện ngoại tuyến, giao tiếp hai chiều trực tiếp, tổng hợp Sign Avatar 2.5D, sư phạm ASL, UI/UX và kết quả kiểm thử định lượng để phục vụ trực tiếp cho các Chương 1–5 của báo cáo đồ án / khóa luận tốt nghiệp.

---

## 1. Bối cảnh và Bước nhảy Kiến trúc từ Mốc DACN1 lên SignBridge v2

Ở mốc **DACN1 (SignBridge v1)**, ứng dụng đã đặt được nền móng ban đầu gồm luồng học tập căn bản (từ điển, flashcard, video mẫu), hệ thống xác thực Firebase và mô hình thử nghiệm **SignBiLSTM** nhận diện từ đơn. Tuy nhiên, quá trình đánh giá thực tế trên thiết bị di động cho thấy 5 điểm nghẽn lớn:
1. **Độ trễ và sai hướng khung hình trên camera:** Việc gọi lặp lại `takePictureAsync({ skipProcessing: true })` từ `expo-camera` để gửi ảnh qua WebSocket lên server Python chỉ đạt tốc độ thực tế rất thấp (~2–4 FPS) và làm lệch hướng ảnh, đồng thời phụ thuộc hoàn toàn vào máy chủ PC bên ngoài.
2. **Khoảng trống từ vựng & mô hình AI:** Checkpoint thử nghiệm `models/best_bilstm.pth` chỉ được huấn luyện trên **28 lớp** (tập dữ liệu tự thu 1.179 video, đặc trưng `30 × 258` không gồm khuôn mặt), gây lệch pha khi người dùng luyện các từ vựng ngoài phạm vi mô hình.
3. **Giao tiếp mới dừng ở một chiều rời rạc:** Chưa có vòng lặp hội thoại khép kín giữa Người Điếc và Người Nghe (thiếu chuẩn hóa ngữ pháp ASL ↔ tiếng Anh, thiếu giọng nói thật và chưa có bộ tổng hợp chuyển động ký hiệu tự động cho từ chưa có video quay sẵn).
4. **Sư phạm & Tương tác còn đơn giản:** Bài học đi thẳng từ video từ đơn sang trắc nghiệm; từ điển dùng thẻ chữ viết tắt phẳng; màn hình Hồ sơ (`ProfileScreen`) có chỉ số XP/Streak/biểu đồ chưa lưu thực tế sau luyện tập; một số lỗi bóng đổ và lấn khung trên Android.
5. **Độ ổn định trợ lý AI:** OpenRouter từng gặp lỗi giới hạn hạn mức (`limit: 0` / `429`), chưa tận dụng được Free Tier trực tiếp từ Google AI Studio.

**SignBridge v2** khắc phục toàn diện các hạn chế trên theo hướng **Offline-First AI trên Android + Multimodal Cloud LLM cho Ngôn ngữ & Giọng nói**, biến sản phẩm từ công cụ học từ đơn thành **nền tảng học tập và phiên dịch ngôn ngữ ký hiệu hai chiều hoàn chỉnh**.

---

## 2. Bảng So sánh Tổng quan: SignBridge DACN1 (v1) vs SignBridge v2

| Hạng mục | Mốc DACN1 (v1) | SignBridge v2 (Hiện tại) | Giá trị nâng cấp cốt lõi |
| :--- | :--- | :--- | :--- |
| **Mô hình nhận diện AI** | `SignBiLSTM` (2-layer BiLSTM PyTorch `best_bilstm.pth`), **28 lớp** tự thu (1.179 video), không dùng khuôn mặt (`30 × 258`). | **Google ISLR 1st Place (`hoyso48`)** TFLite (`11.242.036` byte, MIT License), **250 lớp ASL**, đầu vào chuẩn hóa `[-1, 543, 3]`, tối ưu thành **76 Face XY + 42 Hand XYZ** (`NaN`). | Tăng gấp **8,9× số lớp từ vựng**; chuẩn hóa quốc tế Google Kaggle ISLR; giữ ngữ nghĩa biểu cảm/vị trí vùng mặt. |
| **Kiến trúc thực thi AI** | Chạy PyTorch trên **PC WebSocket server** (`scripts/ai_websocket_server.py`), phụ thuộc mạng LAN/PC. | **100% On-Device Offline** trên Android qua **VisionCamera Frame Processor + MediaPipe Tasks + LiteRT (`react-native-fast-tflite`)**. | Loại bỏ hoàn toàn server ngoài; hoạt động bình thường khi bật **Airplane Mode**; độ trễ thấp, bảo mật dữ liệu camera tại máy. |
| **Pipeline thu hình Camera** | `expo-camera` + `takePictureAsync`, chưa có khóa FPS độ phân giải thấp, chưa có khung xương trên preview. | `react-native-vision-camera` (`640×480 @ 30 FPS`), plugin Kotlin gốc `HolisticLandmarkPlugin.kt` (GPU Delegate + fallback CPU, Face chạy xen kẽ frame), `SkeletonOverlay.tsx` khớp tỷ lệ `COVER` + `CameraHudAlerts.tsx`. | Tương tác thời gian thực mượt mà; phản hồi trực tiếp khung xương tay, cảnh báo mất tay/ánh sáng yếu (`luma`). |
| **Chiều giao tiếp (Translate)** | Nhận diện từ rời rạc một chiều Sign → Text. | **Live Two-Way Bridge** hợp nhất trên `TranslationScreen.tsx`: chuyển Camera trước/sau, bộ ghép câu ngữ pháp ASL→English ngoại tuyến (`aslToEnglishGrammar.ts`) + ngữ điệu (`Statement \| Question ? \| Negative`) + xem trước tự động, **Fast MP3 TTS (~427 ms)** có fallback Gemini TTS, chiều ngược **Voice/Text → Chuỗi Video/Avatar + Progressive Karaoke Card + Flip 180°**. | Hiện thực hóa trọn vẹn tên gọi **SignBridge** — cầu nối giao tiếp trực diện mượt mà giữa Người Điếc và Người Nghe trên một thiết bị. |
| **Tổng hợp hình ảnh ký hiệu** | Chưa có (chỉ phát `.mp4` nếu có sẵn; thiếu video thì không minh họa được). | **Sign Avatar 2.5D Offline 3 tầng** (`avatarCanvasHtml.ts`, HTML5 Canvas + CSP `default-src 'none'`): **250 từ ISLR** (`islr_avatar_250.json`) + **39 video ngoài ISLR** (`video_avatar_extras.json`) + **23 Studio Demo 36 keyframe** (`demo_studio_avatar.json`), tổng ~`1,24 MB`. | Mọi từ ISLR-250 và toàn bộ 62 từ có video cục bộ đều có Sign Avatar mượt mà (`Catmull-Rom`, `stabilizeClip`), Scrubber kéo tua, `0.25x–1.0x`, `Loop`, `Zoom 1.35x`, `Skeleton` phân màu. |
| **Phương pháp sư phạm** | Học qua video đơn và quiz 4 lựa chọn cơ bản. | **Giáo trình ASL 4 chặng** (`aslCurriculum.ts`), **Bài học 1 (Introduction to ASL) đa phương tiện 3 Module** nhúng trực tiếp trình phát Video người thật & 3D Avatar + 5 thông số ASL, đồng bộ Unit 1–5 100% ISLR-250, khóa tuần tự kết hợp **chi `100 XP` mở khóa sớm Unit**. | Học đúng bản chất ngôn ngữ ASL ngay từ bài mở đầu; điểm XP có giá trị sử dụng thực tế trong lộ trình học. |
| **Luyện hội thoại & Nội dung mở** | Chưa có. | **Interactive Roleplay Studio** (3 kịch bản đời thực kèm màn hình **Scenario Briefing** + `AI Gloss Tutor`) và **Creator Studio & Community Decks** (không giới hạn 15 từ, tìm kiếm đa từ khóa theo câu, Public/Private trên Firestore). | Nâng từ "học từ đơn" lên "luyện hội thoại tình huống" và "hệ sinh thái nội dung cộng đồng". |
| **Chế độ Luyện tập (`PracticeScreen`)** | Một màn hình luyện từ đơn theo danh mục cố định. | Thanh chuyển **3 chế độ** (`Units` \| `Roleplay` \| `Free`): chế độ `Units` **tự động nhận diện rảnh tay (Hands-Free Auto-Detect)** bỏ bước đếm ngược 3-2-1 kèm nút `Pause / Start`, `Roleplay` tích hợp, và `Free` (ký tự do 250 từ + `Undo`/`Clear`/`Speak`). | Luyện tập liên tục tự nhiên không phải bấm nút lặp lại giữa mỗi cử chỉ. |
| **Trợ lý AI & Giọng nói** | Dùng OpenRouter đơn lẻ (từng gặp lỗi quota `limit: 0`). | **Gemini Free Tier** (`gemini-3.5-flash-lite` / `2.5-flash` / `2.0-flash`) cho Chatbot, AI Gloss Tutor, Live Bridge (có ngữ cảnh hội thoại `recentTurns`) + **Fast MP3 TTS (~427 ms)** ưu tiên trước và fallback **Gemini TTS** (`gemini-2.5-flash-preview-tts`). | Giảm độ trễ đọc câu từ >15s xuống dưới 0,5s, loại bỏ lỗi timeout `Voice unavailable`. |
| **Từ điển & Thư viện Media** | Thẻ nền chữ cái phẳng (`BA`, `BL`), nhiều từ phát trực tiếp URL mạng dễ giật. | `DictionaryScreen.tsx` chuẩn `#F8FAFC`/`#0EA5E9` với **62 video `.mp4` cục bộ** & **62 ảnh thumbnail `.jpg` thật** (`sign_thumbs/`), tự động **sắp xếp 5 tầng theo chất lượng Video + 3D Studio**, chip lọc `AI Avatar`, và thẻ **Featured ASL Dictionary** cỡ lớn ngay đầu Trang chủ. | Từ điển nổi bật, dễ truy cập, phát video tức thì và luôn đưa những từ có Video + 3D rõ nét nhất lên đầu. |
| **Hồ sơ, Gamification & UI/UX** | Chỉ số hồ sơ bằng `0`, chưa lưu lịch sử luyện tập, chưa có BXH, lỗi bóng đổ/cắt khung Android. | **100% English Anti-AI-Slop UI**, `LearningPathScreen` cuộn mượt toàn trang, **3 Bảng xếp hạng (`Total XP`, `Day Streak`, `Signs Mastered`) + Modal xem thành tích thành viên**, tải ảnh đại diện native từ **Thư viện / Camera (`expo-image-picker`)**, sửa hiển thị trọn vẹn khung **Achievements**, biểu đồ 7 ngày XP & Accuracy thật. | Trải nghiệm di động hoàn chỉnh, tăng động lực cạnh tranh và cá nhân hóa hồ sơ người học. |

---

## 3. Chi tiết 5 Trụ cột Nâng cấp Toàn diện

### 3.1. Trụ cột 1: Nâng cấp Lõi AI Nhận diện On-Device Offline & Pipeline Android

#### a) Từ SignBiLSTM (Server PC, 28 lớp) sang Google ISLR 1st Place (On-Device, 250 lớp)
- **Mốc DACN1:** Mô hình `SignBiLSTM` (2 tầng LSTM hai chiều `hidden=128`, Mean Pooling, LayerNorm, `Linear(256→128) + GELU + Dropout(0.3) + Linear(128→28)`) chạy qua checkpoint `models/best_bilstm.pth` trên server Python (`scripts/ai_websocket_server.py`). Độ chính xác cao trên tập test tự thu nội bộ (`96.6%` val / `95.4%` test trên 28 lớp) nhưng bị giới hạn ở quy mô 28 từ và phụ thuộc server PC + Wi-Fi.
- **SignBridge v2:** Đưa thẳng checkpoint vô địch cuộc thi Kaggle *Google - Isolated Sign Language Recognition* của **hoyso48** vào ứng dụng tại `assets/models/islr_model.tflite` (`11.242.036` byte ≈ `10,72 MB`, **MIT License**, `0` custom ops / `0` FlexOps) cùng từ điển 250 nhãn (`assets/models/islr_labels_250.json`, từ `TV` đến `zipper`).
- **Hợp đồng toàn vẹn (`src/ml/islrContract.ts`):**
  - Ràng buộc cặp `(model, labels)` qua hai mã băm **SHA-256** bất biến (`modelSha256 = f55a2bb1...`, `labelsSha256 = 28391415...`) trong `ACTIVE_ISLR_MODEL` (`version: '1st-place-hoyso48-v1'`).
  - Bổ sung hàm `softmax(logits)` trước bước đánh giá tin cậy vì `hoyso48` trả raw logits (`[-2.09, +2.02]`), kết hợp bộ lọc chống nhận nhầm (`minHandPresentRatio = 0.25`, `minMotionScore = 0.012`, `minConfidence = 0.65`, `minMargin = 0.15`) và cắt bỏ frame rảnh hai đầu (`trimIdleHandFrames`).

#### b) Tối ưu hóa Native Android (`HolisticLandmarkPlugin.kt`) dựa trên Phân tích Đồ thị Mô hình
Qua kiểm tra trực tiếp đồ thị FlatBuffer (`docs/reports/GOOGLE_ISLR_PHASE0.md`) và thí nghiệm che đặc trưng (Face Ablation) trên toàn bộ 250 clip thật, nhóm đã phát hiện 3 tính chất quyết định kiến trúc Android:
1. Mô hình `hoyso48` chỉ đọc **118 / 543 landmark**: gồm **76 điểm Face Mesh** `(x, y)` (40 điểm môi, 32 điểm mắt, 4 điểm sống mũi; lấy landmark `17` làm tâm chuẩn hóa), **21 điểm tay trái** `(x, y, z)`, **21 điểm tay phải** `(x, y, z)`, và **0 / 33 điểm Pose (`WINNER_POSE_REQUIRED = false`)**.
2. Thí nghiệm che Face Mesh chứng minh **bắt buộc giữ `FaceLandmarker`** và **tuyệt đối không điền `0.0` cho điểm thiếu**:

| Cấu hình đầu vào (250 clip thật) | Số clip đúng / 250 | Độ chính xác Top-1 | Chênh lệch so với đầy đủ |
| :--- | :---: | :---: | :---: |
| Đầu vào đầy đủ `[T, 543, 3]` | `216 / 250` | **86,4%** | Mốc chuẩn |
| Chỉ giữ **76 Face XY + 42 Hand XYZ** (`T = 30`, còn lại `NaN`) | `214 / 250` | **85,6%** | `0,0%` sai khác so với Full `T = 30` (`max_logit_delta = 0,0`) |
| Bỏ mặt, điền **`NaN`** cho Face | `177 / 250` | **70,8%** | Giảm **15,6 điểm %** |
| Bỏ mặt, điền **`0.0`** cho Face | `47 / 250` | **18,8%** | Giảm **67,6 điểm %** (làm lệch chuẩn hóa tâm `17`) |

3. **Áp dụng vào Kotlin Plugin (`android/.../ml/HolisticLandmarkPlugin.kt`):**
   - **Loại bỏ hoàn toàn `PoseLandmarker`**, chỉ nạp `HandLandmarker` và `FaceLandmarker` (cho phép Face chạy xen kẽ frame và giữ cache 76 điểm gần nhất).
   - Kích hoạt `Delegate.GPU` kèm fallback `Delegate.CPU`.
   - Chuẩn hóa ảnh YUV_420_888 theo đúng `rotationDegrees`, downsample cạnh ngắn về `240px` (`TARGET_SHORT_EDGE = 240`), tính độ sáng trung bình `luma` từ mặt phẳng Y, và khởi tạo toàn bộ buffer `1629` float (`543 × 3`) bằng `Float.NaN`.
   - Cấu hình `useCameraFormat` ở mức `640×480 @ 30 FPS` trên cả `PracticeScreen.tsx`, `TranslationScreen.tsx`, `RoleplaySessionScreen.tsx` để giữ preview nhẹ và ổn định.

#### c) Số liệu Nghiệm thu Định lượng Phase 5 (`docs/reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md`)
- **Kiểm chứng Parity Python ↔ TypeScript/Android (10 clip thật qua cả 6 người ký):**
  - Đồng thuận Top-1 & Rejection Gate: **10 / 10 (100%)**.
  - Sai số `resampleFrames543` vs `np.rint`: **`0`** (bit-exact IEEE 754 `roundHalfToEven`).
  - Sai số xác suất sau `softmax`: **`2,980 × 10⁻⁸`** (vượt xa ngưỡng yêu cầu `< 10⁻⁴`).
- **Độ chính xác trên 250 clip thật (6 người ký khác nhau, mỗi lớp 1 clip đại diện):**
  - Variable-`T`: **86,4%** Top-1 (`216 / 250`), Macro-F1 **0,824**.
  - Android Sparse (`76 Face XY + 42 Hand XYZ`, `0 Pose`, `NaN`, `T = 30`): **85,6%** Top-1 (`214 / 250`), Macro-F1 **0,818**; đạt **85,0% – 93,9%** trên 4/6 người ký (`34304`: 93,9%, `15662`: 93,0%, `11672`: 87,2%, `48118`: 85,0%).
- **Kiểm thử Chống Nhận Nhầm (False Positive Rejection — 100 lượt):**
  - 50 lượt không có tay (`HANDS OUT`) + 50 lượt giữ tay đứng yên: **`0 / 100` (`0,0%` False Positive)** (yêu cầu `<= 5,0%`).
- **Độ trễ suy luận CPU (PC XNNPACK, `T = 30`):** `p50 = 4,44 ms`, `p95 = 6,15 ms`, `max = 14,61 ms`.

#### d) Nâng cấp UX & Lớp phản hồi trực quan (`SkeletonOverlay.tsx`, `CameraHudAlerts.tsx`, `LiveCameraHud.tsx`)
- Vẽ khung xương bàn tay khớp 100% tỷ lệ `COVER` giữa khung camera và khung hiển thị dọc/ngang; đồng thời hỗ trợ **máy trạng thái 5 bước** (`idle → countdown 3-2-1 → recording 2.5s → evaluating → feedback`) trong chế độ luyện Unit, và bộ tách cử chỉ tự động theo vận tốc cổ tay (`useFreeSignDetector.ts`) ở chế độ dịch trực tiếp và Free Sign.

---

### 3.2. Trụ cột 2: Live Two-Way Bridge — Hội thoại Hai chiều Trực tiếp

Biến tab **Translate** (`src/screens/TranslationScreen.tsx` kết hợp `src/hooks/useLiveBridge.ts`, `src/services/bridgeAi.service.ts`, `src/services/bridgeAudio.service.ts`) thành phòng phiên dịch giao tiếp trực diện hai chiều giữa **Người Điếc** và **Người Nghe**:

1. **Chiều Người Điếc → Người Nghe (`Sign → Natural English → Speech`):**
   - Người Điếc thực hiện ký hiệu trước camera trước hoặc camera sau (chuyển đổi nhanh bằng nút đổi cam trên khung hình).
   - Bộ tách cử chỉ tự động (`useFreeSignDetector`) ghi nhận chuỗi từ Gloss offline qua `useOnDeviceIslr` và hiển thị ngay thanh từ đã nhận.
   - Khi bấm **`Speak`**:
     - `naturalizeAslGloss` (Gemini 2.0/2.5/3.5 Flash) chuyển chuỗi ASL Gloss thô (ví dụ `MORNING WATER PLEASE`) thành câu tiếng Anh tự nhiên (*"Good morning, could I please have some water?"*); nếu ngoại tuyến, tự dùng bộ ghép câu dự phòng (`offline_fallback`).
     - `speakTextWithGeminiTts` gọi `gemini-2.5-flash-preview-tts` (giọng `Kore`), nhận luồng PCM 16-bit và đóng gói ngay thành WAV `data:audio/wav;base64,...` (`pcmBase64ToWavDataUri` + `parsePcmSampleRate`) để phát qua loa bằng `expo-av` (không cần cài thêm thư viện native như `expo-speech` hay `expo-file-system`).
     - Nếu không có mạng/API TTS: ứng dụng giữ nguyên câu văn bản, **rung phản hồi 40 ms** và gắn trạng thái ngay trên bong bóng hội thoại.

2. **Chiều Người Nghe → Người Điếc (`Voice / Text → ASL Sequence + Avatar / Video + Flip 180°`):**
   - Người Nghe bấm nút **`Reply`** để mở bottom sheet gọn (tạm dừng camera ngay để tránh xung đột phần cứng): có thể **nhập văn bản** (kèm các câu mẫu nhanh) hoặc **Record voice** tối đa 10 giây (`.m4a` đọc qua `XMLHttpRequest` + `FileReader` thành base64 gửi Gemini hiểu trực tiếp).
   - `translateToAslSequence` dịch sang **chuỗi ASL Gloss chuẩn ngữ pháp**, đính kèm **gợi ý biểu cảm khuôn mặt (`NmmCue`)** (như *Raised eyebrows — Question*, *Furrowed — WH-question*) và ghi chú ngữ pháp.
   - `SignSequencePlayer.tsx` phát nối tiếp từng từ bằng **Video** hoặc **Sign Avatar** (tự động dùng Sign Avatar cho những từ chưa có video quay thật, kèm **bước đánh vần chữ cái `A–Z`** chỉ khi từ nằm ngoài cả 51 video và 289 Avatar), đồng thời có nút **`Flip 180°`** (`Partner view`) để đặt điện thoại giữa bàn cho người đối diện xem thuận chiều.
   - **Quản lý xung đột phần cứng (`exclusive()` + `generation` token trong `bridgeAudio.service.ts`):** Mọi thao tác thu micro, phát TTS, mở modal hoặc chạy nền đều khóa camera/loa tuần tự, đảm bảo camera tự hoạt động lại bình thường sau khi đóng micro hay video.

---

### 3.3. Trụ cột 3: Hệ thống Sign Avatar 2.5D Offline (289+ Ký hiệu)

Giải quyết triệt để tình trạng "từ điển hoặc câu dịch có chữ nhưng không có minh họa trực quan":

1. **Thư viện chuyển động 2 tầng gọn nhẹ (~1,02 MB cho toàn bộ 289 ký hiệu):**
   - **Tầng 1 — 250 từ Google ISLR (`assets/avatar/islr_avatar_250.json`, `941.174` byte):** Script `scripts/build_avatar_250.py` trích 18 keyframe chuẩn hóa cho đủ 250 lớp từ clip parquet gốc, có bộ nội suy khuỷu tay khi khuất khung (`resting_elbow`).
   - **Tầng 2 — 39 video mẫu ngoài ISLR (`assets/avatar/video_avatar_extras.json`, `133.990` byte):** Script `scripts/build_video_avatar_extras.py` dùng `mediapipe.solutions.holistic` trích tọa độ từ toàn bộ 39 video `.mp4` địa phương ngoài tập ISLR-250 (`asl_a`..`asl_w`, `baby`, `eat`, `father`, `five`, `friend`, `goodbye`, `help`, `mother`, `need`, `one`, `school`, `sorry`, `ten`, `three`, `two`, `understand`, `want`, `work`), chuẩn hóa đẳng hướng (`aspect = height / width`) để tay không bị méo theo tỷ lệ `16:9`.
   - `src/data/avatarMotionCatalog.ts` gộp cả 2 nguồn (ưu tiên ISLR-250 khi trùng nhãn, tự ánh xạ alias chữ cái `A..W` từ `asl_a..asl_w`), giúp toàn bộ **51/51 video cục bộ** và **250/250 lớp ISLR** đều có bản **Sign Avatar**.

2. **Bộ dựng đồ họa Canvas 2.5D 100% Offline (`src/components/avatar/avatarCanvasHtml.ts`):**
   - Chạy trong `WebView` với **Content-Security-Policy nghiêm ngặt** (`default-src 'none'`), **0 link CDN / font ngoài**, hoạt động hoàn toàn khi ngoại tuyến.
   - **Chuyển động mượt (`Catmull-Rom Spline`) & Giải phẫu chính xác:** Nội suy đường cong bậc ba `blendCatmull` qua 4 điểm lân cận, nhịp thở nhẹ, **chớp mắt tự nhiên mỗi ~3,6 giây**, cẳng tay neo trực tiếp vào khớp cổ tay thực `hand[0]`, tay áo vuốt thon nối vai không kẽ hở, vẽ ngón tay hai lượt liền mạch, đổ bóng lòng bàn tay và vẽ ngón cái sau cùng để tách lớp rõ cho các ký hiệu nắm tay (`A`, `S`, `E`, `Yes`, `Please`).
   - **Bộ công cụ học chuyên sâu tích hợp trong overlay (`VideoModal.tsx` & `SignSequencePlayer.tsx`):**
     - **Interactive Scrubber:** Chạm hoặc kéo trực tiếp trên thanh tiến độ để soi từng tư thế tay.
     - **4 mức tốc độ:** `1.0x → 0.75x → 0.5x → 0.25x` (siêu chậm cho động tác nhanh).
     - **`Loop` & `Zoom 1.35x`:** Tự lặp mượt khi học từ đơn và phóng cận cảnh vùng tay – thân trên.
     - **`Skeleton` nâng cao (tắt mặc định để gọn, bật 1 chạm):** Phân màu 2 tay (**Indigo** tay trái / **Sky Blue** tay phải), chấm sáng 5 đầu ngón tay và **Motion Ribbon** (vệt quỹ đạo 10 điểm mờ dần kèm mũi tên hướng chuyển động cổ tay).

---

### 3.4. Trụ cột 4: Sư phạm ASL 4 Chặng, Interactive Roleplay Studio & Creator Studio

1. **Giáo trình ASL 4 Chặng chuẩn sư phạm (`src/data/aslCurriculum.ts`, `LessonScreen.tsx`, `scripts/seed.cjs` v5):**
   - Mỗi Unit không còn là danh sách từ rời rạc mà có 4 phần rõ ràng:
     1. *Concept & Grammar Card* (quy tắc *Time-First*, *Topic-Comment*, vai trò *NMS*, văn hóa Người Điếc).
     2. *Phân tích 5 thông số ASL* cho từng từ (*Handshape*, *Location*, *Movement & Orientation*, *NMS*, *Common Confusion / Example Gloss*).
     3. *Bài tập đa dạng* (chọn chữ, chọn nghĩa, ghép thẻ câu đúng ngữ pháp ASL).
     4. *Thực hành AI Camera* (đồng bộ 50 từ Unit 1–5 100% thuộc tập ISLR-250; gắn nhãn `AI Camera Ready` hoặc `Video Guide`; khóa tuần tự Unit trong `PracticeScreen.tsx` theo tiến độ `Learn`).
   - Bổ sung công cụ kiểm duyệt chất lượng video mẫu tự động `scripts/verify_reference_videos.py` chạy trực tiếp video qua MediaPipe + `winner.tflite` để kiểm chứng nhãn Top-1 và độ tin cậy trước khi đưa vào giáo trình.

2. **Interactive Roleplay Studio & AI Gloss Tutor (`RoleplayHubScreen.tsx`, `RoleplaySessionScreen.tsx`, `src/data/roleplayScenarios.ts`, `src/services/aiGlossTutor.service.ts`):**
   - 3 kịch bản hội thoại thực tế (*Morning Coffee Shop*, *Visiting a Friend's Home*, *Picking Favorite Colors*) xây dựng từ tập từ vựng đã vượt qua kiểm thử video/AI, có đối thoại NPC bằng chuỗi video/avatar và gợi ý NMM từng lượt (`+25 XP` mỗi kịch bản).
   - Hỗ trợ song song **AI Camera** (`useOnDeviceIslr` offline) và chế độ **Gloss Builder** (sắp xếp thẻ từ ASL).
   - Tích hợp **AI Gloss Tutor** (Gemini Free Tier) cho phép người học nhập tự do một câu tiếng Anh hoặc câu trả lời tình huống để AI dịch sang ASL Gloss, gợi ý biểu cảm khuôn mặt và gắn sẵn các từ có trong thư viện.

3. **Creator Studio & Community Decks (`CreatorStudioScreen.tsx`, `DeckEditorScreen.tsx`, `src/services/communityDeck.service.ts`):**
   - Cho phép người dùng tự biên soạn bộ từ vựng cá nhân (3–15 từ, gắn thẻ phân loại, theo dõi tỷ lệ từ `AI Ready`), lưu dưới dạng **Private** (*My Decks*) hoặc xuất bản **Public** (*Community Decks*), tìm kiếm/lưu bản sao bộ cộng đồng về máy và bấm **Practice Now** để mở thẳng vào chế độ `Units` của `PracticeScreen.tsx`.

---

### 3.5. Trụ cột 5: Hiện đại hóa UI/UX, Từ điển Trực quan & Hồ sơ Dữ liệu Thật

1. **Chuẩn hóa Giao diện Anti-AI-Slop (100% English UI):**
   - Loại bỏ toàn bộ chuỗi tiếng Việt còn sót trên giao diện người dùng (kiểm toán toàn bộ `src/`), loại bỏ emoji spam, khắc phục lỗi khung bóng quá to đè chữ trên Android.
   - Bảng màu thống nhất hiện đại: nền `#F8FAFC`, bề mặt `#FFFFFF`, viền `#E2E8F0`, chữ chính `#0F172A`, chữ phụ `#64748B`, màu nhấn Sky Blue `#0EA5E9` / `#0284C7`.
   - **Bottom Tab Bar 5 mục gọn** (`Home`, `Learn`, `Practice`, `Translate`, `Profile`), gắn lối tắt `Dictionary` ở vị trí Quick Action đầu tiên trên `HomeScreen` và thanh điều hướng trên `Learn`.
2. **Trang chủ (`HomeScreen.tsx`) & Từ điển (`DictionaryScreen.tsx`):**
   - `HomeScreen` bổ sung minh họa vector/ảnh riêng, Banner Hero tiến độ + Streak, lưới Quick Actions 4 nút, **Featured Card nổi bật cho Interactive Roleplay**, và dải **Daily Signs** cuộn ngang.
   - `DictionaryScreen` hiển thị bộ đếm `{signs.length} signs · {avatarCount} with Sign Avatar`, chip lọc nhanh **`AI Avatar`**, ảnh thumbnail thật trích từ **51 video mẫu** (`src/utils/signThumbMap.ts`, `assets/sign_thumbs/`), badge năng lực **`Video + AI` / `Sign Avatar` / `Video`**, và sửa `VideoPlayerCard.tsx` ưu tiên phát `.mp4` cục bộ thay vì tải lại qua Cloudinary.
3. **Hồ sơ & Lưu trữ Tiến độ Thật (`ProfileScreen.tsx`, `src/hooks/useProgress.ts`, `src/components/ui/UserAvatar.tsx`):**
   - Ghi thật kết quả luyện tập AI Camera (`recordPracticeSuccess`) và hoàn thành Roleplay (`recordRoleplaySuccess`) lên Firestore: `totalXP`, `streakDays`, `dailyActivity`, `practicedSigns`, `completedRoleplays`, `quizScores`.
   - Bổ sung ảnh bìa hồ sơ, avatar kèm bộ preset/fallback đồng bộ, **5 huy hiệu thành tích động** (*5-Day Streak*, *Quick Learner*, *Camera Pro*, *Roleplay Ready*, *Unit Explorer*) và **biểu đồ 7 ngày XP + độ chính xác thực tế**.
4. **Nâng cấp AI Hỏi đáp (`src/services/ai.service.ts`):**
   - Tự động nhận diện loại khóa trong `EXPO_PUBLIC_GEMINI_API_KEY`: gọi thẳng Google Gemini Free Tier (`gemini-3.5-flash-lite`) hoặc fallback sang OpenRouter (`sk-or-...`), xử lý rõ ràng thông báo quá tải/hết hạn thay vì treo hoặc báo lỗi `limit: 0`.

---

### 3.6. Các Nâng cấp Mới Nhất (Giai đoạn Hoàn thiện Sản phẩm & Demo Thực tế)

So với bản nháp đầu của báo cáo `SIGNBRIDGE_V2_UPGRADE_REPORT.md`, phiên bản chốt hiện tại đã bổ sung thêm **8 nhóm cải tiến lớn** nhằm tối ưu hoàn toàn trải nghiệm người dùng và độ ổn định khi trình diễn trực tiếp trên Samsung Galaxy S23:

1. **Bộ máy Ngữ pháp ASL → Tiếng Anh Ngoại tuyến & Theo Ngữ cảnh (`src/utils/aslToEnglishGrammar.ts`, `src/services/bridgeAi.service.ts`, `src/screens/TranslationScreen.tsx`):**
   - Chuyển đổi trực tiếp chuỗi Gloss rời rạc thành câu tiếng Anh đầy đủ ngay cả khi ngoại tuyến (hỗ trợ quy tắc *Time-First*, *Topic-Comment*, câu hỏi WH/Yes-No, câu đề nghị lịch sự và từ chối theo ngữ cảnh đối thoại `recentTurns`, ví dụ ký `NO WATER` sau câu hỏi lựa chọn đồ uống sẽ tự dịch thành *"No thanks, just some water, please."*).
   - Bổ sung thanh chọn ngữ điệu **`Statement | Question ? | Negative`**, xem trước câu tự động (debounce `600 ms`), nút `Undo` trực tiếp và **Progressive Full-Sentence Karaoke Card** trong `SignSequencePlayer.tsx` (hiển thị trọn câu dịch và tô màu tiến độ từng từ khi phát chuỗi Video/Avatar).

2. **Tăng tốc Đọc Loa Ngoài (Fast MP3 TTS) & Khắc phục Ghi âm Samsung OneUI (`src/services/bridgeAudio.service.ts`, `src/hooks/useLiveBridge.ts`):**
   - Phát hiện `gemini-2.5-flash-preview-tts` thường vượt ngưỡng 20s gây lỗi `Voice unavailable`; bổ sung lớp **Fast MP3 TTS (`~427 ms`)** chạy ưu tiên trước với bộ nhớ đệm `ttsCache`, chỉ fallback sang Gemini TTS khi cần và rung `40 ms` khi ngoại tuyến.
   - Khắc phục lỗi tự tắt micro tức thì trên Android khi bấm `Record Voice` (tách trạng thái focus màn hình khỏi foreground transient khi hiện hộp thoại quyền).

3. **Mở rộng Thư viện Media lên 62 Video Cục bộ + Tầng 3 Studio Avatar 36 Keyframes (`assets/avatar/demo_studio_avatar.json`, `scripts/build_demo_studio_avatar.py`, `src/utils/videoMap.ts`, `src/utils/signThumbMap.ts`):**
   - Mở rộng từ `51` lên **62 video `.mp4` cục bộ** và **62 ảnh thumbnail `.jpg` thật** (bổ sung 11 ký hiệu hội thoại cốt lõi: `bye`, `food`, `give`, `go`, `hot`, `hungry`, `morning`, `night`, `tomorrow`, `wait`, `water`).
   - Xây dựng tầng 3 **Studio Demo Avatar (`220.449` byte)**: **23 ký hiệu 36 keyframe/từ** có cắt tỉa frame nghỉ đầu–cuối và nối cầu khuất tay tới 14 frame; nâng cấp `stabilizeClip` trong `avatarCanvasHtml.ts` và sửa triệt để lỗi lặp seek / reset chuỗi khi chuyển từ.
   - Xây dựng kịch bản trình diễn đối thoại hai chiều chuẩn tại `docs/reports/DEMO_SCRIPT_GOLDEN.md`.

4. **AI Practice Rảnh tay (Hands-Free Auto-Detect) & Tối ưu Nhận diện (`src/screens/PracticeScreen.tsx`, `src/hooks/useFreeSignDetector.ts`):**
   - Loại bỏ thao tác bấm `Start` và đếm ngược `3 → 2 → 1` trong chế độ luyện `Units`: camera tự động bật lắng nghe (`Auto-Detect Active`), tự bắt đầu ghi khi tay vào khung hình, tự kết thúc và chấm điểm khi tay dừng/rời khung (`~500 ms` hoặc tối đa `2,2s`), rồi tự quay lại trạng thái lắng nghe. Nút chính chỉ còn vai trò **`Pause` / `Start`** khi muốn tạm nghỉ.
   - Tinh chỉnh ngưỡng demo thân thiện (`minConfidence = 0,45`, Top-2 fallback `>= 0,25`, ánh xạ nhãn `hesheit → go` giúp nhận diện từ `Go` ổn định).

5. **Tái thiết kế Bài học 1 (`Introduction to ASL`) Đa phương tiện (`src/screens/LessonScreen.tsx`):**
   - Thay thế 3 slide chữ + emoji cũ bằng **3 Module chuyên nghiệp không emoji**, nhúng trực tiếp trình phát **Video người thật & 3D Sign Avatar** (`Hello`, `Morning`, `Thank You`, `Water`, `Home`, `Go`, `Like`, `Please`, `Yes`, `No`), lưới **5 Parameters of ASL**, bảng so sánh **English vs. ASL Gloss** và quy tắc giao tiếp với cộng đồng Người Điếc.

6. **Chi điểm XP Mở khóa Sớm Unit (`src/screens/LearningPathScreen.tsx`, `src/screens/PracticeScreen.tsx`, `src/services/learning.service.ts`, `src/hooks/useProgress.ts`, `src/store/progressStore.ts`):**
   - Bổ sung trường `unlockedPaths` trong `UserProgress` trên Firestore; cho phép người học chi **`100 XP`** để mở khóa sớm các Unit phía sau chưa học tới (có hộp thoại xác nhận, trừ XP thực và đồng bộ mở khóa trên cả **Learn** lẫn **Practice**).

7. **3 Bảng xếp hạng & Modal Thành tích Thành viên + Tải ảnh Avatar Native (`src/screens/ProfileScreen.tsx`, `src/services/auth.service.ts`, `src/navigation/AppNavigator.tsx`, `expo-image-picker`):**
   - Triển khai **3 Bảng xếp hạng** ngay trong Hồ sơ: **`Total XP`**, **`Day Streak`**, và **`Signs Mastered`** (tự cập nhật `Rank #N`). Nhấn vào bất kỳ thành viên nào sẽ mở **Modal Learner Achievements** hiển thị Avatar, Rank, Level, 3 chỉ số chính và lưới 6 huy hiệu thành tích của người đó.
   - Tích hợp module native chính thức **`expo-image-picker`** (SDK 54, đã build lại `app-debug.apk` bằng JDK 17) cho phép chọn ảnh đại diện từ **Gallery** hoặc chụp trực tiếp bằng **Camera** kèm cắt vuông `1:1`, lưu lên Firestore và hiển thị đồng bộ trên toàn bộ ứng dụng.
   - Sửa triệt để lỗi cắt khung thẻ **Achievements** trong `ProfileScreen.tsx`.

8. **Hoàn thiện UX Toàn ứng dụng (`HomeScreen.tsx`, `DictionaryScreen.tsx`, `LearningPathScreen.tsx`, `RoleplaySessionScreen.tsx`, `DeckEditorScreen.tsx`):**
   - Đưa **ASL Dictionary** thành **Featured Card cỡ lớn** ngay đầu `HomeScreen.tsx` (kèm bộ 3 thumbnail xem trước và thanh tìm kiếm nổi bật).
   - Bỏ bộ đếm cứng số lượng từ trong `DictionaryScreen.tsx` và sắp xếp tự động theo **5 tầng chất lượng media** (đưa các từ có Video cục bộ + 3D Studio 36 keyframe lên đầu, từ không có video xuống cuối).
   - Đưa toàn bộ Header, thanh tiến độ và Studio Hub của `LearningPathScreen.tsx` vào trong `ScrollView` để cuộn mượt toàn trang, không còn che khuất danh sách bài học.
   - Bổ sung màn hình **Scenario Briefing** trước khi vào Turn 1 của `RoleplaySessionScreen.tsx`, và gỡ giới hạn 15 từ + bổ sung tìm kiếm đa từ khóa theo câu trong `DeckEditorScreen.tsx`.

---

## 4. Đối chiếu với Định hướng Phát triển đã đề ra trong Báo cáo DACN1 (Mục 5.2)

| Định hướng trong Mục 5.2 của Báo cáo DACN1 | Thực tế đã hoàn thành ở SignBridge v2 |
| :--- | :--- |
| *"Nâng cấp mô hình trí tuệ nhân tạo cốt lõi... nhận diện nhiều từ vựng động hơn"* | Đã thay `SignBiLSTM` 28 lớp (server) bằng **Google ISLR 1st Place (`hoyso48`) 250 lớp** chạy **100% On-Device Offline** trên Android (`86,4%` / `85,6%` Top-1, `0,0%` False Positive). |
| *"Hoàn thiện vòng lặp giao tiếp hai chiều... chuyển đổi giọng nói thành hình ảnh đồ họa"* | Đã hoàn thành **Live Two-Way Bridge** (Sign ↔ English + Gemini TTS & Voice/Text → ASL Sequence) cùng **Sign Avatar 2.5D Offline** phủ **289+ ký hiệu** (`250` ISLR + `39` video mẫu). |
| *"Mở rộng cơ sở dữ liệu video mẫu... gia tăng quy mô từ vựng và chuẩn hóa"* | Đã trích xuất **51 video cục bộ + 51 thumbnail thật**, xây dựng bộ kiểm duyệt `verify_reference_videos.py` và đồng bộ 50 từ Unit 1–5 khớp 100% tập nhãn ISLR-250. |
| *"Nâng cấp phân hệ giáo dục bằng gamification... huy hiệu thành tích"* | Đã nâng cấp giáo trình **4 chặng ASL**, bổ sung **Interactive Roleplay Studio**, lưu XP/Streak/biểu đồ 7 ngày thật và **5 huy hiệu động** trong `ProfileScreen`. |
| *"Xây dựng nền tảng cộng đồng thu nhỏ bên trong ứng dụng"* | Đã xây dựng **Creator Studio & Community Decks** cho phép tạo, xuất bản (Public/Private), chia sẻ và tải bộ bài học ASL của cộng đồng về luyện trực tiếp bằng AI Camera. |

---

## 5. Thống kê Quy mô Kỹ thuật, Kiểm thử & Lịch sử Mốc (Git Milestones)

### 5.1. Quy mô mã nguồn & tài nguyên hiện tại (`ver2`)
- **Mã nguồn TypeScript / TSX:** **69 file** trong `src/`, gồm **20 màn hình** (`src/screens/*.tsx`), **11 service** (`src/services/*.ts`) và **5 hook** (`src/hooks/*.ts`).
- **Tài nguyên AI & Media offline:**
  - Mô hình nhận diện: `assets/models/islr_model.tflite` (`11.242.036` byte) + `assets/models/islr_labels_250.json` (`250` lớp).
  - Thư viện Sign Avatar (3 tầng): `assets/avatar/islr_avatar_250.json` (`250` từ, `941.174` byte) + `assets/avatar/video_avatar_extras.json` (`39` từ, `133.990` byte) + `assets/avatar/demo_studio_avatar.json` (`23` từ 36 keyframe, `220.449` byte).
  - Media cục bộ: **62 video `.mp4`** (`assets/extracted_videos/`) và **62 ảnh thumbnail `.jpg`** (`assets/sign_thumbs/`).
  - Native Android: `HolisticLandmarkPlugin.kt` + `HandLandmarker` & `FaceLandmarker` (`.task` trong `android/app/src/main/assets/`) + `expo-image-picker` (SDK 54).

### 5.2. Bộ kiểm thử tự động & Kiểm chứng chất lượng (Verification Gate mới nhất)
- **`npx tsc --noEmit`:** exit `0` (0 lỗi kiểu TypeScript).
- **`node scripts/test-live-bridge.cjs`:** **8 / 8 test pass** (fallback thiếu key + rung 40 ms, giải phóng mic/loa chống xung đột, đóng gói PCM → WAV 16/24 kHz, giữ nguyên từ khi thiếu chữ cái, chuẩn hóa dấu gạch/dấu câu, phân giải 250 lớp ISLR + 39 extras, kiểm thử bộ ngữ pháp ASL → English ngoại tuyến).
- **`python scripts/test_avatar_motion.py`:** **2 / 2 test pass** (nội suy `resting_elbow` khi mất dấu khuỷu tay dài).
- **`python scripts/evaluate_islr_phase5.py`:** kiểm chứng parity Python ↔ TypeScript (`max_prob_diff = 2,98e-8`), 250 clip thật (`86,4%` / `85,6%`), False Positive (`0 / 100`).
- **Build & Cài đặt Android (`Samsung Galaxy S23`):** `.\gradlew.bat assembleDebug` (JDK `corretto-17.0.13`) **BUILD SUCCESSFUL**, `adb install -r` thành công; **100% English UI**; CSP offline `default-src 'none'` trong `avatarCanvasHtml.ts`.
- **Android Bundle (`Metro`):** `index.ts.bundle` trả HTTP **200** (`12.317.489` byte).

### 5.3. Chuỗi Mốc Phát triển trên Git (Đã lưu & Khả năng Rollback)
- `0a5d345` (`phase-1-complete`) → `fc61722` (`phase-2-complete`) → `94fd647` (`phase-3-complete`) → `14370a6` (`phase-5-complete`): Hoàn tất chuyển đổi **Google ISLR 250 lớp Offline** và nghiệm thu Phase 5.
- `b4e0cd9` (`phase-a-creator-studio`) → `fb97559` (`pre-ui-polish`): Hoàn tất **Creator Studio**, **Interactive Roleplay Studio** và **AI Gloss Tutor**.
- `a646df2` (`ui-phase-1`) → `0ede6c1` (`ui-phase-2`) → `335663f` (`ui-phase-3` / `ui-polish-complete`) → `aa6bbce` (`ui-polish-v2`): Hoàn tất **UI/UX Anti-AI-Slop**, **Profile dữ liệu thật**, **51 thumbnail từ điển** và **Home nâng cấp**.
- `5b9ffb5` (`pre-live-bridge`) → `67ff2e4` (`live-bridge-phase-1`): Hoàn tất **Live Two-Way Bridge Phase 1** (đã push lên remote `backup/main`).
- **`live-bridge-phase-2` (Bản chốt đẩy lên `backup/main`):** Hoàn tất toàn diện **Sign Avatar 2.5D 3 tầng** (`250` ISLR + `39` extras + `23` Studio 36kf), **62 video & thumbnail cục bộ**, bộ ngữ pháp **ASL → English ngoại tuyến**, **Fast MP3 TTS (~427 ms)**, **Hands-Free AI Practice**, **Bài học 1 đa phương tiện**, **Chi 100 XP mở khóa sớm Unit**, **3 BXH + Modal thành tích thành viên**, **Native Gallery/Camera Avatar (`expo-image-picker`)**, **Featured Dictionary Card** và **Learning Path cuộn mượt toàn trang**.

---

## 6. Gợi ý Ghép vào Từng Chương của Báo cáo Đồ án

- **Chương 1 (Tổng quan & Cơ sở lý thuyết):** Dùng **Mục 1** và **Mục 2** để trình bày lý do nâng cấp từ SignBiLSTM/WebSocket lên On-Device Google ISLR, Gemini Multimodal và Canvas 2.5D Avatar; bổ sung mô tả `VisionCamera Frame Processor`, `MediaPipe Tasks Landmarker`, `LiteRT`.
- **Chương 2 (Phân tích & Thiết kế hệ thống):** Bổ sung 4 nhóm Use Case / Luồng mới: *(i) Live Two-Way Bridge (2 chiều + Flip 180°)*, *(ii) Interactive Roleplay & AI Gloss Tutor*, *(iii) Creator Studio & Community Decks*, *(iv) Sign Avatar 2.5D Offline*, trích từ **Mục 3.2 – 3.4**.
- **Chương 3 (Xây dựng hệ thống Học máy & AI):** Dùng **Mục 3.1** (Bảng Face Ablation `86,4%` vs `70,8%` vs `18,8%`, tối ưu bỏ Pose giữ 76 Face XY + 42 Hand XYZ, Parity `2,98e-8`, 250-clip Macro-F1 `0,824`/`0,818`, False Positive `0/100`) và **Mục 3.3** (pipeline trích keyframe Avatar 289 ký hiệu + Catmull-Rom Spline).
- **Chương 4 (Cài đặt & Kết quả thử nghiệm):** Chụp màn hình mới từ Samsung S23 cho 5 tab (`Home`, `Learn 4 chặng + Creator Studio`, `Practice 3 chế độ Units/Roleplay/Free`, `Translate Live Bridge + Partner View Avatar`, `Dictionary 51 thumbs + VideoModal`, `Profile biểu đồ & huy hiệu thật`), kèm số liệu kiểm thử ở **Mục 5.2**.
- **Chương 5 (Kết luận & Hướng phát triển):** Dùng **Mục 4** để khẳng định đã hiện thực hóa toàn bộ các hướng phát triển từng đặt ra ở DACN1, và nêu hướng mở tiếp theo là phiên bản **Web đa nền tảng** (dùng `@mediapipe/tasks-vision` + LiteRT/ONNX Web) và thu thập thêm bộ kiểm thử trực tiếp đa người dùng.

