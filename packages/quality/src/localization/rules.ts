import {
  decodeHtmlEntities,
  replaceMergeTagSpans,
  resolveSyntax,
  scanSyntaxMatches,
} from "@templatical/types/internal";
import {
  localeCoverage,
  readPath,
  SETTINGS_TRANSLATABLE_FIELDS,
  translatableFields,
  TRANSLATABLE_HTML_FIELDS,
  type Block,
  type SyntaxPreset,
  type TemplateContent,
  type TemplateSettings,
} from "@templatical/types";
import type { ResolvedOptions, Rule, RuleHit } from "../types";
import { walkBlocks } from "../walk";

interface TextField {
  blockId: string | null;
  field: string;
  target: Block | TemplateSettings;
  format: "html" | "text";
}

function textFields(
  content: TemplateContent,
  opts: ResolvedOptions,
): Map<string, TextField> {
  const fields = new Map<string, TextField>();
  walkBlocks(content, (block) => {
    for (const field of translatableFields(block, opts.customBlocks)) {
      fields.set(`${block.id}/${field}`, {
        blockId: block.id,
        field,
        target: block,
        format:
          block.type === "html" ||
          TRANSLATABLE_HTML_FIELDS[block.type]?.includes(field)
            ? "html"
            : "text",
      });
    }
  });
  for (const field of SETTINGS_TRANSLATABLE_FIELDS) {
    fields.set(`settings/${field}`, {
      blockId: null,
      field,
      target: content.settings,
      format: "text",
    });
  }
  return fields;
}

function fieldHit({ blockId, field }: TextField): RuleHit {
  return {
    blockId,
    params: { field },
  };
}

function coverage(content: TemplateContent, opts: ResolvedOptions) {
  return localeCoverage(content, opts.contentLocale!, opts.customBlocks);
}

/**
 * HTML span tokens stay opaque and raw matches decode once. Plain text stays
 * literal; copying regexes preserves the consumer's regex state.
 */
function tokens(
  value: string,
  syntax: SyntaxPreset,
  format: TextField["format"],
): string[] {
  const spanTokens: string[] = [];
  let marker = "\u0000MT";
  while (value.includes(marker)) marker += "_";
  const remaining =
    format === "html"
      ? replaceMergeTagSpans(value, (token) => {
          const index = spanTokens.push(token) - 1;
          return `${marker}${index}\u0000`;
        })
      : value;
  const placeholders = Array.from(
    remaining.matchAll(new RegExp(`${marker}\\d+\u0000`, "g")),
    (match) => ({ start: match.index, end: match.index + match[0].length }),
  );
  const matches: { start: number; end: number; value: string }[] = [];
  const logic = scanSyntaxMatches(remaining, syntax, "logic");
  const acceptedLogic: { start: number; end: number }[] = [];
  let logicIndex = 0;
  for (const kind of ["logic", "value"] as const) {
    let placeholderIndex = 0;
    for (const match of kind === "logic"
      ? logic
      : scanSyntaxMatches(remaining, syntax, "value")) {
      const start = match.index;
      const end = start + match.value.length;
      while (placeholders[placeholderIndex]?.end <= start) placeholderIndex++;
      const placeholder = placeholders[placeholderIndex];
      if (placeholder && start < placeholder.end && end > placeholder.start)
        continue;
      if (kind === "value") {
        while (acceptedLogic[logicIndex]?.end <= start) logicIndex++;
        const other = acceptedLogic[logicIndex];
        if (other && start < other.end && end > other.start) continue;
      }
      if (kind === "logic") acceptedLogic.push({ start, end });
      matches.push({
        start,
        end,
        value:
          format === "html" ? decodeHtmlEntities(match.value) : match.value,
      });
    }
  }
  return [...spanTokens, ...matches.map((match) => match.value)].sort();
}

const untranslated: Rule = {
  meta: {
    id: "localization.untranslated",
    severity: "warning",
    reference:
      "https://docs.templatical.com/guide/localized-templates#missing-values",
  },
  template: (content, opts) => {
    const fields = textFields(content, opts);
    return coverage(content, opts).missing.map((id) =>
      fieldHit(fields.get(id)!),
    );
  },
};

const stale: Rule = {
  meta: {
    id: "localization.stale",
    severity: "warning",
    reference:
      "https://docs.templatical.com/guide/localized-templates#out-of-date-values",
  },
  template: (content, opts) => {
    const fields = textFields(content, opts);
    return coverage(content, opts).stale.map((id) => fieldHit(fields.get(id)!));
  },
};

const mergeTagsDiffer: Rule = {
  meta: {
    id: "localization.merge-tags-differ",
    severity: "warning",
    reference:
      "https://docs.templatical.com/guide/localized-templates#merge-tags",
  },
  template: (content, opts) => {
    const fields = textFields(content, opts);
    const covered = coverage(content, opts);
    const syntax = resolveSyntax(opts.mergeTagSyntax);
    return [...covered.translated, ...covered.stale].flatMap((id) => {
      const entry = fields.get(id)!;
      const { target, field, format } = entry;
      const base = readPath(target, field);
      const translated =
        target?.l10n?.[opts.contentLocale!]?.text?.[field]?.value;
      if (typeof base !== "string" || translated === undefined) return [];
      return JSON.stringify(tokens(base, syntax, format)) ===
        JSON.stringify(tokens(translated, syntax, format))
        ? []
        : [fieldHit(entry)];
    });
  },
};

export const LOCALIZATION_RULES: Rule[] = [
  untranslated,
  stale,
  mergeTagsDiffer,
];
