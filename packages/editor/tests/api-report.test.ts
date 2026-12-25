import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  collectEntries,
  parseArgs,
  reportName,
  run,
} from "../scripts/api-report.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const packagesDir = join(repoRoot, "packages");
const unexportedBaselines = JSON.parse(
  readFileSync(
    join(repoRoot, "packages/editor/tests/fixtures/api-report-unexported.json"),
    "utf8",
  ),
) as Record<string, number>;
const unexportedDeclaration =
  /^(?:declare )?(?:type|interface|class|function|const|enum|namespace) ([A-Za-z0-9_$]+)/;
const exportedDeclaration =
  /^export (?:declare )?(?:abstract )?(?:type|interface|class|function|const|enum|namespace) ([A-Za-z0-9_$]+)/;
const exportList = /^export \{ ([A-Za-z0-9_$]+)(?: as ([A-Za-z0-9_$]+))? \}/;

// api-extractor renames a declaration that collides with a global
// (`Comment` → `Comment_2`); the suffix is not part of the public name.
const publicName = (name: string) => name.replace(/_\d+$/, "");

/** Names a report exports, under the name consumers import. */
function exportedNames(report: string): Set<string> {
  return new Set(exportedDeclarations(report).keys());
}

/**
 * Each top-level declaration's text, keyed by its name in the report. A block
 * runs from the declaration line to the next blank line (api-extractor
 * separates every declaration with one) or `export { … }` list.
 */
function declarationBlocks(report: string): Map<string, string> {
  const blocks = new Map<string, string>();
  const lines = report.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const name =
      exportedDeclaration.exec(lines[i])?.[1] ??
      unexportedDeclaration.exec(lines[i])?.[1];
    if (name === undefined) continue;
    let end = i;
    while (
      end + 1 < lines.length &&
      lines[end + 1].trim() !== "" &&
      !exportList.test(lines[end + 1])
    )
      end++;
    blocks.set(name, lines.slice(i, end + 1).join("\n"));
    i = end;
  }
  return blocks;
}

/**
 * A declaration's text with what differs between two reports of one package
 * taken out: `export`, `declare`, comment lines, and api-extractor's `_N`
 * collision suffixes. Only names `renamed` lists lose their suffix: those are
 * the report's own top-level declarations api-extractor renamed, so a member
 * such as `version_2` keeps its name. Two declarations of the same type in
 * sibling entries normalise to the same text.
 */
function normalizedDeclaration(
  block: string,
  renamed: ReadonlySet<string>,
): string {
  return block
    .split("\n")
    .filter((line) => !line.trim().startsWith("//"))
    .join("\n")
    .replace(/^export /, "")
    .replace(/^declare /, "")
    .replace(/\b[A-Za-z$][A-Za-z0-9$]*_\d+\b/g, (name) =>
      renamed.has(name) ? publicName(name) : name,
    );
}

/** The report's top-level declarations that carry an api-extractor `_N` suffix. */
function renamedDeclarations(blocks: ReadonlyMap<string, string>): Set<string> {
  return new Set(
    [...blocks.keys()].filter((name) => publicName(name) !== name),
  );
}

/**
 * What a report exports, keyed by the name consumers import, with the
 * declaration's normalised text, so a sibling's export can be matched by
 * identity and not only by name.
 */
function exportedDeclarations(report: string): Map<string, string> {
  const blocks = declarationBlocks(report);
  const renamed = renamedDeclarations(blocks);
  const exported = new Map<string, string>();
  for (const line of report.split("\n")) {
    const declared = exportedDeclaration.exec(line);
    if (declared)
      exported.set(
        declared[1],
        normalizedDeclaration(blocks.get(declared[1]) ?? "", renamed),
      );
    const listed = exportList.exec(line);
    if (listed)
      exported.set(
        listed[2] ?? listed[1],
        normalizedDeclaration(blocks.get(listed[1]) ?? "", renamed),
      );
  }
  return exported;
}

/**
 * Every declaration sibling reports export, by name. One name can be exported
 * by several siblings as different types, so each keeps all its candidates.
 */
