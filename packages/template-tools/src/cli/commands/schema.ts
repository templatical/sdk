import { flagValue, type ParsedArgs } from "../args";
import { emitResult, note } from "../output";
import { EXIT, writeTemplateFile } from "../io";
import { schema } from "../../index";

export function runSchema(args: ParsedArgs): number {
  const out = flagValue(args, "out", "o");
  if (out) {
    // writeTemplateFile JSON-stringifies with the same shape this command
    // wrote by hand, and creates the parent directory as a side effect.
    // A relative --out is resolved against --cwd, as every other command does.
    const path = writeTemplateFile(
      out,
      schema,
      flagValue(args, "cwd") ?? process.cwd(),
    );
    // Human stdout stays empty: the caller asked for a file. `--json` still
    // prints one envelope whose `data.file` is that path.
    note(`Wrote ${path}`);
    emitResult({ file: path }, () => undefined);
    return EXIT.ok;
  }
  emitResult(schema, () => JSON.stringify(schema, null, 2));
  return EXIT.ok;
}
