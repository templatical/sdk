import { describe, expect, it } from "vitest";
import accessibilityEn from "../src/accessibility/messages/en";
import accessibilityDe from "../src/accessibility/messages/de";
import { getMessages } from "../src/accessibility/messages";
import compatibilityEn from "../src/compatibility/messages/en";
import compatibilityDe from "../src/compatibility/messages/de";
import { getCompatibilityMessages } from "../src/compatibility/messages";
import deliverabilityEn from "../src/deliverability/messages/en";
import deliverabilityDe from "../src/deliverability/messages/de";
import { getDeliverabilityMessages } from "../src/deliverability/messages";
import linksEn from "../src/links/messages/en";
import linksDe from "../src/links/messages/de";
import { getLinkMessages } from "../src/links/messages";
import localizationEn from "../src/localization/messages/en";
import localizationDe from "../src/localization/messages/de";
import { getLocalizationMessages } from "../src/localization/messages";
import structureEn from "../src/structure/messages/en";
import structureDe from "../src/structure/messages/de";
import { getStructureMessages } from "../src/structure/messages";

describe("locale registries", () => {
  it.each([
    ["accessibility", getMessages, accessibilityEn, accessibilityDe],
    [
      "compatibility",
      getCompatibilityMessages,
      compatibilityEn,
      compatibilityDe,
    ],
    [
      "deliverability",
      getDeliverabilityMessages,
      deliverabilityEn,
      deliverabilityDe,
    ],
    ["links", getLinkMessages, linksEn, linksDe],
    ["localization", getLocalizationMessages, localizationEn, localizationDe],
    ["structure", getStructureMessages, structureEn, structureDe],
  ])(
    "%s ignores inherited names and resolves registered locales",
    (_name, get, en, de) => {
      expect(get("constructor")).toBe(en);
      expect(get("toString")).toBe(en);
      expect(get("de-AT")).toBe(de);
    },
  );
});