function siblingDeclarations(
  siblings: readonly string[],
): Map<string, Set<string>> {
  const candidates = new Map<string, Set<string>>();
  for (const report of siblings)
    for (const [name, text] of exportedDeclarations(report)) {
      if (!candidates.has(name)) candidates.set(name, new Set());
      candidates.get(name)!.add(text);
    }
  return candidates;
}

/**
 * Top-level declarations a report holds without exporting them: types a
 * public signature uses that consumers can't import by name. A declaration
 * exported through an `export { X as Y }` list is exported, and so is one a
 * sibling entry of the same package exports, since a consumer can import it
 * from there. A sibling export counts only when it is the same declaration
 * (same normalised text): a different type that shares the name, or a
 * private `Foo_2` beside an exported `Foo`, still counts as unexported.
 */
function unexportedNames(
  report: string,
  siblingExports: ReadonlyMap<string, ReadonlySet<string>> = new Map(),
): string[] {
  const listed = new Set<string>();
  for (const line of report.split("\n")) {
    const match = exportList.exec(line);
    if (match) listed.add(match[1]);
  }
  const blocks = declarationBlocks(report);
  const renamed = renamedDeclarations(blocks);
  return report
    .split("\n")
    .map((line) => unexportedDeclaration.exec(line)?.[1])
    .filter((name): name is string => {
      if (name === undefined || listed.has(name)) return false;
      const candidates = siblingExports.get(publicName(name));
      return !candidates?.has(
        normalizedDeclaration(blocks.get(name) ?? "", renamed),
      );
    });
}

interface Manifest {
  name: string;
  private?: boolean;
  files?: string[];
  exports?: Record<string, unknown>;
}

function manifestOf(dir: string): Manifest {
  return JSON.parse(
    readFileSync(join(packagesDir, dir, "package.json"), "utf8"),
  );
}

const packageDirs = readdirSync(packagesDir).filter((dir) =>
  existsSync(join(packagesDir, dir, "package.json")),
);

describe("reportName", () => {
  it("names the root entry after the unscoped package", () => {
    expect(reportName("@templatical/types", ".")).toBe("types");
  });

  it("appends the subpath with slashes as dashes", () => {
    expect(reportName("@templatical/ai-kit", "./adapters/openai")).toBe(
      "ai-kit.adapters-openai",
    );
    expect(reportName("@templatical/template-tools", "./live")).toBe(
      "template-tools.live",
    );
  });
});

describe("unexportedNames", () => {
  it("does not count a declaration exported under an alias", () => {
    const report = [
      "interface Comment_2 {",
      "    body: string;",
      "}",
      "export { Comment_2 as Comment }",
      "interface Hidden {",
      "    id: string;",
      "}",
      "export interface Shown {",
      "    hidden: Hidden;",
      "}",
    ].join("\n");
    expect(unexportedNames(report)).toEqual(["Hidden"]);
    expect([...exportedNames(report)].sort()).toEqual(["Comment", "Shown"]);
  });

  it("does not count a declaration a sibling entry exports", () => {
    const report = [
      "interface AiModelAdapter {",
      "    id: string;",
      "}",
      "",
      "interface Comment_2 {",
      "    body: string;",
      "}",
      "",
      "type StreamParams = string;",
    ].join("\n");
    expect(unexportedNames(report)).toEqual([
      "AiModelAdapter",
      "Comment_2",
      "StreamParams",
    ]);
    const sibling = [
      "export interface AiModelAdapter {",
      "    id: string;",
      "}",
      "",
      "interface Comment {",
      "    body: string;",
      "}",
      "export { Comment }",
    ].join("\n");
    expect(unexportedNames(report, siblingDeclarations([sibling]))).toEqual([
      "StreamParams",
    ]);
  });

  it("matches any sibling that exports the same declaration, in either order", () => {
    const report = ["interface Foo {", "    id: string;", "}"].join("\n");
    const same = ["export interface Foo {", "    id: string;", "}"].join("\n");
    const other = ["export interface Foo {", "    name: string;", "}"].join(
      "\n",
    );
    expect(unexportedNames(report, siblingDeclarations([same, other]))).toEqual(
      [],
    );
    expect(unexportedNames(report, siblingDeclarations([other, same]))).toEqual(
      [],
    );
  });

  it("keeps a member's own numeric suffix when matching a sibling export", () => {
    const report = ["interface Foo {", "    version_2: string;", "}"].join(
      "\n",
    );
    const sibling = [
      "export interface Foo {",
      "    version: string;",
      "}",
    ].join("\n");
    expect(unexportedNames(report, siblingDeclarations([sibling]))).toEqual([
      "Foo",
    ]);
  });

  it("counts a declaration whose sibling export is a different type of the same name", () => {
    const report = [
      "interface Foo {",
      "    id: string;",
      "}",
      "",
      "interface AiUsage_2 {",
      "    tokens: number;",
      "}",
    ].join("\n");
    const sibling = [
      "export interface Foo {",
      "    name: string;",
      "}",
      "",
      "export interface AiUsage {",
      "    cost: number;",
      "}",
    ].join("\n");
    expect(unexportedNames(report, siblingDeclarations([sibling]))).toEqual([
      "Foo",
      "AiUsage_2",
    ]);
  });
});

