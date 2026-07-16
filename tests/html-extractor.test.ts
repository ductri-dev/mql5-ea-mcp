import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { extractHtmlDoc } from "../src/docs/html-extractor";

const fixtureRoot = join(process.cwd(), "tests", "fixtures", "docs");

describe("extractHtmlDoc", () => {
  it("extracts title, category, syntax, parameters, returns and example from a HelpMan function page", () => {
    const absPath = join(fixtureRoot, "MQL5_HELP", "trading", "ordersend.htm");
    const html = readFileSync(absPath, "utf8");

    const doc = extractHtmlDoc({
      html,
      absPath,
      relPath: "trading/ordersend.htm",
      source: "MQL5_HELP",
    });

    expect(doc.title).toBe("OrderSend");
    expect(doc.category).toBe("trade-functions");
    expect(doc.syntax).toContain("bool  OrderSend");
    expect(doc.parameters).toContain("request");
    expect(doc.returns).toContain("Returns true");
    expect(doc.example).toContain("MqlTradeRequest");
    expect(doc.notes.join("\n")).toContain("retcode");
    expect(doc.aliases).toContain("ordersend");
  });

  it("extracts first matching signature and notes from CopyBuffer", () => {
    const absPath = join(fixtureRoot, "MQL5_HELP", "indicators", "copybuffer.htm");
    const html = readFileSync(absPath, "utf8");

    const doc = extractHtmlDoc({
      html,
      absPath,
      relPath: "indicators/copybuffer.htm",
      source: "MQL5_HELP",
    });

    expect(doc.title).toBe("CopyBuffer");
    expect(doc.syntax).toContain("int  CopyBuffer");
    expect(doc.syntax).toContain("indicator_handle");
    expect(doc.notes.join("\n")).toContain("requested timeseries");
  });

  it("extracts book headings from HelpMan H3 pages", () => {
    const absPath = join(fixtureRoot, "Neural_Networks_Book", "5_3_1_gpt_description.htm");
    const html = readFileSync(absPath, "utf8");

    const doc = extractHtmlDoc({
      html,
      absPath,
      relPath: "5_3_1_gpt_description.htm",
      source: "Neural_Networks_Book",
    });

    expect(doc.title).toContain("architecture");
    expect(doc.category).toBe("5-3-gpt-architecture");
    expect(doc.contentText).toContain("Self-Attention");
  });
});
