# SIGNBRIDGE PLATFORM — KẾ HOẠCH TỔNG THỂ KIẾN TRÚC & TRIỂN KHAI

> **Phiên bản:** 2.0 (Next-Gen Platform Rebuild)  
> **Phạm vi:** Hệ sinh thái Web + Mobile (Android/iOS) + AI Đa Tầng (Edge & Cloud) + Video Call thời gian thực  
> **Thiết bị nghiệm thu chuẩn (Mobile):** Samsung Galaxy S23 (chạy offline hoàn toàn cho lõi học tập)  
> **Ngôn ngữ mục tiêu đợt 1:** ASL (Ngôn ngữ ký hiệu Mỹ) với giao diện và giải thích tiếng Việt  

---

## 1. TẦM NHÌN & BƯỚC NHẢY VỌT CỦA SẢN PHẨM

Thay vì giới hạn ở một ứng dụng học từ vựng đơn lẻ với mô hình cỡ nhỏ (28–30 từ), **SignBridge Platform** được tái thiết kế toàn diện để trở thành một **nền tảng học tập, tra cứu và giao tiếp ngôn ngữ ký hiệu quy mô lớn**:

- **Đa nền tảng thực thụ (Web + Mobile):** Website (Next.js) giải quyết triệt để trải nghiệm học bằng hai tay trước webcam laptop, làm từ điển công khai chuẩn SEO và cung cấp hệ thống quản trị (CMS). Mobile App (React Native / Expo Dev Build) tối ưu cho luyện tập mọi lúc mọi nơi và chạy AI **100% offline** trên thiết bị.
- **Kiến trúc AI Đa Tầng (Hybrid Edge + Cloud):** Kết hợp sức mạnh của mô hình siêu nhẹ chạy trực tiếp trên thiết bị (Edge AI) cho 250 từ cốt lõi + đánh vần ngón tay, với mô hình quy mô lớn trên server (Cloud AI) cho phép **ký vào camera để tra ngược 2.731 từ vựng**.
- **Giao tiếp thời gian thực:** Tích hợp phòng gọi video (WebRTC) hỗ trợ dịch phụ đề thủ ngữ hai chiều trực tiếp giữa người Điếc/khiếm thính và người nghe.

---

## 2. KIẾN TRÚC LÕI AI ĐA TẦNG (HYBRID AI ENGINE)

Hệ thống loại bỏ hoàn toàn mô hình BiLSTM cũ (thiếu dữ liệu khuôn mặt) và các mô hình baseline GRU nhỏ, thay bằng 3 tầng AI chuyên biệt:

| Tầng AI | Nhiệm vụ chính | Kiến trúc & Nguồn mở | Runtime & Triển khai |
| :--- | :--- | :--- | :--- |
| **Tầng 1: Core Edge Model** *(250 từ ASL cốt lõi)* | Luyện tập (Practice), chấm điểm bài học, nhận diện trực tiếp không cần mạng. | **1D-CNN + Transformer** (Giải nhất Google ISLR — `hoyso48`, giấy phép MIT). Trích xuất ~130 điểm landmark trọng yếu từ MediaPipe Holistic. | **100% Client-side (Edge):**<br>• Android: **LiteRT** (`.tflite`)<br>• Web: **ONNX Runtime Web** (`.onnx` qua Web Worker/WASM) |
| **Tầng 2: Reverse Dictionary** *(2.731 từ ASL)* | Tính năng **"Ký vào camera để tra từ"** (Sign-to-Search) với độ phủ từ vựng thực tế. | **ST-GCN** từ dự án **Microsoft ASL Citizen** (`microsoft/ASL-citizen-code`), sử dụng trọng số `ASL_citizen_stgcn_weights.zip` (27,5 MB, huấn luyện trên 83.399 video). | **Cloud AI Microservice:**<br>• FastAPI + PyTorch.<br>• Trả về Top-5 / Top-10 từ khớp nhất (Recall@5 đạt 82,7%, Recall@10 đạt 88,1%). |
| **Tầng 3: Fingerspelling & NLP** | Nhận diện đánh vần chữ cái (A–Z, tên riêng, số) và ghép chuỗi từ (Gloss) thành câu tự nhiên. | • **Fingerspelling:** `ColdSlim/ASL-TFLite-Edge` (59 ký tự) hoặc Squeezeformer + Transformer.<br>• **NLP:** LLM (OpenRouter / Gemini) xử lý Gloss-to-Sentence. | • Fingerspelling chạy **Edge** (LiteRT/ONNX).<br>• LLM gọi qua API backend có cơ chế cache và fallback. |

