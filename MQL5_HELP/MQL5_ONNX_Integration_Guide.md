# Quy chuẩn tích hợp MQL5 và ONNX

Tài liệu này mô tả quy trình chuẩn để dùng mô hình ONNX trong Expert Advisor hoặc script MQL5.

## Mục tiêu

- Huấn luyện hoặc chuẩn bị mô hình bên ngoài MetaTrader.
- Export mô hình sang định dạng ONNX.
- Nạp mô hình trong MQL5 bằng `OnnxCreate` hoặc `OnnxCreateFromBuffer`.
- Thiết lập input/output shape.
- Chạy suy luận bằng `OnnxRun`.
- Giải phóng handle bằng `OnnxRelease`.

## API MQL5 quan trọng

- `OnnxCreate`
- `OnnxCreateFromBuffer`
- `OnnxRun`
- `OnnxRelease`
- `OnnxSetInputShape`
- `OnnxSetOutputShape`
- `OnnxGetInputCount`
- `OnnxGetOutputCount`
- `OnnxGetInputName`
- `OnnxGetOutputName`
- `OnnxGetInputTypeInfo`
- `OnnxGetOutputTypeInfo`

## Luồng tích hợp tổng quát

1. Chuẩn hoá dữ liệu đầu vào.
2. Huấn luyện mô hình bằng Python hoặc framework phù hợp.
3. Export mô hình sang `.onnx`.
4. Kiểm tra input/output shape bằng Netron hoặc script Python.
5. Đưa file `.onnx` vào thư mục `Files` hoặc nhúng dạng tài nguyên.
6. Trong MQL5, tạo ONNX handle.
7. Thiết lập shape nếu model yêu cầu.
8. Chuẩn bị input array đúng kiểu dữ liệu.
9. Gọi `OnnxRun`.
10. Đọc output và chuyển thành tín hiệu giao dịch.
11. Gọi `OnnxRelease` trong `OnDeinit`.

## Quy tắc dữ liệu đầu vào

Luôn cố định schema feature giữa training và runtime. Nếu training dùng thứ tự feature như sau:

```text
open, high, low, close, volume, rsi, atr
```

Runtime MQL5 cũng phải tạo input theo đúng thứ tự đó. Sai thứ tự feature là một trong những nguyên nhân phổ biến khiến mô hình chạy được nhưng tín hiệu sai.

Nên lưu metadata đi kèm model:

```json
{
  "features": ["open", "high", "low", "close", "volume", "rsi", "atr"],
  "lookback": 64,
  "normalization": "zscore",
  "input_shape": [1, 64, 7],
  "output_shape": [1, 3]
}
```

## Chuẩn hoá dữ liệu

Nếu model được train với dữ liệu đã chuẩn hoá, MQL5 runtime cũng phải dùng cùng phương pháp.

Ví dụ z-score:

```text
normalized = (value - mean) / std
```

Ví dụ min-max:

```text
normalized = (value - min) / (max - min)
```

Không nên train bằng dữ liệu chuẩn hoá rồi chạy realtime bằng dữ liệu thô.

## Export ONNX từ Python

Ví dụ với PyTorch:

```python
import torch

model.eval()
dummy_input = torch.randn(1, 64, 7)

torch.onnx.export(
    model,
    dummy_input,
    "model.onnx",
    input_names=["input"],
    output_names=["output"],
    opset_version=17,
    dynamic_axes=None
)
```

Sau khi export, nên kiểm tra nhanh:

```python
import onnx

model = onnx.load("model.onnx")
onnx.checker.check_model(model)
print("ONNX model is valid")
```

## Nạp model từ file

Ví dụ MQL5:

```cpp
long onnx_handle = INVALID_HANDLE;

int OnInit()
{
   onnx_handle = OnnxCreate("model.onnx", ONNX_DEFAULT);
   if(onnx_handle == INVALID_HANDLE)
   {
      Print("Không tạo được ONNX handle. Lỗi: ", GetLastError());
      return INIT_FAILED;
   }

   return INIT_SUCCEEDED;
}

void OnDeinit(const int reason)
{
   if(onnx_handle != INVALID_HANDLE)
      OnnxRelease(onnx_handle);
}
```

## Nạp model từ resource

Khai báo resource:

```cpp
#resource "\\Files\\model.onnx" as uchar ModelData[]
```

Tạo handle:

```cpp
onnx_handle = OnnxCreateFromBuffer(ModelData, ONNX_DEFAULT);
if(onnx_handle == INVALID_HANDLE)
{
   Print("Không tạo được ONNX handle từ buffer. Lỗi: ", GetLastError());
   return INIT_FAILED;
}
```

