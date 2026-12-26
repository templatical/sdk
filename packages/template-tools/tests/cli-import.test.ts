import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

// Spying on an ES module's export (`vi.spyOn(await import("..."), "resolveOptional")`)
// is unreliable — depending on how Vite transforms the module the property is
// non-configurable and the spy throws. A `vi.mock` factory gated by a mutable
// flag works regardless, so the missing-dependency case flips this instead.
let optionalAvailable = true;
const stripoStub = vi.hoisted(() => ({
  omitFonts: false,
  content: {
    schemaVersion: 1,
    blocks: [] as unknown[],
    settings: { locale: "en", width: 600 },
  },
  report: {
    entries: [
      {
        sourceType: "esd-stripe",
        blockType: "section",
        status: "converted" as const,
      },
    ],
    warnings: ["kept the stripe"],
    summary: {
      total: 1,
      converted: 1,
      approximated: 0,
      htmlFallback: 0,
      skipped: 0,
    },
  },
}));
vi.mock("../src/cli/resolve-optional", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../src/cli/resolve-optional")>();
  return {
    resolveOptional: (spec: string, cwd?: string) => {
      if (!optionalAvailable) return Promise.resolve(null);
      if (spec === "@templatical/import-stripo" && stripoStub.omitFonts) {
        return Promise.resolve({
          convertStripoTemplate: () => ({
            content: stripoStub.content,
            report: stripoStub.report,
          }),
        });
      }
      return actual.resolveOptional(spec, cwd);
    },
  };
});

import { parseArgs } from "../src/cli/args";
import { setJsonMode } from "../src/cli/output";
import {
  detectFormat,
  FORMATS,
  runImport,
  summarizeReport,
  unpackStripoSource,
} from "../src/cli/commands/import";
import { InputError, UsageError } from "../src/cli/io";
import { resolveOptional } from "../src/cli/resolve-optional";
import { validateTemplate } from "../src/validate";

let dir: string;
let stdout: string[];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "tt-import-"));
  stdout = [];
  vi.spyOn(process.stdout, "write").mockImplementation((c) => {
    stdout.push(String(c));
    return true;
  });
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});

afterEach(() => {
  setJsonMode(false);
  optionalAvailable = true;
  stripoStub.omitFonts = false;
  vi.restoreAllMocks();
});

describe("detectFormat", () => {
  it("reads html from the extension", () => {
    expect(detectFormat("a.html", "<table></table>")).toBe("html");
    expect(detectFormat("a.htm", "<table></table>")).toBe("html");
  });

  it("reads html from a leading angle bracket", () => {
    expect(detectFormat("a.txt", "  <div>hi</div>")).toBe("html");
  });

  it("distinguishes unlayer from beefree by their root key", () => {
    expect(detectFormat("a.json", JSON.stringify({ body: { rows: [] } }))).toBe(
      "unlayer",
    );
    expect(detectFormat("a.json", JSON.stringify({ page: { rows: [] } }))).toBe(
      "beefree",
    );
  });

  it("returns null when it cannot tell", () => {
    expect(detectFormat("a.json", JSON.stringify({ whatever: 1 }))).toBeNull();
    expect(detectFormat("a.bin", " binary")).toBeNull();
    expect(detectFormat("a.json", "{not json")).toBeNull();
  });

  it("reads mjml from the extension and from a leading tag, even as .html", () => {
    expect(detectFormat("a.mjml", "<mjml></mjml>")).toBe("mjml");
    expect(detectFormat("a.html", "<mjml><mj-body></mj-body></mjml>")).toBe(
      "mjml",
    );
    expect(detectFormat("a.html", "<mj-body></mj-body>")).toBe("mjml");
  });

  it("reads stripo from class tokens before the generic html branch", () => {
    expect(detectFormat("a.html", '<div class="esd-structure">x</div>')).toBe(
      "stripo",
    );
    expect(
      detectFormat(
        "a.json",
        JSON.stringify({ html: '<div class="es-wrapper"></div>', css: "p{}" }),
      ),
    ).toBe("stripo");
  });

  it("reads topol, chamaileon and easy-email-pro from their persist shapes", () => {
    expect(
      detectFormat("a.json", JSON.stringify({ tagName: "mj-global-style" })),
    ).toBe("topol");
    expect(
      detectFormat("a.json", JSON.stringify({ body: { type: "body" } })),
    ).toBe("chamaileon");
    expect(
      detectFormat(
        "a.json",
        JSON.stringify({
          content: {
            type: "page",
            children: [{ type: "standard-section" }],
          },
        }),
      ),
    ).toBe("easy-email-pro");
  });
});

