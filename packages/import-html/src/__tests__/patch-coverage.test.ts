import { load } from "cheerio";
import type { Cheerio } from "cheerio";
import type { Element } from "domhandler";
import { describe, expect, it } from "vitest";
import { convertElement, isButtonCell } from "../block-mapper";
import { convertHtmlTemplate } from "../converter";
import {
  parseStyleSheet,
  readLinkUnderline,
  resolveCssStyles,
} from "../css-resolver";
import { readCssBackground } from "../style-parser";

describe("patch coverage — paragraph scanning", () => {
  function contentOf(inner: string): string {
    const $ = load(`<div style="color:#cc0000">${inner}</div>`);
    const result = convertElement($("div") as Cheerio<Element>, $);
    if (result?.block.type !== "paragraph") {
      throw new Error("expected a paragraph");
    }
    return result.block.content;
  }

  it("ignores a closing paragraph tag inside a comment", () => {
    expect(contentOf("<p>First<!-- </p> -->second</p>")).toBe(
      '<p><span style="color: #cc0000">First<!-- </p> -->second</span></p>',
    );
  });

  it("leaves an unclosed comment after a paragraph intact", () => {
    expect(contentOf("<p>First</p><!-- unclosed </p>")).toBe(
      '<p><span style="color: #cc0000">First</span></p><!-- unclosed </p></div>-->',
    );
  });

  it("treats a script's legacy comment as script text and styles the paragraph after its close", () => {
    expect(contentOf("<script><!-- <p>Script</script><p>Visible</p>")).toBe(
      '<script><!-- <p>Script</script><p><span style="color: #cc0000">Visible</span></p>',
    );
  });

  it("ignores a self-closing paragraph marker with trailing whitespace in script text", () => {
    expect(contentOf("<script><p /   ></script><p>Visible</p>")).toBe(
      '<script><p /   ></script><p><span style="color: #cc0000">Visible</span></p>',
    );
  });

  it("does not invent a styled paragraph for a comment-only fragment", () => {
    expect(contentOf("<p>First</p><!--x--><pre>Second</pre>")).toBe(
      '<p><span style="color: #cc0000">First</span></p><!--x--><pre>Second</pre>',
    );
  });

  it("leaves a comment containing a paragraph start as unstyled text", () => {
    expect(contentOf("<!-- <p> -->Text")).toBe("<!-- <p> -->Text");
  });

  it("ignores a stray close tag and an ordinary less-than sign in script text", () => {
    const result = contentOf("<script>var x = 1 < 3; </p></script><p>Hi</p>");
    expect(result).toContain("1 < 3; </p></script>");
    expect(result).toContain('<p><span style="color: #cc0000">Hi</span></p>');
  });

  it("passes a processing instruction beside a paragraph", () => {
    const $ = load('<div style="color:#cc0000"><?go?><p>Hi</p></div>', {
      xmlMode: true,
    });
    const result = convertElement($("div") as Cheerio<Element>, $);
    if (result?.block.type !== "paragraph") {
      throw new Error("expected a paragraph");
    }
    expect(result.block.content).toBe(
      '<?go?><p><span style="color: #cc0000">Hi</span></p>',
    );
  });
});

describe("patch coverage — CSS cascade", () => {
  it("honors escapes inside top-level quoted CSS and @import strings", () => {
    expect(
      parseStyleSheet('@import url("odd\\";{name}.css"); p { color: red; }'),
    ).toEqual([{ selectors: ["p"], declarations: { color: "red" } }]);

    const $ = load(
      '<style>p { background-image: url("hero\\";v2.png"); color: blue; }</style><p>Hi</p>',
    );
    resolveCssStyles($);
    expect($("p").attr("style")).toBe(
      'background-image: url("hero\\";v2.png"); color: blue',
    );
  });

  it("keeps earlier important declarations and drops empty declarations", () => {
    expect(
      parseStyleSheet(
        "p { : red; color: ; color: blue !important; color: green; margin: 4px }",
      ),
    ).toEqual([
      {
        selectors: ["p"],
        declarations: { color: "blue", margin: "4px" },
        important: { color: true },
      },
    ]);
  });

  it("keeps important link decoration against a later normal rule", () => {
    const $ = load(
      "<style>a { text-decoration: none !important } a { text-decoration: underline }</style><a>Go</a>",
    );
    expect(readLinkUnderline($)).toBe(false);
  });

  it("resolves attribute, universal, class and type specificity", () => {
    const $ = load(
      '<style>p[data-role="lead"] { color: red } * { color: blue } p.lead { font-size: 15px } p { font-size: 12px }</style>' +
        '<p class="lead" data-role="lead">Hi</p>',
    );
    resolveCssStyles($);
    expect($("p").attr("style")).toBe("color: red; font-size: 15px");
  });

  it("resolves quoted and escaped attribute selectors", () => {
    const $ = load(
      '<style>p[data-x="a\\]b"] { color: red } p { color: blue }</style>' +
        '<p data-x="a]b">Hi</p>',
    );
    resolveCssStyles($);
    expect($("p").attr("style")).toBe("color: red");
  });

  it("resolves an escaped class name", () => {
    const $ = load(
      '<style>p.a\\31 { color: red } p { color: blue }</style><p class="a1">Hi</p>',
    );
    resolveCssStyles($);
    expect($("p").attr("style")).toBe("color: red");
  });

  it("does not let a later normal rule replace an important rule", () => {
    const $ = load(
      "<style>p { color: red !important } p { color: blue }</style><p>Hi</p>",
    );
    resolveCssStyles($);
    expect($("p").attr("style")).toBe("color: red");
  });
});

