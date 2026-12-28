import { describe, expect, it } from "vitest";
import {
  isPluralString,
} from "@templatical/types/internal";

const locales = import.meta.glob<{ default: Record<string, unknown> }>(
  "../src/i18n/locales/*.ts",
  { eager: true },
);
const allow: Record<string, string> = {
  "blockActions.comments": "Count is a bare number in parentheses.",
  "mergeTag.picker.groupCount": "The value is only a number.",
  "ai.altText.bulk": "Count is a bare number in parentheses.",
  "ai.altText.applyAccepted": "Count is a bare number in parentheses.",
};

function unpluralized(value: unknown, path = ""): string[] {
  if (isPluralString(value)) return [];
  if (typeof value === "string") {
    return /\{(?:count|minutes|hours|days)\}/.test(value) && !allow[path]
      ? [path]
      : [];
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) =>
      unpluralized(child, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

describe("editor plural guard", () => {
  for (const [file, module] of Object.entries(locales)) {
    it(`has no unpluralized count words in ${file}`, () => {
      expect(unpluralized(module.default)).toEqual([]);
    });
  }
});
