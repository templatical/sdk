import { describe, expect, it } from "vitest";
import type {
  ButtonBlock,
  DividerBlock,
  ImageBlock,
  ParagraphBlock,
  SpacerBlock,
  TitleBlock,
} from "@templatical/types";
import { convertLeaf, type MapContext } from "../block-mapper";
import { readGlobalStyle } from "../global-style";
import type { TopolNode } from "../types";
import { expectLinear } from "./expectLinear";

function ctx(
  rootAttrs: Record<string, unknown> = {},
  columnWidth = 600,
): MapContext {
  const style = readGlobalStyle(
    { tagName: "mj-global-style", attributes: rootAttrs } as never,
    undefined,
    [],
  );
  return { style, columnWidth };
}

const node = (
  tagName: string,
  attributes: Record<string, unknown> = {},
  content?: string,
): TopolNode =>
  ({
    tagName,
    attributes,
    ...(content === undefined ? {} : { content }),
  }) as TopolNode;

describe("mj-text", () => {
  it("converts a heading to a title block", () => {
    const r = convertLeaf(
      node("mj-text", { align: "center" }, "<h2>Welcome</h2>"),
      ctx(),
    )!;
    const block = r.block as TitleBlock;
    expect(block.type).toBe("title");
    expect(block.level).toBe(2);
    expect(block.content).toBe("Welcome");
    expect(block.textAlign).toBe("center");
    expect(r.entry).toEqual({
      sourceTag: "mj-text",
      templaticalBlockType: "title",
      status: "converted",
    });
  });

  it("reports a clamped heading level as approximated", () => {
    const r = convertLeaf(node("mj-text", {}, "<h5>Small</h5>"), ctx())!;
    expect((r.block as TitleBlock).level).toBe(4);
    expect(r.entry.status).toBe("approximated");
    expect(r.entry.note).toBe(
      "Heading level h5 clamped to 4 — Templatical titles support h1-h4.",
    );
  });

  it("converts ordinary rich text to a paragraph, preserving markup", () => {
    const r = convertLeaf(
      node("mj-text", {}, "<p>Hello <strong>you</strong></p>"),
      ctx(),
    )!;
    expect((r.block as ParagraphBlock).content).toBe(
      "<p>Hello <strong>you</strong></p>",
    );
    expect(r.entry.templaticalBlockType).toBe("paragraph");
  });

  it("uses the mj-text padding default and lets local sides override it", () => {
    const style = ctx({
      "mj-text": { padding: "20px", "padding-right": "5px" },
    });
    const inherited = convertLeaf(node("mj-text", {}, "<p>Hello</p>"), style)!;
    expect(inherited.block!.styles.padding).toEqual({
      top: 20,
      right: 5,
      bottom: 20,
      left: 20,
    });
    const local = convertLeaf(
      node(
        "mj-text",
        { padding: "8px", "padding-left": "3px" },
        "<p>Hello</p>",
      ),
      style,
    )!;
    expect(local.block!.styles.padding).toEqual({
      top: 8,
      right: 5,
      bottom: 8,
      left: 3,
    });
    const ownSide = convertLeaf(
      node(
        "mj-text",
        { padding: "8px", "padding-right": "2px" },
        "<p>Hello</p>",
      ),
      style,
    )!;
    expect(ownSide.block!.styles.padding.right).toBe(2);
  });

  it("preserves text alignment and colour on an ordinary paragraph", () => {
    const result = convertLeaf(
      node("mj-text", { align: "right", color: "#ff0000" }, "<p>Hello</p>"),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align:right"><span style="color:#ff0000">Hello</span></p>',
    );
    expect(result.entry.status).toBe("converted");
  });

  it("keeps existing paragraph alignment and run colour", () => {
    const result = convertLeaf(
      node(
        "mj-text",
        { align: "right", color: "#ff0000" },
        '<p style="text-align:center"><span style="color:#00ff00">Green</span> Plain</p>',
      ),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align:center"><span style="color:#00ff00">Green</span><span style="color:#ff0000"> Plain</span></p>',
    );
    expect(result.entry.status).toBe("converted");
  });

  it("keeps the link colour for a bare anchor and its own inline colour", () => {
    const result = convertLeaf(
      node(
        "mj-text",
        { color: "#ff0000" },
        '<p>Plain <a href="https://example.com">Link <strong>bold</strong></a> <a style="color:#00ff00" href="https://example.com">Green</a></p>',
      ),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<p><span style="color:#ff0000">Plain </span><a href="https://example.com">Link <strong>bold</strong></a> <a style="color:#00ff00" href="https://example.com">Green</a></p>',
    );
  });

  it("colours an anchor without href and keeps a link with an empty href", () => {
    const result = convertLeaf(
      node(
        "mj-text",
        { color: "#ff0000" },
        '<p><a id="section">Heading</a> <a href="">Empty</a> <a href>Bare</a> <a title="href">Titled</a> <a title= href>Loose</a> <a data-x href=y>Two</a></p>',
      ),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<p><a id="section"><span style="color:#ff0000">Heading</span></a> <a href="">Empty</a> <a href>Bare</a> <a title="href"><span style="color:#ff0000">Titled</span></a> <a title= href><span style="color:#ff0000">Loose</span></a> <a data-x href=y>Two</a></p>',
    );
  });

  it("keeps alignment declared by an ancestor and defaults its unstyled sibling", () => {
    const result = convertLeaf(
      node(
        "mj-text",
        { align: "right" },
        '<div style="text-align:center"><p>Hello</p></div><p>Else</p>',
      ),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<div style="text-align:center"><p>Hello</p></div><p style="text-align:right">Else</p>',
    );
  });

  it("keeps a root colour and aligns list items independently", () => {
    const result = convertLeaf(
      node(
        "mj-text",
        { align: "right", color: "#ff0000" },
        '<ul><li style="color:#00ff00">Green</li><li>Red</li></ul>',
      ),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<ul style="text-align:right"><li style="color:#00ff00;text-align:right">Green</li><li style="text-align:right"><span style="color:#ff0000">Red</span></li></ul>',
    );
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(
      "Node alignment on <ul>, <li> is lost after the first editor edit; the paragraph editor keeps alignment only on paragraphs.",
    );
  });

  it.each([
    ["<ol><li>Hello</li></ol>", "<ol>, <li>"],
    ["<div>Hello</div>", "<div>"],
    ["<blockquote>Hello</blockquote>", "<blockquote>"],
    [
      "<table><tr><td>Hello</td><th>Head</th></tr></table>",
      "<table>, <td>, <th>",
    ],
  ])("reports editor-lossy alignment on %s", (source, elements) => {
    const result = convertLeaf(
      node("mj-text", { align: "right" }, source),
      ctx(),
    )!;
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(
      `Node alignment on ${elements} is lost after the first editor edit; the paragraph editor keeps alignment only on paragraphs.`,
    );
  });

  it("keeps alignment on paragraph-schema headings", () => {
    const result = convertLeaf(
      node("mj-text", { align: "right" }, "<h1>A</h1><h1>B</h1>"),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<h1 style="text-align:right">A</h1><h1 style="text-align:right">B</h1>',
    );
    expect(result.entry.status).toBe("converted");
  });

  it("passes through justify alignment on paragraph roots", () => {
    const result = convertLeaf(
      node("mj-text", { align: "justify" }, "<p>Hello</p>"),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align:justify">Hello</p>',
    );
    expect(result.entry.status).toBe("converted");
  });

  it("reports an unknown paragraph alignment and uses the left fallback", () => {
    const result = convertLeaf(
      node("mj-text", { align: "diagonal" }, "<p>Hello</p>"),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align:left">Hello</p>',
    );
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(
      'Text alignment "diagonal" imported as left.',
    );
  });

  it("keeps explicit paragraph colour and handles an unquoted style", () => {
    const result = convertLeaf(
      node(
        "mj-text",
        { align: "right", color: "#ff0000" },
        "<p style=color:#00ff00>Green</p>",
      ),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      "<p style=color:#00ff00;text-align:right>Green</p>",
    );
  });

  it("keeps literal less-than signs inside coloured text and merge tags", () => {
    for (const source of [
      "{% if count < 10 %}yes{% endif %}",
      "{{ a < b }}",
      "price < 10",
    ]) {
      const result = convertLeaf(
        node("mj-text", { align: "right", color: "#ff0000" }, source),
        ctx(),
      )!;
      expect((result.block as ParagraphBlock).content).toBe(
        `<p style="text-align:right"><span style="color:#ff0000">${source}</span></p>`,
      );
    }
  });

  it("keeps merge tags opaque while applying the paragraph colour", () => {
    for (const source of [
      "{{ a<b }}",
      "{% if a<b %}yes{% endif %}",
      "{# a<b #}yes",
    ]) {
      const result = convertLeaf(
        node("mj-text", { color: "#ff0000" }, `<p>${source}</p>`),
        ctx(),
      )!;
      expect((result.block as ParagraphBlock).content).toBe(
        `<p><span style="color:#ff0000">${source}</span></p>`,
      );
    }
  });

  it("keeps an unfinished merge tag as text and recognizes an ordinary brace", () => {
    const unfinished = convertLeaf(
      node("mj-text", { color: "#ff0000" }, "<p>{{ a<b"),
      ctx(),
    )!;
    expect((unfinished.block as ParagraphBlock).content).toBe(
      '<p><span style="color:#ff0000">{{ a<b</span>',
    );

    const ordinary = convertLeaf(
      node("mj-text", { color: "#ff0000" }, "<p>{x<b>Hi</b></p>"),
      ctx(),
    )!;
    expect((ordinary.block as ParagraphBlock).content).toBe(
      '<p><span style="color:#ff0000">{x</span><b><span style="color:#ff0000">Hi</span></b></p>',
    );
  });

  it("finds the real style attribute after a quoted title value", () => {
    const result = convertLeaf(
      node(
        "mj-text",
        { align: "right", color: "#ff0000" },
        '<p title="a style=b" style="color:red">Hello</p>',
      ),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<p title="a style=b" style="color:red;text-align:right">Hello</p>',
    );
    expect(result.entry.status).toBe("converted");
  });

  it("finds style after boolean and unquoted attributes with spaces around equals", () => {
    const result = convertLeaf(
      node(
        "mj-text",
        { align: "right", color: "#ff0000" },
        '<p hidden title=hello style = "color:red">Hello</p>',
      ),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<p hidden title=hello style = "color:red;text-align:right">Hello</p>',
    );
  });

  it("styles text around void tags without changing existing markup", () => {
    const result = convertLeaf(
      node(
        "mj-text",
        { align: "right", color: "#ff0000" },
        "<p>Hi<br>There</p>",
      ),
      ctx(),
    )!;
    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align:right"><span style="color:#ff0000">Hi</span><br><span style="color:#ff0000">There</span></p>',
    );
  });

  it("keeps comments, dangling tags, and trailing text while styling", () => {
    const cases = [
      [
        "<p><!-- note -->Hi</p>",
        '<p style="text-align:right"><!-- note --><span style="color:#ff0000">Hi</span></p>',
      ],
      [
        "<p><!-- a > b -->Hi</p>",
        '<p style="text-align:right"><!-- a > b --><span style="color:#ff0000">Hi</span></p>',
      ],
      ["<p><!-- unfinished", '<p style="text-align:right"><!-- unfinished'],
      [
        "<p><!doctype note>Hi</p>",
        '<p style="text-align:right"><!doctype note><span style="color:#ff0000">Hi</span></p>',
      ],
      [
        "<p><![CDATA[ a > b ]]>Hi</p>",
        '<p style="text-align:right"><![CDATA[ a > b ]]><span style="color:#ff0000">Hi</span></p>',
      ],
      [
        "<p><![CDATA[ unfinished",
        '<p style="text-align:right"><![CDATA[ unfinished',
      ],
      [
        "<p>Hi</p>tail",
        '<p style="text-align:right"><span style="color:#ff0000">Hi</span></p><span style="color:#ff0000">tail</span>',
      ],
      [
        "<p>Hi</p><broken",
        '<p style="text-align:right"><span style="color:#ff0000">Hi</span></p><broken',
      ],
      [
        "<p>Hi</span></p>",
        '<p style="text-align:right"><span style="color:#ff0000">Hi</span></span></p>',
      ],
    ];
    for (const [source, expected] of cases) {
      const result = convertLeaf(
        node("mj-text", { align: "right", color: "#ff0000" }, source),
        ctx(),
      )!;
      expect((result.block as ParagraphBlock).content).toBe(expected);
    }
  });

  it("styles long runs of paragraphs in linear time", () => {
    expectLinear((n) => {
      // One long quoted attribute and one long run of literal `<` expose a
      // scanner that rechecks the remaining suffix at every candidate.
      const source = `<p title="${"a style=b ".repeat(n)}">${"price < ".repeat(n)}</p>`;
      return () =>
        convertLeaf(
          node("mj-text", { align: "right", color: "#ff0000" }, source),
          ctx(),
        );
    }, 500);
  });

  it("styles repeated merge tags in linear time", () => {
    expectLinear((n) => {
      const source = `<p>${"{{ a<b }}".repeat(n)}</p>`;
      return () =>
        convertLeaf(node("mj-text", { color: "#ff0000" }, source), ctx());
    }, 500);
  });

  it("never sets a colour on a paragraph — paragraph colour is document-level", () => {
    const r = convertLeaf(
      node("mj-text", { color: "#445566" }, "<p>x</p>"),
      ctx(),
    )!;
    expect("color" in r.block!).toBe(false);
  });

  it("carries the node's own colour onto a title", () => {
    const r = convertLeaf(
      node("mj-text", { color: "#445566" }, "<h1>x</h1>"),
      ctx(),
    )!;
    expect((r.block as TitleBlock).color).toBe("#445566");
  });

  it("takes a title colour from the h1 selector default when the node sets none", () => {
    const r = convertLeaf(
      node("mj-text", {}, "<h1>x</h1>"),
      ctx({ "h1:color": "#111111" }),
    )!;
    expect((r.block as TitleBlock).color).toBe("#111111");
  });

  it("omits the title colour when neither the node nor the cascade sets one", () => {
    const r = convertLeaf(node("mj-text", {}, "<h1>x</h1>"), ctx())!;
    expect("color" in r.block!).toBe(false);
  });

  it("reports title alignment values the title block cannot express", () => {
    const justified = convertLeaf(
      node("mj-text", { align: "justify" }, "<h2>Hi</h2>"),
      ctx(),
    )!;
    expect((justified.block as TitleBlock).textAlign).toBe("left");
    expect(justified.entry.status).toBe("approximated");
    expect(justified.entry.note).toBe(
      'Title alignment "justify" imported as left — titles support left, center and right.',
    );

    const unknown = convertLeaf(
      node("mj-text", { align: "diagonal" }, "<h2>Hi</h2>"),
      ctx(),
    )!;
    expect((unknown.block as TitleBlock).textAlign).toBe("left");
    expect(unknown.entry.status).toBe("approximated");
    expect(unknown.entry.note).toBe(
      'Text alignment "diagonal" imported as left.',
    );
  });

  it("carries a font family onto a title", () => {
    const r = convertLeaf(
      node("mj-text", { "font-family": "Georgia, serif" }, "<h1>x</h1>"),
      ctx(),
    )!;
    expect((r.block as TitleBlock).fontFamily).toBe("Georgia");
  });

  it("omits the title font family when neither the node nor the cascade sets one", () => {
    const r = convertLeaf(node("mj-text", {}, "<h1>x</h1>"), ctx())!;
    expect("fontFamily" in r.block!).toBe(false);
  });
});

