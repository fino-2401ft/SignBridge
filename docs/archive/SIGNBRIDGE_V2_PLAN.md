# SignBridge v2 — Kế hoạch sản phẩm và triển khai
Ngày 05/12/2026 · Phạm vi đã chốt gồm Android và web cho học viên, trọng tâm là học từ và luyện ký hiệu bằng camera. Thiết bị Android nghiệm thu là Samsung Galaxy S23. Giao diện tiếng Việt và lịch dưới đây là đề xuất.

## 1. Chọn ngôn ngữ và mô hình

Chọn **ASL** cho đợt đầu. VSL có dữ liệu và mô hình nghiên cứu thực sự, gồm VSL400 với các thử nghiệm nhận diện từng từ và pipeline PyTorch. Tuy nhiên, từ các nguồn đã xem, chưa xác minh được một gói VSL có đủ trọng số, bảng nhãn, quyền phân phối và kết quả offline trên S23. ASL có lộ trình thử ngắn hơn cho dự án này vì đã xác minh được notebook ISLR xuất TFLite và biết hợp đồng đầu vào. Hiệu năng hai ngôn ngữ trên S23 vẫn chưa được đo. Người học Việt sẽ học **ký hiệu Mỹ**, với giải thích tiếng Việt. Nếu mục tiêu sau này là giao tiếp bằng VSL tại Việt Nam, cần bộ video, nhãn và checkpoint VSL riêng. [Bài nghiên cứu VSL400](https://www.nature.com/articles/s41597-026-08040-2) · [Mã VSL400](https://github.com/kiokpam/VietnameseSignLanguageRecognition) · [Notebook GRU ASL](https://github.com/JosephZahar/Google-Isolated-Sign-Language-Recognition-Kaggle/blob/HEAD/models/gru_asl_model.ipynb)

Ưu tiên trọng số đã huấn luyện có nguồn và điều khoản sử dụng rõ. Thử lấy artifact mà notebook JosephZahar tham chiếu, kiểm tra nhãn, chữ ký tensor và chạy lại dự đoán mẫu. Nếu không lấy được artifact, thử một checkpoint công khai khác hoặc tái tạo từ notebook và ghi rõ chi phí huấn luyện. Dùng notebook LSTM của swethasubu93 làm đối chứng khi có artifact. Giữ BiLSTM v1 làm mốc so sánh trên các nhãn giao nhau. Chốt model sau khi đo camera thực tế. [Cuộc thi nhận diện từ đơn](https://www.kaggle.com/competitions/asl-signs) · [Notebook đối chứng](https://github.com/swethasubu93/Google-Isolated-Sign-Language-Recognition/tree/HEAD/Code)

## 2. Người học làm gì trong bản đầu?

1. **Học.** Mỗi bài giới thiệu 3–5 từ cùng tình huống, theo thứ tự xem người ký thật → chọn đúng nghĩa → xem nghĩa và tự nhớ động tác → thực hiện trước camera. Cho tua chậm, lặp đoạn, xem lại hướng bàn tay, vị trí và chuyển động. Cuối bài có một lượt tự nhớ không hiện mẫu.
2. **Tra cứu.** Tìm theo nghĩa Việt có hoặc không dấu, nhãn tiếng Anh, từ đồng nghĩa hoặc chủ đề. Trang từ có video, nghĩa theo ngữ cảnh, ghi chú dễ nhầm, nút lưu và luyện ngay. Hiện rõ từ nào hỗ trợ camera. Người biết ASL duyệt nghĩa và video trước khi xuất bản.
3. **Luyện.** Học viên chọn từ, đặt máy để thấy đủ tay và thân trên, ghi một lượt ngắn. Hiển thị kết quả nhận diện, cho xem lại mẫu hoặc thử lại khi thiếu tín hiệu. Chỉ báo lỗi về vị trí tay hay ánh sáng khi đo được. Xác suất phân loại chỉ dùng để quyết định nhận hay từ chối. Điểm thành thạo dựa trên các lần tự nhớ đúng ở nhiều ngày.
4. **Ôn.** Hàng đợi ưu tiên từ đến hạn và cặp từ hay nhầm. Theo dõi riêng kỹ năng hiểu ký hiệu qua video và kỹ năng tự thực hiện. Người học có thể hoàn tất phần tiếp nhận từ khi từ chối quyền camera. Lượt luyện thiếu tín hiệu không làm giảm tiến độ.
5. **Dịch trực tiếp trong phạm vi đã kiểm chứng.** Người dùng ký từng từ thuộc danh mục hỗ trợ, có khoảng nghỉ. Màn hình hiện từ tạm đoán, chốt khi đủ bằng chứng, hiển thị nghĩa Việt và cho sửa/xóa từ cuối. Cho phép lặp lại cùng từ sau khoảng nghỉ. Bản đầu gọi tính năng này là “Nhận diện từng ký hiệu trực tiếp”. Dịch hội thoại ASL tự nhiên thành câu tiếng Việt là giai đoạn nghiên cứu riêng ở mục 6.

## 3. Kiến trúc đề xuất

- **Android** dùng TypeScript, React Native và Expo development build. Mô-đun native Kotlin nếu cần cho camera, MediaPipe và LiteRT. Trích landmark và suy luận ngay trên máy. Tải gói model, bảng nhãn và video bài đã chọn để luyện ở chế độ máy bay.
- **Web** dùng TypeScript, React và Next.js cho bài học, từ điển và hồ sơ. Webcam chạy trên trình duyệt qua HTTPS. Thử inference cục bộ trong Web Worker bằng runtime WASM tương thích model. Nếu chuyển định dạng, đối chiếu đầu ra với Python trên cùng clip. Khi trình duyệt thiếu khả năng chạy camera/model, vẫn cung cấp bài học, video và ôn tập.
- **Dùng chung** kiểu dữ liệu, catalog, ánh xạ nghĩa, lịch ôn, quy tắc tiến độ và bộ ca kiểm thử. Firebase Auth cho cùng tài khoản, Firestore cho tiến độ, kho đối tượng cho video có quyền sử dụng. Lưu kết quả luyện tối thiểu. Mỗi lượt có ID duy nhất để đồng bộ offline và tránh cộng hai lần khi gửi lại. Khung hình camera mặc định chỉ tồn tại trong bộ nhớ thiết bị.
- **Tổ chức mã v2** trong worktree độc lập. Dự kiến dùng apps/mobile, apps/web, packages/domain, packages/ml-contract, ml/evaluation và backend. Tận dụng Firebase, thuật toán ôn và test v1 sau khi đối chiếu. Điểm mô phỏng của Practice v1 chỉ dùng trong fixture kiểm thử.
- **Hợp đồng model** đi cùng mỗi phiên bản gồm checksum, nguồn/quyền dùng, bảng nhãn, trật tự landmark, chiều ảnh, cách xử lý tay trái/phải, giá trị thiếu, độ dài chuỗi và ngưỡng từ chối. Notebook JosephZahar nhận [T, 543, 3]. Phải lấy đủ landmark theo đúng thứ tự ngay từ camera. Mảng v1 [30, 258] thiếu dữ liệu khuôn mặt. [Mã tiền xử lý và xuất model](https://github.com/JosephZahar/Google-Isolated-Sign-Language-Recognition-Kaggle/blob/HEAD/models/gru_asl_model.ipynb)

## 4. Lộ trình có thể giao việc

Ước lượng cho một người phát triển khoảng 10 tuần làm việc tập trung, có S23 và có người biết ASL hỗ trợ duyệt học liệu. Lịch phụ thuộc vào quyền sử dụng video, khả năng lấy trọng số và kết quả đo thiết bị.

| Mốc | Đầu ra | Điều kiện chuyển bước |
|---|---|---|
| Tuần 1 · Nội dung và model | Chọn 10 từ trong giao giữa nhãn model, video được phép dùng và nhu cầu người mới. Lập bảng nghĩa, biến thể, nhãn, nguồn và giấy phép. Chạy inference Python trên clip đã biết. | Tái hiện dự đoán, kiểm tra đúng thứ tự nhãn và xác định quyền dùng cho bản thử. Nếu thiếu checkpoint, đổi ứng viên trước khi mở rộng giao diện. |
| Tuần 2 · Camera thật | Một màn hình Android và một trang webcam có nút ghi, xem dự đoán hoặc thử lại. Lưu số đo theo phiên bản model. | S23 chạy khi bật chế độ máy bay sau tải ban đầu. Web và Android cho kết quả nhất quán trên bộ clip chuẩn. Tra được nguyên nhân khi landmark hoặc model không khớp. |
| Tuần 3–4 · Một bài học hoàn chỉnh | Một tài khoản học trên web, luyện trên S23, xem kết quả ở web. Có tra cứu, video chậm, ghi nhận lượt ôn, tải bài và hàng đợi đồng bộ. | Học viên mới tự hoàn tất bài. Ngắt mạng giữa bài, mở lại và đồng bộ đúng một lần. Kiểm tra quyền camera bị từ chối và video chưa tải. |
| Tuần 5–6 · Chương trình học | Mở lên khoảng 30 từ qua 6–8 bài nếu chất lượng đạt. Bổ sung tìm kiếm Việt/Anh, ôn cách quãng, từ dễ nhầm, phụ đề và nhãn trợ năng. | Mỗi từ có video được duyệt, nghĩa, ví dụ, bài kiểm tra hiểu và tự nhớ. Từ có kết quả AI yếu vẫn tra cứu được và tạm ẩn luyện camera. |
| Tuần 7–8 · Nhận diện trực tiếp | Phát hiện bắt đầu/kết thúc lượt ký, lọc nhiễu, xử lý khoảng nghỉ, từ lặp và ngoài danh mục. Hiển thị lịch sử từ với nghĩa Việt. | Thử chuỗi 3–5 từ, tay đứng yên, người bước khỏi khung và lặp hai lần cùng từ. Ghi số từ sai, bỏ sót, chen thêm và độ trễ. |
| Tuần 9–10 · Pilot | APK cài trên S23, web HTTPS, gói bài offline, báo cáo chất lượng theo từng từ và khảo sát học viên sau 7 ngày. | Người học tra được từ, tự thực hiện sau một tuần và biết lúc nào AI thiếu chắc chắn. Chỉ phát hành các nhãn vượt kiểm thử. |

## 5. Nghiệm thu chất lượng

Các con số dưới đây là **ngưỡng đề xuất cho pilot**, chưa phải kết quả đo.

- **Nhận diện.** Thu có đồng ý từ ít nhất 5 người ngoài dữ liệu huấn luyện, mỗi người ký 10 từ × 3 lượt. Có người thuận tay khác nhau, nền và ánh sáng khác nhau. Tách người dùng để hiệu chỉnh ngưỡng khỏi nhóm nghiệm thu. Mục tiêu macro-F1 ≥ 0,85 trên các từ được công bố. Tính lượt từ chối từ đúng là bỏ sót. Bổ sung ít nhất 100 lượt đứng yên, chuyển tay và ký ngoài danh mục, mục tiêu báo nhận nhầm ≤ 5%. Báo cả số đếm vì mẫu thử nhỏ.
- **Trải nghiệm S23.** Đo từ lúc kết thúc động tác đến lúc hiện kết quả, gồm trích landmark, inference và UI. Mục tiêu p95 ≤ 800 ms. Chạy 10 phút liên tục, ghi FPS preview, nhiệt, bộ nhớ và độ trễ đầu/cuối phiên. Trên web công bố trình duyệt, máy thử và cùng các số đo.
- **Khả năng học.** Pilot 5–8 người mới. Kiểm tra trước học, ngay sau bài và sau 7 ngày với thứ tự từ khác. Đánh giá riêng nhận biết nghĩa và tự ký từ trí nhớ. Một người biết ASL xem mẫu clip có sự đồng ý để phân biệt lỗi người học với lỗi hệ thống. Mục tiêu ban đầu là nhớ và tự ký đúng ít nhất 7/10 từ sau 7 ngày. Điều chỉnh bài và ngưỡng sau pilot.
- **Dữ liệu và vận hành.** Kiểm tra tài khoản chỉ đọc/ghi tiến độ của mình, tài khoản mới không thấy lịch sử người khác, hai thiết bị đồng bộ cùng một lượt đúng một lần. Phiên bản model lỗi có thể quay về bản trước cùng bảng nhãn phù hợp. Chạy các bài test hồi quy trước mỗi bản phát hành.

## 6. Sau pilot — dịch câu liên tục

Giữ chế độ luyện từ làm nền. Nếu tiếp tục sang dịch hội thoại, cần dữ liệu video ASL liên tục ghép với câu đích được phép sử dụng, người biết ASL duyệt bản dịch và tập kiểm thử riêng theo người ký. Làm thử trong một tình huống hẹp, ví dụ giới thiệu bản thân. Đánh giá ý nghĩa câu, phủ định, câu hỏi, bỏ sót và độ trễ. Học viên phải biết câu nào là giả thuyết đang cập nhật. Chỉ mở rộng khi người đánh giá song ngữ xác nhận mức hiểu đúng đạt mục tiêu đã thống nhất. Ghép chuỗi nhãn ISLR đơn lẻ chỉ cung cấp danh sách từ đã nhận diện.

**Mốc chứng minh giá trị đầu tiên** là một người học hoàn thành một bài trên web, luyện lại trên S23 khi offline và nhớ được từ sau bảy ngày. Kết quả này cùng số đo camera quyết định mức đầu tư tiếp theo.
