import { describe, expect, it } from "vitest";
import { SUPPORTED_LOCALIZATION_MESSAGE_LOCALES } from "../../src";
import { LOCALIZATION_RULES } from "../../src/internal";
import {
  formatLocalizationMessage,
  getLocalizationMessages,
} from "../../src/localization/messages";
import en from "../../src/localization/messages/en";
import { messageMapParityErrors } from "../helpers/messageParity";

const localeModules = import.meta.glob<{ default: typeof en }>(
  "../../src/localization/messages/*.ts",
  { eager: true },
);
const discoveredLocales = Object.entries(localeModules).filter(
  ([path]) => !path.endsWith("/index.ts"),
);
const localeCodes = discoveredLocales.map(
  ([path]) => path.match(/\/([^/]+)\.ts$/)![1],
);

describe("localization messages", () => {
  it("checks every discovered locale for keys and placeholders", () => {
    for (const [path, module] of discoveredLocales) {
      expect(messageMapParityErrors(en, module.default), path).toEqual([]);
      for (const rule of LOCALIZATION_RULES) {
        expect(module.default, path).toHaveProperty(rule.meta.id);
      }
    }
  });
  it("has English/German key and placeholder parity for every registered rule", () => {
    expect(getLocalizationMessages).toBeTypeOf("function");
    const en = getLocalizationMessages("en");
    const de = getLocalizationMessages("de");
    expect(Object.keys(en).sort()).toEqual([
      "localization.merge-tags-differ",
      "localization.stale",
      "localization.untranslated",
    ]);
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
    const placeholders = (value: { message: string; suggestion: string }) =>
      [...(value.message + " " + value.suggestion).matchAll(/\{(\w+)\}/g)]
        .map((match) => match[1])
        .sort();
    for (const rule of LOCALIZATION_RULES) {
      const key = rule.meta.id as keyof typeof en;
      expect(en[key]).toBeDefined();
      expect(placeholders(de[key])).toEqual(placeholders(en[key]));
    }
  });

  it("falls back by language and interpolates fields while preserving missing placeholders", () => {
    expect(formatLocalizationMessage).toBeTypeOf("function");
    expect(getLocalizationMessages("de-AT")).toBe(
      getLocalizationMessages("de"),
    );
    expect(getLocalizationMessages("xx")).toBe(
      getLocalizationMessages("en"),
    );
    expect(SUPPORTED_LOCALIZATION_MESSAGE_LOCALES.sort()).toEqual(
      localeCodes.sort(),
    );
    expect(
      formatLocalizationMessage("en", "localization.untranslated", {
        field: "alt",
      }).message,
    ).toBe("This text isn't translated yet (alt).");
    expect(
      formatLocalizationMessage("de", "localization.stale").message,
    ).toContain("{field}");
  });
});
