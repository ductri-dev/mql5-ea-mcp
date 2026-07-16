import { existsSync, mkdtempSync, rmSync } from "fs";
import { readdir } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { afterEach, describe, expect, it } from "vitest";
import { buildPrebuiltIndex } from "../src/docs/build-prebuilt-index";
import { callTool, closeDocsDb } from "../src/mcp-tools";

const originalDataDir = process.env.MQL5_EA_DATA_DIR;
const originalCacheDir = process.env.MQL5_EA_CACHE_DIR;

afterEach(() => {
  closeDocsDb();
  if (originalDataDir === undefined) delete process.env.MQL5_EA_DATA_DIR;
  else process.env.MQL5_EA_DATA_DIR = originalDataDir;
  if (originalCacheDir === undefined) delete process.env.MQL5_EA_CACHE_DIR;
  else process.env.MQL5_EA_CACHE_DIR = originalCacheDir;
});

describe("MCP documentation initialization", () => {
  it("answers from a copied prebuilt index without reading source roots at runtime", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-mcp-prebuilt-"));
    const dataDir = join(tempDir, "data");
    const cacheDir = join(tempDir, "cache");

    try {
      await buildPrebuiltIndex({
        baseDir: join(process.cwd(), "tests", "fixtures", "docs"),
        dataDir,
      });
      process.env.MQL5_EA_DATA_DIR = dataDir;
      process.env.MQL5_EA_CACHE_DIR = cacheDir;

      const response = await callTool("smart_query", { query: "OrderSend", mode: "quick" });

      expect(response.isError).toBeUndefined();
      expect(response.content[0].text).toContain("# OrderSend");
      expect(existsSync(cacheDir)).toBe(true);
      await expect(readdir(cacheDir)).resolves.toHaveLength(1);
    } finally {
      closeDocsDb();
      rmSync(tempDir, { recursive: true, force: true });
    }
  }, 15_000);
});
