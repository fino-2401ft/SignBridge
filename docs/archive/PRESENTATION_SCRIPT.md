# KỊCH BẢN THUYẾT TRÌNH BÁO CÁO ĐỒ ÁN TỐT NGHIỆP
## ĐỀ TÀI: DỰ ÁN CẦU NỐI KÝ HIỆU - SIGNBRIDGE APP
*(Hệ thống hỗ trợ học tập và dịch ngôn ngữ ký hiệu ASL thời gian thực tích hợp Trí tuệ nhân tạo)*

---

## PHẦN I: KỊCH BẢN THUYẾT TRÌNH CHI TIẾT (SLIDE-BY-SLIDE)

### Slide 1: Mở đầu & Lý do chọn đề tài
*   **Người nói trình bày:**
    > "Kính thưa Hội đồng cùng toàn thể thầy cô giáo. Em tên là [Tên của bạn], sau đây em xin phép được trình bày báo cáo đồ án tốt nghiệp với đề tài: **SignBridge - Ứng dụng di động hỗ trợ học tập và dịch ngôn ngữ ký hiệu Mỹ (ASL) thời gian thực**.
    >
    > Theo Tổ chức Y tế Thế giới (WHO), thế giới hiện có hơn 70 triệu người khiếm thính đang sử dụng ngôn ngữ ký hiệu để giao tiếp. Tuy nhiên, rào cản ngôn ngữ giữa họ và cộng đồng người nghe bình thường vẫn còn rất lớn. Nhằm mục đích thu hẹp khoảng cách này và tạo ra một công cụ giáo dục trực quan, tiện lợi, em đã phát triển ứng dụng **SignBridge**. Dự án không chỉ dừng lại ở các bài học tĩnh mà còn tích hợp mô hình học máy nhận diện cử chỉ thông qua camera của thiết bị di động trong thời gian thực."

---

### Slide 2: Tổng quan Kiến trúc Công nghệ (Tech Stack)
*   **Người nói trình bày:**
    > "Về mặt công nghệ, SignBridge được xây dựng trên một kiến trúc hiện đại, phân tách rõ ràng giữa Mobile Client và AI Backend:
    >
    > 1. **Phía Mobile Client (Frontend):** Xây dựng bằng nền tảng **React Native & Expo**, giúp ứng dụng chạy mượt mà trên cả iOS và Android. Quản lý trạng thái bằng **Zustand** kết hợp **AsyncStorage** để lưu cache ngoại tuyến.
    > 2. **Cơ sở dữ liệu & Xác thực:** Sử dụng hệ sinh thái **Firebase** bao gồm **Firebase Auth** (hỗ trợ đăng nhập Email và Google SDK) và **Firestore** để lưu trữ tiến trình học tập, bảng điểm XP của người dùng. Các video cử chỉ chất lượng cao được lưu trữ đám mây trên **Cloudinary**.
    > 3. **Phía AI Backend Server:** Viết bằng **Python FastAPI**, tích hợp thư viện **MediaPipe Holistic** của Google để trích xuất khớp xương, kết hợp với mô hình mạng **BiLSTM** huấn luyện trên nền tảng **PyTorch** để nhận diện cử chỉ từ luồng video thời gian thực."

---

### Slide 3: Lộ trình học tập thông minh (Learning Path)
*   **Người nói trình bày:**
    > "Tính năng cốt lõi đầu tiên của SignBridge là **Lộ trình học tập cá nhân hóa**. Thay vì học từ vựng rời rạc, hệ thống chia nhỏ kiến thức thành các chặng (Unit) từ cơ bản đến nâng cao như: Từ vựng căn bản, Số đếm, Màu sắc, Chào hỏi và Gia đình.
    >
    > Mỗi bài học trong lộ trình được thiết kế theo luồng khép kín:
    > * **Màn hình giới thiệu (Intro Slide):** Cung cấp kiến thức nền tảng và mẹo ghi nhớ.
    > * **Flashcard học tập:** Tích hợp video trực quan từ Cloudinary, mô tả chi tiết cách thực hiện cử chỉ tay, hướng di chuyển giúp người dùng dễ dàng bắt chước.
    > * **Trắc nghiệm (Quiz):** Hệ thống tạo ra các câu hỏi tương tác để ôn tập từ vựng ngay lập tức. Sau khi hoàn thành bài học, dữ liệu tiến trình học tập và điểm XP sẽ tự động được đồng bộ lên đám mây Firestore."

---

