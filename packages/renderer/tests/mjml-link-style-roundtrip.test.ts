import { describe, expect, it } from "vitest";
import mjml2html from "mjml";
import {
  createParagraphBlock,
  createMenuBlock,
  createTitleBlock,
  createTableBlock,
  createSectionBlock,
  createWrapperBlock,
  createSlotBlock,
  createDefaultTemplateContent,
  generateId,
} from "@templatical/types";
import type { TemplateContent } from "@templatical/types";
import { renderToMjml } from "../src";
import { firstSetColor, inlineLinkStyles } from "../src/rich-text";
import { expectLinear } from "./helpers/expectLinear";

/** Link defaults survive MJML compilation on both the anchor and in the head. */

const LINK = "#ff6600"; // a custom document link color
const MENU_ITEM = "#0055ff"; // an explicit per-item override

async function compile(mjml: string): Promise<string> {
  const result = await mjml2html(mjml);
  expect(result.errors).toEqual([]);
  return result.html;
}

function makeContent(blocks: TemplateContent["blocks"]): TemplateContent {
  return { ...createDefaultTemplateContent(), blocks };
}

// The inline `style="…"` of the `<a>…text…</a>` anchor in the compiled HTML.
// Empty string when the anchor has no style attribute.
function anchorStyle(html: string, text: string): string {
  const anchor = new RegExp(`<a\\b[^>]*>\\s*${text}\\s*</a>`, "i").exec(html);
  if (!anchor) {
    throw new Error(`anchor for "${text}" not found in compiled HTML`);
  }
  const style = /style="([^"]*)"/i.exec(anchor[0]);
  return style ? style[1] : "";
}

function paragraphWithLink(): TemplateContent["blocks"] {
  return [
    createParagraphBlock({
      content: '<p><a href="https://example.com">Link</a></p>',
    }),
  ];
}

