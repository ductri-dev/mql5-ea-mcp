import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { DocsDatabase } from "../src/docs/docs-db";
import { SearchEngine } from "../src/docs/search-engine";
import { ExtractedDoc } from "../src/docs/types";
import { extractHtmlDoc } from "../src/docs/html-extractor";

function makeDoc(overrides: Partial<ExtractedDoc>): ExtractedDoc {
  return {
    docId: overrides.docId ?? "MQL5_HELP:test.htm",
    source: overrides.source ?? "MQL5_HELP",
    relPath: overrides.relPath ?? "test.htm",
    title: overrides.title ?? "Test",
    category: overrides.category ?? "general",
    headings: overrides.headings ?? [],
    summary: overrides.summary ?? "",
    contentText: overrides.contentText ?? "",
    aliases: overrides.aliases ?? [],
    notes: overrides.notes ?? [],
    syntax: overrides.syntax,
    parameters: overrides.parameters,
    returns: overrides.returns,
    example: overrides.example,
  };
}

function insertActualDoc(db: DocsDatabase, source: ExtractedDoc["source"], relPath: string): void {
  const absPath = join(process.cwd(), source, relPath);
  const html = readFileSync(absPath, "utf8");
  db.insert(extractHtmlDoc({ html, absPath, relPath, source }));
}

describe("SearchEngine", () => {
  it("prefers exact function matches over broad content matches", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-search-"));
    let db: DocsDatabase | undefined;
    try {
      db = new DocsDatabase(join(tempDir, "docs.db"));
      await db.rebuildFromRoot(join(process.cwd(), "tests", "fixtures", "docs"));
      const engine = new SearchEngine(db);

      const results = engine.search("OrderSend", 5);
      expect(results[0].title).toBe("OrderSend");
    } finally {
      if (db) db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("finds book content by concept query", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-search-"));
    let db: DocsDatabase | undefined;
    try {
      db = new DocsDatabase(join(tempDir, "docs.db"));
      await db.rebuildFromRoot(join(process.cwd(), "tests", "fixtures", "docs"));
      const engine = new SearchEngine(db);

      const results = engine.search("datetime session filters", 5);
      expect(results[0].source).toBe("MQL5_Algo_Book");
    } finally {
      if (db) db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("prefers docs that cover distinctive query terms in title/category over noisy partial content matches", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-search-"));
    let db: DocsDatabase | undefined;
    try {
      db = new DocsDatabase(join(tempDir, "docs.db"));
      db.insert(makeDoc({
        docId: "MQL5_HELP:fuzzy.htm",
        relPath: "fuzzy.htm",
        title: "Fuzzy systems",
        category: "fuzzy-logic",
        summary: "Model inference for fuzzy models.",
        contentText: "model inference ".repeat(80),
        aliases: ["fuzzy"],
      }));
      db.insert(makeDoc({
        docId: "MQL5_HELP:onnx_intro.htm",
        relPath: "onnx_intro.htm",
        title: "ONNX Models in Machine Learning",
        category: "onnx-models",
        summary: "Run ONNX model inference from MQL5.",
        contentText: "ONNX model inference OnnxRun OnnxCreate.",
        aliases: ["onnx", "onnxrun"],
      }));

      const engine = new SearchEngine(db);
      const results = engine.search("ONNX model inference", 2);

      expect(results[0].title).toBe("ONNX Models in Machine Learning");
    } finally {
      if (db) db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("ranks real ONNX pages above unrelated fuzzy logic content for ONNX inference queries", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-search-"));
    let db: DocsDatabase | undefined;
    try {
      db = new DocsDatabase(join(tempDir, "docs.db"));
      insertActualDoc(db, "MQL5_HELP", "fuzzy_logic.htm");
      insertActualDoc(db, "MQL5_HELP", "onnx_intro.htm");
      insertActualDoc(db, "MQL5_HELP", "onnxcreate.htm");
      insertActualDoc(db, "MQL5_HELP", "onnxrun.htm");

      const engine = new SearchEngine(db);
      const results = engine.search("ONNX model inference", 5);

      expect(results[0].category).toBe("onnx-models");
    } finally {
      if (db) db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("prefers book concept chapters over API pages that only match repeated generic terms", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-search-"));
    let db: DocsDatabase | undefined;
    try {
      db = new DocsDatabase(join(tempDir, "docs.db"));
      db.insert(makeDoc({
        docId: "MQL5_HELP:symbolinfosessiontrade.htm",
        relPath: "symbolinfosessiontrade.htm",
        title: "SymbolInfoSessionTrade",
        category: "market-info",
        summary: "Gets data about trading sessions.",
        contentText: "session filters ".repeat(80),
        aliases: ["symbolinfosessiontrade"],
      }));
      db.insert(makeDoc({
        docId: "MQL5_Algo_Book:2_2_6_datetime.htm",
        source: "MQL5_Algo_Book",
        relPath: "2_2_6_datetime.htm",
        title: "2.2.6 Date and time",
        category: "programming-fundamentals",
        summary: "datetime values can monitor trading hours, news publications, timeouts, and session filters.",
        contentText: "datetime session filters TimeCurrent TimeTradeServer MqlDateTime.",
        aliases: ["datetime", "date-and-time"],
      }));

      const engine = new SearchEngine(db);
      const results = engine.search("datetime session filters", 2);

      expect(results[0].source).toBe("MQL5_Algo_Book");
    } finally {
      if (db) db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("ranks real Algo Book datetime/session chapters above API reference pages for concept queries", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-search-"));
    let db: DocsDatabase | undefined;
    try {
      db = new DocsDatabase(join(tempDir, "docs.db"));
      insertActualDoc(db, "MQL5_HELP", "symbolinfosessiontrade.htm");
      insertActualDoc(db, "MQL5_HELP", "symbolinfosessionquote.htm");
      insertActualDoc(db, "MQL5_Algo_Book", "2_2_6_datetime.htm");
      insertActualDoc(db, "MQL5_Algo_Book", "6_1_6_symbols_sessions.htm");
      insertActualDoc(db, "MQL5_Algo_Book", "7_2_4_custom_symbols_sessions.htm");

      const engine = new SearchEngine(db);
      const results = engine.search("datetime session filters", 5);

      expect(results[0].source).toBe("MQL5_Algo_Book");
    } finally {
      if (db) db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
