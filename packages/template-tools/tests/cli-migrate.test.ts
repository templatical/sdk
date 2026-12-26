import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "../src/cli/args";
import { setJsonMode } from "../src/cli/output";
import { runMigrate } from "../src/cli/commands/migrate";
import { runValidate } from "../src/cli/commands/validate";
import { runRender } from "../src/cli/commands/render";
import { runStrings } from "../src/cli/commands/strings";
import { runEdit } from "../src/cli/commands/edit";
import {
  currentTemplate,
  InvalidTemplateError,
  UsageError,
} from "../src/cli/io";
import { main } from "../src/bin";
import { validateTemplate } from "../src/validate";
import { v0Blocks, v0TableWithBadCellId } from "./helpers/v0-template";

const pad = { top: 0, right: 0, bottom: 0, left: 0 };
const BLOCKS = [
  {
    id: "title_1",
    type: "title",
    content: "Hello",
    level: 1,
    textAlign: "left",
    styles: { padding: pad },
  },
];
const SETTINGS = {
  width: 600,
  backgroundColor: "#ffffff",
  textColor: "#111111",
  fontFamily: "Arial, sans-serif",
  linkUnderline: true,
  locale: "en",
};

let dir: string;
let stdout: string[];
let stderr: string[];

function write(name: string, value: unknown): string {
  const file = join(dir, name);
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  return file;
}

function read(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "tt-migrate-"));
  stdout = [];
  stderr = [];
  vi.spyOn(process.stdout, "write").mockImplementation((c) => {
    stdout.push(String(c));
    return true;
  });
  vi.spyOn(process.stderr, "write").mockImplementation((c) => {
    stderr.push(String(c));
    return true;
  });
});

afterEach(() => {
  setJsonMode(false);
  vi.restoreAllMocks();
});

describe("templatical migrate", () => {
  it("prints a template stored without schemaVersion at the current one, and leaves the file alone", () => {
    const file = write("t.json", { blocks: BLOCKS, settings: SETTINGS });
    setJsonMode(true);

    expect(runMigrate(parseArgs(["migrate", file]))).toBe(0);

    expect(JSON.parse(stdout.join("")).data).toEqual({
      from: 0,
      to: 1,
      migrated: true,
      content: { schemaVersion: 1, blocks: BLOCKS, settings: SETTINGS },
    });
    expect(read(file)).toEqual({ blocks: BLOCKS, settings: SETTINGS });
  });

  it("prints the migrated template as pretty JSON when not writing", () => {
    const file = write("t.json", { blocks: BLOCKS, settings: SETTINGS });

    expect(runMigrate(parseArgs(["migrate", file]))).toBe(0);

    expect(stdout.join("")).toBe(
      `${JSON.stringify({ schemaVersion: 1, blocks: BLOCKS, settings: SETTINGS }, null, 2)}\n`,
    );
    expect(read(file)).toEqual({ blocks: BLOCKS, settings: SETTINGS });
  });

  it("writes the migrated template with --write", () => {
    const file = write("t.json", { blocks: BLOCKS, settings: SETTINGS });

    expect(runMigrate(parseArgs(["migrate", file, "--write"]))).toBe(0);

    expect(read(file)).toEqual({
      schemaVersion: 1,
      blocks: BLOCKS,
      settings: SETTINGS,
    });
    expect(stdout.join("")).toBe(
      `Migrated ${file} from schemaVersion 0 to 1\n`,
    );
  });

  it("writes nothing for a template already current", () => {
    const current = { schemaVersion: 1, blocks: BLOCKS, settings: SETTINGS };
    const file = write("t.json", current);
    const before = readFileSync(file, "utf8");
    setJsonMode(true);

    expect(runMigrate(parseArgs(["migrate", file, "--write"]))).toBe(0);

    expect(JSON.parse(stdout.join("")).data).toEqual({
      from: 1,
      to: 1,
      migrated: false,
    });
    expect(readFileSync(file, "utf8")).toBe(before);
  });

  it("refuses a template a newer SDK wrote (exit 1 via InvalidTemplateError)", () => {
    const file = write("t.json", {
      schemaVersion: 2,
      blocks: BLOCKS,
      settings: SETTINGS,
    });

    expect(() => runMigrate(parseArgs(["migrate", file]))).toThrow(
      new InvalidTemplateError(
        `${file}: [Templatical] This template has schemaVersion 2, but this SDK reads up to 1. Upgrade @templatical packages to open it.`,
      ),
    );
  });

  it("refuses JSON that isn't template content", () => {
    const file = write("t.json", { settings: SETTINGS });
    expect(() => runMigrate(parseArgs(["migrate", file]))).toThrow(
      InvalidTemplateError,
    );
  });

  it("needs a file", () => {
    expect(() => runMigrate(parseArgs(["migrate"]))).toThrow(UsageError);
  });
});

