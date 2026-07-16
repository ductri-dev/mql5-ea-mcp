# Bắt đầu nhanh với Smart Query

Tài liệu này giúp kiểm tra nhanh tool `smart_query` sau khi cài MCP server.

## Bước 1: Kiểm tra cấu hình MCP

Hãy cài bằng npm package có pin phiên bản để dùng đúng bản đã kiểm thử. Tool sẽ xuất hiện sau khi MCP client khởi động lại.

Ví dụ cấu hình:

```json
{
  "mcpServers": {
    "mql5-ea": {
      "command": "npx",
      "args": ["-y", "mql5-ea-mcp@1.4.1"]
    }
  }
}
```

Package phát hành đã có sẵn SQLite index. Lần chạy đầu chỉ tạo cache cục bộ, không phải index toàn bộ tài liệu trên máy của bạn.

## Bước 2: Khởi động lại MCP client

Đóng và mở lại Claude Desktop, Cursor, Codex hoặc MCP client bạn đang dùng.

Sau khi server sẵn sàng, danh sách tool nên có:

- `smart_query`
- `search`
- `get`
- `browse`
- `diagnose_error`
- `log_error`
- `list_common_errors`
- `manage_error_db`

## Bước 3: Thử các query cơ bản

Tra cứu lỗi:

```text
User: Code của tôi báo lỗi: error 256: undeclared identifier 'ResultCode'
```

Kỳ vọng: trợ lý dùng `smart_query` hoặc `diagnose_error` và gợi ý `ResultRetcode()`.

Tra cứu API:

```text
User: OrderSend dùng như thế nào?
```

Kỳ vọng: trợ lý trả chữ ký hàm, tham số chính, ví dụ ngắn và nguồn tài liệu.

Tra cứu chi tiết:

```text
User: Giải thích chi tiết CopyBuffer và indicator_handle
```

Kỳ vọng: trợ lý dùng `smart_query(..., mode="detailed")` khi cần nội dung đầy đủ hơn.

## Cách dùng khuyến nghị

Cho công việc hằng ngày:

```text
smart_query(query="OrderSend MqlTradeRequest", mode="quick")
smart_query(query="CopyBuffer indicator_handle", mode="quick")
smart_query(query="error 256 undeclared identifier ResultCode", mode="quick")
```

Khi cần học sâu:

```text
smart_query(query="CTrade ResultRetcode", mode="detailed")
smart_query(query="ONNX model inference", mode="detailed")
```

Khi cần xem nhiều kết quả:

```text
search(query="datetime session filters", limit=5)
search(query="GPT transformer self attention", limit=5)
```

Khi có log compile đầy đủ:

```text
diagnose_error(
  log="ma_cross_ea.mq5(155,39) : error 256: undeclared identifier 'ResultCode'",
  limit=5
)
```

## Khi nào không nên dùng Smart Query

Không nên hỏi quá rộng như:

```text
MQL5 trading
tất cả hàm giao dịch
toàn bộ ONNX
```

Hãy thu hẹp query:

```text
OrderSend MqlTradeRequest retcode
CTrade PositionClose
ONNX OnnxRun input shape
```

## Tài liệu liên quan

- `SMART_QUERY_GUIDE.md`: hướng dẫn chi tiết.
- `ERROR_COLLECTION_GUIDE.md`: cách lưu và chia sẻ lỗi compile.
- `AI_USAGE_GUIDE.md`: ví dụ workflow với trợ lý lập trình.
