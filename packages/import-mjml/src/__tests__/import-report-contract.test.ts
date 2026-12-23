import { describe, expect, it } from "vitest";
import type { ImportReportEntry, ImportResult } from "@templatical/types";
import { convertMjmlTemplate } from "../converter";
import type {
  ImportReportEntry as PackageEntry,
  ImportResult as PackageResult,
} from "../index";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

describe("MJML import report contract", () => {
  it("re-exports the shared types and returns sourceType, blockType and customFonts", () => {
    const entries: Assert<Equal<ImportReportEntry, PackageEntry>> = true;
    const resultType: Assert<Equal<ImportResult, PackageResult>> = true;
    const { customFonts, report } = convertMjmlTemplate(
      "<mjml><mj-body><mj-text>Visible</mj-text></mj-body></mjml>",
    );

    expect(entries).toBe(true);
    expect(resultType).toBe(true);
    expect(customFonts).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.entries).toEqual([
      {
        sourceType: "mj-text",
        blockType: "paragraph",
        status: "converted",
      },
    ]);
    expect(report.summary).toEqual({
      total: 1,
      converted: 1,
      approximated: 0,
      htmlFallback: 0,
      skipped: 0,
    });
  });
});
