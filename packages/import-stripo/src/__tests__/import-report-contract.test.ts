import { describe, expect, it } from "vitest";
import type { ImportReportEntry, ImportResult } from "@templatical/types";
import { convertStripoTemplate } from "../converter";
import type {
  ImportReportEntry as PackageEntry,
  ImportResult as PackageResult,
} from "../index";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

const HTML = `<!doctype html><html><body><h1>Loose heading</h1><p>Loose copy.</p></body></html>`;

describe("Stripo import report contract", () => {
  it("re-exports the shared types and returns sourceType, blockType and customFonts", () => {
    const entries: Assert<Equal<ImportReportEntry, PackageEntry>> = true;
    const resultType: Assert<Equal<ImportResult, PackageResult>> = true;
    const { customFonts, report } = convertStripoTemplate(HTML);

    expect(entries).toBe(true);
    expect(resultType).toBe(true);
    expect(customFonts).toEqual([]);
    expect(report.warnings).toEqual([
      "No Stripo class attributes found; converted as generic HTML.",
    ]);
    expect(report.entries).toEqual([
      { sourceType: "h1", blockType: "title", status: "converted" },
      { sourceType: "p", blockType: "paragraph", status: "converted" },
      {
        sourceType: "body",
        blockType: "section",
        status: "converted",
        note: "Loose top-level content was grouped into a synthetic single-column section.",
      },
    ]);
    expect(report.summary).toEqual({
      total: 3,
      converted: 3,
      approximated: 0,
      htmlFallback: 0,
      skipped: 0,
    });
  });
});
