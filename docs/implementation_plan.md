# Hoàn thiện logic `mql5-ea-mcp` - Kế hoạch triển khai

> **Dành cho agent triển khai:** Bắt buộc dùng sub-skill `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans` để triển khai từng task. Các bước dùng checkbox (`- [ ]`) để theo dõi.

**Mục tiêu:** Hoàn thiện MCP server hiện tại để tra cứu tài liệu MQL5 chính xác hơn, trả lời gọn hơn, hỗ trợ hai bộ sách tốt hơn, và chẩn đoán lỗi biên dịch tốt hơn.

**Kiến trúc:** Không tích hợp MCP này vào skill `mql5-ea`. MCP tiếp tục là một server Node.js riêng cho người dùng muốn cài MCP. Logic được tách thành các module nhỏ: đọc tài liệu, trích xuất HTML, build/search SQLite FTS5, smart query, chẩn đoán lỗi, và đăng ký MCP tools.

**Công nghệ:** TypeScript, Node.js 18+, `@modelcontextprotocol/sdk`, `better-sqlite3`, SQLite FTS5, `cheerio`, Vitest.

---

## Điều chỉnh sau review

Những điểm dưới đây là guardrail bắt buộc khi triển khai kế hoạch này:

- **Fixture phải đại diện HTML thật trong repo.** Không dùng HTML semantic quá đẹp kiểu `<h1>/<h2>/<pre>` nếu file thật dùng HelpMan class như `p_H1`, `p_H3`, `p_BoldTitles`, `p_CodeExample`, `f_FunctionParameter`.
- **Extractor phải hỗ trợ HelpMan HTML trước.** Các trang thật như `MQL5_HELP/ordersend.htm`, `MQL5_HELP/copybuffer.htm`, `MQL5_Algo_Book/2_2_6_datetime.htm`, `Neural_Networks_Book/5_3_1_gpt_description.htm` là mốc kiểm chứng.
- **ONNX không thuộc `Neural_Networks_Book`.** ONNX nằm trong `MQL5_HELP` (`onnx_intro.htm`, `onnxcreate.htm`, `onnxrun.htm`). Neural book dùng query thật như `GPT transformer self attention`.
- **Docs index phải có lifecycle rõ.** Docs index lưu ở `~/.mql5-ea-mcp/docs_index.db`; rebuild trong transaction; có metadata `{source, relPath, mtimeMs, size}` để tránh rebuild toàn bộ mỗi startup nếu docs không đổi.
- **Không quảng cáo tool chưa có handler.** `diagnose_error` chỉ được đưa vào `listTools()` cùng tác vụ triển khai handler.
- **Không commit `package-lock.json` nếu `.gitignore` vẫn ignore nó.** Project hiện ignore lockfile; nếu muốn commit lockfile phải sửa policy riêng.
- **Nếu phân phối bằng `npx github:...`, `build/` phải được refresh và commit sau khi sửa TypeScript.** Repo hiện cố ý không ignore `build/`.

## Bổ sung sau review ngày 2026-07-09

Sau khi đối chiếu plan với code và chạy acceptance trên docs thật, có 3 điểm chưa khớp hoàn toàn với kỳ vọng ban đầu. Các mục này đã được sửa bằng test hồi quy trước, rồi mới chỉnh phần triển khai:

- [x] **Ranking query thật được siết lại.** `search("ONNX model inference")` không còn để trang Fuzzy thắng các trang `onnx-models`; `search("datetime session filters")` ưu tiên chương sách `MQL5_Algo_Book` thay vì API reference chỉ match vài từ generic.
- [x] **`smart_query` detailed mode có output riêng.** Mode `detailed` dùng formatter chi tiết, có mục `## Nội dung chi tiết`, headings và giới hạn truncate lớn hơn thay vì chỉ dùng lại formatter quick.
- [x] **`get` không truy cập private SQLite handle.** `DocsDatabase` có method public `findByReference()` để lookup theo `docId`, `relPath`, suffix path, title hoặc alias; `mcp-tools.ts` gọi API này thay vì `docsDb["db"]`.
- [x] **Regression tests đã bổ sung.** `tests/search-engine.test.ts` dùng các trang thật tối thiểu như `fuzzy_logic.htm`, `onnx_intro.htm`, `onnxcreate.htm`, `onnxrun.htm`, `symbolinfosessiontrade.htm`, `symbolinfosessionquote.htm`, `2_2_6_datetime.htm`, `6_1_6_symbols_sessions.htm`, và `7_2_4_custom_symbols_sessions.htm`.
- [x] **Build output phải được refresh.** Sau các sửa TypeScript, chạy `npm run build` để cập nhật lại `build/` trước khi bàn giao.

## Quyết định phạm vi

Kết luận hiện tại: **không tích hợp `mql5-ea-mcp` vào skill `mql5-ea`**. Skill `mql5-ea` nên giữ gọn và curated. Tài liệu này chỉ mô tả kế hoạch hoàn thiện chính MCP server `mql5-ea-mcp`.

Mục tiêu của MCP sau khi hoàn thiện:

- Search được cả `MQL5_HELP`, `MQL5_Algo_Book`, `Neural_Networks_Book` theo title, filename, keyword và nội dung.
- `smart_query` trả lời tốt hơn cho hàm, class, khái niệm, lỗi compile và câu hỏi "how to".
- Không còn phụ thuộc chủ yếu vào regex thô khi extract syntax/parameters/example.
- Có test tự động cho search ranking, HTML extraction, smart query và error DB.
- Tool output luôn giới hạn token, không dump tài liệu quá dài.
- Error DB vẫn là dữ liệu người dùng, lưu ngoài repo tại `~/.mql5-ea-mcp/mql5_errors.db`.

Ngoài phạm vi:

- Không đóng gói toàn bộ docs vào skill `mql5-ea`.
- Không viết PowerShell/Python runtime cho học viên.
- Không thay đổi chiến lược phân phối skill.
- Không cần rebuild lại toàn bộ documentation package cho skill.

---

## Hiện trạng cần sửa

| Vấn đề | File hiện tại | Hệ quả |
|--------|---------------|--------|
| Search chỉ index filename và vài alias thủ công | `src/index.ts` | Hỏi theo khái niệm hoặc tiêu đề chương sách dễ không tìm thấy |
| `MQL5_Algo_Book` và `Neural_Networks_Book` chỉ có prefix thô `algo_`, `nn_` | `src/index.ts` | Hai bộ sách gần như không search được theo nội dung |
| `stripHtml()` bị lặp và chỉ xoá tag bằng regex | `src/index.ts`, `src/smart-query.ts` | Mất cấu trúc heading/table/code; output khó đọc |
| `InfoExtractor` dùng regex cố định | `src/smart-query.ts` | Dễ bỏ sót signature, parameters, return, examples |
| Search ranking chỉ dùng `includes` | `src/index.ts`, `src/smart-query.ts` | Sai hoặc thiếu kết quả khi query dài, typo nhẹ, hoặc dùng từ khoá mô tả |
| `browse` hard-code category | `src/index.ts` | Không phản ánh docs thật, khó mở rộng |
| Version server đang là `1.1.0` trong khi package là `1.3.0` | `src/index.ts`, `package.json` | Dễ gây nhầm khi debug |
| Chưa có test harness | toàn project | Mỗi lần sửa search/extract dễ regression |
| README nhắc `diagnose_error` nhưng MCP chưa có tool này | `README.md`, `src/index.ts` | Tài liệu và code lệch nhau |
| Plan cũ dùng fixture HTML quá đẹp | `docs/phần triển khai_plan.md` | Test có thể pass nhưng extractor fail trên HTML HelpMan thật |
| Plan cũ kỳ vọng ONNX trong Neural book | `docs/phần triển khai_plan.md` | Acceptance sai domain dữ liệu thật; ONNX thuộc `MQL5_HELP` |

---

## Cấu trúc file sau khi refactor

