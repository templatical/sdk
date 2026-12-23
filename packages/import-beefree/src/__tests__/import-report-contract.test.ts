import { SdkError } from "@templatical/types";
import type { ImportReportEntry, ImportResult } from "@templatical/types";
import { describe, expect, it } from "vitest";
import { convertModuleBase } from "../block-mapper";
import { convertBeeFreeTemplate } from "../converter";
import type { BeeFreeTemplate, BeeFreeeModule } from "../types";
import type {
  ImportReportEntry as PackageEntry,
  ImportResult as PackageResult,
} from "../index";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Assert<T extends true> = T;

const INVALID =
  "Invalid Beefree template: missing page.rows. Ensure you are passing a valid Beefree JSON export.";

const template = {
  page: {
    rows: [
      {
        columns: [
          {
            "grid-columns": 12,
            modules: [
              {
                type: "mailup-bee-newsletter-modules-empty",
                descriptor: {},
              },
            ],
          },
        ],
      },
    ],
  },
} as BeeFreeTemplate;

function refusal(input: BeeFreeTemplate | string): unknown {
  try {
    convertBeeFreeTemplate(input);
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("BeeFree import report contract", () => {
  it("re-exports the shared types and names sourceType and blockType", () => {
    const entries: Assert<Equal<ImportReportEntry, PackageEntry>> = true;
    const resultType: Assert<Equal<ImportResult, PackageResult>> = true;
    const { customFonts, report } = convertBeeFreeTemplate(template);

    expect(entries).toBe(true);
    expect(resultType).toBe(true);
    expect(customFonts).toEqual([]);
    expect(report.entries).toEqual([
      {
        sourceType: "mailup-bee-newsletter-modules-empty",
        blockType: null,
        status: "skipped",
        note: "The module is empty.",
      },
    ]);
    expect(report.summary).toEqual({
      total: 1,
      converted: 0,
      approximated: 0,
      htmlFallback: 0,
      skipped: 1,
    });
  });

  it("accepts the same template as a JSON string", () => {
    const fromObject = convertBeeFreeTemplate(template);
    const fromString = convertBeeFreeTemplate(JSON.stringify(template));

    expect(fromString.customFonts).toEqual([]);
    expect(fromString.report).toEqual(fromObject.report);
    expect(fromString.content.settings).toEqual(fromObject.content.settings);
    expect(fromString.content.blocks).toEqual(fromObject.content.blocks);
  });

  it("reports a mapped kind with no converter as html-fallback", () => {
    const { entry } = convertModuleBase(
      {
        type: "mailup-bee-newsletter-modules-text",
        descriptor: {},
      } as BeeFreeeModule,
      [],
      {},
      "not-a-kind",
    );
    expect(entry).toEqual({
      sourceType: "mailup-bee-newsletter-modules-text",
      blockType: "html",
      status: "html-fallback",
    });
  });

  it("rejects unparseable JSON and JSON that is not an object", () => {
    for (const input of ["{", "null", "[]", "1", '"x"']) {
      const error = refusal(input);
      expect(error, input).toBeInstanceOf(SdkError);
      expect(error, input).toMatchObject({
        code: "invalid_source",
        message: INVALID,
      });
    }
  });
});