### Lưu ý quan trọng về Bản quyền & Kiểm chứng AI
1. **Tầng 1 (`hoyso48`):** Giấy phép **MIT** (an toàn cho cả thương mại). Cần chạy lại pipeline huấn luyện/xuất model từ notebook chính thức trên GPU để tạo cặp file `.tflite` và `.onnx` đồng nhất kèm checksum.
2. **Tầng 2 (`ASL Citizen`):** Trọng số có sẵn để dùng ngay cho nghiên cứu/phi thương mại. Nếu thương mại hóa quy mô lớn sau này, cần kế hoạch xin cấp phép từ Microsoft hoặc tự huấn luyện lại trên tập dữ liệu mở/tự thu thập.
3. **Hợp đồng dữ liệu (`ml-contract`):** Mọi phiên bản model bắt buộc đi kèm file manifest quy định: `version`, `sha256`, `label_map`, `landmark_indices`, `flip_horizontal_rule`, `missing_value_fill`, `sequence_length`, và `confidence_threshold`.

---

## 3. NĂM PHÂN HỆ SẢN PHẨM CỐT LÕI

### 3.1. Học viện Tương tác (Interactive Academy — Web & Mobile)
- Lộ trình học bài bản phủ trọn **250 từ cốt lõi (Tầng 1)** và chuyên đề **Đánh vần ngón tay (Tầng 3)**.
- Cấu trúc mỗi bài học (3–5 từ): Xem video người bản xứ (hỗ trợ tua chậm 0.5x, lặp đoạn) $\rightarrow$ Trắc nghiệm nhận diện nghĩa $\rightarrow$ Tự nhớ động tác $\rightarrow$ Thực hành trước camera.
- **Phản hồi trực quan:** Vẽ lớp phủ khung xương (Landmark Overlay) chỉ rõ vị trí tay, cảnh báo thiếu sáng hoặc tay ra ngoài khung hình.
- **Hệ thống ôn tập:** Tách riêng kỹ năng *Hiểu (Receptive)* và *Ký (Expressive)*; áp dụng thuật toán lặp lại ngắt quãng **SM-2**, XP, Streak và Bảng xếp hạng.

### 3.2. Từ điển Thị giác Hai chiều (Visual Reverse Dictionary — 2.731 từ)
- **Tra cứu truyền thống:** Tìm theo tiếng Việt (có/không dấu), tiếng Anh, chủ đề, từ đồng nghĩa.
- **Tra cứu ngược bằng Camera (Sign-to-Search):** Người dùng bật camera ký một cử chỉ bất kỳ chưa biết nghĩa $\rightarrow$ gửi chuỗi tọa độ lên Tầng 2 (ST-GCN) $\rightarrow$ nhận Top-5 từ gần nhất kèm video mẫu, giải thích ngữ cảnh và ghi chú các cặp từ dễ nhầm.

### 3.3. Phòng Gọi Video Phụ Đề Trực Tiếp (SignBridge Live Room)
- Cho phép gọi video 1–1 trực tiếp giữa Web và Mobile bằng **WebRTC**.
- **Chiều Người ký $\rightarrow$ Người nghe:** Chạy MediaPipe + Tầng 1/Tầng 3 cục bộ trên máy người ký $\rightarrow$ truyền nhãn ký hiệu qua WebRTC DataChannel $\rightarrow$ hiển thị phụ đề và đọc thành tiếng (Text-to-Speech) phía người nghe.
- **Chiều Người nghe $\rightarrow$ Người ký:** Sử dụng Speech-to-Text chuyển giọng nói thành phụ đề trực tiếp trên màn hình người ký.

