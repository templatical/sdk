import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createDefaultTemplateContent } from "../src/template";
import type {
  ConversionStatus,
  ImportReport,
  ImportReportEntry,
  ImportResult,
} from "../src/import-report";
import type { ImportReportEntry as MainEntry } from "../src/index";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

const entry: ImportReportEntry = {
  sourceType: "mj-text",
  blockType: "paragraph",
  status: "converted",
};
const skipped: ImportReportEntry = {
  sourceType: "mj-raw",
  blockType: null,
  status: "skipped",
  note: "empty",
};
const report: ImportReport = {
  entries: [entry, skipped],
  warnings: ['Dropped metadata "subject": the host owns this field.'],
  summary: {
    total: 2,
    converted: 1,
    approximated: 0,
    htmlFallback: 0,
    skipped: 1,
  },
};

describe("import report contract", () => {
  it("names sourceType and blockType and counts every status", () => {
    const same: Assert<Equal<ImportReportEntry, MainEntry>> = true;
    const status: ConversionStatus = "html-fallback";
    expect(same).toBe(true);
    expect(status).toBe("html-fallback");
    expect(report.entries).toEqual([
      {
        sourceType: "mj-text",
        blockType: "paragraph",
        status: "converted",
      },
      {
        sourceType: "mj-raw",
        blockType: null,
        status: "skipped",
        note: "empty",
      },
    ]);
    expect(report.summary).toEqual({
      total: 2,
      converted: 1,
      approximated: 0,
      htmlFallback: 0,
      skipped: 1,
    });
    expect(report.warnings).toEqual([
      'Dropped metadata "subject": the host owns this field.',
    ]);
  });

  it("requires customFonts, empty when the source names none", () => {
    const result: ImportResult = {
      content: createDefaultTemplateContent(),
      report,
      customFonts: [],
    };
    expect(result.customFonts).toEqual([]);
    expect(result.content.blocks).toEqual([]);
    expect(result.report.summary.total).toBe(2);
  });

  it("is exported from the main entry and not from internal", () => {
    const index = readFileSync(
      new URL("../src/index.ts", import.meta.url),
      "utf8",
    );
    const internal = readFileSync(
      new URL("../src/internal.ts", import.meta.url),
      "utf8",
    );
    expect(index).toContain('from "./import-report"');
    expect(index).toContain("ImportResult");
    expect(internal).not.toContain("ImportReport");
    expect(internal).not.toContain("import-report");
  });
});
