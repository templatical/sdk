import { describe, expect, it } from "vitest";
import a11yEn from "../src/accessibility/messages/en";
import a11yDe from "../src/accessibility/messages/de";
import structureEn from "../src/structure/messages/en";
import structureDe from "../src/structure/messages/de";
import linksEn from "../src/links/messages/en";
import linksDe from "../src/links/messages/de";
import deliverabilityEn from "../src/deliverability/messages/en";
import deliverabilityDe from "../src/deliverability/messages/de";
import compatibilityEn from "../src/compatibility/messages/en";
import compatibilityDe from "../src/compatibility/messages/de";
import legacy from "./fixtures/legacy-messages.json";

const maps = {
  accessibility: { en: a11yEn, de: a11yDe },
  structure: { en: structureEn, de: structureDe },
  links: { en: linksEn, de: linksDe },
  deliverability: { en: deliverabilityEn, de: deliverabilityDe },
};
const rewrites = new Set([
  "structure.empty-section",
  "structure.empty-column",
  "structure.nested-background-image",
  "a11y.heading-skip-level",
  "structure.duplicate-block-id",
  "deliverability.low-text",
  "a11y.img-alt-too-long",
  "a11y.link-empty",
  "a11y.link-href-empty",
  "a11y.link-target-blank-no-rel",
  "a11y.link-nested-anchor",
  "a11y.text-low-contrast",
  "a11y.text-too-small",
  "a11y.button-touch-target",
  "a11y.button-low-contrast",
  "a11y.missing-preheader",
  "structure.section-column-mismatch",
  "structure.nested-section",
  "structure.hero-not-applied.image",
  "link.malformed-mailto",
  "link.malformed-tel",
  "a11y.heading-multiple-h1",
  "a11y.img-linked-no-context",
  "a11y.social-icon-missing-alt",
  "a11y.text-all-caps",
  "a11y.text-justified",
  "deliverability.ip-address-url",
  "link.javascript-protocol",
  "link.localhost-or-staging",
  "link.relative-url",
  "link.unsupported-protocol",
  "structure.color-alpha",
  "structure.color-invalid",
  "structure.color-non-canonical",
  "structure.column-widths-ignored.count",
  "structure.column-widths-ignored.value",
  "structure.hero-not-applied.columns",
  "structure.hero-not-applied.size",
  "structure.mobile-override-ignored.hero",
  "structure.mobile-override-ignored.type",
  "structure.mobile-override-ignored.value",
  "structure.social-icon-missing-image",
  "structure.table-row-span-mismatch",
  "structure.wrapper-color-over-background-image",
]);
describe("rich issue contract", () => {
  it("keeps complete action sentences in the suggestion field", () => {
    expect(a11yEn["a11y.img-linked-no-context"]).toEqual({
      message:
        "This linked image's alt text doesn't say where the link goes.",
      suggestion: "Say what opens, for example \"Shop the spring sale\".",
    });
    expect(a11yDe["a11y.img-linked-no-context"]).toEqual({
      message: "Der Alternativtext dieses verlinkten Bildes sagt nicht, wohin der Link führt.",
      suggestion: "Nenne, was sich öffnet, zum Beispiel „Frühlingsangebote ansehen“.",
    });
    expect(a11yDe["a11y.heading-skip-level"].suggestion).toBe(
      "Gehe immer nur eine Ebene tiefer.",
    );
    expect(structureEn["structure.duplicate-block-id"].suggestion).toBe(
      "Ask your technical team to give each block its own id.",
    );
    expect(structureDe["structure.duplicate-block-id"].suggestion).toBe(
      "Bitte dein technisches Team, jedem Block eine eigene ID zu geben.",
    );
  });

  it("has a concrete suggestion in both quality locales for every rule", () => {
    for (const [category, locales] of Object.entries(maps)) {
      for (const locale of ["en", "de"] as const) {
        const messages = locales[locale] as Record<
          string,
          { message: string; suggestion: string }
        >;
        for (const [id, pair] of Object.entries(messages)) {
          expect(pair.message, `${category}/${locale}/${id}`).toBeTruthy();
          expect(pair.suggestion, `${category}/${locale}/${id}`).toBeTruthy();
        }
      }
    }
    for (const [locale, messages] of [
      ["en", compatibilityEn],
      ["de", compatibilityDe],
    ] as const) {
      for (const [id, pair] of Object.entries(messages.hand)) {
        expect(pair.message, `${locale}/${id}`).toBeTruthy();
        expect(pair.suggestion, `${locale}/${id}`).toBeTruthy();
      }
      for (const [id, pair] of Object.entries(messages.features)) {
        expect(pair.feature, `${locale}/${id}`).toBeTruthy();
        expect(pair.suggestion, `${locale}/${id}`).toBeTruthy();
      }
    }
  });

  it("preserves every pure-split legacy sentence byte for byte", () => {
    for (const [category, locales] of Object.entries(maps)) {
      for (const locale of ["en", "de"] as const) {
        const old = legacy[category as keyof typeof legacy][locale] as Record<
          string,
          string
        >;
        const messages = locales[locale] as Record<
          string,
          { message: string; suggestion: string }
        >;
        for (const [id, original] of Object.entries(old)) {
          if (rewrites.has(id)) continue;
          expect(
            messages[id].message + " " + messages[id].suggestion,
            `${locale}/${id}`,
          ).toBe(original);
        }
      }
    }
  });
});
