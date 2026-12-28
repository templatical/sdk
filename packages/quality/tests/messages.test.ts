import { describe, expect, it } from "vitest";
import en from "../src/accessibility/messages/en";
import de from "../src/accessibility/messages/de";
import {
  formatMessage,
  getMessages,
  SUPPORTED_MESSAGE_LOCALES,
} from "../src/accessibility/messages";
import { ACCESSIBILITY_RULES } from "../src/internal";
import type { PluralString } from "@templatical/types";
import { formatMessagePair } from "../src/format-message";
import {
  messageMapParityErrors,
  messageParityErrors,
} from "./helpers/messageParity";
import structureEn from "../src/structure/messages/en";
import structureDe from "../src/structure/messages/de";
import deliverabilityEn from "../src/deliverability/messages/en";
import deliverabilityDe from "../src/deliverability/messages/de";

const localeModules = import.meta.glob<{ default: typeof en }>(
  "../src/accessibility/messages/*.ts",
  { eager: true },
);
const discoveredLocales = Object.entries(localeModules).filter(
  ([path]) => !path.endsWith("/index.ts"),
);
const localeCodes = discoveredLocales.map(
  ([path]) => path.match(/\/([^/]+)\.ts$/)![1],
);

describe("quality plural message parity", () => {
  it("leaves inherited object property names as unknown placeholders in strings", () => {
    expect(
      formatMessagePair(
        { message: "{toString} {name}", suggestion: "{constructor}" },
        { name: "Ada" },
      ),
    ).toEqual({ message: "{toString} Ada", suggestion: "{constructor}" });
  });

  it("keeps the real structure and deliverability forms aligned", () => {
    expect(
      messageParityErrors(
        structureEn["structure.duplicate-block-id"],
        structureDe["structure.duplicate-block-id"],
      ),
    ).toEqual([]);
    expect(
      messageParityErrors(
        deliverabilityEn["deliverability.low-text"],
        deliverabilityDe["deliverability.low-text"],
      ),
    ).toEqual([]);
  });
  it("accepts extra few and many forms with other placeholders", () => {
    expect(
      messageParityErrors(
        {
          message: { one: "{count} item", other: "{count} items" },
          suggestion: "",
        },
        {
          message: {
            one: "{count} plik",
            few: "{count} pliki",
            many: "{count} plików",
            other: "{count} pliku",
          },
          suggestion: "",
        },
      ),
    ).toEqual([]);
  });
  it("rejects an unrelated extra form", () => {
    expect(
      messageParityErrors(
        {
          message: { one: "{count} item", other: "{count} items" },
          suggestion: "",
        },
        {
          message: {
            one: "{count} plik",
            other: "{count} pliku",
            unexpected: "extra",
          } as PluralString,
          suggestion: "",
        },
      ),
    ).toEqual(["message"]);
  });
  it("formats a plural suggestion using the lint locale", () => {
    expect(
      formatMessagePair(
        {
          message: "Check",
          suggestion: {
            one: "{count} Datei",
            few: "{count} Dateien",
            other: "{count} Dateien",
          },
        },
        { count: 2 },
        "ro",
      ),
    ).toEqual({ message: "Check", suggestion: "2 Dateien" });
  });
});

describe("rule messages", () => {
  it("checks every discovered locale for keys and placeholders", () => {
    for (const [path, module] of discoveredLocales) {
      expect(messageMapParityErrors(en, module.default), path).toEqual([]);
      for (const rule of ACCESSIBILITY_RULES) {
        expect(module.default, path).toHaveProperty(rule.meta.id);
      }
    }
  });
  it("en and de share the same key set", () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it("every registered rule has an en + de message", () => {
    for (const rule of ACCESSIBILITY_RULES) {
      expect(en).toHaveProperty(rule.meta.id);
      expect(de).toHaveProperty(rule.meta.id);
    }
  });

  it("placeholders match between locales for every key", () => {
    const placeholders = (s: { message: string; suggestion: string }) =>
      Array.from((s.message + " " + s.suggestion).matchAll(/\{(\w+)\}/g))
        .map((m) => m[1])
        .sort();
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(placeholders(de[key])).toEqual(placeholders(en[key]));
    }
  });

  it("falls back to en for unsupported locales", () => {
    expect(getMessages("xx")).toBe(en);
  });

  it("strips region for matching", () => {
    expect(getMessages("de-AT")).toBe(de);
  });

  it("interpolates {name} placeholders", () => {
    const out = formatMessage("en", "a11y.img-alt-too-long", {
      length: 200,
      max: 125,
    });
    expect(out).toEqual({
      message: "Alt text is 200 characters.",
      suggestion: "Keep alt text under 125 characters.",
    });
  });

  it("uses the German template when locale=de", () => {
    const out = formatMessage("de", "a11y.img-missing-alt");
    expect(out.message).toContain("Alt-Text");
  });

  it("leaves unknown placeholders intact", () => {
    const out = formatMessage("en", "a11y.img-alt-too-long", { length: 200 });
    expect(out.suggestion).toContain("{max}");
  });

  it("exports the supported locale list", () => {
    expect(SUPPORTED_MESSAGE_LOCALES.sort()).toEqual(localeCodes.sort());
  });
});