### Slide 4: Từ điển ký hiệu (Dictionary) & Trợ lý học tập AI (Chatbot)
*   **Người nói trình bày:**
    > "Bên cạnh lộ trình học tập, ứng dụng cung cấp công cụ **Từ điển ký hiệu ASL** tra cứu nhanh chóng. Người dùng có thể tìm kiếm theo từ khóa hoặc bộ lọc danh mục. Mỗi từ vựng đều đi kèm modal phát video mẫu, ví dụ câu thực hành cụ thể.
    >
    > Để hỗ trợ người dùng giải đáp các thắc mắc về ngữ pháp ASL, lịch sử ký hiệu hay văn hóa của cộng đồng người khiếm thính, em đã tích hợp **Trợ lý học tập AI (SignBridge AI)** ngay trên thanh tiêu đề màn hình chính. Sử dụng mô hình thế hệ mới qua **OpenRouter API**, trợ lý AI này được lập trình với các chỉ dẫn chuyên biệt (System Instructions) để luôn đồng hành, giải đáp thắc mắc và khuyến khích người học với văn phong gần gũi, chính xác."

---

### Slide 5: Đột phá công nghệ - Luyện tập thông minh (AI Practice)
*   **Người nói trình bày:**
    > "Điểm đột phá nhất của ứng dụng nằm ở tính năng **Luyện tập AI (AI Practice)**. Tại đây, camera trước của điện thoại sẽ được kích hoạt để quay hình ảnh người học đang thực hành cử chỉ ký hiệu.
    >
    > Khác với các phương pháp cũ chỉ chụp ảnh tĩnh, SignBridge sử dụng kết nối **WebSocket** gửi liên tục luồng ảnh nén chất lượng tối ưu lên Server AI. Tại Server, mô hình sẽ tính toán mức độ khớp của cử chỉ người học so với từ khóa mục tiêu của bài học. Khi đạt độ chính xác cần thiết (Confidence > 80%), màn hình camera sẽ sáng viền xanh lá kèm thông báo thành công và cộng điểm thưởng XP, tự động chuyển sang từ tiếp theo sau 1.5 giây. Điều này mang lại trải nghiệm luyện tập phản hồi tức thì vô cùng trực quan."

---

### Slide 6: Dịch trực tiếp qua camera & Ghép câu tự nhiên (Live Translation)
*   **Người nói trình bày:**
    > "Tính năng cuối cùng là **Dịch trực tiếp (Live Translation)** qua camera để hỗ trợ giao tiếp hàng ngày. Khi người dùng thực hiện liên tục các ký hiệu trước camera, luồng khung hình sẽ được gửi lên Server AI.
    >
    > Quy trình xử lý tại đây gồm 3 bước:
    > * **Bước 1: Trích xuất đặc trưng:** MediaPipe trích xuất 258 tọa độ điểm khớp xương (132 điểm Pose, 63 điểm tay trái, 63 điểm tay phải) để loại bỏ hoàn toàn yếu tố nhiễu về ánh sáng hay nền phía sau.
    > * **Bước 2: Phân loại cử chỉ:** Mô hình mạng tuần hoàn hai chiều **BiLSTM** xử lý chuỗi 30 khung hình liên tiếp để dự đoán nhãn từ vựng (ví dụ: 'i', 'like', 'coffee').
    > * **Bước 3: Ghép câu tự nhiên (NLTK Sentence Polishing):** Vì ngữ pháp ngôn ngữ ký hiệu khác biệt so với ngôn ngữ nói, server sử dụng bộ lọc ngữ pháp để tự động hiệu chỉnh chuỗi từ rời rạc thành một câu hoàn chỉnh, tự nhiên (Ví dụ từ chuỗi 'i coffee drink today' thành câu 'I drink coffee today.').
    >
    > Người dùng có thể nhấn nút phát âm (Text-to-Speech), sao chép hoặc lưu lại câu dịch này vào mục yêu thích."

---

### Slide 7: Giải pháp tối ưu hóa 30 FPS thời gian thực qua WebSocket
*   **Người nói trình bày:**
    > "Khi trình diễn thực tế, thách thức lớn nhất của các ứng dụng AI qua camera di động là độ trễ truyền tải mạng. Để đảm bảo tốc độ phản hồi 30 FPS siêu mượt mà cho buổi demo báo cáo, em đã thiết kế thêm chức năng **Webcam PC Mode** độc đáo.
    >
    > Ở chế độ này, luồng camera sẽ được đọc trực tiếp từ Webcam máy tính (chạy ở tốc độ 30 FPS nguyên bản), xử lý AI trực tiếp trên card đồ họa máy tính để không gặp độ trễ truyền file qua Wifi. Điện thoại di động đóng vai trò là màn hình điều khiển và nhận kết quả hiển thị thông qua giao tiếp WebSocket thời gian thực. Đối với việc sử dụng thông thường ngoài đời sống, chế độ **App Camera Mode** sẽ nén ảnh xuống kích thước nhỏ (320x240) giúp tiết kiệm băng thông mà vẫn giữ nguyên độ chính xác của MediaPipe."

