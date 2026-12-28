import { mkdirSync, mkdtempSync, readdirSync, readFileSync, existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// @ts-expect-error -- plain .mjs generator, no type declarations
import {
  aggregate,
  buildOutputs,
  compareVersionsDesc,
  demoteHeadings,
  listArchiveFiles,
  main,
  readRecordedDates,
  majorOf,
  parsePackageChangelog,
  renderArchiveLine,
  renderArchiveMarkdown,
  renderMarkdown,
  renderReleaseNotes,
  renderVersionBody,
  resolveDates,
  splitByMajor,
  staleOutputs,
  writeOutputs,
  REPO_ROOT,
} from "../scripts/build-changelog.mjs";

/** Builds a changelog body the way changesets writes one. */
function changelog(name: string, body: string): string {
  return `# ${name}\n\n${body}\n`;
}

describe("parsePackageChangelog", () => {
  it("reads the package name from the title heading", () => {
    const { pkgName } = parsePackageChangelog(
      changelog("@templatical/editor", "## 1.0.0"),
      "fallback",
    );
    expect(pkgName).toBe("@templatical/editor");
  });

  it("falls back to the supplied name when there is no title heading", () => {
    const { pkgName } = parsePackageChangelog("## 1.0.0\n", "@templatical/core");
    expect(pkgName).toBe("@templatical/core");
  });

  it("captures a hash entry with its level and title", () => {
    const { versions } = parsePackageChangelog(
      changelog("@templatical/core", "## 1.2.0\n\n### Minor Changes\n\n- abc1234: Add a thing."),
    );
    expect(versions).toHaveLength(1);
    expect(versions[0].version).toBe("1.2.0");
    expect(versions[0].entries).toHaveLength(1);
    expect(versions[0].entries[0].hash).toBe("abc1234");
    expect(versions[0].entries[0].level).toBe("minor");
    expect(versions[0].entries[0].lines).toEqual(["Add a thing."]);
  });

  it("records Major, Minor and Patch sections as their own levels", () => {
    const { versions } = parsePackageChangelog(
      changelog(
        "@templatical/core",
        [
          "## 2.0.0",
          "",
          "### Major Changes",
          "",
          "- aaaaaaa: Break it.",
          "",
          "### Minor Changes",
          "",
          "- bbbbbbb: Extend it.",
          "",
          "### Patch Changes",
          "",
          "- ccccccc: Fix it.",
        ].join("\n"),
      ),
    );
    expect(versions[0].entries.map((e: { level: string }) => e.level)).toEqual([
      "major",
      "minor",
      "patch",
    ]);
  });

  it("drops Updated dependencies blocks together with their indented children", () => {
    const { versions } = parsePackageChangelog(
      changelog(
        "@templatical/quality",
        [
          "## 1.0.0",
          "",
          "### Patch Changes",
          "",
          "- Updated dependencies [abc1234]",
          "  - @templatical/types@1.0.0",
        ].join("\n"),
      ),
    );
    expect(versions[0].entries).toEqual([]);
  });

  it("drops bare package stubs at column zero", () => {
    const { versions } = parsePackageChangelog(
      changelog(
        "@templatical/editor",
        [
          "## 1.0.0",
          "",
          "### Patch Changes",
          "",
          "- @templatical/renderer@1.0.0",
          "- @templatical/quality@1.0.0",
        ].join("\n"),
      ),
    );
    expect(versions[0].entries).toEqual([]);
  });

  // Regression: changesets also nests a bare stub *under* a real entry with no
  // `Updated dependencies` parent. Treated as a continuation line it leaked the
  // stub into the rendered body (83 occurrences across the real changelogs).
  it("drops an indented bare stub that follows a real entry", () => {
    const { versions } = parsePackageChangelog(
      changelog(
        "@templatical/core",
        [
          "## 0.0.2",
          "",
          "### Patch Changes",
          "",
          "- c1de323: Include the CDN build.",
          "  - @templatical/types@0.0.2",
        ].join("\n"),
      ),
    );
    expect(versions[0].entries).toHaveLength(1);
    expect(versions[0].entries[0].lines.join("\n").trim()).toBe("Include the CDN build.");
  });

  it("keeps an indented heading inside a body as body content, not a version header", () => {
    const { versions } = parsePackageChangelog(
      changelog(
        "@templatical/renderer",
        [
          "## 0.9.0",
          "",
          "### Minor Changes",
          "",
          "- abc1234: Two things changed.",
          "",
          "  ## MJML background colors",
          "",
          "  Inner elements only support container-background-color.",
        ].join("\n"),
      ),
    );
    expect(versions).toHaveLength(1);
    expect(versions[0].entries[0].lines).toEqual([
      "Two things changed.",
      "",
      "## MJML background colors",
      "",
      "Inner elements only support container-background-color.",
    ]);
  });

  it("dedents body lines by exactly two spaces, preserving deeper nesting", () => {
    const { versions } = parsePackageChangelog(
      changelog(
        "@templatical/core",
        [
          "## 1.0.0",
          "",
          "### Minor Changes",
          "",
          "- abc1234: Nested list.",
          "",
          "  - top level item",
          "    - nested item",
        ].join("\n"),
      ),
    );
    expect(versions[0].entries[0].lines).toEqual([
      "Nested list.",
      "",
      "- top level item",
      "  - nested item",
    ]);
  });

  it("keeps a version with no sections as an empty entry list", () => {
    const { versions } = parsePackageChangelog(
      changelog("@templatical/types", "## 0.1.2\n\n## 0.1.1"),
    );
    expect(versions.map((v: { version: string }) => v.version)).toEqual(["0.1.2", "0.1.1"]);
    expect(versions[0].entries).toEqual([]);
    expect(versions[1].entries).toEqual([]);
  });

  it("ignores a hash entry that appears before any section header", () => {
    const { versions } = parsePackageChangelog(
      changelog("@templatical/core", "## 1.0.0\n\n- abc1234: Orphaned."),
    );
    expect(versions[0].entries).toEqual([]);
  });
});

describe("aggregate", () => {
  const entry = (hash: string, level: string, lines: string[]) => ({ hash, level, lines });

  it("dedupes one hash across packages and unions their names", () => {
    const result = aggregate([
      {
        pkgName: "@templatical/editor",
        versions: [{ version: "1.0.0", entries: [entry("abc1234", "minor", ["Shared change."])] }],
      },
      {
        pkgName: "@templatical/types",
        versions: [{ version: "1.0.0", entries: [entry("abc1234", "minor", ["Shared change."])] }],
      },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].changes).toHaveLength(1);
    expect(result[0].changes[0].packages).toEqual([
      "@templatical/editor",
      "@templatical/types",
    ]);
  });

  // A squash-merged PR gives every changeset it carries the same commit hash,
  // so a hash alone does not identify a change.
  it("keeps every changeset that shares a commit hash", () => {
    const result = aggregate([
      {
        pkgName: "@templatical/editor",
        versions: [
          {
            version: "1.0.0",
            entries: [
              entry("abc1234", "patch", ["First fix."]),
              entry("abc1234", "patch", ["Second fix."]),
            ],
          },
        ],
      },
    ]);
    expect(result[0].changes.map((c: { title: string }) => c.title)).toEqual([
      "First fix.",
      "Second fix.",
    ]);
  });

  // A release branch merged as one commit carries many changesets that all open
  // with "Breaking changes:"; the first line can't tell them apart.
  it("keeps every changeset that shares a commit hash and a title", () => {
    const first = ["Breaking changes:", "", "- `a` → `b`."];
    const second = ["Breaking changes:", "", "- `c` is removed. Use `d`."];
    const result = aggregate([
      {
        pkgName: "@templatical/types",
        versions: [
          {
            version: "1.0.0",
            entries: [entry("abc1234", "major", second), entry("abc1234", "major", first)],
          },
        ],
      },
      {
        pkgName: "@templatical/editor",
        versions: [{ version: "1.0.0", entries: [entry("abc1234", "major", first)] }],
      },
    ]);
    expect(
      result[0].changes.map((c: { body: string; packages: string[] }) => [c.body, c.packages]),
    ).toEqual([
      ["- `a` → `b`.", ["@templatical/editor", "@templatical/types"]],
      ["- `c` is removed. Use `d`.", ["@templatical/types"]],
    ]);
  });

  it("attributes a shared-hash changeset only to the packages that carry it", () => {
    const result = aggregate([
      {
        pkgName: "@templatical/editor",
        versions: [{ version: "1.0.0", entries: [entry("abc1234", "patch", ["Editor fix."])] }],
      },
      {
        pkgName: "@templatical/import-html",
        versions: [{ version: "1.0.0", entries: [entry("abc1234", "patch", ["HTML fix."])] }],
      },
      {
        pkgName: "@templatical/types",
        versions: [{ version: "1.0.0", entries: [entry("abc1234", "patch", ["Editor fix."])] }],
      },
    ]);
    expect(
      result[0].changes.map((c: { title: string; packages: string[] }) => [c.title, c.packages]),
    ).toEqual([
      ["Editor fix.", ["@templatical/editor", "@templatical/types"]],
      ["HTML fix.", ["@templatical/import-html"]],
    ]);
  });

  it("escalates to the highest level when packages bump differently", () => {
    const result = aggregate([
      {
        pkgName: "@templatical/core",
        versions: [{ version: "1.0.0", entries: [entry("abc1234", "patch", ["Change."])] }],
      },
      {
        pkgName: "@templatical/editor",
        versions: [{ version: "1.0.0", entries: [entry("abc1234", "minor", ["Change."])] }],
      },
    ]);
    expect(result[0].changes[0].level).toBe("minor");
  });

  it("splits the first line into the title and keeps the rest as the body", () => {
    const result = aggregate([
      {
        pkgName: "@templatical/core",
        versions: [
          {
            version: "1.0.0",
            entries: [entry("abc1234", "minor", ["Short summary.", "", "Longer detail here."])],
          },
        ],
      },
    ]);
    expect(result[0].changes[0].title).toBe("Short summary.");
    expect(result[0].changes[0].body).toBe("Longer detail here.");
  });

  it("orders versions newest first", () => {
    const result = aggregate([
      {
        pkgName: "@templatical/core",
        versions: [
          { version: "0.9.0", entries: [] },
          { version: "0.10.0", entries: [] },
          { version: "0.9.1", entries: [] },
        ],
      },
    ]);
    expect(result.map((v: { version: string }) => v.version)).toEqual(["0.10.0", "0.9.1", "0.9.0"]);
  });

  it("orders changes by level then hash so reruns are stable", () => {
    const result = aggregate([
      {
        pkgName: "@templatical/core",
        versions: [
          {
            version: "1.0.0",
            entries: [
              entry("ddddddd", "patch", ["Patch d."]),
              entry("bbbbbbb", "major", ["Major b."]),
              entry("aaaaaaa", "patch", ["Patch a."]),
              entry("ccccccc", "minor", ["Minor c."]),
            ],
          },
        ],
      },
    ]);
    expect(result[0].changes.map((c: { hash: string }) => c.hash)).toEqual([
      "bbbbbbb",
      "ccccccc",
      "aaaaaaa",
      "ddddddd",
    ]);
  });

  it("returns a version with no changes rather than dropping it", () => {
    const result = aggregate([
      { pkgName: "@templatical/core", versions: [{ version: "0.1.2", entries: [] }] },
    ]);
    expect(result).toEqual([{ version: "0.1.2", changes: [] }]);
  });
});

describe("compareVersionsDesc", () => {
  it("sorts descending across major, minor and patch", () => {
    expect(["1.0.0", "2.0.0", "1.2.0", "1.0.3"].sort(compareVersionsDesc)).toEqual([
      "2.0.0",
      "1.2.0",
      "1.0.3",
      "1.0.0",
    ]);
  });

  it("compares numerically, not lexically", () => {
    expect(["0.9.0", "0.10.0", "0.20.0"].sort(compareVersionsDesc)).toEqual([
      "0.20.0",
      "0.10.0",
      "0.9.0",
    ]);
  });

  it("sorts a prerelease below its release", () => {
    expect(["1.0.0-beta.1", "1.0.0"].sort(compareVersionsDesc)).toEqual(["1.0.0", "1.0.0-beta.1"]);
  });

  it("returns 0 for identical versions", () => {
    expect(compareVersionsDesc("1.2.3", "1.2.3")).toBe(0);
  });
});

describe("demoteHeadings", () => {
  it("pushes an h2 down to h4 so it cannot read as a version header", () => {
    expect(demoteHeadings("## Inner section")).toBe("#### Inner section");
  });

  it("keeps relative depth between inner headings", () => {
    expect(demoteHeadings("## Outer\n\n### Inner")).toBe("#### Outer\n\n##### Inner");
  });

  it("caps at h6 rather than emitting seven hashes", () => {
    expect(demoteHeadings("##### Deep")).toBe("###### Deep");
  });

  it("leaves headings inside fenced code untouched", () => {
    const input = ["```md", "## Not a heading", "```", "## Real heading"].join("\n");
    expect(demoteHeadings(input)).toBe(
      ["```md", "## Not a heading", "```", "#### Real heading"].join("\n"),
    );
  });

  it("leaves non-heading lines alone", () => {
    expect(demoteHeadings("Plain text with # hash inside")).toBe("Plain text with # hash inside");
  });
});

describe("resolveDates", () => {
  const base = { tagDates: new Map(), recordedDates: new Map(), today: "2026-07-28" };

  it("prefers a tag date over a recorded one so a stamped date self-corrects", () => {
    const dates = resolveDates(["1.0.0"], {
      ...base,
      tagDates: new Map([["1.0.0", "2026-07-26"]]),
      recordedDates: new Map([["1.0.0", "2026-07-25"]]),
    });
    expect(dates.get("1.0.0")).toBe("2026-07-26");
  });

  it("uses the recorded date when tags are unavailable", () => {
    const dates = resolveDates(["1.0.0"], {
      ...base,
      recordedDates: new Map([["1.0.0", "2026-07-25"]]),
    });
    expect(dates.get("1.0.0")).toBe("2026-07-25");
  });

  it("stamps today on the newest version only", () => {
    const dates = resolveDates(["2.0.0", "1.0.0"], base);
    expect(dates.get("2.0.0")).toBe("2026-07-28");
    expect(dates.has("1.0.0")).toBe(false);
  });

  it("leaves an untagged historical version undated rather than fabricating one", () => {
    const dates = resolveDates(["2.0.0", "1.0.0", "0.0.2"], {
      ...base,
      tagDates: new Map([["2.0.0", "2026-07-26"]]),
    });
    expect(dates.get("2.0.0")).toBe("2026-07-26");
    expect(dates.has("1.0.0")).toBe(false);
    expect(dates.has("0.0.2")).toBe(false);
  });
});

describe("renderVersionBody", () => {
  const change = (level: string, title: string, body = "") => ({
    hash: "abc1234",
    level,
    title,
    body,
    packages: ["@templatical/core"],
  });

  it("labels each level and lists the attributed packages", () => {
    const out = renderVersionBody({
      version: "1.0.0",
      changes: [change("major", "Broke it"), change("minor", "Added it"), change("patch", "Fixed it")],
    });
    expect(out).toContain("### Breaking changes");
    expect(out).toContain("### Features");
    expect(out).toContain("### Fixes and improvements");
    expect(out).toContain("**Broke it**");
    expect(out).toContain("`@templatical/core`");
  });

  it("omits sections that have no changes", () => {
    const out = renderVersionBody({ version: "1.0.0", changes: [change("patch", "Fixed it")] });
    expect(out).not.toContain("### Breaking changes");
    expect(out).not.toContain("### Features");
    expect(out).toContain("### Fixes and improvements");
  });

  it("explains a version that carries no user-facing changes", () => {
    const out = renderVersionBody({ version: "0.1.2", changes: [] });
    expect(out).toBe("_No user-facing changes — released to keep the suite in step._");
  });

  it("joins multiple packages with a separator", () => {
    const out = renderVersionBody({
      version: "1.0.0",
      changes: [
        { ...change("minor", "Shared"), packages: ["@templatical/core", "@templatical/editor"] },
      ],
    });
    expect(out).toContain("`@templatical/core` · `@templatical/editor`");
  });

  // The page wraps every entry in `::: v-pre`; a line-initial `:::` in a body would
  // close it early and fail the docs build with a stack trace pointing at compiled
  // output rather than at the changeset responsible.
  it("throws naming the changeset when a body line would close the v-pre container", () => {
    expect(() =>
      renderVersionBody({
        version: "1.0.0",
        changes: [{ ...change("minor", "Documented a container"), body: "::: tip\nHello\n:::" }],
      }),
    ).toThrow(/abc1234 has a line starting with ':::'/);
  });

  it("allows ':::' that is not at the start of a line", () => {
    const out = renderVersionBody({
      version: "1.0.0",
      changes: [{ ...change("minor", "Inline colons"), body: "Use a ::: marker inline." }],
    });
    expect(out).toContain("Use a ::: marker inline.");
  });
});

describe("renderMarkdown", () => {
  const versions = [{ version: "1.0.0", changes: [] }];

  it("emits frontmatter that limits the outline to version headings", () => {
    const out = renderMarkdown(versions, new Map());
    expect(out).toContain("outline: [2, 2]");
    expect(out).toContain("title: Changelog");
  });

  it("renders a date element when the version has one", () => {
    const out = renderMarkdown(versions, new Map([["1.0.0", "2026-07-26"]]));
    expect(out).toContain('<time datetime="2026-07-26">2026-07-26</time>');
  });

  it("omits the date element entirely when the version has none", () => {
    expect(renderMarkdown(versions, new Map())).not.toContain("<time");
  });

  it("ends with exactly one trailing newline", () => {
    const out = renderMarkdown(versions, new Map());
    expect(out.endsWith("\n")).toBe(true);
    expect(out.endsWith("\n\n")).toBe(false);
  });

  // Without this, merge-tag syntax quoted in entry prose is compiled as a Vue
  // interpolation and the docs build fails. Vue interpolates inside `<code>` too,
  // so escaping the braces is not an alternative.
  it("wraps the version list in a v-pre container", () => {
    const out = renderMarkdown(versions, new Map());
    expect(out).toContain("::: v-pre");
    expect(out.trimEnd().endsWith(":::")).toBe(true);
  });

  it("opens the container after the intro so intro links stay outside it", () => {
    const out = renderMarkdown(versions, new Map());
    expect(out.indexOf("[Installation]")).toBeLessThan(out.indexOf("::: v-pre"));
  });
});

describe("majorOf", () => {
  it("reads the major of a release and of a prerelease", () => {
    expect(majorOf("0.67.8")).toBe(0);
    expect(majorOf("1.4.0")).toBe(1);
    expect(majorOf("2.0.0-beta.1")).toBe(2);
  });
});

describe("splitByMajor", () => {
  const list = (...versions: string[]) => versions.map((version) => ({ version, changes: [] }));
  const names = (vs: Array<{ version: string }>) => vs.map((v) => v.version);

  it("takes the current major from the newest version", () => {
    const { currentMajor, current, archives } = splitByMajor(list("1.1.0", "1.0.0", "0.9.0"));
    expect(currentMajor).toBe(1);
    expect(names(current)).toEqual(["1.1.0", "1.0.0"]);
    expect(archives.map((a: { major: number }) => a.major)).toEqual([0]);
    expect(names(archives[0].versions)).toEqual(["0.9.0"]);
  });

  it("has no archives while every version shares one major", () => {
    const { currentMajor, current, archives } = splitByMajor(list("0.10.0", "0.9.0"));
    expect(currentMajor).toBe(0);
    expect(names(current)).toEqual(["0.10.0", "0.9.0"]);
    expect(archives).toEqual([]);
  });

  it("gives each earlier major its own archive, newest major first", () => {
    const { currentMajor, archives } = splitByMajor(
      list("2.0.0", "1.2.0", "1.0.0", "0.9.0", "0.1.0"),
    );
    expect(currentMajor).toBe(2);
    expect(
      archives.map((a: { major: number; versions: Array<{ version: string }> }) => [
        a.major,
        names(a.versions),
      ]),
    ).toEqual([
      [1, ["1.2.0", "1.0.0"]],
      [0, ["0.9.0", "0.1.0"]],
    ]);
  });

  it("returns an empty split for an empty changelog", () => {
    expect(splitByMajor([])).toEqual({ currentMajor: null, current: [], archives: [] });
  });
});

describe("renderArchiveLine", () => {
  it("links the one earlier major's archive", () => {
    expect(renderArchiveLine(1, [0])).toBe(
      "Releases before 1.0 are in the [0.x archive](/changelog/v0).",
    );
  });

  it("links every earlier major's archive, newest first", () => {
    expect(renderArchiveLine(3, [2, 1, 0])).toBe(
      "Releases before 3.0 are in the [2.x](/changelog/v2), [1.x](/changelog/v1) and [0.x](/changelog/v0) archives.",
    );
  });
});

describe("renderArchiveMarkdown", () => {
  const versions = [
    {
      version: "0.9.0",
      changes: [
        {
          hash: "abc1234",
          level: "minor",
          title: "Added {{ tag }} support",
          body: "",
          packages: ["@templatical/core"],
        },
      ],
    },
  ];
  const dates = new Map([["0.9.0", "2026-07-26"]]);

  it("keeps the page out of the agent surface with llms: false frontmatter", () => {
    const out = renderArchiveMarkdown(0, versions, dates);
    const frontmatter = out.split("\n---\n")[0];
    expect(frontmatter).toContain("llms: false");
    expect(frontmatter).toContain("title: Changelog 0.x");
    expect(frontmatter).toContain("editLink: false");
  });

  it("links back to the docs page outside the v-pre container", () => {
    const out = renderArchiveMarkdown(0, versions, dates);
    expect(out).toContain("[Changelog](/changelog)");
    expect(out.indexOf("[Changelog](/changelog)")).toBeLessThan(out.indexOf("::: v-pre"));
  });

  it("renders the version list exactly as the docs page does", () => {
    const archive = renderArchiveMarkdown(0, versions, dates);
    const page = renderMarkdown(versions, dates);
    expect(archive.slice(archive.indexOf("::: v-pre"))).toBe(page.slice(page.indexOf("::: v-pre")));
  });
});

/**
 * Runs the whole generator against a throwaway repo holding the given
 * per-package changelogs, so the split is checked end to end: parse, aggregate,
 * render and serialise.
 */
function buildFixture(changelogs: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "build-changelog-"));
  try {
    for (const [dir, body] of Object.entries(changelogs)) {
      mkdirSync(join(root, "packages", dir), { recursive: true });
      writeFileSync(join(root, "packages", dir, "CHANGELOG.md"), body);
    }
    return buildOutputs({ repoRoot: root, today: "2026-12-24" });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("buildOutputs across majors", () => {
  const majorBoundary = {
    core: changelog(
      "@templatical/core",
      [
        "## 1.0.0",
        "",
        "### Major Changes",
        "",
        "- aaaaaaa: Rename the config keys.",
        "",
        "## 0.9.0",
        "",
        "### Minor Changes",
        "",
        "- bbbbbbb: Add the countdown block.",
        "",
        "## 0.8.1",
        "",
        "### Patch Changes",
        "",
        "- ccccccc: Fix the divider width.",
      ].join("\n"),
    ),
    editor: changelog(
      "@templatical/editor",
      ["## 1.0.0", "", "### Major Changes", "", "- aaaaaaa: Rename the config keys."].join("\n"),
    ),
  };

  it("lists only the current major's versions on the docs page", () => {
    const { markdown, currentMajor } = buildFixture(majorBoundary);
    expect(currentMajor).toBe(1);
    expect(markdown.match(/^## .+$/gm)).toEqual(["## 1.0.0"]);
    expect(markdown).toContain("**Rename the config keys.**");
    expect(markdown).not.toContain("Add the countdown block.");
    expect(markdown).not.toContain("Fix the divider width.");
  });

  it("links the archive from the docs page, above the version list", () => {
    const { markdown } = buildFixture(majorBoundary);
    const line = "Releases before 1.0 are in the [0.x archive](/changelog/v0).";
    expect(markdown).toContain(line);
    expect(markdown.indexOf(line)).toBeLessThan(markdown.indexOf("::: v-pre"));
  });

  it("writes the earlier major's versions to its archive page", () => {
    const { archives } = buildFixture(majorBoundary);
    expect(archives.map((a: { major: number; path: string }) => [a.major, a.path])).toEqual([
      [0, "changelog/v0.md"],
    ]);
    const page = archives[0].markdown;
    expect(page.match(/^## .+$/gm)).toEqual(["## 0.9.0", "## 0.8.1"]);
    expect(page).toContain("**Add the countdown block.**");
    expect(page).toContain("**Fix the divider width.**");
    expect(page).not.toContain("Rename the config keys.");
    expect(page).toContain("llms: false");
  });

  it("keeps every version of every major in the JSON", () => {
    const { json } = buildFixture(majorBoundary);
    const parsed = JSON.parse(json);
    expect(parsed.latest).toBe("1.0.0");
    expect(parsed.versions.map((v: { version: string }) => v.version)).toEqual([
      "1.0.0",
      "0.9.0",
      "0.8.1",
    ]);
  });

  it("writes no archive and no archive link while every version is 0.x", () => {
    const built = buildFixture({
      core: changelog(
        "@templatical/core",
        [
          "## 0.9.0",
          "",
          "### Minor Changes",
          "",
          "- bbbbbbb: Add the countdown block.",
          "",
          "## 0.8.1",
          "",
          "### Patch Changes",
          "",
          "- ccccccc: Fix the divider width.",
        ].join("\n"),
      ),
    });
    expect(built.currentMajor).toBe(0);
    expect(built.archives).toEqual([]);
    expect(built.markdown).not.toContain("/changelog/v");
    expect(built.markdown).not.toContain("archive");
    expect(built.markdown.match(/^## .+$/gm)).toEqual(["## 0.9.0", "## 0.8.1"]);
    expect(built.markdown).toContain("**Add the countdown block.**");
    expect(built.markdown).toContain("**Fix the divider width.**");
    expect(built.markdown.indexOf("::: v-pre")).toBeLessThan(
      built.markdown.indexOf("## 0.9.0"),
    );
  });
});

describe("main", () => {
  const changelogs = {
    core: changelog(
      "@templatical/core",
      [
        "## 1.0.0",
        "",
        "### Major Changes",
        "",
        "- aaaaaaa: Rename the config keys.",
        "",
        "## 0.9.0",
        "",
        "### Minor Changes",
        "",
        "- bbbbbbb: Add the countdown block.",
      ].join("\n"),
    ),
  };

  function run(argv: string[], repoRoot: string) {
    const out: string[] = [];
    const err: string[] = [];
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      out.push(String(chunk));
      return true;
    });
    const stderr = vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
      err.push(String(chunk));
      return true;
    });
    const before = process.exitCode;
    process.exitCode = undefined;
    try {
      main(argv, { repoRoot });
      return { out: out.join(""), err: err.join(""), exitCode: process.exitCode };
    } finally {
      process.exitCode = before;
      stdout.mockRestore();
      stderr.mockRestore();
    }
  }

  it("reports stale outputs, writes them, then reports them up to date", () => {
    const root = mkdtempSync(join(tmpdir(), "build-changelog-main-"));
    try {
      for (const [dir, body] of Object.entries(changelogs)) {
        mkdirSync(join(root, "packages", dir), { recursive: true });
        writeFileSync(join(root, "packages", dir, "CHANGELOG.md"), body);
      }

      const stale = run(["--check"], root);
      expect(stale.exitCode).toBe(1);
      expect(stale.err).toContain("Changelog outputs are stale:");
      const docs = join(root, "apps", "docs");
      expect(stale.err).toContain(`  ${join(docs, "changelog", "v0.md")}\n`);

      const write = run([], root);
      expect(write.exitCode).toBeUndefined();
      expect(write.out).toMatch(/^Wrote .+ \(2 versions\)\.\n$/);
      expect(write.out).toContain(join(docs, "changelog", "v0.md"));
      expect(existsSync(join(root, "apps", "docs", "changelog", "v0.md"))).toBe(true);

      const fresh = run(["--check"], root);
      expect(fresh.exitCode).toBeUndefined();
      expect(fresh.out).toBe("Changelog outputs are up to date.\n");

      const notes = run(["--release-notes", "1.0.0"], root);
      expect(notes.exitCode).toBeUndefined();
      expect(notes.out).toContain("Rename the config keys.");
      expect(notes.out).not.toContain("Add the countdown block.");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("listArchiveFiles", () => {
  it("reads no archive pages when the folder does not exist", () => {
    const docsDir = mkdtempSync(join(tmpdir(), "build-changelog-list-"));
    try {
      expect(listArchiveFiles(docsDir)).toEqual([]);
    } finally {
      rmSync(docsDir, { recursive: true, force: true });
    }
  });

  it("throws when the archive path can't be read as a folder", () => {
    const docsDir = mkdtempSync(join(tmpdir(), "build-changelog-list-"));
    try {
      writeFileSync(join(docsDir, "changelog"), "not a folder\n");
      expect(() => listArchiveFiles(docsDir)).toThrow(/ENOTDIR/);
    } finally {
      rmSync(docsDir, { recursive: true, force: true });
    }
  });
});

describe("readRecordedDates", () => {
  it("reads the committed changelog.json by default", () => {
    const committed = JSON.parse(
      readFileSync(join(REPO_ROOT, "apps", "docs", "public", "changelog.json"), "utf8"),
    );
    const dated = committed.versions.find((v: { date?: string }) => v.date);
    expect(readRecordedDates().get(dated.version)).toBe(dated.date);
  });
});

describe("writeOutputs", () => {
  const built = (archives: Array<{ major: number; path: string; markdown: string }>) => ({
    markdown: "# Changelog\n",
    json: "{}\n",
    archives,
  });

  function withDocsDir(run: (docsDir: string) => void) {
    const docsDir = mkdtempSync(join(tmpdir(), "build-changelog-out-"));
    try {
      run(docsDir);
    } finally {
      rmSync(docsDir, { recursive: true, force: true });
    }
  }

  it("writes the page, each archive and the JSON, then reports nothing stale", () => {
    withDocsDir((docsDir) => {
      const outputs = built([{ major: 0, path: "changelog/v0.md", markdown: "# Changelog 0.x\n" }]);
      expect(staleOutputs(outputs, docsDir)).toEqual([
        join(docsDir, "changelog.md"),
        join(docsDir, "changelog/v0.md"),
        join(docsDir, "public/changelog.json"),
      ]);
      writeOutputs(outputs, docsDir);
      expect(readFileSync(join(docsDir, "changelog/v0.md"), "utf8")).toBe("# Changelog 0.x\n");
      expect(staleOutputs(outputs, docsDir)).toEqual([]);
    });
  });

  // --check reports an archive page the generator no longer produces, so the
  // regeneration it asks for has to remove it or the check can never pass.
  it("removes an obsolete archive page and leaves other files in the folder", () => {
    withDocsDir((docsDir) => {
      mkdirSync(join(docsDir, "changelog"), { recursive: true });
      writeFileSync(join(docsDir, "changelog/v0.md"), "# Changelog 0.x\n");
      writeFileSync(join(docsDir, "changelog/notes.md"), "Kept.\n");
      const outputs = built([]);
      expect(staleOutputs(outputs, docsDir)).toContain(join(docsDir, "changelog/v0.md"));

      writeOutputs(outputs, docsDir);

      expect(existsSync(join(docsDir, "changelog/v0.md"))).toBe(false);
      expect(readFileSync(join(docsDir, "changelog/notes.md"), "utf8")).toBe("Kept.\n");
      expect(staleOutputs(outputs, docsDir)).toEqual([]);
    });
  });
});

describe("renderReleaseNotes", () => {
  const versions = [
    {
      version: "1.0.0",
      changes: [
        {
          hash: "abc1234",
          level: "minor",
          title: "Added it",
          body: "",
          packages: ["@templatical/core"],
        },
      ],
    },
  ];

  it("renders the version body followed by the footer", () => {
    const out = renderReleaseNotes(versions, "1.0.0", new Array(9).fill("pkg"));
    expect(out).toContain("### Features");
    expect(out).toContain("**Added it**");
    expect(out).toContain("All 9 `@templatical/*` packages are published at `1.0.0`");
    expect(out).toContain("https://docs.templatical.com/changelog");
    expect(out).toContain(
      "[Sponsor Templatical's development](https://github.com/sponsors/orkhanahmadov).",
    );
  });

  it("ends with the summary licence wording and no other licence phrasing", () => {
    const out = renderReleaseNotes(versions, "1.0.0", []);
    expect(out.trimEnd().split("\n").at(-1)).toBe("Open source, MIT-licensed.");
    expect(out).not.toMatch(/open source \(MIT\)/i);
  });

  it("does not repeat the version as a heading — the release title carries it", () => {
    expect(renderReleaseNotes(versions, "1.0.0", [])).not.toContain("## 1.0.0");
  });

  it("throws naming the version when it is not in the changelog", () => {
    expect(() => renderReleaseNotes(versions, "9.9.9", [])).toThrow(
      "No changelog entries found for version 9.9.9",
    );
  });
});

// Freshness guard, mirroring the schema-freshness test in packages/template-tools:
// regenerate in memory and require it to equal what is committed, so a block-model
// change or a hand-edit can never ship a stale page.
describe("committed output is up to date", () => {
  const today = new Date().toISOString().slice(0, 10);
  const built = buildOutputs({ today });

  it("matches apps/docs/changelog.md", () => {
    const onDisk = readFileSync(join(REPO_ROOT, "apps", "docs", "changelog.md"), "utf8");
    expect(onDisk).toBe(built.markdown);
  });

  it("matches apps/docs/public/changelog.json", () => {
    const onDisk = readFileSync(
      join(REPO_ROOT, "apps", "docs", "public", "changelog.json"),
      "utf8",
    );
    expect(onDisk).toBe(built.json);
  });

  // Derived from disk, never a hard-coded count. A literal count rots on the
  // release that first gives a new package a CHANGELOG.md — not on the PR that
  // adds the package — so it detonates on a Version Packages commit, far from
  // the change that caused it. That is exactly how `import-mjml` turned main
  // red. Comparing sets also states the real contract (every changelog is
  // aggregated, none silently skipped), which a count cannot express.
  it("aggregates every package that has a changelog", () => {
    const onDisk = readdirSync(join(REPO_ROOT, "packages"), {
      withFileTypes: true,
    })
      .filter((d) => d.isDirectory())
      .filter((d) =>
        existsSync(join(REPO_ROOT, "packages", d.name, "CHANGELOG.md")),
      )
      .map((d) => `@templatical/${d.name}`)
      .sort();

    expect(onDisk.length).toBeGreaterThan(1);
    expect([...built.packages].sort()).toEqual(onDisk);
    expect(built.packages).toContain("@templatical/editor");
    expect(built.packages).toContain("@templatical/types");
  });

  it("carries no dependency-bump stubs into the rendered page", () => {
    expect(built.markdown).not.toMatch(/^- @templatical\/[a-z-]+@\d/m);
    expect(built.markdown).not.toContain("Updated dependencies");
  });

  it("uses column-zero h2 headings only for the current major's versions", () => {
    const h2s = built.markdown.match(/^## .+$/gm) ?? [];
    const current = built.versions
      .filter((v: { version: string }) => majorOf(v.version) === built.currentMajor)
      .map((v: { version: string }) => `## ${v.version}`);
    expect(h2s).toEqual(current);
  });

  it("matches every apps/docs/changelog/ archive page, with none extra or missing", () => {
    const docsDir = join(REPO_ROOT, "apps", "docs");
    expect(listArchiveFiles(docsDir).map((file: string) => `changelog/${file}`)).toEqual(
      built.archives.map((a: { path: string }) => a.path).sort(),
    );
    for (const archive of built.archives) {
      expect(readFileSync(join(docsDir, archive.path), "utf8")).toBe(archive.markdown);
    }
  });

  // Derived from the versions, never a hard-coded major: on v1 before 1.0.0
  // there is no earlier major, so no archive page may exist.
  it("archives each earlier major once, and the current major never", () => {
    const earlier = [
      ...new Set(
        built.versions
          .map((v: { version: string }) => majorOf(v.version))
          .filter((major: number) => major !== built.currentMajor),
      ),
    ].sort((a, b) => b - a);
    expect(built.archives.map((a: { major: number }) => a.major)).toEqual(earlier);
  });
});