## Thiết lập input/output shape

Nếu model yêu cầu shape tường minh, gọi:

```cpp
long input_shape[] = {1, 64, 7};
long output_shape[] = {1, 3};

if(!OnnxSetInputShape(onnx_handle, 0, input_shape))
{
   Print("Không set được input shape. Lỗi: ", GetLastError());
   return INIT_FAILED;
}

if(!OnnxSetOutputShape(onnx_handle, 0, output_shape))
{
   Print("Không set được output shape. Lỗi: ", GetLastError());
   return INIT_FAILED;
}
```

## Chạy suy luận

Ví dụ:

```cpp
float input[];
float output[];

ArrayResize(input, 1 * 64 * 7);
ArrayResize(output, 3);

// Điền input theo đúng thứ tự feature đã dùng khi train.

if(!OnnxRun(onnx_handle, ONNX_DEFAULT, input, output))
{
   Print("OnnxRun thất bại. Lỗi: ", GetLastError());
   return;
}

int signal = ArrayMaximum(output);
```

## Mapping output sang tín hiệu

Ví dụ output có 3 class:

```text
0 = sell
1 = hold
2 = buy
```

Trong EA:

```cpp
int cls = ArrayMaximum(output);

if(cls == 2)
{
   // Tín hiệu buy
}
else if(cls == 0)
{
   // Tín hiệu sell
}
else
{
   // Không vào lệnh
}
```

## Checklist trước khi chạy EA

- Model ONNX đã được kiểm tra hợp lệ.
- Input shape trong MQL5 khớp với model.
- Output shape trong MQL5 khớp với model.
- Kiểu dữ liệu input/output đúng với model.
- Thứ tự feature runtime giống training.
- Công thức chuẩn hoá runtime giống training.
- Không dùng dữ liệu bar hiện tại nếu chiến lược yêu cầu nến đóng.
- ONNX handle được release trong `OnDeinit`.
- Có log lỗi `GetLastError()` khi `OnnxCreate`, `OnnxSetInputShape`, `OnnxRun` thất bại.

## Lỗi thường gặp

### Sai shape

Dấu hiệu:

```text
OnnxRun thất bại
```

Cách xử lý:

- Kiểm tra input/output shape bằng Netron.
- Gọi `OnnxSetInputShape` và `OnnxSetOutputShape`.
- Đảm bảo số phần tử trong array khớp shape.

### Sai kiểu dữ liệu

Dấu hiệu:

```text
Model chạy lỗi hoặc output không hợp lý
```

Cách xử lý:

- Kiểm tra model dùng `float`, `double`, `int64` hay kiểu khác.
- Ưu tiên export model với input/output `float32`.
- Trong MQL5, dùng `float[]` khi model yêu cầu `float32`.

### Sai chuẩn hoá

Dấu hiệu:

```text
Backtest khác xa kết quả Python
```

Cách xử lý:

- Lưu `mean`, `std`, `min`, `max` từ training.
- Dùng cùng công thức trong MQL5.
- Kiểm tra vài sample bằng cả Python và MQL5.

### Sai thứ tự feature

Dấu hiệu:

```text
Model chạy được nhưng tín hiệu rất nhiễu
```

Cách xử lý:

- Lưu danh sách feature vào metadata.
- Viết hàm build input duy nhất trong EA.
- Kiểm thử một mẫu cố định để so output với Python.

## Gợi ý query với MCP

```text
smart_query(query="ONNX OnnxRun input shape", mode="quick")
smart_query(query="OnnxCreateFromBuffer resource", mode="quick")
search(query="ONNX model inference", limit=5)
get(filename="onnxrun")
```

## Quy tắc an toàn khi dùng trong trading

- Không để model tự quyết định lot size nếu chưa có risk layer riêng.
- Luôn có stop loss hoặc rule thoát lệnh rõ ràng.
- Không dùng output model trực tiếp làm lệnh nếu chưa lọc spread, session và trạng thái thị trường.
- Backtest và forward test đủ lâu trước khi chạy live.
- Ghi log input/output khi debug, nhưng tránh ghi dữ liệu quá lớn trên mỗi tick.

## Kết luận

Tích hợp ONNX trong MQL5 không chỉ là gọi `OnnxRun`. Phần quan trọng nhất là giữ nhất quán giữa training và runtime: feature, thứ tự, shape, kiểu dữ liệu và chuẩn hoá. Khi các phần này khớp nhau, ONNX có thể trở thành một lớp tín hiệu hữu ích trong EA.