describe("schemaVersion in validate and edit", () => {
  it("validates a template stored without schemaVersion and says it was read as current", async () => {
    const file = write("t.json", { blocks: BLOCKS, settings: SETTINGS });
    setJsonMode(true);

    expect(await runValidate(parseArgs(["validate", file]))).toBe(0);

    expect(JSON.parse(stdout.join("")).data).toMatchObject({
      valid: true,
      migratedFrom: 0,
    });
    expect(stderr.join("")).toContain(
      `${file} is stored at schemaVersion 0; it was read as 1. Run \`templatical migrate ${file} --write\` to store it.`,
    );
  });

  it("migrates a 0.x countdown and hero in memory before checking them", async () => {
    const file = write("t.json", { blocks: v0Blocks(), settings: SETTINGS });
    setJsonMode(true);

    expect(await runValidate(parseArgs(["validate", file]))).toBe(0);

    const data = JSON.parse(stdout.join("")).data;
    expect(data.valid).toBe(true);
    expect(data.migratedFrom).toBe(0);
    expect(
      data.issues.filter((i: { ruleId: string }) =>
        i.ruleId.startsWith("schema."),
      ),
    ).toEqual([]);
    // The file on disk is not touched.
    expect(read(file)).not.toHaveProperty("schemaVersion");
  });

  it("renders a 0.x countdown and hero after migrating them in memory", async () => {
    const file = write("t.json", { blocks: v0Blocks(), settings: SETTINGS });

    expect(await runRender(parseArgs(["render", file]))).toBe(0);

    const mjml = stdout.join("");
    expect(mjml).toContain("<mj-hero");
    expect(mjml).toContain('vertical-align="middle"');
    expect(read(file)).not.toHaveProperty("schemaVersion");
  });

  it("exports strings from a 0.x countdown and hero after migrating them in memory", () => {
    const file = write("t.json", {
      blocks: v0Blocks(),
      settings: { ...SETTINGS, locales: ["de"] },
    });
    setJsonMode(true);

    expect(
      runStrings(parseArgs(["strings", "export", file, "--locale", "de"])),
    ).toBe(0);

    const entries = JSON.parse(stdout.join("")).data.strings as {
      id: string;
    }[];
    expect(entries.map((e) => e.id)).toEqual([
      "countdown_1/labelDays",
      "countdown_1/labelHours",
      "countdown_1/labelMinutes",
      "countdown_1/labelSeconds",
      "countdown_1/expiredMessage",
    ]);
  });

  function exportV0Strings() {
    const file = write("t.json", {
      blocks: v0Blocks(),
      settings: { ...SETTINGS, locales: ["de"] },
    });
    const out = join(dir, "de.json");
    expect(
      runStrings(
        parseArgs(["strings", "export", file, "--locale", "de", "--out", out]),
      ),
    ).toBe(0);
    stdout.length = 0;
    stderr.length = 0;
    return { file, out, strings: read(out) };
  }

  it("strings import leaves a 0.x file unwritten when no string applies", () => {
    const { file, out, strings } = exportV0Strings();
    const before = readFileSync(file, "utf8");
    strings.strings[0].text = "Tage";
    strings.strings[0].sourceHash = "stale";
    writeFileSync(out, JSON.stringify(strings));
    setJsonMode(true);

    expect(runStrings(parseArgs(["strings", "import", file, out]))).toBe(1);

    expect(readFileSync(file, "utf8")).toBe(before);
    const data = JSON.parse(stdout.join("")).data;
    expect(data).toEqual({
      applied: 0,
      rejected: [{ id: "countdown_1/labelDays", reason: "stale" }],
      skipped: strings.strings
        .slice(1)
        .map((e: { id: string }) => ({ id: e.id, reason: "missing" })),
      migratedFrom: 0,
    });
  });

  it("strings import with only skipped entries leaves a 0.x file unwritten and exits 0", () => {
    const { file, out } = exportV0Strings();
    const before = readFileSync(file, "utf8");

    expect(runStrings(parseArgs(["strings", "import", file, out]))).toBe(0);

    expect(readFileSync(file, "utf8")).toBe(before);
    expect(stdout.join("")).toBe(
      [
        `Applied 0 strings; ${file} is stored at schemaVersion 0 and was not written`,
        "  Skipped countdown_1/labelDays: missing",
        "  Skipped countdown_1/labelHours: missing",
        "  Skipped countdown_1/labelMinutes: missing",
        "  Skipped countdown_1/labelSeconds: missing",
        "  Skipped countdown_1/expiredMessage: missing",
      ].join("\n") + "\n",
    );
  });

  it("strings import says a 0.x file is now stored at the current version", () => {
    const { file, out, strings } = exportV0Strings();
    strings.strings[0].text = "Tage";
    writeFileSync(out, JSON.stringify(strings));
    setJsonMode(true);

    expect(runStrings(parseArgs(["strings", "import", file, out]))).toBe(0);

    const stored = read(file);
    expect(stored.schemaVersion).toBe(1);
    expect(stored.blocks[0]).toMatchObject({
      id: "countdown_1",
      digitBackgroundColor: "#ffffff",
      l10n: { de: { text: { labelDays: { value: "Tage" } } } },
    });
    expect(JSON.parse(stdout.join("")).data).toMatchObject({
      applied: 1,
      migratedFrom: 0,
    });
    expect(stderr.join("")).toContain(
      `${file} is now stored at schemaVersion 1 (it was 0).`,
    );
  });

  it("checks a 0.x table that migration can't read as written", async () => {
    const file = write("t.json", {
      blocks: [v0TableWithBadCellId()],
      settings: SETTINGS,
    });
    setJsonMode(true);

    expect(await runValidate(parseArgs(["validate", file]))).toBe(1);

    const data = JSON.parse(stdout.join("")).data;
    expect(data).not.toHaveProperty("migratedFrom");
    expect(
      data.issues.some(
        (i: { path: string }) => i.path === "/blocks/0/rows/0/cells/0/id",
      ),
    ).toBe(true);
    expect(stderr.join("")).not.toContain("schemaVersion");
  });

  it("reports a 0.x template's own issues with migratedFrom", async () => {
    const [countdown] = v0Blocks();
    const file = write("t.json", {
      blocks: [countdown, { id: "x", type: "nope" }],
      settings: SETTINGS,
    });
    setJsonMode(true);

    expect(await runValidate(parseArgs(["validate", file]))).toBe(1);

    const data = JSON.parse(stdout.join("")).data;
    expect(data.valid).toBe(false);
    expect(data.migratedFrom).toBe(0);
    expect(data.issues.map((i: { ruleId: string }) => i.ruleId)).toEqual([
      "schema.unknown-block-type",
    ]);
    expect(stderr.join("")).toContain(
      `${file} is stored at schemaVersion 0; it was read as 1.`,
    );
  });

  it("checks a newer or malformed schemaVersion as written, with no migratedFrom", async () => {
    for (const schemaVersion of [2, null, -1, 1.5]) {
      stdout.length = 0;
      const file = write("t.json", {
        schemaVersion,
        blocks: v0Blocks(),
        settings: SETTINGS,
      });
      setJsonMode(true);

      expect(await runValidate(parseArgs(["validate", file]))).toBe(1);

      const data = JSON.parse(stdout.join("")).data;
      expect(data).not.toHaveProperty("migratedFrom");
      expect(data.issues[0]).toMatchObject({
        ruleId: schemaVersion === 2 ? "schema.schemaVersion" : "schema.type",
        path: "/schemaVersion",
      });
      // The countdown is checked as written, against the current schema.
      expect(
        data.issues.some(
          (i: { ruleId: string }) => i.ruleId === "schema.required",
        ),
      ).toBe(true);
    }
  });

  it("leaves a document without a blocks array unmigrated, with no migratedFrom", async () => {
    const file = write("t.json", { settings: SETTINGS });
    setJsonMode(true);

    expect(await runValidate(parseArgs(["validate", file]))).toBe(1);

    const data = JSON.parse(stdout.join("")).data;
    expect(data).not.toHaveProperty("migratedFrom");
    expect(data.issues[0]).toMatchObject({
      ruleId: "schema.type",
      path: "/blocks",
    });
    expect(stderr.join("")).not.toContain("schemaVersion");
  });

  it("says nothing about the version of a current template", async () => {
    const file = write("t.json", {
      schemaVersion: 1,
      blocks: BLOCKS,
      settings: SETTINGS,
    });
    setJsonMode(true);

    expect(await runValidate(parseArgs(["validate", file]))).toBe(0);

    expect(JSON.parse(stdout.join("")).data).not.toHaveProperty("migratedFrom");
    expect(stderr.join("")).not.toContain("schemaVersion");
  });

  it("reports a newer or malformed schemaVersion as a structural error", () => {
    expect(
      validateTemplate({ schemaVersion: 2, blocks: [], settings: SETTINGS }),
    ).toEqual({
      valid: false,
      issues: [
        {
          ruleId: "schema.schemaVersion",
          severity: "error",
          path: "/schemaVersion",
          message:
            "schemaVersion 2 is newer than this tool reads (up to 1); upgrade @templatical/template-tools",
        },
      ],
    });
    expect(
      validateTemplate({
        schemaVersion: "1",
        blocks: [],
        settings: SETTINGS,
      }).issues,
    ).toEqual([
      {
        ruleId: "schema.type",
        severity: "error",
        path: "/schemaVersion",
        message: "schemaVersion must be a non-negative integer",
      },
    ]);
  });

  it("edit writes the template at the current version", () => {
    const file = write("t.json", { blocks: BLOCKS, settings: SETTINGS });

    expect(
      runEdit(
        parseArgs([
          "edit",
          file,
          "--op",
          '{"op":"updateBlock","blockId":"title_1","set":{"content":"Hi"}}',
        ]),
      ),
    ).toBe(0);

    expect(read(file)).toMatchObject({
      schemaVersion: 1,
      blocks: [{ id: "title_1", content: "Hi" }],
    });
  });
});

describe("migrate through the CLI entry point", () => {
  it("dispatches migrate from main()", async () => {
    const file = write("t.json", { blocks: BLOCKS, settings: SETTINGS });
    expect(await main(["migrate", file, "--write"])).toBe(0);
    expect(read(file)).toMatchObject({ schemaVersion: 1 });
  });

  it("says a current file needs nothing written", () => {
    const file = write("t.json", {
      schemaVersion: 1,
      blocks: BLOCKS,
      settings: SETTINGS,
    });
    expect(runMigrate(parseArgs(["migrate", file, "--write"]))).toBe(0);
    expect(stdout.join("")).toBe(
      `${file} is already at schemaVersion 1; nothing written\n`,
    );
  });

  it("reads a newer file in memory as an invalid template", () => {
    expect(() =>
      currentTemplate({ schemaVersion: 4, blocks: [] }, "x.json"),
    ).toThrow(
      new InvalidTemplateError(
        "x.json: [Templatical] This template has schemaVersion 4, but this SDK reads up to 1. Upgrade @templatical packages to open it.",
      ),
    );
  });
});
