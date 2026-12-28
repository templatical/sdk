import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "../../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("colour contract migration guidance", () => {
  it("names the installed CLI command in both API guides", () => {
    for (const prefix of ["", "de/"])
      expect(read(`apps/docs/${prefix}api/types.md`)).toContain(
        "npx -y @templatical/template-tools validate <file>",
      );
  });

  for (const importer of ["html", "stripo", "unlayer"]) {
    it(`documents transparent button fills for ${importer} in both languages`, () => {
      const english = read(`apps/docs/guide/migration-from-${importer}.md`);
      expect(english).toContain('stored as `"transparent"`');
      expect(english).toContain("overrides the");
      const german = read(`apps/docs/de/guide/migration-from-${importer}.md`);
      expect(german).toContain('als `"transparent"` gespeichert');
      expect(german).toContain("überschreibt den");
    });
  }

  for (const [importer, source] of [
    ["chamaileon", "divider"],
    ["easy-email-pro", "standard-divider"],
    ["mjml", "mj-divider"],
    ["topol", "mj-divider"],
  ]) {
    for (const [prefix, language] of [
      ["", "English"],
      ["de/", "German"],
    ]) {
      it(`documents undrawn ${importer} divider outcomes in ${language}`, () => {
        const guide = read(
          `apps/docs/${prefix}guide/migration-from-${importer}.md`,
        );
        const row = guide
          .split("\n")
          .find((line) => line.startsWith(`| \`${source}\` |`));
        expect(row).toBeDefined();
        expect(row).toContain("`SpacerBlock`");
        expect(row).toContain("`converted`");
        expect(row).toContain("0px");
        expect(row).toContain("`skipped`");
      });
    }
  }
  for (const importer of ["beefree", "unlayer", "stripo", "html"]) {
    it(`describes alpha rounding for ${importer} in both languages`, () => {
      expect(read(`apps/docs/guide/migration-from-${importer}.md`)).toContain(
        "A partial alpha is rounded to three decimals; when the rounded value stays between 0 and 1, it is stored as `rgba(r, g, b, a)`.",
      );
      expect(
        read(`apps/docs/de/guide/migration-from-${importer}.md`),
      ).toContain(
        "Ein teilweises Alpha wird auf drei Nachkommastellen gerundet; liegt der gerundete Wert zwischen 0 und 1, wird es als `rgba(r, g, b, a)` gespeichert.",
      );
    });
  }
  it("documents optional and required unset colours", () => {
    expect(read("apps/docs/api/types.md")).toContain(
      'An unset optional colour is omitted; an unset required colour is stored as `""`.',
    );
    expect(read("apps/docs/de/api/types.md")).toContain(
      'Eine nicht gesetzte optionale Farbe wird weggelassen; eine nicht gesetzte erforderliche Farbe wird als `""` gespeichert.',
    );
  });
  for (const importer of ["beefree", "unlayer", "stripo"]) {
    it(`explains named CSS colours and hsl() for ${importer} in both languages`, () => {
      expect(read(`apps/docs/guide/migration-from-${importer}.md`)).toContain(
        "Recognised CSS colour names are stored as lowercase 6-digit hex (`#rrggbb`); `hsl()` is not read.",
      );
      expect(
        read(`apps/docs/de/guide/migration-from-${importer}.md`),
      ).toContain(
        "Erkannte CSS-Farbnamen werden als kleingeschriebenes 6-stelliges Hex (`#rrggbb`) gespeichert; `hsl()` wird nicht gelesen.",
      );
    });
  }

  it("explains optional and required unset colours in the skill", () => {
    expect(read("skills/templatical/reference/rules.md")).toContain(
      'omit an optional colour field to leave it unset; store `""` for a required colour.',
    );
  });

  it("uses a lowercase hex example in the skill", () => {
    expect(read("skills/templatical/reference/rules.md")).toContain(
      'hex strings (`"#4cbb17"`)',
    );
  });
});
