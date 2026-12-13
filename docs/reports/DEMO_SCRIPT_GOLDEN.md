# Kịch bản Demo Vàng (Golden Demo Playbook) — SignBridge v2

> **Mục tiêu:** Trình diễn mượt mà, tỷ lệ nhận diện cao ngay lần ký đầu tiên, 100% có đủ Video người thật + Sign Avatar 36-keyframe sắc nét và phát giọng nói tự nhiên.

---

## 1. Kết quả Kiểm định Bộ Video Studio vừa bổ sung (`winner.tflite`)

Toàn bộ các từ trong 2 kịch bản hội thoại demo đã được kiểm duyệt và đồng bộ vào `assets/extracted_videos/` (62 video `.mp4` cục bộ + 62 ảnh thumbnail + 23 Sign Avatar **36 keyframes**):

| Nhóm từ | Video cục bộ | Độ tin cậy `winner.tflite` (Top-1) | Ghi chú trình diễn Camera AI |
| :--- | :--- | :---: | :--- |
| **Từ Vàng (Nhận rất nhạy)** | `bye.mp4`, `food.mp4`, `wait.mp4`, `water.mp4`, `hello.mp4`, `drink.mp4`, `sleep.mp4`, `home.mp4`, `like.mp4`, `yes.mp4`, `no.mp4`, `please.mp4`, `blue.mp4`, `green.mp4`, `red.mp4` | `69% – 97%` (`bye` 97%, `food` 91%, `wait` 88%, `water` 69%) | Dùng cho **chiều Camera Người Điếc** để nhận trúng ngay lần đầu. |
| **Từ có Video + Avatar 36kf (Hợp ngữ cảnh Reply)** | `hot.mp4`, `night.mp4`, `tomorrow.mp4`, `morning.mp4`, `go.mp4`, `hungry.mp4`, `give.mp4`, `thankyou.mp4` | `8% – 38%` (`hot2` 38%, `night` 30%, `tomorrow` 30%) | Dùng đẹp ở **chiều Reply (Video + Sign Avatar)**; khi ký `tomorrow`/`night`/`morning` nên giơ rõ bàn tay ngang mặt/ngực chậm ~2 giây. |

> **Cấu hình độ nhạy Demo hiện hành:**  
> - `Live Translator` (`useFreeSignDetector.ts`): `minConfidence = 0.45`, `minMargin = 0.08`, `minHandPresentRatio = 0.20`, `minMotionScore = 0.010` (vẫn chặn `no_hands` và `low_motion`).  
> - `Practice` (`PracticeScreen.tsx`): chấp nhận khớp đúng Top-1 (`>= 0.45`) hoặc Top-2 (`>= 0.35`) khi có chuyển động tay thật.

---

## 2. Hai Kịch bản Đối thoại "Chắc Thắng" trên Live Translator

### Kịch bản 1: Quán cà phê buổi sáng *(~50 giây — Demo chính)*
1. **Bạn (Người Điếc — Camera AI):** Ký `HELLO` → `WATER` → `PLEASE` *(từ Vàng dễ trúng)*.
   - **Hiển thị tức thì:** *"Hello, could I please have some water?"* (`AI Context` / `Offline Grammar`).
   - Bấm **`Speak`** → phát giọng nói tiếng Anh tự nhiên (**Gemini TTS** giọng `Kore`).
2. **Người Nghe (Hội đồng / Bạn):** Bấm **`Reply`** → chọn nhanh **`Wait please, hot drink or food?`** *(hoặc bấm **Record voice** nói câu đó)*.
   - **Phát lại:** Chuỗi Video thật sắc nét `WAIT · PLEASE · HOT · DRINK · FOOD` + chuyển sang **`Sign Avatar`** (36 keyframes) + bấm **`Flip 180°`**.
3. **Bạn (Người Điếc — Camera AI):** Ký `NO` → `WATER` *(chỉ 2 từ siêu dễ)*.
   - **AI Context tự hiểu câu hỏi lượt 2** và ghép tự nhiên: *"No, just some water, please."* → bấm **`Speak`**.
4. **Người Nghe:** Bấm **`Reply`** → chọn **`Here, give water please`** → phát `GIVE · WATER · PLEASE`.
5. **Bạn:** Ký `THANKYOU` *(hoặc `YES` → `LIKE`)* → app đọc câu cảm ơn hoàn chỉnh → bấm **`Speak`**.

### Kịch bản 2: Đời thường — Hỏi thăm sau giờ học *(~40 giây — Demo phụ)*
1. **Bạn:** Ký `HELLO` → `HOME` *(app ghép: "Hello, I am going home.")* → bấm **`Speak`**.
2. **Người Nghe:** Bấm **`Reply`** → chọn **`Hungry? Food or sleep home?`** → phát `HUNGRY · FOOD · SLEEP · HOME`.
3. **Bạn:** Ký `FOOD` → `PLEASE` *(hoặc `NO` → `SLEEP`)* → app hiểu ngữ cảnh câu hỏi vừa rồi (`"Yes, food please."` / `"No, I want to sleep."`) → bấm **`Speak`**.
4. **Người Nghe:** Bấm **`Reply`** → chọn **`Tomorrow night, bye!`** → phát `TOMORROW · NIGHT · BYE` (có nút `Flip 180°`).

---

## 3. Lịch trình Trình diễn Trọn gói 3 Phút trước Hội đồng

1. **Phút 0:00 – 0:45 | Dictionary & Sign Avatar 36-Keyframe:**
   - Mở **Dictionary** → bấm lọc **`AI Avatar`**, chọn `Water` hoặc `Wait` → bật qua lại **Video** và **Sign Avatar**, bật **`Zoom`**, **`Skeleton`** (phân màu Indigo/Sky Blue + Motion Ribbon), đổi **`0.5x` / `0.25x`** và kéo thanh **Scrubber**.
2. **Phút 0:45 – 1:30 | Practice 100% Offline (Bật Airplane Mode):**
   - Bật **Airplane Mode** trên điện thoại để chứng minh **0% phụ thuộc server**.
   - Vào **Practice → Units (Unit 1)** ký 2 từ đầu: `Hello` và `Water` → nhận phản hồi XP tức thì trên máy.
3. **Phút 1:30 – 2:30 | Live Two-Way Bridge (Tắt Airplane Mode):**
   - Thực hiện trọn vẹn **Kịch bản 1 (Quán cà phê buổi sáng)** gồm ký trước camera, Auto-Sentence Preview theo ngữ cảnh, Gemini TTS đọc câu, và `Reply` bằng Video/Sign Avatar + `Flip 180°`.
4. **Phút 2:30 – 3:00 | Hệ sinh thái mở rộng:**
   - Lướt nhanh **Interactive Roleplay** + **AI Gloss Tutor**, **Creator Studio (Community Decks)** và **Profile** (biểu đồ 7 ngày XP & độ chính xác + 5 huy hiệu động).

---

## 4. Phương án Dự phòng khi Mạng Hội trường Yếu
- **Nếu Wi-Fi mất giữa chừng:** Bộ **Offline Grammar (`aslToEnglishGrammar.ts`)** vẫn tự ghép câu hoàn chỉnh ngay trên màn hình và **rung 40 ms** báo hiệu giữ lại câu chữ; toàn bộ **Camera AI (250 từ)**, **62 Video cục bộ**, và **Sign Avatar 36-keyframe** vẫn chạy bình thường 100%.