```text
Experts/DucTri_dev/Demo/mql5-ea-mcp/
├── src/
│   ├── index.ts                  # Entry point: khởi tạo server và đăng ký tools
│   ├── mcp-tools.ts              # Tool schemas + handlers
│   ├── docs/
│   │   ├── roots.ts              # Root discovery cho 3 nguồn docs
│   │   ├── types.ts              # DocEntry, DocRecord, SearchResult
│   │   ├── html-extractor.ts     # Cheerio-based extraction cho HelpMan HTML
│   │   ├── docs-db.ts            # SQLite FTS5 docs index/cache + metadata invalidation
│   │   ├── search-engine.ts      # Ranking, aliases, query normalization
│   │   └── formatter.ts          # Output Markdown/token limits
│   ├── smart-query.ts            # QueryAnalyzer + SmartQueryEngine, dùng SearchEngine mới
│   ├── error-db.ts               # User error DB hiện có, giữ storage ngoài repo
│   ├── error-diagnosis.ts        # Parse compile errors, migration hints, diagnose_error
│   └── utils/
│       └── text.ts               # normalize text, tokenize, truncate
├── tests/
│   ├── fixtures/
│   │   ├── docs/
│   │   │   ├── MQL5_HELP/trading/ordersend.htm
│   │   │   ├── MQL5_HELP/indicators/copybuffer.htm
│   │   │   ├── MQL5_Algo_Book/2_2_6_datetime.htm
│   │   │   └── Neural_Networks_Book/5_3_1_gpt_description.htm
│   │   └── compile-errors.log
│   ├── html-extractor.test.ts
│   ├── docs-db.test.ts
│   ├── search-engine.test.ts
│   ├── smart-query.test.ts
│   └── error-diagnosis.test.ts
├── package.json
├── tsconfig.json
└── docs/phần triển khai_plan.md
```

---

## Tác vụ 1: Thêm test harness và fixtures

**Tệp:**
- Sửa: `Experts/DucTri_dev/Demo/mql5-ea-mcp/package.json`
- Sửa: `Experts/DucTri_dev/Demo/mql5-ea-mcp/tsconfig.json`
- Tạo: `Experts/DucTri_dev/Demo/mql5-ea-mcp/tests/fixtures/docs/MQL5_HELP/trading/ordersend.htm`
- Tạo: `Experts/DucTri_dev/Demo/mql5-ea-mcp/tests/fixtures/docs/MQL5_HELP/indicators/copybuffer.htm`
- Tạo: `Experts/DucTri_dev/Demo/mql5-ea-mcp/tests/fixtures/docs/MQL5_Algo_Book/2_2_6_datetime.htm`
- Tạo: `Experts/DucTri_dev/Demo/mql5-ea-mcp/tests/fixtures/docs/Neural_Networks_Book/5_3_1_gpt_description.htm`
- Tạo: `Experts/DucTri_dev/Demo/mql5-ea-mcp/tests/fixtures/compile-errors.log`

- [x] **Bước 1: Cài test dependencies**

Chạy:

```powershell
cd Experts\DucTri_dev\Demo\mql5-ea-mcp
npm install -D vitest @types/node
npm install cheerio
```

Kỳ vọng:

```text
npm hoàn tất cài đặt dependencies với exit code 0.
```

Ghi chú:

- `package-lock.json` đang bị ignore bởi `.gitignore`, nên không `git add package-lock.json` trong kế hoạch này.
- Nếu sau này muốn lock dependency reproducible hơn, tạo task riêng để bỏ ignore `package-lock.json` và commit lockfile có chủ đích.

- [x] **Bước 2: Cập nhật scripts trong `package.json`**

Thêm scripts:

```json
{
  "scripts": {
    "build": "tsc",
    "dev": "node build/index.js",
    "test": "vitest run",
    "test:watch": "vitest",
    "prepare": "npm run build"
  }
}
```

- [x] **Bước 3: Tạo fixture `ordersend.htm`**

Nội dung rút gọn từ HelpMan HTML thật (`MQL5_HELP/ordersend.htm`), giữ class quan trọng:

```html
<html>
  <head><title>OrderSend</title></head>
  <body>
    <table><tr><td class="nav"><a class="h_m" href="index.htm">MQL5 Reference</a> / <a class="h_m" href="trading.htm">Trade Functions</a>/ OrderSend</td></tr></table>
    <div id="help">
      <p class="p_H1"><span class="f_H1">OrderSend</span></p>
      <p class="p_Function"><span class="f_Function">The OrderSend() function is used for executing trade operations by sending requests to a trade server.</span></p>
      <div><table><tr><td>
        <p class="p_CodeExample"><span class="f_Keywords">bool&nbsp;&nbsp;</span><span class="f_Functions">OrderSend</span><span class="f_CodeExample">(</span>
        <br><span class="f_Keywords">MqlTradeRequest&amp;</span><span class="f_Param"> request</span><span class="f_Comments"> // query structure</span>
        <br><span class="f_Keywords">MqlTradeResult&amp;</span><span class="f_Param"> result</span><span class="f_Comments"> // structure of the answer</span>
        <br><span class="f_CodeExample">);</span></p>
      </td></tr></table></div>
      <p class="p_BoldTitles"><span class="f_BoldTitles">Parameters</span></p>
      <p class="p_FunctionParameter"><span class="f_FunctionParameter">request</span></p>
      <p class="p_ParameterDesrciption"><span class="f_ParameterDesrciption">[in] Pointer to a structure of MqlTradeRequest type.</span></p>
      <p class="p_FunctionParameter"><span class="f_FunctionParameter">result</span></p>
      <p class="p_ParameterDesrciption"><span class="f_ParameterDesrciption">[in,out] Pointer to a structure of MqlTradeResult type.</span></p>
      <p class="p_BoldTitles"><span class="f_BoldTitles">Return Value</span></p>
      <p class="p_FunctionRemark"><span class="f_FunctionRemark">Returns true after successful basic checks. This is not a sign of successful execution of a trade operation.</span></p>
      <p class="p_BoldTitles"><span class="f_BoldTitles">Note</span></p>
      <p class="p_FunctionRemark"><span class="f_FunctionRemark">Check the retcode field of the MqlTradeResult structure.</span></p>
      <p class="p_Text"><span class="f_Text" style="font-weight: bold;">Example:</span></p>
      <p class="p_CodeExample"><span class="f_CodeExample">MqlTradeRequest request={};</span>
      <br><span class="f_CodeExample">MqlTradeResult result={};</span>
      <br><span class="f_CodeExample">OrderSend(request,result);</span></p>
    </div>
  </body>
</html>
```

- [x] **Bước 4: Tạo fixture `copybuffer.htm`**

Nội dung rút gọn từ HelpMan HTML thật (`MQL5_HELP/copybuffer.htm`):

```html
<html>
  <head><title>CopyBuffer</title></head>
  <body>
    <table><tr><td class="nav"><a class="h_m" href="index.htm">MQL5 Reference</a> / <a class="h_m" href="series.htm">Timeseries and Indicators Access</a>/ CopyBuffer</td></tr></table>
    <div id="help">
      <p class="p_H1"><span class="f_H1">CopyBuffer</span></p>
      <p class="p_Function"><span class="f_Function">Gets data of a specified buffer of a certain indicator in the necessary quantity.</span></p>
      <p class="p_BoldTitles"><span class="f_BoldTitles">Call by the first position and the number of required elements</span></p>
      <p class="p_CodeExample"><span class="f_Keywords">int&nbsp;&nbsp;</span><span class="f_Functions">CopyBuffer</span><span class="f_CodeExample">(</span>
      <br><span class="f_Keywords">int</span><span class="f_Param"> indicator_handle</span><span class="f_Comments"> // indicator handle</span>
      <br><span class="f_Keywords">int</span><span class="f_Param"> buffer_num</span><span class="f_Comments"> // indicator buffer number</span>
      <br><span class="f_Keywords">int</span><span class="f_Param"> start_pos</span><span class="f_Comments"> // start position</span>
      <br><span class="f_Keywords">int</span><span class="f_Param"> count</span><span class="f_Comments"> // amount to copy</span>
      <br><span class="f_Keywords">double</span><span class="f_Param"> buffer[]</span><span class="f_Comments"> // target array to copy</span>
      <br><span class="f_CodeExample">);</span></p>
      <p class="p_BoldTitles"><span class="f_BoldTitles">Parameters</span></p>
      <p class="p_FunctionParameter"><span class="f_FunctionParameter">indicator_handle</span></p>
      <p class="p_ParameterDesrciption"><span class="f_ParameterDesrciption">[in] The indicator handle, returned by the corresponding indicator function.</span></p>
      <p class="p_BoldTitles"><span class="f_BoldTitles">Note</span></p>
      <p class="p_FunctionRemark"><span class="f_FunctionRemark">When requesting data from the indicator, if requested timeseries are not yet built, the function will immediately return -1.</span></p>
    </div>
  </body>
</html>
```

- [x] **Bước 5: Tạo fixture sách Algo**

Nội dung rút gọn từ HelpMan HTML thật (`MQL5_Algo_Book/2_2_6_datetime.htm`):

