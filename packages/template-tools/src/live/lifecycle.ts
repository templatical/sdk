// The live server's process lifecycle: the pidfile, the identity check and
// opening the browser. Only this package's `live` CLI command uses them, so
// they stay off the public `./live` entry.

import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { CUSTOM_BLOCK_LIQUID_RENDER_LIMIT } from "@templatical/types";
import type { LiveMode } from "./index";

export const WORKING_DIR = ".templatical";
export const PID_FILE = join(WORKING_DIR, "live-server.pid");

/** Order-insensitive structural equality for parsed-JSON template content. */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a !== "object" || typeof b !== "object") return false;
  const aArr = Array.isArray(a);
  if (aArr !== Array.isArray(b)) return false;
  if (aArr) {
    const aList = a as unknown[];
    const bList = b as unknown[];
    if (aList.length !== bList.length) return false;
    for (let i = 0; i < aList.length; i++) {
      if (!deepEqual(aList[i], bList[i])) return false;
    }
    return true;
  }
  const aObj = a as Record<string, unknown>;
  const bObj = b as Record<string, unknown>;
  const ak = Object.keys(aObj);
  const bk = Object.keys(bObj);
  if (ak.length !== bk.length) return false;
  for (const k of ak) {
    if (!Object.prototype.hasOwnProperty.call(bObj, k)) return false;
    if (!deepEqual(aObj[k], bObj[k])) return false;
  }
  return true;
}

/**
 * Open a URL in the user's default browser — best-effort and cross-platform.
 * A silent no-op where there's no browser (headless / CI / sandbox); callers
 * always surface the URL too, so nothing is lost when this does nothing.
 */
export function openBrowser(url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return;
  const [cmd, cmdArgs]: [string, string[]] =
    process.platform === "darwin"
      ? ["open", [parsed.href]]
      : process.platform === "win32"
        ? ["rundll32.exe", ["url.dll,FileProtocolHandler", parsed.href]]
        : ["xdg-open", [parsed.href]];
  try {
    const child = spawn(cmd, cmdArgs, { stdio: "ignore", detached: true });
    child.on("error", () => {}); // no browser available — ignore
    child.unref();
  } catch {
    /* ignore — the URL is surfaced by the caller regardless */
  }
}

export interface PidfileInfo {
  pid: number;
  port: number;
  /** Absent in a pidfile from a template-only bridge; read as "template". */
  mode?: LiveMode;
  /** The absolute path the server is serving. */
  path?: string;
  /** Custom-block mode: the absolute --host template, when one was given. */
  host?: string;
  /** Custom-block mode with --fetch: the --values the recipe runs with. */
  fetch?: Record<string, unknown>;
}

export function pidfilePath(cwd: string): string {
  return resolve(cwd, PID_FILE);
}

export function readPidfile(cwd: string): PidfileInfo | null {
  const p = pidfilePath(cwd);
  if (!existsSync(p)) return null;
  try {
    const info: unknown = JSON.parse(readFileSync(p, "utf8"));
    if (info === null || typeof info !== "object" || Array.isArray(info))
      return null;
    const value = info as Record<string, unknown>;
    if (
      !Number.isSafeInteger(value.pid) ||
      (value.pid as number) <= 0 ||
      !Number.isInteger(value.port) ||
      (value.port as number) < 1 ||
      (value.port as number) > 65535 ||
      (value.mode !== undefined &&
        value.mode !== "template" &&
        value.mode !== "custom-block") ||
      (value.path !== undefined && typeof value.path !== "string") ||
      (value.host !== undefined && typeof value.host !== "string") ||
      (value.fetch !== undefined &&
        (value.fetch === null ||
          typeof value.fetch !== "object" ||
          Array.isArray(value.fetch)))
    )
      return null;
    return value as unknown as PidfileInfo;
  } catch {
    return null;
  }
}

/**
 * How long `/identity` may take: longer than a custom-block Liquid render may
 * run, since a render in progress can delay the bridge's answer.
 */
export const IDENTITY_TIMEOUT_MS = CUSTOM_BLOCK_LIQUID_RENDER_LIMIT + 1000;

/**
 * `verified`: this workspace's live server answered with the pidfile's pid.
 * `mismatch`: something answered, but not as that server.
 * `no-answer`: nothing answered within IDENTITY_TIMEOUT_MS. A Liquid render's
 * limit is checked between template steps, so a busy bridge can land here and
 * a later try can succeed.
 */
export type LiveServerCheck = "verified" | "mismatch" | "no-answer";

export async function verifyLiveServer(
  cwd: string,
  info: PidfileInfo,
): Promise<LiveServerCheck> {
  let response: Response;
  try {
    // The bridge listens on 127.0.0.1 only; `localhost` can resolve to ::1 first.
    response = await fetch(`http://127.0.0.1:${info.port}/identity`, {
      signal: AbortSignal.timeout(IDENTITY_TIMEOUT_MS),
    });
  } catch {
    return "no-answer";
  }
  if (!response.ok) return "mismatch";
  try {
    const identity = (await response.json()) as {
      cwd?: unknown;
      pid?: unknown;
    };
    return identity.cwd === resolve(cwd) && identity.pid === info.pid
      ? "verified"
      : "mismatch";
  } catch (error) {
    // The timeout also covers reading the body; running out there is no answer.
    return error instanceof Error && error.name === "TimeoutError"
      ? "no-answer"
      : "mismatch";
  }
}

export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
