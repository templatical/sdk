import { SdkError } from "@templatical/types";
import type { ImportReportEntry, ImportResult } from "@templatical/types";
import { describe, expect, it } from "vitest";
import { convertUnlayerTemplate } from "../converter";
import type { UnlayerTemplate } from "../types";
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
  "Invalid Unlayer template: missing body.rows. Ensure you are passing a valid Unlayer JSON design (the output of editor.saveDesign).";

const template = {
  body: {
    values: {},
    rows: [
      {
        cells: [1],
        columns: [
          {
            values: {},
            contents: [{ type: "text", values: { text: "Hi" } }],
          },
        ],
        values: {},
      },
    ],
  },
} as UnlayerTemplate;

function refusal(input: UnlayerTemplate | string): unknown {
  try {
    convertUnlayerTemplate(input);
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("Unlayer import report contract", () => {
  it("re-exports the shared types and names sourceType and blockType", () => {
    const entries: Assert<Equal<ImportReportEntry, PackageEntry>> = true;
    const resultType: Assert<Equal<ImportResult, PackageResult>> = true;
    const { customFonts, report } = convertUnlayerTemplate(template);

    expect(entries).toBe(true);
    expect(resultType).toBe(true);
    expect(customFonts).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.entries).toEqual([
      {
        sourceType: "text",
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

  it("accepts the same design as a JSON string", () => {
    const fromObject = convertUnlayerTemplate(template);
    const fromString = convertUnlayerTemplate(JSON.stringify(template));

    expect(fromString.customFonts).toEqual([]);
    expect(fromString.report).toEqual(fromObject.report);
    expect(fromString.content.settings).toEqual(fromObject.content.settings);
    expect(fromString.content.blocks.map((block) => block.type)).toEqual(
      fromObject.content.blocks.map((block) => block.type),
    );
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
