import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  chmodSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  existsSync,
  symlinkSync,
  writeFileSync as realWriteFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeTemplateFile } from "../src/cli/io";

const failWrite = vi.hoisted(() => ({
  current: false,
  dest: "",
  /** The mode each temp file existed with straight after its write. */
  tempModes: [] as number[],
}));

vi.mock("node:fs", async () => {
  const actual = await vi.importActual<typeof import("node:fs")>("node:fs");
  return {
    ...actual,
    writeFileSync(
      path: Parameters<typeof actual.writeFileSync>[0],
      data: Parameters<typeof actual.writeFileSync>[1],
      options?: Parameters<typeof actual.writeFileSync>[2],
    ) {
      const target = String(path);
      if (failWrite.current && target === failWrite.dest) {
        // A direct write to the destination truncates on open, then fails.
        actual.writeFileSync(path, "", options);
        const error = new Error("ENOSPC: no space left on device");
        (error as NodeJS.ErrnoException).code = "ENOSPC";
        throw error;
      }
      actual.writeFileSync(path, data, options);
      if (target.endsWith(".tmp")) {
        failWrite.tempModes.push(actual.statSync(target).mode & 0o777);
      }
      if (failWrite.current) {
        const error = new Error("ENOSPC: no space left on device");
        (error as NodeJS.ErrnoException).code = "ENOSPC";
        throw error;
      }
    },
  };
});

describe("writeTemplateFile", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "tt-io-"));
    failWrite.current = false;
    failWrite.dest = "";
    failWrite.tempModes = [];
  });

  afterEach(() => {
    failWrite.current = false;
    failWrite.dest = "";
  });

  it("writes formatted JSON and leaves no temp file beside it", () => {
    const file = join(dir, "template.json");
    expect(writeTemplateFile(file, { keep: false })).toBe(file);
    expect(readFileSync(file, "utf8")).toBe(
      `${JSON.stringify({ keep: false }, null, 2)}\n`,
    );
    expect(readdirSync(dir)).toEqual(["template.json"]);
  });

  it("leaves the original bytes in place when the write fails", () => {
    const file = join(dir, "template.json");
    const original = `${JSON.stringify({ keep: true }, null, 2)}\n`;
    writeTemplateFile(file, { keep: true });
    expect(readFileSync(file, "utf8")).toBe(original);
    failWrite.current = true;
    failWrite.dest = file;
    expect(() => writeTemplateFile(file, { keep: false })).toThrow(
      /ENOSPC: no space left on device/,
    );
    expect(readFileSync(file, "utf8")).toBe(original);
    expect(readdirSync(dir)).toEqual(["template.json"]);
  });

  it("keeps an existing file's permission bits across the replace", () => {
    const previous = process.umask(0o022);
    try {
      const file = join(dir, "template.json");
      writeTemplateFile(file, { keep: true });
      chmodSync(file, 0o600);
      writeTemplateFile(file, { keep: false });
      expect(readFileSync(file, "utf8")).toBe(
        `${JSON.stringify({ keep: false }, null, 2)}\n`,
      );
      expect(readdirSync(dir)).toEqual(["template.json"]);
      // Windows cannot express a 0600 mode. macOS and Linux can.
      if (process.platform !== "win32") {
        expect(statSync(file).mode & 0o777).toBe(0o600);
      }

      const created = join(dir, "fresh.json");
      writeTemplateFile(created, { keep: true });
      if (process.platform !== "win32") {
        expect(statSync(created).mode & 0o777).toBe(0o644);
      }
    } finally {
      process.umask(previous);
    }
  });

  it("never leaves the new contents readable before the final mode is set", () => {
    if (process.platform === "win32") return;
    const previous = process.umask(0o022);
    try {
      const file = join(dir, "template.json");
      writeTemplateFile(file, { keep: true });
      chmodSync(file, 0o600);
      writeTemplateFile(file, { keep: false });
      // A new file starts at its final default mode; a replacement starts
      // owner-only and takes the target's mode afterwards.
      expect(failWrite.tempModes).toEqual([0o644, 0o600]);
      expect(statSync(file).mode & 0o777).toBe(0o600);
    } finally {
      process.umask(previous);
    }
  });

  it("writes through a symbolic link and keeps the link", () => {
    if (process.platform === "win32") return;
    const target = join(dir, "shared.json");
    realWriteFileSync(target, "{}\n");
    const link = join(dir, "link.json");
    symlinkSync(target, link);
    expect(writeTemplateFile(link, { keep: false })).toBe(link);
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(readFileSync(target, "utf8")).toBe(
      `${JSON.stringify({ keep: false }, null, 2)}\n`,
    );
    expect(readdirSync(dir).sort()).toEqual(["link.json", "shared.json"]);
  });

  it("writes through a dangling symbolic link, creating its target", () => {
    if (process.platform === "win32") return;
    const target = join(dir, "shared.json");
    const link = join(dir, "link.json");
    symlinkSync("shared.json", link);
    expect(existsSync(target)).toBe(false);
    expect(writeTemplateFile(link, { keep: true })).toBe(link);
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(readFileSync(target, "utf8")).toBe(
      `${JSON.stringify({ keep: true }, null, 2)}\n`,
    );
  });

  it("writes a destination whose name is near the filesystem limit", () => {
    const file = join(dir, `${"a".repeat(245)}.json`);
    expect(writeTemplateFile(file, { keep: true })).toBe(file);
    expect(readFileSync(file, "utf8")).toBe(
      `${JSON.stringify({ keep: true }, null, 2)}\n`,
    );
    expect(readdirSync(dir)).toEqual([`${"a".repeat(245)}.json`]);
  });

  it("follows a chain of dangling links to the final target", () => {
    if (process.platform === "win32") return;
    const link = join(dir, "link.json");
    symlinkSync("intermediate.json", link);
    symlinkSync("shared.json", join(dir, "intermediate.json"));
    writeTemplateFile(link, { keep: true });
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(lstatSync(join(dir, "intermediate.json")).isSymbolicLink()).toBe(
      true,
    );
    expect(readFileSync(join(dir, "shared.json"), "utf8")).toBe(
      `${JSON.stringify({ keep: true }, null, 2)}\n`,
    );
  });

  it("refuses a symbolic-link cycle instead of looping", () => {
    if (process.platform === "win32") return;
    symlinkSync("b.json", join(dir, "a.json"));
    symlinkSync("a.json", join(dir, "b.json"));
    expect(() => writeTemplateFile(join(dir, "a.json"), {})).toThrow(
      /symbolic links/,
    );
  });

  it("resolves a link's relative target from its real directory", () => {
    if (process.platform === "win32") return;
    const real = join(dir, "real", "nested");
    mkdirSync(real, { recursive: true });
    symlinkSync(real, join(dir, "alias"));
    symlinkSync("../shared.json", join(real, "link.json"));
    writeTemplateFile(join(dir, "alias", "link.json"), { keep: true });
    expect(readFileSync(join(dir, "real", "shared.json"), "utf8")).toBe(
      `${JSON.stringify({ keep: true }, null, 2)}\n`,
    );
    expect(existsSync(join(dir, "shared.json"))).toBe(false);
  });
});