```html
<html>
  <head><title>2.2.6 Date and time</title></head>
  <body>
    <table><tr><td class="nav"><a class="h_m" href="index.htm">MQL5 Programming for Traders</a> / <a class="h_m" href="part2.htm">Part 2. Programming fundamentals</a> / 2.2.6 Date and time</td></tr></table>
    <div id="help">
      <p class="p_H3"><span class="f_H3">2.2.6 Date and time</span></p>
      <p class="p_Text"><span class="f_Text">MQL5 provides a special type for storing time data </span><span class="f_Text" style="font-style: italic;">datetime</span><span class="f_Text">.</span></p>
      <p class="p_Text"><span class="f_Text">Values of this type can be used in programs to monitor events, such as trading hours, news publications, or timeouts.</span></p>
      <p class="p_Text"><span class="f_Text">Use TimeCurrent, TimeTradeServer and MqlDateTime for session filters.</span></p>
    </div>
  </body>
</html>
```

- [x] **Bước 6: Tạo fixture sách Neural Networks**

Nội dung rút gọn từ HelpMan HTML thật (`Neural_Networks_Book/5_3_1_gpt_description.htm`):

```html
<html>
  <head><title>5.3.1 Description of the architecture and phần triển khai principles</title></head>
  <body>
    <table><tr><td class="nav"><a class="h_m" href="index.htm">Neural Networks for Algorithmic Trading with MQL5</a> / <a class="h_m" href="5_transformer.htm">5. Attention mechanisms</a> / <a class="h_m" href="5_3_gpt.htm">5.3 GPT architecture</a>/ 5.3.1 Description</td></tr></table>
    <div id="help">
      <p class="p_H3"><span class="f_H3">5.3.1 Description of the architecture and phần triển khai principles</span></p>
      <p class="p_Text"><span class="f_Text">Let's consider the differences between GPT models and the previously considered Transformer.</span></p>
      <p class="p_Text"><span class="f_Text">GPT models only use the decoder and rely on Self-Attention mechanisms.</span></p>
      <p class="p_Text"><span class="f_Text">Each transformer block saves Query, Key, and Value vectors for later use.</span></p>
    </div>
  </body>
</html>
```

- [x] **Bước 7: Tạo fixture compile log**

Nội dung:

```text
ma_cross_ea.mq5(155,39) : error 256: undeclared identifier 'ResultCode'
ma_cross_ea.mq5(201,12) : error 4756: trade request sending failed
```

- [x] **Bước 8: Chạy test mốc kiểm chứng**

Chạy:

```powershell
npm test
```

Kỳ vọng:

```text
No test files found
```

Nếu Vitest trả exit code khác 0 vì chưa có test file, tiếp tục Tác vụ 2 và dùng test đầu tiên làm mốc kiểm chứng.

---

## Tác vụ 2: Tạo model tài liệu và HTML extractor bằng Cheerio

**Tệp:**
- Tạo: `src/docs/types.ts`
- Tạo: `src/docs/html-extractor.ts`
- Tạo: `src/utils/text.ts`
- Kiểm thử: `tests/html-extractor.test.ts`

- [x] **Bước 1: Tạo types**

`src/docs/types.ts`:

```ts
export type DocSource = "MQL5_HELP" | "MQL5_Algo_Book" | "Neural_Networks_Book";

export interface DocEntry {
  absPath: string;
  relPath: string;
  source: DocSource;
}

export interface ExtractedDoc {
  docId: string;
  source: DocSource;
  relPath: string;
  title: string;
  category: string;
  headings: string[];
  syntax?: string;
  parameters?: string;
  returns?: string;
  example?: string;
  notes: string[];
  summary: string;
  contentText: string;
  aliases: string[];
}
```

- [x] **Bước 2: Tạo text utils**

`src/utils/text.ts`:

```ts
export function normalizeWhitespace(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

export function normalizeKey(value: string): string {
  return normalizeWhitespace(value).toLowerCase();
}

export function truncate(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value;
  return value.slice(0, maxChars).trimEnd() + "\n\n... (truncated)";
}

export function toSlug(value: string): string {
  return normalizeKey(value)
    .replace(/[^\p{L}\p{N}_]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

export function splitKeywords(value: string): string[] {
  const stopWords = new Set([
    "the", "and", "for", "with", "how", "use", "using", "what", "are",
    "cách", "dùng", "với", "làm", "như", "thế", "nào", "trong",
  ]);

  return normalizeKey(value)
    .replace(/[^\p{L}\p{N}_]+/gu, " ")
    .split(" ")
    .filter((word) => word.length > 2 && !stopWords.has(word));
}
```

- [x] **Bước 3: Viết failing test cho extractor**

`tests/html-extractor.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { extractHtmlDoc } from "../src/docs/html-extractor";

const fixtureRoot = join(process.cwd(), "tests", "fixtures", "docs");

describe("extractHtmlDoc", () => {
  it("extracts title, category, syntax, parameters, returns and example from a HelpMan function page", () => {
    const absPath = join(fixtureRoot, "MQL5_HELP", "trading", "ordersend.htm");
    const html = readFileSync(absPath, "utf8");

    const doc = extractHtmlDoc({
      html,
      absPath,
      relPath: "trading/ordersend.htm",
      source: "MQL5_HELP",
    });

    expect(doc.title).toBe("OrderSend");
    expect(doc.category).toBe("trade-functions");
    expect(doc.syntax).toContain("bool OrderSend");
    expect(doc.parameters).toContain("request");
    expect(doc.returns).toContain("Returns true");
    expect(doc.example).toContain("MqlTradeRequest");
    expect(doc.notes.join("\n")).toContain("retcode");
    expect(doc.aliases).toContain("ordersend");
  });

  it("extracts first matching signature and notes from CopyBuffer", () => {
    const absPath = join(fixtureRoot, "MQL5_HELP", "indicators", "copybuffer.htm");
    const html = readFileSync(absPath, "utf8");

    const doc = extractHtmlDoc({
      html,
      absPath,
      relPath: "indicators/copybuffer.htm",
      source: "MQL5_HELP",
    });

    expect(doc.title).toBe("CopyBuffer");
    expect(doc.syntax).toContain("int CopyBuffer");
    expect(doc.syntax).toContain("indicator_handle");
    expect(doc.notes.join("\n")).toContain("requested timeseries");
  });

  it("extracts book headings from HelpMan H3 pages", () => {
    const absPath = join(fixtureRoot, "Neural_Networks_Book", "5_3_1_gpt_description.htm");
    const html = readFileSync(absPath, "utf8");

    const doc = extractHtmlDoc({
      html,
      absPath,
      relPath: "5_3_1_gpt_description.htm",
      source: "Neural_Networks_Book",
    });

    expect(doc.title).toContain("architecture");
    expect(doc.category).toBe("5-3-gpt-architecture");
    expect(doc.contentText).toContain("Self-Attention");
  });
});
```

- [x] **Bước 4: Chạy test để thấy fail**

Chạy:

```powershell
npm test -- tests/html-extractor.test.ts
```

Kỳ vọng:

```text
FAIL tests/html-extractor.test.ts
Cannot find module '../src/docs/html-extractor'
```

- [x] **Bước 5: Implement extractor**

`src/docs/html-extractor.ts`:

