import { describe, expect, it } from "vitest";
import { plural } from "@templatical/types";
import {
  getSupportedLocales,
  isLocaleSupported,
  loadTranslations,
} from "../src/i18n";
import { localizedContentDefaults } from "../src/i18n/contentDefaults";

describe.each([
  ["pl", "pl-PL", "Zapisz"],
  ["ru", "ru-RU", "Сохранить"],
] as const)("%s editor locale", (locale, region, save) => {
  it("loads its translated bundle for the base and regional tag", async () => {
    expect((await loadTranslations(locale)).header.save).toBe(save);
    expect((await loadTranslations(region)).header.save).toBe(save);
  });

  it("is registered as a supported locale", () => {
    expect(isLocaleSupported(locale)).toBe(true);
    expect(isLocaleSupported(region)).toBe(true);
    expect(getSupportedLocales()).toContain(locale);
  });
});

it.each([
  ["pl", 1, "1 blok"],
  ["pl", 2, "2 bloki"],
  ["pl", 5, "5 bloków"],
  ["pl", 22, "22 bloki"],
  ["pl", 25, "25 bloków"],
  ["pl", 1.5, "1.5 bloku"],
  ["ru", 1, "1 блок"],
  ["ru", 2, "2 блока"],
  ["ru", 5, "5 блоков"],
  ["ru", 22, "22 блока"],
  ["ru", 25, "25 блоков"],
  ["ru", 1.5, "1.5 блока"],
] as const)(
  "renders %s saved block count %s as %s",
  async (locale, count, expected) => {
    const translations = await loadTranslations(locale);
    expect(plural(translations.savedBlocks.blockCount, count, locale)).toBe(
      expected,
    );
  },
);

it("uses the Polish and Russian countdown and video content defaults", () => {
  expect(localizedContentDefaults("pl-PL")).toEqual({
    video: { alt: "Wideo" },
    countdown: {
      labelDays: "Dni",
      labelHours: "Godziny",
      labelMinutes: "Minuty",
      labelSeconds: "Sekundy",
      expiredMessage: "Ta oferta wygasła",
    },
  });
  expect(localizedContentDefaults("ru-RU")).toEqual({
    video: { alt: "Видео" },
    countdown: {
      labelDays: "Дни",
      labelHours: "Часы",
      labelMinutes: "Минуты",
      labelSeconds: "Секунды",
      expiredMessage: "Срок действия предложения истёк",
    },
  });
});

it("names the singular-category Russian block count for 21", async () => {
  const translations = await loadTranslations("ru");
  expect(
    plural(translations.collaboration.agentChangedBlocks, 21, "ru", {
      who: "Агент",
    }),
  ).toBe("Агент изменил 21 блок.");
  expect(
    plural(translations.collaboration.agentChangedBlocksAndSettings, 21, "ru", {
      who: "Агент",
    }),
  ).toBe("Агент изменил 21 блок и настройки шаблона.");
});
