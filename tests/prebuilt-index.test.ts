import { mkdtempSync, rmSync } from "fs";
import { mkdir, readFile, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { fingerprintDocs, installPrebuiltIndex } from "../src/docs/prebuilt-index";

describe("installPrebuiltIndex", () => {
  it("uses a stable SHA-256 fingerprint for the documentation corpus", async () => {
    const fixtureRoot = join(process.cwd(), "tests", "fixtures", "docs");

    const first = await fingerprintDocs(fixtureRoot);
    const second = await fingerprintDocs(fixtureRoot);

    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(second).toBe(first);
  });

  it("copies a bundled index once and reuses the versioned cache", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-prebuilt-index-"));
    const dataDir = join(tempDir, "data");
    const cacheDir = join(tempDir, "cache");

    try {
      await mkdir(dataDir, { recursive: true });
      await writeFile(join(dataDir, "docs_index.sqlite"), "prebuilt-index", { encoding: "utf8" });
      await writeFile(join(dataDir, "docs_index.manifest.json"), JSON.stringify({
        schemaVersion: 1,
        corpusHash: "a".repeat(64),
        documentCount: 3,
      }), { encoding: "utf8" });

      const first = await installPrebuiltIndex({ dataDir, cacheDir });
      const second = await installPrebuiltIndex({ dataDir, cacheDir });

      expect(first.installed).toBe(true);
      expect(second.installed).toBe(false);
      expect(second.dbPath).toBe(first.dbPath);
      await expect(readFile(first.dbPath, "utf8")).resolves.toBe("prebuilt-index");
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("rejects a malformed manifest before copying the index", async () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-prebuilt-index-"));
    const dataDir = join(tempDir, "data");
    const cacheDir = join(tempDir, "cache");

    try {
      await mkdir(dataDir, { recursive: true });
      await writeFile(join(dataDir, "docs_index.sqlite"), "prebuilt-index", { encoding: "utf8" });
      await writeFile(join(dataDir, "docs_index.manifest.json"), "{}", { encoding: "utf8" });

      await expect(installPrebuiltIndex({ dataDir, cacheDir }))
        .rejects.toThrow("Invalid prebuilt index manifest");
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