describe("mj-button", () => {
  it("keeps alpha rounded to zero transparent on a button and divider", () => {
    const fill = "rgba(255,0,0,0.0004)";
    const button = convertLeaf(
      node("mj-button", { "background-color": fill }, "Go"),
      ctx(),
    )!;
    const divider = convertLeaf(
      node(
        "mj-divider",
        {
          "border-color": fill,
          "border-width": "3px",
          "padding-top": "2px",
          "padding-bottom": "4px",
          "container-background-color": "#123456",
        },
        "",
      ),
      ctx(),
    )!;
    expect((button.block as ButtonBlock).backgroundColor).toBe("transparent");
    expect(divider.block?.type).toBe("spacer");
    expect((divider.block as SpacerBlock).height).toBe(9);
    expect(divider.entry.status).toBe("converted");
    expect(divider.entry.note).toContain("9px");
    expect(divider.block?.styles.backgroundColor).toBe("#123456");
    expect(divider.block?.styles.padding).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    const empty = convertLeaf(
      node("mj-divider", {
        "border-color": fill,
        "border-width": "0px",
        padding: "0",
      }),
      ctx(),
    )!;
    expect(empty.block).toBeNull();
    expect(empty.entry.status).toBe("skipped");
    const opaqueZero = convertLeaf(
      node("mj-divider", { "border-color": "#ff0000", "border-width": "0px" }),
      ctx(),
    )!;
    expect(opaqueZero.block).toBeNull();
    expect(opaqueZero.entry.status).toBe("skipped");
  });
  it("keeps a fully transparent fill transparent and a partial alpha intact", () => {
    const transparent = convertLeaf(
      node("mj-button", { "background-color": "rgba(0,0,0,0)" }, "Go"),
      ctx(),
    )!;
    expect((transparent.block as ButtonBlock).backgroundColor).toBe(
      "transparent",
    );
    expect(transparent.entry.status).toBe("converted");

    for (const value of [
      "rgba(0,0,0,.0)",
      "rgba(0,0,0,00)",
      "RGBA(0, 0, 0, .00)",
    ]) {
      const alternate = convertLeaf(
        node("mj-button", { "background-color": value }, "Go"),
        ctx(),
      )!;
      expect((alternate.block as ButtonBlock).backgroundColor).toBe(
        "transparent",
      );
      expect(alternate.entry.status).toBe("converted");
    }

    const partial = convertLeaf(
      node("mj-button", { "background-color": "rgba(255,0,0,0.5)" }, "Go"),
      ctx(),
    )!;
    expect((partial.block as ButtonBlock).backgroundColor).toBe(
      "rgba(255, 0, 0, 0.5)",
    );
    expect(partial.entry.status).toBe("converted");

    const keyword = convertLeaf(
      node("mj-button", { "background-color": "transparent" }, "Go"),
      ctx(),
    )!;
    expect((keyword.block as ButtonBlock).backgroundColor).toBe("transparent");

    const invalid = convertLeaf(
      node("mj-button", { "background-color": "rgba(bad)" }, "Go"),
      ctx(),
    )!;
    expect((invalid.block as ButtonBlock).backgroundColor).toBe("#333333");
  });
  it("converts label, url and appearance", () => {
    const r = convertLeaf(
      node(
        "mj-button",
        {
          href: "https://x.test",
          "background-color": "#ff6600",
          color: "#222222",
          "font-size": 16,
          "border-radius": "4px",
          align: "right",
          padding: "10px",
        },
        "<p>Buy <strong>now</strong></p>",
      ),
      ctx(),
    )!;
    const block = r.block as ButtonBlock;
    expect(block.text).toBe("Buy now");
    expect(block.url).toBe("https://x.test");
    expect(block.backgroundColor).toBe("#ff6600");
    expect(block.textColor).toBe("#222222");
    expect(block.fontSize).toBe(16);
    expect(block.borderRadius).toBe(4);
    expect(block.align).toBe("right");
    expect(block.styles.padding).toEqual({
      top: 10,
      right: 10,
      bottom: 10,
      left: 10,
    });
  });

  it("carries a font family onto a button", () => {
    const r = convertLeaf(
      node(
        "mj-button",
        { href: "https://x.test", "font-family": "Georgia, serif" },
        "<p>Go</p>",
      ),
      ctx(),
    )!;
    expect((r.block as ButtonBlock).fontFamily).toBe("Georgia");
  });

  it("keeps the factory borderRadius when the node declares none", () => {
    const r = convertLeaf(
      node("mj-button", { href: "https://x.test" }, "<p>Go</p>"),
      ctx(),
    )!;
    expect((r.block as ButtonBlock).borderRadius).toBe(6);
  });

  it("keeps the factory fontSize when the node declares none", () => {
    const r = convertLeaf(
      node("mj-button", { href: "https://x.test" }, "<p>Go</p>"),
      ctx(),
    )!;
    expect((r.block as ButtonBlock).fontSize).toBe(15);
  });

  // A size it can't read, or one not above 0, keeps the factory 15px with a
  // note, and a px line height is measured against that: 30px over 15px is 2.
  it("notes a font size it cannot read and keeps the factory fontSize", () => {
    for (const fontSize of [
      "1.2em",
      "120%",
      "large",
      "0",
      "0px",
      "0.4px",
      "-4px",
      // 400 digits parse to Infinity, which is no size either.
      `${"9".repeat(400)}px`,
    ]) {
      const r = convertLeaf(
        node(
          "mj-button",
          {
            href: "https://x.test",
            "font-size": fontSize,
            "line-height": "30px",
          },
          "<p>Go</p>",
        ),
        ctx(),
      )!;
      expect({
        fontSize: (r.block as ButtonBlock).fontSize,
        lineHeight: (r.block as ButtonBlock).lineHeight,
        status: r.entry.status,
        note: r.entry.note,
      }).toEqual({
        fontSize: 15,
        lineHeight: 2,
        status: "approximated",
        note: `Button font-size "${fontSize}" could not be read; imported at 15px.`,
      });
    }
  });

  it("honours an explicit zero border radius", () => {
    const r = convertLeaf(
      node(
        "mj-button",
        { href: "https://x.test", "border-radius": "0" },
        "<p>Go</p>",
      ),
      ctx(),
    )!;
    expect((r.block as ButtonBlock).borderRadius).toBe(0);
  });

  it("takes the background from the button selector default when the node sets none", () => {
    const r = convertLeaf(
      node("mj-button", { href: "https://x.test" }, "<p>Go</p>"),
      ctx({ "button:background-color": "#e85034" }),
    )!;
    expect((r.block as ButtonBlock).backgroundColor).toBe("#e85034");
  });

  describe("line height", () => {
    function lineHeightOf(
      attrs: Record<string, unknown>,
      context: MapContext = ctx(),
    ) {
      const r = convertLeaf(
        node("mj-button", { href: "https://x.test", ...attrs }, "<p>Go</p>"),
        context,
      )!;
      return {
        lineHeight: (r.block as ButtonBlock).lineHeight,
        status: r.entry.status,
        note: r.entry.note,
      };
    }

    it("reads a percentage, a number, px over the font size and em", () => {
      expect(lineHeightOf({ "line-height": "150%" })).toEqual({
        lineHeight: 1.5,
        status: "converted",
        note: undefined,
      });
      expect(lineHeightOf({ "line-height": 1.75 }).lineHeight).toBe(1.75);
      expect(
        lineHeightOf({ "line-height": "30px", "font-size": "20px" }).lineHeight,
      ).toBe(1.5);
      expect(lineHeightOf({ "line-height": "2em" }).lineHeight).toBe(2);
    });

    // With no font-size the label renders at the factory 15px.
    it("measures a px line height against the 15px default label", () => {
      expect(lineHeightOf({ "line-height": "30px" }).lineHeight).toBe(2);
    });

    it("takes the line height from the button selector default", () => {
      expect(
        lineHeightOf({}, ctx({ "button:line-height": "160%" })).lineHeight,
      ).toBe(1.6);
      expect(
        lineHeightOf({}, ctx({ "mj-button": { "line-height": "2" } }))
          .lineHeight,
      ).toBe(2);
    });

    it("leaves MJML's 120% default, normal and a missing value unset", () => {
      for (const attrs of [
        { "line-height": "120%" },
        { "line-height": "normal" },
        {},
      ]) {
        expect(lineHeightOf(attrs)).toEqual({
          lineHeight: undefined,
          status: "converted",
          note: undefined,
        });
      }
    });

    it("notes a value it cannot keep and imports it at 1.2", () => {
      expect(lineHeightOf({ "line-height": "tall" })).toEqual({
        lineHeight: undefined,
        status: "approximated",
        note: 'Button line-height "tall" could not be read; imported at 1.2.',
      });
      expect(lineHeightOf({ "line-height": "0" }).status).toBe("approximated");
    });
  });

  it("takes the background from the mj-button tag default when the node sets none", () => {
    const r = convertLeaf(
      node("mj-button", { href: "https://x.test" }, "<p>Go</p>"),
      ctx({ "mj-button": { "background-color": "#123456" } }),
    )!;
    expect((r.block as ButtonBlock).backgroundColor).toBe("#123456");
  });

  it("keeps the factory background and text colours when nothing sets them", () => {
    const r = convertLeaf(
      node("mj-button", { href: "https://x.test" }, "<p>Go</p>"),
      ctx(),
    )!;
    const block = r.block as ButtonBlock;
    expect(block.backgroundColor).toBe("#333333");
    expect(block.textColor).toBe("#ffffff");
  });

  it("paints only the face, never the row behind it, from the button's own fill", () => {
    const r = convertLeaf(
      node(
        "mj-button",
        { href: "https://x.test", "background-color": "#ff6600" },
        "<p>Go</p>",
      ),
      ctx(),
    )!;
    const block = r.block as ButtonBlock;
    expect(block.backgroundColor).toBe("#ff6600");
    expect("backgroundColor" in block.styles).toBe(false);
  });

  it("takes the row behind the button from container-background-color, keeping the fill as the face", () => {
    const r = convertLeaf(
      node(
        "mj-button",
        {
          href: "https://x.test",
          "background-color": "#ff6600",
          "container-background-color": "#f4f4f4",
        },
        "<p>Go</p>",
      ),
      ctx(),
    )!;
    const block = r.block as ButtonBlock;
    expect(block.styles.backgroundColor).toBe("#f4f4f4");
    expect(block.backgroundColor).toBe("#ff6600");
  });

  it("returns null for a button with no label", () => {
    expect(
      convertLeaf(node("mj-button", { href: "https://x.test" }, "  "), ctx()),
    ).toBe(null);
  });
});