---

### Slide 8: Kết luận & Hướng phát triển tương lai
*   **Người nói trình bày:**
    > "Đến thời điểm hiện tại, dự án SignBridge đã hoàn thành đầy đủ các mục tiêu đề ra: xây dựng thành công lộ trình học ngôn ngữ ký hiệu tương tác trực quan, tích hợp trợ lý AI thông minh và triển khai nhận diện cử chỉ thời gian thực qua mô hình BiLSTM đạt độ trễ cực thấp.
    >
    > Hướng phát triển tiếp theo của dự án là:
    > 1. Mở rộng số lượng từ vựng nhận diện của mô hình từ 28 lớp hiện tại lên hơn 500 từ vựng thông dụng.
    > 2. Nghiên cứu tối ưu hóa mô hình để chạy trực tiếp trên thiết bị (Offline On-Device AI) bằng TensorFlow Lite khi phần cứng di động ngày càng mạnh mẽ.
    >
    > Em xin chân thành cảm ơn Hội đồng thầy cô đã lắng nghe. Sau đây em xin phép được bắt đầu phần Demo thực tế ứng dụng."

---

## PHẦN II: KỊCH BẢN DEMO THỰC TẾ TỪNG BƯỚC (LIVE DEMO SCRIPT)

Hãy làm theo các bước dưới đây để có một buổi demo thuyết phục nhất trước hội đồng:

| Bước | Hành động trên App / Server | Lời thoại thuyết minh |
| :--- | :--- | :--- |
| **1. Khởi động** | *   Chạy server Python trên máy tính.<br>*   Mở app trên điện thoại (đã đăng nhập sẵn bằng Google hoặc tài khoản test). | *"Đầu tiên, đây là giao diện Trang chủ của ứng dụng SignBridge. Tại góc trên bên phải, thầy cô có thể thấy tổng số điểm tích lũy XP hiện tại của người dùng là [Đọc số XP hiển thị]."* |
| **2. Demo AI Chat** | *   Chạm vào biểu tượng bong bóng chat ở Header.<br>*   Gõ câu hỏi: *"Ngữ pháp ASL có gì đặc biệt?"* | *"Khi người dùng gặp khó khăn, họ có thể tương tác với Trợ lý AI SignBridge. Trợ lý AI sẽ lập tức trả về câu trả lời ngắn gọn, tập trung vào cấu trúc ngữ pháp ASL."* |
| **3. Demo Learning Path** | *   Quay lại HomeScreen, chọn vào một bài học trong Lộ trình.<br>*   Lướt qua Slide giới thiệu đầu tiên.<br>*   Mở thẻ Flashcard xem video hướng dẫn từ Cloudinary. | *"Tiến trình học được chia thành từng chặng rõ ràng. Đây là màn hình học từ vựng trực quan với video cử động thực tế, giúp người học nắm bắt hướng di chuyển của tay."* |
| **4. Demo AI Practice** | *   Chuyển sang tab **Practice** ở menu dưới cùng.<br>*   Chọn bài học hiện tại (ví dụ: Chào hỏi).<br>*   Nhấn nút **Start Practice**.<br>*   Đưa tay thực hiện cử chỉ trước camera. | *"Bây giờ em xin phép demo chức năng AI Practice. Ứng dụng yêu cầu em thực hành từ '[Tên từ đang hiển thị]'. Khi em thực hiện đúng cử chỉ, hệ thống sẽ nhấp nháy viền xanh báo chính xác và cộng 10 XP."* |
| **5. Demo Live Translation (Dịch)** | *   Chuyển sang tab **Translate**.<br>*   Chọn chế độ **PC Webcam** (để đảm bảo không bị lag do mạng Wifi phòng bảo vệ).<br>*   Nhấn nút Play.<br>*   Thực hiện chuỗi ký hiệu trước Webcam máy tính (ví dụ: *i -> like -> coffee*). | *"Tiếp theo là tính năng Dịch trực tiếp. Em sử dụng chế độ Webcam PC để đạt tốc độ 30 FPS thời gian thực. Khi em thực hiện chuỗi ký hiệu 'Tôi', 'Thích', 'Cà phê', mô hình BiLSTM sẽ dịch ngay và bộ lọc NLTK trên server sẽ ghép thành câu tiếng Anh chuẩn chỉnh."* |
| **6. Kết thúc Demo** | *   Nhấn nút **Speak** để phát âm thanh câu dịch.<br>*   Nhấn nút **Save** để lưu lại câu dịch. | *"Người dùng có thể nghe phát âm câu dịch này hoặc bấm lưu lại để sử dụng cho những lần sau. Phần demo của em đến đây là kết thúc."* |