describe("the committed reports match the packages' exports", () => {
  const entries = collectEntries();

  it("covers every typed export of every published package", () => {
    const expected = packageDirs.flatMap((dir) => {
      const manifest = manifestOf(dir);
      if (manifest.private) return [];
      return Object.entries(manifest.exports ?? {})
        .filter(
          ([, target]) =>
            typeof target === "object" &&
            target !== null &&
            typeof (target as { types?: unknown }).types === "string",
        )
        .map(([subpath]) => `${manifest.name} ${subpath}`);
    });
    expect(entries.map((e) => `${e.packageName} ${e.subpath}`).sort()).toEqual(
      expected.sort(),
    );
  });

  it("gives each entry its own report name", () => {
    const names = entries.map((e) => e.reportName);
    expect(new Set(names).size).toBe(names.length);
  });

  it("has a committed report for every entry and no report without one", () => {
    const expected = entries
      .map(
        (e) =>
          `${e.packageDir.slice(packagesDir.length + 1)}/etc/${e.reportName}.api.md`,
      )
      .sort();
    const committed = packageDirs
      .flatMap((dir) => {
        const etc = join(packagesDir, dir, "etc");
        if (!existsSync(etc)) return [];
        return readdirSync(etc)
          .filter((file) => file.endsWith(".api.md"))
          .map((file) => `${dir}/etc/${file}`);
      })
      .sort();
    expect(committed).toEqual(expected);
  });

  it("contains no release version, so a version bump leaves the reports unchanged", () => {
    // The packages are one fixed group, so the editor's version is everyone's.
    const version = manifestOf("editor") as Manifest & { version: string };
    const quoted = `"${version.version}"`;
    const offenders = packageDirs.flatMap((dir) => {
      const etc = join(packagesDir, dir, "etc");
      if (!existsSync(etc)) return [];
      return readdirSync(etc)
        .filter(
          (file) =>
            file.endsWith(".api.md") &&
            readFileSync(join(etc, file), "utf8").includes(quoted),
        )
        .map((file) => `${dir}/etc/${file}`);
    });
    expect(offenders).toEqual([]);
  });

  it("does not increase unexported declarations in public signatures", () => {
    const reportPaths = entries.map(
      (entry) =>
        `packages/${entry.packageDir.slice(packagesDir.length + 1)}/etc/${entry.reportName}.api.md`,
    );
    expect(Object.keys(unexportedBaselines).sort()).toEqual(
      reportPaths.slice().sort(),
    );
    const reports = new Map(
      entries.map((entry, i) => [
        reportPaths[i],
        {
          packageName: entry.packageName,
          text: readFileSync(join(repoRoot, reportPaths[i]), "utf8"),
        },
      ]),
    );
    for (const reportPath of reportPaths) {
      const { packageName, text } = reports.get(reportPath)!;
      const siblingExports = siblingDeclarations(
        [...reports]
          .filter(
            ([otherPath, other]) =>
              otherPath !== reportPath && other.packageName === packageName,
          )
          .map(([, other]) => other.text),
      );
      const declarations = unexportedNames(text, siblingExports);
      const baseline = unexportedBaselines[reportPath];
      expect(
        declarations.length,
        `${reportPath}: ${declarations.length} unexported declarations exceed baseline ${baseline}.\n` +
          `Declarations in this report (including new entries):\n${declarations.join("\n")}`,
      ).toBeLessThanOrEqual(baseline);
      if (declarations.length < baseline) {
        console.info(
          `${reportPath}: lower the baseline in api-report-unexported.json from ${baseline} to ${declarations.length}.`,
        );
      }
    }
  });

  it("keeps the reports out of the published tarballs", () => {
    for (const dir of packageDirs) {
      const manifest = manifestOf(dir);
      if (manifest.private) continue;
      expect(
        manifest.files,
        `${manifest.name} must declare "files"`,
      ).toBeInstanceOf(Array);
      expect(manifest.files).not.toContain("etc");
    }
  });
});

