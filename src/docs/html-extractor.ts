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

function nodeText($: cheerio.CheerioAPI, node: cheerio.Cheerio<any>): string {
  const clone = node.clone();
  clone.find("br").replaceWith("\n");
  return normalizeWhitespace(clone.text());
}

function codeText($: cheerio.CheerioAPI, node: cheerio.Cheerio<any>): string {
  const clone = node.clone();
  clone.find("br").replaceWith("\n");
  return clone
    .text()
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isHeadingNode($: cheerio.CheerioAPI, node: cheerio.Cheerio<any>): boolean {
  if (!node.length) return false;
  return node.is(HEADING_SELECTOR) || node.find(".f_H1,.f_H2,.f_H3,.f_BoldTitles").length > 0;
}

function allBlocks($: cheerio.CheerioAPI): any[] {
  const root = $("#help").length ? $("#help") : $("body");
  return root.find(BLOCK_SELECTOR).toArray();
}

function blockText($: cheerio.CheerioAPI, el: any): string {
  return nodeText($, $(el));
}

function findHeading($: cheerio.CheerioAPI, names: string[]): any | undefined {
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
