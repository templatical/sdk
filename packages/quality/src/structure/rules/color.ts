import { SYNTAX_PRESETS } from "@templatical/types";
import type { Block, TemplateContent } from "@templatical/types";
import {
  COLOR_FIELDS,
  parseColor,
  scanSyntaxMatches,
} from "@templatical/types/internal";
import type { Rule, RuleHit, RuleMeta } from "../../types";
import { walkBlocks } from "../../walk";

interface ColorField {
  block: Block | null;
  path: string;
  value: unknown;
}

function fieldsAt(
  value: unknown,
  parts: string[],
  prefix: string,
  emit: (path: string, value: unknown) => void,
): void {
  if (value === null || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  const key = parts[0];
  if (key === "*") {
    for (const [member, child] of Object.entries(record))
      fieldsAt(child, parts.slice(1), `${prefix}${member}.`, emit);
    return;
  }
  if (!Object.hasOwn(record, key)) return;
  const path = `${prefix}${key}`;
  if (parts.length === 1) emit(path, record[key]);
  else fieldsAt(record[key], parts.slice(1), `${path}.`, emit);
}

function collect(content: TemplateContent): ColorField[] {
  const result: ColorField[] = [];
  for (const field of COLOR_FIELDS.settings)
    fieldsAt(content.settings, field.path.split("."), "", (path, value) =>
      result.push({ block: null, path, value }),
    );
  walkBlocks(content, (block) => {
    for (const field of [
      ...COLOR_FIELDS["*"],
      ...(COLOR_FIELDS[block.type] ?? []),
    ])
      fieldsAt(block, field.path.split("."), "", (path, value) =>
        result.push({ block, path, value }),
      );
  });
  return result;
}

function setAt(value: unknown, parts: string[], replacement: string): unknown {
  if (Array.isArray(value)) {
    const copy = [...value];
    const index = Number(parts[0]);
    copy[index] = setAt(copy[index], parts.slice(1), replacement);
    return copy;
  }
  const copy = { ...(value as Record<string, unknown>) };
  const key = parts[0];
  copy[key] =
    parts.length === 1
      ? replacement
      : setAt(copy[key], parts.slice(1), replacement);
  return copy;
}

function canonicalFix(
  field: ColorField,
  canonical: string,
  content: TemplateContent,
): RuleHit["fix"] {
  return {
    description: `Store ${field.path} as ${canonical}`,
    fieldPath: field.path,
    apply(ctx) {
      if (field.block === null) {
        ctx.updateSettings({ [field.path]: canonical });
        return;
      }
      let current: Block | undefined;
      walkBlocks(content, (block) => {
        if (block.id === field.block!.id) current = block;
      });
      if (!current) return;
      const [root, ...rest] = field.path.split(".");
      const replacement = rest.length
        ? setAt(
            (current as unknown as Record<string, unknown>)[root],
            rest,
            canonical,
          )
        : canonical;
      ctx.updateBlock(field.block.id, {
        [root]: replacement,
      } as Partial<Block>);
    },
  };
}

function colourHits(
  content: TemplateContent,
  kind: "invalid" | "non-canonical" | "alpha",
): RuleHit[] {
  return collect(content).flatMap((field): RuleHit[] => {
    const parsed = parseColor(field.value);
    const base = {
      blockId: field.block?.id ?? null,
      params: { field: field.path },
    };
    if (kind === "invalid") {
      if (parsed.kind !== "invalid") return [];
      const raw = field.value;
      if (
        typeof raw === "string" &&
        Object.values(SYNTAX_PRESETS).some(
          (preset) => scanSyntaxMatches(raw, preset, "value", 0, 1).length > 0,
        )
      )
        return [];
      return [base];
    }
    if (kind === "non-canonical") {
      const canonical =
        parsed.kind === "color"
          ? parsed.value
          : parsed.kind === "transparent"
            ? "transparent"
            : null;
      if (canonical === null || field.value === canonical) return [];
      return [{ ...base, fix: canonicalFix(field, canonical, content) }];
    }
    return parsed.kind === "color" && parsed.value.startsWith("rgba(")
      ? [base]
      : [];
  });
}

const reference =
  "https://docs.templatical.com/quality/structure/rule-catalog#colours";

export const colorInvalid: Rule = {
  meta: {
    id: "structure.color-invalid",
    severity: "warning",
    reference,
  } satisfies RuleMeta,
  template: (content) => colourHits(content, "invalid"),
};

export const colorNonCanonical: Rule = {
  meta: {
    id: "structure.color-non-canonical",
    severity: "info",
    reference,
  } satisfies RuleMeta,
  template: (content) => colourHits(content, "non-canonical"),
};

export const colorAlpha: Rule = {
  meta: {
    id: "structure.color-alpha",
    severity: "info",
    reference,
  } satisfies RuleMeta,
  template: (content) => colourHits(content, "alpha"),
};