### 3.4. Studio Dịch Thuật Hai Chiều (Translation Studio)
- **Ký sang Văn bản:** Tích hợp bộ phát hiện ranh giới chuyển động (Motion/Hand Presence Segmentation) để ký liên tiếp nhiều từ, hiển thị từ tạm đoán, cho phép xóa/sửa từ cuối và dùng LLM ghép thành câu tiếng Anh/Việt hoàn chỉnh.
- **Văn bản/Giọng nói sang Ký hiệu:** Phân tích ngữ pháp sang chuỗi ASL Gloss và phát tuần tự video cử chỉ mẫu.

### 3.5. Hệ thống Quản trị & Vòng lặp Dữ liệu (Admin CMS & Data Flywheel — Web)
- Quản lý lộ trình học, bài học, video từ điển (upload Cloudinary/S3) và duyệt nội dung trước khi xuất bản.
- Theo dõi bảng điều khiển chất lượng AI: tỷ lệ nhận diện sai/bỏ sót theo từng từ.
- **Data Flywheel (Quyền riêng tư tuyệt đối):** Cho phép người dùng tự nguyện đóng góp ẩn danh **chuỗi tọa độ khung xương** (chỉ gửi mảng số JSON/nhị phân, không bao giờ gửi hình ảnh hay video khuôn mặt) để định kỳ fine-tune mô hình ngày càng chính xác hơn.

---

## 4. KIẾN TRÚC HỆ THỐNG (PRODUCTION-GRADE MONOREPO)

Tổ chức lại toàn bộ mã nguồn bằng **Turborepo + pnpm workspaces** để chia sẻ 100% logic nghiệp vụ và hợp đồng AI giữa Web, Mobile và Backend.

```text
signbridge-platform/
├── apps/
│   ├── web/                 # Next.js (App Router), TailwindCSS, ONNX Runtime Web, WebRTC
│   ├── mobile/              # React Native (Expo Dev Build), Vision Camera, MediaPipe Native, LiteRT
│   ├── api/                 # NestJS, Prisma ORM, PostgreSQL, Redis, Socket.IO (WebRTC Signaling)
│   └── ai-service/          # FastAPI, PyTorch (ST-GCN 2.731 từ), LLM Orchestrator
├── packages/
│   ├── landmark-core/       # TypeScript dùng chung: lọc 130 điểm, chuẩn hóa, xử lý NaN, lật gương
│   ├── ml-contract/         # Schema version model, checksum, bảng nhãn (250 & 2.731), ngưỡng lọc
│   ├── shared-domain/       # Zod schemas, Types, thuật toán SM-2, tính điểm XP/Streak
│   └── api-sdk/             # Typed REST & WebSocket client dùng chung cho Web & Mobile
├── ml-studio/               # Môi trường Python: train/fine-tune hoyso48, export ONNX/LiteRT, benchmark
└── infra/                   # Docker Compose, CI/CD (GitHub Actions), cấu hình CDN phân phối model
```

### Lựa chọn Công nghệ Backend & Lưu trữ
- **API & Nghiệp vụ chính (`NestJS + PostgreSQL + Prisma`):** Thay thế Firestore thuần để quản lý chặt chẽ quan hệ giữa 2.731 từ điển, lộ trình học, lịch sử luyện tập, tìm kiếm toàn văn (Full-text search tiếng Việt/Anh) và chống lệch schema.
- **Realtime & Caching (`Redis + Socket.IO`):** Quản lý phòng WebRTC (Signaling), bảng xếp hạng thời gian thực và cache kết quả LLM.
- **Lưu trữ Media & Model (`Cloudinary / Cloudflare R2`):** Phân phối video mẫu `.mp4` và phân phối gói file model `.tflite`/`.onnx` theo phiên bản (hỗ trợ cập nhật model OTA không cần build lại app).
- **Đồng bộ Offline (Idempotency):** Mọi lượt luyện tập trên Mobile đều sinh `attempt_id` (UUID v4) tại thiết bị để đồng bộ an toàn khi có mạng trở lại, đảm bảo không bao giờ cộng trùng XP hay tiến độ.

---

## 5. LỘ TRÌNH TRIỂN KHAI 4 GIAI ĐOẠN (18 TUẦN)

### Giai đoạn 1: AI Lab & Landmark Core (Tuần 1 – Tuần 4)
*Mục tiêu: Khóa chặt lõi AI và đảm bảo độ khớp tuyệt đối giữa Python, Web và Mobile trước khi xây dựng giao diện.*

