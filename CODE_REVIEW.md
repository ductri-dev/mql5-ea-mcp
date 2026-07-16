# Ghi chú review code

Phạm vi review ban đầu: `src/index.ts`, `src/smart-query.ts`, `src/error-db.ts`.

## Điểm mạnh

- Tách trách nhiệm tương đối rõ giữa MCP server, smart query engine và error DB.
- Cách lưu docs index và error DB theo hướng local-first, không phụ thuộc dịch vụ bên ngoài.
- Server có log vận hành cơ bản giúp biết trạng thái index và database.
- Các tool chính đã có test tự động sau khi refactor.

## Phát hiện và trạng thái xử lý

1. `related_docs` có thể lỗi nếu dữ liệu không phải JSON hợp lệ.
   - Trạng thái: đã xử lý bằng logic đọc an toàn, chấp nhận cả JSON array và chuỗi đơn.

2. Index tài liệu có thể trùng khi nhiều nguồn có file cùng tên.
   - Trạng thái: đã cải thiện bằng `docId` gồm `source` và `relPath`.

3. Search lỗi bằng `LIKE` có thể quá chặt với query nhiều từ.
   - Trạng thái: đã xử lý bằng SQLite FTS5 cho error DB, có trigger đồng bộ khi thêm/cập nhật/xóa record.

4. Ngưỡng truncate đang cố định.
   - Trạng thái: vẫn cố định nhưng đã tách formatter `quick` và `detailed` để kiểm soát output tốt hơn.

5. Search docs ban đầu chưa đủ mạnh cho query khái niệm.
   - Trạng thái: đã xử lý bằng `DocsDatabase` + `SearchEngine`, dùng FTS5, alias expansion, boost theo title/category/relPath/summary và kiểm thử ranking trên trang thật.

6. Extract HTML bằng regex dễ bỏ sót HelpMan HTML.
   - Trạng thái: đã xử lý bằng Cheerio extractor, hỗ trợ các class như `p_H1`, `p_H3`, `p_BoldTitles`, `p_CodeExample`, `p_FunctionParameter`.

7. README từng nhắc `diagnose_error` khi tool chưa có handler.
   - Trạng thái: đã xử lý. `diagnose_error` đã có parser, migration hints, handler và test.

8. `browse` từng dùng danh mục hard-code.
   - Trạng thái: đã xử lý. `browse` dùng `listCategories()` và `listByCategory()` từ docs index.

9. `get` từng truy cập private SQLite handle từ `mcp-tools.ts`.
   - Trạng thái: đã xử lý bằng `DocsDatabase.findByReference()`.

10. `smart_query` detailed mode từng dùng lại quick formatter.
    - Trạng thái: đã xử lý bằng `formatDocDetailed()`.

## Kiểm thử liên quan

- `tests/html-extractor.test.ts`
- `tests/docs-db.test.ts`
- `tests/search-engine.test.ts`
- `tests/smart-query.test.ts`
- `tests/error-diagnosis.test.ts`
- `tests/error-db.test.ts`

## Kết luận

Kiến trúc hiện tại đã phù hợp hơn với mục tiêu MCP server độc lập: docs extraction, docs index, search ranking, smart query, error diagnosis và tool handlers được tách thành các module riêng. Các hướng cải tiến còn lại nên tập trung vào chất lượng dữ liệu error DB, thêm fixture cho các trang HelpMan đặc biệt và mở rộng migration hints theo lỗi thực tế.
