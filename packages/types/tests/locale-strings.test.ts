import { describe, expect, it, onTestFinished, vi } from "vitest";
import {
  applyOperations,
  applyLocaleStrings,
  createDefaultTemplateContent,
  createCustomBlock,
  createHtmlBlock,
  createImageBlock,
  createMenuBlock,
  createParagraphBlock,
  createSectionBlock,
  createTableBlock,
  createTitleBlock,
  localeCoverage,
  localeStrings,
  maskTags,
  sourceHash,
  SYNTAX_PRESETS,
  unmaskTags,
  type CustomBlockDefinition,
} from "../src";
import * as localization from "../src/localization";
import { expectLinear } from "./helpers/expectLinear";

const liquid = SYNTAX_PRESETS.liquid;
const options = { syntax: liquid, only: "all" as const };
const chip =
  '<span data-merge-tag="{{first_name}}">First <span>name</span></span>';
const logicChip = '<span data-logic-merge-tag="{% if vip %}">VIP</span>';

function fixture() {
  const content = createDefaultTemplateContent();
  content.settings.locale = "en";
  content.settings.locales = ["de"];
  content.settings.preheaderText = "Save now";
  content.blocks = [
    createParagraphBlock({ id: "p", content: "<p>Hello {{name}}</p>" }),
    createImageBlock({ id: "img", alt: "Hero" }),
    createMenuBlock({
      id: "menu",
      items: [{ id: "shop", text: "Shop", url: "https://example.com" }],
    }),
  ];
  return content;
}

function extract(content = fixture(), only: "all" | "gaps" = "all") {
  return localeStrings(content, "de", { ...options, only });
}

function values(extracted: ReturnType<typeof localeStrings>) {
  return extracted.strings.map((field) => ({
    id: field.id,
    text: field.source,
    sourceHash: field.sourceHash,
  }));
}

