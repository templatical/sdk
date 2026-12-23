import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { parseArgs } from "../src/cli/args";
import { setJsonMode } from "../src/cli/output";
import { runValidate } from "../src/cli/commands/validate";

let dir: string;
let stdout: string[];

function fixture(name: string, content: unknown): string {
  const p = join(dir, name);
  writeFileSync(p, JSON.stringify(content), "utf8");
  return p;
}

const VALID = {
  blocks: [
    {
      id: "title_1",
      type: "title",
      content: "Hello",
      level: 1,
      textAlign: "left",
      styles: { padding: { top: 24, right: 24, bottom: 8, left: 24 } },
    },
  ],
  settings: {
    width: 600,
    backgroundColor: "#ffffff",
    textColor: "#111111",
    fontFamily: "Arial, sans-serif",
    linkUnderline: true,
    locale: "en",
  },
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "tt-validate-"));
  stdout = [];
  vi.spyOn(process.stdout, "write").mockImplementation((c) => {
    stdout.push(String(c));
    return true;
  });
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});

afterEach(() => {
  setJsonMode(false);
  vi.restoreAllMocks();
});

describe("validate command", () => {
  it("exits 0 on a structurally valid template", async () => {
    const f = fixture("ok.json", VALID);
    expect(await runValidate(parseArgs(["validate", f]))).toBe(0);
  });

  it("exits 1 and names the block path on a structural error", async () => {
    const f = fixture("bad.json", {
      ...VALID,
      blocks: [{ id: "button_1", type: "button", styles: { padding: {} } }],
    });
    setJsonMode(true);
    expect(await runValidate(parseArgs(["validate", f, "--json"]))).toBe(1);
    const out = JSON.parse(stdout.join("")).data;
    expect(out.valid).toBe(false);
    expect(out.issues.map((issue: { message: string }) => issue.message).join(" ")).toContain(
      "blocks[0] (button)",
    );
  });

  it("emits only parseable JSON on stdout under --json", async () => {
    const f = fixture("ok.json", VALID);
    setJsonMode(true);
    await runValidate(parseArgs(["validate", f, "--json"]));
    const out = JSON.parse(stdout.join("")).data;
    expect(out).toMatchObject({ valid: true });
    expect(Array.isArray(out.issues)).toBe(true);
  });

  it("exits 2 with no file argument", async () => {
    await expect(runValidate(parseArgs(["validate"]))).rejects.toThrow(/needs a template file/i);
  });

  it("exits 2 on unparseable JSON", async () => {
    const p = join(dir, "broken.json");
    writeFileSync(p, "{ not json", "utf8");
    await expect(runValidate(parseArgs(["validate", p]))).rejects.toThrow(/not valid JSON/);
  });

  it("reports lint warnings but still exits 0", async () => {
    // A button with vague text is a warning-level accessibility issue, not a
    // structural one — advisory, so the command must not fail on it.
    const f = fixture("warn.json", {
      ...VALID,
      blocks: [
        {
          id: "button_1",
          type: "button",
          text: "Click here",
          url: "https://example.com",
          backgroundColor: "#1d4ed8",
          textColor: "#ffffff",
          borderRadius: 6,
          fontSize: 16,
          buttonPadding: { top: 14, right: 28, bottom: 14, left: 28 },
          align: "center",
          styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
        },
      ],
    });
    setJsonMode(true);
    expect(await runValidate(parseArgs(["validate", f, "--json"]))).toBe(0);
    const out = JSON.parse(stdout.join("")).data;
    expect(out.valid).toBe(true);
    // Not just "some issue exists": a11y.missing-preheader (severity "info")
    // fires on every minimal template regardless of the button under test, so
    // asserting length alone would pass even if the vague-label rule never ran.
    expect(out.issues).toContainEqual(
      expect.objectContaining({
        ruleId: "a11y.button-vague-label",
        severity: "warning",
      }),
    );
  });

  it("keeps the built CLI at exit 0 for a deliverability warning", () => {
    const f = fixture("shortener.json", {
      ...VALID,
      blocks: [{
        id: "button_1", type: "button", text: "Open the report",
        url: "https://bit.ly/x", backgroundColor: "#1d4ed8",
        textColor: "#ffffff", borderRadius: 6, fontSize: 16,
        buttonPadding: { top: 14, right: 28, bottom: 14, left: 28 },
        align: "center", styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
      }],
    });
    const result = spawnSync(process.execPath, [resolve(import.meta.dirname, "../dist/bin.js"), "validate", f, "--json"], { encoding: "utf8" });
    expect(result.status).toBe(0);
    const out = JSON.parse(result.stdout).data;
    expect(out.valid).toBe(true);
    expect(out.issues).toContainEqual(expect.objectContaining({
      ruleId: "deliverability.url-shortener", severity: "warning",
    }));
  });
});
