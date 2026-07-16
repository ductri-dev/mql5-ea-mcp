import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { DocsDatabase } from "../src/docs/docs-db";

describe("DocsDatabase", () => {
  it("indexes documents and searches title/content with FTS5", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-docs-db-"));
    let db: DocsDatabase | undefined;
    try {
      db = new DocsDatabase(join(tempDir, "docs.db"));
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

      // Test listCategories
      const categories = db.listCategories();
      expect(categories.length).toBeGreaterThan(0);
      expect(categories.some((c) => c.category === "trade-functions")).toBe(true);

      // Test listByCategory
      const byCategory = db.listByCategory("trade-functions");
      expect(byCategory.length).toBeGreaterThan(0);
      expect(byCategory[0].title).toBe("OrderSend");

      expect(db.findByReference("MQL5_HELP:trading/ordersend.htm")?.title).toBe("OrderSend");
      expect(db.findByReference("trading/ordersend.htm")?.title).toBe("OrderSend");
      expect(db.findByReference("OrderSend")?.title).toBe("OrderSend");
    } finally {
      if (db) db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
