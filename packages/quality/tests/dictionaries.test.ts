import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import en from "../src/accessibility/dictionaries/en";
import {
  getDictionary,
  normalizeForMatch,
  SUPPORTED_DICTIONARY_LOCALES,
} from "../src/accessibility/dictionaries";

const dictionaries = import.meta.glob<{ default: typeof en }>(
  "../src/accessibility/dictionaries/*.ts",
  { eager: true },
);
const locales = Object.entries(dictionaries)
  .filter(([path]) => !path.endsWith("/index.ts"))
  .map(([path, module]) => ({
    code: path.match(/\/([^/]+)\.ts$/)![1],
    dictionary: module.default,
  }));

describe("normalizeForMatch with Turkish dotted capital I", () => {
  // Outside a Turkish runtime locale, "İ".toLowerCase() is "i" plus a
  // combining dot (U+0307), which never equals a dictionary entry.
  it("folds İ to a plain i", () => {
    expect(normalizeForMatch("İLERİ")).toBe("ileri");
    expect(normalizeForMatch("SİPARİŞ VER")).toBe("sipariş ver");
  });

  it("leaves ASCII I as i for English text", () => {
    expect(normalizeForMatch("CLICK HERE")).toBe("click here");
  });
});

describe("linked-image action hints", () => {
  // a11y.img-linked-no-context compares single alt-text tokens against this
  // list, so a hint with a space or punctuation can never match.
  const dictionaries = import.meta.glob<{
    default: { linkedImageActionHints: string[] };
  }>("../src/accessibility/dictionaries/*.ts", { eager: true });
  for (const [path, mod] of Object.entries(dictionaries)) {
    if (path.endsWith("/index.ts")) continue;
    it(`${path.split("/").at(-1)} has only single-token hints`, () => {
      const multiToken = mod.default.linkedImageActionHints.filter(
        (hint) => hint.split(/[^\p{L}\p{N}]+/u).filter(Boolean).length !== 1,
      );
      expect(multiToken).toEqual([]);
    });
  }
});

describe("dictionaries", () => {
  it("includes Romanian click-here variants in both vague-text lists", () => {
    const dict = getDictionary("ro");
    for (const phrase of [
      "fă clic aici",
      "faceți clic aici",
      "apasă aici",
      "apăsați aici",
    ]) {
      expect(dict.vagueLinkText).toContain(phrase);
      expect(dict.vagueButtonLabels).toContain(phrase);
    }
  });

  it("excludes cross-locale word collisions", () => {
    const dict = getDictionary("en");
    for (const phrase of ["al", "git", "kup"]) {
      expect(dict.linkedImageActionHints).not.toContain(phrase);
    }
    for (const phrase of ["git", "tak", "nie", "da", "nu"]) {
      expect(dict.vagueButtonLabels).not.toContain(phrase);
    }
  });
  it("discovers all four new dictionaries", () => {
    for (const code of ["pl", "ro", "ru", "tr"]) {
      expect(locales.map((entry) => entry.code)).toContain(code);
    }
  });
  it("every discovered dictionary has the English keys and lowercase phrases", () => {
    for (const { code, dictionary } of locales) {
      expect(Object.keys(dictionary).sort(), code).toEqual(
        Object.keys(en).sort(),
      );
      for (const key of Object.keys(en) as Array<keyof typeof en>) {
        expect(dictionary[key].length, `${code}.${key}`).toBeGreaterThan(0);
        for (const phrase of dictionary[key]) {
          expect(phrase, `${code}.${key}`).toBe(phrase.toLocaleLowerCase(code));
          expect(phrase.trim(), `${code}.${key}`).toBe(phrase);
        }
      }
    }
  });

  it("returns the union regardless of unknown locale (no crash, full coverage)", () => {
    const dict = getDictionary("xx");
    // Includes English phrases
    expect(dict.vagueLinkText).toContain("click here");
    // And every other registered locale's phrases
    expect(dict.vagueLinkText).toContain("hier klicken");
  });

  it("returns the same union regardless of locale argument", () => {
    expect(getDictionary("de-AT")).toBe(getDictionary("de"));
    expect(getDictionary("en")).toBe(getDictionary("xx"));
  });

  it("unions every registered locale so cross-language CTAs match anywhere", () => {
    const dict = getDictionary("de");
    // German phrase
    expect(dict.vagueLinkText).toContain("hier klicken");
    // English phrase — flags an English CTA in a German-locale template
    expect(dict.vagueLinkText).toContain("click here");
    expect(dict.vagueLinkText).toContain("read more");
  });

  it("does not duplicate phrases when locale is already English", () => {
    const dict = getDictionary("en");
    const counts: Record<string, number> = {};
    for (const phrase of dict.vagueLinkText) {
      counts[phrase] = (counts[phrase] ?? 0) + 1;
    }
    for (const c of Object.values(counts)) expect(c).toBe(1);
  });

  it("exports the supported locale list", () => {
    expect(SUPPORTED_DICTIONARY_LOCALES.sort()).toEqual(
      locales.map(({ code }) => code).sort(),
    );
  });

  it("each locale has non-empty phrase arrays", () => {
    for (const { dictionary: locale } of locales) {
      expect(locale.vagueLinkText.length).toBeGreaterThan(0);
      expect(locale.vagueButtonLabels.length).toBeGreaterThan(0);
    }
  });

  it("auto-discovers every locale file in dictionaries/ (no static import list)", () => {
    const dir = resolve(
      dirname(fileURLToPath(import.meta.url)),
      "../src/accessibility/dictionaries",
    );
    const onDisk = readdirSync(dir)
      .filter((f) => f.endsWith(".ts") && f !== "index.ts")
      .map((f) => f.replace(/\.ts$/, ""))
      .sort();
    expect(SUPPORTED_DICTIONARY_LOCALES.slice().sort()).toEqual(onDisk);
  });
});