- **Tuần 1–2:**
  - Thiết lập `ml-studio/`: Tái tạo/huấn luyện mô hình **1D-CNN + Transformer (`hoyso48`)** cho 250 từ, xuất đồng thời ra `.tflite` (LiteRT) và `.onnx`.
  - Tải và đóng gói trọng số **ASL Citizen ST-GCN** (2.731 từ) vào `apps/ai-service/` (FastAPI).
  - Tích hợp mô hình Fingerspelling (`ColdSlim/ASL-TFLite-Edge`).
- **Tuần 3–4:**
  - Xây dựng trọn gói `packages/landmark-core` và `packages/ml-contract` bằng TypeScript.
  - Dựng một trang Web test tối giản (MediaPipe + ONNX Runtime Web) để đối chiếu trực tiếp vector tọa độ và xác suất đầu ra với Python trên cùng một bộ 20 video chuẩn.
- **Điều kiện qua cửa (Exit Gate 1):** Sai lệch xác suất dự đoán giữa Python, ONNX Web và LiteRT trên cùng clip test $< 1\%$. Tốc độ suy luận Tầng 1 trên trình duyệt $\le 80\text{ ms}$.

### Giai đoạn 2: Backend Core, Website & Từ điển 2.731 từ (Tuần 5 – Tuần 9)
*Mục tiêu: Hoàn thiện toàn bộ nghiệp vụ cốt lõi và ra mắt phiên bản Website chạy thực tế.*

- **Tuần 5–6:**
  - Khởi tạo Monorepo, thiết kế Prisma Schema (PostgreSQL) cho Users, Dictionary (2.731 từ), Learning Paths, Lessons, Practice Attempts, Review Queue (SM-2).
  - Xây dựng REST API trên NestJS, xác thực tài khoản (JWT / Google OAuth) và script seed dữ liệu từ điển kèm video mẫu.
- **Tuần 7–9:**
  - Phát triển **Website (`apps/web`)**:
    - **Từ điển 2.731 từ** kèm tính năng **Ký vào webcam để tra ngược** (gọi ST-GCN).
    - **Học viện 250 từ** (chạy chấm điểm Edge AI hoàn toàn trong Web Worker).
    - **Studio dịch thuật** (ký liên tiếp nhiều từ + ghép câu LLM).
- **Điều kiện qua cửa (Exit Gate 2):** Học viên có thể đăng ký, học trọn vẹn bài học trên laptop không cần server xử lý video Tầng 1, và tra ngược được từ vựng bằng webcam với độ trễ API ST-GCN $< 1,5\text{ s}$.

### Giai đoạn 3: Mobile App Offline & Live Video Call (Tuần 10 – Tuần 14)
*Mục tiêu: Đưa toàn bộ trải nghiệm lên Android/iOS chạy offline và ra mắt tính năng gọi video có phụ đề.*

- **Tuần 10–12:**
  - Dựng **Mobile App (`apps/mobile`)** sử dụng Expo Dev Build, tái sử dụng `packages/shared-domain`, `packages/landmark-core` và `packages/api-sdk`.
  - Xây dựng cầu nối Native (Kotlin/Swift hoặc `react-native-vision-camera` Frame Processors) kết hợp MediaPipe + **LiteRT** để chạy Tầng 1 và Tầng 3 hoàn toàn offline.
  - Cài đặt cơ chế tải gói bài học + model và hàng đợi đồng bộ offline (`attempt_id`).
- **Tuần 13–14:**
  - Xây dựng **SignBridge Live Room (WebRTC)** kết nối qua Socket.IO Signaling trên NestJS, hỗ trợ gọi 1–1 giữa Web và Mobile với phụ đề thủ ngữ thời gian thực qua DataChannel + TTS/STT.
- **Điều kiện qua cửa (Exit Gate 3):** Trên Samsung Galaxy S23 ở chế độ máy bay, luyện tập 250 từ đạt độ trễ p95 $\le 500\text{ ms}$, chạy liên tục 10 phút ổn định nhiệt độ và FPS. Gọi WebRTC 2 đầu hiện phụ đề thủ ngữ ổn định.

