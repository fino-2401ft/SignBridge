# Active Context & Session Ledger

> Cập nhật ngày 2026-12-14. Đọc mục **Trạng thái hiện tại** trước. Mục 1–3 bên dưới là lịch sử của monorepo v1 (`frontend/`, `backend/`, `ai-service/`, PyTorch BiLSTM, scorer mô phỏng) và **không còn mô tả cấu trúc v2 hiện tại**.

## Trạng thái hiện tại (2026-12-14)

- **Repo:** `fino-2401ft/SignBridge`, `main` tại `e72c04d` (đã merge PR #19–#23). Ứng dụng v2 là Expo 54 ở gốc repo (`src/`, `assets/`, `scripts/`), 7 spec trong `specs/001`–`007`.
- **Nhận diện:** on-device, model `hoyso48` (`src/ml/islrContract.ts`, `src/ml/useOnDeviceIslr.ts`); không còn dùng server Python hay scorer mô phỏng.
- **Kiểm toán 6,7/10:** nhánh `fix/audit-p0-remediation` sửa notices SHA-256, Firestore/Storage rules (`backend/`), Firebase config qua `.env`, `toggleLikeDeck` dùng transaction, timeout cho Chat/Gloss Tutor, Privacy Policy, tách Accuracy/Macro-F1, link hỏng, và thêm `scripts/test-islr-contract.cjs`, `scripts/verify-native-sources.cjs`, job Android build vào CI.
- **Blocker P0 còn lại:** `android/` (plugin Kotlin, `MainApplication.kt`, hai file `.task`, Gradle) chưa có trong Git. `.gitignore` đã cho phép commit; cần chép từ máy phát triển. CI sẽ đỏ ở bước `verify-native-sources` cho tới khi có.
- **Còn mở:** log S23 (FPS, p95, Airplane Mode), false-accept ở ngưỡng sản phẩm `0.45/0.08` và `0.40/0.08`, ánh xạ `hesheit → go`, nhãn TalkBack (PR #23 không chứa thay đổi màn hình), 40 lượt `any` trong `src/`.

## 1. Repository và mốc đã xác minh (lịch sử v1)

- **Baseline phát triển tiếp** là `fino-2401ft/SignBridge` trên remote `target`. `target/main` đang ở `5a75efc` (114 commits). Đợt 1–5 đã được tích hợp qua PR #1, #3, #8, #10, #11. PR #13 đã merge pipeline CI, test runner, tài liệu đóng góp và bản sửa fallback NLTK cho từ ngoài từ vựng. [Repository](https://github.com/fino-2401ft/SignBridge) · [PR #13](https://github.com/fino-2401ft/SignBridge/pull/13)
- **`D:/PROJECT/SignBridge-monorepo`** là worktree monorepo. Đang checkout `feature/camera-hud-alerts` tại `22724c2` (**117 commits**, +3 commits giải quyết Issue #15), đã mở [PR #17](https://github.com/fino-2401ft/SignBridge/pull/17). Local checks sau chỉnh sửa cuối: `frontend typecheck` (0 lỗi), `frontend npm test` (**27/27 passed** trên 7 suites), `backend/functions build` (0 lỗi).
- **`D:/PROJECT/2SignBridgeApp`** là checkout đồ án cũ. Local `main` và `origin/main` trỏ tới `8571a70` của `longVo17/SignBridge_1_6`. Checkout có thay đổi staged, unstaged và untracked từ trước. Tài liệu DACN1, kịch bản demo, mã Expo 54 và memory nằm ở đây.

## 2. Sản phẩm và kiến trúc đang có

- SignBridge hỗ trợ học và giao tiếp bằng ASL cho người Điếc, người khiếm thính và người học. Đặc tả MVP ưu tiên Android, phản hồi trực quan, khả năng tiếp cận, quyền riêng tư và nhận diện offline. Các mục tiêu về FPS, độ trễ và offline trong PRD cần xác minh trên thiết bị.
- `frontend/` dùng React Native, Expo, TypeScript, Zustand và Zod. `src/app/MainShell.tsx` nối năm tab Learn, Dictionary, Practice, Translate và Profile. Learn và Dictionary có luồng Firestore, Firebase callable và dữ liệu demo dự phòng. `backend/functions/` xử lý tài khoản, danh mục, bài học, tiến độ/XP và hàng đợi luyện tập. Schema monorepo dùng `learning_paths`, `lessons`, `dictionary_gestures`, `users/{uid}/path_progress` và `user_progress`. Tài liệu đồ án cũ dùng `paths`, `signs` và các đường dẫn tiến độ khác.
- **Translate văn bản** tạo ASL gloss và phát video tuần tự từ từ điển. `frontend/src/services/aiService.ts` gọi OpenRouter/Gemini từ ứng dụng khi có cấu hình và có fallback. **Translate camera** có preview và kết nối `/ws/translate`, nhưng màn hình monorepo hiện chỉ nhận kết quả, chưa gửi frame điện thoại hoặc lệnh khởi động webcam PC mà server chờ. Luồng gửi ảnh và chế độ webcam PC có mã tham chiếu trong checkout đồ án cũ.
- **Practice** có chọn ký hiệu, video mẫu, camera, kết quả phiên và giao diện cảnh báo. `frontend/src/stores/usePracticeStore.ts` vẫn dùng `createMockPracticeScorer`, nên điểm và cảnh báo hiện dựa trên mô phỏng. FastAPI đã có `/ws/practice`, còn `AIWebSocketClient` có unit test riêng. Kiểm tra luồng từ camera tới kết quả khi tích hợp thực tế.
- **Gamification** có các thành phần SM-2, quiz, XP/streak và Profile. Một số màn hình vẫn dùng dữ liệu mẫu, như `frontend/src/features/notifications/NotificationsScreen.tsx`. Báo cáo milestone và README mô tả phạm vi tính năng rộng hơn phần đã nối và xác minh end-to-end.
- **`ai-service/`** có FastAPI, OpenCV, MediaPipe Holistic, PyTorch BiLSTM và bộ ghép câu dựa trên NLTK. Cấu hình và mẫu `.npy` xác nhận đầu vào `30 × 258` gồm pose và hai tay. `SignDetect_50` là tên thư mục, `classes.txt` hiện có 28 nhãn. Manifest đang có 805 train, 175 validation và 175 test. Checkpoint `best_bilstm.pth` có cùng SHA-256 ở hai checkout. Hai endpoint thực tế là `/ws/practice` và `/ws/translate`. Luồng TFLite on-device là yêu cầu sản phẩm còn trong backlog.

## 3. Kiểm chứng và tài liệu tham chiếu

- [x] Đọc ba file memory, các tài liệu kỹ thuật và báo cáo tại `2SignBridgeApp/docs/`, gồm DACN1 bản Word và PDF 68 trang, báo cáo di chuyển AI Service và kịch bản thuyết trình. Đối chiếu với tài liệu discovery, PRD, requirement analysis, user stories, feature specification, kiến trúc, roadmap, mockup và báo cáo Translation & Gamification của monorepo.
- [x] Kiểm tra cục bộ trên cây mã khớp `target/main`: frontend typecheck đạt, unit tests **22/22**, Firebase Functions build đạt. GitHub Actions run `46716204721` xác nhận cả 3 job thành công, gồm Python compile và 5 test sentence builder. Còn cần kiểm chứng inference trực tiếp, camera trên thiết bị, độ trễ và build Android. [CI run](https://github.com/fino-2401ft/SignBridge/actions/runs/46716204721)
- **DACN1, chương 3** ghi Top-1 validation **96,6%**, test **95,4%**, dừng sớm ở epoch 52/80 trên thí nghiệm báo cáo. Đây là số liệu lịch sử. Báo cáo ghi 1.179 video trước xử lý, còn manifest được đóng gói hiện có 1.155 mẫu. Báo cáo migration ghi 126 đặc trưng, cần dùng 258 theo `ai-service/src/config.py` và mẫu mảng. Kết luận DACN1 mô tả chạy TFLite trên thiết bị, còn mã monorepo và issue #16 thể hiện công việc này đang chờ triển khai.
- **Tra cứu**: Trong monorepo, bắt đầu từ `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, đối chiếu thêm các thư mục `docs/1-product-discovery` đến `docs/5-feature-specification`, `ai-service/README.md` và `backend/README.md`. Tài liệu `chapter-03-ai-for-requirements-product-analysis/` có ví dụ TaskFlow để tham khảo quy trình. Các tài liệu `2SignBridgeApp/docs/` và [kế hoạch migration](MONOREPO_MIGRATION_PLAN.md) ghi lịch sử đồ án và chuyển giao. [Decision log](DECISION_LOG.md) lưu quyết định kỹ thuật.

## 4. Backlog và cách duy trì context

**Cập nhật sau khi chốt phạm vi ngày 2026-12-05.** Android và web dành riêng cho học viên. Trọng tâm B là học từ rồi tự luyện trước camera. Galaxy S23 là thiết bị kiểm thử. Chọn ASL cho kế hoạch v2 theo ưu tiên khả thi của người dùng. UI tiếng Việt, lịch 10 tuần và các ngưỡng chất lượng là đề xuất. Chưa chạy benchmark S23. Xem [kế hoạch v2](../../docs/archive/SIGNBRIDGE_V2_PLAN.md) cho các mốc và phạm vi dịch trực tiếp. Ghi chú thảo luận bên dưới là lịch sử trước khi chốt phạm vi.

**Đề xuất đang thảo luận ngày 2026-12-05.** Người dùng đang cân nhắc xây SignBridge v2 cho cả Android và web, dùng mô hình từ cuộc thi Google ISLR để luyện ký hiệu ASL riêng lẻ. Ứng viên thử đầu tiên là notebook GRU của JosephZahar, có mã xuất TFLite và đầu vào `[T, 543, 3]`. Cần kiểm tra quyền sử dụng trọng số, tái tạo file mô hình và đo trên hai thiết bị đích. Chưa chốt kiến trúc, chọn checkpoint hoặc thay đổi backlog v1.

1. [#14](https://github.com/fino-2401ft/SignBridge/issues/14) — thiết lập EAS Build và APK Android để QA trên thiết bị thật.
2. [#15](https://github.com/fino-2401ft/SignBridge/issues/15) — cảnh báo thiếu sáng và tay ra ngoài vùng nhận diện: đã bổ sung `evaluateHandSafeZone`, `assessFrameLuminance`, HUD song ngữ EN/VI trên `CameraPreviewPanel` + `LandmarkOverlay` và 5 unit test mới ở [PR #17](https://github.com/fino-2401ft/SignBridge/pull/17); còn nối tín hiệu camera frame/landmark thật khi hoàn tất pipeline camera.
3. [#16](https://github.com/fino-2401ft/SignBridge/issues/16) — export BiLSTM sang ONNX/TFLite, kiểm tra độ tương đương với PyTorch và đo độ trễ trên Android.

- Đầu mỗi phiên hoặc hạng mục lớn, đọc ledger này rồi xác nhận repo, nhánh và `AGENTS.md` của worktree đích. Dùng `ecc-research-first` trước khi sửa mã, `ts-strict-engineering` cho TypeScript, các skill giao diện khi sửa UI và các bước Superpowers phù hợp theo `AGENTS.md`. Với monorepo, xem thêm `.agents/skills/clean-architecture-modular` và `.agents/skills/mobile-ui-animation` khi phù hợp.
- Cập nhật ledger này sau mỗi mốc có thay đổi đáng kể hoặc khi bàn giao. Ghi commit/nhánh, phần đã xác minh, giới hạn kiểm thử, blocker và 1–3 bước tiếp theo. Ghi quyết định kỹ thuật lâu dài vào `DECISION_LOG.md`.

## 5. Phiên 2026-12-10 — chạy local checkout `2SignBridgeApp`

- `npx tsc --noEmit`: 0 lỗi. Metro `npx expo start --dev-client --lan` (port 8081) bundle Android OK (9.4 MB).
- AI server: tạo `.venv` (Python 3.11, uv) + `scripts/requirements-ai.txt` (torch 2.5.1 CPU, mediapipe 0.10.21 — bản ≥0.10.30 bỏ `mp.solutions`, numpy<2). `python scripts/ai_websocket_server.py` → `GET /` trả `model_loaded: true, classes_count: 24`.
- Lệch số liệu: checkpoint `models/best_bilstm.pth` có **24 lớp** (829.080 tham số), `classes.txt` có 28 lớp, báo cáo DACN1 ghi 28 lớp / ~30 lớp / 1179 video.
- `.env` đổi `EXPO_PUBLIC_AI_SERVER_IP` → `192.168.1.133` (IP Wi-Fi hiện tại). `.gitignore` thêm `.venv/`.
- Máy chưa có AVD/emulator binary, `adb devices` trống. Cần điện thoại cài `android/app/build/outputs/apk/debug/app-debug.apk` (dev client, 31/05/2026) hoặc `npx expo run:android` (JDK hệ thống là 23, RN 0.81 cần JDK 17).

## Phiên 2026-12-11 · Phase 0 Google ISLR, main

- [x] Lưu model Dense công khai JosephZahar Kaggle v25 và map 250 lớp vào `assets/models/`. Standard LiteRT CPU chạy được không Flex. Bản GRU trong kế hoạch chưa có checkpoint đã kiểm chứng.
- [x] Kiểm tra 250 clip rerun thuộc 6 người ký. Top‑1 đầy đủ 136/250, xóa mặt bằng 0 hoặc NaN 112/250. Giữ x,y của 44 điểm mặt cho đầu ra giống hệt trên mẫu. [Báo cáo, checksum và cách tái lập](../../docs/reports/GOOGLE_ISLR_PHASE0.md)
- [x] Gate webcam chưa đạt: 0/10 từ được nhắc trong phiên người học, 0 dự đoán ở 90 frame bỏ tay. CPU dưới 50 ms trên 100/100 lượt T=30 làm nóng và 247/250 clip thật với T thay đổi. Script có video mẫu cho cả 10 từ. Hai test tự động đạt.
- Chờ xác minh quyền phân phối weights, kiểm tra lại với người ký thành thạo và đánh giá checkpoint đạt gate trước khi tích hợp Android. Chưa chuyển Phase 1/2.

## Phiên 2026-12-12 · Phase 1–3 Google ISLR Offline Android (backup/main)

- [x] **Phase 0 & 1 (`phase-1-complete`, remote `backup`)**: Chốt model 1st-place `hoyso48` (`assets/models/islr_model.tflite`, MIT, 0 FlexOps, 86.4% Top-1, 76 Face `(x,y)` + 42 Hand `(x,y,z)`, 0 Pose, cần `Float.NaN` cho điểm trống). Hoàn tất `src/ml/islrContract.ts` (kèm `softmax` raw logits) & `AI_SUPPORTED_SIGN_IDS` trong `src/data/aslCurriculum.ts`.
- [x] **Phase 2 (`fc61722`, tag `phase-2-complete`, pushed `backup/main`)**: Tích hợp `react-native-vision-camera@4.7.3`, `react-native-worklets-core@1.6.3`, `react-native-fast-tflite@2.0.0`, `HolisticLandmarkPlugin.kt` (Hand + Face `.task`, 0 Pose, `Float.NaN`, Y-plane luma) và `src/ml/useOnDeviceIslr.ts`. APK debug (`arm64-v8a`, JDK 17) build đạt.
- [x] **Phase 3 (`94fd647`, tag `phase-3-complete`, pushed `backup/main`)**: Tạo `SkeletonOverlay.tsx` (`cover` crop + `overflow: hidden`), `CameraHudAlerts.tsx`, `LiveCameraHud.tsx`; cập nhật `PracticeScreen.tsx` (Countdown 3-2-1, khóa Unit theo `userProgress`, tách Video-Only Units), `TranslationScreen.tsx` (wrist-velocity Start/End detector, Undo/Clear/Speak), `seed.cjs` v5 (50 từ ISLR-250 không trùng lặp, 14 video PASS + `verify_reference_videos.py`).
- [x] **Phase 5 — Acceptance & Rollback (Android-only, bỏ qua Phase 4 Web)**:
  - Parity Python ↔ TypeScript (`islrContract.ts`) trên 10 clip (6 người ký): `10/10` khớp Top-1 & Rejection Gate, `maxResampleDiff = 0`, `maxProbDiff = 2.98e-8` (`< 1e-4`), `maxMetricDiff = 2.78e-17`.
  - Benchmark 250 clip thật: `86.4%` Variable-T (`Macro-F1 = 0.824`), `85.6%` Android Sparse `T=30` (`Macro-F1 = 0.818`, PC CPU `p50 = 4.44ms`, `p95 = 6.15ms`); False Positive (`100` thử nghiệm HANDS OUT / đứng yên) = **`0/100` (`0.0%`)**.
- Gắn `modelSha256` (`f55a2bb1...`) & `labelsSha256` (`28391415...`) trong `islrContract.ts`; dọn 100% chuỗi UI tiếng Việt còn sót (`useAuth.ts`, `auth.service.ts`, `HelpSupportScreen.tsx`).
- Xuất báo cáo [GOOGLE_ISLR_PHASE5_ACCEPTANCE.md](../../docs/reports/GOOGLE_ISLR_PHASE5_ACCEPTANCE.md). Chờ cắm lại S23 (`R3CWB09CXYH`) để thu thập log FPS / inference ms thực tế trên máy khi nghiệm thu bảo vệ.

## Phiên 2026-12-12 · Phase A/B & UI/Profile Polish (`main`)

- [x] **Phase A (`b4e0cd9`, tag `phase-a-creator-studio`) & Phase B (`fb97559`, tag `pre-ui-polish`)**: Creator Studio custom decks + Community share/save + Interactive Roleplay & AI Gloss Tutor (`RoleplayHubScreen.tsx`, `RoleplaySessionScreen.tsx`, `aiGlossTutor.service.ts`).
- [x] **UI & Profile Polish (`ui-phase-1`, `ui-phase-2`, tag `ui-polish-complete`)**:
  - 5-tab docked Bottom Bar (`Home`, `Learn`, `Practice`, `Translate`, `Profile`), chuyển `Dictionary` sang Stack với shortcut ở đầu `Home` và header `Learn`; gỡ toàn bộ `TAB_BAR_TOTAL_HEIGHT` padding đè màn hình.
  - Tạo & bundle 6 ảnh minh họa tĩnh (`assets/illustrations/*.png`, `src/assets/illustrations.ts`), thu gọn `Home` Quick Actions, sửa `translateTitle()` cho `Unit 1 · Everyday Essentials` và route `'Translate'`.
  - Ghi nhận thật `practicedSigns`, `completedRoleplays`, `dailyActivity`, `practiceAccuracyHistory` vào Firestore `userProgress` qua `learning.service.ts` & `useProgress.ts`.
  - Nâng cấp `ProfileScreen`: Cover Banner + fallback Avatar chuẩn xác (kèm initials + 4 preset ảnh offline) + 6 Achievements động + biểu đồ Analytics thật (`7-Day XP` & `Quiz & AI Accuracy`, xóa bỏ `mockQuizEntries`).
  - Xác nhận `npx tsc --noEmit` exit `0`, Metro `200` (`10.53 MB`), `git diff` trống trên `package.json` & `android/`. Rollback nhanh: `git reset --hard pre-ui-polish`.
- [x] **UI Polish v2 (`ui-polish-v2`)**:
  - Bottom Bar đổi sang `InstagramPillTabBar` (viên thuốc nổi bo tròn 5 icon không chữ, highlight capsule `#E0F2FE`, tab Profile hiển thị `UserAvatar` thu nhỏ).
  - Trích xuất 51 ảnh frame thật từ video ký hiệu (`assets/sign_thumbs/*.jpg` + `src/utils/signThumbMap.ts` + Cloudinary `.jpg` fallback) thay cho ô chữ cái cũ trên `DictionaryScreen` và `HomeScreen` `Daily Signs`.
  - Làm đầy đặn `HomeScreen` (Daily Camera Goal, Featured Roleplay Spotlight, Creator Studio promo, ASL Grammar Tip) và hợp nhất avatar qua `src/components/common/UserAvatar.tsx`.
  - Xác nhận `npx tsc --noEmit` exit `0` và Metro `HTTP 200` (`10,598,945` bytes).

## 2026-12-12 - Live Two-Way Bridge Phase 1

- Local annotated baseline `pre-live-bridge` points to `5b9ffb5`. Tasks 1-5 implemented in the working tree on main.
- Translate offers Live Bridge and Quick Sign. Signed turns appear immediately, with asynchronous naturalization and voice playback. Typed or recorded replies use the sign video sequencer.
- TypeScript exited 0, all four service tests passed, Android Metro returned HTTP 200 (10,657,715 bytes), and the protected native/package diff was empty.
- Pending Samsung S23 acceptance: live mic/TTS, interruption and camera resume, remote/missing media, partner flip and airplane-mode conversation. The Phase 1 acceptance tag awaits device testing.

## 2026-12-12 - Live Bridge checkpoints and offline avatar

- Phase 1 checkpoint `67ff2e4`, annotated tag `live-bridge-phase-1` and `backup/main` verified on GitHub. Code-verified, pending S23 device test.
- Phase 2 Tasks 6-9 are in the local working tree. Built 250 motions (4,500 frames, 941,174 bytes) from the manifest parquet clips. The generator blends missing elbows toward rest. Partner view and Dictionary now offer offline Canvas playback.
- TypeScript passed. Seven bridge tests, two elbow tests and a desktop Canvas playback smoke check passed. Android Metro returned 200 (11,661,772 bytes); protected native/package diff empty.
- Pending: physical Samsung S23 playback FPS, sign readability and combined Phase 1 microphone/camera/partner playback checks. Phase 2 remains untagged.


## Phiên 2026-12-13 · Live Bridge Phase 2, Golden Demo & Full UX Polish (`live-bridge-phase-2`)

- [x] **Sign Avatar 2.5D 3 tầng & 62 Video/Thumb cục bộ**: Bổ sung `video_avatar_extras.json` (39 từ) + `demo_studio_avatar.json` (23 từ 36 keyframe), nâng cấp `avatarCanvasHtml.ts` (Catmull-Rom, `stabilizeClip`, `0.25x–1.0x`, Loop, Zoom 1.35x, Skeleton phân màu), mở rộng `videoMap.ts` & `signThumbMap.ts` lên 62 `.mp4`/`.jpg`.
- [x] **Live Two-Way Bridge & Fast TTS**: Thêm `src/utils/aslToEnglishGrammar.ts` (ngữ pháp ASL → English offline + ngữ cảnh `recentTurns`), thanh ngữ điệu `Statement | Question ? | Negative`, Fast MP3 TTS (~427 ms) ưu tiên trước Gemini TTS, và Progressive Karaoke Card trong `SignSequencePlayer.tsx`.
- [x] **Practice & Curriculum UX**: Hands-Free Auto-Detect trong `PracticeScreen.tsx` (bỏ đếm ngược 3-2-1, công tắc `Pause/Start`), ánh xạ `hesheit → go`, tái thiết kế Bài học 1 (`LessonScreen.tsx`) với trình phát Video & 3D Avatar, Roleplay Scenario Briefing, Creator Studio bỏ giới hạn 15 từ + tìm kiếm đa từ khóa.
- [x] **Profile, Gamification & Native Picker**: Chi `100 XP` mở khóa sớm Unit (`unlockedPaths` đồng bộ Learn & Practice), 3 BXH (`Total XP`, `Day Streak`, `Signs Mastered`) + Learner Achievements Modal, cài `expo-image-picker` (build & install `app-debug.apk` JDK 17 lên Samsung S23), Featured ASL Dictionary Card trên Home, `LearningPathScreen` cuộn toàn trang, sửa cắt khung Achievements.
- [x] **Verification & GitHub**: `npx tsc --noEmit` exit `0`, `test-live-bridge.cjs` 8/8 pass, `test_avatar_motion.py` 2/2 pass, cập nhật `docs/reports/SIGNBRIDGE_V2_UPGRADE_REPORT.md`, commit & push lên `backup/main` kèm tag `live-bridge-phase-2`.

## Phiên 2026-12-13 · Chuẩn hóa Spec-Driven Development (SDD) trên `feat/signbridge-v2`

- [x] Khởi tạo `archive/v1-monorepo` tại `target/main` (`fd27db5`) và tạo nhánh tích hợp `feat/signbridge-v2` ghép không squash toàn bộ 29 commit v2 + 13 tag + 114+ commit v1 (`148+` commit). Gỡ bỏ các thư mục monorepo v1 cũ và 2 file nhị phân `DACN1` (46 MB) khỏi nhánh chính v2.
- [x] **Commit 1 (`37a8299`)**: Thiết lập GitHub Spec Kit (`.specify/memory/constitution.md` v2.0.0, `.agents/skills/speckit-*`), cập nhật `AGENTS.md`/`GEMINI.md`, gom tài liệu/plan cũ vào `docs/archive/`.
- [x] **Commit 2 (`4b9c8cb`)**: Bổ sung `.github/workflows/ci.yml`, `.env.example`, `THIRD_PARTY_NOTICES.md` (kết hợp `LICENSE` MIT).
- [x] **Commit 3 (`1ff72ee`) & Mở rộng lên 6 Feature Specs (`001` → `006`)**: Mở rộng bộ đặc tả thực thi chuẩn GitHub Spec Kit thành `specs/001-core-auth-navigation-ai-chat/`, `specs/002-asl-curriculum-dictionary-flashcards/`, `specs/003-offline-islr-recognition/`, `specs/004-live-two-way-bridge/`, `specs/005-offline-sign-avatar-2-5d/`, và `specs/006-roleplay-creator-studio/` khớp 100% mã nguồn thật; giữ `ai_model/`, `data/`, `models/` làm baseline v1; chừa trống `specs/007-gamification-leaderboards-profile/` và `docs/product/` cho PR của bạn cùng nhóm.
- [x] **Commit đồng bộ docs (`docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/README.md`, `README.md`, `AGENTS.md`)**: Hoàn thiện toàn bộ liên kết chéo tới 6 specs, 5 ảnh S23 thật trong `docs/assets/screenshots/`, sẵn sàng cho vòng nghiệm thu CI và review trước khi push `target`.
