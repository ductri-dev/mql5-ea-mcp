# Dùng Smart Query với trợ lý lập trình

Tài liệu này mô tả cách dùng MCP server khi nhờ trợ lý lập trình sửa lỗi MQL5. Mục tiêu là đưa đúng ngữ cảnh cho tool, nhận câu trả lời ngắn, rồi lưu lại cách sửa nếu lỗi có thể gặp lại.

## Trường hợp thường gặp

Ví dụ log compile:

```text
pinbar.mq5(33,14) : error 256: undeclared identifier
pinbar.mq5(33,29) : error 152: 'MagicNumber' - some operator expected
Result: 2 errors, 0 warnings
```

Ví dụ code gây lỗi:

```cpp
if(!trade.SetExpertMagic(MagicNumber))
```

Với lỗi kiểu này, trợ lý nên tra cứu `CTrade` và kiểm tra tên method đúng trong MQL5.

## Cách hỏi khuyến nghị

Nếu có log ngắn:

```text
Code MQL5 của tôi báo lỗi:
pinbar.mq5(33,14) : error 256: undeclared identifier
Dòng code là:
if(!trade.SetExpertMagic(MagicNumber))

Hãy dùng mql5-ea để tra cứu cách sửa đúng.
```

Nếu có log đầy đủ:

```text
Hãy dùng diagnose_error cho log compile sau:
ma_cross_ea.mq5(155,39) : error 256: undeclared identifier 'ResultCode'
ma_cross_ea.mq5(201,12) : error 4756: trade request sending failed
```

Nếu muốn học API trước khi sửa:

```text
Hãy dùng smart_query để giải thích CTrade ResultRetcode và ví dụ kiểm tra retcode sau khi gửi lệnh.
```

## Tool nên dùng

- `diagnose_error`: dùng khi có log compile đầy đủ.
- `smart_query`: dùng khi chỉ có một lỗi ngắn hoặc một API cần tra cứu.
- `search`: dùng khi cần nhiều tài liệu liên quan.
- `get`: dùng khi đã biết chính xác tài liệu cần đọc.
- `log_error`: dùng sau khi đã tìm được cách sửa, để lưu vào error DB.

## Workflow sửa lỗi

1. Copy log compile và đoạn code liên quan.
2. Yêu cầu trợ lý dùng `diagnose_error` hoặc `smart_query`.
3. Đối chiếu kết quả với code MQL5 hiện tại.
4. Sửa code.
5. Build lại trong MetaEditor.
6. Nếu lỗi đã sửa xong và có giá trị dùng lại, ghi vào error DB bằng `log_error`.

## Ví dụ với `ResultCode`

Lỗi:

```text
ma_cross_ea.mq5(155,39) : error 256: undeclared identifier 'ResultCode'
```

Query:

```text
diagnose_error(log="ma_cross_ea.mq5(155,39) : error 256: undeclared identifier 'ResultCode'")
```

Kỳ vọng:

- Parse được file, dòng, cột và mã lỗi.
- Gợi ý dùng `ResultRetcode()` thay cho `ResultCode`.
- Trả tài liệu liên quan đến `CTrade` hoặc trade result.

## Ví dụ với `CopyBuffer`

Query:

```text
smart_query(query="CopyBuffer indicator_handle", mode="quick")
```

Kỳ vọng:

- Trả cú pháp `CopyBuffer`.
- Nhắc `indicator_handle` là handle từ indicator function.
- Nhắc dữ liệu indicator/timeseries có thể chưa sẵn sàng.

## Cách lưu lỗi đã sửa

Sau khi sửa thành công:

```text
log_error(
  error_code="256",
  error_message="undeclared identifier 'ResultCode'",
  solution="Trong CTrade MQL5 dùng ResultRetcode() thay cho ResultCode().",
  related_docs="CTrade ResultRetcode"
)
```

Lần sau, `smart_query` có thể tìm lại lỗi trong error DB trước khi tra docs.

## Lưu ý khi nhờ trợ lý sửa code

- Luôn đưa log compile nguyên văn nếu có.
- Đưa đoạn code quanh dòng lỗi, không chỉ đưa một dòng đơn lẻ.
- Nói rõ đang dùng MQL5, không phải MQL4.
- Với trade API, yêu cầu kiểm tra `CTrade`, `MqlTradeRequest`, `MqlTradeResult` và `retcode`.
- Với indicator, yêu cầu kiểm tra handle, `CopyBuffer`, `ArraySetAsSeries` và indexing `[1]`, `[2]`.

## Prompt mẫu

```text
Hãy sửa lỗi compile MQL5 này.
Trước tiên dùng diagnose_error hoặc smart_query của mql5-ea để tra tài liệu.
Sau đó giải thích nguyên nhân ngắn gọn và đề xuất patch.

Log:
<dán log compile ở đây>

Code liên quan:
<dán đoạn code ở đây>
```