### Giai đoạn 4: Admin CMS, Data Flywheel & Hardening (Tuần 15 – Tuần 18)
*Mục tiêu: Hoàn thiện công cụ vận hành, kiểm thử quy mô rộng và chuẩn bị phát hành.*

- **Tuần 15–16:**
  - Xây dựng **Admin CMS** trên `apps/web` để quản lý từ điển, bài học, duyệt video và xem biểu đồ tỷ lệ lỗi AI theo từng từ.
  - Triển khai **Data Flywheel** (gửi tọa độ khung xương ẩn danh có sự đồng ý của người dùng) và cơ chế cập nhật phiên bản model OTA từ CDN.
- **Tuần 17–18:**
  - Đóng gói Docker, thiết lập CI/CD (GitHub Actions) tự động chạy typecheck, unit test và regression test cho AI.
  - Chạy thử nghiệm Beta với người dùng thật (tối thiểu 10 người mới, đa dạng ánh sáng, phông nền, tay thuận) và tối ưu ngưỡng lọc (threshold) cho từng nhóm từ.
- **Điều kiện qua cửa (Exit Gate 4):** Đạt đầy đủ chỉ số nghiệm thu ở Mục 6; hệ thống sẵn sàng phát hành Public Beta (Web HTTPS + Android APK/Play Store).

---

## 6. TIÊU CHUẨN NGHIỆM THU & QUẢN TRỊ RỦI RO

### Chỉ số nghiệm thu bắt buộc (Acceptance Criteria)
1. **Chất lượng nhận diện (Tầng 1 — 250 từ):** Kiểm thử trên ít nhất 5–10 người hoàn toàn ngoài tập huấn luyện. Mục tiêu **macro-F1 $\ge 0,85$** trên các từ được mở khóa luyện camera; tỷ lệ báo nhận nhầm (False Positive) khi đứng yên/chuyển tay/ký ngoài danh mục **$\le 5\%$**.
2. **Chất lượng tra cứu ngược (Tầng 2 — 2.731 từ):** Tỷ lệ từ đúng nằm trong danh sách gợi ý Top-5 đạt **$\ge 75\%$** trong điều kiện webcam thực tế.
3. **Hiệu năng thiết bị (Samsung Galaxy S23):** Độ trễ từ lúc kết thúc động tác đến khi hiện kết quả **p95 $\le 500\text{ ms}$** (tối đa $\le 800\text{ ms}$). Chạy liên tục 10 phút không crash, không tụt FPS xuống dưới 15 FPS.
4. **Độ tin cậy dữ liệu:** Ngắt mạng giữa bài học, hoàn thành bài offline, bật lại mạng $\rightarrow$ dữ liệu đồng bộ lên PostgreSQL chính xác **đúng 1 lần** (không mất, không trùng).

### 3 Rủi ro kỹ thuật lớn nhất & Cách hóa giải
- **Rủi ro 1 — Lệch tọa độ MediaPipe giữa các nền tảng:** MediaPipe trên Python, Web và Android có thể khác nhau về trục tọa độ, lật gương camera trước và cách trả về điểm bị khuất.  
  *Giải pháp:* Bắt buộc viết toàn bộ logic chuẩn hóa trong duy nhất một gói `packages/landmark-core` và kiểm thử chéo bằng bộ clip chuẩn ngay ở Tuần 3–4.
- **Rủi ro 2 — Nóng máy khi chạy MediaPipe Holistic (543 điểm) trên điện thoại:** Chạy đồng thời 3 mô hình Face + Pose + Hand nặng trên di động dễ gây quá nhiệt.  
  *Giải pháp:* Chỉ trích xuất khung xương ở tần số lấy mẫu tối ưu (15–20 FPS thay vì 60 FPS), giảm độ phân giải ảnh đầu vào cho MediaPipe, và tắt nhánh FaceLandmarker ở các chế độ chỉ cần tay (như Fingerspelling).
- **Rủi ro 3 — Thiếu video mẫu bản quyền cho 2.731 từ:**  
  *Giải pháp:* Tận dụng triệt để bộ dữ liệu mở **ASL Citizen** và **WLASL** (có kiểm tra điều khoản sử dụng rõ ràng), đồng thời thiết kế Admin CMS cho phép ẩn các từ chưa có video duyệt và cập nhật bổ sung dần theo từng đợt.