describe("document link styling — round-trip through MJML compiler", () => {
  it("defaults to inherited color and underlined links", async () => {
    const html = await compile(
      await renderToMjml(makeContent(paragraphWithLink())),
    );
    expect(html).toContain("a { color: inherit; text-decoration: underline; }");
    expect(anchorStyle(html, "Link")).toBe(
      "color:#1a1a1a;text-decoration:underline",
    );
  });

  it("emits the document link color when linkColor is set", async () => {
    const content = makeContent(paragraphWithLink());
    content.settings.linkColor = LINK;
    const html = await compile(await renderToMjml(content));
    expect(html).toContain(`a { color: ${LINK}; text-decoration: underline; }`);
    expect(anchorStyle(html, "Link")).toBe(
      `color:${LINK};text-decoration:underline`,
    );
  });

  it("renders no underline when linkUnderline is false", async () => {
    const content = makeContent(paragraphWithLink());
    content.settings.linkUnderline = false;
    const html = await compile(await renderToMjml(content));
    expect(html).toContain("a { color: inherit; text-decoration: none; }");
    expect(anchorStyle(html, "Link")).toBe(
      "color:#1a1a1a;text-decoration:none",
    );
  });

  it("combines a custom link color with no underline", async () => {
    const content = makeContent(paragraphWithLink());
    content.settings.linkColor = LINK;
    content.settings.linkUnderline = false;
    const html = await compile(await renderToMjml(content));
    expect(html).toContain(`a { color: ${LINK}; text-decoration: none; }`);
    expect(anchorStyle(html, "Link")).toBe(
      `color:${LINK};text-decoration:none`,
    );
  });

  it("writes the document link color on an unset menu item, while a per-item color overrides", async () => {
    const content = makeContent([
      createMenuBlock({
        items: [
          { id: generateId(), text: "Inherit", url: "https://example.com" },
          {
            id: generateId(),
            text: "Override",
            url: "https://example.com",
            color: MENU_ITEM,
          },
        ],
      } as Parameters<typeof createMenuBlock>[0]),
    ]);
    content.settings.linkColor = LINK;
    const html = await compile(await renderToMjml(content));

    // The global rule and each anchor carry the resolved color.
    expect(html).toContain(`a { color: ${LINK};`);
    // The unset item carries the document link color on the anchor.
    expect(anchorStyle(html, "Inherit")).toBe(
      `color: ${LINK}; text-decoration: none`,
    );
    // An explicit per-item color wins via its inline style.
    expect(anchorStyle(html, "Override")).toContain(`color: ${MENU_ITEM}`);
  });

  it("renders a per-link color inline on the <a>, overriding the document link color", async () => {
    const content = makeContent([
      createParagraphBlock({
        content:
          '<p><a href="https://example.com" style="color: #e11d48">L</a></p>',
      }),
    ]);
    content.settings.linkColor = LINK; // document link color (#ff6600)
    const html = await compile(await renderToMjml(content));

    // The document rule still carries the document link color and underline.
    expect(html).toContain(`a { color: ${LINK}; text-decoration: underline; }`);
    // The per-link color stays on the anchor, so it wins and the underline
    // follows the same currentColor.
    expect(anchorStyle(html, "L")).toMatch(/color:\s*#e11d48/i);
    expect(anchorStyle(html, "L")).toBe(
      "text-decoration:underline;color: #e11d48",
    );
  });

  it("puts concrete title typography and link style on compiled elements", async () => {
    const content = makeContent([
      createTitleBlock({
        content: '<p><a href="https://example.com">TitleLink</a></p>',
        level: 1,
        color: "#FF3549",
        fontFamily: "Times New Roman",
        mobile: { fontSize: 24 },
      }),
      createTitleBlock({ content: "<p>Second</p>", level: 2 }),
    ]);
    content.settings.textColor = "#202224";
    content.settings.linkUnderline = true;
    const mjml = await renderToMjml(content);
    const html = await compile(mjml);
    expect(html).toMatch(
      /<h1 style="[^"]*font-size:36px;color:#FF3549;line-height:1\.3;[^"]*font-family: 'Times New Roman'/,
    );
    expect(html).toMatch(
      /<h2 style="[^"]*font-size:28px;color:#202224;line-height:1\.3;/,
    );
    expect(anchorStyle(html, "TitleLink")).toBe(
      "color:#FF3549;text-decoration:underline",
    );
    const mobileClass = /<td[^>]*class="(tpl-m-[\w-]+)/.exec(html)?.[1];
    expect(mobileClass).toBe(`tpl-m-${content.blocks[0].id}`);
    expect(html).toContain(`.${mobileClass} * { font-size: 24px !important; }`);
    expect(html).toMatch(
      /<td[^>]*class="tpl-m-[\w-]+[^>]*>[\s\S]*?<h1 style="margin:0;font-size:36px;/,
    );
  });

  it("puts the document text color on colorless menu items", async () => {
    const content = makeContent([
      createMenuBlock({
        items: [
          { id: generateId(), text: "One", url: "https://example.com" },
          { id: generateId(), text: "Two", url: "https://example.com" },
        ],
      } as Parameters<typeof createMenuBlock>[0]),
    ]);
    content.settings.textColor = "#202224";
    const html = await compile(await renderToMjml(content));
    expect(anchorStyle(html, "One")).toBe(
      "color: #202224; text-decoration: none",
    );
    expect(anchorStyle(html, "Two")).toBe(
      "color: #202224; text-decoration: none",
    );
  });

  it("uses the nearest surrounding color unless the document link color is set", async () => {
    const content = makeContent([
      createParagraphBlock({
        content:
          '<p><span style="color:#00aa00"><a href="https://example.com">Green</a></span></p>',
      }),
    ]);
    expect(
      anchorStyle(await compile(await renderToMjml(content)), "Green"),
    ).toBe("color:#00aa00;text-decoration:underline");
    content.settings.linkColor = LINK;
    expect(
      anchorStyle(await compile(await renderToMjml(content)), "Green"),
    ).toBe(`color:${LINK};text-decoration:underline`);
  });

  it("reads an unquoted ancestor style through MJML compilation", async () => {
    const content = makeContent([
      createParagraphBlock({
        color: "#111111",
        content:
          '<p><span style=color:red><a href="/">UnquotedParent</a></span></p>',
      }),
    ]);
    const html = await compile(await renderToMjml(content));
    expect(anchorStyle(html, "UnquotedParent")).toBe(
      "color:red;text-decoration:underline",
    );
  });

  it("merges additions into an unquoted anchor style", async () => {
    const content = makeContent([
      createParagraphBlock({
        content: '<p><a href="/" style=color:red>UnquotedAnchor</a></p>',
      }),
    ]);
    const html = await compile(await renderToMjml(content));
    const anchor = /<a\b[^>]*>UnquotedAnchor<\/a>/i.exec(html)?.[0];
    expect(anchor).toContain('style="text-decoration:underline;color:red"');
    expect(anchor?.match(/\bstyle=/g)).toHaveLength(1);
  });

  it("uses a font color attribute for an enclosed link", async () => {
    const content = makeContent([
      createParagraphBlock({
        color: "#111111",
        content: '<p><font color="#f00"><a href="/">FontColor</a></font></p>',
      }),
    ]);
    const html = await compile(await renderToMjml(content));
    expect(anchorStyle(html, "FontColor")).toBe(
      "color:#f00;text-decoration:underline",
    );
  });

  it("reads an unquoted font color through MJML compilation", async () => {
    const content = makeContent([
      createParagraphBlock({
        content: '<p><font color=#f00><a href="/">FontUnquoted</a></font></p>',
      }),
    ]);
    const html = await compile(await renderToMjml(content));
    expect(anchorStyle(html, "FontUnquoted")).toBe(
      "color:#f00;text-decoration:underline",
    );
  });

  it("lets a font style override its color attribute", async () => {
    const content = makeContent([
      createParagraphBlock({
        content:
          '<p><font color="#f00" style="color:#00aa00"><a href="/">FontStyled</a></font></p>',
      }),
    ]);
    const html = await compile(await renderToMjml(content));
    expect(anchorStyle(html, "FontStyled")).toBe(
      "color:#00aa00;text-decoration:underline",
    );
  });

  it("merges additions into an empty or single quoted anchor style", async () => {
    const content = makeContent([
      createParagraphBlock({
        content:
          '<p><a href="/" style="">EmptyStyle</a><a href="/" style=\'color:#f00\'>SingleStyle</a></p>',
      }),
    ]);
    const html = await compile(await renderToMjml(content));
    expect(anchorStyle(html, "EmptyStyle")).toBe(
      "color:#1a1a1a;text-decoration:underline",
    );
    expect(anchorStyle(html, "SingleStyle")).toBe(
      "text-decoration:underline;color:#f00",
    );
  });

  it("reads whitespace around an anchor style attribute value", async () => {
    const content = makeContent([
      createParagraphBlock({
        content: '<p><a href="/" style = "color:red">SpacedStyle</a></p>',
      }),
    ]);
    const html = await compile(await renderToMjml(content));
    expect(anchorStyle(html, "SpacedStyle")).toBe(
      "text-decoration:underline;color:red",
    );
  });

  it("skips malformed attributes while retaining other anchor attributes", () => {
    expect(
      inlineLinkStyles('<a =bad disabled href="/">Go</a>', { underline: true }),
    ).toBe(
      '<a =bad disabled href="/" style="text-decoration:underline">Go</a>',
    );
  });

  it("preserves an anchor's own color and decoration through compilation", async () => {
    const content = makeContent([
      createParagraphBlock({
        content:
          '<p><a href="https://example.com" style="color:#abc; text-decoration:line-through">Own</a></p>',
      }),
    ]);
    content.settings.linkColor = LINK;
    expect(anchorStyle(await compile(await renderToMjml(content)), "Own")).toBe(
      "color:#abc; text-decoration:line-through",
    );
  });

  it("keeps an anchor's text-decoration-line without adding a shorthand", async () => {
    const content = makeContent([
      createParagraphBlock({
        content:
          '<p><a href="https://example.com" style="text-decoration-line:none">NoLine</a></p>',
      }),
    ]);
    const html = await compile(await renderToMjml(content));

    expect(anchorStyle(html, "NoLine")).toBe(
      "color:#1a1a1a;text-decoration-line:none",
    );
  });

  it("puts the default underline before an anchor's decoration color", async () => {
    const content = makeContent([
      createParagraphBlock({
        content:
          '<p><a href="https://example.com" style="text-decoration-color:#ff0000">RedLine</a></p>',
      }),
    ]);
    content.settings.linkUnderline = true;
    const html = await compile(await renderToMjml(content));

    expect(anchorStyle(html, "RedLine")).toBe(
      "color:#1a1a1a;text-decoration:underline;text-decoration-color:#ff0000",
    );
  });

  it("reads quoted tag values and the nearest nested inline color", () => {
    expect(
      inlineLinkStyles(
        '<span style="color:#f00"><span title="x > y" style="color:#00aa00"><a title="style=\'color:red\' >" href="/">Go</a></span></span>',
        { underline: true },
      ),
    ).toBe(
      '<span style="color:#f00"><span title="x > y" style="color:#00aa00"><a title="style=\'color:red\' >" href="/" style="color:#00aa00;text-decoration:underline">Go</a></span></span>',
    );
  });

  it.each([
    '<p style="color:#f00">one<p></p><a href="/">two</a></p>',
    '<p><span style="color:#f00">one</p><p><a href="/">two</a></p>',
    '<span style="color:#f00"><source>x</span><a href="/">two</a>',
  ])("uses the block color after malformed rich text: %s", (html) => {
    expect(inlineLinkStyles(html, { underline: true }, "#111111")).toBe(
      html.replace(
        '<a href="/">',
        '<a href="/" style="color:#111111;text-decoration:underline">',
      ),
    );
  });

  it("ignores an unmatched end tag without dropping the surrounding color", () => {
    expect(
      inlineLinkStyles(
        '<span style="color:#f00"></em><a href="/">two</a></span>',
        { underline: true },
        "#111111",
      ),
    ).toBe(
      '<span style="color:#f00"></em><a href="/" style="color:#f00;text-decoration:underline">two</a></span>',
    );
  });

  it("keeps quoted heading values inside the style attribute", async () => {
    const content = makeContent([
      createTitleBlock({
        content: "<p>Quoted</p>",
        color: 'red" data-unsafe="yes',
        fontFamily: 'A" B',
      }),
    ]);
    const mjml = await renderToMjml(content);
    expect(mjml).toContain(
      'style="margin:0;font-size:28px;color:red&quot; data-unsafe=&quot;yes;line-height:1.3;',
    );
    expect(mjml).not.toContain('color:red" data-unsafe="yes');
    expect(mjml).toContain("font-family: A&quot; B");
  });

  it("omits an unresolved color from headings and anchors", async () => {
    const content = makeContent([
      createTitleBlock({
        content: '<p><a href="https://example.com">Bare</a></p>',
      }),
    ]);
    content.settings.textColor = undefined as unknown as string;
    const html = await compile(await renderToMjml(content));
    expect(/<h2 style="([^"]*)"/.exec(html)?.[1]).toBe(
      "margin:0;font-size:28px;line-height:1.3;font-weight:700;mso-line-height-alt:36.4px;font-family: Arial, sans-serif",
    );
    expect(anchorStyle(html, "Bare")).toBe("text-decoration:underline");
  });

  it("reads a declaration with a long whitespace run in linear time", () => {
    expectLinear((n) => {
      const html = `<span style="color:rgb(1,${" ".repeat(n)}2,3)${" ".repeat(n)}"><a href="/">Go</a></span>`;
      return () => inlineLinkStyles(html, { underline: true });
    }, 4000);
  });

  it.each([
    ['<font color="&#35;f00"><a href="/">Go</a></font>'],
    ['<font color=&#x23;f00><a href="/">Go</a></font>'],
  ])("decodes a character reference in a font color: %s", (html) => {
    expect(inlineLinkStyles(html, { underline: true }, "#111111")).toContain(
      'style="color:#f00;text-decoration:underline"',
    );
  });

  it.each([
    // No colon, and a property that is not a name: neither sets a colour.
    ['<span style="color"><a href="/">Go</a></span>', "color:#111111"],
    ['<span style="1x:#f00"><a href="/">Go</a></span>', "color:#111111"],
    // `!important` is stripped from the value the link inherits.
    [
      '<span style="color:#00aa00 ! important"><a href="/">Go</a></span>',
      "color:#00aa00",
    ],
    // A named reference or an invalid code point stays as written.
    ['<font color="&zzz;"><a href="/">Go</a></font>', "color:&amp;zzz"],
    ['<font color="&#0;"><a href="/">Go</a></font>', "color:&amp;#0"],
  ])("reads the enclosing colour from %s", (html, expected) => {
    expect(inlineLinkStyles(html, { underline: true }, "#111111")).toContain(
      `style="${expected};text-decoration:underline"`,
    );
  });

  it("copies no over-long colour onto links, leaving it to CSS inheritance", () => {
    const long = `#${"f".repeat(200)}`;
    const links = '<a href="/">Go</a>'.repeat(3);
    expect(
      inlineLinkStyles(`<span style="color:${long}">${links}</span>`, {
        underline: true,
      }),
    ).toBe(
      `<span style="color:${long}">${'<a href="/" style="text-decoration:underline">Go</a>'.repeat(3)}</span>`,
    );
    expect(inlineLinkStyles(links, { underline: true }, long)).toBe(
      '<a href="/" style="text-decoration:underline">Go</a>'.repeat(3),
    );
  });

  it("writes no over-long document colour on headings or menu items", async () => {
    const long = `#${"f".repeat(200)}`;
    const content = makeContent([
      createTitleBlock({ content: "Sale", level: 2 }),
      createMenuBlock({
        items: [
          {
            id: generateId(),
            text: "One",
            url: "/one",
            openInNewTab: false,
            bold: false,
            underline: false,
          },
          {
            id: generateId(),
            text: "Two",
            url: "/two",
            openInNewTab: false,
            bold: false,
            underline: false,
          },
        ],
      }),
    ]);
    content.settings.textColor = long;
    content.settings.linkColor = long;
    const mjml = await renderToMjml(content);

    expect(mjml).toContain(
      '<h2 style="margin:0;font-size:28px;line-height:1.3;',
    );
    expect(mjml).toContain(
      '<a href="/one" style="text-decoration: none">One</a>',
    );
    expect(mjml).toContain(
      '<a href="/two" style="text-decoration: none">Two</a>',
    );
  });

  it("keeps a valid menu link colour whose raw value has trailing whitespace", async () => {
    const content = makeContent([
      createMenuBlock({
        linkColor: `#ff0000${" ".repeat(130)}`,
        items: [
          {
            id: generateId(),
            text: "One",
            url: "/one",
            openInNewTab: false,
            bold: false,
            underline: false,
          },
        ],
      }),
    ]);
    content.settings.linkColor = "#0000ff";
    const mjml = await renderToMjml(content);

    expect(mjml).toContain(
      '<a href="/one" style="color: #ff0000; text-decoration: none">One</a>',
    );
  });

  it("writes no over-long document font stack on a heading", async () => {
    const content = makeContent([
      createTitleBlock({ content: "Sale", level: 2 }),
    ]);
    content.settings.fontFamily = `Inter, ${"A, ".repeat(100)}sans-serif`;
    const mjml = await renderToMjml(content);

    expect(/<h2 style="([^"]*)"/.exec(mjml)?.[1]).not.toContain("font-family");
    expect(mjml).toContain('<mj-all font-family="Inter, A, A, ');
  });

  it.each([
    ["'A;B', Arial, sans-serif"],
    ["'Ma\\'am; Display', Arial, sans-serif"],
    ["'Ma\\'am', Arial; color: red"],
    ['Arial /* " */; color: red'],
    ["'Ma\\'\n; color: red', Arial"],
    ["Arial, {color: red}"],
  ])(
    "copies no stack with CSS syntax characters onto a heading: %s",
    async (stack) => {
      const content = makeContent([
        createTitleBlock({ content: "Sale", level: 2 }),
      ]);
      content.settings.fontFamily = stack;
      const style = /<h2 style="([^"]*)"/.exec(
        await renderToMjml(content),
      )?.[1];

      expect(style).toBe(
        "margin:0;font-size:28px;color:#1a1a1a;line-height:1.3;font-weight:700;mso-line-height-alt:36.4px",
      );
    },
  );

  it("copies no paragraph font stack with CSS syntax onto a heading", async () => {
    const content = makeContent([
      createTitleBlock({
        content: `<p style="font-family: 'A\n; color: red">Sale</p>`,
        level: 2,
      }),
    ]);
    const heading = /<h2 style="([^"]*)">([\s\S]*?)<\/h2>/.exec(
      await renderToMjml(content),
    );

    expect(heading?.[1]).toBe(
      "margin:0;font-size:28px;color:#1a1a1a;line-height:1.3;font-weight:700;mso-line-height-alt:36.4px;font-family: Arial, sans-serif",
    );
    expect(heading?.[2]).toMatch(
      /^<p style="font-family: 'A\n; color: red;[^"]*">Sale<\/p>$/,
    );
  });

  it.each([
    ["'AC/DC', Arial, sans-serif"],
    [`Inter, ${"A, ".repeat(100)}sans-serif`],
  ])(
    "keeps the paragraph whose font the heading can't carry: %s",
    async (stack) => {
      const content = makeContent([
        createTitleBlock({
          content: `<p style="font-family: ${stack}">Sale</p>`,
          level: 2,
        }),
      ]);
      const html = await compile(await renderToMjml(content));
      const heading = /<h2 style="([^"]*)">([\s\S]*?)<\/h2>/.exec(html);

      // The heading takes the document font, the paragraph keeps its own,
      // so the text shows the paragraph's font as on the canvas.
      expect(heading?.[1]).toBe(
        "margin:0;font-size:28px;color:#1a1a1a;line-height:1.3;font-weight:700;mso-line-height-alt:36.4px;font-family: Arial, sans-serif",
      );
      expect(heading?.[2]).toMatch(/^<p style="[^"]*">Sale<\/p>$/);
      expect(heading?.[2]).toContain(`font-family: ${stack};`);
    },
  );

  it("copies a plain quoted stack onto a heading", async () => {
    const content = makeContent([
      createTitleBlock({ content: "Sale", level: 2 }),
    ]);
    content.settings.fontFamily = "'Open Sans', Arial, sans-serif";
    const style = /<h2 style="([^"]*)"/.exec(await renderToMjml(content))?.[1];

    expect(style).toContain("font-family: 'Open Sans', Arial, sans-serif");
  });

  it("copies no font stack that would add another declaration to a heading", async () => {
    const content = makeContent([
      createTitleBlock({ content: "Sale", level: 2 }),
    ]);
    content.settings.fontFamily = "Arial, sans-serif; background: red";
    const mjml = await renderToMjml(content);

    expect(/<h2 style="([^"]*)"/.exec(mjml)?.[1]).toBe(
      "margin:0;font-size:28px;color:#1a1a1a;line-height:1.3;font-weight:700;mso-line-height-alt:36.4px",
    );
  });

  it("walks deeply nested and malformed rich text in linear time", () => {
    expectLinear((n) => {
      const html =
        '<span style="color:#00aa00">'.repeat(n) +
        "</em>".repeat(n) +
        '<a href="https://example.com">Link</a>' +
        "</span>".repeat(n) +
        '<span title="unterminated';
      return () => inlineLinkStyles(html, { underline: true });
    }, 80);
  });
});

