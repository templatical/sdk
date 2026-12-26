import type { PluralString } from "@templatical/types";
import { isPluralString } from "@templatical/types/internal";

type MessageValue = string | PluralString;
type MessagePair = { message: MessageValue; suggestion: MessageValue };

function placeholders(value: string): string[] {
  return (value.match(/\{\w+\}/g) ?? []).sort();
}

export function messageParityErrors(
  source: MessagePair,
  translated: MessagePair,
): string[] {
  const errors: string[] = [];
  for (const field of ["message", "suggestion"] as const) {
    const a = source[field];
    const b = translated[field];
    if (typeof a === "string" && typeof b === "string") {
      if (placeholders(a).join(",") !== placeholders(b).join(","))
        errors.push(field);
      continue;
    }
    if (!isPluralString(a) || !isPluralString(b)) {
      errors.push(field);
      continue;
    }
    if (
      Object.keys(b).some(
        (form) => !["one", "few", "many", "other"].includes(form),
      )
    ) {
      errors.push(field);
      continue;
    }
    for (const [form, value] of Object.entries(b)) {
      const baseline = form === "one" ? a.one : a.other;
      if (placeholders(baseline).join(",") !== placeholders(value).join(","))
        errors.push(`${field}.${form}`);
    }
  }
  return errors;
}

/** Compare nested category maps, including compatibility templates and features. */
export function messageMapParityErrors(
  source: unknown,
  translated: unknown,
  path = "",
): string[] {
  if (typeof source === "string" && typeof translated === "string") {
    return placeholders(source).join(",") === placeholders(translated).join(",")
      ? []
      : [path];
  }
  if (isPluralString(source) && isPluralString(translated)) {
    const forms = Object.keys(translated);
    if (forms.some((form) => !["one", "few", "many", "other"].includes(form)))
      return [path];
    return forms.flatMap((form) => {
      const baseline = form === "one" ? source.one : source.other;
      return placeholders(baseline).join(",") ===
        placeholders(translated[form as keyof PluralString]!).join(",")
        ? []
        : [`${path}.${form}`];
    });
  }
  if (
    source &&
    translated &&
    typeof source === "object" &&
    typeof translated === "object" &&
    !Array.isArray(source) &&
    !Array.isArray(translated)
  ) {
    const a = source as Record<string, unknown>;
    const b = translated as Record<string, unknown>;
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
    return keys.flatMap((key) =>
      key in a && key in b
        ? messageMapParityErrors(a[key], b[key], path ? `${path}.${key}` : key)
        : [path ? `${path}.${key}` : key],
    );
  }
  return [path];
}
