import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
  createImageBlock,
  createMenuBlock,
  createCustomBlock,
  sourceHash,
  type CustomBlockDefinition,
} from "@templatical/types";
import { isLintFullyDisabled, lintTemplate } from "../../src";
import { LOCALIZATION_RULES } from "../../src/internal";
import { expectLinear } from "../helpers/expectLinear";

function template() {
  const content = createDefaultTemplateContent();
  content.settings.locale = "en";
  content.settings.locales = ["de"];
  return content;
}

const localization = (content: ReturnType<typeof template>, options = {}) =>
  lintTemplate(content, { contentLocale: "de", ...options }).filter((issue) =>
    issue.ruleId.startsWith("localization."),
  );

// The two linear-growth tests lint a paragraph at two sizes, cheapest of five
// rounds each; CI's coverage run needs more than the default 5 s for that.
describe("localization rules", () => {
  it("compares many unclosed built-in openers linearly", () => {
    const value = "{{".repeat(90_000);
    const content = template();
    content.blocks = [
      createParagraphBlock({
        id: "copy",
        content: value,
        l10n: {
          de: { text: { content: { value, sourceHash: sourceHash(value) } } },
        },
      }),
    ];
    expect(localization(content)).toEqual([]);
    expectLinear((n) => {
      const value = "{{".repeat(n);
      const content = template();
      content.blocks = [
        createParagraphBlock({
          id: "copy",
          content: value,
          l10n: {
            de: {
              text: { content: { value, sourceHash: sourceHash(value) } },
            },
          },
        }),
      ];
      return () => localization(content);
    }, 1_000);
  }, 30_000);
  it("compares complete tags followed by unclosed openers linearly", () => {
    const value = "{{x}}".repeat(20_000) + "{{".repeat(90_000);
    const content = template();
    content.blocks = [
      createParagraphBlock({
        id: "copy",
        content: value,
        l10n: {
          de: { text: { content: { value, sourceHash: sourceHash(value) } } },
        },
      }),
    ];
    expect(localization(content)).toEqual([]);
    expectLinear((n) => {
      const value = "{{x}}".repeat(n) + "{{".repeat(n * 4);
      const content = template();
      content.blocks = [
        createParagraphBlock({
          id: "copy",
          content: value,
          l10n: {
            de: {
              text: { content: { value, sourceHash: sourceHash(value) } },
            },
          },
        }),
      ];
      return () => localization(content);
    }, 500);
  }, 30_000);
  it("reports each missing field including settings with null blockId, only in a version", () => {
    const content = template();
    content.blocks = [
      createImageBlock({
        id: "hero",
        src: "https://example.com/hero.png",
        alt: "Hero",
      }),
    ];
    content.settings.preheaderText = "Preview";
    expect(
      localization(content).map(
        ({ blockId, ruleId, category, severity, message, reference }) => ({
          blockId,
          ruleId,
          category,
          severity,
          message,
          reference,
        }),
      ),
    ).toEqual([
      {
        blockId: "hero",
        ruleId: "localization.untranslated",
        category: "localization",
        severity: "warning",
        message: "This text isn't translated yet (alt).",
        reference:
          "https://docs.templatical.com/help/languages#localization-untranslated",
      },
      {
        blockId: null,
        ruleId: "localization.untranslated",
        category: "localization",
        severity: "warning",
        message: "This text isn't translated yet (preheaderText).",
        reference:
          "https://docs.templatical.com/help/languages#localization-untranslated",
      },
    ]);
    expect(
      lintTemplate(content).filter((issue) =>
        issue.ruleId.startsWith("localization."),
      ),
    ).toEqual([]);
    expect(localization(content, { contentLocale: "en" })).toEqual([]);
  });

  it("reports stale text, with the field path and chosen message language", () => {
    const content = template();
    content.blocks = [
      createParagraphBlock({
        id: "copy",
        content: "New default",
        l10n: {
          de: {
            text: {
              content: {
                value: "Alter Text",
                sourceHash: sourceHash("Old default"),
              },
            },
          },
        },
      }),
    ];
    expect(localization(content, { messageLocale: "en" })).toMatchObject([
      {
        blockId: "copy",
        ruleId: "localization.stale",
        category: "localization",
        severity: "warning",
        message: "The original text changed after this was translated (content).",
      },
    ]);
    expect(localization(content, { messageLocale: "de" })[0].message).toBe(
      "Der Originaltext wurde nach der Übersetzung geändert (content).",
    );
    expect(localization(content, { contentLocale: "en" })).toEqual([]);
  });

  it("compares merge tags as multisets, including logic and configured syntax", () => {
    const content = template();
    content.blocks = [
      createParagraphBlock({
        id: "copy",
        content: "Hello *|FNAME|* *|FNAME|*",
        l10n: {
          de: {
            text: {
              content: {
                value: "Hallo *|FNAME|*",
                sourceHash: sourceHash("Hello *|FNAME|* *|FNAME|*"),
              },
            },
          },
        },
      }),
    ];
    expect(
      localization(content, { mergeTagSyntax: "mailchimp" }),
    ).toMatchObject([
      {
        blockId: "copy",
        ruleId: "localization.merge-tags-differ",
        category: "localization",
        severity: "error",
      },
    ]);
    expect(
      localization(content, {
        contentLocale: "en",
        mergeTagSyntax: "mailchimp",
      }),
    ).toEqual([]);
    content.blocks = [
      createParagraphBlock({
        id: "copy",
        content: "{% if user %}{{name}}{% endif %}",
        l10n: {
          de: {
            text: {
              content: {
                value: "{{name}}",
                sourceHash: sourceHash("{% if user %}{{name}}{% endif %}"),
              },
            },
          },
        },
      }),
    ];
    expect(localization(content).map((issue) => issue.ruleId)).toEqual([
      "localization.merge-tags-differ",
    ]);
    content.blocks = [
      createParagraphBlock({
        content: "Hello [[one]] [[two]]",
        l10n: {
          de: {
            text: {
              content: {
                value: "Hallo [[two]] [[one]]",
                sourceHash: sourceHash("Hello [[one]] [[two]]"),
              },
            },
          },
        },
      }),
    ];
    expect(
      localization(content, {
        mergeTagSyntax: { value: /\[\[.+?\]\]/, logic: /NEVER/ },
      }),
    ).toEqual([]);
  });

  it("lints the German projection once, keeping dictionaries unioned and messages independent", () => {
    const content = template();
    content.blocks = [
      createParagraphBlock({
        id: "link",
        content: '<a href="https://example.com">Click here</a>',
        l10n: {
          de: {
            text: {
              content: {
                value: '<a href="https://example.com">Hier klicken</a>',
                sourceHash: sourceHash(
                  '<a href="https://example.com">Click here</a>',
                ),
              },
            },
          },
        },
      }),
    ];
    const issues = lintTemplate(content, {
      contentLocale: "de",
      messageLocale: "en",
    }).filter((issue) => issue.ruleId === "a11y.link-vague-text");
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toContain("Hier klicken");
    expect(issues[0].message).not.toContain("Click here");
    expect(issues[0].message).toMatch(/link/i);
  });

  it("counts custom text definitions and skips hidden and orphaned text", () => {
    const content = template();
    const customBlocks: CustomBlockDefinition[] = [
      {
        type: "card",
        name: "Card",
        fields: [{ key: "label", type: "text", label: "Label" }],
        template: "{{ label }}",
      },
    ];
    content.blocks = [
      {
        ...createCustomBlock({
          type: "card",
          name: "Card",
          fields: [
            { key: "label", type: "text", label: "Label", default: "Hello" },
          ],
          template: "{{ label }}",
        }),
        id: "card",
      },
      createParagraphBlock({
        content: "Hidden {{tag}}",
        l10n: {
          de: {
            hidden: true,
            text: { content: { value: "Versteckt", sourceHash: "00000000" } },
          },
        },
      }),
      createMenuBlock({
        items: [],
        l10n: {
          de: {
            text: {
              "items.deleted.text": {
                value: "Verwaist",
                sourceHash: "00000000",
              },
            },
          },
        },
      }),
    ];
    expect(localization(content, { customBlocks })).toMatchObject([
      {
        blockId: "card",
        ruleId: "localization.untranslated",
        message: "This text isn't translated yet (fieldValues.label).",
      },
    ]);
  });

  it("registers configurable rules and includes localization in the disabled gate", () => {
    const content = template();
    content.blocks = [createParagraphBlock({ content: "Hello" })];
    const fiveOff = {
      a11y: false,
      structure: false,
      link: false,
      deliverability: false,
      compat: false,
    } as const;
    expect(isLintFullyDisabled(fiveOff)).toBe(false);
    expect(LOCALIZATION_RULES.map((rule) => rule.meta.id)).toEqual([
      "localization.untranslated",
      "localization.stale",
      "localization.merge-tags-differ",
    ]);
    expect(
      lintTemplate(content, { ...fiveOff, contentLocale: "de" }),
    ).toHaveLength(1);
    expect(localization(content, { localization: false })).toEqual([]);
    expect(
      localization(content, {
        rules: { "localization.untranslated": "off" },
      }),
    ).toEqual([]);
    expect(isLintFullyDisabled({ ...fiveOff, localization: false })).toBe(true);
  });

  it("rejects unknown language versions", () => {
    expect(() =>
      lintTemplate(template(), { contentLocale: "fr" }),
    ).toThrowError(expect.objectContaining({ code: "unknown_locale" }));
  });

  it("keeps slash-containing element ids in field paths and block ids intact", () => {
    const content = template();
    content.blocks = [
      createMenuBlock({
        id: "menu",
        items: [
          {
            id: "item/one",
            text: "Hello {{name}}",
            url: "https://example.com",
            openInNewTab: false,
            bold: false,
            underline: false,
          },
        ],
        l10n: {
          de: {
            text: {
              "items.item/one.text": { value: "Hallo", sourceHash: "00000000" },
            },
          },
        },
      }),
    ];
    expect(
      localization(content).map(({ blockId, ruleId, message }) => ({
        blockId,
        ruleId,
        message,
      })),
    ).toEqual([
      {
        blockId: "menu",
        ruleId: "localization.stale",
        message: "The original text changed after this was translated (items.item/one.text).",
      },
      {
        blockId: "menu",
        ruleId: "localization.merge-tags-differ",
        message:
          "The merge tags in this translation differ from the original (items.item/one.text).",
      },
    ]);
  });
});
