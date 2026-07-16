# Hướng dẫn public `mql5-ea-mcp`

Tài liệu này hướng dẫn cách kiểm tra tên public `mql5-ea-mcp`, public lên GitHub hoặc npm, và gửi cho học viên để họ cài vào MCP client như Cursor, Claude Desktop, Codex hoặc các client tương thích MCP.

## Mục tiêu

- Tên public mới: `mql5-ea-mcp`.
- MCP chạy cục bộ trên máy học viên, không gửi tài liệu hoặc lỗi compile ra server ngoài.
- Học viên chỉ cần Node.js và cấu hình MCP client.
- Kênh phát hành khuyến nghị cho lớp học: GitHub public repo.

## Tổng quan cách phân phối

Có 2 cách chính:

1. **GitHub public repo + `npx github:<owner>/mql5-ea-mcp`**
   - Dễ dùng cho lớp học.
   - Không cần đăng ký npm package.
   - Phù hợp khi bạn muốn cập nhật nhanh theo repo.
   - Cần repo public để học viên không phải cấu hình GitHub auth.

2. **npm package + `npx mql5-ea-mcp`**
   - Chuyên nghiệp hơn nếu dùng lâu dài.
   - Học viên cài nhanh và ổn định hơn.
   - Cần tài khoản npm và quy trình publish version.

Khuyến nghị: bắt đầu bằng GitHub public repo. Khi lớp học dùng ổn định, có thể publish npm sau.

## Bước 1: Kiểm tra tên project trong code

Các file cần đang dùng tên `mql5-ea-mcp`:

```text
package.json
src/index.ts
README.md
docs/*.md
```

Trong `package.json`, kiểm tra:

```json
{
  "name": "mql5-ea-mcp",
  "description": "MQL5 EA Documentation and Error Diagnosis MCP Server",
  "repository": {
    "type": "git",
    "url": "https://github.com/<github-user-or-org>/mql5-ea-mcp.git"
  },
  "bin": {
    "mql5-ea-mcp": "./build/index.js"
  }
}
```

Trong `src/index.ts`, kiểm tra server name:

```ts
const server = new Server(
  {
    name: "mql5-ea-mcp",
    version: "1.3.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);
```

Cũng nên đổi log khởi động:

```ts
console.error("MQL5 EA MCP Server đang khởi động...");
```

## Bước 2: Quyết định thư mục dữ liệu local

Hiện tại MCP lưu dữ liệu tại:

```text
~/.mql5-ea-mcp/docs_index.db
~/.mql5-ea-mcp/mql5_errors.db
```

Nếu muốn đổi branding đầy đủ, đổi trong:

```text
src/mcp-tools.ts
src/error-db.ts
README.md
ERROR_COLLECTION_GUIDE.md
```

Tên mới đề xuất:

```text
~/.mql5-ea-mcp/docs_index.db
~/.mql5-ea-mcp/mql5_errors.db
```

Ghi chú: đổi thư mục local sẽ khiến học viên hoặc máy hiện tại rebuild lại docs index lần đầu. Đây là bình thường.

## Bước 3: Build và test trước khi public

Chạy tại thư mục project:

```powershell
cd Experts\DucTri_dev\Demo\mql5-ea-mcp
npm install
npm run build
npm test
```

Kỳ vọng:

```text
npm run build: exit code 0
npm test: tất cả test pass
```

Repo này dùng `build/` để chạy qua `npx github:...`, nên sau khi sửa TypeScript phải commit cả `build/`.

Kiểm tra nhanh:

```powershell
git status --short
```

Các thay đổi nên gồm source, docs và `build/` nếu đã sửa TypeScript.

## Bước 4: Public bằng GitHub public repo

### 4.1. Tạo repo mới

Tạo repo GitHub mới, ví dụ:

```text
https://github.com/<github-user-or-org>/mql5-ea-mcp
```

Nên để repo public nếu gửi cho học viên.

### 4.2. Cập nhật remote

Nếu đây là repo mới:

```powershell
git remote -v
git remote set-url origin https://github.com/<github-user-or-org>/mql5-ea-mcp.git
```

Nếu muốn giữ repo cũ và thêm remote mới:

```powershell
git remote add public https://github.com/<github-user-or-org>/mql5-ea-mcp.git
```

### 4.3. Commit và push

```powershell
git add .
git commit -m "release: rename and prepare mql5-ea-mcp"
git push origin main
```

Nếu dùng remote tên `public`:

```powershell
git push public main
```

### 4.4. Tạo tag release

```powershell
git tag v1.3.0
git push origin v1.3.0
```

Trên GitHub, tạo Release từ tag `v1.3.0`, ghi chú ngắn:

```text
MQL5 EA MCP v1.3.0

- Search tài liệu MQL5 local.
- Smart query cho hàm/class/khái niệm.
- Chẩn đoán lỗi compile MQL5.
- Error DB cục bộ.
```

## Bước 5: Cấu hình MCP cho học viên qua GitHub

Gửi học viên đoạn cấu hình này, thay `<github-user-or-org>` bằng tài khoản hoặc tổ chức GitHub của bạn:

```json
{
  "mcpServers": {
    "mql5-ea": {
      "command": "npx",
      "args": ["github:<github-user-or-org>/mql5-ea-mcp"]
    }
  }
}
```

Nếu muốn ghim đúng version release:

```json
{
  "mcpServers": {
    "mql5-ea": {
      "command": "npx",
      "args": ["github:<github-user-or-org>/mql5-ea-mcp#v1.3.0"]
    }
  }
}
```

Gợi ý cho lớp học: dùng bản ghim tag để mọi học viên chạy cùng một phiên bản.

## Bước 6: Public bằng npm nếu muốn

Chỉ làm bước này khi bạn muốn phát hành ổn định hơn GitHub.

