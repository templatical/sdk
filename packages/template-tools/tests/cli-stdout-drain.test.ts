import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const BIN = resolve(import.meta.dirname, "../dist/bin.js");

function runCli(
  args: string[],
  holdStdout = false,
): Promise<{
  status: number | null;
  stdout: string;
  stderr: string;
}> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [BIN, ...args], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stderr.on("data", (chunk: Buffer) => err.push(chunk));
    let reading = false;
    const takeStdout = () => {
      if (reading) return;
      reading = true;
      child.stdout.on("data", (chunk: Buffer) => out.push(chunk));
      child.stdout.resume();
    };
    // Leave the pipe unread until the child exits or this fires. process.exit()
    // drops the queued tail once the kernel buffer is full, so a fast reader
    // hides the loss. The fixed process stays alive until the pipe drains, so
    // the timer starts the read and the whole result arrives.
    let hold: ReturnType<typeof setTimeout> | undefined;
    if (holdStdout) {
      child.stdout.pause();
      hold = setTimeout(takeStdout, 3_000);
      child.on("exit", () => {
        if (hold) clearTimeout(hold);
        takeStdout();
      });
    } else {
      takeStdout();
    }
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`timed out: templatical ${args.join(" ")}`));
    }, 15_000);
    child.on("close", (status) => {
      const finish = () => {
        clearTimeout(timer);
        if (hold) clearTimeout(hold);
        resolvePromise({
          status,
          stdout: Buffer.concat(out).toString("utf8"),
          stderr: Buffer.concat(err).toString("utf8"),
        });
      };
      if (!reading || child.stdout.readableEnded) finish();
      else child.stdout.on("end", finish);
    });
  });
}

describe.skipIf(!existsSync(BIN))("stdout drain before exit", () => {
  it("delivers a render larger than the pipe buffer, including its tail", async () => {
    const dir = mkdtempSync(join(tmpdir(), "tt-drain-"));
    const marker = "DRAIN_END_MARKER";
    const body = `${"A".repeat(80_000)}${marker}`;
    const file = join(dir, "t.json");
    writeFileSync(
      file,
      JSON.stringify({
        blocks: [
          {
            id: "html_1",
            type: "html",
            content: body,
            styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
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
      }),
    );
    try {
      const result = await runCli(["render", file, "--format", "mjml"], true);
      expect(result.status).toBe(0);
      expect(result.stdout.length).toBeGreaterThan(80_000);
      expect(result.stdout).toContain(marker);
      expect(result.stdout.endsWith("</mjml>\n")).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("exits 2 and names a valueless --cwd", async () => {
    const result = await runCli(["edit", "template.json", "--cwd"]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("--cwd needs a value.");
    expect(result.stdout).toBe("");
  });

  it("exits 2 when the next token is another option", async () => {
    const format = await runCli([
      "render",
      "welcome.json",
      "--format",
      "--json",
    ]);
    expect(format.status).toBe(2);
    expect(format.stderr).toBe("");
    expect(JSON.parse(format.stdout)).toEqual({
      ok: false,
      version: 1,
      error: { code: "usage", message: "--format needs a value." },
    });

    const cwd = await runCli(["list", "--cwd", "--json"]);
    expect(cwd.status).toBe(2);
    expect(cwd.stderr).toBe("");
    expect(JSON.parse(cwd.stdout)).toEqual({
      ok: false,
      version: 1,
      error: { code: "usage", message: "--cwd needs a value." },
    });
  });
});
