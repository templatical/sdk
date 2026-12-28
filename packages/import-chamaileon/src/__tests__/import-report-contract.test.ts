import { describe, expect, it } from "vitest";
import type { ImportReportEntry, ImportResult } from "@templatical/types";
import { convertChamaileonTemplate } from "../converter";
import type {
  ImportReportEntry as PackageEntry,
  ImportResult as PackageResult,
} from "../index";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

describe("Chamaileon import report contract", () => {
  it("re-exports the shared types and returns sourceType, blockType and customFonts", () => {
    const entries: Assert<Equal<ImportReportEntry, PackageEntry>> = true;
    const resultType: Assert<Equal<ImportResult, PackageResult>> = true;
    const { customFonts, report } = convertChamaileonTemplate(
      JSON.stringify({ body: { type: "body", children: [{ type: 42 }] } }),
    );

    expect(entries).toBe(true);
    expect(resultType).toBe(true);
    expect(customFonts).toEqual([]);
    expect(report.entries).toEqual([
      {
        sourceType: "42",
        blockType: "html",
        status: "html-fallback",
        note: "42 has no Templatical block equivalent; the original node is preserved as JSON.",
      },
    ]);
    expect(report.summary).toEqual({
      total: 1,
      converted: 0,
      approximated: 0,
      htmlFallback: 1,
      skipped: 0,
    });
  });
});
