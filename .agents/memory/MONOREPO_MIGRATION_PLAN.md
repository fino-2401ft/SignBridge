# KẾ HOẠCH TÍCH HỢP TOÀN DIỆN: CÁC ĐỢT TIẾP THEO (PHASE 2 - 5)
*(Tài liệu lưu trữ bộ nhớ và đặc tả kỹ thuật chuyển giao mã nguồn vào Monorepo SignBridge)*

- **Kho lưu trữ chính (Upstream)**: [fino-2401ft/SignBridge](https://github.com/fino-2401ft/SignBridge.git)
- **Quy chuẩn Git**: Git-Flow, Feature Branching, Conventional Commits, `--no-ff` merge commits.
- **Thư mục làm việc an toàn**: `d:\PROJECT\SignBridge-monorepo` (Worktree độc lập, giữ nguyên thư mục `2SignBridgeApp`).

---

## 📌 Tổng quan tiến độ (Progress Tracking)

| Giai đoạn | Nội dung | Trạng thái | Ghi chú |
| :--- | :--- | :---: | :--- |
| **Đợt 1** | AI Service & WebSocket Server (`ai-service/`) | ✅ **HOÀN THÀNH** | Đã merge PR #1 & #3 vào `target/main`. |
| **Đợt 2** | Tính năng Từ điển (`features/dictionary/`) | ✅ **HOÀN THÀNH** | Đã merge PR #8 vào `target/main`. |
| **Đợt 3** | Tính năng Dịch thuật (`features/translation/`) | ✅ **HOÀN THÀNH** | Đã push nhánh `feature/translation-module` (Able to merge). |
| **Đợt 4** | Luyện tập thời gian thực (`features/practice/`) | ⏳ Chờ triển khai | Camera frame streaming, kết nối WebSocket server, chấm điểm. |
| **Đợt 5** | Bổ trợ & Gamification (`features/gamification/`) | ⏳ Chờ triển khai | Profile, Leaderboard, Notifications, Admin Panel, Flashcard Quiz. |

---

## 📋 ĐỢT 2: Đẩy tính năng Từ điển (Dictionary Feature)

### 1. Mục tiêu & Vị trí đích
- Cung cấp màn hình tra cứu từ điển ngôn ngữ ký hiệu ASL với danh mục từ, thanh tìm kiếm thông minh và phát video cử chỉ mẫu Cloudinary.
- **Vị trí trong Monorepo**:
  - `frontend/src/features/dictionary/DictionaryScreen.tsx`
  - `frontend/src/features/dictionary/DictionaryDetailModal.tsx`
  - `frontend/src/services/dictionaryService.ts` (kết nối Firestore collection `signs`)
  - `frontend/src/types/dictionary.ts`
  - `frontend/src/hooks/useDictionary.ts`

### 2. Kịch bản phân nhánh & Commit (Git Plan)
- **Nhánh cha**: `feature/dictionary-module`
- **Nhánh con**: `feature/dictionary-service` và `feature/dictionary-ui`
- **Các lần commit**:
  1. `feat(dictionary): define dictionary types and Firestore data service`
     *(Thêm `types/dictionary.ts` và `services/dictionaryService.ts`)*
  2. `feat(dictionary): add custom hook for caching, filtering, and search`
     *(Thêm `hooks/useDictionary.ts`)*
  3. `merge: integrate dictionary service into dictionary-module` (`--no-ff`)
  4. `feat(dictionary): implement DictionaryScreen with search and category pills`
     *(Thêm `features/dictionary/DictionaryScreen.tsx`)*
  5. `feat(dictionary): integrate video modal preview for gesture demonstration`
     *(Thêm `components/ui/VideoModal.tsx` và modal chi tiết)*
  6. `merge: integrate dictionary UI into dictionary-module` (`--no-ff`)

---

## 📋 ĐỢT 3: Đẩy tính năng Dịch thuật (Translation & AI Grammar)

### 1. Mục tiêu & Vị trí đích
- Cho phép người dùng nhập văn bản/giọng nói để ứng dụng dịch sang chuỗi video cử chỉ ASL tương ứng, kết hợp bộ phân tích ngữ pháp ASL và OpenRouter AI.
- **Vị trí trong Monorepo**:
  - `frontend/src/features/translation/TranslationScreen.tsx`
  - `frontend/src/components/translation/SentencePlayerModal.tsx`
  - `frontend/src/services/aiService.ts` (OpenRouter Gemini 2.5 Flash API)
  - `frontend/src/utils/aslGrammarParser.ts`
  - `frontend/src/utils/videoMap.ts`
  - Kết nối với `frontend/src/stores/useTranslationStore.ts`

### 2. Kịch bản phân nhánh & Commit (Git Plan)
- **Nhánh cha**: `feature/translation-module`
- **Nhánh con**: `feature/translation-engine` và `feature/translation-ui`
- **Các lần commit**:
  1. `feat(translation): implement ASL grammar parser and video mapping dictionary`
     *(Thêm `utils/aslGrammarParser.ts` và `utils/videoMap.ts`)*
  2. `feat(translation): integrate OpenRouter LLM service for sign sentence structuring`
     *(Thêm `services/aiService.ts`)*
  3. `merge: integrate translation grammar engine into translation-module` (`--no-ff`)
  4. `feat(translation): build SentencePlayerModal for sequential video playback`
     *(Thêm `components/translation/SentencePlayerModal.tsx`)*
  5. `feat(translation): implement TranslationScreen with input mode and token visualizer`
     *(Thêm `features/translation/TranslationScreen.tsx`, liên kết `useTranslationStore`)*
  6. `merge: integrate translation UI and player into translation-module` (`--no-ff`)

---

## 📋 ĐỢT 4: Đẩy tính năng Luyện tập cử chỉ thời gian thực (Practice Feature)

### 1. Mục tiêu & Vị trí đích
- Màn hình camera tương tác thời gian thực: học viên thực hiện cử chỉ trước camera, điện thoại stream frame base64 qua WebSocket đến `ai-service`, nhận phản hồi độ chính xác (accuracy/confidence) và hiển thị kết quả.
- **Vị trí trong Monorepo**:
  - `frontend/src/features/practice/PracticeScreen.tsx`
  - `frontend/src/components/practice/CameraStreamView.tsx`
  - `frontend/src/components/practice/AccuracyMeter.tsx`
  - `frontend/src/services/aiWebSocketClient.ts`
  - Kết nối với `frontend/src/stores/usePracticeStore.ts`

### 2. Kịch bản phân nhánh & Commit (Git Plan)
- **Nhánh cha**: `feature/practice-module`
- **Nhánh con**: `feature/practice-websocket-client` và `feature/practice-camera-ui`
- **Các lần commit**:
  1. `feat(practice): implement WebSocket client client for ai-service connection`
     *(Thêm `services/aiWebSocketClient.ts` với auto-reconnect, ping/pong)*
  2. `feat(practice): update usePracticeStore with realtime scoring and status states`
     *(Cập nhật `stores/usePracticeStore.ts`)*
  3. `merge: integrate websocket client into practice-module` (`--no-ff`)
  4. `feat(practice): build camera preview and frame throttling streamer`
     *(Thêm camera capture, điều tiết 10-15 FPS để tối ưu băng thông)*
  5. `feat(practice): implement PracticeScreen with real-time feedback and target match card`
     *(Thêm `features/practice/PracticeScreen.tsx`)*
  6. `merge: integrate camera view and practice UI into practice-module` (`--no-ff`)

---

## 📋 ĐỢT 5: Đẩy màn hình bổ trợ & Bảng xếp hạng (Gamification & Extra Screens)

### 1. Mục tiêu & Vị trí đích
- Hoàn thiện toàn bộ các tính năng cộng đồng, hồ sơ cá nhân và quản trị ứng dụng:
  - Bảng xếp hạng (Leaderboard) & Thống kê chuỗi ngày học (Streak).
  - Đánh giá kiến thức: FlashCard Review Screen, Quiz Card.
  - Trang cá nhân (`ProfileScreen`), Thông báo (`NotificationsScreen`), Quản trị (`AdminPanelScreen`).
- **Vị trí trong Monorepo**:
  - `frontend/src/features/gamification/LeaderboardView.tsx`
  - `frontend/src/features/gamification/FlashCardReviewScreen.tsx`
  - `frontend/src/features/profile/ProfileScreen.tsx`
  - `frontend/src/features/notifications/NotificationsScreen.tsx`
  - `frontend/src/features/admin/AdminPanelScreen.tsx`

### 2. Kịch bản phân nhánh & Commit (Git Plan)
- **Nhánh cha**: `feature/gamification-and-profile`
- **Các lần commit**:
  1. `feat(gamification): add Leaderboard view, XP calculation, and daily streak system`
  2. `feat(gamification): implement FlashCard review mode and interactive Quiz cards`
  3. `feat(profile): implement ProfileScreen with user statistics and learning progress`
  4. `feat(notifications): add NotificationsScreen and reminder service`
  5. `feat(admin): build AdminPanelScreen for dictionary and curriculum management`
  6. `merge: integrate gamification, profile, and system screens` (`--no-ff`)

---

## 🛠️ Nguyên tắc kỹ thuật bắt buộc khi thực thi các đợt tiếp theo

1. **Luôn bắt đầu từ `target/main` mới nhất**:
   ```powershell
   git fetch target
   git checkout -b <tên-nhánh-mới> target/main
   ```
2. **Kiểm tra TypeScript trước mỗi commit**:
   ```powershell
   cd frontend
   npm run typecheck
   cd ..
   ```
3. **Tuân thủ quy chuẩn Monorepo**:
   - Mọi mã nguồn mobile app bắt buộc đặt trong thư mục `frontend/`.
   - Sử dụng các theme và hằng số có sẵn tại `frontend/src/utils/theme.ts` và `frontend/src/utils/constants.ts`.