/**
 * The colour pickers store a cleared colour as `""`, and a value of only
 * whitespace sets nothing either. Both mean unset: the heading and link
 * colours fall back to the next level instead of being dropped.
 */
describe("cleared colours fall back — round-trip through MJML compiler", () => {
  const TEXT = "#202224";
  const BLOCK = "#123456";

  function menuWith(
    overrides: Partial<Parameters<typeof createMenuBlock>[0]>,
    itemColor?: string,
  ): TemplateContent["blocks"] {
    return [
      createMenuBlock({
        ...overrides,
        items: [
          {
            id: generateId(),
            text: "One",
            url: "/one",
            openInNewTab: false,
            bold: false,
            underline: false,
            ...(itemColor === undefined ? {} : { color: itemColor }),
          },
          {
            id: generateId(),
            text: "Two",
            url: "/two",
            openInNewTab: false,
            bold: false,
            underline: false,
          },
        ],
      }),
    ];
  }

  it.each(["", "   "])(
    "gives a title with colour %j the document text colour on the heading and its link",
    async (cleared) => {
      const content = makeContent([
        createTitleBlock({
          content: '<p><a href="https://example.com">TitleLink</a></p>',
          level: 2,
          color: cleared,
        }),
      ]);
      content.settings.textColor = TEXT;
      const html = await compile(await renderToMjml(content));

      expect(/<h2 style="([^"]*)"/.exec(html)?.[1]).toBe(
        `margin:0;font-size:28px;color:${TEXT};line-height:1.3;font-weight:700;mso-line-height-alt:36.4px;font-family: Arial, sans-serif`,
      );
      expect(anchorStyle(html, "TitleLink")).toBe(
        `color:${TEXT};text-decoration:underline`,
      );
    },
  );

  it.each(["", "   "])(
    "gives menu links the document link colour when the menu link colour is %j",
    async (cleared) => {
      const content = makeContent(menuWith({ linkColor: cleared }));
      content.settings.linkColor = LINK;
      const html = await compile(await renderToMjml(content));

      expect(anchorStyle(html, "One")).toBe(
        `color: ${LINK}; text-decoration: none`,
      );
      expect(anchorStyle(html, "Two")).toBe(
        `color: ${LINK}; text-decoration: none`,
      );
    },
  );

  it("gives menu links the block colour when the link colours are cleared", async () => {
    const content = makeContent(menuWith({ linkColor: "", color: BLOCK }));
    content.settings.linkColor = "";
    const html = await compile(await renderToMjml(content));

    expect(anchorStyle(html, "One")).toBe(
      `color: ${BLOCK}; text-decoration: none`,
    );
  });

  it.each(["", "   "])(
    "gives menu links and the Outlook cells the document text colour when the menu colours are %j",
    async (cleared) => {
      const content = makeContent(
        menuWith({ linkColor: cleared, color: cleared }),
      );
      content.settings.textColor = TEXT;
      const html = await compile(await renderToMjml(content));

      expect(anchorStyle(html, "One")).toBe(
        `color: ${TEXT}; text-decoration: none`,
      );
      expect(html).toContain(
        `<!--[if mso]><table role="presentation" border="0" cellpadding="0" cellspacing="0" align="center" dir="ltr"><tr><td style="font-family:Arial, sans-serif;font-size:15px;mso-line-height-alt:22.5px;color:${TEXT};">`,
      );
    },
  );

  it.each(["", "   "])(
    "gives a menu item with colour %j the menu link colour",
    async (cleared) => {
      const content = makeContent(menuWith({ linkColor: BLOCK }, cleared));
      const html = await compile(await renderToMjml(content));

      expect(anchorStyle(html, "One")).toBe(
        `color: ${BLOCK}; text-decoration: none`,
      );
    },
  );

  it.each(['<font color="">', '<font color="  ">'])(
    "gives a link inside %s the enclosing colour",
    async (font) => {
      const content = makeContent([
        createParagraphBlock({
          content: `<p><span style="color:${BLOCK}">${font}<a href="/">FontCleared</a></font></span></p>`,
        }),
      ]);
      const html = await compile(await renderToMjml(content));

      expect(anchorStyle(html, "FontCleared")).toBe(
        `color:${BLOCK};text-decoration:underline`,
      );
    },
  );

  it.each(["", "   "])(
    "reads a link default colour of %j as unset",
    (cleared) => {
      expect(
        inlineLinkStyles(
          '<a href="/">Go</a>',
          { color: cleared, underline: true },
          BLOCK,
        ),
      ).toBe(
        `<a href="/" style="color:${BLOCK};text-decoration:underline">Go</a>`,
      );
    },
  );

  it.each(["", "   "])("adds no colour for a block colour of %j", (cleared) => {
    expect(
      inlineLinkStyles('<a href="/">Go</a>', { underline: true }, cleared),
    ).toBe('<a href="/" style="text-decoration:underline">Go</a>');
  });
});

