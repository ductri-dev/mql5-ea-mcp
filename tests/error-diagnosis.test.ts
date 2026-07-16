import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { parseCompileErrors, migrationHintsFor } from "../src/error-diagnosis";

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

  it("provides migration hints for undeclared identifier 'ResultCode'", () => {
    const log = readFileSync(join(process.cwd(), "tests", "fixtures", "compile-errors.log"), "utf8");
    const errors = parseCompileErrors(log);
    const hints = migrationHintsFor(errors[0]);

    expect(hints).toHaveLength(1);
    expect(hints[0].message).toContain("ResultRetcode()");
    expect(hints[0].query).toBe("CTrade ResultRetcode");
  });
});
