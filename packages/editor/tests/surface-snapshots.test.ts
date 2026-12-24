import { afterEach, describe, expect, it, vi } from "vitest";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { jsonShape, run, themeTokens } from "../scripts/surface-snapshots.mjs";

const repoRoot = resolve(__dirname, "../../..");
const packagesDir = join(repoRoot, "packages");

describe("themeTokens", () => {
  it("lists every --tpl-user-* name a stylesheet reads, once and sorted", () => {
    const css = `
      .tpl { --tpl-primary: var(--tpl-user-primary, #f59e0b);
             --tpl-bg: var( --tpl-user-bg , #fff); }
      .tpl[data-tpl-theme="dark"] { --tpl-primary: var(--tpl-user-dark-primary, var(--tpl-user-primary)); }
      /* a prefix in prose is not a token: --tpl-user-dark- */
    `;
    expect(themeTokens(css)).toEqual([
      "--tpl-user-bg",
      "--tpl-user-dark-primary",
      "--tpl-user-primary",
    ]);
  });

  it("ignores commented references while reading active and nested fallbacks", () => {
    expect(
      themeTokens(`
        /* var(--tpl-user-commented) */
        .tpl { color: var(--tpl-user-active, var(--tpl-user-fallback)); }
      `),
    ).toEqual(["--tpl-user-active", "--tpl-user-fallback"]);
  });

  it("matches the editor's committed token snapshot", () => {
    const css = readFileSync(
      join(packagesDir, "editor/src/styles/index.css"),
      "utf8",
    );
    const committed = JSON.parse(
      readFileSync(
        join(packagesDir, "editor/etc/theme-tokens.surface.json"),
        "utf8",
      ),
    );
    expect(themeTokens(css)).toEqual(committed);
    expect(committed).toContain("--tpl-user-primary");
    expect(committed).toContain("--tpl-user-dark-primary");
  });
});

it("reads the full name of any valid custom property", () => {
  expect(
    themeTokens(
      ".a { color: var(--tpl-user-Foo); x: var(--tpl-user-foo_bar); y: var(--tpl-user-a-); }",
    ),
  ).toEqual(["--tpl-user-Foo", "--tpl-user-a-", "--tpl-user-foo_bar"]);
  expect(
    themeTokens(
      ".a { x: var(--tpl-user-café); y: var(--tpl-user-a\\:b, red); }",
    ),
  ).toEqual(["--tpl-user-a\\:b", "--tpl-user-café"]);
});

describe("jsonShape", () => {
  it("records each path with its type, merging array elements", () => {
    expect(
      jsonShape({
        valid: false,
        issues: [
          { ruleId: "a", blockId: "b" },
          { ruleId: "c", fix: null },
        ],
        count: 2,
      }),
    ).toEqual([
      "$: object",
      "count: number",
      "issues: array",
      "issues[].blockId: string",
      "issues[].fix: null",
      "issues[].ruleId: string",
      "issues[]: object",
      "valid: boolean",
    ]);
  });

  it("stops at an opaque path", () => {
    expect(
      jsonShape({ format: "mjml", content: { blocks: [{ id: "x" }] } }, [
        "content",
      ]),
    ).toEqual(["$: object", "content: object", "format: string"]);
  });

  it("ignores values, so different wording gives the same shape", () => {
    expect(jsonShape({ message: "one", n: 1 })).toEqual(
      jsonShape({ message: "two", n: 99 }),
    );
  });
});

