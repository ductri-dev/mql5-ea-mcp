import { existsSync, mkdtempSync, rmSync } from "fs";
import { readFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { buildPrebuiltIndex } from "../src/docs/build-prebuilt-index";
import { DocsDatabase } from "../src/docs/docs-db";

describe("buildPrebuiltIndex", () => {
  it("writes a searchable SQLite index and matching manifest", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-build-index-"));
    const dataDir = join(tempDir, "data");
    const fixtureRoot = join(process.cwd(), "tests", "fixtures", "docs");

    try {
      const manifest = await buildPrebuiltIndex({ baseDir: fixtureRoot, dataDir });
      const dbPath = join(dataDir, "docs_index.sqlite");

      expect(manifest.documentCount).toBeGreaterThan(0);
      expect(existsSync(dbPath)).toBe(true);
      await expect(readFile(join(dataDir, "docs_index.manifest.json"), "utf8"))
        .resolves.toContain(manifest.corpusHash);

      const db = new DocsDatabase(dbPath);
      try {
        expect(db.search("OrderSend", 1)[0].title).toBe("OrderSend");
      } finally {
        db.close();
      }
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
