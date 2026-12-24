import { flagValue, type ParsedArgs } from "../args";
import { emitError, emitResult, note } from "../output";
import { EXIT, readTemplateFile, UsageError } from "../io";
import { runQualityLint, validateTemplate } from "../../index";
import { renderToMjml } from "@templatical/renderer";
import { lintCompiledHtml } from "@templatical/quality";
import {
  CURRENT_SCHEMA_VERSION,
  type TemplateContent,
} from "@templatical/types";
import { readSchemaVersion } from "@templatical/types/internal";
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

  const data = readTemplateFile(file, cwd);
  const structural = validateTemplate(data, { definitions });

  if (!structural.valid) {
    emitResult(
      { valid: false, issues: structural.issues },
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

  // Stored before 1.0 (or by an older SDK): read in memory at the current
  // version, which every SDK entry point does too. Advice, not a failure.
  const storedVersion = readSchemaVersion(
    (data as { schemaVersion?: unknown }).schemaVersion,
  );
  if (storedVersion < CURRENT_SCHEMA_VERSION) {
    note(
      `${file} is stored at schemaVersion ${storedVersion}; it was read as ${CURRENT_SCHEMA_VERSION}. Run \`templatical migrate ${file} --write\` to store it.`,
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
      ...(storedVersion < CURRENT_SCHEMA_VERSION
        ? { migratedFrom: storedVersion }
        : {}),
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
