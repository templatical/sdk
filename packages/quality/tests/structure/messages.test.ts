import { describe, expect, it } from "vitest";
import en from "../../src/structure/messages/en";
import de from "../../src/structure/messages/de";
import {
  formatStructureMessage,
  getStructureMessages,
  SUPPORTED_STRUCTURE_MESSAGE_LOCALES,
} from "../../src/structure/messages";
import { STRUCTURE_RULES } from "../../src/internal";
import {
  messageMapParityErrors,
  messageParityErrors,
} from "../helpers/messageParity";

const localeModules = import.meta.glob<{ default: typeof en }>(
  "../../src/structure/messages/*.ts",
  { eager: true },
);
const discoveredLocales = Object.entries(localeModules).filter(
  ([path]) => !path.endsWith("/index.ts"),
);
const localeCodes = discoveredLocales.map(
  ([path]) => path.match(/\/([^/]+)\.ts$/)![1],
);

describe("structure rule messages", () => {
  it("checks every discovered locale for keys and placeholders", () => {
    for (const [path, module] of discoveredLocales) {
      expect(messageMapParityErrors(en, module.default), path).toEqual([]);
      for (const rule of STRUCTURE_RULES) {
        const ids = rule.meta.messageVariants?.map(
          (variant) => `${rule.meta.id}.${variant}`,
        ) ?? [rule.meta.id];
        for (const id of ids) expect(module.default, path).toHaveProperty([id]);
      }
    }
  });
  it("en and de share the same key set", () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it("every registered structure rule has an en + de message per variant", () => {
    for (const rule of STRUCTURE_RULES) {
      const ids = rule.meta.messageVariants?.map(
        (variant) => `${rule.meta.id}.${variant}`,
      ) ?? [rule.meta.id];
      for (const id of ids) {
        expect(en).toHaveProperty([id]);
        expect(de).toHaveProperty([id]);
      }
    }
  });

  it("has no message for a rule or variant that doesn't exist", () => {
    const expected = STRUCTURE_RULES.flatMap(
      (rule) =>
        rule.meta.messageVariants?.map(
          (variant) => `${rule.meta.id}.${variant}`,
        ) ?? [rule.meta.id],
    ).sort();
    expect(Object.keys(en).sort()).toEqual(expected);
  });

  it("placeholders match between locales for every key", () => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(messageParityErrors(en[key], de[key]), key).toEqual([]);
    }
  });

  it("falls back to en for unsupported locales", () => {
    expect(getStructureMessages("xx")).toBe(en);
  });

  it("strips region for matching", () => {
    expect(getStructureMessages("de-AT")).toBe(de);
  });

  it("interpolates {name} placeholders", () => {
    const out = formatStructureMessage("en", "structure.duplicate-block-id", {
      count: 3,
    });
    expect(out).toEqual({
      message: "The same block id is used 3 times, so the editor can't tell the blocks apart.",
      suggestion: "Ask your technical team to give each block its own id.",
    });
  });

  it("uses the singular English form for one duplicate id", () => {
    expect(
      formatStructureMessage("en", "structure.duplicate-block-id", { count: 1 })
        .message,
    ).toBe("The same block id is used 1 time, so the editor can't tell the blocks apart.");
  });

  it("keeps the German -mal wording for one and three duplicates", () => {
    expect(
      formatStructureMessage("de", "structure.duplicate-block-id", { count: 1 })
        .message,
    ).toBe("Dieselbe Block-ID kommt 1-mal vor, deshalb kann der Editor die Blöcke nicht unterscheiden.");
    expect(
      formatStructureMessage("de", "structure.duplicate-block-id", { count: 3 })
        .message,
    ).toBe("Dieselbe Block-ID kommt 3-mal vor, deshalb kann der Editor die Blöcke nicht unterscheiden.");
  });

  it("uses the German template when locale=de", () => {
    const out = formatStructureMessage("de", "structure.empty-section");
    expect(out.message).toContain("Abschnitt");
  });

  it("exports the supported locale list", () => {
    expect(SUPPORTED_STRUCTURE_MESSAGE_LOCALES.sort()).toEqual(
      localeCodes.sort(),
    );
  });
});
