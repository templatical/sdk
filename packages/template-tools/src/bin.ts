#!/usr/bin/env node
// The CLI entry point.
//
// Every command is a thin shell over this package's library functions; the
// dispatch below owns argument handling, the error→exit-code mapping, and
// nothing else. Human-facing output goes through cli/output.ts.

import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { SdkError } from "@templatical/types";
import { parseArgs } from "./cli/args";
import { emitError, emitResult, note, setJsonMode } from "./cli/output";
import {
  EXIT,
  InputError,
  InvalidTemplateError,
  MissingDependencyError,
  UsageError,
} from "./cli/io";
import { runSchema } from "./cli/commands/schema";
import { runValidate } from "./cli/commands/validate";
import { runRender } from "./cli/commands/render";
import { runEdit } from "./cli/commands/edit";
import { runImport } from "./cli/commands/import";
import { runCustomBlock } from "./cli/commands/custom-block";
import { runList, runLive } from "./cli/commands/live";
import { runStrings } from "./cli/commands/strings";
import { runMigrate } from "./cli/commands/migrate";

const USAGE = `templatical <command> [options]

  validate <file> [--locale <tag>] [--html]  structural + quality lint; --html checks compiled size
  schema   [--out <file>]               print the block JSON Schema
  render   <file> [--locale <tag>] [--format mjml|html] [-o <file>]  render to MJML or HTML
  edit     <file> --op '<json>' | --ops <file>  apply operations, write the result
  migrate  <file> [--write]             bring a template to the current schemaVersion; --write stores it
  import   <file> [--format <fmt>] [--default-locale <tag>] | --list-formats  convert a design to Templatical JSON
  strings export <file> --locale <tag>  export missing and stale strings
  strings import <file> <strings.json>  apply accepted strings; exit 1 on rejections
  live     [--file <f>] [--port <n>] [--cwd <d>] [--no-open]
  live reload | live stop
  custom-block validate <file>          check a custom block definition
  custom-block render <file> [--state <s>] [--format mjml|html] [-o <file>]
  custom-block fetch <file> [--values '<json>']  run its dataSourcePreview once
  live --custom-block <file> [--host <template>] [--fetch [--values '<json>']]
                                                 preview a custom block
  list                                           working files in .templatical/

Options:
  --json                                machine-readable output on stdout
  --locale <tag>                        template language for validate/render; required target for strings export
                                        validate exits 1 on error-severity issues; missing/stale values warn
  --default-locale <tag>                 import fallback language; source-declared default wins (default: "en")
  --definitions <file>                   JSON array of custom block definitions for validate/render/edit/strings
  --do-not-translate <file>              JSON array of protected terms for strings
  --only gaps|all                       strings export selection (default: gaps)
  --block <id>                          strings export block filter
  --syntax <preset>                     strings merge tags: liquid (default), handlebars, mailchimp, ampscript
  --out <file>                          a path, relative to --cwd or absolute. strings export (default: stdout); import (default: .templatical/<basename>.json)
`;

function showHelp(): number {
  // The readable form lives in the thunk. JSON mode never calls it, so help
  // cannot also land on stderr.
  emitResult({ help: USAGE }, () => {
    note(USAGE);
    return undefined;
  });
  return EXIT.ok;
}

export async function main(argv: string[]): Promise<number> {
  // `--json` is a presence flag. Set it before parseArgs so a missing flag
  // value still prints the envelope.
  setJsonMode(argv.includes("--json"));
  const args = parseArgs(argv);
  setJsonMode(args.json);

  switch (args.command) {
    case "validate":
      return runValidate(args);
    case "schema":
      return runSchema(args);
    case "render":
      return await runRender(args);
    case "edit":
      return runEdit(args);
    case "migrate":
      return runMigrate(args);
    case "import":
      return await runImport(args);
    case "strings":
      return runStrings(args);
    case "live":
      return await runLive(args);
    case "list":
      return runList(args);
    case "custom-block":
      return await runCustomBlock(args);
    case "help":
      return showHelp();
    case undefined:
      // parseArgs strips leading dashes into flags, so `--help`/`-h` never
      // reach args.command — they land here, not on a (dead) case "--help".
      // Asking for help is not a usage error; a bare invocation still is.
      if (args.flags.help === true || args.flags.h === true) return showHelp();
      return emitError("usage", USAGE);
    default:
      return emitError(
        "usage",
        `Unknown command "${args.command}".\n\n${USAGE}`,
      );
  }
}

// Only self-invoke when run as the CLI entry point, not when imported — this
// package's own tests import `main` directly to exercise the dispatch above
// without spawning a subprocess.
//
// import.meta.url is always a realpath, but process.argv[1] is not: npm's
// `bin` field links a real symlink into the consumer's node_modules/.bin
// (e.g. node_modules/.bin/templatical -> ../@templatical/template-tools/dist/bin.js),
// and Node leaves argv[1] as that symlink path instead of resolving it.
// Comparing them directly is false for every consumer who runs the published
// binary, so main() would silently never run. realpathSync(argv[1]) resolves
// the symlink so both sides name the same file.
export function isEntryPoint(): boolean {
  const argv1 = process.argv[1];
  if (!argv1) return false;
  try {
    return pathToFileURL(realpathSync(argv1)).href === import.meta.url;
  } catch {
    // realpathSync throws (e.g. ENOENT) if argv[1] doesn't exist or can't be
    // read. This guard runs at module load, so failing open into a crash
    // would be worse than just not self-invoking.
    return false;
  }
}

/** Reports an error from `main` and returns its exit code. */
export function exitCodeForError(err: unknown): number {
  if (err instanceof SdkError && err.code === "unknown_locale") {
    return emitError("invalid_input", `${err.code}: ${err.message}`);
  }
  if (err instanceof SdkError && err.code === "invalid_source") {
    return emitError("invalid_input", err.message);
  }
  if (err instanceof InputError) return emitError("invalid_input", err.message);
  if (err instanceof InvalidTemplateError) {
    return emitError(
      "invalid_input",
      [err.message, ...err.errors.map((e) => `  - ${e}`)].join("\n"),
    );
  }
  if (err instanceof MissingDependencyError) {
    return emitError("missing_dependency", err.message);
  }
  if (err instanceof UsageError) return emitError("usage", err.message);
  return emitError(
    "internal",
    `Unexpected error: ${(err as Error)?.message ?? String(err)}`,
  );
}

/**
 * Runs the CLI and records its exit code. Never `process.exit`: a pipe write
 * that does not fit in the kernel buffer stays queued in this process, and
 * exiting drops it, so a large result arrives short. With nothing else
 * scheduled, the process ends with this code. The live command's promise
 * stays pending while its server is up.
 */
export async function runCli(argv: string[]): Promise<void> {
  try {
    process.exitCode = await main(argv);
  } catch (err) {
    process.exitCode = exitCodeForError(err);
  }
}

if (isEntryPoint()) void runCli(process.argv.slice(2));
