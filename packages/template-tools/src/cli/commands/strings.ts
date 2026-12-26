import {
  applyLocaleStrings,
  CURRENT_SCHEMA_VERSION,
  applyOperations,
  defaultLocaleOf,
  isLocaleTag,
  localeCoverage,
  localeStrings,
  readPath,
  resolveLocale,
  SYNTAX_PRESETS,
  SETTINGS_TRANSLATABLE_FIELDS,
  sourceHash,
  translatableFields,
  unmaskTags,
  type Block,
  type LocaleString,
  type Operation,
  type SyntaxPresetName,
  type TemplateContent,
} from "@templatical/types";
import { resolveSyntax } from "@templatical/types/internal";
import { validateTemplate } from "../../validate";
import { readAtCurrentVersion } from "../../current-version";
import { flagValue, type ParsedArgs } from "../args";
import { readDefinitions, readDoNotTranslate } from "../definitions";
import {
  hasMarkupLikeLessThan,
  isSafeTranslationHtml,
  isSafeTranslationText,
} from "../html-safety";
import {
  currentTemplate,
  EXIT,
  InputError,
  InvalidTemplateError,
  readTemplateFile,
  UsageError,
  writeTemplateFile,
} from "../io";
import { emitResult, note } from "../output";

/** A strings file entry; `previous` is never read on import. */
type StringsFileEntry = LocaleString & {
  /** A stale entry's stored translation, masked; `text` is left absent. */
  previous?: string;
};

interface StringsFile {
  templatical: "strings/1";
  sourceLocale: string;
  targetLocale: string;
  strings: StringsFileEntry[];
}

function readStringsFile(file: string, cwd: string): StringsFile {
  const data = readTemplateFile(file, cwd);
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === "object" && !Array.isArray(value);
  if (
    !isRecord(data) ||
    data.templatical !== "strings/1" ||
    !isLocaleTag(data.sourceLocale) ||
    !isLocaleTag(data.targetLocale) ||
    !Array.isArray(data.strings) ||
    data.strings.some(
      (entry: unknown) =>
        !isRecord(entry) ||
        typeof entry.id !== "string" ||
        (entry.format !== "html" && entry.format !== "text") ||
        typeof entry.source !== "string" ||
        typeof entry.sourceHash !== "string" ||
        (entry.text !== undefined && typeof entry.text !== "string"),
    )
  ) {
    throw new InputError(
      `${file} must be a strings/1 file with sourceLocale, targetLocale and LocaleString entries.`,
    );
  }
  return data as unknown as StringsFile;
}

const LESS_THAN_HINT =
  'A "<" directly before a letter reads as markup. Write "a < b" with a space.';

/** Refuse the default language: strings work on a language version. */
function assertLanguageVersion(
  template: TemplateContent,
  locale: string,
  file: string,
): void {
  if (locale === defaultLocaleOf(template))
    throw new InvalidTemplateError(
      `"${locale}" is the default language of ${file}, not a language version. Use a language from settings.locales.`,
    );
}

function valueFlag(args: ParsedArgs, name: string): string | undefined {
  const value = flagValue(args, name);
  if (
    args.flags[name] !== undefined &&
    (!value?.trim() || value.startsWith("-"))
  ) {
    throw new UsageError(`--${name} needs a value.`);
  }
  return value;
}

