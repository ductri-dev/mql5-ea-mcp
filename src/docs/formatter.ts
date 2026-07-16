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

export function formatDocDetailed(doc: ExtractedDoc): string {
  const parts = [`# ${doc.title}`, "", doc.summary];
  if (doc.headings.length) parts.push("", "## Mục", ...doc.headings.slice(0, 12).map((heading) => `- ${heading}`));
  if (doc.syntax) parts.push("", "## Cú pháp", truncate(doc.syntax, 1800));
  if (doc.parameters) parts.push("", "## Tham số", truncate(doc.parameters, 1400));
  if (doc.returns) parts.push("", "## Giá trị trả về", truncate(doc.returns, 800));
  if (doc.example) parts.push("", "## Ví dụ", "```mql5", truncate(doc.example, 1800), "```");
  if (doc.notes.length) parts.push("", "## Lưu ý", ...doc.notes.map((note) => `- ${truncate(note, 500)}`));
  parts.push("", "## Nội dung chi tiết", truncate(doc.contentText, 3500));
  parts.push("", `Nguồn: ${doc.source}/${doc.relPath}`);
  return parts.join("\n");
}