describe("unpackStripoSource", () => {
  it("unwraps a JSON envelope and falls back to raw markup", () => {
    expect(
      unpackStripoSource(
        JSON.stringify({ html: "<div></div>", css: "p{color:red}" }),
      ),
    ).toEqual({ html: "<div></div>", css: "p{color:red}" });
    expect(unpackStripoSource("<div class='es-wrapper'></div>")).toEqual({
      html: "<div class='es-wrapper'></div>",
    });
    expect(unpackStripoSource("{not json")).toEqual({ html: "{not json" });
  });
});

describe("summarizeReport", () => {
  it("counts entries by status", () => {
    expect(
      summarizeReport({
        entries: [
          { status: "converted" },
          { status: "converted" },
          { status: "approximated" },
          { status: "html-fallback" },
          { status: "skipped" },
        ],
        warnings: ["one warning"],
      }),
    ).toEqual({
      total: 5,
      converted: 2,
      approximated: 1,
      htmlFallback: 1,
      skipped: 1,
      warnings: ["one warning"],
    });
  });

  it("survives a report with no entries", () => {
    expect(summarizeReport(undefined).total).toBe(0);
  });
});

describe("import command", () => {
  it("reports every known format with whether its converter resolves", async () => {
    setJsonMode(true);
    expect(
      await runImport(parseArgs(["import", "--list-formats", "--json"])),
    ).toBe(0);
    const out = JSON.parse(stdout.join("")).data;
    // Every registry entry is reported, each with an availability flag, so a
    // caller never guesses and a new converter appears here for free.
    expect(out.formats.map((f: { format: string }) => f.format).sort()).toEqual(
      Object.keys(FORMATS).sort(),
    );
    for (const f of out.formats) expect(typeof f.available).toBe("boolean");
  });

  it("converts an unlayer design and writes a working file", async () => {
    const src = join(dir, "design.json");
    writeFileSync(src, JSON.stringify({ body: { rows: [] } }), "utf8");
    setJsonMode(true);
    expect(
      await runImport(parseArgs(["import", src, "--cwd", dir, "--json"])),
    ).toBe(0);
    const out = JSON.parse(stdout.join("")).data;
    expect(out.format).toBe("unlayer");
    expect(readFileSync(out.file, "utf8")).toContain('"blocks"');
  });

  it("passes --default-locale to the importer", async () => {
    const src = join(dir, "german.html");
    writeFileSync(src, "<p>Hallo</p>", "utf8");
    setJsonMode(true);
    expect(
      await runImport(
        parseArgs([
          "import",
          src,
          "--default-locale",
          "de",
          "--cwd",
          dir,
          "--json",
        ]),
      ),
    ).toBe(0);
    const out = JSON.parse(stdout.join("")).data;
    expect(JSON.parse(readFileSync(out.file, "utf8")).settings.locale).toBe(
      "de",
    );
  });

  it.each(["{{lang}}", "not a tag"])(
    "refuses --default-locale %j as misuse and writes nothing",
    async (value) => {
      const src = join(dir, "german.html");
      writeFileSync(src, "<p>Hallo</p>", "utf8");
      const run = runImport(
        parseArgs(["import", src, `--default-locale=${value}`, "--cwd", dir]),
      );
      await expect(run).rejects.toThrow(UsageError);
      await expect(run).rejects.toThrow(
        `--default-locale needs a language tag such as en or de-AT, not "${value}".`,
      );
      expect(stdout.join("")).toBe("");
    },
  );

  it("refuses an empty --default-locale= before it writes", () => {
    const src = join(dir, "german.html");
    writeFileSync(src, "<p>Hallo</p>", "utf8");
    expect(() =>
      parseArgs(["import", src, "--default-locale=", "--cwd", dir]),
    ).toThrow(new UsageError("--default-locale needs a value."));
  });

  it("accepts --default-locale with an underscore, as the importers do", async () => {
    const src = join(dir, "german.html");
    writeFileSync(src, "<p>Hallo</p>", "utf8");
    setJsonMode(true);
    expect(
      await runImport(
        parseArgs([
          "import",
          src,
          "--default-locale",
          "de_AT",
          "--cwd",
          dir,
          "--json",
        ]),
      ),
    ).toBe(0);
    const out = JSON.parse(stdout.join("")).data;
    expect(JSON.parse(readFileSync(out.file, "utf8")).settings.locale).toBe(
      "de-AT",
    );
  });

  it("refuses an undetectable source and asks for --format", async () => {
    const src = join(dir, "mystery.json");
    writeFileSync(src, JSON.stringify({ nope: true }), "utf8");
    await expect(
      runImport(parseArgs(["import", src, "--cwd", dir])),
    ).rejects.toThrow(/--format/);
  });

  it("rejects an unknown --format naming the known ones", async () => {
    const src = join(dir, "x.json");
    writeFileSync(src, "{}", "utf8");
    await expect(
      runImport(
        parseArgs(["import", src, "--format", "mailchimp", "--cwd", dir]),
      ),
    ).rejects.toThrow(UsageError);
  });

  it("names the install command when a converter is missing", async () => {
    optionalAvailable = false;
    const src = join(dir, "design.json");
    writeFileSync(src, JSON.stringify({ body: { rows: [] } }), "utf8");
    await expect(
      runImport(parseArgs(["import", src, "--cwd", dir])),
    ).rejects.toThrow(/npm install @templatical.import-unlayer/);
  });

  it("imports stripo when the converter omits customFonts", async () => {
    stripoStub.omitFonts = true;
    const src = join(dir, "mail.html");
    writeFileSync(src, '<table class="esd-stripe"></table>', "utf8");
    setJsonMode(true);
    expect(
      await runImport(
        parseArgs([
          "import",
          src,
          "--format",
          "stripo",
          "--cwd",
          dir,
          "--json",
        ]),
      ),
    ).toBe(0);
    const body = JSON.parse(stdout.join(""));
    expect(body).toMatchObject({
      ok: true,
      version: 1,
      data: {
        format: "stripo",
        file: join(dir, ".templatical/mail.json"),
        report: stripoStub.report,
        customFonts: [],
      },
    });
    expect(body.error).toBeUndefined();
    expect(JSON.parse(readFileSync(body.data.file, "utf8"))).toEqual(
      stripoStub.content,
    );
  });

  it("rejects a JSON importer source that is not JSON", async () => {
    const src = join(dir, "bad.json");
    writeFileSync(src, "{ not json");
    await expect(
      runImport(
        parseArgs(["import", src, "--format", "unlayer", "--cwd", dir]),
      ),
    ).rejects.toThrow(
      new InputError(
        `${src} is not valid JSON: Expected property name or '}' in JSON at position 2 (line 1 column 3)`,
      ),
    );
  });

  it("refuses a missing source file", async () => {
    await expect(
      runImport(parseArgs(["import", "--cwd", dir])),
    ).rejects.toThrow(/needs a source file/);
    await expect(
      runImport(parseArgs(["import", "nope.json", "--cwd", dir])),
    ).rejects.toThrow(/Could not read/);
  });
});

