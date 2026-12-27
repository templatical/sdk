import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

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
    expect(text).toContain("`invalid_schema_version`");
    expect(text).toContain("`Fish &amp;amp; Chips`");
    expect(text).toMatch(
      /A patch with `content` and no `schemaVersion` comes from an editor before 1\.0/,
    );
    expect(text).toMatch(/store that content as version 0, never under/);
  });

  it("mirrors the section in German under the same anchor", () => {
    const text = section(
      "de/backend/saved-blocks.md",
      "### Gespeicherte Version {#schema-version}",
    );
    expect(text).toContain("`invalid_schema_version`");
    expect(text).toContain("`Fish &amp;amp; Chips`");
    expect(text).toMatch(/mit `schemaVersion: 0` zurückgegeben/);
    expect(text).toMatch(/als Version 0, nie unter/);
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
