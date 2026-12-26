import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import ts from "typescript";
import * as types from "../../../packages/types/src";

const DOCS = join(import.meta.dirname, "..");
const ROOT = join(DOCS, "../..");
const read = (path: string) => readFileSync(join(DOCS, path), "utf8");

// Stored data a host keeps outside the SDK: a saved block's `schemaVersion`
// and countdown image URLs already in sent mail. Both broke a real upgrade
// when the docs left them out, and no type or runtime check reaches them.
describe("saved-blocks schemaVersion contract", () => {
  const section = (page: string, heading: string) => {
    const md = read(page);
    const start = md.indexOf(heading);
    expect(start, `${page} lacks ${heading}`).toBeGreaterThan(-1);
    return md.slice(start, md.indexOf("\n### ", start + heading.length));
  };

  it("states persist, 0-never-null, the re-escape and a pre-1.0 patch (EN)", () => {
    const text = section(
      "backend/saved-blocks.md",
      "### Stored version {#schema-version}",
    );
    expect(text).toMatch(/return it unchanged from `list` and `update`/);
    expect(text).toMatch(
      /An entry stored before 1\.0 is returned with `schemaVersion: 0`/,
    );
    expect(text).toMatch(/Never return `null`/);
    expect(text).toMatch(
      /Never return the current version for content that wasn't migrated/,
    );
    expect(text).not.toMatch(/omit/);
    expect(text).toContain("`schema_version_invalid`");
    expect(text).toContain("`Fish &amp;amp; Chips`");
    expect(text).toMatch(
      /A patch with `content` and no `schemaVersion` comes from an editor before 1\.0/,
    );
    // A 0.x save over a row a 1.0 editor already stored would mark escaped
    // cells as version 0, and the next load would escape them again.
    expect(text).toMatch(
      /store that content as version 0 only while the stored entry is still at version 0/,
    );
    expect(text).toMatch(
      /When the entry is already at version 1 \(a 1\.0 editor saved it\), refuse the patch/,
    );
    expect(text).toMatch(/Never store it under the version the entry had before/);
  });

  it("mirrors the section in German under the same anchor", () => {
    const text = section(
      "de/backend/saved-blocks.md",
      "### Gespeicherte Version {#schema-version}",
    );
    expect(text).toContain("`schema_version_invalid`");
    expect(text).toContain("`Fish &amp;amp; Chips`");
    expect(text).toMatch(/mit `schemaVersion: 0` zurückgegeben/);
    expect(text).toMatch(
      /nur dann als Version 0, wenn der gespeicherte Eintrag noch Version 0 hat/,
    );
    expect(text).toMatch(/bereits Version 1[\s\S]*lehnen Sie den Patch ab/);
    expect(text).not.toMatch(/fehlt der Schlüssel|ohne den Schlüssel/);
  });

  it("shows schemaVersion in the data shape on both pages", () => {
    for (const page of [
      "backend/saved-blocks.md",
      "de/backend/saved-blocks.md",
    ])
      expect(read(page).match(/ {2}schemaVersion: number;/g)).toHaveLength(3);
  });

  it("links the migration guide's SavedBlock row to the section", () => {
    expect(read("guide/migrating-to-1.md")).toMatch(
      /returned with `schemaVersion: 0`, never `null`\. See \[Saved blocks\]\(\/backend\/saved-blocks#schema-version\)/,
    );
    expect(read("de/guide/migrating-to-1.md")).toMatch(
      /mit `schemaVersion: 0` zurückgegeben, nie mit `null`\. Siehe \[Gespeicherte Blöcke\]\(\/de\/backend\/saved-blocks#schema-version\)/,
    );
  });

  it("puts the same rule in the skill's providers island", () => {
    const providers = readFileSync(
      join(ROOT, "skills/templatical/reference/providers.md"),
      "utf8",
    );
    expect(providers).toMatch(
      /`SavedBlock\.schemaVersion` is stored data[\s\S]*returned with\s+`schemaVersion: 0`[\s\S]*Never `null`/,
    );
    expect(providers).toMatch(
      /store that content as version 0 only while the\s+stored entry is still at version 0\. When the entry is already at version 1,\s+refuse the patch/,
    );
  });
});

describe("countdown image URLs already in sent mail", () => {
  it("keeps accepting the 0.x query key, and says why (EN + DE)", () => {
    expect(read("guide/countdown.md")).toMatch(
      /`readFields` reads `backgroundColor` when `digitBackgroundColor` is absent/,
    );
    expect(read("de/guide/countdown.md")).toMatch(
      /liest `readFields` `backgroundColor`, wenn `digitBackgroundColor` fehlt/,
    );
  });

  it("reads stored blocks in both shapes (EN + DE)", () => {
    for (const page of ["guide/countdown.md", "de/guide/countdown.md"])
      expect(read(page)).toContain("`digitBackgroundColor ?? backgroundColor`");
  });

  it("matches the example the guide includes", () => {
    const server = readFileSync(
      join(ROOT, "examples/countdown-image/src/server.ts"),
      "utf8",
    );
    expect(server).toMatch(
      /params\.has\("digitBackgroundColor"\)\s*\?\s*"digitBackgroundColor"\s*:\s*"backgroundColor"/,
    );
  });
});

describe("strings import over a template stored before 1.0", () => {
  it("says import writes nothing when no field applies (EN + DE)", () => {
    expect(read("api/template-tools.md")).toMatch(
      /When no field applies, import writes nothing, and `data` is `\{ applied: 0, rejected, skipped, migratedFrom \}` with no `file`/,
    );
    expect(read("de/api/template-tools.md")).toMatch(
      /Wird kein Feld übernommen, schreibt der Import nichts, und `data` ist `\{ applied: 0, rejected, skipped, migratedFrom \}` ohne `file`/,
    );
  });
});

// `applyOperations` reads an absent `schemaVersion` as current, so a backend
// that passes a 0.x editor's missing field on applies its table patch
// unchecked. Every page that describes the upgrade window shows one snippet.
describe("the operations upgrade window", () => {
  const SNIPPET = [
    "const schemaVersion = Number.isInteger(req.body.schemaVersion) ? req.body.schemaVersion : 0;",
    "const origin = req.body.origin ?? 'edit';",
  ].join("\n");
  const pages = [
    "guide/migrating-to-1.md",
    "de/guide/migrating-to-1.md",
    "backend/collaboration.md",
    "de/backend/collaboration.md",
  ];

  it.each(pages)("%s shows the window snippet", (page) => {
    expect(read(page)).toContain("```ts\n" + SNIPPET + "\n```");
  });

  it("labels the strict collaboration sample as the after-window version (EN + DE)", () => {
    expect(read("backend/collaboration.md")).toMatch(
      /The sample below is the version for after the window/,
    );
    expect(read("de/backend/collaboration.md")).toMatch(
      /Das Beispiel unten ist die Fassung für die Zeit nach dem Fenster/,
    );
  });

  it.each(pages)("%s says an absent schemaVersion reads as current", (page) => {
    expect(read(page)).toMatch(
      /`applyOperations` (reads|liest) (an absent or `undefined`|eine? fehlende?s? oder `undefined`) `schemaVersion`/,
    );
  });

  it("names every patch a 1.0 backend refuses from a 0.x editor (EN + DE guide)", () => {
    const en = read("guide/migrating-to-1.md");
    const order = en.slice(en.indexOf("## Upgrade order"), en.indexOf("## Packages"));
    for (const name of ["a table", "`hero`", "`backgroundColor`", "`children`"])
      expect(order).toContain(name);
    const de = read("de/guide/migrating-to-1.md");
    const reihenfolge = de.slice(de.indexOf("## Reihenfolge"), de.indexOf("## Pakete"));
    for (const name of ["Tabelle", "`hero`", "`backgroundColor`", "`children`"])
      expect(reihenfolge).toContain(name);
  });

  it("refuses a 0.x table patch with the snippet and applies it without", () => {
    const js = ts.transpileModule(SNIPPET, {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const read = (body: Record<string, unknown>) =>
      new Function("req", `${js}\nreturn { schemaVersion, origin };`)({
        body,
      }) as { schemaVersion: number; origin: string };

    expect(read({})).toEqual({ schemaVersion: 0, origin: "edit" });
    expect(read({ schemaVersion: 1, origin: "undo" })).toEqual({
      schemaVersion: 1,
      origin: "undo",
    });

    const table = {
      id: "t1",
      type: "table",
      rows: [{ id: "r1", cells: [{ id: "c1", content: "a" }] }],
    };
    const content = {
      schemaVersion: 1,
      blocks: [table],
      settings: {},
    } as unknown as types.TemplateContent;
    const ops = [
      { op: "updateBlock", blockId: "t1", set: { hasHeaderRow: true } },
    ] as unknown as types.Operation[];

    expect(() =>
      types.applyOperations(content, ops, read({})),
    ).toThrowError(
      expect.objectContaining({ code: "schema_version_unsupported" }),
    );
    // Passing the missing field on reads the 0.x patch as current.
    const unchecked = types.applyOperations(content, ops, {
      schemaVersion: undefined,
    });
    expect(
      (unchecked.blocks[0] as unknown as { hasHeaderRow: boolean })
        .hasHeaderRow,
    ).toBe(true);
  });
});
