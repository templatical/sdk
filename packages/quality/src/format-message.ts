import type { PluralString } from "@templatical/types";
import { isPluralString } from "@templatical/types/internal";
import { plural } from "@templatical/types";

export interface FormattedMessage {
  message: string;
  suggestion: string;
}

/** Keep missing placeholders visible so callers can diagnose incomplete params. */
export function formatMessagePair(
  template: {
    message: string | PluralString;
    suggestion: string | PluralString;
  },
  params?: Record<string, string | number>,
  locale = "en",
): FormattedMessage {
  const interpolate = (text: string) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => {
      const value =
        params && Object.hasOwn(params, key) ? params[key] : undefined;
      return value === undefined ? `{${key}}` : String(value);
    });
  const resolve = (value: string | PluralString): string => {
    if (!isPluralString(value)) return interpolate(value);
    const count = params?.count;
    if (count === undefined) return interpolate(value.other);
    return plural(value, Number(count), locale, params);
  };
  return {
    message: resolve(template.message),
    suggestion: resolve(template.suggestion),
  };
}
