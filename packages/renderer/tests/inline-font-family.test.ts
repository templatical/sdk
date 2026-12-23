import { describe, expect, it } from "vitest";
import mjml2html from "mjml";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
  createTitleBlock,
} from "@templatical/types";
import { renderToMjml } from "../src";
import {
  effectiveInlineFontFamily,
  resolveInlineFontFamilies,
} from "../src/rich-text";
import { expectLinear } from "./helpers/expectLinear";

const customFonts = [
  {
    name: "Montserrat",
    url: "https://fonts.example.com/montserrat.css",
    fallback: "Arial, Helvetica, sans-serif",
  },
];

// Outlook's line-height annotation is covered by its own renderer suite.
function withoutOutlookLineHeight(mjml: string): string {
  return mjml.replace(/;?mso-line-height-alt:[\d.]+px/g, "");
}

async function render(
  content: string,
  options: Parameters<typeof renderToMjml>[1] = {},
) {
  const template = createDefaultTemplateContent();
  return withoutOutlookLineHeight(
    await renderToMjml(
      { ...template, blocks: [createParagraphBlock({ content })] },
      { customFonts, ...options },
    ),
  );
}

describe("inline rich-text font fallbacks", () => {
  it("reads a font-family declaration with inner whitespace in linear time", () => {
    const makeHtml = (n: number) =>
      `<p style="font-family:Arial,${" ".repeat(n)}x">Hi</p>`;
    expect(resolveInlineFontFamilies(makeHtml(4000), (family) => family)).toBe(
      makeHtml(4000),
    );
    expectLinear((n) => {
      const html = makeHtml(n);
      return () => resolveInlineFontFamilies(html, (family) => family);
    }, 4000);
  });

  it("reads an effective font declaration with inner whitespace in linear time", () => {
    const makeTag = (n: number) =>
      `<p style="font-family:Arial,${" ".repeat(n)}x">`;
    expect(effectiveInlineFontFamily(makeTag(4000), (family) => family)).toBe(
      `Arial,${" ".repeat(4000)}x`,
    );
    expectLinear((n) => {
      const tag = makeTag(n);
      return () => effectiveInlineFontFamily(tag, (family) => family);
    }, 4000);
  });

  it("reads a font shorthand with a long size digit run in linear time", () => {
    const makeTag = (n: number) => `<p style="font:${"1".repeat(n)}x Arial">`;
    expect(effectiveInlineFontFamily(makeTag(4000), (family) => family)).toBe(
      undefined,
    );
    expectLinear((n) => {
      const tag = makeTag(n);
      return () => effectiveInlineFontFamily(tag, (family) => family);
    }, 4000);
  });

  it("reads a font shorthand with a long line-height digit run in linear time", () => {
    const makeTag = (n: number) =>
      `<p style="font:12px/${"1".repeat(n)}@ Arial">`;
    expect(effectiveInlineFontFamily(makeTag(4000), (family) => family)).toBe(
      undefined,
    );
    expectLinear((n) => {
      const tag = makeTag(n);
      return () => effectiveInlineFontFamily(tag, (family) => family);
    }, 4000);
  });

  it.each(["12.5px/1.5", ".5em/1.5", "12.5px/.8", ".5em/.8"])(
    "reads the family after a decimal size and line-height: %s",
    (sizeAndLineHeight) => {
      expect(
        effectiveInlineFontFamily(
          `<p style="font: ${sizeAndLineHeight} Georgia">`,
          (family) => family,
        ),
      ).toBe("Georgia");
    },
  );

  it("preserves a font declaration's prefix and trailing whitespace", () => {
    expect(
      resolveInlineFontFamilies(
        '<p style="  FONT-FAMILY :  Montserrat  ">Hi</p>',
        (family) =>
          family === "Montserrat" ? "'Montserrat', Arial" : family,
      ),
    ).toBe('<p style="  FONT-FAMILY :  \'Montserrat\', Arial  ">Hi</p>');
  });

  it("leaves a property containing font-family unchanged", () => {
    const html = '<p style="x-font-family: Montserrat">Hi</p>';
    expect(
      resolveInlineFontFamilies(html, (family) =>
        family === "Montserrat" ? "'Montserrat', Arial" : family,
      ),
    ).toBe(html);
  });

  it("expands a custom font on a nested span and preserves its other styles and attributes", async () => {
    const mjml = await render(
      '<p><span title="keep" style="color: red; font-family: Montserrat; font-weight: 700">Hi</span></p>',
    );

    expect(mjml).toContain(
      '<span title="keep" style="color: red; font-family: \'Montserrat\', Arial, Helvetica, sans-serif; font-weight: 700">Hi</span>',
    );
  });

  it("keeps !important on a resolved inline font", async () => {
    const mjml = await render(
      '<p style="font-family: Montserrat !important; color: red">Hi</p>',
    );
    expect(mjml).toContain(
      "<p style=\"font-family: 'Montserrat', Arial, Helvetica, sans-serif !important; color: red\">Hi</p>",
    );
  });

  it.each(["&#59;", "&#x3b;", "&semi;"])(
    "splits declarations at an encoded %s separator",
    async (separator) => {
      const mjml = await render(
        `<p style="font-family: Montserrat${separator} color: red">Hi</p>`,
      );
      expect(mjml).toContain(
        `<p style="font-family: 'Montserrat', Arial, Helvetica, sans-serif; color: red">Hi</p>`,
      );
      const compiled = await mjml2html(mjml);
      expect(compiled.errors).toEqual([]);
      expect(compiled.html).toContain("color: red");
    },
  );

  it("resolves a hex escape inside a quoted font family", async () => {
    const mjml = await render(
      `<p style="font-family: 'M\\6f ntserrat'; color: red">Hi</p>`,
    );
    expect(mjml).toContain(
      `<p style="font-family: 'Montserrat', Arial, Helvetica, sans-serif; color: red">Hi</p>`,
    );
  });

  it("keeps a double quote in a configured font inside a double-quoted style attribute", async () => {
    const mjml = await render(
      '<p style="font-family: Rock &quot;n&quot; Roll; color: red">Hi</p>',
      {
        customFonts: [
          {
            name: 'Rock "n" Roll',
            url: "https://fonts.example.com/rock.css",
            fallback: "Arial, sans-serif",
          },
        ],
      },
    );
    expect(mjml).toContain(
      "<p style=\"font-family: 'Rock \\22 n\\22  Roll', Arial, sans-serif; color: red\">Hi</p>",
    );
    const result = await mjml2html(mjml);
    expect(result.errors).toEqual([]);
    expect(result.html).toContain("Rock \\22 n\\22  Roll");
    expect(result.html).toContain("color: red");
  });

  it.each([
    ["&quot;", "&quot;"],
    ["&#34;", "&#34;"],
    ["&#x22;", "&#x22;"],
    ["&apos;", "&apos;"],
    ["&#39;", "&#39;"],
    ["&#x27;", "&#x27;"],
  ])(
    "keeps a semicolon inside a family quoted with %s",
    async (open, close) => {
      const mjml = await render(
        `<p style="font-family: ${open}Acme; Display${close}; color: red">Hi</p>`,
        {
          customFonts: [
            {
              name: "Acme; Display",
              url: "https://fonts.example.com/acme.css",
              fallback: "Arial, sans-serif",
            },
          ],
        },
      );
      expect(mjml).toContain(
        "<p style=\"font-family: 'Acme; Display', Arial, sans-serif; color: red\">Hi</p>",
      );
    },
  );

  it("keeps a semicolon inside a CSS function before the font declaration", async () => {
    const mjml = await render(
      '<p style="background-image: url(data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E); font-family: Montserrat">Hi</p>',
    );
    expect(mjml).toContain(
      "<p style=\"background-image: url(data:image/svg+xml;utf8,%3Csvg%3E%3C/svg%3E); font-family: 'Montserrat', Arial, Helvetica, sans-serif\">Hi</p>",
    );
  });

  it("keeps an escaped encoded quote inside a URL from hiding the font declaration", async () => {
    const mjml = await render(
      '<p style="background-image: url(icon\\&quot;.svg); font-family: Montserrat">Hi</p>',
    );
    expect(mjml).toContain(
      "<p style=\"background-image: url(icon\\22 .svg); font-family: 'Montserrat', Arial, Helvetica, sans-serif\">Hi</p>",
    );
  });

  it("treats an encoded backslash before an encoded quote as a CSS escape", async () => {
    const mjml = await render(
      '<p style="background-image: url(icon&#92;&apos;.svg); font-family: Montserrat">Hi</p>',
    );
    expect(mjml).toContain(
      "<p style=\"background-image: url(icon\\'.svg); font-family: 'Montserrat', Arial, Helvetica, sans-serif\">Hi</p>",
    );
  });

  it("preserves an encoded escaped apostrophe in a single-quoted style attribute", async () => {
    const mjml = await render(
      "<p style='background-image: url(icon&#92;&apos;.svg); font-family: Montserrat'>Hi</p>",
    );
    expect(mjml).toContain(
      "<p style='background-image: url(icon\\27 .svg); font-family: \"Montserrat\", Arial, Helvetica, sans-serif'>Hi</p>",
    );
  });

  it("ignores encoded quotes inside CSS comments before a font declaration", async () => {
    const mjml = await render(
      '<p style="color: red /* &quot; */; font-family: Montserrat">Hi</p>',
    );
    expect(mjml).toContain(
      "<p style=\"color: red /* ' */; font-family: 'Montserrat', Arial, Helvetica, sans-serif\">Hi</p>",
    );
  });

  it("recognizes a CSS comment closed by an encoded slash", async () => {
    const mjml = await render(
      '<p style="color: red /* note *&#47;; font-family: Montserrat">Hi</p>',
    );
    expect(mjml).toContain(
      "<p style=\"color: red /* note */; font-family: 'Montserrat', Arial, Helvetica, sans-serif\">Hi</p>",
    );
  });

  it("does not read a slash-star sequence inside a URL as a CSS comment", async () => {
    const mjml = await render(
      '<p style="background-image: url(https://cdn.example.com/*logo.svg); font-family: Montserrat">Hi</p>',
    );
    expect(mjml).toContain(
      "<p style=\"background-image: url(https://cdn.example.com/*logo.svg); font-family: 'Montserrat', Arial, Helvetica, sans-serif\">Hi</p>",
    );
  });

  it("keeps a slash-star sequence inside a URL with an encoded function name", async () => {
    const mjml = await render(
      '<p style="background-image: u&#114;l(https://cdn.example.com/*logo.svg); font-family: Montserrat">Hi</p>',
    );
    expect(mjml).toContain(
      "<p style=\"background-image: url(https://cdn.example.com/*logo.svg); font-family: 'Montserrat', Arial, Helvetica, sans-serif\">Hi</p>",
    );
  });

  it.each(["Acme\\; Display", "Acme\\3b  Display"])(
    "matches %s as an escaped custom font name",
    async (family) => {
      const mjml = await render(`<p style="font-family: ${family}">Hi</p>`, {
        customFonts: [
          {
            name: "Acme; Display",
            url: "https://fonts.example.com/acme.css",
            fallback: "Helvetica, sans-serif",
          },
        ],
        defaultFallbackFont: "Arial, sans-serif",
      });
      expect(mjml).toContain(
        "<p style=\"font-family: 'Acme; Display', Helvetica, sans-serif\">Hi</p>",
      );
    },
  );

  it("uses the CSS replacement character for an out-of-range font escape", async () => {
    const mjml = await render(
      '<p style="font-family: Bad\\110000 Font">Hi</p>',
    );
    expect(mjml).toContain(
      "<p style=\"font-family: 'Bad�Font', Arial, sans-serif\">Hi</p>",
    );
  });

  it("decodes an escaped apostrophe in an unknown font before adding a fallback", async () => {
    const mjml = await render(
      '<p style="font-family: O\\27 Neil Sans">Hi</p>',
      {
        customFonts: [],
      },
    );
    expect(mjml).toContain(
      "<p style=\"font-family: 'O\\'Neil Sans', Arial, sans-serif\">Hi</p>",
    );
    const compiled = await mjml2html(mjml);
    expect(compiled.errors).toEqual([]);
    expect(compiled.html).toContain("O\\'Neil Sans");
  });

  it("keeps an escaped CSS-wide font keyword as a keyword", async () => {
    const mjml = await render('<p style="font-family: \\69 nherit">Hi</p>', {
      customFonts: [],
    });
    expect(mjml).toContain('<p style="font-family: inherit">Hi</p>');
  });

  it("expands a built-in font on a list item", async () => {
    const mjml = await render(
      '<ul><li style="font-family: Georgia">One</li></ul>',
    );
    expect(mjml).toContain('<li style="font-family: Georgia, serif">One</li>');
  });

  it("uses the configured default fallback for an unknown single family", async () => {
    const mjml = await render('<p style="font-family: Papyrus">Hi</p>', {
      defaultFallbackFont: "Georgia, serif",
    });
    expect(mjml).toContain(
      "<p style=\"font-family: 'Papyrus', Georgia, serif\">Hi</p>",
    );
  });

  it("uses the default fallback when a custom font has none", async () => {
    const mjml = await render('<p style="font-family: Montserrat">Hi</p>', {
      customFonts: [
        { name: "Montserrat", url: "https://fonts.example.com/montserrat.css" },
      ],
      defaultFallbackFont: "Georgia, serif",
    });
    expect(mjml).toContain(
      "<p style=\"font-family: 'Montserrat', Georgia, serif\">Hi</p>",
    );
  });

  it("keeps quoted fallback families valid in a double-quoted style attribute", async () => {
    const mjml = await render('<p style="font-family: Montserrat">Hi</p>', {
      customFonts: [
        {
          name: "Montserrat",
          url: "https://fonts.example.com/montserrat.css",
          fallback: '"Helvetica Neue", Arial, sans-serif',
        },
      ],
    });
    expect(mjml).toContain(
      "<p style=\"font-family: 'Montserrat', 'Helvetica Neue', Arial, sans-serif\">Hi</p>",
    );
    const result = await mjml2html(mjml);
    expect(result.errors).toEqual([]);
  });

  it("leaves an existing stack and unrelated markup byte-identical", async () => {
    const content =
      '<p data-font="font-family: Montserrat" style="font-family: Montserrat, \'Trebuchet MS\', sans-serif; color: blue">Hi</p>';
    const mjml = await render(content);
    expect(mjml).toContain(content);
  });

  it("resolves HTML-escaped quotes in both style attribute quote forms", async () => {
    const mjml = await render(
      "<p><span style=\"font-family: &quot;Montserrat&quot;; color: red\">A</span><span style='font-family: &#39;Montserrat&#39;; color: blue'>B</span></p>",
    );
    expect(mjml).toContain(
      "<span style=\"font-family: 'Montserrat', Arial, Helvetica, sans-serif; color: red\">A</span>",
    );
    expect(mjml).toContain(
      "<span style='font-family: \"Montserrat\", Arial, Helvetica, sans-serif; color: blue'>B</span>",
    );
  });

  it("keeps an apostrophe in a custom font name inside a single-quoted attribute", async () => {
    const mjml = await render("<p style='font-family: Ma&#39;am Sans'>Hi</p>", {
      customFonts: [
        { name: "Ma'am Sans", url: "https://fonts.example.com/maam.css" },
      ],
    });
    expect(mjml).toContain(
      "<p style='font-family: \"Ma\\27 am Sans\", Arial, sans-serif'>Hi</p>",
    );
    const result = await mjml2html(mjml);
    expect(result.errors).toEqual([]);
  });

  it("resolves inline fonts in titles, including multiple paragraphs", async () => {
    const template = createDefaultTemplateContent();
    const mjml = withoutOutlookLineHeight(
      await renderToMjml(
        {
          ...template,
          blocks: [
            createTitleBlock({
              content:
                '<p><span style="font-family: Montserrat">A</span></p><p style="font-family: Georgia">B</p>',
            }),
          ],
        },
        { customFonts },
      ),
    );
    expect(mjml).toContain(
      "<span style=\"font-family: 'Montserrat', Arial, Helvetica, sans-serif\">A</span>",
    );
    expect(mjml).toContain('<p style="font-family: Georgia, serif">B</p>');
  });

  it("carries a single title paragraph's font onto the compiled heading", async () => {
    const template = createDefaultTemplateContent();
    const mjml = await renderToMjml(
      {
        ...template,
        blocks: [
          createTitleBlock({
            content: '<p style="font-family: Montserrat; color: red">Hi</p>',
          }),
        ],
      },
      { customFonts },
    );
    expect(mjml).toContain(
      `style="margin:0;font-size:28px;color:#1a1a1a;line-height:1.3;font-weight:700;`,
    );
    const compiled = await mjml2html(mjml);
    expect(compiled.errors).toEqual([]);
    expect(compiled.html).toMatch(
      /<h2[^>]*style="[^"]*font-family: 'Montserrat', Arial, Helvetica, sans-serif/,
    );
  });

  it("keeps an important title font ahead of a later normal declaration", async () => {
    const template = createDefaultTemplateContent();
    const mjml = await renderToMjml(
      {
        ...template,
        blocks: [
          createTitleBlock({
            content:
              '<p style="font-family: Georgia !important; font-family: Montserrat">Hi</p>',
          }),
        ],
      },
      { customFonts },
    );
    const compiled = await mjml2html(mjml);
    expect(compiled.errors).toEqual([]);
    expect(compiled.html).toMatch(
      /<h2[^>]*font-family: Georgia, serif !important/,
    );
  });

  it("uses a later font shorthand on the compiled heading", async () => {
    const template = createDefaultTemplateContent();
    const mjml = await renderToMjml({
      ...template,
      blocks: [
        createTitleBlock({
          content: '<p style="font-family: Georgia; font: 16px Arial">Hi</p>',
        }),
      ],
    });
    const compiled = await mjml2html(mjml);
    expect(compiled.errors).toEqual([]);
    expect(compiled.html).toMatch(/<h2[^>]*font-family: Arial, sans-serif/);
  });

  it("keeps a later important family ahead of an earlier shorthand", async () => {
    const template = createDefaultTemplateContent();
    const mjml = await renderToMjml({
      ...template,
      blocks: [
        createTitleBlock({
          content:
            '<p style="font-family: Georgia !important; font: 16px Arial">Hi</p>',
        }),
      ],
    });
    const compiled = await mjml2html(mjml);
    expect(compiled.errors).toEqual([]);
    expect(compiled.html).toMatch(
      /<h2[^>]*font-family: Georgia, serif !important/,
    );
  });

  it("keeps an important font shorthand ahead of a later normal family", async () => {
    const template = createDefaultTemplateContent();
    const mjml = await renderToMjml({
      ...template,
      blocks: [
        createTitleBlock({
          content:
            '<p style="font: 16px Arial !important; font-family: Georgia">Hi</p>',
        }),
      ],
    });
    const compiled = await mjml2html(mjml);
    expect(compiled.errors).toEqual([]);
    expect(compiled.html).toMatch(
      /<h2[^>]*font-family: Arial, sans-serif !important/,
    );
  });

  it.each([
    ["font-family: Georgia; font: 1in Arial", "Arial, sans-serif"],
    ["font-family: Georgia; /* note */ font: 16px Arial", "Arial, sans-serif"],
    ["font-family: Georgia; font: 16px inherit", "Georgia, serif"],
    ["font-family: Georgia; font: 1banana Arial", "Georgia, serif"],
    [
      "font-family: Georgia; font: inherit !important; font-family: Arial",
      "inherit !important",
    ],
  ])("selects the effective title font from %s", async (style, expected) => {
    const template = createDefaultTemplateContent();
    const mjml = await renderToMjml({
      ...template,
      blocks: [createTitleBlock({ content: `<p style="${style}">Hi</p>` })],
    });
    const compiled = await mjml2html(mjml);
    expect(compiled.errors).toEqual([]);
    const headingStyle = /<h2[^>]*style="([^"]*)"/.exec(compiled.html)?.[1];
    expect(headingStyle).toContain(`font-family: ${expected}`);
  });

  it("reads an escaped font name in a title shorthand", async () => {
    const template = createDefaultTemplateContent();
    const mjml = await renderToMjml(
      {
        ...template,
        blocks: [
          createTitleBlock({
            content: `<p style="font-family: Georgia; font: 16px 'M\\6f ntserrat'">Hi</p>`,
          }),
        ],
      },
      { customFonts },
    );
    const compiled = await mjml2html(mjml);
    expect(compiled.errors).toEqual([]);
    const headingStyle = /<h2[^>]*style="([^"]*)"/.exec(compiled.html)?.[1];
    expect(headingStyle).toContain(
      "font-family: 'Montserrat', Arial, Helvetica, sans-serif",
    );
  });

  it("keeps an unclosed paragraph as title content", async () => {
    const template = createDefaultTemplateContent();
    const mjml = await renderToMjml({
      ...template,
      blocks: [createTitleBlock({ content: "<p>Hi" })],
    });
    expect(mjml).toContain("<h2 style=");
    expect(mjml).toContain(">\u003cp>Hi</h2>");
  });

  it("keeps a paragraph with an unclosed opening attribute as title content", async () => {
    const template = createDefaultTemplateContent();
    const mjml = await renderToMjml({
      ...template,
      blocks: [createTitleBlock({ content: '<p title="unclosed>Hi' })],
    });
    expect(mjml).toContain('<p title="unclosed>Hi');
  });

  it("keeps MSO conditional comments untouched", async () => {
    const comment =
      '<!--[if mso]><span style="font-family: Montserrat">Outlook</span><![endif]-->';
    const mjml = await render(
      `<p>${comment}<span style="font-family: Montserrat">Hi</span></p>`,
    );
    expect(mjml).toContain(comment);
    expect(mjml).toContain(
      "<span style=\"font-family: 'Montserrat', Arial, Helvetica, sans-serif\">Hi</span>",
    );
  });

  it("keeps the resolved custom stack in the compiled email HTML", async () => {
    const mjml = await render(
      '<p><span style="font-family: Montserrat">Hi</span></p>',
    );
    const result = await mjml2html(mjml);
    expect(result.errors).toEqual([]);
    expect(result.html).toContain(
      "font-family: 'Montserrat', Arial, Helvetica, sans-serif",
    );
    expect(result.html).not.toMatch(/font-family:\s*Montserrat\s*[;"']/);
  });
});
