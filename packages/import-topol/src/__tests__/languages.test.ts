import { describe, expect, it } from "vitest";
import { sourceHash } from "@templatical/types";
import { convertTopolTemplate } from "../index";
import { multilingual } from "./fixtures/multilingual";

function converted(
  source = multilingual,
  options?: { defaultLocale?: string },
) {
  const result = convertTopolTemplate(source, options);
  const section = result.content.blocks[0];
  if (section.type !== "section") throw new Error("Expected section");
  return { ...result, blocks: section.children[0] };
}
describe("Topol languages", () => {
  it("uses the primary entry before defaultLocale", () => {
    const source = structuredClone(multilingual);
    source.langs.reverse();
    expect(
      converted(source, { defaultLocale: "fr" }).content.settings.locale,
    ).toBe("en-US");
  });
  it("uses the first entry without a primary", () => {
    const source = structuredClone(multilingual);
    source.langs[0].primary = false;
    source.langs.reverse();
    expect(converted(source).content.settings.locale).toBe("de");
  });
  it("uses defaultLocale without source languages", () => {
    expect(
      convertTopolTemplate(
        { tagName: "mj-global-style" },
        { defaultLocale: "de" },
      ).content.settings.locale,
    ).toBe("de");
  });
  it.each([
    [
      undefined,
      "{{lang}}",
      "en",
      [
        'Ignored defaultLocale "{{lang}}": unsupported language tag. Used "en".',
      ],
    ],
    ["{{lang}}", "de_DE", "de-DE", []],
    [
      "{{lang}}",
      "not a tag",
      "en",
      [
        'Ignored defaultLocale "not a tag": unsupported language tag. Used "en".',
      ],
    ],
  ])(
    "uses a valid fallback when the primary language is %s and defaultLocale is %s",
    (primary, defaultLocale, locale, ignored) => {
      const { content, report } = convertTopolTemplate(
        {
          tagName: "mj-global-style",
          ...(primary ? { langs: [{ key: primary, primary: true }] } : {}),
        } as never,
        { defaultLocale },
      );
      expect(content.settings.locale).toBe(locale);
      expect(
        report.warnings.filter((warning) => warning.startsWith("Ignored ")),
      ).toEqual(ignored);
    },
  );
  it.each([
    [0, "content", "Hello", "Hallo"],
    [1, "content", "<p>Welcome</p>", "<p>Willkommen</p>"],
    [2, "text", "Shop", "Kaufen"],
    [3, "alt", "Photo", "Foto"],
  ])(
    "maps uid for block %s %s with the imported source hash",
    (index, path, base, value) => {
      const { blocks, content } = converted();
      expect(blocks[Number(index)].l10n?.de.text?.[path]).toEqual({
        value,
        sourceHash: sourceHash(String(base)),
      });
      expect(content.settings.locales).toEqual(["de"]);
      expect(blocks[Number(index)].id).not.toBe(
        ["heading", "paragraph", "button", "image"][Number(index)],
      );
    },
  );
  it("maps href and src overrides", () => {
    const { blocks } = converted();
    expect(blocks[2].l10n?.de.set).toEqual({ url: "https://example.com/de" });
    expect(blocks[3].l10n?.de.set).toEqual({
      src: "https://example.com/de.png",
      linkUrl: "https://example.com/de",
    });
  });
  it("maps default and translated preview text", () => {
    const { content } = converted();
    expect(content.settings.preheaderText).toBe("News");
    expect(content.settings.l10n?.de.text?.preheaderText).toEqual({
      value: "Neuigkeiten",
      sourceHash: sourceHash("News"),
    });
  });
  it("warns about mj-subject", () => {
    const source = structuredClone(multilingual) as any;
    source.langs[1].translations["mj-subject"] = { content: "Subject" };
    expect(converted(source).report.warnings.join(" ")).toMatch(
      /de.*mj-subject/,
    );
  });
  it.each(["empty", "fallback"])(
    "warns about the untranslated %s uid",
    (uid) => {
      const source = structuredClone(multilingual) as any;
      source.langs[1].translations[uid] = { content: "Dropped" };
      expect(converted(source).report.warnings.join(" ")).toMatch(
        new RegExp(`de.*${uid}.*(null|HTML fallback)`),
      );
    },
  );
  it("normalizes underscores and drops unsupported language tags", () => {
    const source = structuredClone(multilingual) as any;
    source.langs[1].key = "es_ES";
    source.langs.push(
      { key: "custom-code", translations: {} },
      { key: "x-custom", translations: {} },
    );
    const { content, report } = converted(source);
    expect(content.settings.locales).toEqual(["es-ES"]);
    expect(report.warnings.join(" ")).toMatch(
      /custom-code.*unsupported language tag/,
    );
    expect(report.warnings.join(" ")).toMatch(
      /x-custom.*unsupported language tag/,
    );
  });
  it("keeps a declared version with no translated fields", () => {
    const source = structuredClone(multilingual);
    source.langs[1].translations = {};
    expect(converted(source).content.settings.locales).toEqual(["de"]);
  });
  it("applies a fallback locale onto the base when the primary key is unusable", () => {
    const source = structuredClone(multilingual);
    source.langs[0].key = "custom-code";
    source.langs.splice(1, 0, {
      key: "fr",
      translations: {
        heading: { content: "<h2>Bonjour</h2>" },
        paragraph: { content: "<p>Bienvenue</p>" },
        button: {
          content: "Acheter",
          attributes: { href: "https://example.com/fr" },
        },
        image: {
          attributes: {
            alt: "Photo FR",
            href: "https://example.com/fr",
            src: "https://example.com/fr.png",
          },
        },
        "mj-preview": { content: "Nouvelles" },
      },
    });
    const { blocks, content, report } = converted(source, {
      defaultLocale: "de",
    });
    expect(content.settings.locale).toBe("de");
    expect(content.settings.preheaderText).toBe("Neuigkeiten");
    expect(content.settings.locales).toEqual(["fr"]);
    expect(blocks[0]).toMatchObject({ type: "title", content: "Hallo" });
    expect(blocks[1]).toMatchObject({
      type: "paragraph",
      content: "<p>Willkommen</p>",
    });
    expect(blocks[2]).toMatchObject({
      type: "button",
      text: "Kaufen",
      url: "https://example.com/de",
    });
    expect(blocks[3]).toMatchObject({
      type: "image",
      alt: "Foto",
      src: "https://example.com/de.png",
      linkUrl: "https://example.com/de",
    });
    expect(blocks[0].l10n?.de).toBeUndefined();
    expect(blocks[0].l10n?.fr.text?.content).toEqual({
      value: "Bonjour",
      sourceHash: sourceHash("Hallo"),
    });
    expect(blocks[1].l10n?.fr.text?.content).toEqual({
      value: "<p>Bienvenue</p>",
      sourceHash: sourceHash("<p>Willkommen</p>"),
    });
    expect(blocks[2].l10n?.fr.text?.text).toEqual({
      value: "Acheter",
      sourceHash: sourceHash("Kaufen"),
    });
    expect(blocks[2].l10n?.fr.set).toEqual({ url: "https://example.com/fr" });
    expect(blocks[3].l10n?.fr.text?.alt).toEqual({
      value: "Photo FR",
      sourceHash: sourceHash("Foto"),
    });
    expect(blocks[3].l10n?.fr.set).toEqual({
      src: "https://example.com/fr.png",
      linkUrl: "https://example.com/fr",
    });
    expect(content.settings.l10n?.fr.text?.preheaderText).toEqual({
      value: "Nouvelles",
      sourceHash: sourceHash("Neuigkeiten"),
    });
    expect(report.warnings.join(" ")).toMatch(
      /custom-code.*unsupported language tag/,
    );
  });
  it("hashes translations against the final repeated fallback-locale base", () => {
    const source = structuredClone(multilingual);
    const invalidPrimary = source.langs[0];
    invalidPrimary.key = "custom-code";
    source.langs = [
      invalidPrimary,
      { key: "de", translations: { heading: { content: "<h2>Erste</h2>" } } },
      { key: "fr", translations: { heading: { content: "<h2>Bonjour</h2>" } } },
      { key: "de", translations: { heading: { content: "<h2>Letzte</h2>" } } },
    ];
    const { blocks, content } = converted(source, { defaultLocale: "de" });
    expect(content.settings.locale).toBe("de");
    expect(blocks[0]).toMatchObject({ type: "title", content: "Letzte" });
    expect(blocks[0].l10n?.fr.text?.content).toEqual({
      value: "Bonjour",
      sourceHash: "4ab3559b",
    });
  });
  it("warns when a translation has no field to land on", () => {
    const source = structuredClone(multilingual) as any;
    source.langs[1].translations["mj-preview"] = {};
    source.children[0].children[0].children[0].children.push({
      tagName: "mj-spacer",
      uid: "gap",
      attributes: { height: "8px" },
    });
    source.langs[1].translations.gap = { content: "nope" };
    source.langs[1].translations.image.attributes.title = "Caption";
    source.langs[1].translations.image.attributes.width = 12;
    const { content, report } = converted(source);
    expect(content.settings.preheaderText).toBe("News");
    expect(content.settings.l10n?.de.text?.preheaderText).toBeUndefined();
    expect(report.warnings).toEqual([
      'Dropped language "de" attribute "title" for uid "image": no language mapping for this format.',
      'Dropped language "de" content for uid "gap": no language mapping for this format.',
    ]);
  });
});
