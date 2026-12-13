# BÁO CÁO KỸ THUẬT: TÍCH HỢP AI BACKEND SERVICE LÊN MONOREPO SIGNBRIDGE
*(Phục vụ kiểm tra tiến độ, báo cáo đồ án & quy trình quản lý mã nguồn Git)*

- **Dự án đích**: [fino-2401ft/SignBridge](https://github.com/fino-2401ft/SignBridge.git)
- **Nhánh tích hợp chính**: `feature/ai-recognition-service`
- **Mô hình kiến trúc**: Monorepo (`frontend/`, `backend/`, `ai-service/`, `docs/`)
- **Ngày thực hiện**: 27/10/2026
- **Người thực hiện**: Võ Thành Long

---

## 1. Mục tiêu công việc (Objective)

Đóng gói và chuyển giao toàn bộ module Trí tuệ nhân tạo (AI) nhận diện ngôn ngữ ký hiệu thời gian thực từ môi trường phát triển cục bộ vào cấu trúc Monorepo của dự án `SignBridge`, cung cấp backend xử lý cử chỉ cho hai màn hình trọng tâm: **Luyện tập (Practice)** và **Dịch thuật (Translation)**.

---

## 2. Cấu trúc thư mục chuyển giao (`ai-service/`)

Toàn bộ dịch vụ AI được quy hoạch vào thư mục độc lập `ai-service/` ở cấp gốc của Monorepo:

```text
SignBridge/
├── backend/                  # Firebase Functions (Quản lý bài học, tiến độ, xác thực)
├── frontend/                 # Ứng dụng di động Expo / React Native
├── docs/                     # Tài liệu đặc tả kỹ thuật và kiến trúc
├── 6-ui-design/              # Bản thiết kế giao diện HTML/CSS
└── ai-service/               # [MỚI] Dịch vụ AI & Server streaming thời gian thực
    ├── src/
    │   ├── __init__.py
    │   ├── config.py         # Cấu hình hyperparameters (Window size: 30, Features: 126)
    │   ├── model.py          # Kiến trúc mạng thần kinh BiLSTM 2 chiều (PyTorch)
    │   ├── dataset.py        # Data loader nạp landmark dataset
    │   ├── extract_landmarks.py # Trích xuất 126 tọa độ khớp tay qua MediaPipe Holistic
    │   ├── inference.py      # Engine suy luận nhận diện cử chỉ thời gian thực
    │   ├── sentence_builder.py  # Thuật toán ghép từ vựng thành câu hoàn chỉnh
    │   ├── utils.py          # Hàm chuẩn hóa tọa độ và tiền xử lý
    │   ├── train.py          # Script huấn luyện lại mô hình
    │   └── server.py         # Server FastAPI WebSocket streaming cho Mobile App
    ├── models/
    │   └── best_bilstm.pth   # Checkpoint trọng số mô hình đã huấn luyện (3.3 MB)
    ├── data/
    │   └── processed/        # Bộ dữ liệu landmarks cử chỉ tay (34 MB, 50 nhãn từ vựng)
    ├── requirements.txt      # Thư viện phụ thuộc (FastAPI, PyTorch, MediaPipe, OpenCV)
    └── README.md             # Tài liệu kiến trúc, hướng dẫn khởi chạy và WebSocket API
```

---

## 3. Nhật ký Git: Quy trình phân nhánh, commit và hợp nhất (Git Flow)

Quá trình tích hợp tuân thủ nghiêm ngặt quy chuẩn **Conventional Commits** và mô hình **Feature Branching** với cờ `--no-ff` (No Fast-Forward) để bảo lưu toàn bộ lịch sử phân nhánh:

```text
*   fd5afeb (HEAD -> feature/ai-recognition-service, target/feature/ai-recognition-service) 
│   merge: integrate WebSocket streaming server into ai-recognition-service
|\  
| * 4441730 (target/feature/ai-websocket-server, feature/ai-websocket-server) 
| │ docs(ai-service): add setup guide, requirements.txt, and update monorepo layout
| * 01d5dcf 
|   feat(ai-server): implement FastAPI WebSocket streaming server for mobile real-time gestures
|/  
*   f427a21 
│   merge: integrate core BiLSTM neural pipeline into ai-recognition-service
|\  
| * 633bdda (target/feature/ai-model-core, feature/ai-model-core) 
| │ chore(ai-model): bundle trained BiLSTM weights and processed landmark dataset
| * 0e62775 
| │ feat(ai-model): add real-time inference pipeline, sentence builder and training scripts
| * 7366be3 
|   feat(ai-model): implement BiLSTM neural architecture and MediaPipe landmarks processing
|/  
* a562b7a (target/main) Build Lesson BE with getLessons, completeLesson, and seed
```

### Danh sách các commit chi tiết:

| STT | Mã Commit | Nhánh | Tên Commit (Commit Message) | Nội dung thay đổi |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `7366be3` | `feature/ai-model-core` | `feat(ai-model): implement BiLSTM neural architecture and MediaPipe landmarks processing` | Thêm mã nguồn mô hình BiLSTM, config, trích xuất landmarks MediaPipe, dataset loader và utils. |
| 2 | `0e62775` | `feature/ai-model-core` | `feat(ai-model): add real-time inference pipeline, sentence builder and training scripts` | Thêm bộ suy luận thời gian thực, thuật toán làm mượt câu và scripts training. |
| 3 | `633bdda` | `feature/ai-model-core` | `chore(ai-model): bundle trained BiLSTM weights and processed landmark dataset` | Đóng gói file checkpoint `best_bilstm.pth` và tập dataset landmarks đã tiền xử lý. |
| **M1**| `f427a21` | `feature/ai-recognition-service` | `merge: integrate core BiLSTM neural pipeline into ai-recognition-service` | Hợp nhất nhánh `feature/ai-model-core` vào nhánh chính tính năng (`--no-ff`). |
| 4 | `01d5dcf` | `feature/ai-websocket-server` | `feat(ai-server): implement FastAPI WebSocket streaming server for mobile real-time gestures` | Tái cấu trúc và hoàn thiện server FastAPI WebSocket nhận frame ảnh từ mobile app. |
| 5 | `4441730` | `feature/ai-websocket-server` | `docs(ai-service): add setup guide, requirements.txt, and update monorepo layout` | Viết tài liệu hướng dẫn, danh sách dependencies và cập nhật kiến trúc Monorepo. |
| **M2**| `fd5afeb` | `feature/ai-recognition-service` | `merge: integrate WebSocket streaming server into ai-recognition-service` | Hợp nhất nhánh `feature/ai-websocket-server` vào nhánh chính tính năng (`--no-ff`). |

---

## 4. Trạng thái trên GitHub & Liên kết Pull Request

Toàn bộ các nhánh đã được đẩy lên repository [fino-2401ft/SignBridge](https://github.com/fino-2401ft/SignBridge.git):

- **Nhánh chính thức sẵn sàng merge vào `main`**:
  `feature/ai-recognition-service`
  👉 **Link tạo Pull Request**: [https://github.com/fino-2401ft/SignBridge/pull/new/feature/ai-recognition-service](https://github.com/fino-2401ft/SignBridge/pull/new/feature/ai-recognition-service)
- **Nhánh con 1 (Core AI)**: `feature/ai-model-core`
- **Nhánh con 2 (WebSocket Server)**: `feature/ai-websocket-server`

---

## 5. Kế hoạch tiếp theo (Next Steps)

- [x] **Đợt 1**: Đóng gói và đẩy AI Backend & WebSocket Server lên Monorepo. *(Hoàn thành)*
- [ ] **Đợt 2**: Di chuyển tính năng Từ điển (`DictionaryScreen`, `dictionary.service.ts`) vào `frontend/src/features/dictionary/`.
- [ ] **Đợt 3**: Di chuyển tính năng Dịch thuật (`TranslationScreen`, `SentencePlayerModal`, OpenRouter AI) vào `frontend/src/features/translation/`.
- [ ] **Đợt 4**: Kết nối Camera Mobile với AI WebSocket Server trên màn hình Luyện tập (`PracticeScreen`).