### 6.1. Chuẩn bị package

Trong `package.json`, kiểm tra:

```json
{
  "name": "mql5-ea-mcp",
  "version": "1.3.0",
  "bin": {
    "mql5-ea-mcp": "./build/index.js"
  },
  "files": [
    "build/",
    "MQL5_HELP/",
    "MQL5_Algo_Book/",
    "Neural_Networks_Book/",
    "README.md",
    "LICENSE"
  ]
}
```

Chạy kiểm tra package sẽ publish những gì:

```powershell
npm pack --dry-run
```

Phải thấy các thư mục quan trọng:

```text
build/
MQL5_HELP/
MQL5_Algo_Book/
Neural_Networks_Book/
README.md
LICENSE
```

### 6.2. Đăng nhập npm

```powershell
npm login
```

### 6.3. Publish

```powershell
npm publish --access public
```

Nếu tên package đã bị người khác giữ, dùng scoped package:

```json
{
  "name": "@<npm-scope>/mql5-ea-mcp"
}
```

Publish scoped package:

```powershell
npm publish --access public
```

### 6.4. Cấu hình MCP khi dùng npm

Nếu package không scoped:

```json
{
  "mcpServers": {
    "mql5-ea": {
      "command": "npx",
      "args": ["mql5-ea-mcp"]
    }
  }
}
```

Nếu package scoped:

```json
{
  "mcpServers": {
    "mql5-ea": {
      "command": "npx",
      "args": ["@<npm-scope>/mql5-ea-mcp"]
    }
  }
}
```

## Bước 7: Hướng dẫn gửi cho học viên

Bạn có thể gửi học viên nội dung ngắn sau:

```text
Yêu cầu:
- Cài Node.js 18 trở lên.
- Dùng Cursor, Claude Desktop, Codex hoặc MCP client tương thích.

Cấu hình MCP:

{
  "mcpServers": {
    "mql5-ea": {
      "command": "npx",
      "args": ["github:<github-user-or-org>/mql5-ea-mcp#v1.3.0"]
    }
  }
}

Sau khi thêm cấu hình, khởi động lại MCP client.

Test nhanh:
- Hỏi: smart_query(query="OrderSend MqlTradeRequest")
- Hỏi: smart_query(query="CopyBuffer indicator handle")
- Hỏi: diagnose_error(log="ma_cross_ea.mq5(155,39) : error 256: undeclared identifier 'ResultCode'")

Lần đầu chạy có thể mất thêm thời gian vì MCP tạo index tài liệu local.
```

## Checklist trước khi gửi cho học viên

- [ ] Đã đổi tên `package.json -> name` thành `mql5-ea-mcp`.
- [ ] Đã đổi `bin` thành `mql5-ea-mcp`.
- [ ] Đã đổi `src/index.ts -> server name`.
- [ ] Đã đổi README và ví dụ cấu hình MCP.
- [ ] Đã quyết định giữ hoặc đổi thư mục local `~/.mql5-ea-mcp`.
- [ ] Đã chạy `npm run build`.
- [ ] Đã chạy `npm test`.
- [ ] Đã commit `build/` sau khi sửa TypeScript.
- [ ] Đã push repo public.
- [ ] Đã tạo tag release.
- [ ] Đã test cấu hình `npx github:<owner>/mql5-ea-mcp#v1.3.0` trên một máy sạch hoặc profile mới.

## Troubleshooting cho học viên

### `npx` không chạy

Kiểm tra Node.js:

```powershell
node -v
npx -v
```

Nếu chưa có Node.js, cài Node.js 18 trở lên.

### Lần đầu gọi tool rất lâu

MCP cần tạo SQLite index từ tài liệu local. Đây là bình thường. Các lần sau sẽ nhanh hơn nếu docs không đổi.

### MCP client không thấy tool

Kiểm tra:

- JSON config đúng dấu phẩy và dấu ngoặc.
- Đã restart MCP client.
- Repo GitHub public.
- Command `npx github:<owner>/mql5-ea-mcp#v1.3.0` chạy được trong terminal.

Test thủ công:

```powershell
npx github:<github-user-or-org>/mql5-ea-mcp#v1.3.0
```

Nếu server khởi động và chờ stdio, nghĩa là package chạy được.

### Lỗi native dependency `better-sqlite3`

Thường gặp khi môi trường Node.js hoặc npm bị lỗi. Cách xử lý nhanh:

```powershell
npm cache clean --force
npx --yes github:<github-user-or-org>/mql5-ea-mcp#v1.3.0
```

Nếu vẫn lỗi, thử nâng Node.js lên bản LTS mới hơn.

### Học viên dùng repo private

Không khuyến nghị cho lớp học đại trà. Nếu repo private, học viên phải có quyền truy cập GitHub và máy phải cấu hình Git authentication. Dễ phát sinh lỗi hơn public repo.

## Gợi ý quản lý version cho lớp học

- Mỗi khóa học dùng một tag ổn định, ví dụ `v1.3.0`.
- Khi cập nhật tài liệu hoặc logic search, tạo tag mới `v1.3.1`.
- Không yêu cầu học viên dùng branch `main` nếu đang trong buổi học, vì kết quả có thể khác nhau giữa các máy.
- Nếu cần sửa nóng, tạo release mới rồi gửi lại cấu hình tag mới.

## Mẫu cấu hình cuối cùng nên gửi

```json
{
  "mcpServers": {
    "mql5-ea": {
      "command": "npx",
      "args": ["github:<github-user-or-org>/mql5-ea-mcp#v1.3.0"]
    }
  }
}
```

Thay:

```text
<github-user-or-org> = tài khoản hoặc tổ chức GitHub của bạn
v1.3.0 = tag release bạn muốn học viên dùng
```
