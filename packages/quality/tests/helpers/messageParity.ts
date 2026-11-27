import { isPluralString, type PluralString } from "@templatical/types";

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
    for (const [form, value] of Object.entries(b)) {
      const baseline = form === "one" ? a.one : a.other;
      if (placeholders(baseline).join(",") !== placeholders(value).join(","))
        errors.push(`${field}.${form}`);
    }
  }
  return errors;
}