```ts
import * as cheerio from "cheerio";
import { basename } from "path";
import { DocEntry, ExtractedDoc } from "./types.js";
import { normalizeKey, normalizeWhitespace, toSlug, truncate } from "../utils/text.js";

interface ExtractHtmlDocInput extends DocEntry {
  html: string;
}

const BLOCK_SELECTOR = [
  "h1", "h2", "h3", "p", "li", "dt", "dd",
  ".p_H1", ".p_H2", ".p_H3", ".p_BoldTitles",
  ".p_FunctionParameter", ".p_ParameterDesrciption", ".p_FunctionRemark",
  ".p_Text", ".p_CodeExample",
].join(",");

const HEADING_SELECTOR = [
  "h1", "h2", "h3",
  ".p_H1", ".p_H2", ".p_H3", ".p_BoldTitles",
].join(",");

function nodeText($: cheerio.CheerioAPI, node: cheerio.Cheerio<cheerio.Element>): string {
  const clone = node.clone();
  clone.find("br").replaceWith("\n");
  return normalizeWhitespace(clone.text());
}

function codeText($: cheerio.CheerioAPI, node: cheerio.Cheerio<cheerio.Element>): string {
  const clone = node.clone();
  clone.find("br").replaceWith("\n");
  return clone
    .text()
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isHeadingNode($: cheerio.CheerioAPI, node: cheerio.Cheerio<cheerio.Element>): boolean {
  if (!node.length) return false;
  return node.is(HEADING_SELECTOR) || node.find(".f_H1,.f_H2,.f_H3,.f_BoldTitles").length > 0;
}

function allBlocks($: cheerio.CheerioAPI): cheerio.Element[] {
  const root = $("#help").length ? $("#help") : $("body");
  return root.find(BLOCK_SELECTOR).toArray();
}

function blockText($: cheerio.CheerioAPI, el: cheerio.Element): string {
  return nodeText($, $(el));
}

function findHeading($: cheerio.CheerioAPI, names: string[]): cheerio.Element | undefined {
  return allBlocks($).find((el) => {
    const node = $(el);
    if (!isHeadingNode($, node)) return false;
    const text = normalizeKey(blockText($, el));
    return names.some((name) => text.includes(name));
  });
}

function sectionText($: cheerio.CheerioAPI, names: string[], maxChars = 1200): string | undefined {
  const blocks = allBlocks($);
  const heading = findHeading($, names);
  const startIndex = heading ? blocks.indexOf(heading) : -1;
  if (startIndex < 0) return undefined;

  const parts: string[] = [];
  for (let i = startIndex + 1; i < blocks.length; i++) {
    const node = $(blocks[i]);
    if (isHeadingNode($, node)) break;
    const text = blockText($, blocks[i]);
    if (text) parts.push(text);
  }

  return parts.length ? truncate(parts.join("\n"), maxChars) : undefined;
}

function codeBlocks($: cheerio.CheerioAPI): string[] {
  const seen = new Set<string>();
  const blocks: string[] = [];

  $("pre,code,p.p_CodeExample").each((_, el) => {
    const text = codeText($, $(el));
    if (text && !seen.has(text)) {
      seen.add(text);
      blocks.push(text);
    }
  });

  if (blocks.length === 0) {
    $(".f_CodeExample").parent().each((_, el) => {
      const text = codeText($, $(el));
      if (text && !seen.has(text)) {
        seen.add(text);
        blocks.push(text);
      }
    });
  }

  return blocks;
}

function firstSignature($: cheerio.CheerioAPI, title: string): string | undefined {
  const titleKey = normalizeKey(title).replace(/\W+/g, "");
  const signature = codeBlocks($).find((block) => {
    const key = normalizeKey(block).replace(/\W+/g, "");
    return key.includes(titleKey) && /\b(bool|int|long|double|string|void|ulong|uint|datetime|color)\b/i.test(block);
  }) ?? codeBlocks($)[0];

  return signature ? truncate(signature, 1500) : undefined;
}

function firstExample($: cheerio.CheerioAPI, syntax?: string): string | undefined {
  const blocks = codeBlocks($);
  const example = blocks.find((block) => block !== syntax && block.length > 30) ?? blocks[1];
  return example ? truncate(example, 1000) : undefined;
}

function inferCategory($: cheerio.CheerioAPI, source: string, relPath: string): string {
  const navLinks = $(".nav a").map((_, el) => normalizeWhitespace($(el).text())).get().filter(Boolean);
  if (navLinks.length > 1) {
    return toSlug(navLinks[navLinks.length - 1]);
  }

  if (source !== "MQL5_HELP") {
    const navText = normalizeWhitespace($(".nav").text());
    const match = navText.match(/\/\s*([^/]+?)\s*\//);
    if (match?.[1]) return toSlug(match[1]);
    return toSlug(source);
  }

  const parts = relPath.replace(/\\/g, "/").split("/");
  return parts.length > 1 ? toSlug(parts[0]) : "general";
}

export function extractHtmlDoc(input: ExtractHtmlDocInput): ExtractedDoc {
  const $ = cheerio.load(input.html);
  $("script,style,noscript").remove();

  const fileBase = basename(input.relPath).replace(/\.(htm|html|md)$/i, "");
  const h1 = normalizeWhitespace($(".f_H1,.f_H2,.f_H3,h1,h2,h3").first().text());
  const titleTag = normalizeWhitespace($("title").first().text()).replace(/\s+-\s+.*$/, "");
  const title = h1 || titleTag || fileBase;
  const root = $("#help").length ? $("#help") : $("body");
  const contentText = truncate(normalizeWhitespace(root.text() || $.root().text()), 20000);
  const headings = allBlocks($)
    .filter((el) => isHeadingNode($, $(el)))
    .map((el) => blockText($, el))
    .filter(Boolean);
  const syntax = firstSignature($, title);
  const parameters = sectionText($, ["parameters", "parameter", "tham số", "参数"]);
  const returns = sectionText($, ["return", "returns", "return value", "giá trị trả về", "返回"]);
  const example = firstExample($, syntax);
  const noteText = sectionText($, ["note", "important", "warning", "chú ý", "注意"], 1500);
  const notes = noteText ? [noteText] : allBlocks($).map((el) => blockText($, el))
    .filter((text) => /^(note|important|warning|chú ý|注意)/i.test(text))
    .slice(0, 5);
  const summary = truncate(contentText, 500);

  const aliases = Array.from(new Set([
    normalizeKey(fileBase),
    normalizeKey(title),
    normalizeKey(title.replace(/^C([A-Z])/, "$1")),
  ].filter(Boolean)));

  return {
    docId: `${input.source}:${input.relPath.replace(/\\/g, "/")}`,
    source: input.source,
    relPath: input.relPath.replace(/\\/g, "/"),
    title,
    category: inferCategory($, input.source, input.relPath),
    headings,
    syntax,
    parameters,
    returns,
    example,
    notes,
    summary,
    contentText,
    aliases,
  };
}
```

- [x] **Bước 6: Chạy test pass**

Chạy:

```powershell
npm test -- tests/html-extractor.test.ts
```

Kỳ vọng:

```text
PASS tests/html-extractor.test.ts
```

- [x] **Bước 7: Commit**

```powershell
git add package.json tsconfig.json src/docs/types.ts src/docs/html-extractor.ts src/utils/text.ts tests
git commit -m "test: add document extraction harness"
```

---

## Tác vụ 3: Thêm SQLite FTS5 docs index/cache

**Tệp:**
- Tạo: `src/docs/roots.ts`
- Tạo: `src/docs/docs-db.ts`
- Kiểm thử: `tests/docs-db.test.ts`

- [x] **Bước 1: Tạo root discovery**

`src/docs/roots.ts`:

```ts
import { access, readdir } from "fs/promises";
import { join, resolve } from "path";
import { DocEntry, DocSource } from "./types.js";

export interface DocRoot {
  key: DocSource;
  abs: string;
}

export async function existingDocRoots(baseDir: string): Promise<DocRoot[]> {
  const candidates: DocRoot[] = [
    { key: "MQL5_HELP", abs: resolve(baseDir, "MQL5_HELP") },
    { key: "MQL5_Algo_Book", abs: resolve(baseDir, "MQL5_Algo_Book") },
    { key: "Neural_Networks_Book", abs: resolve(baseDir, "Neural_Networks_Book") },
  ];

  const roots: DocRoot[] = [];
  for (const candidate of candidates) {
    try {
      await access(candidate.abs);
      roots.push(candidate);
    } catch {
      // Missing optional doc roots are allowed.
    }
  }
  return roots;
}

export async function walkDocs(root: DocRoot, baseRel = ""): Promise<DocEntry[]> {
  const entries: DocEntry[] = [];
  const dir = join(root.abs, baseRel);
  const dirents = await readdir(dir, { withFileTypes: true });

  for (const dirent of dirents) {
    const relPath = join(baseRel, dirent.name);
    const absPath = join(root.abs, relPath);
    if (dirent.isDirectory()) {
      entries.push(...await walkDocs(root, relPath));
    } else if (/\.(htm|html|md)$/i.test(dirent.name)) {
      entries.push({ absPath, relPath, source: root.key });
    }
  }

  return entries;
}
```

- [x] **Bước 2: Viết failing test cho docs DB**

