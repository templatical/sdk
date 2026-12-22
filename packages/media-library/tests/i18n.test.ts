import { describe, expect, it } from "vitest";
import en from "../src/i18n/locales/en";
import de from "../src/i18n/locales/de";
import ptBR from "../src/i18n/locales/pt-BR";
import { loadMediaTranslations } from "../src/i18n";
import { useI18n } from "../src/composables/useI18n";
import type { PluralString } from "@templatical/types";
import { isPluralString } from "@templatical/types/internal";

const newLocalePluralForms = {
  pl: ["one", "few", "many", "other"],
  ro: ["one", "few", "other"],
  ru: ["one", "few", "many", "other"],
  tr: ["one", "other"],
} as const;

describe("i18n locales", () => {
  it("English has all expected top-level keys", () => {
    expect(en.mediaLibrary).toBeDefined();
    expect(en.mediaLibrary.title).toBe("Media Library");
  });

  it("German has all expected top-level keys", () => {
    expect(de.mediaLibrary).toBeDefined();
    expect(de.mediaLibrary.title).toBe("Medienbibliothek");
  });

  function getNestedEntries(
    obj: Record<string, unknown>,
    prefix = "",
  ): Array<[string, string | PluralString]> {
    const entries: Array<[string, string | PluralString]> = [];
    for (const key of Object.keys(obj)) {
      const fullKey = prefix ? `${prefix}.${key}` : key;
      const value = obj[key];
      if (isPluralString(value)) {
        entries.push([fullKey, value]);
      } else if (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
      ) {
        entries.push(
          ...getNestedEntries(value as Record<string, unknown>, fullKey),
        );
      } else if (typeof value === "string") {
        entries.push([fullKey, value]);
      }
    }
    return entries;
  }

  function getPlaceholders(value: string): string[] {
    return (value.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).slice().sort();
  }

  function localeFromPath(path: string): string {
    return path.match(/\/([^/]+)\.ts$/)![1];
  }

  // Discover every locale file at test time so a new locale is covered
  // automatically — no array to keep in sync with src/i18n/locales/.
  const localeModules = import.meta.glob<{ default: typeof en }>(
    "../src/i18n/locales/*.ts",
    { eager: true },
  );
  const enEntries = getNestedEntries(
    en as unknown as Record<string, unknown>,
  ).sort(([a], [b]) => a.localeCompare(b));

  for (const [path, mod] of Object.entries(localeModules)) {
    const locale = localeFromPath(path);
    if (locale === "en") continue;

    describe(`locale ${locale}`, () => {
      const localeEntries = getNestedEntries(
        mod.default as unknown as Record<string, unknown>,
      ).sort(([a], [b]) => a.localeCompare(b));

      it("has the same nested keys as en", () => {
        expect(localeEntries.map(([k]) => k)).toEqual(
          enEntries.map(([k]) => k),
        );
      });

      it("preserves placeholder tokens for every key", () => {
        const localeMap = new Map(localeEntries);
        const mismatches: Array<{
          key: string;
          en: string[];
          locale: string[];
        }> = [];
        for (const [key, enValue] of enEntries) {
          const localeValue = localeMap.get(key);
          if (localeValue === undefined) continue;
          if (typeof enValue !== typeof localeValue) {
            mismatches.push({ key, en: [], locale: [] });
          } else if (
            typeof enValue === "string" &&
            typeof localeValue === "string"
          ) {
            const enPh = getPlaceholders(enValue);
            const localePh = getPlaceholders(localeValue);
            if (enPh.join(",") !== localePh.join(","))
              mismatches.push({ key, en: enPh, locale: localePh });
          } else if (isPluralString(enValue) && isPluralString(localeValue)) {
            for (const [form, value] of Object.entries(localeValue)) {
              const enPh = getPlaceholders(
                form === "one" ? enValue.one : enValue.other,
              );
              const localePh = getPlaceholders(value);
              if (enPh.join(",") !== localePh.join(","))
                mismatches.push({
                  key: `${key}.${form}`,
                  en: enPh,
                  locale: localePh,
                });
            }
          }
        }
        expect(mismatches).toEqual([]);
      });
    });
  }

  const baseline = { label: { one: "{count} item", other: "{count} items" } };
  it("allows few and many forms", () => {
    const locale = {
      label: {
        one: "{count} plik",
        few: "{count} pliki",
        many: "{count} plików",
        other: "{count} pliku",
      },
    };
    expect(getNestedEntries(locale).map(([key]) => key)).toEqual(
      getNestedEntries(baseline).map(([key]) => key),
    );
    expect(locale.label.few.match(/\{\w+\}/g)).toEqual(["{count}"]);
  });
  it("rejects another extra form", () => {
    expect(
      getNestedEntries({
        label: { ...baseline.label, unexpected: "extra" },
      }).map(([key]) => key),
    ).toEqual(["label.one", "label.other", "label.unexpected"]);
  });
});

