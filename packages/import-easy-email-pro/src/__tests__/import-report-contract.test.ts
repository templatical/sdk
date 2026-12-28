import { describe, expect, it } from "vitest";
import type { ImportReportEntry, ImportResult } from "@templatical/types";
import { convertEasyEmailProTemplate } from "../converter";
import type {
  ImportReportEntry as PackageEntry,
  ImportResult as PackageResult,
} from "../index";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

describe("Easy Email Pro import report contract", () => {
  it("re-exports the shared types and returns sourceType, blockType and customFonts", () => {
    const entries: Assert<Equal<ImportReportEntry, PackageEntry>> = true;
    const resultType: Assert<Equal<ImportResult, PackageResult>> = true;
    const { customFonts, report } = convertEasyEmailProTemplate({
      type: "page",
      children: [{ type: "page-footer" }],
    });

    expect(entries).toBe(true);
    expect(resultType).toBe(true);
    expect(customFonts).toEqual([]);
    expect(report.entries).toEqual([
      {
        sourceType: "page-footer",
        blockType: null,
        status: "skipped",
        note: "An empty page-footer produces nothing.",
      },
    ]);
    expect(report.warnings).toEqual([
      "No convertible content was found in the Easy Email Pro page. Check that page.children holds at least one standard-section.",
    ]);
    expect(report.summary).toEqual({
      total: 1,
      converted: 0,
      approximated: 0,
      htmlFallback: 0,
      skipped: 1,
    });
  });
});