describe("patch coverage — imported content", () => {
  it("does not store an empty hidden preheader", () => {
    const result = convertHtmlTemplate(
      '<div style="display:none">   </div><p>Visible</p>',
    );
    expect(result.content.settings.preheaderText).toBeUndefined();
    expect(JSON.stringify(result.content.blocks)).toContain("Visible");
  });

  it("preserves a background URL that ends with an escape", () => {
    expect(
      readCssBackground(
        { "background-image": 'url("broken\\' },
        "Section",
        600,
      ),
    ).toBeNull();
  });

  it("reports an SVG dropped from a whole-cell button", () => {
    const $ = load(
      '<table><tr><td><a href="https://x.test" style="background:#123456">' +
        '<svg><circle r="4"></circle></svg>Go</a></td></tr></table>',
    );
    const $cell = $("td") as Cheerio<Element>;
    expect(isButtonCell($cell, $).match).toBe(true);
    expect(isButtonCell($cell, $).anchor?.attr("href")).toBe("https://x.test");
    const result = convertHtmlTemplate($.html());
    const section = result.content.blocks[0];
    if (section.type !== "section") throw new Error("expected section");
    const button = section.children[0][0];
    if (button.type !== "button") throw new Error("expected button");
    expect(button.text).toBe("Go");
    expect(button.url).toBe("https://x.test");
    expect(
      result.report.entries.find((entry) => entry.sourceTag === "td"),
    ).toEqual({
      sourceTag: "td",
      templaticalBlockType: "button",
      status: "approximated",
      note: "An SVG inside the link is not carried.",
    });
  });

  it("keeps a replaced element outside a styled link", () => {
    const $ = load(
      '<table><tr><td><img src="https://x.test/icon.png" alt="">' +
        '<a href="https://x.test" style="background:#123456">Go</a></td></tr></table>',
    );
    const $cell = $("td") as Cheerio<Element>;
    expect(isButtonCell($cell, $).match).toBe(false);
  });
});

describe("patch coverage — nested painted bands", () => {
  it("reports an outer image replaced by a nearer colored wrapper", () => {
    const result = convertHtmlTemplate(
      '<table role="presentation" width="100%" background="https://x.test/outer.png"><tr><td>' +
        '<table role="presentation" width="480" style="width:100%" bgcolor="#222222"><tr><td>' +
        '<table role="presentation" width="480"><tr><td><p>Content</p></td></tr></table>' +
        "</td></tr></table></td></tr></table>",
    );
    const section = result.content.blocks[0];
    if (section.type !== "section") throw new Error("expected a section");
    expect(section.wrapper?.backgroundColor).toBe("#222222");
    expect(section.wrapper?.backgroundImage).toBeUndefined();
    expect(
      result.report.entries.find(
        (entry) => entry.templaticalBlockType === "section",
      ),
    ).toMatchObject({
      status: "approximated",
      note: expect.stringContaining(
        "background image https://x.test/outer.png",
      ),
    });
  });

  it("keeps matching nested wrapper colors without a dropped-paint note", () => {
    const result = convertHtmlTemplate(
      '<table role="presentation" width="100%" bgcolor="#222222"><tr><td>' +
        '<table role="presentation" width="480" style="width:100%" bgcolor="#222222"><tr><td>' +
        '<table role="presentation" width="480"><tr><td><p>Content</p></td></tr></table>' +
        "</td></tr></table></td></tr></table>",
    );
    const section = result.content.blocks[0];
    if (section.type !== "section") throw new Error("expected a section");
    expect(section.wrapper?.backgroundColor).toBe("#222222");
    expect(
      result.report.entries.find(
        (entry) => entry.templaticalBlockType === "section",
      ),
    ).toMatchObject({ status: "converted" });
  });

  it("appends the outer-paint note to an existing section approximation", () => {
    const result = convertHtmlTemplate(
      '<table role="presentation" width="100%" bgcolor="#111111"><tr><td>' +
        '<table role="presentation" width="480" style="width:100%" background="https://x.test/inner.png"><tr><td>' +
        '<table role="presentation" width="480"><tr><td><p>One</p></td></tr><tr><td><p>Two</p></td></tr></table>' +
        "</td></tr></table></td></tr></table>",
    );
    const sections = result.content.blocks;
    expect(sections).toHaveLength(2);
    expect(
      sections[0].type === "section" &&
        sections[0].wrapper?.backgroundImage?.url,
    ).toBe("https://x.test/inner.png");
    const notes = result.report.entries
      .filter((entry) => entry.templaticalBlockType === "section")
      .map((entry) => entry.note);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toContain("behind 2 sections");
    expect(notes[0]).toContain("outer band colour #111111");
  });

  it("appends a horizontal-inset note after the band-image spread note", () => {
    const result = convertHtmlTemplate(
      '<table role="presentation" width="100%" background="https://x.test/band.png"><tr>' +
        '<td style="padding: 8px 12px">' +
        '<table role="presentation" width="480"><tr><td><p>One</p></td></tr><tr><td><p>Two</p></td></tr></table>' +
        "</td></tr></table>",
    );
    expect(result.content.settings.width).toBe(480);
    const notes = result.report.entries
      .filter((entry) => entry.templaticalBlockType === "section")
      .map((entry) => entry.note);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toContain("behind 2 sections");
    expect(notes[0]).toContain("horizontal inset (left 12px, right 12px)");
  });
});
