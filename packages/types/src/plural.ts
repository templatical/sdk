export type PluralString = {
  one: string;
  few?: string;
  many?: string;
  other: string;
};

export function isPluralString(value: unknown): value is PluralString {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.one === "string" &&
    typeof entry.other === "string" &&
    (!("few" in entry) || typeof entry.few === "string") &&
    (!("many" in entry) || typeof entry.many === "string") &&
    Object.keys(entry).every((key) =>
      ["one", "few", "many", "other"].includes(key),
    )
  );
}

/** Select a locale's plural form and keep unknown placeholders visible. */
export function plural(
  entry: PluralString,
  count: number,
  locale: string,
  params?: Record<string, string | number>,
): string {
  let rules: Intl.PluralRules;
  try {
    rules = new Intl.PluralRules(locale);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    rules = new Intl.PluralRules("en");
  }
  const category = rules.select(count);
  const template =
    category === "one"
      ? entry.one
      : category === "few"
        ? (entry.few ?? entry.other)
        : category === "many"
          ? (entry.many ?? entry.other)
          : entry.other;
  const values = { ...params, count };
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
    Object.hasOwn(values, key)
      ? String(values[key as keyof typeof values])
      : placeholder,
  );
}
