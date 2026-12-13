# HƯỚNG DẪN TÍCH HỢP MÔ HÌNH AI (.PTH) VÀO ỨNG DỤNG DI ĐỘNG
*(Tài liệu nghiên cứu và hướng dẫn triển khai cho phần Practice và Translate)*

Mô hình PyTorch có đuôi định dạng `.pth` là định dạng lưu trữ trọng số huấn luyện viết bằng Python. Do mã nguồn di động (React Native / Expo) chạy trên môi trường Javascript/TypeScript, mô hình `.pth` **không thể chạy trực tiếp** trên điện thoại mà bắt buộc phải tích hợp qua một trong hai phương án kiến trúc sau:

---

## PHƯƠNG ÁN 1: KẾT NỐI QUA SERVER BACKEND PYTHON (KHUYÊN DÙNG)
*Đây là giải pháp tiêu chuẩn cho đồ án tốt nghiệp vì dễ code, chạy mượt mà, không gây nóng máy ảo/thiết bị thực và tận dụng được thư viện PyTorch nguyên bản.*

```mermaid
sequenceDiagram
    participant Mobile as App SignBridge (Expo)
    participant Server as Python Server (FastAPI / Flask)
    participant Model as PyTorch Model (.pth)
    
    Mobile->>Mobile: Mở Camera quay cử chỉ ngắn (3-5 giây)
    Mobile->>Server: Gửi File Video (.mp4) hoặc chuỗi ảnh qua HTTP POST (FormData)
    Server->>Server: Tiền xử lý (Cắt ảnh, chuẩn hóa kích thước)
    Server->>Model: Đưa dữ liệu vào mô hình .pth để dự đoán
    Model->>Server: Trả về Nhãn từ đoán được & Độ tự tin (%)
    Server->>Mobile: Phản hồi JSON { "predicted": "hello", "confidence": 0.92 }
    Mobile->>Mobile: Đối chiếu kết quả màn Practice hoặc dịch ở màn Translate
```

### Các bước triển khai:

#### Bước 1: Xây dựng Python Backend Server (FastAPI)
Viết một server nhỏ bằng Python để nạp mô hình `.pth` và mở cổng API:
```python
from fastapi import FastAPI, File, UploadFile
import torch
import torchvision.transforms as transforms
from PIL import Image
import io

app = FastAPI()

# 1. Khởi tạo kiến trúc mạng và nạp trọng số (.pth)
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = MySignLanguageModel() # Kiến trúc mạng của bạn
model.load_state_dict(torch.load("model_weights.pth", map_location=device))
model.eval()

# 2. Định nghĩa hàm tiền xử lý ảnh
preprocess = transforms.Compose([
    transforms.Resize(224),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

@app.post("/predict-frame")
async def predict_frame(file: UploadFile = File(...)):
    # Đọc ảnh gửi từ Mobile
    request_object_content = await file.read()
    image = Image.open(io.BytesIO(request_object_content)).convert("RGB")
    
    # Tiền xử lý ảnh và đưa qua Model
    tensor = preprocess(image).unsqueeze(0).to(device)
    with torch.no_grad():
        outputs = model(tensor)
        _, preds = torch.max(outputs, 1)
        confidence = torch.softmax(outputs, dim=1)[0][preds].item()
        
    class_names = ["hello", "thank you", "understand", ...]
    return {"predicted_word": class_names[preds.item()], "confidence": confidence}
```

#### Bước 2: Tích hợp vào Practice/Translate Screen trên App Mobile
Tại file màn hình di động, sử dụng thư viện Camera chụp ảnh/quay video gửi lên server:
```typescript
const handleCheckPractice = async (imageUri: string) => {
  const formData = new FormData();
  formData.append('file', {
    uri: imageUri,
    name: 'frame.jpg',
    type: 'image/jpeg',
  } as any);

  try {
    const response = await fetch('http://<YOUR_SERVER_IP>:8000/predict-frame', {
      method: 'POST',
      body: formData,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    
    const result = await response.json();
    // Đối chiếu result.predicted_word với từ mục tiêu của bài học để chấm Đúng/Sai
    if (result.predicted_word === targetWord && result.confidence > 0.8) {
      Alert.alert("Chính xác!", "Cử chỉ của bạn hoàn toàn đúng.");
    } else {
      Alert.alert("Chưa đúng", "Hãy thử lại theo video mẫu.");
    }
  } catch (error) {
    console.error("Lỗi kết nối server AI:", error);
  }
};
```

---

## PHƯƠNG ÁN 2: CHẠY CỤC BỘ TRÊN THIẾT BỊ (ON-DEVICE AI OFFLINE)
*Phương án này chạy trực tiếp trên điện thoại không cần mạng internet, nhưng đòi hỏi kỹ thuật cao về chuyển đổi mô hình và can thiệp mã nguồn Native.*