describe("maskTags", () => {
  it("matches the previous custom-regex loop over seeded text", () => {
    const syntax = {
      value: /%%[a-z]+%%/gi,
      logic: /\[%\s*if\s+[a-z]+\s*%\]/gi,
    };
    const reference = (text: string) => {
      const patterns = [syntax.logic, syntax.value].map(
        (pattern) =>
          new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, "") + "g"),
      );
      const tokens: string[] = [];
      let cursor = 0;
      while (cursor < text.length) {
        const matches = patterns.flatMap((pattern) => {
          pattern.lastIndex = cursor;
          let match = pattern.exec(text);
          while (match && match[0].length === 0) {
            pattern.lastIndex = match.index + 1;
            match = pattern.exec(text);
          }
          return match ? [{ index: match.index, value: match[0] }] : [];
        });
        matches.sort(
          (a, b) => a.index - b.index || a.value.length - b.value.length,
        );
        const match = matches[0];
        if (!match) break;
        tokens.push(match.value);
        cursor = match.index + match.value.length;
      }
      let result = text;
      let offset = 0;
      for (const [index, token] of tokens.entries()) {
        const start = result.indexOf(token, offset);
        const marker = `<x id="${index + 1}"/>`;
        result =
          result.slice(0, start) + marker + result.slice(start + token.length);
        offset = start + marker.length;
      }
      return { text: result, tokens };
    };
    let seed = 92381;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const chunks = [
      "x",
      " ",
      "%%name%%",
      "%%VIP%%",
      "[% if vip %]",
      "%%unfinished",
      "[% nope %]",
      "%%a%%%%b%%",
    ];
    for (let sample = 0; sample < 150; sample++) {
      const text = Array.from(
        { length: 2 + Math.floor(random() * 35) },
        () => chunks[Math.floor(random() * chunks.length)],
      ).join("");
      expect(maskTags(text, syntax, "text")).toEqual(reference(text));
    }
  });

  it("does not re-execute an exhausted custom pattern for every value tag", () => {
    const syntax = { value: /%%[a-z]+%%/g, logic: /\[%\s*if\s+[a-z]+\s*%\]/g };
    const original = RegExp.prototype.exec;
    const calls = (count: number) => {
      let logic = 0;
      let value = 0;
      const spy = vi
        .spyOn(RegExp.prototype, "exec")
        .mockImplementation(function (this: RegExp, text: string) {
          if (this.source === syntax.logic.source) logic++;
          if (this.source === syntax.value.source) value++;
          return original.call(this, text);
        });
      try {
        expect(
          maskTags("%%name%% ".repeat(count), syntax, "text").tokens,
        ).toHaveLength(count);
      } finally {
        spy.mockRestore();
      }
      return { logic, value };
    };
    const small = calls(50);
    const large = calls(200);
    expect(small.logic).toBeLessThanOrEqual(2);
    expect(large.logic).toBeLessThanOrEqual(2);
    expect(large.value).toBeLessThanOrEqual(small.value * 4 + 1);
  });

  it("skips a zero-length custom match and finds a later logic tag", () => {
    const syntax = { value: /\[\[\w+\]\]/g, logic: /^|<if>/g };

    expect(maskTags("Hi <if> [[name]]!", syntax, "text")).toEqual({
      text: 'Hi <x id="1"/> <x id="2"/>!',
      tokens: ["<if>", "[[name]]"],
    });
  });

  it.each(["gu", "gv"])(
    "advances past an empty match before an emoji with the %s flags",
    (flags) => {
      const syntax = {
        value: /\[\[\w+\]\]/g,
        logic: new RegExp("(?=😀)|<if>", flags),
      };
      const original = RegExp.prototype.exec;
      let calls = 0;
      const spy = vi
        .spyOn(RegExp.prototype, "exec")
        .mockImplementation(function (this: RegExp, text: string) {
          if (this.source === syntax.logic.source && ++calls > 10)
            throw new Error("empty Unicode match did not advance");
          return original.call(this, text);
        });
      try {
        expect(maskTags("😀<if> [[name]]", syntax, "text")).toEqual({
          text: '😀<x id="1"/> <x id="2"/>',
          tokens: ["<if>", "[[name]]"],
        });
      } finally {
        spy.mockRestore();
      }
    },
  );

  it("ends the scan after an empty Unicode match at the end of the text", () => {
    const syntax = { value: /\[\[\w+\]\]/g, logic: /<if>|$/gu };
    expect(maskTags("Hi <if> [[name]]", syntax, "text")).toEqual({
      text: 'Hi <x id="1"/> <x id="2"/>',
      tokens: ["<if>", "[[name]]"],
    });
  });

  it("masks many unclosed built-in openers linearly", () => {
    const text = "{{".repeat(90_000);
    expect(maskTags(text, liquid, "text")).toEqual({ text, tokens: [] });
    expectLinear((n) => {
      const value = "{{".repeat(n);
      return () => maskTags(value, liquid, "text");
    }, 5_000);
  });
  it("masks unclosed openers from a spread preset linearly", () => {
    const syntax = { ...liquid, opener: "<<" };
    const text = "{{".repeat(90_000);
    expect(maskTags(text, syntax, "text")).toEqual({ text, tokens: [] });
    expectLinear((n) => {
      const value = "{{".repeat(n);
      return () => maskTags(value, syntax, "text");
    }, 5_000);
  });
  it("masks many complete tags followed by unclosed openers linearly", () => {
    const text = "{{x}}".repeat(20_000) + "{{".repeat(90_000);
    expect(maskTags(text, liquid, "text").tokens).toHaveLength(20_000);
    expectLinear((n) => {
      const value = "{{x}}".repeat(n) + "{{".repeat(n * 4);
      return () => maskTags(value, liquid, "text");
    }, 500);
  });
  it("masks overlapping candidates and unclosed openers linearly", () => {
    expect(
      maskTags("{{#if x}}}{{#if y}}}", SYNTAX_PRESETS.handlebars, "text"),
    ).toEqual({
      text: '<x id="1"/>}<x id="2"/>}',
      tokens: ["{{#if x}}", "{{#if y}}"],
    });
    const text = "{{#if x}}}".repeat(20_000) + "{{".repeat(60_000);
    expect(
      maskTags(text, SYNTAX_PRESETS.handlebars, "text").tokens,
    ).toHaveLength(20_000);
    expectLinear((n) => {
      const value = "{{#if x}}}".repeat(n) + "{{".repeat(n * 3);
      return () => maskTags(value, SYNTAX_PRESETS.handlebars, "text");
    }, 500);
  });
  it("masks chips whole and raw tags in document order, preserving original bytes", () => {
    const html = `<p>{{before}} Hi ${chip}, {{ city }} and {{first_name}}</p>`;
    const masked = maskTags(html, liquid, "html");
    expect(masked).toEqual({
      text: '<p><x id="1"/> Hi <x id="2"/>, <x id="3"/> and <x id="4"/></p>',
      tokens: ["{{before}}", chip, "{{ city }}", "{{first_name}}"],
    });
    expect(
      unmaskTags(
        '<p><x id="4"/> und <x id="2"/>, <x id="3"/> <x id="1"/></p>',
        masked.tokens,
      ),
    ).toBe(`<p>{{first_name}} und ${chip}, {{ city }} {{before}}</p>`);
  });

  it("masks logic chips whole", () => {
    expect(maskTags(`${logicChip}Hello {% endif %}`, liquid, "html")).toEqual({
      text: '<x id="1"/>Hello <x id="2"/>',
      tokens: [logicChip, "{% endif %}"],
    });
  });

  it.each([
    [
      "handlebars",
      "{{#if vip}}{{{name}}}{{/if}}",
      ["{{#if vip}}", "{{{name}}}", "{{/if}}"],
    ],
    [
      "mailchimp",
      "*|IF:VIP|**|NAME|**|END:IF|*",
      ["*|IF:VIP|*", "*|NAME|*", "*|END:IF|*"],
    ],
    [
      "ampscript",
      "%%[ if vip then ]%%%%=name=%%%%[ endif ]%%",
      ["%%[ if vip then ]%%", "%%=name=%%", "%%[ endif ]%%"],
    ],
  ] as const)(
    "masks the %s syntax without overlapping value and logic matches",
    (preset, text, tokens) => {
      expect(maskTags(text, SYNTAX_PRESETS[preset], "text")).toEqual({
        text: '<x id="1"/><x id="2"/><x id="3"/>',
        tokens: [...tokens],
      });
    },
  );

  it("uses global regex copies without changing caller lastIndex", () => {
    const syntax = { value: /\{\{.+?\}\}/, logic: /\{%.*?%\}/g };
    syntax.logic.lastIndex = 8;
    expect(maskTags("{{a}} {% if a %} {{b}}", syntax, "text").tokens).toEqual([
      "{{a}}",
      "{% if a %}",
      "{{b}}",
    ]);
    expect(syntax.logic.lastIndex).toBe(8);
  });

  it("uses quote-safe attribute tokens and one sequence with chips and text", () => {
    const html = `<p>{{before}} <a href="{{url}}" title='{{title}}'>${chip} {{after}}</a></p>`;
    const masked = maskTags(html, liquid, "html");
    expect(masked.text).toBe(
      '<p><x id="1"/> <a href="__x2__" title=\'__x3__\'><x id="4"/> <x id="5"/></a></p>',
    );
    expect(masked.tokens).toEqual([
      "{{before}}",
      "{{url}}",
      "{{title}}",
      chip,
      "{{after}}",
    ]);
    expect(unmaskTags(masked.text, masked.tokens)).toBe(html);
  });

  it("skips chip handling in text format", () => {
    expect(
      maskTags('<span data-merge-tag="{{name}}">Name</span>', liquid, "text"),
    ).toEqual({
      text: '<span data-merge-tag="<x id="1"/>">Name</span>',
      tokens: ["{{name}}"],
    });
  });
});

