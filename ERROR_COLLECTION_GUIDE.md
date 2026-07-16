# Hướng dẫn hệ thống thu thập lỗi MQL5

MCP server có error DB cục bộ để lưu lỗi compile MQL5 và cách sửa. Dữ liệu được lưu trong máy của bạn, không gửi lên server bên ngoài.

## Vị trí dữ liệu

```text
~/.mql5-ea-mcp/mql5_errors.db
```

Error DB tách riêng với docs index:

```text
~/.mql5-ea-mcp/docs_index.db
```

## Tool liên quan

- `smart_query`: tra lỗi ngắn hoặc query API.
- `diagnose_error`: phân tích log compile đầy đủ.
- `log_error`: lưu lỗi và cách sửa.
- `list_common_errors`: xem lỗi thường gặp.
- `manage_error_db`: export, import hoặc xem thống kê.

## Workflow khuyến nghị

1. Khi gặp lỗi, dùng `diagnose_error` nếu có log đầy đủ.
2. Nếu chỉ có một thông báo lỗi ngắn, dùng `smart_query`.
3. Sửa code và build lại.
4. Khi đã xác nhận cách sửa đúng, dùng `log_error`.
5. Định kỳ dùng `list_common_errors` để xem lỗi hay gặp.
6. Nếu làm theo nhóm, dùng `manage_error_db` để export/import JSON.

## Chẩn đoán lỗi từ log

Ví dụ:

```text
diagnose_error(
  log="ma_cross_ea.mq5(155,39) : error 256: undeclared identifier 'ResultCode'",
  limit=5
)
```

Tool sẽ:

- Tách file, dòng, cột, mã lỗi và thông báo.
- Gợi ý migration hint nếu lỗi quen thuộc.
- Tìm tài liệu liên quan trong docs index.

## Lưu lỗi sau khi sửa

Ví dụ:

```text
log_error(
  error_code="256",
  error_message="undeclared identifier 'ResultCode'",
  solution="Trong CTrade MQL5 dùng ResultRetcode() thay cho ResultCode().",
  related_docs="CTrade ResultRetcode"
)
```

Nên ghi:

- Mã lỗi.
- Thông báo lỗi nguyên văn.
- Cách sửa đã xác nhận bằng build/test.
- Tài liệu hoặc API liên quan.

Không nên ghi:

- Đường dẫn dự án nhạy cảm nếu không cần.
- Tài khoản, broker, token, key hoặc dữ liệu riêng tư.
- Cách sửa chưa được xác nhận.

## Xem lỗi thường gặp

```text
list_common_errors(limit=10)
```

Kết quả cho biết:

- Lỗi nào xuất hiện nhiều nhất.
- Số lần gặp.
- Lần gặp gần nhất.
- Cách sửa đã lưu nếu có.

## Quản lý error DB

Xem thống kê:

```text
manage_error_db(action="stats")
```

Export:

```text
manage_error_db(action="export", anonymize=true)
```

Import:

```text
manage_error_db(action="import", data="<json export>")
```

Khi chia sẻ trong nhóm, nên dùng `anonymize=true` để bỏ đường dẫn file.

## Gợi ý tổ chức trong nhóm

Một workflow đơn giản:

1. Người có kinh nghiệm sửa lỗi và ghi bằng `log_error`.
2. Cuối tuần export error DB dạng JSON.
3. Người mới import JSON vào máy của họ.
4. Khi gặp lỗi tương tự, `smart_query` có thể trả lời từ error DB trước.

## Ví dụ lỗi MQL4 sang MQL5

Lỗi:

```text
error 256: undeclared identifier 'MarketInfo'
```

Cách ghi:

```text
log_error(
  error_code="256",
  error_message="undeclared identifier 'MarketInfo'",
  solution="MarketInfo là API kiểu MQL4. Trong MQL5 dùng SymbolInfoInteger hoặc SymbolInfoDouble, ví dụ SYMBOL_SPREAD.",
  related_docs="SymbolInfoInteger SYMBOL_SPREAD"
)
```

Lỗi:

```text
error 256: undeclared identifier 'ResultCode'
```

Cách ghi:

```text
log_error(
  error_code="256",
  error_message="undeclared identifier 'ResultCode'",
  solution="Trong CTrade dùng ResultRetcode() để đọc trade server return code.",
  related_docs="CTrade ResultRetcode"
)
```

## Kiểm tra nhanh

Sau khi ghi một lỗi:

```text
list_common_errors(limit=5)
```

Sau khi export/import:

```text
manage_error_db(action="stats")
```

Nếu `smart_query` không tìm thấy lỗi đã ghi, hãy kiểm tra mã lỗi và thông báo lỗi có giống bản đã lưu hay không.

## Nguyên tắc chất lượng dữ liệu

- Mỗi record nên mô tả một lỗi cụ thể.
- `solution` nên ngắn, rõ, có API thay thế nếu có.
- `related_docs` nên chứa tên hàm/class hoặc query docs có ích.
- Chỉ lưu lỗi đã được xác nhận bằng build/test.
- Nếu một cách sửa cũ không còn đúng, import bản mới hoặc log lại với solution cập nhật.
