// Argv parsing for the CLI. Deliberately hand-rolled: the package has no
// runtime dependency for this, and the surface is a dozen flags.

import { UsageError } from "./io";

const LOCALIZATION_VALUE_FLAGS = new Set([
  "locale",
  "only",
  "block",
  "syntax",
  "definitions",
  "do-not-translate",
  "default-locale",
]);

/** Flags that consume the next argv entry as their value. */
const VALUE_FLAGS = new Set([
  "format",
  "out",
  "o",
  "op",
  "ops",
  "file",
  "port",
  "cwd",
  "state",
  "values",
  "custom-block",
  "host",
  ...LOCALIZATION_VALUE_FLAGS,
]);

export interface ParsedArgs {
  command?: string;
  /** Everything that is not the command and not a flag — including subcommands. */
  positional: string[];
  json: boolean;
  flags: Record<string, string | true>;
}

/**
 * An empty operand (`--flag=` or `--flag ""`) is the same mistake as a
 * missing one. Callers treat `""` as absent and apply a default, including
 * writing into whatever directory the process is in.
 */
function rejectEmptyValue(flag: string, value: string): void {
  if (value === "") {
    throw new UsageError(`${flag} needs a value.`);
  }
}

export function parseArgs(argv: string[]): ParsedArgs {
  const positional: string[] = [];
  const flags: Record<string, string | true> = {};
  let json = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("-")) {
      positional.push(arg);
      continue;
    }

    const bare = arg.replace(/^--?/, "");
    const eq = bare.indexOf("=");
    if (eq !== -1) {
      const name = bare.slice(0, eq);
      const value = bare.slice(eq + 1);
      if (VALUE_FLAGS.has(name)) {
        rejectEmptyValue(arg.slice(0, arg.indexOf("=")), value);
      }
      flags[name] = value;
      continue;
    }
    if (bare === "json") {
      json = true;
      continue;
    }
    if (VALUE_FLAGS.has(bare)) {
      const next = argv[i + 1];
      // A following option is not an operand. A value that starts with "-"
      // is written as `--flag=value`. A localization flag with no operand
      // stays present (`true`) so the command reports its own message. Any
      // other value flag with no operand is misuse: callers would treat it
      // as absent and apply the default, including editing whatever
      // directory the process is in.
      const missing = next === undefined || next.startsWith("-");
      if (missing) {
        if (LOCALIZATION_VALUE_FLAGS.has(bare)) {
          flags[bare] = true;
          continue;
        }
        throw new UsageError(`${arg} needs a value.`);
      }
      const value = argv[++i];
      rejectEmptyValue(arg, value);
      flags[bare] = value;
      continue;
    }
    flags[bare] = true;
  }

  return { command: positional.shift(), positional, json, flags };
}

/** Read a value flag as a string, or undefined when absent or valueless. */
export function flagValue(
  args: ParsedArgs,
  ...names: string[]
): string | undefined {
  for (const name of names) {
    const v = args.flags[name];
    if (typeof v === "string") return v;
  }
  return undefined;
}
