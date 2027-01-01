import { describe, expect, it } from "vitest";
import type { Block, FontFamily, ParsedColor } from "../src";
import {
  createTableBlock,
  CURRENT_SCHEMA_VERSION,
  formatFontFamilies,
  isGenericFontFamily,
  migrateBlocks,
  parseColor,
  parseFontFamilies,
  TemplateSchemaVersionError,
} from "../src";

// Through the main entry: these are public and covered by semver.
describe("public helpers on the main entry", () => {
  it.each<[unknown, ParsedColor]>([
    ["RGB(255, 0, 0)", { kind: "color", value: "#ff0000" }],
    ["#F00", { kind: "color", value: "#ff0000" }],
    ["rgba(0, 0, 0, 0.5)", { kind: "color", value: "rgba(0, 0, 0, 0.5)" }],
    ["#00000000", { kind: "transparent" }],
    ["transparent", { kind: "transparent" }],
    ["", { kind: "unset" }],
    [null, { kind: "unset" }],
    ["inherit", { kind: "unset" }],
    ["none", { kind: "unset" }],
    ["hsl(0, 100%, 50%)", { kind: "invalid", value: "hsl(0, 100%, 50%)" }],
    ["currentColor", { kind: "invalid", value: "currentColor" }],
    [7, { kind: "invalid", value: 7 }],
  ])("parseColor(%j)", (input, expected) => {
    expect(parseColor(input)).toEqual(expected);
  });

  it("reads and writes a font list", () => {
    const families: FontFamily[] = parseFontFamilies(
      '"Foo, Bar", Arial, sans-serif',
    );
    expect(families).toEqual([
      { name: "Foo, Bar", quoted: true },
      { name: "Arial", quoted: false },
      { name: "sans-serif", quoted: false },
    ]);
    expect(families.map(isGenericFontFamily)).toEqual([false, false, true]);
    expect(formatFontFamilies(families)).toBe("'Foo, Bar', Arial, sans-serif");
  });

  describe("migrateBlocks", () => {
    const stored = (content: string): Block[] => [
      createTableBlock({
        rows: [{ id: "r", cells: [{ id: "c", content }] }],
      }),
    ];
    const cell = (blocks: Block[]) =>
      blocks[0].type === "table" ? blocks[0].rows[0].cells[0].content : null;

    it.each([0, undefined])("migrates blocks stored at %s once", (version) => {
      const before = stored("Fish & Chips <b>x</b>");
      const migrated = migrateBlocks(before, version);
      expect(cell(migrated)).toBe("Fish &amp; Chips &lt;b&gt;x&lt;/b&gt;");
      expect(cell(before)).toBe("Fish & Chips <b>x</b>");
      expect(migrateBlocks(migrated, CURRENT_SCHEMA_VERSION)).toBe(migrated);
    });

    it.each([
      [[], null, "invalid_schema_version"],
      [[], CURRENT_SCHEMA_VERSION + 1, "schema_version_unsupported"],
      ["no array", 0, "invalid_template"],
    ])("refuses %j at version %s with %s", (blocks, version, code) => {
      let error: unknown;
      try {
        migrateBlocks(blocks, version);
      } catch (caught) {
        error = caught;
      }
      expect(error).toBeInstanceOf(TemplateSchemaVersionError);
      expect((error as TemplateSchemaVersionError).code).toBe(code);
    });
  });
});