describe("CI runs the check", () => {
  it("defines api:check and api:update", () => {
    const scripts = JSON.parse(
      readFileSync(join(repoRoot, "package.json"), "utf8"),
    ).scripts as Record<string, string>;
    expect(scripts["api:check"]).toBe(
      "node packages/editor/scripts/api-report.mjs",
    );
    expect(scripts["api:update"]).toBe(
      "node packages/editor/scripts/api-report.mjs --update",
    );
  });

  it("skips surface snapshots for a filtered API report run", () => {
    const result = spawnSync(
      process.execPath,
      [
        "packages/editor/scripts/api-report.mjs",
        "--filter",
        "@templatical/types",
      ],
      { cwd: repoRoot, encoding: "utf8" },
    );
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("Checked 2 API reports.");
    expect(result.stdout).toContain("Skipped surface snapshots (--filter).");
    expect(result.stdout).not.toContain("Checked the surface snapshots.");
  });

  it("runs api:check in the build job, after the build", () => {
    const ci = readFileSync(join(repoRoot, ".github/workflows/ci.yml"), "utf8");
    const build = ci.indexOf("run: pnpm run build\n");
    const check = ci.indexOf("run: pnpm run api:check\n");
    expect(build).toBeGreaterThan(-1);
    expect(check).toBeGreaterThan(build);
    const nextJob = ci.slice(build).search(/\n {2}[a-z][\w-]*:\n/);
    expect(check - build).toBeLessThan(nextJob);
  });
});