const REPO_ROOT = resolve(import.meta.dirname, "../../..");

describe("import command — real fixtures convert to valid Templatical JSON", () => {
  const cases = [
    {
      format: "unlayer",
      fixture: "packages/import-unlayer/src/__tests__/fixtures/example-1.json",
    },
    {
      format: "beefree",
      fixture: "packages/import-beefree/src/__tests__/fixtures/example-1.json",
    },
    {
      format: "html",
      fixture: "packages/import-html/src/__tests__/fixtures/multi-column.html",
    },
  ] as const;

  // Each converter package is optional (install-on-demand) and resolved from
  // node_modules at runtime — resolveOptional throws rather than resolving to
  // null when a package.json is found but its dist hasn't been built, so a
  // pre-check with .catch(() => null) treats "not installed" and "not built
  // yet" the same way: skip. CI builds every package before running tests, so
  // the real assertions run there. Mirrors the graceful skip in the "real
  // fixtures" fixture-based groups elsewhere in this repo (e.g. the
  // e2e-consumer suites).
  it.each(cases)(
    "imports a $format fixture end-to-end",
    async ({ format, fixture }) => {
      const spec = FORMATS[format];
      const available = await resolveOptional(spec.pkg, dir).catch(() => null);
      if (!available) return;

      const src = join(dir, basename(fixture));
      writeFileSync(
        src,
        readFileSync(resolve(REPO_ROOT, fixture), "utf8"),
        "utf8",
      );
      setJsonMode(true);
      expect(
        await runImport(
          parseArgs([
            "import",
            src,
            "--format",
            format,
            "--cwd",
            dir,
            "--json",
          ]),
        ),
      ).toBe(0);
      const out = JSON.parse(stdout.join("")).data;
      const written = JSON.parse(readFileSync(out.file, "utf8"));
      const { valid, issues } = validateTemplate(written);
      expect(issues).toEqual([]);
      expect(valid).toBe(true);
      expect(out.report.summary.total).toBeGreaterThan(0);
    },
  );
});
