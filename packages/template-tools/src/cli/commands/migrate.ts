import {
  CURRENT_SCHEMA_VERSION,
  migrateTemplate,
  TemplateSchemaVersionError,
} from "@templatical/types";
import type { ParsedArgs } from "../args";
import { emitResult } from "../output";
import {
  EXIT,
  InvalidTemplateError,
  readTemplateFile,
  UsageError,
  writeTemplateFile,
} from "../io";
import { flagValue } from "../args";

/**
 * `templatical migrate <file> [--write]`: bring stored template JSON to the
 * current `schemaVersion`. Prints the result, or with `--write` stores it in
 * place (only when a step ran). Exit 1 when the file is not template content
 * or a newer SDK wrote it.
 */
export function runMigrate(args: ParsedArgs): number {
  const file = args.positional[0];
  if (!file) throw new UsageError("migrate needs a template file.");
  const cwd = flagValue(args, "cwd") ?? process.cwd();
  const data = readTemplateFile(file, cwd);

  let result: ReturnType<typeof migrateTemplate>;
  try {
    result = migrateTemplate(data);
  } catch (error) {
    if (!(error instanceof TemplateSchemaVersionError)) throw error;
    throw new InvalidTemplateError(`${file}: ${error.message}`);
  }
  const { content, from, migrated } = result;
  const to = CURRENT_SCHEMA_VERSION;

  if (args.flags.write === true) {
    const path = migrated ? writeTemplateFile(file, content, cwd) : null;
    emitResult({ from, to, migrated, ...(path ? { file: path } : {}) }, () =>
      path
        ? `Migrated ${path} from schemaVersion ${from} to ${to}`
        : `${file} is already at schemaVersion ${to}; nothing written`,
    );
    return EXIT.ok;
  }

  emitResult({ from, to, migrated, content }, () =>
    JSON.stringify(content, null, 2),
  );
  return EXIT.ok;
}