### Bước 1: Chuyển đổi mô hình PyTorch sang định dạng di động (TFLite)
Hệ điều hành di động không hỗ trợ chạy trực tiếp PyTorch `.pth`. Bạn cần chuyển đổi qua định dạng **TensorFlow Lite (.tflite)**:
1.  **Export PyTorch sang ONNX:**
    ```python
    import torch
    model = MySignLanguageModel()
    model.load_state_dict(torch.load("model.pth"))
    dummy_input = torch.randn(1, 3, 224, 224)
    torch.onnx.export(model, dummy_input, "model.onnx", input_names=["input"], output_names=["output"])
    ```
2.  **Convert ONNX sang TensorFlow Lite:**
    Sử dụng thư viện Python `onnx-tensorflow` hoặc công cụ chuyển đổi trực tuyến để xuất ra file `model.tflite`.

### Bước 2: Eject dự án Expo sang dạng Native (Dev Client)
Các thư viện chạy mô hình AI cục bộ yêu cầu can thiệp sâu vào Native C++ SDK của Android/iOS, do đó bạn không thể chạy trên Expo Go nữa:
```bash
npx expo prebuild
```
*(Lệnh này sẽ sinh ra thư mục `/android` và `/ios` thực tế trong dự án của bạn).*

### Bước 3: Tích hợp thư viện TFLite & Camera Frame Processor
1.  **Cài đặt thư viện:**
    ```bash
    npm install react-native-vision-camera react-native-fast-tflite
    ```
2.  **Cấu hình nhúng file mô hình `model.tflite`:**
    Đặt file `model.tflite` vào thư mục `android/app/src/main/assets/` để ứng dụng di động có thể đọc file cục bộ.
3.  **Viết mã xử lý khung hình thời gian thực (Real-time Frame Processing):**
    Sử dụng Vision Camera để lấy luồng khung hình liên tục (30 khung hình/giây) và đưa trực tiếp vào mô hình AI thông qua GPU:
    ```typescript
    import { Camera, useFrameProcessor } from 'react-native-vision-camera';
    import { loadTensorflowModel } from 'react-native-fast-tflite';
    import { useEffect, useState } from 'react';

    export function PracticeScreen() {
      const [model, setModel] = useState<any>(null);

      useEffect(() => {
        // Tải mô hình từ thư mục assets của điện thoại
        loadTensorflowModel(require('../../assets/model.tflite'))
          .then(loaded => setModel(loaded));
      }, []);

      const frameProcessor = useFrameProcessor((frame) => {
        'worklet'
        if (model == null) return;
        
        // 1. Chuyển đổi định dạng pixel ảnh frame về mảng số Float
        const outputs = model.run([frame.toArrayBuffer()]);
        
        // 2. Lấy nhãn có xác suất cao nhất
        const predictedIndex = outputs[0].indexOf(Math.max(...outputs[0]));
        console.log("Predicted index:", predictedIndex);
      }, [model]);

      return (
        <Camera
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={true}
          frameProcessor={frameProcessor}
        />
      );
    }
    ```

---

## ⚖️ SO SÁNH & ĐÁNH GIÁ (LỰA CHỌN PHƯƠNG ÁN BÁO CÁO)

| Tiêu chí | Phương án 1 (Server Python Backend) | Phương án 2 (Local On-Device TFLite) |
| :--- | :--- | :--- |
| **Độ khó triển khai** | **Dễ (Khuyên dùng)**. Chỉ viết thêm code Python và gọi HTTP Request bình thường. | **Khó**. Yêu cầu chuyển đổi mô hình chéo định dạng và cấu hình thư viện Native Gradle/C++ phức tạp. |
| **Tốc độ phản hồi** | Phụ thuộc vào tốc độ mạng (Khoảng 200ms - 500ms). | **Cực nhanh (Thời gian thực)** nếu thiết bị hỗ trợ GPU/NPU mạnh. |
| **Hỗ trợ offline** | Không. Yêu cầu thiết bị di động phải kết nối Internet. | **Có**. Hoạt động ngoại tuyến 100% không tốn băng thông. |
| **Dung lượng App** | Gọn nhẹ (App chỉ khoảng 20MB - 30MB). | Nặng (Thêm SDK TFLite và nhúng file model khiến app lên tới 100MB+). |
| **Tính khả thi Đồ án** | **Cực cao**. Phù hợp với thời gian thực hiện đồ án ngắn hạn, dễ demo khi báo cáo trước hội đồng. | Phù hợp với các đề tài tập trung sâu vào tối ưu hóa điện toán biên (Edge Computing). |