describe("mj-image", () => {
  it('restores width "full" from widthPercent 100', () => {
    const r = convertLeaf(
      node("mj-image", { src: "a.png", width: 600, widthPercent: 100 }),
      ctx(),
    )!;
    expect((r.block as ImageBlock).width).toBe("full");
  });

  it("honors widthPercent 100 even when the pixel width is below the column width", () => {
    const r = convertLeaf(
      node("mj-image", { src: "a.png", width: 300, widthPercent: 100 }),
      ctx(),
    )!;
    expect((r.block as ImageBlock).width).toBe("full");
  });

  it("keeps a px width when the image is not full width", () => {
    const r = convertLeaf(
      node("mj-image", { src: "a.png", width: 78, widthPercent: 13 }),
      ctx(),
    )!;
    expect((r.block as ImageBlock).width).toBe(78);
  });

  it("forces full width when the pixel width reaches the column width, even without widthPercent 100", () => {
    const r = convertLeaf(
      node("mj-image", { src: "a.png", width: 700, widthPercent: 90 }),
      ctx(),
    )!;
    expect((r.block as ImageBlock).width).toBe("full");
  });

  // MJML caps the image at its column less its own side padding, so the
  // boundary is that room, not the column.
  it("is full at exactly the room inside the image's padding", () => {
    const at = (width: number) =>
      (
        convertLeaf(
          node("mj-image", { src: "a.png", width, padding: "10px 20px" }),
          ctx(),
        )!.block as ImageBlock
      ).width;
    expect(at(560)).toBe("full");
    expect(at(559)).toBe(559);
  });

  it("falls back to full width when neither width nor widthPercent is set", () => {
    const r = convertLeaf(node("mj-image", { src: "a.png" }), ctx())!;
    expect((r.block as ImageBlock).width).toBe("full");
  });

  it("reads a left alignment", () => {
    const r = convertLeaf(
      node("mj-image", { src: "a.png", align: "left" }),
      ctx(),
    )!;
    expect((r.block as ImageBlock).align).toBe("left");
  });

  it("treats an explicit null alt and href as absent", () => {
    const r = convertLeaf(
      node("mj-image", { src: "a.png", alt: null, href: null }),
      ctx(),
    )!;
    const block = r.block as ImageBlock;
    expect(block.alt).toBe("");
    expect("linkUrl" in block).toBe(false);
  });

  it("reads a link", () => {
    const r = convertLeaf(
      node("mj-image", { src: "a.png", href: "https://x.test" }),
      ctx(),
    )!;
    expect((r.block as ImageBlock).linkUrl).toBe("https://x.test");
  });

  it("reads an alt attribute", () => {
    const r = convertLeaf(
      node("mj-image", { src: "a.png", alt: "A hero image" }),
      ctx(),
    )!;
    expect((r.block as ImageBlock).alt).toBe("A hero image");
  });

  it("returns null for an image with no src", () => {
    expect(convertLeaf(node("mj-image", { alt: "x" }), ctx())).toBe(null);
  });
});

