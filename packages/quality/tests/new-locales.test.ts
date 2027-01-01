import { describe, expect, it } from "vitest";
import {
  createButtonBlock,
  createDefaultTemplateContent,
  createParagraphBlock,
} from "@templatical/types";
import { formatIssueMessage, lintTemplate } from "../src";
import { messageMapParityErrors } from "./helpers/messageParity";

const modules = import.meta.glob<{ default: unknown }>(
  "../src/*/messages/*.ts",
  { eager: true },
);
const pluralForms = {
  pl: ["one", "few", "many", "other"],
  ro: ["one", "few", "other"],
  ru: ["one", "few", "many", "other"],
  tr: ["one", "other"],
} as const;

describe("all quality message locales", () => {
  for (const category of [
    "accessibility",
    "structure",
    "links",
    "deliverability",
    "compatibility",
    "localization",
  ]) {
    const en = modules[`../src/${category}/messages/en.ts`]?.default;
    for (const [path, module] of Object.entries(modules)) {
      if (
        !path.startsWith(`../src/${category}/messages/`) ||
        path.endsWith("/en.ts") ||
        path.endsWith("/index.ts")
      )
        continue;
      it(`${category} ${path.split("/").at(-1)} has every key and placeholder`, () => {
        expect(messageMapParityErrors(en, module.default)).toEqual([]);
      });
    }
    for (const locale of ["pl", "ro", "ru", "tr"]) {
      it(`${category} discovers ${locale}`, () => {
        const module = modules[`../src/${category}/messages/${locale}.ts`];
        if (!module) {
          throw new Error(`Missing ${category} message module for ${locale}`);
        }
        expect(
          Object.keys(module.default as Record<string, unknown>).sort(),
        ).toEqual(Object.keys(en as Record<string, unknown>).sort());
      });
    }
  }

  for (const [locale, forms] of Object.entries(pluralForms)) {
    it(`${locale} uses its required plural forms`, () => {
      for (const [category, key] of [
        ["structure", "structure.duplicate-block-id"],
        ["deliverability", "deliverability.low-text"],
      ]) {
        const map = modules[`../src/${category}/messages/${locale}.ts`]
          ?.default as
          Record<string, { message: Record<string, string> }> | undefined;
        expect(Object.keys(map?.[key].message ?? {})).toEqual(forms);
      }
    });
  }
});

function duplicateIdMessage(locale: string, count: number): string | undefined {
  const content = createDefaultTemplateContent();
  const blocks = Array.from({ length: count }, () => createParagraphBlock());
  for (const block of blocks) block.id = blocks[0].id;
  content.blocks = blocks;
  return lintTemplate(content, { messageLocale: locale }).find(
    (issue) => issue.ruleId === "structure.duplicate-block-id",
  )?.message;
}

describe("localized lint output", () => {
  it("selects Polish few and many forms in lintTemplate", () => {
    expect(duplicateIdMessage("pl", 2)).toBe(
      "To samo ID bloku występuje 2 razy, więc edytor nie może odróżnić bloków.",
    );
    expect(duplicateIdMessage("pl", 5)).toBe(
      "To samo ID bloku występuje 5 razy, więc edytor nie może odróżnić bloków.",
    );
  });

  it("selects Russian few and many forms in lintTemplate", () => {
    expect(duplicateIdMessage("ru", 2)).toBe(
      "Один и тот же ID блока встречается 2 раза, и редактор не может различить блоки.",
    );
    expect(duplicateIdMessage("ru", 5)).toBe(
      "Один и тот же ID блока встречается 5 раз, и редактор не может различить блоки.",
    );
  });

  it("selects Romanian few and other forms in lintTemplate", () => {
    expect(duplicateIdMessage("ro", 2)).toBe(
      "Același ID de bloc apare de 2 ori, așa că editorul nu poate deosebi blocurile.",
    );
    expect(duplicateIdMessage("ro", 25)).toBe(
      "Același ID de bloc apare de 25 de ori, așa că editorul nu poate deosebi blocurile.",
    );
    expect(
      formatIssueMessage("structure.duplicate-block-id", { count: 2 }, "ro")
        .suggestion,
    ).toBe("Rugați echipa tehnică să dea fiecărui bloc un ID propriu.");
  });

  it("uses an unchanged Turkish noun with counts 1 and 5", () => {
    expect(
      formatIssueMessage("structure.duplicate-block-id", { count: 1 }, "tr")
        .message,
    ).toBe("Aynı blok kimliği 1 kez kullanılıyor; düzenleyici blokları ayırt edemiyor.");
    expect(duplicateIdMessage("tr", 5)).toBe(
      "Aynı blok kimliği 5 kez kullanılıyor; düzenleyici blokları ayırt edemiyor.",
    );
  });

  it.each([
    [
      "pl",
      "kliknij tutaj",
      "Etykieta przycisku „kliknij tutaj” jest niejasna.",
    ],
    ["tr", "buraya tıklayın", '"buraya tıklayın" düğme etiketi belirsiz.'],
    ["tr", "BURAYA TIKLAYIN", '"BURAYA TIKLAYIN" düğme etiketi belirsiz.'],
  ])("flags vague %s button text", (locale, label, expected) => {
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.blocks = [
      createButtonBlock({ text: label, url: "https://example.com" }),
    ];
    const issue = lintTemplate(content, { messageLocale: locale }).find(
      (entry) => entry.ruleId === "a11y.button-vague-label",
    );
    expect(issue?.message).toBe(expected);
  });
});
