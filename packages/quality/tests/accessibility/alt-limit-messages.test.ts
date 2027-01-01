import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createImageBlock,
} from "@templatical/types";
import { lintAccessibility } from "../../src";

describe("inclusive alt-text limit", () => {
  it.each([
    [
      "de",
      "Alt-Text ist 126 Zeichen lang.",
      "Halte den Alt-Text auf höchstens 125 Zeichen.",
    ],
    [
      "pl",
      "Tekst alternatywny jest za długi (długość: 126).",
      "Skróć tekst alternatywny do co najwyżej 125 znaków.",
    ],
    [
      "tr",
      "Alternatif metin çok uzun (uzunluk: 126).",
      "Alternatif metni en fazla 125 karakterle sınırlayın.",
    ],
  ])("uses inclusive wording in %s", (locale, message, suggestion) => {
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "Preview";
    const block = createImageBlock({
      id: "hero",
      src: "hero.png",
      alt: "a".repeat(125),
    });
    content.blocks = [block];
    expect(
      lintAccessibility(content, { messageLocale: locale }).filter(
        (issue) => issue.ruleId === "a11y.img-alt-too-long",
      ),
    ).toEqual([]);
    block.alt = "a".repeat(126);
    expect(
      lintAccessibility(content, { messageLocale: locale }).filter(
        (issue) => issue.ruleId === "a11y.img-alt-too-long",
      ),
    ).toEqual([
      {
        blockId: "hero",
        ruleId: "a11y.img-alt-too-long",
        category: "a11y",
        severity: "warning",
        message,
        suggestion,
        reference: `https://docs.templatical.com${locale === "de" ? "/de" : ""}/help/accessibility#a11y-img-alt-too-long`,
        fix: undefined,
      },
    ]);
  });
});