describe("mj-gif", () => {
  it("converts to an image block and reports the source tag", () => {
    const r = convertLeaf(
      node("mj-gif", { src: "a.gif", widthPercent: 100 }),
      ctx(),
    )!;
    expect(r.block!.type).toBe("image");
    expect(r.entry).toEqual({
      sourceTag: "mj-gif",
      templaticalBlockType: "image",
      status: "approximated",
      note: "<mj-gif> imported as an image block; Templatical has no dedicated GIF block.",
    });
  });
});

describe("mj-spacer and mj-divider", () => {
  it("converts a spacer height", () => {
    const r = convertLeaf(node("mj-spacer", { height: "32px" }), ctx())!;
    expect((r.block as SpacerBlock).height).toBe(32);
  });

  it("keeps the factory height when the spacer declares none", () => {
    const r = convertLeaf(node("mj-spacer", {}), ctx())!;
    expect((r.block as SpacerBlock).height).toBe(24);
  });

  it("converts a divider, reading the separate numeric padding keys", () => {
    const r = convertLeaf(
      node("mj-divider", {
        "border-color": "#ACACAC",
        "border-style": "solid",
        "border-width": "1px",
        "padding-top": 24,
        "padding-right": 22,
        "padding-bottom": 10,
        "padding-left": 25,
      }),
      ctx(),
    )!;
    const block = r.block as DividerBlock;
    expect(block.color).toBe("#acacac");
    expect(block.thickness).toBe(1);
    expect(block.lineStyle).toBe("solid");
    expect(block.styles.padding).toEqual({
      top: 24,
      right: 22,
      bottom: 10,
      left: 25,
    });
  });

  it("reads a non-default line style and thickness", () => {
    const r = convertLeaf(
      node("mj-divider", { "border-style": "dashed", "border-width": "3px" }),
      ctx(),
    )!;
    const block = r.block as DividerBlock;
    expect(block.lineStyle).toBe("dashed");
    expect(block.thickness).toBe(3);
  });

  it("keeps the factory colour when the node sets none", () => {
    const r = convertLeaf(node("mj-divider", {}), ctx())!;
    expect((r.block as DividerBlock).color).toBe("#e0e0e0");
  });
});