describe("unmaskTags", () => {
  it.each([
    'Hallo <x id="1"/>',
    'Hallo <x id="1"/> <x id="1"/> <x id="2"/>',
    'Hallo <x id="1"/> <x id="3"/>',
    "Hallo __x1__ __x1__ __x2__",
    'Hallo <x id="1"/> __x2__ __x3__',
    'Hallo <x id="0"/> __x2__',
  ])("refuses a missing, repeated or unknown placeholder: %s", (text) => {
    expect(unmaskTags(text, ["{{a}}", "{{b}}"])).toBeNull();
  });

  it("accepts paired, spaced and attribute placeholders in any order", () => {
    expect(
      unmaskTags('<x id="3"></x> __x1__ <x id="2" />', [
        "{{a}}",
        "{{b}}",
        "{{c}}",
      ]),
    ).toBe("{{c}} {{a}} {{b}}");
    expect(unmaskTags("Hallo", [])).toBe("Hallo");
    expect(unmaskTags('<x id="1"/>', [])).toBeNull();
  });
});

describe("localeStrings", () => {
  it("classifies gaps as missing and stale, and all as every eligible field", () => {
    const content = fixture();
    content.blocks[0].l10n = {
      de: {
        text: {
          content: {
            value: "<p>Hallo {{name}}</p>",
            sourceHash: sourceHash("<p>Hello {{name}}</p>"),
          },
        },
      },
    };
    content.blocks[1].l10n = {
      de: { text: { alt: { value: "Held", sourceHash: "old" } } },
    };
    expect(extract(content, "gaps").strings.map((s) => s.id)).toEqual([
      "img/alt",
      "menu/items.shop.text",
      "settings/preheaderText",
    ]);
    expect(extract(content).strings).toEqual([
      {
        id: "p/content",
        format: "html",
        source: '<p>Hello <x id="1"/></p>',
        sourceHash: sourceHash("<p>Hello {{name}}</p>"),
        text: '<p>Hallo <x id="1"/></p>',
      },
      {
        id: "img/alt",
        format: "text",
        source: "Hero",
        sourceHash: sourceHash("Hero"),
        text: "Held",
      },
      {
        id: "menu/items.shop.text",
        format: "text",
        source: "Shop",
        sourceHash: sourceHash("Shop"),
      },
      {
        id: "settings/preheaderText",
        format: "text",
        source: "Save now",
        sourceHash: sourceHash("Save now"),
      },
    ]);
  });

  it("keeps base text eligible when a parent override only changes its link", () => {
    const content = fixture();
    content.blocks[2].l10n = {
      de: {
        set: {
          "items.shop": {
            id: "shop",
            text: "Shop",
            url: "https://example.de",
          },
        },
      },
    };
    for (const only of ["all", "gaps"] as const)
      expect(extract(content, only).strings.map((field) => field.id)).toContain(
        "menu/items.shop.text",
      );
    const extracted = extract(content);
    const applied = applyLocaleStrings(
      content,
      "de",
      [
        {
          id: "menu/items.shop.text",
          text: "Boutique",
          sourceHash: sourceHash("Shop"),
        },
      ],
      { syntax: liquid, tokens: extracted.tokens },
    );
    expect(applied.rejected).toEqual([]);
    const result = applyOperations(content, applied.operations);
    expect(result.blocks[2].l10n?.de.text?.["items.shop.text"]?.value).toBe(
      "Boutique",
    );
    expect(result.blocks[2].l10n?.de.set?.["items.shop"]).toEqual({
      id: "shop",
      text: "Shop",
      url: "https://example.de",
    });
  });

  it("selects every eligible field for all without a coverage pass, which only gaps needs", () => {
    const coverage = vi.spyOn(localization, "localeCoverage");
    onTestFinished(() => coverage.mockRestore());
    const content = fixture();
    content.blocks[1].l10n = {
      de: { text: { alt: { value: "Held", sourceHash: "old" } } },
    };
    expect(extract(content).strings.map((s) => s.id)).toEqual([
      "p/content",
      "img/alt",
      "menu/items.shop.text",
      "settings/preheaderText",
    ]);
    expect(coverage).not.toHaveBeenCalled();
    expect(extract(content, "gaps").strings.map((s) => s.id)).toEqual([
      "p/content",
      "img/alt",
      "menu/items.shop.text",
      "settings/preheaderText",
    ]);
    expect(coverage).toHaveBeenCalledOnce();
  });

  it("filters to one block without including settings", () => {
    expect(
      localeStrings(fixture(), "de", {
        ...options,
        blockId: "img",
      }).strings.map((s) => s.id),
    ).toEqual(["img/alt"]);
  });

  it("excludes empty defaults even when stale, set overrides, hidden subtrees, dotted elements and raw HTML", () => {
    const content = fixture();
    content.blocks = [
      createParagraphBlock({
        id: "empty",
        content: "",
        l10n: {
          de: { text: { content: { value: "Alt", sourceHash: "old" } } },
        },
      }),
      createImageBlock({
        id: "set",
        alt: "Hero",
        l10n: { de: { set: { alt: "Held" } } },
      }),
      createSectionBlock({
        id: "hidden",
        l10n: { de: { hidden: true } },
        children: [[createParagraphBlock({ content: "Hidden child" })]],
      }),
      createHtmlBlock({ id: "html", content: "<p>Raw</p>" }),
      createMenuBlock({
        id: "dots",
        items: [{ id: "bad.id", text: "No", url: "https://example.com" }],
      }),
      createTableBlock({
        id: "table",
        rows: [
          { id: "bad.row", cells: [{ id: "c", content: "No" }] },
          {
            id: "r",
            cells: [
              { id: "bad.cell", content: "No" },
              { id: "c", content: "Yes" },
            ],
          },
        ],
      }),
    ];
    content.settings.l10n = { de: { set: { preheaderText: "Eigener Text" } } };
    expect(extract(content).strings.map((s) => s.id)).toEqual([
      "table/rows.r.cells.c.content",
    ]);
  });

  it("treats title content as html and custom text and textarea as text", () => {
    const definitions: CustomBlockDefinition[] = [
      {
        type: "card",
        name: "Card",
        template: "",
        fields: [
          { key: "label", label: "Label", type: "text", default: "Hello" },
          { key: "body", label: "Body", type: "textarea", default: "Body" },
        ],
      },
    ];
    const content = fixture();
    const custom = createCustomBlock(definitions[0]);
    custom.id = "card";
    content.blocks = [
      createTitleBlock({ id: "title", content: "<p>Title</p>" }),
      custom,
    ];
    expect(
      localeStrings(content, "de", { ...options, definitions }).strings.map(
        (s) => [s.id, s.format],
      ),
    ).toEqual([
      ["title/content", "html"],
      ["card/fieldValues.label", "text"],
      ["card/fieldValues.body", "text"],
      ["settings/preheaderText", "text"],
    ]);
  });

  it("exports a table cell on the html path, like a paragraph", () => {
    const html =
      'Fish &amp; Chips <strong>Bold</strong> <span data-merge-tag="{{first_name}}">First name</span>';
    const content = fixture();
    content.blocks = [
      createParagraphBlock({ id: "p", content: html }),
      createTableBlock({
        id: "t",
        rows: [{ id: "r", cells: [{ id: "c", content: html }] }],
      }),
    ];
    const extracted = extract(content);
    const [paragraph, cell] = extracted.strings;
    expect(cell).toEqual({
      id: "t/rows.r.cells.c.content",
      format: "html",
      source: 'Fish &amp; Chips <strong>Bold</strong> <x id="1"/>',
      sourceHash: sourceHash(html),
    });
    expect(cell.source).toBe(paragraph.source);
    expect(extracted.tokens["t/rows.r.cells.c.content"]).toEqual([
      '<span data-merge-tag="{{first_name}}">First name</span>',
    ]);
  });

  it("round-trips JSON with source token ids for reordered and repeated tags", () => {
    const content = fixture();
    const paragraph = createParagraphBlock({
      id: "p",
      content: '<p>{{a}} <a href="{{url}}">{{b}}</a> {{a}}</p>',
      l10n: {
        de: {
          text: {
            content: {
              value: '<p>{{b}} {{a}} <a href="{{url}}">{{a}}</a></p>',
              sourceHash: "old",
            },
          },
        },
      },
    });
    content.blocks = [paragraph];
    const file = JSON.parse(JSON.stringify(extract(content)));
    expect(file.strings[0].text).toBe(
      '<p><x id="3"/> <x id="1"/> <a href="__x2__"><x id="4"/></a></p>',
    );
    const result = applyLocaleStrings(
      content,
      "de",
      file.strings.map(
        (s: {
          id: string;
          text?: string;
          source: string;
          sourceHash: string;
        }) => ({ ...s, text: s.text ?? s.source }),
      ),
      { syntax: liquid, tokens: file.tokens },
    );
    expect(result.rejected).toEqual([]);
    expect(
      applyOperations(content, result.operations).blocks[0].l10n?.de.text
        ?.content,
    ).toEqual({
      value: paragraph.l10n!.de.text!.content.value,
      sourceHash: sourceHash(paragraph.content),
    });
  });

  it.each(["gaps", "all"] as const)(
    "exports the current source without incompatible translated text under %s",
    (only) => {
      const content = fixture();
      content.blocks[0] = createParagraphBlock({
        id: "p",
        content: "Hello {{first_name}}",
        l10n: {
          de: {
            text: {
              content: {
                value: "Hallo {{name}}",
                sourceHash: sourceHash("Hello {{name}}"),
              },
            },
          },
        },
      });
      const extracted = extract(content, only);
      expect(extracted.strings[0]).toEqual({
        id: "p/content",
        format: "html",
        source: 'Hello <x id="1"/>',
        sourceHash: sourceHash("Hello {{first_name}}"),
      });
      expect(extracted.tokens["p/content"]).toEqual(["{{first_name}}"]);
    },
  );
});