export function runStrings(args: ParsedArgs): number {
  const [command, file, stringsFile] = args.positional;
  if (command !== "export" && command !== "import") {
    throw new UsageError("strings needs export or import.");
  }
  if (!file || (command === "import" && !stringsFile)) {
    throw new UsageError(
      `strings ${command} needs ${command === "import" ? "a template file and a strings file" : "a template file"}.`,
    );
  }
  const cwd = flagValue(args, "cwd") ?? process.cwd();
  const definitions = readDefinitions(args, cwd);
  const doNotTranslate = readDoNotTranslate(args, cwd);
  const preset = valueFlag(args, "syntax");
  // Take the name from the preset list itself, so only a built-in preset's
  // patterns ever reach the masking regexes.
  const presetName = (Object.keys(SYNTAX_PRESETS) as SyntaxPresetName[]).find(
    (name) => name === preset,
  );
  if (preset !== undefined && presetName === undefined) {
    throw new UsageError(
      `Unknown --syntax "${preset}". Use ${Object.keys(SYNTAX_PRESETS).join(", ")}.`,
    );
  }
  const syntax = resolveSyntax(presetName);
  const out = valueFlag(args, "out") ?? valueFlag(args, "o");
  const { data: content, migratedFrom } = readAtCurrentVersion(
    readTemplateFile(file, cwd),
  );
  const assertValid = (data: unknown) => {
    const result = validateTemplate(data, { definitions });
    if (!result.valid)
      throw new InvalidTemplateError(
        `${file} is not structurally valid.`,
        result.issues.map((item) => item.message),
      );
  };
  assertValid(content);
  const template = currentTemplate(content, file) as TemplateContent;

  if (command === "export") {
    const locale = valueFlag(args, "locale");
    if (!locale) throw new UsageError("strings export needs --locale <tag>.");
    const only = valueFlag(args, "only") ?? "gaps";
    if (only !== "gaps" && only !== "all")
      throw new UsageError("--only must be gaps or all.");
    const blockId = valueFlag(args, "block");
    // Unlike coverage, projection refuses an unknown language.
    resolveLocale(template, locale);
    assertLanguageVersion(template, locale, file);
    const stale = new Set(localeCoverage(template, locale, definitions).stale);
    // A stale entry's old text goes aside, so importing the file unchanged
    // can't stamp it with the current hash.
    const strings = localeStrings(template, locale, {
      definitions,
      doNotTranslate,
      syntax,
      only,
      blockId,
    }).strings.map(({ text, ...entry }): StringsFileEntry => {
      if (text === undefined) return entry;
      return stale.has(entry.id)
        ? { ...entry, previous: text }
        : { ...entry, text };
    });
    const data: StringsFile = {
      templatical: "strings/1",
      sourceLocale: defaultLocaleOf(template),
      targetLocale: locale,
      strings,
    };
    if (out) {
      const path = writeTemplateFile(out, data, cwd);
      note(`Wrote ${path}`);
      emitResult(
        {
          file: path,
          sourceLocale: data.sourceLocale,
          targetLocale: locale,
          count: strings.length,
        },
        () => `Exported ${strings.length} strings to ${path}`,
      );
    } else {
      emitResult(data, () => JSON.stringify(data, null, 2));
    }
    return EXIT.ok;
  }

  const data = readStringsFile(stringsFile!, cwd);
  if (data.sourceLocale !== defaultLocaleOf(template))
    throw new UsageError(
      `${stringsFile} was exported from "${data.sourceLocale}", but the default language of ${file} is "${defaultLocaleOf(template)}". Export the strings again.`,
    );
  resolveLocale(template, data.targetLocale);
  assertLanguageVersion(template, data.targetLocale, file);
  const options = { definitions, doNotTranslate, syntax };
  // Import re-masks defaults even when a stored translation has broken tags.
  const defaults = structuredClone(template);
  const hashes = new Map<string, string>();
  const captureDefaults = (
    target: Block | TemplateContent["settings"],
    prefix: string,
    paths: readonly string[],
  ) => {
    const layer = target.l10n?.[data.targetLocale];
    if (layer) delete layer.text;
    for (const path of paths) {
      const value = readPath(target, path);
      if (typeof value === "string")
        hashes.set(`${prefix}/${path}`, sourceHash(value));
    }
  };
  const walk = (blocks: Block[]) => {
    for (const block of blocks) {
      captureDefaults(block, block.id, translatableFields(block, definitions));
      if (block.type === "section") block.children.forEach(walk);
      else if (block.type === "wrapper") walk(block.children);
    }
  };
  walk(defaults.blocks);
  captureDefaults(defaults.settings, "settings", SETTINGS_TRANSLATABLE_FIELDS);
  const current = localeStrings(defaults, data.targetLocale, {
    ...options,
    only: "all",
  });
  const fields = new Map(current.strings.map((entry) => [entry.id, entry]));
  const operations: Operation[] = [];
  const rejected: {
    id: string;
    reason:
      | "stale"
      | "tags_changed"
      | "unknown_field"
      | "not_translatable"
      | "unsafe_html"
      // From the library's type; the CLI passes no extraction `targets`, so
      // it never occurs here.
      | "target_changed";
  }[] = [];
  const stale = new Set(
    localeCoverage(template, data.targetLocale, definitions).stale,
  );
  const skipped: { id: string; reason: "stale" | "missing" }[] = [];
  // Rejected text strings whose refusal the human output explains.
  const lessThanHints = new Set<string>();
  let applied = 0;
  // The last entry with text for a field wins. Every operation carries the
  // field's pre-import text as its precondition, so applying two entries for
  // one field would fail the second and abort the whole import. An entry
  // without text never replaces a translation; it is reported as skipped.
  const lastWithText = new Map<string, number>();
  data.strings.forEach((entry, index) => {
    if (entry.text !== undefined) lastWithText.set(entry.id, index);
  });
  for (const [index, entry] of data.strings.entries()) {
    if (entry.text !== undefined && lastWithText.get(entry.id) !== index) {
      continue;
    }
    if (entry.text === undefined) {
      skipped.push({
        id: entry.id,
        reason: stale.has(entry.id) ? "stale" : "missing",
      });
      continue;
    }
    const field = fields.get(entry.id);
    const hash = hashes.get(entry.id);
    if (hash !== undefined && hash !== entry.sourceHash) {
      rejected.push({ id: entry.id, reason: "stale" });
      continue;
    }
    const result = applyLocaleStrings(
      template,
      data.targetLocale,
      [{ ...entry, text: entry.text }],
      { ...options, tokens: current.tokens },
    );
    if (result.rejected.length) {
      rejected.push(...result.rejected);
      continue;
    }
    const tokens = current.tokens[entry.id];
    const restored = unmaskTags(entry.text, tokens)!;
    const source = field ? unmaskTags(field.source, tokens)! : "";
    const html = field?.format === "html";
    if (
      html
        ? !isSafeTranslationHtml(restored, source)
        : !isSafeTranslationText(restored, source)
    ) {
      rejected.push({ id: entry.id, reason: "unsafe_html" });
      if (!html && hasMarkupLikeLessThan(restored, source))
        lessThanHints.add(entry.id);
      continue;
    }
    operations.push(...result.operations);
    applied++;
  }
  const accepted = rejected.length === 0;
  const report = () => [
    ...rejected.flatMap((entry) => [
      `  - ${entry.id}: ${entry.reason}`,
      ...(lessThanHints.has(entry.id) ? [`    ${LESS_THAN_HINT}`] : []),
    ]),
    ...skipped.map((entry) => `  Skipped ${entry.id}: ${entry.reason}`),
  ];
  // Writing a file stored at an older schemaVersion stores it at the current
  // one, which a stack before 1.0 can't read. With nothing to apply, the file
  // stays as it is.
  if (migratedFrom !== undefined && applied === 0) {
    emitResult(
      { applied, rejected, skipped, migratedFrom },
      () =>
        [
          `Applied 0 strings; ${file} is stored at schemaVersion ${migratedFrom} and was not written`,
          ...report(),
        ].join("\n"),
      accepted,
    );
    return accepted ? EXIT.ok : EXIT.invalid;
  }
  const updated = applyOperations(template, operations);
  assertValid(updated);
  const path = writeTemplateFile(out ?? file, updated, cwd);
  if (migratedFrom !== undefined) {
    note(
      `${path} is now stored at schemaVersion ${CURRENT_SCHEMA_VERSION} (it was ${migratedFrom}).`,
    );
  }
  emitResult(
    {
      applied,
      rejected,
      skipped,
      file: path,
      ...(migratedFrom !== undefined ? { migratedFrom } : {}),
    },
    () => [`Applied ${applied} strings to ${path}`, ...report()].join("\n"),
    accepted,
  );
  return accepted ? EXIT.ok : EXIT.invalid;
}
