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
    let db: DocsDatabase | undefined;
    try {
      db = new DocsDatabase(join(tempDir, "docs.db"));
      await db.rebuildFromRoot(join(process.cwd(), "tests", "fixtures", "docs"));
      const engine = new SmartQueryEngine(new SearchEngine(db), db);

      const result = await engine.query("OrderSend", "quick");
      expect(result.answer).toContain("bool OrderSend");
      expect(result.answer).toContain("MqlTradeRequest");
    } finally {
      if (db) db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("returns CopyBuffer syntax and indicator-handle note", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-smart-"));
    let db: DocsDatabase | undefined;
    try {
      db = new DocsDatabase(join(tempDir, "docs.db"));
      await db.rebuildFromRoot(join(process.cwd(), "tests", "fixtures", "docs"));
      const engine = new SmartQueryEngine(new SearchEngine(db), db);

      const result = await engine.query("CopyBuffer", "quick");
      expect(result.answer).toContain("int CopyBuffer");
      expect(result.answer).toContain("indicator_handle");
      expect(result.answer).toContain("requested timeseries");
    } finally {
      if (db) db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("returns more complete content in detailed mode than quick mode", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-smart-"));
    let db: DocsDatabase | undefined;
    try {
      db = new DocsDatabase(join(tempDir, "docs.db"));
      await db.rebuildFromRoot(join(process.cwd(), "tests", "fixtures", "docs"));
      const engine = new SmartQueryEngine(new SearchEngine(db), db);

      const quick = await engine.query("OrderSend", "quick");
      const detailed = await engine.query("OrderSend", "detailed");

      expect(detailed.answer).toContain("## Nội dung chi tiết");
      expect(detailed.answer.length).toBeGreaterThan(quick.answer.length + 100);
      expect(detailed.estimatedTokens).toBeGreaterThan(quick.estimatedTokens);
    } finally {
      if (db) db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
