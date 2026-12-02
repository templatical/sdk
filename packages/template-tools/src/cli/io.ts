// Shared file IO and the error→exit-code contract.

import { randomBytes } from "node:crypto";
import {
  chmodSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";

export const EXIT = {
  ok: 0,
  /** Structural errors, or quality issues of severity "error". */
  invalid: 1,
  /** Bad flags, missing arguments, unreadable input. */
  usage: 2,
  /** An optional dependency is not installed; the message names the install. */
  missingDep: 3,
} as const;

export class UsageError extends Error {}

export class InvalidTemplateError extends Error {
  constructor(
    message: string,
    readonly errors: string[] = [],
  ) {
    super(message);
  }
}

export class MissingDependencyError extends Error {
  constructor(
    readonly pkg: string,
    message: string,
  ) {
    super(message);
  }
}

export function resolveFrom(file: string, cwd = process.cwd()): string {
  return isAbsolute(file) ? file : resolve(cwd, file);
}

export function readTemplateFile(file: string, cwd = process.cwd()): unknown {
  const path = resolveFrom(file, cwd);
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch {
    throw new UsageError(`Could not read ${file}`);
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new UsageError(
      `${file} is not valid JSON: ${(err as Error).message}`,
    );
  }
}

/** Write a template, creating the parent directory. Returns the path written. */
export function writeTemplateFile(
  file: string,
  content: unknown,
  cwd = process.cwd(),
): string {
  const path = resolveFrom(file, cwd);
  const directory = dirname(path);
  mkdirSync(directory, { recursive: true });
  const body = `${JSON.stringify(content, null, 2)}\n`;
  // Beside the target, so the replace stays on one filesystem. The original
  // is untouched until this write has returned and the rename has replaced it.
  const tmp = join(
    directory,
    `.${basename(path)}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`,
  );
  try {
    writeFileSync(tmp, body, "utf8");
    // The temp file is created under the process umask. Copy the target's
    // permission bits onto it before the rename, which keeps that mode.
    let mode: number | undefined;
    try {
      mode = statSync(path).mode & 0o7777;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    if (mode !== undefined) chmodSync(tmp, mode);
    renameSync(tmp, path);
  } catch (error) {
    rmSync(tmp, { force: true });
    throw error;
  }
  return path;
}
