# Google ISLR · Kiểm chứng Phase 0 trên PC

Ngày 11/12/2026. Đã chốt chọn **1st Place (`hoyso48`)** làm checkpoint chính thay thế mốc baseline Dense v25 sau khi đối chiếu hiệu năng, độ chính xác, tối ưu landmark và giấy phép sử dụng.

---

## 1. Artifact đã chốt và Nguồn gốc

- **Model (`assets/models/islr_model.tflite`):** `11.242.036` byte (`10,72 MB`), SHA-256 `f55a2bb1ebe6d1e912a98e31c6ef3f995c9ae261f408fe115f2008099d3f0bb7`.
  - Nguồn: [hoyso48/Google---Isolated-Sign-Language-Recognition-1st-place-solution](https://github.com/hoyso48/Google---Isolated-Sign-Language-Recognition-1st-place-solution) · [HuggingFace `sign/kaggle-asl-signs-1st-place`](https://huggingface.co/sign/kaggle-asl-signs-1st-place) · [Kaggle 1st Place Inference](https://www.kaggle.com/code/hoyso48/1st-place-solution-inference).
  - **License:** **MIT License** (đã xác minh qua metadata GitHub, HuggingFace và file `winner.md`). Hợp lệ để đóng gói trong APK Android và Web.
- **Bảng nhãn (`assets/models/islr_labels_250.json`):** Đủ 250 lớp duy nhất từ `0` (`TV`) đến `249` (`zipper`), SHA-256 `28391415b2e9fe49b81f30d9751158a1469d896418630293f0f5c56559e02ba3`.

---

## 2. Runtime, Hợp đồng Tensor & Benchmark PC

- **Môi trường đo:** Windows, Python `3.11.11`, NumPy `1.26.4`, `ai-edge-litert`, `num_threads=1`.
- **Cấu trúc FlatBuffer:** `5` subgraph, `32` builtin opcodes, **`0` custom ops / `0` FlexOps** (`BUILTIN`).
- **Đầu vào / Đầu ra:**
  - Input: `serving_default_inputs:0`, `float32 [-1, 543, 3]`.
  - Output: `StatefulPartitionedCall:0`, `float32 [250]` — **trả về raw logits** (phạm vi đo trên 250 clip: khoảng `-2.09` đến `+2.02`), **chưa qua `softmax`** (khác với Dense v25 vốn đã gắn `softmax` ở cuối đồ thị). Phase 1 bắt buộc áp dụng `softmax(logits)` trước khi kiểm tra ngưỡng tin cậy.

### Kết quả đo trên 250 clip thật (`ISLR_PHASE0_CLIPS.csv`) & `sleep.mp4`

| Chế độ CPU | Synthetic `T=30` | 250 clip thật (`T=6..289`) | Top-1 (250 clips) | `sleep.mp4` (97f / uniform 30f) |
| :--- | :--- | :--- | :--- | :--- |
| **No delegate (`BUILTIN_WITHOUT_DEFAULT_DELEGATES`)** | `p50=27.29` · `p95=32.83` · `max=62.78 ms` (`1 >= 50ms`) | `p50=18.34` · `p95=76.63` · `max=315.30 ms` (`31 >= 50ms`) | **216 / 250 (86,4%)** | **`sleep` (rank 1, 82.91 ms)** / **`sleep` (rank 1, 23.61 ms)** |
| **XNNPACK mặc định (`--cpu default` / `BUILTIN`, 69 delegate nodes)** | `p50=6.54` · `p95=8.48` · `max=8.94 ms` (`0 >= 50ms`) | `p50=7.17` · `p95=18.96` · `max=54.67 ms` (`1 >= 50ms`) | **216 / 250 (86,4%)** | **`sleep` (rank 1, 17.03 ms)** / **`sleep` (rank 1, 7.26 ms)** |

### So sánh nhanh với hai ứng viên còn lại (cùng chế độ `--cpu default` XNNPACK)
- **Dense v25 (`3,81 MB`):** `136/250 (54,4%)`, `sleep.mp4` nhận sai thành `wet`, `p50=13.73 ms`, `p95=15.88 ms`, chưa rõ license weights.
- **4th Place (`chack3`, `22,78 MB`):** `210/250 (84,0%)`, `sleep.mp4` đúng `sleep`, `p50=10.94 ms`, `p95=16.18 ms`, có warning unaligned tensor #7, chưa có file license riêng kèm artifact.

---

## 3. Phân tích Face Mesh & Tập Landmark Thực tế (Cơ sở tối ưu Phase 2)

Kiểm tra đồ thị FlatBuffer của `winner.tflite` tại `preprocess/GatherV2_1/indices` và `preprocess/GatherV2/indices` cho thấy:

1. **Model chỉ đọc `118 / 543` landmark và KHÔNG dùng Pose (`0 / 33` điểm):**
   - **76 điểm Face Mesh** (40 điểm môi + 32 điểm hai mắt + 4 điểm sống mũi; trong đó điểm `17` ở môi được dùng làm gốc chuẩn hóa không gian):
     `[0, 1, 2, 7, 13, 14, 17, 33, 37, 39, 40, 61, 78, 80, 81, 82, 84, 87, 88, 91, 95, 98, 133, 144, 145, 146, 153, 154, 155, 157, 158, 159, 160, 161, 163, 173, 178, 181, 185, 191, 246, 249, 263, 267, 269, 270, 291, 308, 310, 311, 312, 314, 317, 318, 321, 324, 327, 362, 373, 374, 375, 380, 381, 382, 384, 385, 386, 387, 388, 390, 398, 402, 405, 409, 415, 466]`.
   - **21 điểm Left Hand (`468..488`)** và **21 điểm Right Hand (`522..542`)**.
   - **0 điểm Pose (`489..521`)**: `POSE_USED = []`.
   - Khi chỉ giữ **`x, y` của 76 điểm mặt** + **`x, y, z` của 42 điểm tay** (các điểm còn lại điền `NaN`), sai lệch tối đa trên toàn bộ 250 × 250 = 62.500 giá trị logit so với đầu vào đầy đủ `[T, 543, 3]` bằng **`0.0`**.
2. **Thử nghiệm che Face Mesh (Face Ablation trên 250 clip thật):**
   - **Đầu vào đầy đủ:** **216 / 250 (86,4%)**.
   - **Thay Face = `NaN`:** **177 / 250 (70,8%)** — giảm **15,6 điểm phần trăm**, `58` clip đổi Top-1 (`max_logit_delta = 8.327866`).
   - **Thay Face = `0.0`:** **47 / 250 (18,8%)** — giảm **67,6 điểm phần trăm**, `200` clip đổi Top-1 (`max_logit_delta = 12.716348`).
   - **Chênh lệch `0.0` vs `NaN`:** `max_logit_delta = 11.326039`.

### Hệ quả kiến trúc cho Phase 1 & Phase 2
- **Bắt buộc giữ `FaceLandmarker` trên Android/Web** (lấy ít nhất tọa độ `x, y` của 76 điểm trên). Tắt mặt làm giảm 15,6% độ chính xác.
- **Có thể bỏ hoàn toàn `PoseLandmarker` ở Phase 2 & Web:** giúp tiết kiệm đáng kể CPU/RAM và giữ FPS ổn định trên Android vì model không đọc bất kỳ điểm nào trong `489..521`.
- **Điểm thiếu bắt buộc phải là `NaN`, tuyệt đối không điền `0.0`:** điền `0.0` tạo tọa độ giả ở góc trên-trái ảnh làm hỏng bước chuẩn hóa quanh landmark `17` (rơi từ 86,4% xuống 18,8%).

---

## 4. Lệnh tái lập trên PC

```powershell
.\.venv\Scripts\python.exe scripts\compare_islr_checkpoint.py --model assets\models\islr_model.tflite --clip-root D:\temp\islr-phase0-1a741829d4444595ad93b156052534aa --cpu default
```
*(Lưu ý: `scripts/verify_islr_tflite.py` giữ nguyên cho định dạng cũ xuất xác suất `[0, 1]` đã qua softmax; với `winner.tflite` trả raw logits, dùng `compare_islr_checkpoint.py` và contract `softmax` trong `src/ml/islrContract.ts`.)*