describe("loadMediaTranslations", () => {
  it.each(Object.entries(newLocalePluralForms))(
    "%s declares the required plural forms",
    async (locale, forms) => {
      const translations = await loadMediaTranslations(locale);
      expect(Object.keys(translations.mediaLibrary.usedInTemplates)).toEqual(
        forms,
      );
      expect(
        Object.keys(translations.mediaLibrary.replaceWarningUsageNote),
      ).toEqual(forms);
    },
  );
  it.each([
    ["pl", "Biblioteka multimediów"],
    ["ro", "Bibliotecă media"],
    ["ru", "Медиатека"],
    ["tr", "Medya Kütüphanesi"],
    ["pl-PL", "Biblioteka multimediów"],
  ])("loads %s translations", async (locale, title) => {
    const translations = await loadMediaTranslations(locale);
    expect(translations.mediaLibrary.title).toBe(title);
  });

  it("loads English translations", async () => {
    const translations = await loadMediaTranslations("en");
    expect(translations.mediaLibrary.title).toBe("Media Library");
  });

  it("loads German translations", async () => {
    const translations = await loadMediaTranslations("de");
    expect(translations.mediaLibrary.title).toBe("Medienbibliothek");
  });

  it("normalizes locale with region code", async () => {
    const translations = await loadMediaTranslations("en-US");
    expect(translations.mediaLibrary.title).toBe("Media Library");
  });

  it("normalizes uppercase locale", async () => {
    const translations = await loadMediaTranslations("DE-de");
    expect(translations.mediaLibrary.title).toBe("Medienbibliothek");
  });

  it("loads pt-BR translations", async () => {
    const translations = await loadMediaTranslations("pt-BR");
    expect(translations.mediaLibrary.title).toBe("Biblioteca de Mídia");
  });

  it("loads pt-BR translations with case-insensitive locale", async () => {
    const translations = await loadMediaTranslations("pt-br");
    expect(translations.mediaLibrary.title).toBe("Biblioteca de Mídia");
  });

  it("loads Spanish translations", async () => {
    const translations = await loadMediaTranslations("es");
    expect(translations.mediaLibrary.title).toBe("Biblioteca multimedia");
  });

  it("loads Catalan translations", async () => {
    const translations = await loadMediaTranslations("ca");
    expect(translations.mediaLibrary.title).toBe("Biblioteca multimèdia");
  });

  it("loads French translations", async () => {
    const translations = await loadMediaTranslations("fr");
    expect(translations.mediaLibrary.title).toBe("Médiathèque");
  });

  it("loads Dutch translations", async () => {
    const translations = await loadMediaTranslations("nl");
    expect(translations.mediaLibrary.title).toBe("Mediabibliotheek");
  });

  it("loads Japanese translations for regional locale codes", async () => {
    const translations = await loadMediaTranslations("ja-JP");
    expect(translations.mediaLibrary.title).toBe("メディアライブラリ");
    expect(translations.mediaLibrary.uploadingProgress).toBe(
      "{total} 件中 {current} 件をアップロード中...",
    );
  });

  it("loads Danish translations for regional locale codes", async () => {
    const translations = await loadMediaTranslations("da-DK");
    expect(translations.mediaLibrary.title).toBe("Mediebibliotek");
    expect(translations.mediaLibrary.uploadingProgress).toBe(
      "Uploader {current} af {total}...",
    );
  });

  it("resolves region variants of French and Dutch to the base locale", async () => {
    const frBE = await loadMediaTranslations("fr-BE");
    const nlBE = await loadMediaTranslations("nl-BE");
    expect(frBE.mediaLibrary.title).toBe("Médiathèque");
    expect(nlBE.mediaLibrary.title).toBe("Mediabibliotheek");
  });

  it("accepts underscore separator (pt_BR)", async () => {
    const translations = await loadMediaTranslations("pt_BR");
    expect(translations.mediaLibrary.title).toBe("Biblioteca de Mídia");
  });

  it("does not map pt or pt-PT to pt-BR", async () => {
    const pt = await loadMediaTranslations("pt");
    const ptPT = await loadMediaTranslations("pt-PT");
    expect(pt.mediaLibrary.title).toBe("Media Library");
    expect(ptPT.mediaLibrary.title).toBe("Media Library");
  });

  it("falls back to English for unsupported locale", async () => {
    const translations = await loadMediaTranslations("it");
    expect(translations.mediaLibrary.title).toBe("Media Library");
  });

  it("falls back to English for empty string", async () => {
    const translations = await loadMediaTranslations("");
    expect(translations.mediaLibrary.title).toBe("Media Library");
  });
});

describe("useI18n", () => {
  it("uses override translations", () => {
    const { t } = useI18n(en);
    expect(t.mediaLibrary.title).toBe("Media Library");
  });

  it("uses pt-BR override translations", () => {
    const { t } = useI18n(ptBR);
    expect(t.mediaLibrary.title).toBe("Biblioteca de Mídia");
  });

  describe("format", () => {
    it("replaces single placeholder", () => {
      const { format } = useI18n(en);
      expect(format("{count} items", { count: 5 })).toBe("5 items");
    });

    it("replaces multiple placeholders", () => {
      const { format } = useI18n(en);
      expect(format("{current} of {total}", { current: 3, total: 10 })).toBe(
        "3 of 10",
      );
    });

    it("leaves missing placeholders unchanged", () => {
      const { format } = useI18n(en);
      expect(format("{name} - {missing}", { name: "test" })).toBe(
        "test - {missing}",
      );
    });

    it("converts numbers to strings", () => {
      const { format } = useI18n(en);
      expect(format("Size: {size}", { size: 1024 })).toBe("Size: 1024");
    });

    it("handles string with no placeholders", () => {
      const { format } = useI18n(en);
      expect(format("No placeholders here", {})).toBe("No placeholders here");
    });

    it("handles empty string", () => {
      const { format } = useI18n(en);
      expect(format("", { key: "value" })).toBe("");
    });

    it("formats actual translation strings", () => {
      const { format } = useI18n(en);
      expect(
        format(en.mediaLibrary.uploadingProgress, { current: 2, total: 5 }),
      ).toBe("Uploading 2 of 5...");
    });
  });
});
