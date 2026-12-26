import { flagValue, type ParsedArgs } from "../args";
import { emitError, emitResult, note } from "../output";
import { EXIT, readTemplateFile, UsageError } from "../io";
import { runQualityLint, validateTemplate } from "../../index";
import { renderToMjml } from "@templatical/renderer";
import { lintCompiledHtml } from "@templatical/quality";
import {
  CURRENT_SCHEMA_VERSION,
  migrateTemplate,
  TemplateSchemaVersionError,
  type TemplateContent,
} from "@templatical/types";
import { requireMjml } from "../mjml";
import { customBlockRenderOptions, readDefinitions } from "../definitions";

export async function runValidate(args: ParsedArgs): Promise<number> {
  const file = args.positional[0];
  if (!file) throw new UsageError("validate needs a template file.");
  const locale = flagValue(args, "locale");
  if (args.flags.locale !== undefined && !locale?.trim()) {
    throw new UsageError("--locale needs a language tag.");
  }
  const cwd = flagValue(args, "cwd") ?? process.cwd();
  const definitions = readDefinitions(args, cwd);
  const compile =
    args.flags.html === true
      ? await requireMjml(cwd, "Validating HTML size")
      : null;

  const { data, migratedFrom } = readAtCurrentVersion(
    readTemplateFile(file, cwd),
  );
  const migration = migratedFrom !== undefined ? { migratedFrom } : {};
  const structural = validateTemplate(data, { definitions });

  if (!structural.valid) {
    emitResult(
      { valid: false, issues: structural.issues, ...migration },
      () =>
        [
          `✗ Structural validation failed (${structural.issues.length}):`,
          ...structural.issues.map((e) => `  - ${e.message}`),
        ].join("\n"),
      false,
    );
    return EXIT.invalid;
  }

  // The linter assumes a structurally-valid template, so it runs only here.
  const quality = runQualityLint(data, {
    // --locale selects the template language; diagnostics keep the default
    // messageLocale unless the library caller explicitly sets it.
    contentLocale: locale,
    customBlocks: definitions,
  });
  if (quality.error !== undefined) {
    return emitError(
      "internal",
      `Quality lint could not run: ${quality.error}`,
    );
  }

  // Stored before 1.0 (or by an older SDK): advice, not a failure.
  if (migratedFrom !== undefined) {
    note(
      `${file} is stored at schemaVersion ${migratedFrom}; it was read as ${CURRENT_SCHEMA_VERSION}. Run \`templatical migrate ${file} --write\` to store it.`,
    );
  }

  const issues = [...quality.issues];
  let htmlBytes: number | undefined;
  if (compile) {
    const mjml = await renderToMjml(data as TemplateContent, {
      locale,
      ...customBlockRenderOptions(definitions),
    });
    const html = (await compile(mjml, { validationLevel: "soft" })).html;
    htmlBytes = new TextEncoder().encode(html).byteLength;
    issues.push(...lintCompiledHtml(html));
  }
  const blocking = issues.filter((i) => i.severity === "error");
  const valid = blocking.length === 0;

  emitResult(
    {
      valid,
      issues,
      ...migration,
      ...(htmlBytes !== undefined ? { htmlBytes } : {}),
    },
    () => {
      if (issues.length === 0) return "✓ Valid — no quality issues";
      const lines = issues.flatMap((i) => [
        `  - [${i.severity}] ${i.ruleId}: ${i.message}`,
        `    → ${i.suggestion}`,
      ]);
      return [
        `✓ Structurally valid · ${issues.length} quality issue(s):`,
        ...lines,
      ].join("\n");
    },
    valid,
  );

  // Exit 1 follows from error-severity issues only. Warnings and info,
  // including missing and stale translations, stay advisory.
  return blocking.length > 0 ? EXIT.invalid : EXIT.ok;
}

/**
 * Content stored at an older `schemaVersion` (missing is 0) is migrated in
 * memory before it is checked, as every SDK entry point reads it, so a field a
 * step renamed is not reported against the current schema. A newer or invalid
 * `schemaVersion`, or a value without a `blocks` array, is passed on as
 * written: structural validation reports it as an issue.
 */
function readAtCurrentVersion(raw: unknown): {
  data: unknown;
  migratedFrom?: number;
} {
  try {
    const { content, from, migrated } = migrateTemplate(raw);
    return migrated ? { data: content, migratedFrom: from } : { data: raw };
  } catch (error) {
    if (!(error instanceof TemplateSchemaVersionError)) throw error;
    return { data: raw };
  }
}