describe("run() against a fixture package", () => {
  let root: string | undefined;

  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true });
    root = undefined;
    vi.restoreAllMocks();
  });

  function fixture(dts: string): string {
    root = mkdtempSync(join(tmpdir(), "tpl-api-report-"));
    const pkg = join(root, "sample");
    mkdirSync(join(pkg, "dist"), { recursive: true });
    writeFileSync(
      join(pkg, "package.json"),
      JSON.stringify({
        name: "@templatical/sample",
        version: "1.0.0",
        files: ["dist"],
        exports: {
          ".": { types: "./dist/index.d.ts", import: "./dist/index.js" },
        },
      }),
    );
    writeFileSync(join(pkg, "dist/index.d.ts"), dts);
    return pkg;
  }

  const ORIGINAL =
    "export interface SampleOptions {\n  locale?: string;\n}\nexport declare function sample(options?: SampleOptions): string;\n";

  it("writes a report on update, then passes the check", () => {
    const pkg = fixture(ORIGINAL);
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(run({ update: true, root })).toBe(true);
    const report = readFileSync(join(pkg, "etc/sample.api.md"), "utf8");
    expect(report).toContain(
      "export function sample(options?: SampleOptions): string;",
    );
    expect(report).toContain("locale?: string;");
    expect(run({ root })).toBe(true);
  });

  it("fails the check with a diff when a signature changes", () => {
    const pkg = fixture(ORIGINAL);
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(run({ update: true, root })).toBe(true);
    writeFileSync(
      join(pkg, "dist/index.d.ts"),
      ORIGINAL.replace("locale?:", "locale:"),
    );
    const errors: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...args) => {
      errors.push(args.join(" "));
    });
    expect(run({ root })).toBe(false);
    const output = errors.join("\n");
    expect(output).toContain("-    locale?: string;");
    expect(output).toContain("+    locale: string;");
    expect(output).toContain("The public API changed in: sample.");
    expect(output).toContain("pnpm run api:update");
  });

  it("fails when a member of an unexported base changes", () => {
    const base =
      // An explicit export list keeps `Base` private: without one, every
      // top-level declaration in a .d.ts module is exported.
      "interface Base {\n  getContent(): string;\n}\ninterface Editor extends Base {\n  id: string;\n}\nexport { Editor };\n";
    const pkg = fixture(base);
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(run({ update: true, root })).toBe(true);
    expect(readFileSync(join(pkg, "etc/sample.api.md"), "utf8")).toContain(
      "getContent(): string;",
    );
    writeFileSync(
      join(pkg, "dist/index.d.ts"),
      base.replace("getContent(): string", "getContent(): number"),
    );
    const errors: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...args) => {
      errors.push(args.join(" "));
    });
    expect(run({ root })).toBe(false);
    expect(errors.join("\n")).toContain("+    getContent(): number;");
  });

  it("fails on a report no export produces, and update removes it", () => {
    const pkg = fixture(ORIGINAL);
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(run({ update: true, root })).toBe(true);
    const orphan = join(pkg, "etc/sample.removed.api.md");
    writeFileSync(orphan, "old report\n");
    const errors: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...args) => {
      errors.push(args.join(" "));
    });
    expect(run({ root })).toBe(false);
    expect(errors.join("\n")).toContain(
      "sample.removed.api.md belongs to no export any more",
    );
    expect(run({ update: true, root })).toBe(true);
    expect(existsSync(orphan)).toBe(false);
    expect(existsSync(join(pkg, "etc/sample.api.md"))).toBe(true);
    expect(run({ root })).toBe(true);
  });

  it("keeps a package's other reports when filtering by one report", () => {
    const pkg = fixture(ORIGINAL);
    const manifestPath = join(pkg, "package.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    manifest.exports["./extra"] = {
      types: "./dist/index.d.ts",
      import: "./dist/index.js",
    };
    writeFileSync(manifestPath, JSON.stringify(manifest));
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(run({ update: true, root })).toBe(true);
    const orphan = join(pkg, "etc/sample.removed.api.md");
    writeFileSync(orphan, "old report\n");
    expect(run({ update: true, root, filter: "sample.extra" })).toBe(true);
    expect(existsSync(join(pkg, "etc/sample.api.md"))).toBe(true);
    expect(existsSync(join(pkg, "etc/sample.extra.api.md"))).toBe(true);
    expect(existsSync(orphan)).toBe(true);
    expect(run({ update: true, root, filter: "@templatical/sample" })).toBe(
      true,
    );
    expect(existsSync(orphan)).toBe(false);
    expect(existsSync(join(pkg, "etc/sample.extra.api.md"))).toBe(true);
  });

  it("removes a package's last report when filtering by that package", () => {
    const pkg = fixture(ORIGINAL);
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(run({ update: true, root })).toBe(true);
    const manifestPath = join(pkg, "package.json");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    manifest.exports = { ".": { import: "./dist/index.js" } };
    writeFileSync(manifestPath, JSON.stringify(manifest));

    expect(run({ update: true, root, filter: "@templatical/sample" })).toBe(
      true,
    );
    expect(existsSync(join(pkg, "etc/sample.api.md"))).toBe(false);
    expect(() => run({ root, filter: "@templatical/unknown" })).toThrow(
      'No package entry matches "@templatical/unknown".',
    );
  });

  it("refuses a --filter with no value instead of updating everything", () => {
    expect(parseArgs(["--update", "--filter", "@templatical/types"])).toEqual({
      update: true,
      filter: "@templatical/types",
    });
    expect(parseArgs([])).toEqual({ update: false, filter: undefined });
    expect(() => parseArgs(["--update", "--filter"])).toThrow(
      "--filter needs a package or report name.",
    );
    expect(() => parseArgs(["--filter", "--update"])).toThrow(
      "--filter needs a package or report name.",
    );
  });

  it("fails when an entry's declarations were never built", () => {
    const pkg = fixture(ORIGINAL);
    rmSync(join(pkg, "dist/index.d.ts"));
    const errors: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...args) => {
      errors.push(args.join(" "));
    });
    expect(run({ root })).toBe(false);
    expect(errors.join("\n")).toContain("run `pnpm run build` first");
  });
});
