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

  it("states persist, omit-never-null, the re-escape and a pre-1.0 patch (EN)", () => {
    const text = section(
      "backend/saved-blocks.md",
      "### Stored version {#schema-version}",
    );
    expect(text).toMatch(/return it unchanged from `list` and `update`/);
    expect(text).toMatch(/An unknown version omits the key/);
    expect(text).toMatch(/`null` is not a version/);
    expect(text).toContain("`schema_version_invalid`");
    expect(text).toContain("`Fish &amp;amp; Chips`");
    expect(text).toMatch(
      /A patch with `content` and no `schemaVersion` comes from an editor before 1\.0/,
    );
    expect(text).toMatch(/store that content as version 0 \(omit the key\)/);
  });

  it("mirrors the section in German under the same anchor", () => {
    const text = section(
      "de/backend/saved-blocks.md",
      "### Gespeicherte Version {#schema-version}",
    );
    expect(text).toContain("`schema_version_invalid`");
    expect(text).toContain("`Fish &amp;amp; Chips`");
    expect(text).toMatch(/als Version 0 \(ohne den Schlüssel\)/);
  });

  it("shows schemaVersion in the data shape on both pages", () => {
    for (const page of ["backend/saved-blocks.md", "de/backend/saved-blocks.md"])
      expect(read(page).match(/ {2}schemaVersion: number;/g)).toHaveLength(3);
  });

  it("links the migration guide's SavedBlock row to the section", () => {
    expect(read("guide/migrating-to-1.md")).toMatch(
      /omits the key, never `null`\. See \[Saved blocks\]\(\/backend\/saved-blocks#schema-version\)/,
    );
    expect(read("de/guide/migrating-to-1.md")).toMatch(
      /fehlt der Schlüssel, nie `null`\. Siehe \[Gespeicherte Blöcke\]\(\/de\/backend\/saved-blocks#schema-version\)/,
    );
  });

  it("puts the same rule in the skill's providers island", () => {
    const providers = readFileSync(
      join(ROOT, "skills/templatical/reference/providers.md"),
      "utf8",
    );
    expect(providers).toMatch(
      /`SavedBlock\.schemaVersion` is stored data[\s\S]*omits the key,\s+never `null`/,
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