describe("applyLocaleStrings", () => {
  it("does not overwrite manual block or settings translations from a pending response", () => {
    const content = fixture();
    const extracted = JSON.parse(
      JSON.stringify(extract(content)),
    ) as ReturnType<typeof localeStrings>;
    expect(extracted.targets).toMatchObject({
      "p/content": null,
      "settings/preheaderText": null,
    });
    content.blocks[0].l10n = {
      de: {
        text: {
          content: {
            value: "<p>Bonjour {{name}}</p>",
            sourceHash: sourceHash("<p>Hello {{name}}</p>"),
          },
        },
      },
    };
    content.settings.l10n = {
      de: {
        text: {
          preheaderText: {
            value: "Promo manuelle",
            sourceHash: sourceHash("Save now"),
          },
        },
      },
    };
    const response = values(extracted)
      .filter((field) =>
        ["p/content", "settings/preheaderText", "img/alt"].includes(field.id),
      )
      .map((field) => ({
        ...field,
        text:
          field.id === "p/content"
            ? '<p>Salut <x id="1"/></p>'
            : field.id === "settings/preheaderText"
              ? "Offres"
              : "Héros",
      }));
    const applied = applyLocaleStrings(content, "de", response, {
      syntax: liquid,
      tokens: extracted.tokens,
      targets: extracted.targets,
    });
    expect(applied.rejected).toEqual([
      { id: "p/content", reason: "target_changed" },
      { id: "settings/preheaderText", reason: "target_changed" },
    ]);
    expect(applied.operations).toEqual([
      {
        op: "updateBlockLocale",
        blockId: "img",
        locale: "de",
        text: { alt: { value: "Héros", sourceHash: sourceHash("Hero") } },
        expect: { text: { alt: null } },
      },
    ]);
  });

  it("writes a table cell translation back as once-escaped HTML with its merge tag chip", () => {
    const html =
      'Fish &amp; Chips <strong>Bold</strong> <span data-merge-tag="{{first_name}}">First name</span>';
    const content = fixture();
    content.blocks = [
      createTableBlock({
        id: "t",
        rows: [{ id: "r", cells: [{ id: "c", content: html }] }],
      }),
    ];
    const extracted = JSON.parse(
      JSON.stringify(extract(content)),
    ) as ReturnType<typeof localeStrings>;
    const id = "t/rows.r.cells.c.content";
    const field = extracted.strings.find((entry) => entry.id === id)!;
    const applied = applyLocaleStrings(
      content,
      "de",
      [
        {
          id,
          text: 'Fisch &amp; Pommes <strong>Fett</strong> <x id="1"/>',
          sourceHash: field.sourceHash,
        },
      ],
      { syntax: liquid, tokens: extracted.tokens, targets: extracted.targets },
    );
    expect(applied.rejected).toEqual([]);
    expect(applied.operations).toEqual([
      {
        op: "updateBlockLocale",
        blockId: "t",
        locale: "de",
        text: {
          "rows.r.cells.c.content": {
            value:
              'Fisch &amp; Pommes <strong>Fett</strong> <span data-merge-tag="{{first_name}}">First name</span>',
            sourceHash: sourceHash(html),
          },
        },
        expect: { text: { "rows.r.cells.c.content": null } },
      },
    ]);
  });

  it("round-trips an existing target snapshot with its value and source hash", () => {
    const content = fixture();
    content.blocks[0].l10n = {
      de: {
        text: {
          content: { value: "<p>Hallo {{name}}</p>", sourceHash: "old" },
        },
      },
    };
    const extracted = JSON.parse(
      JSON.stringify(extract(content)),
    ) as ReturnType<typeof localeStrings>;
    expect(extracted.targets).toMatchObject({
      "p/content": {
        value: "<p>Hallo {{name}}</p>",
        sourceHash: "old",
      },
      "img/alt": null,
    });
  });

  it("applies an extraction's response after the default reorders its tags", () => {
    const content = fixture();
    content.blocks = [
      createParagraphBlock({
        id: "p",
        content: '<p><a href="{{url}}">{{name}}</a></p>',
      }),
    ];
    const extracted = localeStrings(content, "de", { ...options, only: "all" });
    const masked = extracted.strings[0].source;
    expect(masked).toBe('<p><a href="__x1__"><x id="2"/></a></p>');
    (content.blocks[0] as { content: string }).content =
      '<p>{{name}} <a href="{{url}}">Link</a></p>';
    const applied = applyLocaleStrings(
      content,
      "de",
      [
        {
          id: "p/content",
          text: '<p><a href="__x1__"><x id="2"/></a></p>',
          sourceHash: extracted.strings[0].sourceHash,
        },
      ],
      { syntax: liquid, tokens: extracted.tokens },
    );
    expect(applied.rejected).toEqual([]);
    expect(applied.operations).toHaveLength(1);
  });

  it("applies an extraction's response after the default swaps attribute and text tags", () => {
    const content = fixture();
    content.blocks = [
      createParagraphBlock({
        id: "p",
        content: '<p><a href="{{url}}">{{name}}</a></p>',
      }),
    ];
    const extracted = localeStrings(content, "de", { ...options, only: "all" });
    (content.blocks[0] as { content: string }).content =
      '<p>{{url}} <a href="{{name}}">Link</a></p>';
    const applied = applyLocaleStrings(
      content,
      "de",
      [
        {
          id: "p/content",
          text: '<p><a href="__x1__"><x id="2"/></a></p>',
          sourceHash: extracted.strings[0].sourceHash,
        },
      ],
      { syntax: liquid, tokens: extracted.tokens },
    );
    expect(applied.rejected).toEqual([]);
    expect(applied.operations).toHaveLength(1);
  });

  it("rejects a protected attribute term moved into a link label", () => {
    const content = fixture();
    content.blocks = [
      createParagraphBlock({
        id: "p",
        content: '<a href="Brand">Shop</a>',
      }),
    ];
    const extracted = localeStrings(content, "de", {
      ...options,
      doNotTranslate: ["Brand"],
    });
    expect(extracted.strings[0].source).toBe('<a href="__x1__">Shop</a>');
    const applied = applyLocaleStrings(
      content,
      "de",
      [
        {
          id: "p/content",
          text: '<a href="">Boutique __x1__</a>',
          sourceHash: sourceHash('<a href="Brand">Shop</a>'),
        },
      ],
      {
        syntax: liquid,
        tokens: extracted.tokens,
        doNotTranslate: ["Brand"],
      },
    );
    expect(applied.operations).toEqual([]);
    expect(applied.rejected).toEqual([
      { id: "p/content", reason: "tags_changed" },
    ]);
  });
  it.each([
    [
      "an added raw value tag",
      "<p>Hello {{name}}</p>",
      '<p>Hallo <x id="1"/> {{name}}</p>',
    ],
    [
      "an added logic tag",
      "<p>Hello {{name}}</p>",
      '<p>Hallo <x id="1"/> {% if vip %}</p>',
    ],
    [
      "an added chip",
      "<p>Hello {{name}}</p>",
      `<p>Hallo <x id="1"/> ${chip}</p>`,
    ],
    [
      "a new tag in a source with no tags",
      "<p>Hello</p>",
      "<p>Hallo {{invented}}</p>",
    ],
    [
      "a changed restored tag",
      "<p>Hello {{name}}</p>",
      '<p>{{<x id="1"/>}}</p>',
    ],
    [
      "a raw tag replaced by a chip",
      "<p>Hello {{name}}</p>",
      '<span data-merge-tag="<x id="1"/>">Name</span>',
    ],
  ])(
    "rejects %s after restoring placeholders",
    (_label, source, translated) => {
      const content = fixture();
      content.blocks = [createParagraphBlock({ id: "p", content: source })];
      const extracted = extract(content);
      const result = applyLocaleStrings(
        content,
        "de",
        [
          {
            id: "p/content",
            text: translated,
            sourceHash: sourceHash(source),
          },
        ],
        { syntax: liquid, tokens: extracted.tokens },
      );
      expect(result.operations).toEqual([]);
      expect(result.rejected).toEqual([
        { id: "p/content", reason: "tags_changed" },
      ]);
    },
  );

  it("checks restored tags with the supplied custom syntax", () => {
    const syntax = { value: /\[\[.+?\]\]/g, logic: /\[%.*?%\]/g };
    const content = fixture();
    content.blocks = [
      createParagraphBlock({ id: "p", content: "<p>Hello [[name]]</p>" }),
    ];
    const extracted = localeStrings(content, "de", { ...options, syntax });
    const result = applyLocaleStrings(
      content,
      "de",
      [
        {
          id: "p/content",
          text: '<p>Hallo <x id="1"/> [[invented]]</p>',
          sourceHash: sourceHash("<p>Hello [[name]]</p>"),
        },
      ],
      { syntax, tokens: extracted.tokens },
    );
    expect(result.operations).toEqual([]);
    expect(result.rejected).toEqual([
      { id: "p/content", reason: "tags_changed" },
    ]);
  });

  it("round-trips a block named settings separately from the translated preheader", () => {
    const content = fixture();
    content.blocks = [
      createParagraphBlock({ id: "settings", content: "<p>Hello</p>" }),
    ];
    const extracted = extract(content);
    expect(extracted.strings.map((field) => field.id)).toEqual([
      "settings/content",
      "settings/preheaderText",
    ]);
    const result = applyLocaleStrings(
      content,
      "de",
      values(extracted).map((value) => ({
        ...value,
        text: value.id === "settings/content" ? "<p>Hallo</p>" : "Jetzt sparen",
      })),
      { syntax: liquid, tokens: extracted.tokens },
    );
    expect(result.rejected).toEqual([]);
    expect(result.operations).toEqual([
      {
        op: "updateBlockLocale",
        blockId: "settings",
        locale: "de",
        text: {
          content: {
            value: "<p>Hallo</p>",
            sourceHash: sourceHash("<p>Hello</p>"),
          },
        },
        expect: { text: { content: null } },
      },
      {
        op: "updateSettingsLocale",
        locale: "de",
        text: {
          preheaderText: {
            value: "Jetzt sparen",
            sourceHash: sourceHash("Save now"),
          },
        },
        expect: { text: { preheaderText: null } },
      },
    ]);
    const applied = applyOperations(content, result.operations);
    expect(applied.blocks[0].l10n?.de.text).toEqual({
      content: {
        value: "<p>Hallo</p>",
        sourceHash: sourceHash("<p>Hello</p>"),
      },
    });
    expect(applied.settings.l10n?.de.text).toEqual({
      preheaderText: {
        value: "Jetzt sparen",
        sourceHash: sourceHash("Save now"),
      },
    });
    expect(localeCoverage(applied, "de")).toEqual({
      translated: ["settings/content", "settings/preheaderText"],
      missing: [],
      stale: [],
    });
  });

  it("filters a block named settings without selecting the settings preheader", () => {
    const content = fixture();
    content.blocks = [
      createParagraphBlock({ id: "settings", content: "<p>Hello</p>" }),
    ];
    const extracted = localeStrings(content, "de", {
      ...options,
      blockId: "settings",
    });
    expect(extracted.strings.map((field) => field.id)).toEqual([
      "settings/content",
    ]);
    expect(Object.keys(extracted.tokens)).toEqual(["settings/content"]);
    const result = applyLocaleStrings(content, "de", values(extracted), {
      syntax: liquid,
      tokens: extracted.tokens,
    });
    const applied = applyOperations(content, result.operations);
    expect(applied.blocks[0].l10n?.de.text?.content.value).toBe("<p>Hello</p>");
    expect(applied.settings.l10n).toBeUndefined();
  });

  it("groups values into one operation per block and at most one settings operation", () => {
    const content = fixture();
    content.blocks.push(
      createTableBlock({
        id: "table",
        rows: [
          {
            id: "r",
            cells: [
              { id: "a", content: "One" },
              { id: "b", content: "Two" },
            ],
          },
        ],
      }),
    );
    const before = JSON.stringify(content);
    const extracted = extract(content);
    const result = applyLocaleStrings(content, "de", values(extracted), {
      syntax: liquid,
      tokens: extracted.tokens,
    });
    expect(result.rejected).toEqual([]);
    expect(
      result.operations.map((op) =>
        op.op === "updateBlockLocale"
          ? [op.op, op.blockId, Object.keys(op.text!)]
          : [op.op],
      ),
    ).toEqual([
      ["updateBlockLocale", "p", ["content"]],
      ["updateBlockLocale", "img", ["alt"]],
      ["updateBlockLocale", "menu", ["items.shop.text"]],
      [
        "updateBlockLocale",
        "table",
        ["rows.r.cells.a.content", "rows.r.cells.b.content"],
      ],
      ["updateSettingsLocale"],
    ]);
    const applied = applyOperations(content, result.operations);
    const coverage = localeCoverage(applied, "de");
    expect(
      extracted.strings.every((s) => coverage.translated.includes(s.id)),
    ).toBe(true);
    expect(coverage.missing).toEqual([]);
    expect(coverage.stale).toEqual([]);
    expect(JSON.stringify(content)).toBe(before);
  });

  it("stamps the extraction hash even if the default changes before applying", () => {
    const content = fixture();
    const extracted = extract(content);
    (content.blocks[0] as ReturnType<typeof createParagraphBlock>).content =
      "<p>Changed {{name}}</p>";
    const result = applyLocaleStrings(content, "de", values(extracted), {
      syntax: liquid,
      tokens: extracted.tokens,
    });
    const applied = applyOperations(content, result.operations);
    expect(applied.blocks[0].l10n?.de.text?.content.sourceHash).toBe(
      sourceHash("<p>Hello {{name}}</p>"),
    );
    expect(localeCoverage(applied, "de").stale).toEqual(["p/content"]);
  });

  it("rejects changed tags, unknown fields and non-translatable fields", () => {
    const content = fixture();
    const extracted = extract(content);
    const result = applyLocaleStrings(
      content,
      "de",
      [
        { id: "p/content", text: "Hallo", sourceHash: "old" },
        { id: "gone/content", text: "Hallo", sourceHash: "old" },
        { id: "p/missing", text: "Hallo", sourceHash: "old" },
        { id: "img/alt", text: "Held", sourceHash: "old" },
        {
          id: "menu/items.shop.url",
          text: "https://example.de",
          sourceHash: "old",
        },
      ],
      { syntax: liquid, tokens: extracted.tokens },
    );
    expect(result.rejected).toEqual([
      { id: "p/content", reason: "tags_changed" },
      { id: "gone/content", reason: "unknown_field" },
      { id: "p/missing", reason: "unknown_field" },
      { id: "menu/items.shop.url", reason: "not_translatable" },
    ]);
    expect(result.operations).toEqual([
      {
        op: "updateBlockLocale",
        blockId: "img",
        locale: "de",
        text: { alt: { value: "Held", sourceHash: "old" } },
        expect: { text: { alt: null } },
      },
    ]);
  });

  it("snapshots the expected translation, so an in-place edit can't follow it", () => {
    const content = fixture();
    content.blocks[1].l10n = {
      de: { text: { alt: { value: "Held", sourceHash: "old" } } },
    };
    const extracted = extract(content);
    const { operations } = applyLocaleStrings(
      content,
      "de",
      [{ id: "img/alt", text: "Neu", sourceHash: sourceHash("Hero") }],
      { syntax: liquid, tokens: extracted.tokens },
    );
    content.blocks[1].l10n!.de.text!.alt!.value = "Edited by hand";
    expect(operations[0]).toMatchObject({
      blockId: "img",
      expect: { text: { alt: { value: "Held", sourceHash: "old" } } },
    });
  });

  it.each(["empty", "set", "hidden", "html", "removed", "settings-set"])(
    "re-checks %s eligibility at apply time",
    (change) => {
      const content = fixture();
      const extracted = extract(content);
      if (change === "empty")
        (content.blocks[0] as ReturnType<typeof createParagraphBlock>).content =
          "";
      if (change === "set")
        content.blocks[0].l10n = { de: { set: { content: "Manual" } } };
      if (change === "hidden")
        content.blocks[0].l10n = { de: { hidden: true } };
      if (change === "html")
        content.blocks[0] = createHtmlBlock({
          id: "p",
          content: "<p>Hello {{name}}</p>",
        });
      if (change === "removed") content.blocks.shift();
      if (change === "settings-set")
        content.settings.l10n = { de: { set: { preheaderText: "Manual" } } };
      const id =
        change === "settings-set" ? "settings/preheaderText" : "p/content";
      const result = applyLocaleStrings(
        content,
        "de",
        values(extracted).filter((s) => s.id === id),
        { syntax: liquid, tokens: extracted.tokens },
      );
      expect(result.operations).toEqual([]);
      expect(result.rejected).toEqual([
        {
          id,
          reason: change === "removed" ? "unknown_field" : "not_translatable",
        },
      ]);
    },
  );
});
