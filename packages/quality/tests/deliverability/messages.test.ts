import { describe, expect, it } from "vitest";
import en from "../../src/deliverability/messages/en";
import de from "../../src/deliverability/messages/de";
import {
  messageMapParityErrors,
  messageParityErrors,
} from "../helpers/messageParity";
import { SUPPORTED_DELIVERABILITY_MESSAGE_LOCALES } from "../../src";
import { DELIVERABILITY_RULES } from "../../src/internal";
import {
  formatDeliverabilityMessage,
  getDeliverabilityMessages,
} from "../../src/deliverability/messages";

const localeModules = import.meta.glob<{ default: typeof en }>(
  "../../src/deliverability/messages/*.ts",
  { eager: true },
);
const discoveredLocales = Object.entries(localeModules).filter(
  ([path]) => !path.endsWith("/index.ts"),
);
const localeCodes = discoveredLocales.map(
  ([path]) => path.match(/\/([^/]+)\.ts$/)![1],
);

describe("deliverability messages", () => {
  it("checks every discovered locale for keys and placeholders", () => {
    for (const [path, module] of discoveredLocales) {
      expect(messageMapParityErrors(en, module.default), path).toEqual([]);
      for (const rule of DELIVERABILITY_RULES) {
        expect(module.default, path).toHaveProperty(rule.meta.id);
      }
    }
  });
  it("has key and placeholder parity between English and German", () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(messageParityErrors(en[key], de[key]), key).toEqual([]);
    }
  });

  it("has a message for every registered rule", () => {
    for (const rule of DELIVERABILITY_RULES) {
      expect(Object.keys(en)).toContain(rule.meta.id);
      expect(Object.keys(de)).toContain(rule.meta.id);
    }
  });

  it("resolves regional German and unknown locales", () => {
    expect(getDeliverabilityMessages("de-AT")).toBe(de);
    expect(getDeliverabilityMessages("xx")).toBe(en);
    expect(SUPPORTED_DELIVERABILITY_MESSAGE_LOCALES.sort()).toEqual(
      localeCodes.sort(),
    );
  });

  it("interpolates params and preserves missing tokens", () => {
    expect(
      formatDeliverabilityMessage("en", "deliverability.ip-address-url", {
        host: "203.0.113.7",
      }),
    ).toEqual({
      message:
        "This link leads to a number (203.0.113.7) instead of a website name, which spam filters distrust.",
      suggestion: "Use the address with the website's name.",
    });
    expect(
      formatDeliverabilityMessage(
        "de",
        "deliverability.link-text-domain-mismatch",
        { textHost: "example.com" },
      ).message,
    ).toContain("{linkHost}");
  });

  it("uses the singular English form for one text character", () => {
    expect(
      formatDeliverabilityMessage("en", "deliverability.low-text", {
        count: 1,
        min: 200,
      }).message,
    ).toBe(
      "This email has images but only 1 character of text (under 200). Some spam filters score image-heavy emails with little text, and readers who block images see almost nothing.",
    );
  });
});