describe("shared block chrome (styles.backgroundColor)", () => {
  it("sets the block's background colour from the node's container-background-color", () => {
    const r = convertLeaf(
      node("mj-spacer", {
        height: "10px",
        "container-background-color": "#f0f0f0",
      }),
      ctx(),
    )!;
    expect(r.block!.styles.backgroundColor).toBe("#f0f0f0");
  });

  it("omits the background colour when the node sets none", () => {
    const r = convertLeaf(node("mj-spacer", { height: "10px" }), ctx())!;
    expect("backgroundColor" in r.block!.styles).toBe(false);
  });
});

describe("the unknown-tag fallback", () => {
  it("preserves an unrecognised node as an html block", () => {
    const r = convertLeaf(node("mj-carousel", { images: "x" }), ctx())!;
    expect(r.block!.type).toBe("html");
    expect((r.block as { content: string }).content).toContain("mj-carousel");
    expect(r.entry).toEqual({
      sourceTag: "mj-carousel",
      templaticalBlockType: "html",
      status: "html-fallback",
      note: "<mj-carousel> has no Templatical block equivalent; the original node is preserved as JSON.",
    });
  });
  it("stores unsupported nodes as compact JSON", () => {
    const unsupported = node("mj-carousel", { images: { first: ["a", "b"] } });
    const result = convertLeaf(unsupported, ctx())!;
    expect((result.block as { content: string }).content).toBe(
      JSON.stringify(unsupported),
    );
  });
});
