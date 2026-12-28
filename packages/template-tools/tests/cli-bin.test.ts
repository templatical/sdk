import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { SdkError } from "@templatical/types";
import { exitCodeForError, isEntryPoint, main, runCli } from "../src/bin";
import {
  InvalidTemplateError,
  MissingDependencyError,
  UsageError,
} from "../src/cli/io";
import { setJsonMode } from "../src/cli/output";

let stdout: string[];
let stderr: string[];

beforeEach(() => {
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

describe("bin dispatch", () => {
  it("the `help` command exits 0 and prints usage", async () => {
    expect(await main(["help"])).toBe(0);
    expect(stdout.join("")).toBe("");
    expect(stderr.join("")).toContain("templatical <command>");
  });

  it("documents --default-locale on import and its fallback precedence", async () => {
    expect(await main(["help"])).toBe(0);
    const lines = stderr.join("").split("\n");
    expect(
      lines.find((line) => line.trimStart().startsWith("import ")),
    ).toContain("[--default-locale <tag>]");
    const option = lines.find((line) =>
      line.trimStart().startsWith("--default-locale "),
    );
    expect(option).toContain("source-declared default wins");
    expect(option).toContain('default: "en"');
  });

  it("lists each custom-block usage line exactly once", async () => {
    await main(["help"]);
    const out = stderr.join("");
    for (const line of [
      "custom-block validate <file>",
      "custom-block render <file>",
      "custom-block fetch <file>",
      "live --custom-block <file>",
    ]) {
      expect(out.split(line).length - 1, line).toBe(1);
    }
  });

  // parseArgs strips leading dashes into flags, so this never reaches a
  // case "--help" — regression coverage for that dead-code trap.
  it("--help exits 0 and prints usage", async () => {
    expect(await main(["--help"])).toBe(0);
    expect(stderr.join("")).toContain("templatical <command>");
  });

  it("-h exits 0 and prints usage", async () => {
    expect(await main(["-h"])).toBe(0);
    expect(stderr.join("")).toContain("templatical <command>");
  });

  it("a bare invocation still exits 2", async () => {
    expect(await main([])).toBe(2);
    expect(stderr.join("")).toContain("templatical <command>");
  });

  it("an unknown command exits 2", async () => {
    expect(await main(["frobnicate"])).toBe(2);
    expect(stderr.join("")).toContain('Unknown command "frobnicate"');
  });

  it("dispatches custom-block through main, which needs a subcommand", async () => {
    await expect(main(["custom-block"])).rejects.toThrow(
      'Unknown "custom-block ". Use `custom-block validate <file>`, `custom-block render <file>` or `custom-block fetch <file>`.',
    );
  });

  it("dispatches list through main", async () => {
    const dir = mkdtempSync(join(tmpdir(), "tt-bin-list-"));
    expect(await main(["list", "--cwd", dir, "--json"])).toBe(0);
    rmSync(dir, { recursive: true, force: true });
  });
});

// isEntryPoint is what decides whether main() self-invokes. It can't be
// exercised end-to-end without a real subprocess (import.meta.url is fixed
// per-process), so these cover its two testable contracts in isolation: the
// realpath resolution the fix adds, and that a bad argv[1] fails closed
// instead of throwing at module load.
describe("isEntryPoint", () => {
  const originalArgv1 = process.argv[1];
  let dir: string | undefined;

  afterEach(() => {
    process.argv[1] = originalArgv1;
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  it("returns false for an empty argv[1] without calling realpathSync", () => {
    process.argv[1] = "";
    expect(isEntryPoint()).toBe(false);
  });

  it("returns false instead of throwing when argv[1] doesn't exist on disk", () => {
    process.argv[1] = join(tmpdir(), "templatical-argv1-does-not-exist-9f2c1a");
    expect(isEntryPoint()).toBe(false);
  });

  it("resolves a symlinked argv[1] to its realpath before comparing", () => {
    // Reproduces npm's `bin` layout: a symlink whose path differs from the
    // realpath import.meta.url reports, the exact case the fix targets.
    dir = mkdtempSync(join(tmpdir(), "tt-bin-symlink-"));
    const linkPath = join(dir, "templatical");
    const realBinPath = fileURLToPath(
      new URL("../src/bin.ts", import.meta.url),
    );
    symlinkSync(realBinPath, linkPath);
    process.argv[1] = linkPath;
    expect(isEntryPoint()).toBe(true);
  });
});

describe("exitCodeForError", () => {
  it("maps an unknown locale to exit 1 with its code on stderr", () => {
    const err = new SdkError('Unknown locale "xx".', {
      code: "unknown_locale",
    });
    expect(exitCodeForError(err)).toBe(1);
    expect(stderr.join("")).toBe('unknown_locale: Unknown locale "xx".\n');
  });

  it("maps an invalid template to exit 1 and lists its errors", () => {
    const err = new InvalidTemplateError("Template is invalid.", ["a", "b"]);
    expect(exitCodeForError(err)).toBe(1);
    expect(stderr.join("")).toBe("Template is invalid.\n  - a\n  - b\n");
  });

  it("maps a missing optional dependency to exit 3", () => {
    const err = new MissingDependencyError("mjml", "Install mjml.");
    expect(exitCodeForError(err)).toBe(3);
    expect(stderr.join("")).toBe("Install mjml.\n");
  });

  it("maps misuse to exit 2", () => {
    expect(exitCodeForError(new UsageError("--cwd needs a value."))).toBe(2);
    expect(stderr.join("")).toBe("--cwd needs a value.\n");
  });

  it("maps any other error, and a non-Error, to exit 2", () => {
    expect(exitCodeForError(new Error("boom"))).toBe(2);
    expect(exitCodeForError("plain")).toBe(2);
    expect(stderr.join("")).toBe(
      "Unexpected error: boom\nUnexpected error: plain\n",
    );
  });

  it("reports another SdkError code as an unexpected error", () => {
    const err = new SdkError("Nope.", { statusCode: 409, code: "block_locked" });
    expect(exitCodeForError(err)).toBe(2);
    expect(stderr.join("")).toBe("Unexpected error: Nope.\n");
  });
});

describe("runCli", () => {
  afterEach(() => {
    process.exitCode = undefined;
  });

  it("records the command's exit code without exiting", async () => {
    await runCli(["help"]);
    expect(process.exitCode).toBe(0);
  });

  it("records the mapped exit code when the command throws", async () => {
    await expect(main(["validate"])).rejects.toThrow();
    stderr.length = 0;
    await runCli(["validate"]);
    expect(process.exitCode).toBe(2);
    expect(stderr.join("")).not.toBe("");
  });
});
