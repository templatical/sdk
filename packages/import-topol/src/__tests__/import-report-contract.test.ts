import { describe, expect, it } from "vitest";
import type { ImportReportEntry, ImportResult } from "@templatical/types";
import { convertTopolTemplate } from "../converter";
import type {
  ImportReportEntry as PackageEntry,
  ImportResult as PackageResult,
} from "../index";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

const design = {
  tagName: "mj-global-style",
  attributes: {},
  children: [
    {
      tagName: "mj-body",
      attributes: {},
      children: [
        {
          tagName: "mj-section",
          attributes: {},
          children: [
            {
              tagName: "mj-column",
              attributes: { width: "100%" },
              children: [
                { tagName: "mj-text", attributes: {}, content: "<p>Hi</p>" },
              ],
            },
          ],
        },
      ],
    },
  ],
};

describe("Topol import report contract", () => {
  it("re-exports the shared types and returns sourceType, blockType and customFonts", () => {
    const entries: Assert<Equal<ImportReportEntry, PackageEntry>> = true;
    const resultType: Assert<Equal<ImportResult, PackageResult>> = true;
    const { customFonts, report } = convertTopolTemplate(design);

    expect(entries).toBe(true);
    expect(resultType).toBe(true);
    expect(customFonts).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.entries).toEqual([
      {
        sourceType: "mj-section",
        blockType: "section",
        status: "converted",
      },
      {
        sourceType: "mj-text",
        blockType: "paragraph",
        status: "converted",
      },
    ]);
    expect(report.summary).toEqual({
      total: 2,
      converted: 2,
      approximated: 0,
      htmlFallback: 0,
      skipped: 0,
    });
  });
});
