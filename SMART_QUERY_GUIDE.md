# Hướng dẫn Smart Query

`smart_query` là tool tra cứu nhanh dành cho MQL5. Tool nhận một câu hỏi ngắn, tự tìm trong docs index và trả về phần quan trọng nhất thay vì dump toàn bộ HTML.

## Khi nào dùng `smart_query`

Dùng `smart_query` khi bạn cần:

- Cú pháp hàm như `OrderSend`, `CopyBuffer`, `OnnxRun`.
- Cách dùng class như `CTrade`.
- Gợi ý sửa lỗi compile quen thuộc.
- Tóm tắt nhanh một khái niệm MQL5.
- Câu trả lời gọn để tiết kiệm token.

Nếu bạn có cả log compile đầy đủ, ưu tiên `diagnose_error` vì tool đó parse được file, dòng, cột và mã lỗi.

## Input

```json
{
  "query": "nội dung cần hỏi",
  "mode": "quick"
}
```

`mode` có hai giá trị:

- `quick`: trả lời ngắn, phù hợp cho tra cứu hằng ngày.
- `detailed`: trả lời dài hơn, có headings và phần nội dung chi tiết.

## Ví dụ cơ bản

Tra cứu hàm:

```json
{
  "query": "OrderSend MqlTradeRequest",
  "mode": "quick"
}
```

Tra cứu indicator buffer:

```json
{
  "query": "CopyBuffer indicator_handle",
  "mode": "quick"
}
```

Tra cứu ONNX:

```json
{
  "query": "ONNX model inference",
  "mode": "detailed"
}
```

Tra cứu sách Neural Networks:

```json
{
  "query": "GPT transformer self attention",
  "mode": "quick"
}
```

## Gợi ý viết query

Nên dùng query có 2 đến 5 từ khóa chính:

```text
OrderSend retcode
CopyBuffer indicator handle
CTrade ResultRetcode
datetime session filters
ONNX OnnxRun input shape
GPT transformer self attention
```

Tránh query quá rộng:

```text
MQL5
trading
neural network
tất cả lỗi
```

## Luồng xử lý gợi ý

Khi cần sửa lỗi compile:

1. Nếu có log đầy đủ, dùng `diagnose_error`.
2. Nếu chỉ có một thông báo lỗi ngắn, dùng `smart_query`.
3. Nếu đã sửa được, dùng `log_error` để lưu lại cách xử lý.

Khi cần đọc tài liệu:

1. Bắt đầu bằng `smart_query`.
2. Nếu muốn so sánh nhiều kết quả, dùng `search`.
3. Nếu đã biết chính xác file hoặc `docId`, dùng `get`.

## Kết quả trả về

Kết quả thường gồm:

- Câu trả lời chính.
- Cú pháp nếu docs có thể trích xuất.
- Tham số.
- Giá trị trả về.
- Ví dụ MQL5.
- Lưu ý.
- Nguồn tài liệu.
- Tài liệu liên quan.

## Khác biệt giữa `quick` và `detailed`

`quick` ưu tiên câu trả lời ngắn:

```text
smart_query(query="CopyBuffer", mode="quick")
```

`detailed` thêm headings và nội dung chi tiết:

```text
smart_query(query="OrderSend", mode="detailed")
```

`detailed` phù hợp khi bạn đang học một API mới hoặc cần thêm bối cảnh trước khi viết code.

## Lưu ý theo nguồn tài liệu

- ONNX nằm trong `MQL5_HELP`, category `onnx-models`.
- `MQL5_Algo_Book` phù hợp cho query khái niệm như `datetime session filters`.
- `Neural_Networks_Book` phù hợp cho query như `GPT transformer self attention`.

## Khi không tìm thấy kết quả tốt

Hãy thử:

- Thêm tên hàm/class cụ thể.
- Dùng từ khóa tiếng Anh đúng theo docs MQL5.
- Dùng `search` với `limit=10` để xem nhiều ứng viên hơn.
- Dùng `browse` để xem category hiện có.

Ví dụ:

```text
search(query="CTrade ResultRetcode", limit=10)
browse(category="onnx-models", limit=20)
```