`tests/docs-db.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { DocsDatabase } from "../src/docs/docs-db";

describe("DocsDatabase", () => {
  it("indexes documents and searches title/content with FTS5", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-docs-db-"));
    try {
      const db = new DocsDatabase(join(tempDir, "docs.db"));
      await db.rebuildFromRoot(join(process.cwd(), "tests", "fixtures", "docs"));

      const orderResults = db.search("MqlTradeRequest OrderSend", 5);
      expect(orderResults[0].title).toBe("OrderSend");

      const bookResults = db.search("session filters datetime", 5);
      expect(bookResults[0].source).toBe("MQL5_Algo_Book");

      const neuralResults = db.search("GPT transformer self attention", 5);
      expect(neuralResults[0].source).toBe("Neural_Networks_Book");

      const firstCheck = await db.rebuildIfNeeded(join(process.cwd(), "tests", "fixtures", "docs"));
      expect(firstCheck.rebuilt).toBe(false);
      expect(firstCheck.count).toBeGreaterThan(0);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
```

- [x] **Bước 3: Chạy test fail**

Chạy:

```powershell
npm test -- tests/docs-db.test.ts
```

Kỳ vọng:

```text
FAIL tests/docs-db.test.ts
Cannot find module '../src/docs/docs-db'
```

- [x] **Bước 4: Implement `DocsDatabase`**

`src/docs/docs-db.ts`:

```ts
import Database from "better-sqlite3";
import { readFile, stat } from "fs/promises";
import { extractHtmlDoc } from "./html-extractor.js";
import { existingDocRoots, walkDocs } from "./roots.js";
import { DocEntry, ExtractedDoc } from "./types.js";

export interface SearchResult {
  docId: string;
  source: string;
  relPath: string;
  title: string;
  category: string;
  summary: string;
  score: number;
}

interface IndexedFileMeta {
  docId: string;
  source: string;
  relPath: string;
  mtimeMs: number;
  size: number;
}

function escapeFtsToken(token: string): string {
  return token.replace(/"/g, "\"\"");
}

function buildFtsMatchQuery(query: string): string {
  const terms = query
    .replace(/[^\p{L}\p{N}_]+/gu, " ")
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 1)
    .slice(0, 12);

  return terms.map((term) => `"${escapeFtsToken(term)}"`).join(" OR ");
}

export class DocsDatabase {
  private db: Database.Database;

  constructor(dbPath: string) {
    this.db = new Database(dbPath);
    this.db.pragma("journal_mode = WAL");
    this.ensureSchema();
  }

  private ensureSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY,
        doc_id TEXT UNIQUE NOT NULL,
        source TEXT NOT NULL,
        rel_path TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        headings TEXT NOT NULL,
        aliases TEXT NOT NULL,
        summary TEXT NOT NULL,
        syntax TEXT,
        parameters TEXT,
        returns TEXT,
        example TEXT,
        notes TEXT NOT NULL,
        content_text TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS document_files (
        doc_id TEXT PRIMARY KEY,
        source TEXT NOT NULL,
        rel_path TEXT NOT NULL,
        mtime_ms REAL NOT NULL,
        size INTEGER NOT NULL
      );

      CREATE VIRTUAL TABLE IF NOT EXISTS documents_fts USING fts5(
        title,
        category,
        headings,
        aliases,
        summary,
        content_text,
        content='documents',
        content_rowid='id',
        tokenize='unicode61'
      );
    `);
  }

  clear(): void {
    this.db.exec("DELETE FROM documents_fts; DELETE FROM document_files; DELETE FROM documents;");
  }

  insert(doc: ExtractedDoc): void {
    const stmt = this.db.prepare(`
      INSERT INTO documents (
        doc_id, source, rel_path, title, category, headings, aliases, summary,
        syntax, parameters, returns, example, notes, content_text
      ) VALUES (
        @docId, @source, @relPath, @title, @category, @headings, @aliases, @summary,
        @syntax, @parameters, @returns, @example, @notes, @contentText
      )
    `);

    const result = stmt.run({
      ...doc,
      headings: JSON.stringify(doc.headings),
      aliases: JSON.stringify(doc.aliases),
      notes: JSON.stringify(doc.notes),
    });

    this.db.prepare(`
      INSERT INTO documents_fts(rowid, title, category, headings, aliases, summary, content_text)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      result.lastInsertRowid,
      doc.title,
      doc.category,
      doc.headings.join(" "),
      doc.aliases.join(" "),
      doc.summary,
      doc.contentText
    );
  }

  private upsertMeta(meta: IndexedFileMeta): void {
    this.db.prepare(`
      INSERT INTO document_files (doc_id, source, rel_path, mtime_ms, size)
      VALUES (@docId, @source, @relPath, @mtimeMs, @size)
      ON CONFLICT(doc_id) DO UPDATE SET
        source = excluded.source,
        rel_path = excluded.rel_path,
        mtime_ms = excluded.mtime_ms,
        size = excluded.size
    `).run(meta);
  }

  private async readDoc(entry: DocEntry): Promise<{ doc: ExtractedDoc; meta: IndexedFileMeta }> {
    const [html, fileStat] = await Promise.all([
      readFile(entry.absPath, "utf8"),
      stat(entry.absPath),
    ]);
    const doc = extractHtmlDoc({ ...entry, html });
    return {
      doc,
      meta: {
        docId: doc.docId,
        source: entry.source,
        relPath: entry.relPath.replace(/\\/g, "/"),
        mtimeMs: fileStat.mtimeMs,
        size: fileStat.size,
      },
    };
  }

  async rebuildFromRoot(baseDir: string): Promise<number> {
    const docs: Array<{ doc: ExtractedDoc; meta: IndexedFileMeta }> = [];
    for (const root of await existingDocRoots(baseDir)) {
      for (const entry of await walkDocs(root)) {
        docs.push(await this.readDoc(entry));
      }
    }

    const rebuild = this.db.transaction((items: Array<{ doc: ExtractedDoc; meta: IndexedFileMeta }>) => {
      this.clear();
      for (const item of items) {
        this.insert(item.doc);
        this.upsertMeta(item.meta);
      }
    });

    rebuild(docs);
    return docs.length;
  }

  async needsRebuild(baseDir: string): Promise<boolean> {
    let expectedCount = 0;
    for (const root of await existingDocRoots(baseDir)) {
      for (const entry of await walkDocs(root)) {
        expectedCount++;
        const docId = `${entry.source}:${entry.relPath.replace(/\\/g, "/")}`;
        const existing = this.db.prepare(`
          SELECT mtime_ms as mtimeMs, size
          FROM document_files
          WHERE doc_id = ?
        `).get(docId) as { mtimeMs: number; size: number } | undefined;
        if (!existing) return true;

        const fileStat = await stat(entry.absPath);
        if (existing.size !== fileStat.size || Math.abs(existing.mtimeMs - fileStat.mtimeMs) > 1) {
          return true;
        }
      }
    }

    const indexedCount = this.db.prepare("SELECT COUNT(*) as count FROM document_files").get() as { count: number };
    return indexedCount.count !== expectedCount;
  }

  async rebuildIfNeeded(baseDir: string): Promise<{ rebuilt: boolean; count: number }> {
    if (!(await this.needsRebuild(baseDir))) {
      const row = this.db.prepare("SELECT COUNT(*) as count FROM documents").get() as { count: number };
      return { rebuilt: false, count: row.count };
    }

    const count = await this.rebuildFromRoot(baseDir);
    return { rebuilt: true, count };
  }

  search(query: string, limit = 10): SearchResult[] {
    const ftsQuery = buildFtsMatchQuery(query);
    if (!ftsQuery) return [];

    const stmt = this.db.prepare(`
      SELECT
        d.doc_id as docId,
        d.source,
        d.rel_path as relPath,
        d.title,
        d.category,
        d.summary,
        bm25(documents_fts, 8.0, 2.0, 2.0, 6.0, 4.0, 1.0) * -1 as score
      FROM documents_fts
      JOIN documents d ON d.id = documents_fts.rowid
      WHERE documents_fts MATCH ?
      ORDER BY score DESC
      LIMIT ?
    `);

    const results = stmt.all(ftsQuery, limit) as SearchResult[];
    if (results.length > 0) return results;

    return this.db.prepare(`
      SELECT
        doc_id as docId,
        source,
        rel_path as relPath,
        title,
        category,
        summary,
        0 as score
      FROM documents
      WHERE lower(title || ' ' || aliases || ' ' || summary || ' ' || content_text) LIKE lower(?)
      ORDER BY title ASC
      LIMIT ?
    `).all(`%${query}%`, limit) as SearchResult[];
  }

  getById(docId: string): ExtractedDoc | undefined {
    const row = this.db.prepare("SELECT * FROM documents WHERE doc_id = ?").get(docId) as any;
    if (!row) return undefined;
    return {
      docId: row.doc_id,
      source: row.source,
      relPath: row.rel_path,
      title: row.title,
      category: row.category,
      headings: JSON.parse(row.headings),
      syntax: row.syntax || undefined,
      parameters: row.parameters || undefined,
      returns: row.returns || undefined,
      example: row.example || undefined,
      notes: JSON.parse(row.notes),
      summary: row.summary,
      contentText: row.content_text,
      aliases: JSON.parse(row.aliases),
    };
  }

  close(): void {
    this.db.close();
  }
}
```

- [x] **Bước 5: Chạy test pass**

Chạy:

```powershell
npm test -- tests/docs-db.test.ts
```

Kỳ vọng:

```text
PASS tests/docs-db.test.ts
```

- [x] **Bước 6: Commit**

```powershell
git add src/docs/roots.ts src/docs/docs-db.ts tests/docs-db.test.ts
git commit -m "feat: index documentation with sqlite fts"
```

---

## Tác vụ 4: Thêm SearchEngine có ranking và fallback an toàn

**Tệp:**
- Tạo: `src/docs/search-engine.ts`
- Kiểm thử: `tests/search-engine.test.ts`

- [x] **Bước 1: Viết failing tests cho search ranking**

`tests/search-engine.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { DocsDatabase } from "../src/docs/docs-db";
import { SearchEngine } from "../src/docs/search-engine";

describe("SearchEngine", () => {
  it("prefers exact function matches over broad content matches", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-search-"));
    try {
      const db = new DocsDatabase(join(tempDir, "docs.db"));
      await db.rebuildFromRoot(join(process.cwd(), "tests", "fixtures", "docs"));
      const engine = new SearchEngine(db);

      const results = engine.search("OrderSend", 5);
      expect(results[0].title).toBe("OrderSend");
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("finds book content by concept query", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-search-"));
    try {
      const db = new DocsDatabase(join(tempDir, "docs.db"));
      await db.rebuildFromRoot(join(process.cwd(), "tests", "fixtures", "docs"));
      const engine = new SearchEngine(db);

      const results = engine.search("datetime session filters", 5);
      expect(results[0].source).toBe("MQL5_Algo_Book");
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
```

- [x] **Bước 2: Chạy test fail**

Chạy:

```powershell
npm test -- tests/search-engine.test.ts
```

Kỳ vọng:

```text
FAIL tests/search-engine.test.ts
Cannot find module '../src/docs/search-engine'
```

- [x] **Bước 3: Implement SearchEngine**

`src/docs/search-engine.ts`:

```ts
import { DocsDatabase, SearchResult } from "./docs-db.js";
import { normalizeKey, splitKeywords } from "../utils/text.js";

const MIGRATION_ALIASES: Record<string, string[]> = {
  resultcode: ["ResultRetcode", "CTrade"],
  "symbol()": ["_Symbol", "SymbolInfoString"],
  "period()": ["_Period"],
  marketinfo: ["SymbolInfoInteger", "SYMBOL_SPREAD"],
  ima: ["iMA", "IndicatorCreate", "CopyBuffer"],
};

export class SearchEngine {
  constructor(private docsDb: DocsDatabase) {}

  normalizeQuery(query: string): string {
    const key = normalizeKey(query);
    const expansion = Object.entries(MIGRATION_ALIASES)
      .filter(([from]) => key.includes(from))
      .flatMap(([, targets]) => targets);
    return [...splitKeywords(query), ...expansion].join(" ");
  }

  search(query: string, limit = 10): SearchResult[] {
    const normalized = this.normalizeQuery(query);
    if (!normalized) return [];
    return this.docsDb.search(normalized, limit).map((result) => {
      const title = normalizeKey(result.title);
      const raw = normalizeKey(query);
      const exactBoost = title === raw ? 1000 : title.includes(raw) ? 200 : 0;
      return { ...result, score: result.score + exactBoost };
    }).sort((a, b) => b.score - a.score);
  }
}
```

- [x] **Bước 4: Chạy test pass**

Chạy:

```powershell
npm test -- tests/search-engine.test.ts
```

Kỳ vọng:

```text
PASS tests/search-engine.test.ts
```

- [x] **Bước 5: Commit**

```powershell
git add src/docs/search-engine.ts tests/search-engine.test.ts
git commit -m "feat: add ranked documentation search"
```

---

## Tác vụ 5: Refactor `smart-query.ts` dùng SearchEngine mới

**Tệp:**
- Sửa: `src/smart-query.ts`
- Tạo: `src/docs/formatter.ts`
- Kiểm thử: `tests/smart-query.test.ts`

- [x] **Bước 1: Tạo formatter giới hạn output**

`src/docs/formatter.ts`:

```ts
import { ExtractedDoc } from "./types.js";
import { SearchResult } from "./docs-db.js";
import { truncate } from "../utils/text.js";

export function formatSearchResults(query: string, results: SearchResult[]): string {
  if (!results.length) {
    return `Không tìm thấy tài liệu phù hợp cho: ${query}`;
  }

  const lines = [`Kết quả tìm kiếm cho: ${query}`, ""];
  for (const [index, result] of results.entries()) {
    lines.push(`${index + 1}. ${result.title} (${result.source}/${result.category})`);
    lines.push(`   id: ${result.docId}`);
    lines.push(`   ${truncate(result.summary, 220)}`);
  }
  return lines.join("\n");
}

export function formatDocQuick(doc: ExtractedDoc): string {
  const parts = [`# ${doc.title}`, "", doc.summary];
  if (doc.syntax) parts.push("", "## Cú pháp", doc.syntax);
  if (doc.parameters) parts.push("", "## Tham số", truncate(doc.parameters, 800));
  if (doc.returns) parts.push("", "## Giá trị trả về", truncate(doc.returns, 500));
  if (doc.example) parts.push("", "## Ví dụ", "```mql5", truncate(doc.example, 1000), "```");
  if (doc.notes.length) parts.push("", "## Lưu ý", ...doc.notes.map((note) => `- ${truncate(note, 240)}`));
  parts.push("", `Nguồn: ${doc.source}/${doc.relPath}`);
  return parts.join("\n");
}
```

- [x] **Bước 2: Viết failing test cho smart query**

`tests/smart-query.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { DocsDatabase } from "../src/docs/docs-db";
import { SearchEngine } from "../src/docs/search-engine";
import { SmartQueryEngine } from "../src/smart-query";

describe("SmartQueryEngine", () => {
  it("returns syntax and example for a function query", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-smart-"));
    try {
      const db = new DocsDatabase(join(tempDir, "docs.db"));
      await db.rebuildFromRoot(join(process.cwd(), "tests", "fixtures", "docs"));
      const engine = new SmartQueryEngine(new SearchEngine(db), db);

      const result = await engine.query("OrderSend", "quick");
      expect(result.answer).toContain("bool OrderSend");
      expect(result.answer).toContain("MqlTradeRequest");
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("returns CopyBuffer syntax and indicator-handle note", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-smart-"));
    try {
      const db = new DocsDatabase(join(tempDir, "docs.db"));
      await db.rebuildFromRoot(join(process.cwd(), "tests", "fixtures", "docs"));
      const engine = new SmartQueryEngine(new SearchEngine(db), db);

      const result = await engine.query("CopyBuffer", "quick");
      expect(result.answer).toContain("int CopyBuffer");
      expect(result.answer).toContain("indicator_handle");
      expect(result.answer).toContain("requested timeseries");
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
```

- [x] **Bước 3: Chạy test fail do constructor cũ**

Chạy:

```powershell
npm test -- tests/smart-query.test.ts
```

Kỳ vọng:

```text
FAIL tests/smart-query.test.ts
Constructor hiện tại của SmartQueryEngine không nhận SearchEngine và DocsDatabase.
```

- [x] **Bước 4: Refactor `SmartQueryEngine`**

Thay constructor và logic search trong `src/smart-query.ts`:

```ts
import { DocsDatabase } from "./docs/docs-db.js";
import { SearchEngine } from "./docs/search-engine.js";
import { formatDocQuick } from "./docs/formatter.js";
import { getErrorDb, ErrorSearchResult } from "./error-db.js";

export interface SmartQueryResult {
  type: "quick" | "detailed";
  answer: string;
  reference: string;
  relatedDocs?: string[];
  estimatedTokens: number;
}

export class SmartQueryEngine {
  constructor(
    private searchEngine: SearchEngine,
    private docsDb: DocsDatabase
  ) {}

  private searchErrorDatabase(query: string, errorCode: string | null): ErrorSearchResult[] {
    const errorDb = getErrorDb();
    return errorCode ? errorDb.searchError(errorCode) : errorDb.searchSimilarErrors(query);
  }

  async query(query: string, mode: "quick" | "detailed" = "quick"): Promise<SmartQueryResult> {
    const errorCode = query.match(/\b([A-Z]?\d{3,5})\b/)?.[1] ?? null;
    if (/error|undeclared|failed|invalid/i.test(query)) {
      const dbResults = this.searchErrorDatabase(query, errorCode);
      if (dbResults.length > 0) {
        const top = dbResults[0];
        const answer = [
          `Tìm thấy lỗi đã ghi nhận: ${top.error_code} - ${top.error_message}`,
          top.solution ? `\nCách xử lý:\n${top.solution}` : "",
          top.related_docs ? `\nTài liệu liên quan:\n${top.related_docs}` : "",
        ].join("\n");
        return {
          type: mode,
          answer,
          reference: "error-db",
          estimatedTokens: Math.ceil(answer.length / 4),
        };
      }
    }

    const results = this.searchEngine.search(query, mode === "quick" ? 3 : 5);
    if (!results.length) {
      return {
        type: mode,
        answer: `Không tìm thấy tài liệu phù hợp cho: ${query}`,
        reference: "none",
        estimatedTokens: 80,
      };
    }

    const doc = this.docsDb.getById(results[0].docId);
    if (!doc) {
      return {
        type: mode,
        answer: `Tìm thấy kết quả nhưng không đọc được tài liệu: ${results[0].docId}`,
        reference: results[0].docId,
        estimatedTokens: 100,
      };
    }

    const answer = formatDocQuick(doc);
    return {
      type: mode,
      answer,
      reference: doc.docId,
      relatedDocs: results.slice(1).map((result) => result.docId),
      estimatedTokens: Math.ceil(answer.length / 4),
    };
  }
}
```

- [x] **Bước 5: Chạy test pass**

Chạy:

```powershell
npm test -- tests/smart-query.test.ts
```

Kỳ vọng:

```text
PASS tests/smart-query.test.ts
```

- [x] **Bước 6: Commit**

```powershell
git add src/smart-query.ts src/docs/formatter.ts tests/smart-query.test.ts
git commit -m "feat: route smart query through ranked docs search"
```

---

## Tác vụ 6: Refactor MCP tools trong `index.ts`

**Tệp:**
- Tạo: `src/mcp-tools.ts`
- Sửa: `src/index.ts`
- Kiểm thử: build smoke test qua `npm run build`

- [x] **Bước 1: Tách tool handlers khỏi entry point**

`src/mcp-tools.ts` cần export:

```ts
export function listTools(): { tools: unknown[] };
export async function callTool(name: string, args: unknown): Promise<{ content: Array<{ type: "text"; text: string }>; isError?: boolean }>;
```

Tool list cần gồm:

- `smart_query`
- `search`
- `get`
- `browse`
- `log_error`
- `list_common_errors`
- `manage_error_db`

Không thêm `diagnose_error` trong Tác vụ 6. Tool đó được thêm trong Tác vụ 7 cùng parser và handler.

`src/mcp-tools.ts` cũng cần chịu trách nhiệm lazy-init docs index:

- DB path mặc định: `~/.mql5-ea-mcp/docs_index.db`.
- Khi tool đầu tiên cần docs được gọi, tạo `DocsDatabase`, gọi `rebuildIfNeeded(projectRoot)`, rồi reuse instance.
- Log ra stderr nếu index được rebuild: số docs và đường dẫn DB.

- [x] **Bước 2: Sửa `src/index.ts` thành bootstrap mỏng**

`src/index.ts` chỉ giữ:

- import MCP SDK
- import `listTools`, `callTool`
- tạo `Server`
- set request handlers
- connect stdio
- graceful shutdown
- gọi cleanup đóng `DocsDatabase` và error DB khi shutdown

Đồng thời sửa version server từ hard-code `1.1.0` thành `1.3.0` hoặc đọc từ `package.json`.

- [x] **Bước 3: Build**

Chạy:

```powershell
npm run build
```

Kỳ vọng:

```text
> mql5-ea-mcp@1.3.0 build
> tsc
```

Exit code phải là 0.

- [x] **Bước 4: Commit**

```powershell
git add src/index.ts src/mcp-tools.ts
git commit -m "refactor: split mcp tool handlers from server bootstrap"
```

---

## Tác vụ 7: Thêm `diagnose_error` tool

**Tệp:**
- Tạo: `src/error-diagnosis.ts`
- Sửa: `src/mcp-tools.ts`
- Kiểm thử: `tests/error-diagnosis.test.ts`

- [x] **Bước 1: Viết failing test parse compile errors**

`tests/error-diagnosis.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { parseCompileErrors } from "../src/error-diagnosis";

describe("parseCompileErrors", () => {
  it("extracts file, line, column, code and message", () => {
    const log = readFileSync(join(process.cwd(), "tests", "fixtures", "compile-errors.log"), "utf8");
    const errors = parseCompileErrors(log);

    expect(errors[0]).toEqual({
      file: "ma_cross_ea.mq5",
      line: 155,
      column: 39,
      code: "256",
      message: "undeclared identifier 'ResultCode'",
    });
  });
});
```

- [x] **Bước 2: Implement parser và hints**

`src/error-diagnosis.ts`:

```ts
export interface CompileError {
  file: string;
  line: number;
  column: number;
  code: string;
  message: string;
}

const MIGRATION_HINTS: Array<{ pattern: RegExp; message: string; query: string }> = [
  {
    pattern: /undeclared identifier ['"]?ResultCode['"]?/i,
    message: "Trong CTrade MQL5 thường dùng ResultRetcode() thay cho ResultCode().",
    query: "CTrade ResultRetcode",
  },
  {
    pattern: /undeclared identifier ['"]?MarketInfo['"]?/i,
    message: "MarketInfo là kiểu MQL4; trong MQL5 dùng SymbolInfoInteger/SymbolInfoDouble.",
    query: "SymbolInfoInteger SYMBOL_SPREAD",
  },
  {
    pattern: /undeclared identifier ['"]?OrderSend['"]?/i,
    message: "Kiểm tra include, scope, hoặc chữ ký OrderSend với MqlTradeRequest/MqlTradeResult.",
    query: "OrderSend MqlTradeRequest MqlTradeResult",
  },
];

export function parseCompileErrors(text: string): CompileError[] {
  const pattern = /^(.+?)\((\d+),(\d+)\)\s*:\s*error\s+([A-Z]?\d+)\s*:\s*(.+)$/gim;
  const errors: CompileError[] = [];
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    errors.push({
      file: match[1],
      line: Number(match[2]),
      column: Number(match[3]),
      code: match[4],
      message: match[5].trim(),
    });
  }
  return errors;
}

export function migrationHintsFor(error: CompileError): Array<{ message: string; query: string }> {
  return MIGRATION_HINTS
    .filter((hint) => hint.pattern.test(error.message))
    .map(({ message, query }) => ({ message, query }));
}
```

- [x] **Bước 3: Chạy test pass**

Chạy:

```powershell
npm test -- tests/error-diagnosis.test.ts
```

Kỳ vọng:

```text
PASS tests/error-diagnosis.test.ts
```

- [x] **Bước 4: Đăng ký MCP tool `diagnose_error`**

Trong `src/mcp-tools.ts`, thêm schema:

```ts
{
  name: "diagnose_error",
  description: "Phân tích log lỗi biên dịch MQL5, gợi ý nguyên nhân và tài liệu liên quan.",
  inputSchema: {
    type: "object",
    properties: {
      log: {
        type: "string",
        description: "Nội dung lỗi compile từ MetaEditor hoặc terminal",
      },
      limit: {
        type: "number",
        description: "Số lỗi tối đa cần phân tích",
        default: 5
      }
    },
    required: ["log"]
  }
}
```

Handler:

- Parse errors bằng `parseCompileErrors(log)`.
- Với mỗi error, thêm migration hints nếu có.
- Search docs bằng `SearchEngine` theo `hint.query` hoặc `error.message`.
- Trả output tối đa `limit` lỗi.

- [x] **Bước 5: Build**

Chạy:

```powershell
npm run build
```

Kỳ vọng exit code: 0.

- [x] **Bước 6: Commit**

```powershell
git add src/error-diagnosis.ts src/mcp-tools.ts tests/error-diagnosis.test.ts
git commit -m "feat: add compile error diagnosis tool"
```

---

## Tác vụ 8: Nâng cấp `browse` dùng category thật từ index

**Tệp:**
- Sửa: `src/docs/docs-db.ts`
- Sửa: `src/mcp-tools.ts`
- Kiểm thử: `tests/docs-db.test.ts`

- [x] **Bước 1: Thêm method `listCategories()`**

Trong `DocsDatabase`:

```ts
listCategories(): Array<{ source: string; category: string; count: number }> {
  return this.db.prepare(`
    SELECT source, category, COUNT(*) as count
    FROM documents
    GROUP BY source, category
    ORDER BY source ASC, count DESC, category ASC
  `).all() as Array<{ source: string; category: string; count: number }>;
}
```

- [x] **Bước 2: Thêm method `listByCategory()`**

Trong `DocsDatabase`:

```ts
listByCategory(category: string, limit = 50): SearchResult[] {
  return this.db.prepare(`
    SELECT
      doc_id as docId,
      source,
      rel_path as relPath,
      title,
      category,
      summary,
      0 as score
    FROM documents
    WHERE lower(category) = lower(?)
    ORDER BY title ASC
    LIMIT ?
  `).all(category, limit) as SearchResult[];
}
```

- [x] **Bước 3: Cập nhật `browse` handler**

`browse` không còn dùng map hard-code. Khi không có `category`, trả danh sách categories từ DB. Khi có `category`, gọi `listByCategory(category, limit)`.

- [x] **Bước 4: Test build**

Chạy:

```powershell
npm run build
npm test
```

Kỳ vọng:

```text
Vitest báo tất cả test files pass với exit code 0.
```

- [x] **Bước 5: Commit**

```powershell
git add src/docs/docs-db.ts src/mcp-tools.ts tests/docs-db.test.ts
git commit -m "feat: browse generated documentation categories"
```

---

## Tác vụ 9: Cập nhật README và tài liệu sử dụng

**Tệp:**
- Sửa: `README.md`
- Sửa: `SMART_QUERY_GUIDE.md`
- Sửa: `ERROR_COLLECTION_GUIDE.md`
- Sửa: `CODE_REVIEW.md`

- [x] **Bước 1: Cập nhật tool list**

README phải liệt kê đúng 8 tools:

- `smart_query`
- `search`
- `get`
- `browse`
- `diagnose_error`
- `log_error`
- `list_common_errors`
- `manage_error_db`

- [x] **Bước 2: Ghi rõ search engine mới**

README cần mô tả:

- MCP build FTS5 index từ 3 nguồn docs.
- Lần khởi động đầu có thể mất thời gian nếu rebuild index.
- Error DB và docs index là local.
- Error DB nằm ở `~/.mql5-ea-mcp/mql5_errors.db`.
- Docs index nằm ở `~/.mql5-ea-mcp/docs_index.db`.
- ONNX search thuộc `MQL5_HELP`; Neural book dùng các chủ đề neural network/GPT/attention/perceptron.

- [x] **Bước 3: Ghi ví dụ sử dụng**

Thêm ví dụ:

```text
smart_query("OrderSend MqlTradeRequest")
search("datetime session filters", limit=5)
search("GPT transformer self attention", limit=5)
diagnose_error(log="ma_cross_ea.mq5(155,39) : error 256: undeclared identifier 'ResultCode'")
```

- [x] **Bước 4: Build và smoke test**

Chạy:

```powershell
npm run build
npm test
```

Kỳ vọng exit code: 0 cho cả hai command.

- [x] **Bước 5: Commit**

```powershell
git add README.md SMART_QUERY_GUIDE.md ERROR_COLLECTION_GUIDE.md CODE_REVIEW.md
git commit -m "docs: update mcp usage and tool documentation"
```

---

## Tác vụ 10: Xác minh cuối

**Tệp:**
- Không cần sửa source nếu các tác vụ trước đã pass.

- [x] **Bước 1: Build sạch**

Chạy:

```powershell
cd Experts\DucTri_dev\Demo\mql5-ea-mcp
Remove-Item -Recurse -Force build -ErrorAction SilentlyContinue
npm run build
```

Kỳ vọng:

```text
> mql5-ea-mcp@1.3.0 build
> tsc
```

Exit code: 0.

- [x] **Bước 2: Test đầy đủ**

Chạy:

```powershell
npm test
```

Kỳ vọng:

```text
PASS tests/html-extractor.test.ts
PASS tests/docs-db.test.ts
PASS tests/search-engine.test.ts
PASS tests/smart-query.test.ts
PASS tests/error-diagnosis.test.ts
```

- [x] **Bước 3: Smoke test boot MCP thủ công**

Chạy server local trong thời gian ngắn rồi dừng process:

```powershell
npm run build
$stderrPath = Join-Path $env:TEMP "mql5-ea-mcp-stderr.txt"
$stdoutPath = Join-Path $env:TEMP "mql5-ea-mcp-stdout.txt"
Remove-Item $stderrPath,$stdoutPath -ErrorAction SilentlyContinue
$proc = Start-Process node -ArgumentList "build/index.js" -NoNewWindow -PassThru -RedirectStandardError $stderrPath -RedirectStandardOutput $stdoutPath
Start-Sleep -Seconds 2
if ($proc.HasExited) {
  Get-Content $stderrPath -ErrorAction SilentlyContinue
  throw "MCP server exited during boot smoke test"
}
Stop-Process -Id $proc.Id
Get-Content $stderrPath -ErrorAction SilentlyContinue
```

Kỳ vọng stderr:

```text
Server in ra đường dẫn tài liệu, số record error DB, trạng thái docs index, rồi chờ MCP stdio connection mà không crash trong 2 giây đầu.
```

Không cần nhập MCP JSON thủ công trong smoke test này; mục tiêu chỉ là server boot không crash. Process được dừng chủ động sau khi xác nhận boot.

- [x] **Bước 4: Kiểm tra git diff**

Chạy:

```powershell
git diff --stat
```

Kỳ vọng:

```text
git diff --stat chỉ hiển thị thay đổi trong thư mục Experts/DucTri_dev/Demo/mql5-ea-mcp.
```

Không có thay đổi ngoài project `Experts/DucTri_dev/Demo/mql5-ea-mcp`.

Nếu có sửa TypeScript trong các tác vụ trước, `git diff --stat` phải bao gồm cả file tương ứng trong `build/` sau khi chạy `npm run build`, vì repo hiện dùng `build/` cho đường chạy `npx github:...`.

---

## Tiêu chí nghiệm thu

Kế hoạch được xem là hoàn tất khi:

- `npm run build` pass.
- `npm test` pass.
- `search("OrderSend")` trả `OrderSend` trong top 1.
- `search("datetime session filters")` trả chương trong `MQL5_Algo_Book` ở top 1 trên tập docs thật.
- `search("GPT transformer self attention")` tìm được tài liệu trong `Neural_Networks_Book`.
- `search("ONNX model inference")` trả tài liệu thuộc category `onnx-models` trong top 1; ONNX thuộc `MQL5_HELP`, không kỳ vọng ở Neural book.
- `smart_query("CopyBuffer")` trả cú pháp và lưu ý về indicator handle.
- `smart_query("OrderSend", mode="detailed")` trả nội dung chi tiết hơn quick mode và có mục `## Nội dung chi tiết`.
- `diagnose_error` parse được log compile và gợi ý `ResultRetcode()` cho lỗi `ResultCode`.
- `browse` dùng category sinh từ index, không còn danh sách hard-code.
- `get` lookup tài liệu qua API `DocsDatabase.findByReference()`, không truy cập private DB handle từ `mcp-tools.ts`.
- Output của `smart_query` và `get` luôn được truncate có kiểm soát.
- README mô tả đúng tool list và hành vi hiện tại.

---

## Ghi chú triển khai

- SQLite FTS5 phù hợp cho MCP vì MCP vốn là Node.js server và package đã có `better-sqlite3`. Đây không còn là rào cản như câu chuyện tích hợp vào skill.
- Không dùng Porter tokenizer cho MQL5 docs. Dùng `unicode61` để giữ tốt tên hàm/class như `OrderSend`, `CopyBuffer`, `MqlTradeRequest`.
- Error DB của người dùng vẫn tách khỏi docs index. Không ghi lỗi cá nhân vào docs source.
- Docs index dùng cache invalidation theo `{source, relPath, mtimeMs, size}` ngay từ phase này để tránh rebuild toàn bộ mỗi startup.
- Nếu Cheerio extraction bỏ sót trang đặc biệt, thêm fixture nhỏ và test regression trước khi sửa extractor.
