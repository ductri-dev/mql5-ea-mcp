import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { ErrorDatabase } from "../src/error-db";

describe("ErrorDatabase", () => {
  it("finds similar errors with extra noisy query terms", () => {
    const tempDir = mkdtempSync(join(tmpdir(), "mql5-errors-"));
    const db = new ErrorDatabase(join(tempDir, "errors.db"));

    try {
      db.addError({
        error_code: "256",
        error_message: "undeclared identifier 'ResultCode'",
        solution: "Trong CTrade MQL5 dùng ResultRetcode() thay cho ResultCode().",
        related_docs: "CTrade ResultRetcode",
      });

      const results = db.searchSimilarErrors("compile failed ResultRetcode unknown helper");

      expect(results[0]?.error_code).toBe("256");
      expect(results[0]?.error_message).toContain("ResultCode");
      expect(results[0]?.relevance_score).toBeGreaterThan(0);
    } finally {
      db.close();
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
