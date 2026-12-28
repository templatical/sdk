// The ONLY module in this package that writes to stdout.
//
// `--json` promises callers exactly one parseable document on stdout, and a
// future stdio-based caller — an MCP server reserving stdout for JSON-RPC —
// would need that to hold just as strictly. Either way a second writer
// breaks the contract. tests/cli-output-discipline.test.ts asserts no other
// source file touches stdout.

let jsonMode = false;

export function setJsonMode(on: boolean): void {
  jsonMode = on;
}

export function isJsonMode(): boolean {
  return jsonMode;
}

/** Why a `--json` command produced no result. `ok` is false for every code. */
export type CliErrorCode =
  "usage" | "missing_dependency" | "invalid_input" | "internal";

const EXIT_FOR_CODE: Record<CliErrorCode, number> = {
  usage: 2,
  missing_dependency: 3,
  invalid_input: 1,
  internal: 2,
};

/**
 * Emit a command's result. Under `--json` the payload is one envelope line;
 * `ok` is true exactly when the process will exit 0. Otherwise `human()` is
 * the readable form — as a thunk, so building it costs nothing in JSON mode,
 * and `undefined` writes nothing (a command that only wrote a file).
 */
export function emitResult(
  data: unknown,
  human: () => string | undefined,
  ok = true,
): void {
  if (jsonMode) {
    process.stdout.write(`${JSON.stringify({ ok, version: 1, data })}\n`);
    return;
  }
  const text = human();
  if (text !== undefined) process.stdout.write(`${text}\n`);
}

/**
 * Emit a failure that produced no result. JSON mode writes one envelope on
 * stdout and nothing on stderr; human mode writes the message on stderr.
 * Returns the exit code for `code`.
 */
export function emitError(code: CliErrorCode, message: string): number {
  if (jsonMode) {
    process.stdout.write(
      `${JSON.stringify({ ok: false, version: 1, error: { code, message } })}\n`,
    );
  } else {
    note(message);
  }
  return EXIT_FOR_CODE[code];
}

/** Diagnostics and progress. Always stderr, in both modes. */
export function note(message: string): void {
  process.stderr.write(`${message}\n`);
}
