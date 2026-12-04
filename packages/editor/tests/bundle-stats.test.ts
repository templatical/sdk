import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  existsSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";
import {
  computeBundleStats,
  localeOfModule,
  COUNTED_LOCALE,
} from "../scripts/bundle-stats-plugin.ts";

const gz = (s: string) => gzipSync(Buffer.from(s)).byteLength;

describe("localeOfModule", () => {
  it("reads the locale code from an editor or media-library locale module", () => {
    expect(localeOfModule("/repo/packages/editor/src/i18n/locales/de.ts")).toBe(
      "de",
    );
    expect(
      localeOfModule("/repo/packages/media-library/src/i18n/locales/pt-BR.ts"),
    ).toBe("pt-BR");
    expect(localeOfModule("C:\\repo\\editor\\src\\i18n\\locales\\en.ts")).toBe(
      "en",
    );
  });

  it("returns null for any other module", () => {
    expect(localeOfModule(null)).toBe(null);
    expect(localeOfModule("/repo/packages/editor/src/i18n/index.ts")).toBe(
      null,
    );
    expect(localeOfModule("/repo/packages/editor/src/locales/de.ts")).toBe(
      null,
    );
    expect(localeOfModule("/repo/packages/editor/src/i18n/locales/de.js")).toBe(
      null,
    );
  });
});

describe("computeBundleStats", () => {
  let dir: string;
  const files: Record<string, string> = {
    "entry.js":
      'import { a } from "./shared.js";\nconst x = import("./lazy.js");',
    "shared.js": "export const a = 1;",
    "lazy.js": "export default 'lazy chunk';",
    "en-1.js": "export default { hello: 'Hello' };",
    "de-1.js": "export default { hello: 'Hallo Welt, guten Tag' };",
    "fr-1.js": "export default { hello: 'Bonjour tout le monde' };",
    "notes.txt": "ignored",
  };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "tpl-bundle-stats-"));
    for (const [name, body] of Object.entries(files))
      writeFileSync(join(dir, name), body);
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const run = (chunkLocales: Map<string, string>) =>
    computeBundleStats({
      distDir: dir,
      entry: "entry.js",
      pkgVersion: "9.9.9",
      chunkLocales,
      now: new Date("2026-12-04T00:00:00.000Z"),
    });

  it("counts the English locale in lazy and leaves the other locales out", () => {
    const stats = run(
      new Map([
        ["en-1.js", "en"],
        ["de-1.js", "de"],
        ["fr-1.js", "fr"],
      ]),
    );
    expect(stats).toEqual({
      version: "9.9.9",
      initialGzipBytes: gz(files["entry.js"]) + gz(files["shared.js"]),
      initialRawBytes: files["entry.js"].length + files["shared.js"].length,
      initialFileCount: 2,
      lazyGzipBytes: gz(files["lazy.js"]) + gz(files["en-1.js"]),
      lazyRawBytes: files["lazy.js"].length + files["en-1.js"].length,
      lazyFileCount: 2,
      otherLocalesGzipBytes: gz(files["de-1.js"]) + gz(files["fr-1.js"]),
      otherLocalesFileCount: 2,
      generatedAt: "2026-12-04T00:00:00.000Z",
    });
  });

  it("counts every chunk as lazy when no locale chunks are known", () => {
    const stats = run(new Map());
    expect(stats.lazyFileCount).toBe(4);
    expect(stats.otherLocalesFileCount).toBe(0);
    expect(stats.otherLocalesGzipBytes).toBe(0);
  });

  it("never excludes a locale chunk the entry imports statically", () => {
    writeFileSync(
      join(dir, "entry.js"),
      'import "./de-1.js";\nimport { a } from "./shared.js";',
    );
    const stats = run(new Map([["de-1.js", "de"]]));
    expect(stats.initialFileCount).toBe(3);
    expect(stats.otherLocalesFileCount).toBe(0);
  });

  it("follows export-from and side-effect imports but stops at import()", () => {
    writeFileSync(
      join(dir, "entry.js"),
      'export { a } from "./shared.js";\nimport"./en-1.js";\nimport("./lazy.js");',
    );
    const stats = run(new Map([["en-1.js", "en"]]));
    expect(stats.initialFileCount).toBe(3);
    expect(stats.lazyFileCount).toBe(3);
    expect(stats.lazyGzipBytes).toBe(
      gz(files["lazy.js"]) + gz(files["de-1.js"]) + gz(files["fr-1.js"]),
    );
  });
});

describe("dist/bundle-stats.json", () => {
  const DIST = join(import.meta.dirname, "..", "dist");
  const localeCodes = (pkg: string) =>
    readdirSync(join(import.meta.dirname, "..", "..", pkg, "src/i18n/locales"))
      .filter((f) => f.endsWith(".ts"))
      .map((f) => f.slice(0, -3));

  it("leaves out every non-English locale chunk of the editor and media-library", () => {
    // Built artifact: CI's test job downloads the build job's dist.
    const file = join(DIST, "bundle-stats.json");
    if (!existsSync(file)) {
      throw new Error(
        "dist/bundle-stats.json not found. Run `pnpm --filter @templatical/editor run build` before running this test.",
      );
    }
    const stats = JSON.parse(readFileSync(file, "utf8"));
    const others = [
      ...localeCodes("editor"),
      ...localeCodes("media-library"),
    ].filter((code) => code !== COUNTED_LOCALE);
    expect(stats.otherLocalesFileCount).toBe(others.length);
    expect(stats.otherLocalesGzipBytes).toBeGreaterThan(0);
  });
});