describe("committed surface snapshots", () => {
  it("are exactly the four the script writes", () => {
    const found = readdirSync(packagesDir).flatMap((dir) => {
      try {
        return readdirSync(join(packagesDir, dir, "etc"))
          .filter((file) => file.endsWith(".surface.json"))
          .map((file) => `${dir}/etc/${file}`);
      } catch {
        return [];
      }
    });
    expect(found.sort()).toEqual([
      "editor/etc/theme-tokens.surface.json",
      "media-library/etc/theme-tokens.surface.json",
      "quality/etc/rules.surface.json",
      "template-tools/etc/cli-json.surface.json",
    ]);
  });

  it("record a default severity for every rule and an exit code per CLI case", () => {
    const rules = JSON.parse(
      readFileSync(join(packagesDir, "quality/etc/rules.surface.json"), "utf8"),
    ) as Record<string, string>;
    expect(rules["a11y.img-missing-alt"]).toBe("error");
    expect(
      Object.values(rules).every((severity) =>
        ["error", "warning", "info"].includes(severity),
      ),
    ).toBe(true);
    const cli = JSON.parse(
      readFileSync(
        join(packagesDir, "template-tools/etc/cli-json.surface.json"),
        "utf8",
      ),
    ) as Record<string, { exitCode: number; shape: string[] }>;
    expect(cli["validate"].exitCode).toBe(0);
    expect(cli["validate (invalid)"].exitCode).toBe(1);
    for (const name of ["validate", "validate (invalid)", "schema"]) {
      expect(cli[name].shape).toEqual(
        expect.arrayContaining(["ok: boolean", "version: number"]),
      );
    }
    expect(cli["usage"]).toEqual({
      exitCode: 2,
      shape: [
        "$: object",
        "error.code: string",
        "error.message: string",
        "error: object",
        "ok: boolean",
        "version: number",
      ],
    });
    expect(cli["validate (lint issues)"].shape).toContain(
      "data.issues[].ruleId: string",
    );
    expect(cli["schema"].shape).toEqual([
      "$: object",
      "data: object",
      "ok: boolean",
      "version: number",
    ]);
    expect(cli["migrate --write"].shape).toContain("data.file: string");
    expect(cli["migrate --write (current)"].shape).not.toContain(
      "data.file: string",
    );
    expect(cli["strings export --out"].shape).toContain("data.count: number");
    expect(cli["strings import"].shape).toContain("data.applied: number");
    expect(cli["strings import (rejected)"].exitCode).toBe(1);
    expect(cli["strings import (rejected)"].shape).toContain(
      "data.rejected[].reason: string",
    );
  });

  it("stay out of the published tarballs", () => {
    for (const dir of [
      "editor",
      "media-library",
      "quality",
      "template-tools",
    ]) {
      const files = JSON.parse(
        readFileSync(join(packagesDir, dir, "package.json"), "utf8"),
      ).files as string[];
      expect(files.some((entry) => entry.startsWith("etc"))).toBe(false);
    }
  });
});

describe("run() against isolated snapshots", () => {
  let root: string | undefined;

  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true });
    root = undefined;
    vi.restoreAllMocks();
  });

  function fixture(current?: string) {
    root = mkdtempSync(join(tmpdir(), "tpl-surface-snapshots-"));
    const path = join(root, "sample.surface.json");
    if (current !== undefined) writeFileSync(path, current);
    const snapshotSource = async () => [{ path, content: '{"value":true}\n' }];
    return { path, snapshotSource };
  }

  it("passes a matching snapshot without touching it", async () => {
    const { path, snapshotSource } = fixture('{"value":true}\n');
    const before = statSync(path).mtimeMs;
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await run({ root, snapshotSource })).toBe(true);
    expect(readFileSync(path, "utf8")).toBe('{"value":true}\n');
    expect(statSync(path).mtimeMs).toBe(before);
  });

  it("reports a stale snapshot with a diff and leaves it alone", async () => {
    const { path, snapshotSource } = fixture('{"value":false}\n');
    const before = statSync(path).mtimeMs;
    const errors: string[] = [];
    vi.spyOn(console, "error").mockImplementation((line) => {
      errors.push(String(line));
    });
    expect(await run({ root, snapshotSource })).toBe(false);
    expect(readFileSync(path, "utf8")).toBe('{"value":false}\n');
    expect(statSync(path).mtimeMs).toBe(before);
    expect(errors.join("\n")).toContain('-{"value":false}');
    expect(errors.join("\n")).toContain('+{"value":true}');
    expect(errors.join("\n")).toContain(
      "A removed token, rule or field, a changed field type or exit code, or a raised rule severity is breaking and needs a major changeset; an addition or a lowered severity is not.",
    );
  });

  it("fails a missing snapshot in check mode", async () => {
    const { path, snapshotSource } = fixture();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await run({ root, snapshotSource })).toBe(false);
    expect(() => readFileSync(path, "utf8")).toThrow();
  });

  it("writes the expected content on update and then passes a check", async () => {
    const { path, snapshotSource } = fixture();
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await run({ update: true, root, snapshotSource })).toBe(true);
    expect(readFileSync(path, "utf8")).toBe('{"value":true}\n');
    expect(await run({ root, snapshotSource })).toBe(true);
  });
});
