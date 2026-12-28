// Shared file IO and the error→exit-code contract.

import { randomBytes } from "node:crypto";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { TemplateSchemaVersionError } from "@templatical/types";
import { toCurrentTemplate } from "@templatical/types/internal";

export const EXIT = {
  ok: 0,
  /** Structural errors, or quality issues of severity "error". */
  invalid: 1,
  /** Bad flags or missing arguments. */
  usage: 2,
  /** An optional dependency is not installed; the message names the install. */
  missingDep: 3,
} as const;

export class UsageError extends Error {}

/** A file the command cannot read, or cannot parse as the format it was told. */
export class InputError extends Error {}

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

/**
 * Stored template JSON at the current `schemaVersion`, in memory. A file a
 * newer SDK wrote, or one with an invalid `schemaVersion`, is invalid (exit 1).
 */
export function currentTemplate(data: unknown, file: string): unknown {
  try {
    return toCurrentTemplate(data);
  } catch (error) {
    // toCurrentTemplate throws only TemplateSchemaVersionError.
    throw new InvalidTemplateError(
      `${file}: ${(error as TemplateSchemaVersionError).message}`,
    );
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
    throw new InputError(`Could not read ${file}`);
  }
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new InputError(
      `${file} is not valid JSON: ${(err as Error).message}`,
    );
  }
}

/**
 * The file a write lands in: the end of a symbolic-link chain, even when that
 * file doesn't exist yet, so every link survives; otherwise the path itself.
 * Follows at most 40 links, the same limit Linux applies (`ELOOP`).
 */
function writeTarget(path: string): string {
  let current = path;
  for (let hops = 0; hops <= 40; hops++) {
    let link: boolean;
    try {
      link = lstatSync(current).isSymbolicLink();
    } catch {
      return current;
    }
    if (!link) return current;
    // From the link's real directory: `path.resolve` collapses `..`
    // lexically, which is wrong when a parent directory is itself a link.
    current = resolve(realpathSync(dirname(current)), readlinkSync(current));
  }
  throw new UsageError(`${path} has too many levels of symbolic links.`);
}

/**
 * Write a template, creating the parent directory. Returns the path the
 * caller asked for, even when a symbolic link was written through.
 */
export function writeTemplateFile(
  file: string,
  content: unknown,
  cwd = process.cwd(),
): string {
  const requested = resolveFrom(file, cwd);
  // A symbolic link is written through to its target, so the link survives
  // and every other path to the shared template sees the change.
  const path = writeTarget(requested);
  const directory = dirname(path);
  mkdirSync(directory, { recursive: true });
  const body = `${JSON.stringify(content, null, 2)}\n`;
  // Beside the target, so the replace stays on one filesystem. The original
  // is untouched until this write has returned and the rename has replaced it.
  // A short fixed-length name: the destination's own name can already be
  // close to the filesystem's 255-byte limit.
  const tmp = join(directory, `.tt-${randomBytes(8).toString("hex")}.tmp`);
  try {
    // Replacing a file: create the temp file owner-only and exclusively, so
    // no other user can read the new contents before it takes the target's
    // mode. A new file is created at the default mode it keeps anyway.
    const existing = existsSync(path) ? statSync(path).mode & 0o7777 : null;
    writeFileSync(tmp, body, {
      encoding: "utf8",
      mode: existing === null ? 0o666 : 0o600,
      flag: "wx",
    });
    if (existing !== null) chmodSync(tmp, existing);
    renameSync(tmp, path);
  } catch (error) {
    rmSync(tmp, { force: true });
    throw error;
  }
  return requested;
}
