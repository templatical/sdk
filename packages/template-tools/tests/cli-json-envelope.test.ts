import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SdkError, createDefaultTemplateContent, createMenuBlock } from "@templatical/types";
import { exitCodeForError, main, runCli } from "../src/bin";
import { InputError, InvalidTemplateError, MissingDependencyError, UsageError } from "../src/cli/io";
import { setJsonMode } from "../src/cli/output";
import { validateTemplate } from "../src/validate";

let dir: string;
let stdout: string[];
let stderr: string[];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "tt-envelope-"));
  stdout = [];
  stderr = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    stdout.push(String(chunk));
    return true;
  });
  vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
    stderr.push(String(chunk));
    return true;
  });
});

afterEach(() => {
  setJsonMode(false);
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

function envelope(): {
  ok: boolean;
  version: number;
  data?: Record<string, unknown>;
  error?: { code: string; message: string };
} {
  const lines = stdout.join("").split("\n").filter((line) => line !== "");
  expect(lines).toHaveLength(1);
  return JSON.parse(lines[0]);
}

describe("validateTemplate issues", () => {
  it("rejects a non-object root as schema.type at the empty pointer", () => {
    expect(validateTemplate(null)).toEqual({
      valid: false,
      issues: [
        {
          ruleId: "schema.type",
          severity: "error",
          message: "(root) must be an object",
          path: "",
        },
      ],
    });
  });

  it("reports a missing required property as schema.required with a JSON pointer", () => {
    const result = validateTemplate({
      blocks: [{ id: "button_1", type: "button", styles: { padding: {} } }],
      settings: {
        width: 600,
        backgroundColor: "#ffffff",
        textColor: "#111111",
        fontFamily: "Arial, sans-serif",
        linkUnderline: true,
        locale: "en",
      },
    });
    expect(result.valid).toBe(false);
    expect(result).not.toHaveProperty("errors");
    const url = result.issues.find((issue) => issue.path === "/blocks/0/url");
    expect(url).toEqual({
      ruleId: "schema.required",
      severity: "error",
      message: "blocks[0] (button) must have required property 'url'",
      path: "/blocks/0/url",
      blockId: "button_1",
    });
  });

  it("takes custom-block definitions from an options object", () => {
    const content = createDefaultTemplateContent();
    expect(validateTemplate(content, { definitions: [] })).toEqual({
      valid: true,
      issues: [],
    });
  });

  it("reports an element id as schema.element-id at its JSON pointer", () => {
    const content = createDefaultTemplateContent();
    const menu = createMenuBlock({
      items: [
        {
          id: "shop",
          text: "Shop",
          url: "https://example.com",
          openInNewTab: false,
          bold: false,
          underline: false,
        },
      ],
    });
    menu.items[0].id = "v1.2";
    content.blocks = [menu];
    const result = validateTemplate(content);
    expect(result.valid).toBe(false);
    expect(result.issues).toContainEqual({
      ruleId: "schema.element-id",
      severity: "error",
      message:
        'blocks[0].items[0].id: Element id "v1.2" must not contain "." or "/".',
      path: "/blocks/0/items/0/id",
    });
  });
});

describe("--json envelope", () => {
  it("returns an invalid template as ok:false with data and no error", async () => {
    const file = join(dir, "bad.json");
    writeFileSync(file, JSON.stringify({ blocks: "nope" }));
    await runCli(["validate", file, "--cwd", dir, "--json"]);
    expect(process.exitCode).toBe(1);
    const body = envelope();
    expect(body.ok).toBe(false);
    expect(body.version).toBe(1);
    expect(body).not.toHaveProperty("error");
    expect(stderr.join("")).toBe("");
    expect(body.data).toMatchObject({ valid: false });
    const issues = body.data?.issues as {
      ruleId: string;
      path: string;
      message: string;
      severity: string;
    }[];
    expect(issues).toContainEqual({
      ruleId: "schema.type",
      severity: "error",
      message: "blocks must be an array",
      path: "/blocks",
    });
    expect(issues).toContainEqual({
      ruleId: "schema.type",
      severity: "error",
      message: "settings must be an object",
      path: "/settings",
    });
  });

  it("returns ok:true and { valid: true, issues } for a clean template", async () => {
    const file = join(dir, "ok.json");
    writeFileSync(file, JSON.stringify(createDefaultTemplateContent()));
    await runCli(["validate", file, "--cwd", dir, "--json"]);
    expect(process.exitCode).toBe(0);
    expect(envelope()).toEqual({
      ok: true,
      version: 1,
      data: {
        valid: true,
        issues: [
          {
            blockId: null,
            category: "a11y",
            message:
              "No preheader text is set, so inboxes show fragments of the first block.",
            reference:
              "https://docs.templatical.com/quality/accessibility/rule-catalog#template-level",
            ruleId: "a11y.missing-preheader",
            severity: "info",
            suggestion: "Add preheader text that previews the email.",
          },
        ],
      },
    });
  });

  it.each(["render", "schema", "import"])(
    "%s --out= exits 2 with a usage envelope",
    async (command) => {
      await runCli([command, "--out=", "--json"]);
      expect(process.exitCode).toBe(2);
      expect(stderr.join("")).toBe("");
      expect(envelope()).toEqual({
        ok: false,
        version: 1,
        error: { code: "usage", message: "--out needs a value." },
      });
    },
  );

  it("prints a usage envelope when --json is set before a flag parse error", async () => {
    await runCli(["--cwd", "--json"]);
    expect(process.exitCode).toBe(2);
    expect(stderr.join("")).toBe("");
    expect(envelope()).toEqual({
      ok: false,
      version: 1,
      error: { code: "usage", message: "--cwd needs a value." },
    });
  });

  it("prints invalid_input for a file that is not JSON, and keeps human errors on stderr", async () => {
    const file = join(dir, "broken.json");
    writeFileSync(file, "{ not json");
    await runCli(["validate", file, "--cwd", dir, "--json"]);
    expect(process.exitCode).toBe(1);
    expect(stderr.join("")).toBe("");
    const body = envelope();
    expect(body.ok).toBe(false);
    expect(body.version).toBe(1);
    expect(body).not.toHaveProperty("data");
    expect(body.error?.code).toBe("invalid_input");
    expect(body.error?.message).toBe(
      `${file} is not valid JSON: Expected property name or '}' in JSON at position 2 (line 1 column 3)`,
    );

    stdout = [];
    stderr = [];
    setJsonMode(false);
    await runCli(["validate", join(dir, "missing.json"), "--cwd", dir]);
    expect(process.exitCode).toBe(1);
    expect(stdout.join("")).toBe("");
    expect(stderr.join("")).toBe(
      `Could not read ${join(dir, "missing.json")}\n`,
    );
  });

  it("puts help on stdout only in JSON mode", async () => {
    expect(await main(["help", "--json"])).toBe(0);
    expect(stderr.join("")).toBe("");
    const body = envelope();
    expect(body.ok).toBe(true);
    expect(body.version).toBe(1);
    expect(String(body.data?.help)).toContain("templatical <command>");
  });
});

describe("import --out and report", () => {
  it("writes --out as a cwd-relative path and keeps the default under .templatical", async () => {
    const src = join(dir, "design.json");
    writeFileSync(src, JSON.stringify({ body: { rows: [] } }));
    await runCli([
      "import",
      src,
      "--cwd",
      dir,
      "--out",
      "exported/design.json",
      "--json",
    ]);
    expect(process.exitCode).toBe(0);
    const written = join(dir, "exported/design.json");
    expect(existsSync(written)).toBe(true);
    expect(existsSync(join(dir, ".templatical/exported/design.json"))).toBe(
      false,
    );
    const body = envelope();
    expect(body.ok).toBe(true);
    expect(body.data?.format).toBe("unlayer");
    expect(body.data?.file).toBe(written);
    expect(body.data?.customFonts).toEqual([]);
    const report = body.data?.report as {
      entries: unknown[];
      warnings: unknown[];
      summary: { total: number; converted: number; skipped: number };
    };
    expect(Array.isArray(report.entries)).toBe(true);
    expect(Array.isArray(report.warnings)).toBe(true);
    expect(report.summary).toEqual({
      total: report.entries.length,
      converted: report.entries.filter(
        (entry) => (entry as { status?: string }).status === "converted",
      ).length,
      approximated: report.entries.filter(
        (entry) => (entry as { status?: string }).status === "approximated",
      ).length,
      htmlFallback: report.entries.filter(
        (entry) => (entry as { status?: string }).status === "html-fallback",
      ).length,
      skipped: report.entries.filter(
        (entry) => (entry as { status?: string }).status === "skipped",
      ).length,
    });
    expect(JSON.parse(readFileSync(written, "utf8")).blocks).toEqual([]);

    stdout = [];
    await runCli(["import", src, "--cwd", dir, "--json"]);
    expect(envelope().data?.file).toBe(join(dir, ".templatical/design.json"));
    expect(existsSync(join(dir, ".templatical/design.json"))).toBe(true);
  });
});

describe("exitCodeForError envelopes", () => {
  it("maps each error class to its code, with ok false exactly when the exit is nonzero", () => {
    setJsonMode(true);
    expect(exitCodeForError(new UsageError("bad flag"))).toBe(2);
    expect(envelope()).toEqual({
      ok: false,
      version: 1,
      error: { code: "usage", message: "bad flag" },
    });

    stdout = [];
    expect(
      exitCodeForError(new MissingDependencyError("mjml", "Install mjml.")),
    ).toBe(3);
    expect(envelope()).toEqual({
      ok: false,
      version: 1,
      error: { code: "missing_dependency", message: "Install mjml." },
    });

    stdout = [];
    expect(exitCodeForError(new InputError("Could not read x"))).toBe(1);
    expect(envelope().error).toEqual({
      code: "invalid_input",
      message: "Could not read x",
    });

    stdout = [];
    expect(
      exitCodeForError(new InvalidTemplateError("Template is invalid.", ["a"])),
    ).toBe(1);
    expect(envelope().error).toEqual({
      code: "invalid_input",
      message: "Template is invalid.\n  - a",
    });

    stdout = [];
    expect(
      exitCodeForError(
        new SdkError("Not a design.", { code: "invalid_source" }),
      ),
    ).toBe(1);
    expect(envelope().error).toEqual({
      code: "invalid_input",
      message: "Not a design.",
    });

    stdout = [];
    expect(exitCodeForError(new Error("boom"))).toBe(2);
    expect(envelope().error).toEqual({
      code: "internal",
      message: "Unexpected error: boom",
    });
    expect(stderr.join("")).toBe("");
  });
});
