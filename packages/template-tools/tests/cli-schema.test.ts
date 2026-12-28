import { afterEach, describe, expect, it, vi } from "vitest";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "../src/cli/args";
import { setJsonMode } from "../src/cli/output";
import { runSchema } from "../src/cli/commands/schema";
import { schema } from "../src/index";

describe("schema command", () => {
  afterEach(() => {
    setJsonMode(false);
    vi.restoreAllMocks();
  });

  it("prints the schema and exits 0", () => {
    const writes: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((c) => {
      writes.push(String(c));
      return true;
    });
    expect(runSchema(parseArgs(["schema"]))).toBe(0);
    const emitted = JSON.parse(writes.join(""));
    // Concrete, and proves it is the *right* document rather than merely JSON:
    // the $id is the generator's fixed schemaId, and TemplateSettings is a
    // definition the block model cannot lose.
    expect(emitted.$id).toBe("https://templatical.com/schema/template-content.json");
    expect(emitted.definitions.TemplateSettings.type).toBe("object");
  });

  it("writes to --out and reports the path on stderr, keeping stdout clean", () => {
    const dir = mkdtempSync(join(tmpdir(), "tt-schema-"));
    const out = join(dir, "schema.json");
    const stdout: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((c) => {
      stdout.push(String(c));
      return true;
    });
    vi.spyOn(process.stderr, "write").mockImplementation(() => true);

    expect(runSchema(parseArgs(["schema", "--out", out]))).toBe(0);
    expect(stdout.join("")).toBe("");
    expect(JSON.parse(readFileSync(out, "utf8"))).toEqual(schema);
  });

  it("creates the parent directory for --out when it does not exist yet", () => {
    const dir = mkdtempSync(join(tmpdir(), "tt-schema-"));
    const out = join(dir, "nested", "sub", "schema.json");
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    vi.spyOn(process.stderr, "write").mockImplementation(() => true);

    expect(runSchema(parseArgs(["schema", "--out", out]))).toBe(0);
    expect(JSON.parse(readFileSync(out, "utf8"))).toEqual(schema);
  });

  it("resolves a relative --out against --cwd, not the process directory", () => {
    const processDir = mkdtempSync(join(tmpdir(), "tt-schema-proc-"));
    const cwd = mkdtempSync(join(tmpdir(), "tt-schema-cwd-"));
    vi.spyOn(process, "cwd").mockReturnValue(processDir);
    const stdout: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
      stdout.push(String(chunk));
      return true;
    });
    vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    setJsonMode(true);

    try {
      expect(
        runSchema(
          parseArgs([
            "schema",
            "--cwd",
            cwd,
            "--out",
            "schema-out.json",
            "--json",
          ]),
        ),
      ).toBe(0);
      const written = join(cwd, "schema-out.json");
      expect(existsSync(written)).toBe(true);
      expect(existsSync(join(processDir, "schema-out.json"))).toBe(false);
      expect(JSON.parse(readFileSync(written, "utf8"))).toEqual(schema);
      expect(JSON.parse(stdout.join(""))).toEqual({
        ok: true,
        version: 1,
        data: { file: written },
      });
    } finally {
      rmSync(processDir, { recursive: true, force: true });
      rmSync(cwd, { recursive: true, force: true });
    }
  });
});