const CELL_LINK = '<a href="https://example.com">CellLink</a>';
const CELL_LINK_STYLE =
  '<a href="https://example.com" style="color:#1a1a1a;text-decoration:underline">CellLink</a>';

function tableWithCell(
  content: string,
  overrides: Partial<Parameters<typeof createTableBlock>[0]> = {},
) {
  return createTableBlock({
    hasHeaderRow: false,
    ...overrides,
    rows: [
      {
        id: generateId(),
        cells: [{ id: generateId(), content }],
      },
    ],
  });
}

/**
 * Table cells, wrappers and mobile overrides are v1-only paths. They read
 * colours the same way `firstSetColor` does: `""` and whitespace are unset,
 * and a cell link carries the resolved colour inline.
 */
describe("v1 colour paths — table cells, wrappers, mobile overrides", () => {
  const TEXT = "#202224";

  it("inlines the document text colour and underline on a table-cell link", async () => {
    const mjml = await renderToMjml(makeContent([tableWithCell(CELL_LINK)]));

    expect(mjml).toContain(CELL_LINK_STYLE);
  });

  it("inlines the document link colour on a table-cell link", async () => {
    const content = makeContent([tableWithCell(CELL_LINK)]);
    content.settings.linkColor = LINK;
    content.settings.linkUnderline = false;
    const mjml = await renderToMjml(content);

    expect(mjml).toContain(
      `<a href="https://example.com" style="color:${LINK};text-decoration:none">CellLink</a>`,
    );
  });

  it("keeps a table-cell anchor's own colour and still writes the underline", async () => {
    const mjml = await renderToMjml(
      makeContent([
        tableWithCell(
          '<a href="https://example.com" style="color:#e11d48">CellOwn</a>',
        ),
      ]),
    );

    expect(mjml).toContain(
      '<a href="https://example.com" style="text-decoration:underline;color:#e11d48">CellOwn</a>',
    );
  });

  it("uses the nearest cell colour unless the document link colour is set", async () => {
    const content = makeContent([
      tableWithCell(
        '<span style="color:#00aa00"><a href="https://example.com">CellGreen</a></span>',
      ),
    ]);

    expect(await renderToMjml(content)).toContain(
      '<a href="https://example.com" style="color:#00aa00;text-decoration:underline">CellGreen</a>',
    );
    content.settings.linkColor = LINK;
    expect(await renderToMjml(content)).toContain(
      `<a href="https://example.com" style="color:${LINK};text-decoration:underline">CellGreen</a>`,
    );
  });

  // A cell's enclosing colour follows the cascade as a paragraph's does: a
  // later `color:inherit` or `color:unset` takes the cell's colour, which is
  // the table colour, else the document text colour.
  it.each([
    ["inherit", "#123456", "#123456"],
    ["unset", "#123456", "#123456"],
    ["inherit", "", TEXT],
    ["unset", "", TEXT],
  ])(
    "gives a table-cell link the cell colour when a later color:%s wins (table colour %j)",
    async (keyword, tableColor, expected) => {
      const content = makeContent([
        tableWithCell(
          `<span style="color:#ff0000;color:${keyword}"><a href="https://example.com">CellInherit</a></span>`,
          { color: tableColor },
        ),
      ]);
      content.settings.textColor = TEXT;
      const html = await compile(await renderToMjml(content));

      expect(anchorStyle(html, "CellInherit")).toBe(
        `color:${expected};text-decoration:underline`,
      );
    },
  );

  it("inlines the same colour on a header-cell link", async () => {
    const mjml = await renderToMjml(
      makeContent([
        createTableBlock({
          hasHeaderRow: true,
          rows: [
            {
              id: generateId(),
              cells: [{ id: generateId(), content: CELL_LINK }],
            },
          ],
        }),
      ]),
    );

    expect(mjml).toContain("<th");
    expect(mjml).toContain(CELL_LINK_STYLE);
  });

  it.each(["", "   "])(
    "reads a table colour of %j as unset and inlines the document text colour",
    async (cleared) => {
      const content = makeContent([
        tableWithCell(CELL_LINK, { color: cleared }),
      ]);
      content.settings.textColor = TEXT;
      content.settings.linkColor = "";
      const mjml = await renderToMjml(content);
      const tableText = /<mj-text\b[^>]*>\s*<table/.exec(mjml)?.[0];

      expect(tableText).toBeDefined();
      expect(tableText).not.toMatch(/\bcolor="/);
      expect(mjml).toContain(
        `<a href="https://example.com" style="color:${TEXT};text-decoration:underline">CellLink</a>`,
      );
    },
  );

  it("trims a table colour and uses it when the link colours are cleared", async () => {
    const content = makeContent([
      tableWithCell(CELL_LINK, { color: " #123456 " }),
    ]);
    content.settings.linkColor = "   ";
    const mjml = await renderToMjml(content);

    expect(mjml).toContain('color="#123456"');
    expect(mjml).not.toContain('color=" #123456 "');
    expect(mjml).toContain(
      '<a href="https://example.com" style="color:#123456;text-decoration:underline">CellLink</a>',
    );
    expect(mjml).toContain("a { color: inherit; text-decoration: underline; }");
  });

  it.each(["", "   "])(
    "reads a header background of %j as unset",
    async (cleared) => {
      const mjml = await renderToMjml(
        makeContent([
          createTableBlock({
            hasHeaderRow: true,
            headerBackgroundColor: cleared,
            rows: [
              {
                id: generateId(),
                cells: [{ id: generateId(), content: "H" }],
              },
              {
                id: generateId(),
                cells: [{ id: generateId(), content: "D" }],
              },
            ],
          }),
        ]),
      );

      expect(mjml).toContain("<th");
      expect(mjml).not.toContain("background-color:");
    },
  );

  it.each(["", "   "])(
    "reads a document text colour of %j as unset on the heading, the link and the mj-text default",
    async (cleared) => {
      const content = makeContent([
        createTitleBlock({
          content: '<p><a href="https://example.com">TitleLink</a></p>',
          level: 2,
          color: "",
        }),
      ]);
      content.settings.textColor = cleared;
      content.settings.linkColor = "";
      const mjml = await renderToMjml(content);

      expect(mjml).toContain('<mj-text font-size="14px" />');
      expect(mjml).not.toContain('color="   "');
      expect(mjml).toContain(
        '<h2 style="margin:0;font-size:28px;line-height:1.3;font-weight:700;mso-line-height-alt:36.4px;font-family: Arial, sans-serif">',
      );
      expect(mjml).toContain(
        '<a href="https://example.com" style="text-decoration:underline">TitleLink</a>',
      );
    },
  );

  it.each(["", "   "])(
    "reads a document link colour of %j as unset and falls back to the text colour",
    async (cleared) => {
      const content = makeContent(paragraphWithLink());
      content.settings.textColor = TEXT;
      content.settings.linkColor = cleared;
      const mjml = await renderToMjml(content);

      expect(mjml).toContain(
        "a { color: inherit; text-decoration: underline; }",
      );
      expect(mjml).toContain(
        `<a href="https://example.com" style="color:${TEXT};text-decoration:underline">Link</a>`,
      );
    },
  );

  it.each(["", "   "])(
    "keeps a cleared title colour's document fallback inside a layout wrapper (%j)",
    async (cleared) => {
      const layout = makeContent([
        createWrapperBlock({
          styles: {
            backgroundColor: "#ffffff",
            padding: { top: 0, right: 0, bottom: 0, left: 0 },
          },
          children: [createSlotBlock()],
        }),
      ]);
      const content = makeContent([
        createTitleBlock({
          content: '<p><a href="https://example.com">TitleLink</a></p>',
          level: 2,
          color: cleared,
        }),
      ]);
      content.settings.textColor = TEXT;
      const mjml = await renderToMjml(content, { layout });

      expect(mjml).toContain("<mj-wrapper");
      expect(mjml).toContain(
        `<h2 style="margin:0;font-size:28px;color:${TEXT};line-height:1.3;font-weight:700;mso-line-height-alt:36.4px;font-family: Arial, sans-serif">`,
      );
      expect(mjml).toContain(
        `<a href="https://example.com" style="color:${TEXT};text-decoration:underline">TitleLink</a>`,
      );
    },
  );

  it("inlines a table-cell link inside a section wrapper", async () => {
    const content = makeContent([
      createSectionBlock({
        wrapper: {
          backgroundColor: "#eeeeee",
          padding: { top: 8, right: 8, bottom: 8, left: 8 },
        },
        children: [[tableWithCell(CELL_LINK)]],
      }),
    ]);
    content.settings.linkColor = LINK;
    const mjml = await renderToMjml(content);

    expect(mjml).toContain('background-color="#eeeeee"');
    expect(mjml).toContain(
      `<a href="https://example.com" style="color:${LINK};text-decoration:underline">CellLink</a>`,
    );
  });

  it.each(["", "   "])(
    "reads a layout wrapper background of %j as unset",
    async (cleared) => {
      const layout = makeContent([
        createWrapperBlock({
          styles: {
            backgroundColor: cleared,
            padding: { top: 0, right: 0, bottom: 0, left: 0 },
          },
          children: [createSlotBlock()],
        }),
      ]);
      const mjml = await renderToMjml(
        makeContent([createParagraphBlock({ content: "<p>Inside</p>" })]),
        { layout },
      );
      const wrapper = /<mj-wrapper\b[^>]*>/.exec(mjml)?.[0];

      expect(wrapper).toBeDefined();
      expect(wrapper).not.toContain("background-color");
    },
  );

  it.each(["", "   "])(
    "reads a section wrapper background of %j as unset",
    async (cleared) => {
      const mjml = await renderToMjml(
        makeContent([
          createSectionBlock({
            wrapper: {
              backgroundColor: cleared,
              padding: { top: 0, right: 0, bottom: 0, left: 0 },
            },
            children: [[createParagraphBlock({ content: "<p>Inside</p>" })]],
          }),
        ]),
      );
      const wrapper = /<mj-wrapper\b[^>]*>/.exec(mjml)?.[0];

      expect(wrapper).toBeDefined();
      expect(wrapper).not.toContain("background-color");
    },
  );

  it.each(["", "   "])(
    "keeps the document text colour when a mobile font size is set and the title colour is %j",
    async (cleared) => {
      const title = createTitleBlock({
        content: '<p><a href="https://example.com">TitleLink</a></p>',
        level: 2,
        color: cleared,
        mobile: { fontSize: 22 },
      });
      const content = makeContent([title]);
      content.settings.textColor = TEXT;
      const mjml = await renderToMjml(content);

      expect(mjml).toContain(
        `<h2 style="margin:0;font-size:28px;color:${TEXT};line-height:1.3;font-weight:700;mso-line-height-alt:36.4px;font-family: Arial, sans-serif">`,
      );
      expect(mjml).toContain(
        `<a href="https://example.com" style="color:${TEXT};text-decoration:underline">TitleLink</a>`,
      );
      expect(mjml).toContain(
        `.tpl-m-${title.id} * { font-size: 22px !important; }`,
      );
    },
  );

  it("inlines a table-cell link when a mobile font size is set", async () => {
    const table = tableWithCell(CELL_LINK, { mobile: { fontSize: 18 } });
    const mjml = await renderToMjml(makeContent([table]));

    expect(mjml).toContain(CELL_LINK_STYLE);
    expect(mjml).toContain(
      `.tpl-m-${table.id} * { font-size: 18px !important; }`,
    );
  });
});

describe("firstSetColor", () => {
  it("skips empty and whitespace-only colours", () => {
    expect(firstSetColor("", "  ", "#abc")).toBe("#abc");
  });

  it("trims a set colour", () => {
    expect(firstSetColor(" #abc ")).toBe("#abc");
  });

  it("returns undefined when every colour is unset", () => {
    expect(firstSetColor("", "  ", undefined)).toBeUndefined();
  });

  it("tolerates null", () => {
    expect(firstSetColor(null, "#abc")).toBe("#abc");
  });
});

/**
 * The enclosing colour a link takes is the one CSS computes for its parent:
 * the last `color` declaration of each element, where `inherit` and `unset`
 * take the parent's colour and an empty declaration is dropped.
 */
describe("enclosing colour follows the cascade — round-trip through MJML compiler", () => {
  const GREEN = "#00aa00";

  it.each([
    ["inherit", "createParagraphBlock"],
    ["unset", "createParagraphBlock"],
    ["inherit", "createTitleBlock"],
    ["unset", "createTitleBlock"],
    ["inherit", "tableCell"],
    ["unset", "tableCell"],
  ] as const)(
    "gives a link the parent colour when a later color:%s wins (%s)",
    async (keyword, factory) => {
      const inner = `<span style="color:${GREEN}"><span style="color:#ff0000;color:${keyword}"><a href="/">Go</a></span></span>`;
      const markup = `<p>${inner}</p>`;
      const block =
        factory === "createTitleBlock"
          ? createTitleBlock({ content: markup, level: 2 })
          : factory === "tableCell"
            ? tableWithCell(inner)
            : createParagraphBlock({ content: markup });
      const html = await compile(await renderToMjml(makeContent([block])));

      expect(anchorStyle(html, "Go")).toBe(
        `color:${GREEN};text-decoration:underline`,
      );
    },
  );

  it.each([
    // An empty declaration is dropped, so the earlier value stands.
    ["color:#ff0000;color: ", "#ff0000"],
    ["color:#ff0000;color:!important", "#ff0000"],
  ])("reads the winning colour of %j", (style, expected) => {
    const html = `<span style="color:${GREEN}"><span style="${style}"><a href="/">Go</a></span></span>`;
    expect(inlineLinkStyles(html, { underline: true })).toContain(
      `<a href="/" style="color:${expected};text-decoration:underline">`,
    );
  });

  it.each([
    ['<font color="#ff0000" style="color: "><a href="/">Go</a></font>'],
    ['<font color="#ff0000" style="color:;"><a href="/">Go</a></font>'],
  ])("keeps a font colour under an empty color declaration: %s", (html) => {
    expect(inlineLinkStyles(html, { underline: true }, GREEN)).toContain(
      '<a href="/" style="color:#ff0000;text-decoration:underline">',
    );
  });

  it("lets an inherited style colour beat a font colour", () => {
    const html = `<span style="color:${GREEN}"><font color="#ff0000" style="color:inherit"><a href="/">Go</a></font></span>`;
    expect(inlineLinkStyles(html, { underline: true })).toContain(
      `<a href="/" style="color:${GREEN};text-decoration:underline">`,
    );
  });

  it("adds a colour to an anchor whose own color declaration is empty", () => {
    expect(
      inlineLinkStyles(
        '<a href="/" style="color: ">Go</a>',
        { underline: true },
        GREEN,
      ),
    ).toBe(
      `<a href="/" style="color:${GREEN};text-decoration:underline;color: ">Go</a>`,
    );
  });

  it("leaves an anchor's own color:inherit as written", () => {
    expect(
      inlineLinkStyles(
        '<a href="/" style="color:inherit">Go</a>',
        { underline: true },
        GREEN,
      ),
    ).toBe(
      '<a href="/" style="text-decoration:underline;color:inherit">Go</a>',
    );
  });
});
