import { load } from "cheerio";
import { TABLE_CELL_FLATTENED_NOTE, TABLE_ROW_SPAN_NOTE } from "../block-base";
import type { Cheerio, CheerioAPI } from "cheerio";
import type { Element } from "domhandler";
import { describe, expect, it } from "vitest";
import type {
  ContentDirection,
  MenuBlock,
  ParagraphBlock,
  TableBlock,
  TitleBlock,
} from "@templatical/types";
import {
  buildAttributeCascade,
  resolveAttributes,
} from "../attribute-resolver";
import {
  convertTextElement,
  stripInheritedAnchorStyles,
} from "../text-inference";
import type { ConvertContext } from "../block-base";
import { expectLinear } from "./expectLinear";

function convert(
  inner: string,
  attrsMarkup = "",
  direction: ContentDirection = "ltr",
) {
  return convertWithHead("", inner, attrsMarkup, direction);
}

/** Same as {@link convert}, with an `<mj-head>` block to seed the attribute cascade. */
function convertWithHead(
  head: string,
  inner: string,
  attrsMarkup = "",
  direction: ContentDirection = "ltr",
) {
  const $: CheerioAPI = load(
    `<mjml><mj-head>${head}</mj-head><mj-body><mj-text ${attrsMarkup}>${inner}</mj-text></mj-body></mjml>`,
    { xml: { xmlMode: false, recognizeSelfClosing: true } },
  );
  const ctx: ConvertContext = {
    $,
    cascade: buildAttributeCascade($),
    containerWidth: 600,
    contentWidth: 600,
    columnPadding: 0,
    direction,
    warnings: [],
  };
  // Scoped to mj-body: a head carrying its own <mj-attributes><mj-text .../>
  // declaration means "mj-text" alone would match that declaration first,
  // not the content element under test.
  const $el = $("mj-body mj-text").first() as unknown as Cheerio<Element>;
  const results = convertTextElement(
    $el,
    resolveAttributes($el, ctx.cascade),
    ctx,
  );
  return { result: results[0]!, results, ctx };
}

describe("title inference", () => {
  it("reads a single heading root as a title, keeping its level", () => {
    const { result } = convert("<h3>Big news</h3>");
    const block = result.block as TitleBlock;

    expect(block.type).toBe("title");
    expect(block.level).toBe(3);
    expect(block.content).toBe("Big news");
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "converted",
    });
  });

  it("clamps h5 to level 4 and reports it as approximated", () => {
    const { result } = convert("<h5>Small</h5>");

    expect((result.block as TitleBlock).level).toBe(4);
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(
      "Heading level h5 clamped to 4 — Templatical titles support h1-h4.",
    );
  });

  it("reads two headings as two titles", () => {
    // The paragraph editor's StarterKit sets heading: false, so both headings
    // would flatten to text inside one paragraph.
    const { results } = convert("<h1>A</h1><h2>B</h2>");

    expect(results.map((item) => item.block?.type)).toEqual(["title", "title"]);
    expect(results.map((item) => (item.block as TitleBlock).level)).toEqual([
      1, 2,
    ]);
    expect(results.map((item) => (item.block as TitleBlock).content)).toEqual([
      "A",
      "B",
    ]);
    expect(results.map((item) => item.entry)).toEqual([
      {
        sourceType: "mj-text",
        blockType: "title",
        status: "converted",
      },
      {
        sourceType: "mj-text",
        blockType: "title",
        status: "converted",
      },
    ]);
  });

  it("splits a heading and trailing prose into a title and a paragraph", () => {
    const { results } = convert("<h2>Offer</h2>Ends Friday");

    expect(results.map((item) => item.block?.type)).toEqual([
      "title",
      "paragraph",
    ]);
    expect(results[0]!.block).toMatchObject({
      type: "title",
      level: 2,
      content: "Offer",
    });
    expect(results[1]!.block).toMatchObject({
      type: "paragraph",
      content: "<p>Ends Friday</p>",
    });
    expect(results.map((item) => item.entry)).toEqual([
      {
        sourceType: "mj-text",
        blockType: "title",
        status: "converted",
      },
      {
        sourceType: "mj-text",
        blockType: "paragraph",
        status: "converted",
      },
    ]);
  });

  it("keeps a split heading's own color, alignment and font over mj-text defaults", () => {
    const { results } = convert(
      '<h2 style="color:#ff0000;text-align:right;font-family:Georgia">Offer</h2>Details',
      'color="#112233" align="center" font-family="Arial"',
    );

    expect(results[0]!.block).toMatchObject({
      type: "title",
      content: "Offer",
      color: "#ff0000",
      textAlign: "right",
      fontFamily: "Georgia",
    });
    expect(results[0]!.entry).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "converted",
    });
    expect(results[1]!.block).toMatchObject({
      type: "paragraph",
      content:
        '<p style="text-align: center;"><span style="color: #112233;">Details</span></p>',
    });
  });

  it("reports heading-local styles that a title cannot keep", () => {
    const { results } = convert(
      '<h2 style="color:#ff0000;background-color:#ffff00;margin:4px">Offer</h2>Details',
    );

    expect((results[0]!.block as TitleBlock).color).toBe("#ff0000");
    expect(results[0]!.entry).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "approximated",
      note: "Heading styles background-color, margin cannot be represented by a title.",
    });
  });

  it("reports a heading colour whose alpha a title can't keep", () => {
    const status = (color: string) =>
      convert(`<h2 style="color:${color}">Offer</h2>Details`).results[0]!.entry;

    expect(status("rgba(255,0,0,0)")).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "approximated",
      note: "Heading styles color cannot be represented by a title.",
    });
    expect(status("rgba(255,0,0,0.5)").status).toBe("approximated");
    expect(status("#ff000080").status).toBe("approximated");
    expect(status("rgb(255 0 0 / 50%)").status).toBe("approximated");
    expect(status("rgb(255,0,0)").status).toBe("converted");
    expect(status("rgba(255,0,0,1)").status).toBe("converted");
    expect(status("#ff0000").status).toBe("converted");
  });

  it("gives the outer vertical padding to the first and last split blocks only", () => {
    const { results } = convert(
      "<h2>Offer</h2>Ends Friday",
      'padding="20px 8px"',
    );

    expect(results).toHaveLength(2);
    expect(results[0]!.block!.styles.padding).toEqual({
      top: 20,
      right: 8,
      bottom: 0,
      left: 8,
    });
    expect(results[1]!.block!.styles.padding).toEqual({
      top: 0,
      right: 8,
      bottom: 20,
      left: 8,
    });
  });

  it("keeps horizontal padding on a middle block and vertical padding on the ends", () => {
    const { results } = convert(
      "<h2>A</h2><p>Mid</p><table><tr><td>C</td></tr></table>",
      'padding="10px 20px 30px 40px"',
    );

    expect(results.map((item) => item.block?.type)).toEqual([
      "title",
      "paragraph",
      "table",
    ]);
    expect(results.map((item) => item.block!.styles.padding)).toEqual([
      { top: 10, right: 20, bottom: 0, left: 40 },
      { top: 0, right: 20, bottom: 0, left: 40 },
      { top: 0, right: 20, bottom: 30, left: 40 },
    ]);
  });

  it("splits resolved longhands, including an explicit zero", () => {
    const { results } = convert(
      "<h2>Offer</h2>Ends Friday",
      'padding="20px" padding-top="4px" padding-right="8px" padding-bottom="12px" padding-left="0"',
    );

    expect(results[0]!.block!.styles.padding).toEqual({
      top: 4,
      right: 8,
      bottom: 0,
      left: 0,
    });
    expect(results[1]!.block!.styles.padding).toEqual({
      top: 0,
      right: 8,
      bottom: 12,
      left: 0,
    });
  });

  it("does not let a whitespace vertical longhand zero a split block", () => {
    const { results } = convert(
      "<h2>Offer</h2>Ends Friday",
      'padding="20px 10px" padding-top=" "',
    );

    expect(results[0]!.block!.styles.padding).toEqual({
      top: 20,
      right: 10,
      bottom: 0,
      left: 10,
    });
    expect(results[1]!.block!.styles.padding).toEqual({
      top: 0,
      right: 10,
      bottom: 20,
      left: 10,
    });
  });

  it("keeps all four padding sides when the text stays one block", () => {
    const { result } = convert(
      "<h2>Only</h2>",
      'padding="10px 20px 30px 40px"',
    );

    expect(result.block?.type).toBe("title");
    expect(result.block!.styles.padding).toEqual({
      top: 10,
      right: 20,
      bottom: 30,
      left: 40,
    });
  });

  it("still reads a heading whose only sibling is whitespace", () => {
    const { result } = convert("<h2>Offer</h2>\n  ");
    const block = result.block as TitleBlock;

    expect(block.type).toBe("title");
    expect(block.level).toBe(2);
    expect(block.content).toBe("Offer");
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "converted",
    });
  });

  it("reads alignment", () => {
    const { result } = convert("<h2>T</h2>", 'align="center"');
    const block = result.block as TitleBlock;

    expect(block.textAlign).toBe("center");
  });

  it("does not read the document's mj-attributes cascade as its own color or font-family", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia" /><mj-text color="#123456" /></mj-attributes>',
      "<h2>T</h2>",
    );
    const block = result.block as TitleBlock;

    expect("color" in block).toBe(false);
    expect("fontFamily" in block).toBe(false);
  });

  it("reads its own color and font-family over the cascade default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia" /><mj-text color="#123456" /></mj-attributes>',
      "<h2>T</h2>",
      'color="#abcdef" font-family="Verdana"',
    );
    const block = result.block as TitleBlock;

    expect(block.color).toBe("#abcdef");
    expect(block.fontFamily).toBe("Verdana");
  });

  it("reads title typography supplied by a named mj-class", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-class name="hero" color="#ff0000" font-family="Georgia" /></mj-attributes>',
      "<h2>Sale</h2>",
      'mj-class="hero"',
    );
    const block = result.block as TitleBlock;
    expect(block.color).toBe("#ff0000");
    expect(block.fontFamily).toBe("Georgia");
    expect(result.entry.status).toBe("converted");
  });

  it("does not turn a class repeating document typography into title overrides", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-text color="#202224" font-family="Georgia" /><mj-class name="hero" color="#202224" font-family="Georgia" /></mj-attributes>',
      "<h2>Sale</h2>",
      'mj-class="hero"',
    );
    const block = result.block as TitleBlock;
    expect(block).not.toHaveProperty("color");
    expect(block).not.toHaveProperty("fontFamily");
    expect(result.entry.status).toBe("converted");
  });

  it("lets literal title typography override its named classes", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-class name="hero" color="#ff0000" font-family="Georgia" /></mj-attributes>',
      "<h2>Sale</h2>",
      'mj-class="hero" color="#123456" font-family="Verdana"',
    );
    const block = result.block as TitleBlock;
    expect(block.color).toBe("#123456");
    expect(block.fontFamily).toBe("Verdana");
  });

  it("does not keep a heading colour that repeats the document default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia, serif" /><mj-text color="#202224" font-size="36px" /></mj-attributes>',
      '<h1 style="margin:0;font-size:36px;color:#202224;line-height:1.3;font-weight:700;font-family:Georgia, serif">Sale</h1>',
      'font-size="36px"',
    );
    const block = result.block as TitleBlock;

    expect("color" in block).toBe(false);
    expect("fontFamily" in block).toBe(false);
    expect(block.content).toBe("Sale");
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "converted",
    });
  });

  it("keeps a heading font that differs from the mj-text font even when it is the document default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia, serif" /></mj-attributes>',
      '<h2 style="font-family:Georgia, serif">Sale</h2>',
      'font-family="Arial, sans-serif"',
    );
    const block = result.block as TitleBlock;

    expect(block.fontFamily).toBe("Georgia");
  });

  it("inherits a heading color supplied by mj-all settings", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all color="#ff0000" /></mj-attributes>',
      '<h2 style="color:#ff0000">Sale</h2>',
    );
    const block = result.block as TitleBlock;

    expect("color" in block).toBe(false);
  });

  it("keeps a heading color that differs from the mj-all settings colour", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all color="#ff0000" /></mj-attributes>',
      '<h2 style="color:#00aa00">Sale</h2>',
    );
    const block = result.block as TitleBlock;

    expect(block.color).toBe("#00aa00");
  });

  it("inherits a heading font supplied by mj-all settings", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia, serif" /></mj-attributes>',
      '<h2 style="font-family:Georgia, serif">Sale</h2>',
    );
    const block = result.block as TitleBlock;

    expect("fontFamily" in block).toBe(false);
  });

  it("keeps a heading colour that differs from the document default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-text color="#202224" /></mj-attributes>',
      '<h1 style="margin:0;font-size:36px;color:#FF3549;line-height:1.3;font-weight:700">Sale</h1>',
      'font-size="36px"',
    );
    const block = result.block as TitleBlock;

    expect(block.color).toBe("#ff3549");
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "converted",
    });
  });

  it("imports a heading that still declares inherit with no style-loss note", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia" /><mj-text color="#123456" /></mj-attributes>',
      '<h2 style="margin:0;font-size:inherit;color:inherit;line-height:inherit;font-weight:700">T</h2>',
    );
    const block = result.block as TitleBlock;

    expect("color" in block).toBe(false);
    expect("fontFamily" in block).toBe(false);
    expect(block.content).toBe("T");
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "converted",
    });
  });

  it("reports a heading size that differs from its rendered level", () => {
    const { result } = convert(
      '<h1 style="font-size:24px">Sale</h1>',
      'font-size="24px"',
    );
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "approximated",
      note: "Heading styles font-size cannot be represented by a title.",
    });
  });

  it("accepts the renderer's level size and a uniform inline span size", () => {
    const standard = convert(
      '<h1 style="font-size:36px">Sale</h1>',
      'font-size="36px"',
    ).result;
    expect(standard.entry.status).toBe("converted");

    const inline = convert(
      '<h1 style="font-size:24px"><span style="font-size:24px">Sale</span></h1>',
      'font-size="36px"',
    ).result;
    expect(inline.entry.status).toBe("converted");
    expect((inline.block as TitleBlock).content).toBe(
      '<p><span style="font-size:24px">Sale</span></p>',
    );
  });

  it("reports heading size loss when inline text sizes differ", () => {
    const mixed = convert(
      '<h1 style="font-size:24px"><span style="font-size:24px">Sale</span> now</h1>',
      'font-size="36px"',
    ).result;
    expect(mixed.entry.status).toBe("approximated");
    expect(mixed.entry.note).toBe(
      "Heading styles font-size cannot be represented by a title.",
    );

    const empty = convert('<h1 style="font-size:24px"><br></h1>').result;
    expect(empty.entry.status).toBe("approximated");
    expect(empty.entry.note).toBe(
      "Heading styles font-size cannot be represented by a title.",
    );

    const conflicting = convert(
      '<h1 style="font-size:24px"><span style="font-size:24px">Sale</span><span style="font-size:28px"> now</span></h1>',
    ).result;
    expect(conflicting.entry.status).toBe("approximated");
    expect(conflicting.entry.note).toBe(
      "Heading styles font-size cannot be represented by a title.",
    );

    const whitespace = convert(
      '<h1 style="font-size:24px"> <span style="font-size:24px">Sale</span></h1>',
    ).result;
    expect(whitespace.entry.status).toBe("converted");
  });

  it("reports a strong size override inside a uniform span as heading style loss", () => {
    const { result } = convert(
      '<h1 style="font-size:18px"><span style="font-size:18px">A<strong style="font-size:24px">B</strong></span></h1>',
      'font-size="36px"',
    );
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(
      "Heading styles font-size cannot be represented by a title.",
    );
  });

  it("inherits a span size through a strong with no size override", () => {
    const { result } = convert(
      '<h1 style="font-size:18px"><span style="font-size:18px">A<strong>B</strong></span></h1>',
      'font-size="36px"',
    );
    expect(result.entry.status).toBe("converted");
    expect((result.block as TitleBlock).content).toBe(
      '<p><span style="font-size:18px">A<strong>B</strong></span></p>',
    );
  });

  it("reports a fractional heading size with no span as heading style loss", () => {
    const { result } = convert(
      '<h1 style="font-size:36.4px">Sale</h1>',
      'font-size="36px"',
    );
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(
      "Heading styles font-size cannot be represented by a title.",
    );
  });

  it("keeps a fractional uniform span size, which the renderer reproduces", () => {
    const { result } = convert(
      '<h1 style="font-size:36.4px"><span style="font-size:36.4px">Sale</span></h1>',
      'font-size="36px"',
    );
    expect(result.entry.status).toBe("converted");
    expect((result.block as TitleBlock).content).toBe(
      '<p><span style="font-size:36.4px">Sale</span></p>',
    );
  });

  it("reports a sized element with no sized span as heading style loss", () => {
    const { result } = convert(
      '<h1 style="font-size:18px"><strong style="font-size:18px">Sale</strong></h1>',
      'font-size="36px"',
    );
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(
      "Heading styles font-size cannot be represented by a title.",
    );
  });

  it("keeps translucent anchor color in a title", () => {
    const { result } = convertWithHead(
      "<mj-style>a { color: #ff0000; text-decoration: underline; }</mj-style>",
      '<h1><a href="/" style="color:rgba(255,0,0,0.5)">Sale</a></h1>',
    );
    expect((result.block as TitleBlock).content).toBe(
      '<a href="/" style="color:rgba(255,0,0,0.5)">Sale</a>',
    );
  });

  it("keeps an mj-text color attribute that equals the document default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia, serif" /><mj-text color="#202224" font-size="36px" /></mj-attributes>',
      '<h1 style="margin:0;font-size:36px;color:#202224;line-height:1.3;font-weight:700;font-family:Georgia, serif">Sale</h1>',
      'color="#202224" font-size="36px"',
    );
    const block = result.block as TitleBlock;

    expect(block.color).toBe("#202224");
    expect("fontFamily" in block).toBe(false);
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "converted",
    });
  });

  it("keeps an mj-text font-family attribute that equals the document default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Arial, sans-serif" /><mj-text color="#202224" font-size="36px" /></mj-attributes>',
      '<h1 style="margin:0;font-size:36px;color:#202224;line-height:1.3;font-weight:700;font-family:Arial, sans-serif">Sale</h1>',
      'font-family="Arial, sans-serif" font-size="36px"',
    );
    const block = result.block as TitleBlock;

    expect(block.fontFamily).toBe("Arial");
    expect("color" in block).toBe(false);
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "title",
      status: "converted",
    });
  });
});

describe("table inference", () => {
  it("splits a table followed by a paragraph element", () => {
    const { results } = convert(
      "<table><tr><td>A</td></tr></table><p>After</p>",
    );

    expect(results.map((item) => item.block?.type)).toEqual([
      "table",
      "paragraph",
    ]);
    expect((results[0]!.block as TableBlock).rows[0].cells[0].content).toBe(
      "A",
    );
    expect(results[1]!.block).toMatchObject({
      type: "paragraph",
      content: "<p>After</p>",
    });
    expect(results.map((item) => item.entry.status)).toEqual([
      "converted",
      "converted",
    ]);
  });

  it("keeps an anchor colour whose source the cell drops", () => {
    // The cell keeps no style on `<b>`, so the anchor's own colour is the
    // only one left to show red.
    const { result } = convert(
      '<table><tr><td><b style="color:#ff0000"><a href="/" style="color:#ff0000">Go</a></b></td></tr></table>',
    );

    expect((result.block as TableBlock).rows[0].cells[0].content).toBe(
      '<b><a href="/" style="color:#ff0000">Go</a></b>',
    );
  });

  it("drops an anchor colour a kept cell span supplies", () => {
    const { result } = convert(
      '<table><tr><td><span style="color:#ff0000"><a href="/" style="color:#ff0000">Go</a></span></td></tr></table>',
    );

    expect((result.block as TableBlock).rows[0].cells[0].content).toBe(
      '<span style="color:#ff0000"><a href="/">Go</a></span>',
    );
  });

  it("keeps a column span and drops a row span with a note", () => {
    const { results } = convert(
      '<table><tr><td colspan="2" rowspan="3">Wide</td></tr><tr><td>A</td><td>B</td></tr></table>',
    );
    const table = results[0]!.block as TableBlock;

    expect(table.rows.map((row) => row.cells.map((c) => c.colSpan))).toEqual([
      [2],
      [undefined, undefined],
    ]);
    expect(results[0]!.entry).toMatchObject({
      status: "approximated",
      note: TABLE_ROW_SPAN_NOTE,
    });
  });

  it("reports a zero row span and ignores a row span of one", () => {
    const zero = convert(
      '<table><tr><td rowspan="0">Tall</td><td>A</td></tr><tr><td>B</td></tr></table>',
    );
    expect(zero.results[0]!.entry).toMatchObject({
      status: "approximated",
      note: TABLE_ROW_SPAN_NOTE,
    });
    const one = convert(
      '<table><tr><td rowspan=" 1">A</td></tr><tr><td>B</td></tr></table>',
    );
    expect(one.results[0]!.entry.status).toBe("converted");
  });

  it("keeps a split table caption before its native table", () => {
    const { results } = convert(
      "<h2>Offer</h2><table><caption>Prices include tax</caption><tr><td>10</td></tr></table>",
    );

    expect(results.map((item) => item.block?.type)).toEqual([
      "title",
      "paragraph",
      "table",
    ]);
    expect(results[1]!.block).toMatchObject({
      type: "paragraph",
      content: "<p>Prices include tax</p>",
    });
    expect((results[2]!.block as TableBlock).rows[0].cells[0].content).toBe(
      "10",
    );
    expect(results.map((item) => item.entry.status)).toEqual([
      "converted",
      "converted",
      "converted",
    ]);
  });

  it("keeps a split table caption's own styles on its paragraph", () => {
    const { results } = convert(
      '<h2>Offer</h2><table><caption style="color:#ff0000;text-align:right">Prices</caption><tr><td>10</td></tr></table>',
    );

    expect(results[1]!.block).toMatchObject({
      type: "paragraph",
      content:
        '<p style="text-align: right;"><span style="color: #ff0000;">Prices</span></p>',
    });
    expect(results[1]!.entry.status).toBe("converted");
  });

  it("reports caption styles a paragraph can't keep", () => {
    const { results } = convert(
      '<h2>Offer</h2><table><caption style="background-color:#ffff00;font-size:12px">Prices</caption><tr><td>10</td></tr></table>',
    );

    expect(results[1]!.block).toMatchObject({
      type: "paragraph",
      content: '<p><span style="font-size: 12px;">Prices</span></p>',
    });
    expect(results[1]!.entry).toEqual({
      sourceType: "mj-text",
      blockType: "paragraph",
      status: "approximated",
      note: "Caption styles background-color cannot be represented by a paragraph.",
    });
  });

  it("keeps a split table's own colour, alignment and font", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="color:#ff0000;text-align:right;font-family:Georgia;font-size:13px;width:100%;border-collapse:collapse"><tr><td>10</td></tr></table>',
    );

    expect(results[1]!.block).toMatchObject({
      type: "table",
      color: "#ff0000",
      textAlign: "right",
      fontFamily: "Georgia",
      fontSize: 13,
    });
    expect(results[1]!.entry.status).toBe("converted");
  });

  it("reports table styles a table block can't keep", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="background-color:#ffff00;color:rgba(255,0,0,0.5)"><tr><td>10</td></tr></table>',
    );

    expect(results[1]!.entry).toEqual({
      sourceType: "mj-text",
      blockType: "table",
      status: "approximated",
      note: "Table styles background-color, color cannot be represented by a table block.",
    });
  });

  it("reports a table font size it rounds", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="font-size:13.5px"><tr><td>10</td></tr></table>',
    );
    expect(results[1]!.block).toMatchObject({ type: "table", fontSize: 14 });
    expect(results[1]!.entry).toEqual({
      sourceType: "mj-text",
      blockType: "table",
      status: "approximated",
      note: "Table font-size 13.5px rounded to 14px.",
    });
  });

  it("reads inherited table styles from the mj-text without a loss", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="color:inherit;text-align:inherit;font-family:inherit;font-size:inherit"><tr><td>10</td></tr></table>',
      'color="#123456"',
    );
    expect(results[1]!.block).toMatchObject({
      type: "table",
      color: "#123456",
    });
    expect(results[1]!.entry).toEqual({
      sourceType: "mj-text",
      blockType: "table",
      status: "converted",
    });
  });

  it("lets a later inherit override an earlier table style", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="color:#ff0000;color:inherit;font-size:13.5px;font-size:inherit;font-family:Georgia;font-family:inherit;background-color:#ff0;text-align:right;text-align:inherit"><tr><td>10</td></tr></table>',
      'color="#123456" align="center" font-size="18px" font-family="Arial"',
    );
    expect(results[1]!.block).toMatchObject({
      type: "table",
      color: "#123456",
      textAlign: "center",
      fontSize: 18,
    });
    expect((results[1]!.block as TableBlock).fontFamily).toBe("Arial");
    expect(results[1]!.entry).toEqual({
      sourceType: "mj-text",
      blockType: "table",
      status: "approximated",
      note: "Table styles background-color cannot be represented by a table block.",
    });
  });

  it("lets an important table style beat a later normal one", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="color:#ff0000 !important;color:inherit;text-align:right!important"><tr><td>10</td></tr></table>',
      'color="#123456"',
    );
    expect(results[1]!.block).toMatchObject({
      type: "table",
      color: "#ff0000",
      textAlign: "right",
    });
    expect(results[1]!.entry).toEqual({
      sourceType: "mj-text",
      blockType: "table",
      status: "converted",
    });
  });

  it("ignores an invalid table style declaration, important or not", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="text-align:bogus!important;text-align:right;font-size:huge!important;font-size:13px"><tr><td>10</td></tr></table>',
    );
    expect(results[1]!.block).toMatchObject({
      type: "table",
      textAlign: "right",
      fontSize: 13,
    });
    expect(results[1]!.entry.status).toBe("converted");
  });

  it("keeps a valid but unrepresentable table style in the cascade and reports it", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="font-size:12px;font-size:1cm;text-align:right;text-align:var(--align, center)"><tr><td>10</td></tr></table>',
    );
    expect(results[1]!.entry).toEqual({
      sourceType: "mj-text",
      blockType: "table",
      status: "approximated",
      note: "Table styles font-size, text-align cannot be represented by a table block.",
    });
  });

  it("drops a unitless nonzero table font size as invalid", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="font-size:13!important;font-size:14px"><tr><td>10</td></tr></table>',
    );
    expect(results[1]!.block).toMatchObject({ type: "table", fontSize: 14 });
    expect(results[1]!.entry.status).toBe("converted");
  });

  it("reads no declaration from a CSS comment and keeps a quoted semicolon", () => {
    const { results } = convert(
      "<h2>Offer</h2><table style=\"color:#0000ff;/*;color:#ff0000;*/font-family:'A;B', Georgia\"><tr><td>10</td></tr></table>",
    );
    expect(results[1]!.block).toMatchObject({
      type: "table",
      color: "#0000ff",
    });
    expect(results[1]!.entry.status).toBe("converted");
  });

  it("keeps an escaped quote inside a string and a comment between tokens", () => {
    const escaped = convert(
      "<h2>Offer</h2><table style=\"font-family:'O\\'Brien';color:#ff0000\"><tr><td>10</td></tr></table>",
    );
    expect(escaped.results[1]!.block).toMatchObject({
      type: "table",
      color: "#ff0000",
    });
    const split = convert(
      '<h2>Offer</h2><table style="text-align:center;text-align:ri/**/ght"><tr><td>10</td></tr></table>',
    );
    expect(split.results[1]!.block).toMatchObject({
      type: "table",
      textAlign: "center",
    });
    expect(split.results[1]!.entry.status).toBe("converted");
  });

  it("reads an escaped parenthesis or quote outside a string as part of the identifier", () => {
    const paren = convert(
      '<h2>Offer</h2><table style="font-family:ACME\\(Sans;color:#ff0000"><tr><td>10</td></tr></table>',
    );
    expect(paren.results[1]!.block).toMatchObject({
      type: "table",
      color: "#ff0000",
    });
    const quote = convert(
      '<h2>Offer</h2><table style="font-family:O\\\'Brien;color:#00ff00"><tr><td>10</td></tr></table>',
    );
    expect(quote.results[1]!.block).toMatchObject({
      type: "table",
      color: "#00ff00",
    });
  });

  it("ignores an unclosed comment and a malformed declaration name", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="b ad:1px;color:#0000ff;/* color:#ff0000"><tr><td>10</td></tr></table>',
    );
    expect(results[1]!.block).toMatchObject({
      type: "table",
      color: "#0000ff",
    });
    expect(results[1]!.entry.status).toBe("converted");
  });

  it("drops a myvar() look-alike as invalid", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="text-align:right;text-align:myvar(--align)"><tr><td>10</td></tr></table>',
    );
    expect(results[1]!.block).toMatchObject({
      type: "table",
      textAlign: "right",
    });
    expect(results[1]!.entry.status).toBe("converted");
  });

  it("keeps match-parent as an important text-align winner", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="text-align:match-parent!important;text-align:right"><tr><td>10</td></tr></table>',
    );
    expect(results[1]!.entry.status).toBe("approximated");
    expect(results[1]!.entry.note).toContain("text-align");
  });

  it("ignores an empty table style declaration", () => {
    const { results } = convert(
      '<h2>Offer</h2><table style="color:#ff0000;color:"><tr><td>10</td></tr></table>',
      'color="#123456"',
    );
    expect(results[1]!.block).toMatchObject({
      type: "table",
      color: "#ff0000",
    });
    expect(results[1]!.entry.status).toBe("converted");
  });

  it("keeps an unstyled split table native and converted", () => {
    const { results } = convert(
      "<h2>Offer</h2><table><tr><td>10</td></tr></table>",
    );
    expect(results[1]!.block!.type).toBe("table");
    expect(results[1]!.entry.status).toBe("converted");
  });

  it("flattens a nested table into its outer cell's lines, exactly once", () => {
    const { result } = convert(
      "<table><tr><td>Outer<table><tr><td>Inner</td></tr></table></td></tr><tr><td>Last</td></tr></table>",
    );
    const block = result.block as TableBlock;
    expect(block.type).toBe("table");
    expect(
      block.rows.map((row) => row.cells.map((cell) => cell.content)),
    ).toEqual([["Outer<br>Inner"], ["Last"]]);
    expect(result.entry.status).toBe("approximated");
    expect(result.entry.note).toBe(TABLE_CELL_FLATTENED_NOTE);
  });

  it("keeps head, body and foot rows in order and ignores a caption", () => {
    const { result } = convert(
      "<table><caption>C</caption><thead><tr><th>H</th></tr></thead><tbody><tr><td>B</td></tr></tbody><tfoot><tr><td>F</td></tr></tfoot></table>",
    );
    const block = result.block as TableBlock;
    expect(
      block.rows.map((row) => row.cells.map((cell) => cell.content)),
    ).toEqual([["H"], ["B"], ["F"]]);
  });

  it("splits a table and trailing prose into a table and a paragraph", () => {
    const { results } = convert(
      "<table><tr><td>A</td></tr></table>Ends Friday",
    );

    expect(results).toHaveLength(2);
    expect(results[0]!.block).toMatchObject({ type: "table" });
    expect(
      (results[0]!.block as TableBlock).rows.map((row) =>
        row.cells.map((cell) => cell.content),
      ),
    ).toEqual([["A"]]);
    expect(results[1]!.block).toMatchObject({
      type: "paragraph",
      content: "<p>Ends Friday</p>",
    });
    expect(results.map((item) => item.entry)).toEqual([
      {
        sourceType: "mj-text",
        blockType: "table",
        status: "converted",
      },
      {
        sourceType: "mj-text",
        blockType: "paragraph",
        status: "converted",
      },
    ]);
  });

  it("splits prose before a table into a paragraph and a table", () => {
    const { results } = convert("Before<table><tr><td>A</td></tr></table>");

    expect(results.map((item) => item.block?.type)).toEqual([
      "paragraph",
      "table",
    ]);
    expect(results[0]!.block).toMatchObject({
      type: "paragraph",
      content: "<p>Before</p>",
    });
    expect(
      (results[1]!.block as TableBlock).rows.map((row) =>
        row.cells.map((cell) => cell.content),
      ),
    ).toEqual([["A"]]);
    expect(results.map((item) => item.entry.status)).toEqual([
      "converted",
      "converted",
    ]);
  });

  it("still reads a table whose only sibling is whitespace", () => {
    const { result } = convert("<table><tr><td>A</td></tr></table>\n");
    const block = result.block as TableBlock;

    expect(block.type).toBe("table");
    expect(block.rows[0].cells.map((cell) => cell.content)).toEqual(["A"]);
    expect(result.entry.blockType).toBe("table");
  });

  it("reads a single table root as a table block", () => {
    const { result } = convert(
      "<table><tr><th>H1</th><th>H2</th></tr><tr><td>a</td><td>b</td></tr></table>",
    );
    const block = result.block as TableBlock;

    expect(block.type).toBe("table");
    expect(block.hasHeaderRow).toBe(true);
    expect(block.rows).toHaveLength(2);
    expect(block.rows[0].cells.map((c) => c.content)).toEqual(["H1", "H2"]);
    expect(block.rows[1].cells.map((c) => c.content)).toEqual(["a", "b"]);
    expect(result.entry.blockType).toBe("table");
  });

  it("reads hasHeaderRow false when the first row has no th", () => {
    const { result } = convert("<table><tr><td>a</td></tr></table>");
    expect((result.block as TableBlock).hasHeaderRow).toBe(false);
  });

  it("does not read the document's mj-attributes cascade as its own color or font-family", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia" /><mj-text color="#123456" /></mj-attributes>',
      "<table><tr><td>a</td></tr></table>",
    );
    const block = result.block as TableBlock;

    expect("color" in block).toBe(false);
    expect("fontFamily" in block).toBe(false);
  });

  it("reads its own color and font-family over the cascade default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia" /><mj-text color="#123456" /></mj-attributes>',
      "<table><tr><td>a</td></tr></table>",
      'color="#abcdef" font-family="Verdana"',
    );
    const block = result.block as TableBlock;

    expect(block.color).toBe("#abcdef");
    expect(block.fontFamily).toBe("Verdana");
  });
});

describe("menu inference", () => {
  it("keeps links with intervening comments and repeated separator spans as a menu", () => {
    const { result } = convert(
      '<a href="/one">One</a><!-- gap --><span>|</span><span>|</span><!-- gap --><a href="/two">Two</a>',
    );

    expect(result.block).toMatchObject({
      type: "menu",
      items: [
        { text: "One", url: "/one" },
        { text: "Two", url: "/two" },
      ],
      separator: "|",
    });
    expect(result.entry).toMatchObject({
      status: "converted",
      blockType: "menu",
    });
  });

  it("keeps significant text after a separator as paragraph content", () => {
    const { result } = convert(
      '<a href="/one">One</a><span>|</span> and <a href="/two">Two</a>',
    );

    expect(result.block).toMatchObject({
      type: "paragraph",
      content:
        '<p><a href="/one">One</a><span>|</span> and <a href="/two">Two</a></p>',
    });
    expect(result.entry).toMatchObject({
      status: "converted",
      blockType: "paragraph",
    });
  });

  it("keeps a non-link after a separator as paragraph content", () => {
    const { result } = convert(
      '<a href="/one">One</a><span>|</span><b>Text</b>',
    );

    expect(result.block).toMatchObject({
      type: "paragraph",
      content: '<p><a href="/one">One</a><span>|</span><b>Text</b></p>',
    });
    expect(result.entry).toMatchObject({
      status: "converted",
      blockType: "paragraph",
    });
  });

  it("keeps a Word menu wrapper with dir as paragraph content", () => {
    const input =
      '<div dir="rtl" style="mso-line-height-alt:21px"><a href="/">Home</a></div>';
    const { result } = convert(input);

    expect(result.block?.type).toBe("paragraph");
    expect((result.block as ParagraphBlock).content).toBe(input);
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "paragraph",
      status: "converted",
    });
  });

  it("converts a Word menu wrapper whose only attribute is the generated style", () => {
    const { result } = convert(
      '<div style="mso-line-height-alt:25.2px"><a href="/">Home</a></div>',
    );

    expect(result.block?.type).toBe("menu");
    expect((result.block as MenuBlock).items).toMatchObject([
      { text: "Home", url: "/" },
    ]);
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "menu",
      status: "converted",
    });
  });

  it.each([
    ["color:#ff0000;color:bogus", "#ff0000"],
    ["color:#ff0000;color: ", "#ff0000"],
    ["color:#ff0000 !important", "#ff0000"],
    // `currentColor` on `color` inherits, so the item has no colour of its own.
    ["color:#ff0000;color:currentColor", undefined],
  ])("reads the winning item colour of %j", (style, color) => {
    const { result } = convert(
      `<div style="mso-line-height-alt:21px"><a href="/" style="${style}">Home</a></div>`,
    );

    expect(result.block?.type).toBe("menu");
    expect((result.block as MenuBlock).items[0].color).toBe(color);
  });

  it("reports an item colour it can't read as approximated", () => {
    const { result } = convert(
      '<div style="mso-line-height-alt:21px"><a href="/" style="color:#ff0000;color:hsl(120,100%,50%)">Home</a></div>',
    );

    expect((result.block as MenuBlock).items[0].color).toBe("#ff0000");
    expect(result.entry).toEqual({
      sourceTag: "mj-text",
      templaticalBlockType: "menu",
      status: "approximated",
      note: "A menu link colour could not be read; the last readable colour was kept.",
    });
  });

  it("reports a translucent item colour stored as opaque as approximated", () => {
    const { result } = convert(
      '<div style="mso-line-height-alt:21px"><a href="/" style="color:rgba(0,0,255,0.5)">Home</a></div>',
    );

    expect((result.block as MenuBlock).items[0].color).toBe("#0000ff");
    expect(result.entry).toEqual({
      sourceTag: "mj-text",
      templaticalBlockType: "menu",
      status: "approximated",
      note: "A translucent menu link colour was stored as opaque.",
    });
  });

  it("unwraps a Word menu wrapper with one anchor", () => {
    const { result } = convert(
      '<div style="mso-line-height-alt:21px"><a href="/">Home</a></div>',
    );

    expect(result.block?.type).toBe("menu");
    expect((result.block as MenuBlock).items.map((item) => item.text)).toEqual([
      "Home",
    ]);
  });

  it("keeps a comment inside a menu label as paragraph content", () => {
    const input = '<a href="/">Ho<!-- note -->me</a>';
    const { result } = convert(input);
    expect(result.block?.type).toBe("paragraph");
    expect((result.block as ParagraphBlock).content).toBe(`<p>${input}</p>`);
  });

  it("keeps a comment inside a Word menu wrapper as paragraph content", () => {
    const input =
      '<div style="mso-line-height-alt:21px"><!-- note --><a href="/">Home</a></div>';
    const { result } = convert(input);
    expect(result.block?.type).toBe("paragraph");
    expect((result.block as ParagraphBlock).content).toBe(input);
  });

  it("converts a Word menu wrapper carrying the renderer's Outlook table", () => {
    const cell = "font-size:16px;mso-line-height-alt:24px;";
    const { result } = convert(
      '<div style="mso-line-height-alt:24px">' +
        `<!--[if mso]><table role="presentation" border="0" cellpadding="0" cellspacing="0" align="right" dir="ltr"><tr><td style="${cell}"><![endif]-->` +
        '<a href="/agenda">agenda</a>' +
        `<!--[if mso]></td><td style="${cell}padding:0 30px;"><![endif]-->` +
        '<span style="color: #cccccc; padding: 0 30px;">|</span>' +
        `<!--[if mso]></td><td style="${cell}"><![endif]-->` +
        '<a href="/contact">contact</a>' +
        "<!--[if mso]></td></tr></table><![endif]-->" +
        "</div>",
    );

    expect(result.block).toMatchObject({
      type: "menu",
      items: [
        { text: "agenda", url: "/agenda" },
        { text: "contact", url: "/contact" },
      ],
      separator: "|",
      separatorColor: "#cccccc",
      spacing: 30,
    });
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "menu",
      status: "converted",
    });
  });

  it("keeps a non-Outlook conditional inside a Word menu wrapper as paragraph content", () => {
    const input =
      '<div style="mso-line-height-alt:21px"><!--[if !mso]><!--><a href="/">Home</a><!--<![endif]--></div>';
    const { result } = convert(input);
    expect(result.block?.type).toBe("paragraph");
  });

  it.each([
    ["font-weight: bold", true],
    ["font-weight: 700", true],
    ["font-weight: bold !important; font-weight: normal", true],
    ["--font-weight: bold; font-weight: normal", false],
    ["font-weight: bold; font-weight: normal", false],
    ["font-weight: normal", false],
    ["font-weight: bold; font-weight: bogus", true],
    ["font-weight: bogus !important; font-weight: bold", true],
    ["font-weight: 650", true],
    ["font-weight: 1200", false],
    ["font-weight: bold; font-weight: +400", false],
    ["font-weight: bold; font-weight: 4e2", false],
    ["font-weight: 7e2", true],
    ["font-weight: bold; font-weight: 400.", true],
    ["font-weight: bold; font-weight: -400", true],
  ])("reads a menu item styled %s as bold: %s", (style, bold) => {
    const { result } = convert(
      `<a href="/" style="${style}">Home</a><span>|</span><a href="/b">Blog</a>`,
    );
    expect(result.block?.type).toBe("menu");
    expect((result.block as MenuBlock).items[0].bold).toBe(bold);
  });

  it("keeps an Outlook conditional that holds content as paragraph content", () => {
    const input =
      '<div style="mso-line-height-alt:24px"><a href="/">Home</a>' +
      "<!--[if mso]><p>Outlook notice</p><![endif]-->" +
      '<span>|</span><a href="/shop">Shop</a></div>';
    const { result } = convert(input);
    expect(result.block?.type).toBe("paragraph");
    expect((result.block as ParagraphBlock).content).toBe(input);
  });

  it("reads a top-level menu with an adjacent comment", () => {
    const { result } = convert('<!-- note --><a href="/">Home</a>');
    expect(result.block?.type).toBe("menu");
    expect((result.block as MenuBlock).items[0].text).toBe("Home");
  });

  it("keeps a Word wrapper with a leading separator as paragraph content", () => {
    const input =
      '<div style="mso-line-height-alt:21px"><span>|</span><a href="/">Home</a><span>|</span></div>';
    const { result } = convert(input);
    expect(result.block?.type).toBe("paragraph");
    expect((result.block as ParagraphBlock).content).toBe(input);
  });

  it("unwraps a Word menu wrapper after a top-level comment", () => {
    const { result } = convert(
      '<!-- note --><div style="mso-line-height-alt:21px"><a href="/">Home</a></div>',
    );
    expect(result.block?.type).toBe("menu");
    expect((result.block as MenuBlock).items[0].text).toBe("Home");
  });

  it("keeps a Word wrapper with an image link as paragraph content", () => {
    const input =
      '<div style="mso-line-height-alt:21px"><a href="/"><img src="logo.png" alt="Company"></a></div>';
    const { result } = convert(input);

    expect(result.block?.type).toBe("paragraph");
    expect((result.block as ParagraphBlock).content).toBe(input);
    expect(result.entry.blockType).toBe("paragraph");
  });

  it("keeps a Word wrapper with a block inside a link as paragraph content", () => {
    const input =
      '<div style="mso-line-height-alt:21px"><a href="/"><div>Company</div></a></div>';
    const { result } = convert(input);

    expect(result.block?.type).toBe("paragraph");
    expect((result.block as ParagraphBlock).content).toBe(input);
  });

  it("keeps bold inline text inside a menu item", () => {
    const { result } = convert('<a href="/"><strong>Home</strong></a>');

    expect(result.block?.type).toBe("menu");
    expect((result.block as MenuBlock).items[0]).toMatchObject({
      text: "Home",
      bold: true,
    });
  });

  it("reads text inside an unstyled inline span as a menu item", () => {
    const { result } = convert('<a href="/"><span>Home</span></a>');

    expect(result.block?.type).toBe("menu");
    expect((result.block as MenuBlock).items[0].text).toBe("Home");
  });

  it("keeps a styled inline span as paragraph content", () => {
    const input = '<a href="/"><span style="color:red">Home</span></a>';
    const { result } = convert(input);

    expect(result.block?.type).toBe("paragraph");
    expect((result.block as ParagraphBlock).content).toBe(`<p>${input}</p>`);
  });

  it("preserves a Word wrapper with extra separator spans as paragraph content", () => {
    const input =
      '<div style="mso-line-height-alt:21px"><a href="/">Home</a><span>First notice</span><span>Second notice</span></div>';
    const { result } = convert(input);

    expect(result.block?.type).toBe("paragraph");
    expect((result.block as ParagraphBlock).content).toBe(input);
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "paragraph",
      status: "converted",
    });
  });

  it.each([
    [
      'Important<div style="mso-line-height-alt:21px"><a href="/">Home</a></div>',
      '<p>Important<div style="mso-line-height-alt:21px"><a href="/">Home</a></div></p>',
    ],
    [
      '<div style="mso-line-height-alt:21px"><a href="/">Home</a></div>Important',
      '<div style="mso-line-height-alt:21px"><a href="/">Home</a></div>Important',
    ],
  ])(
    "keeps significant text outside a Word menu wrapper: %s",
    (input, expected) => {
      const { result } = convert(input);
      expect(result.block?.type).toBe("paragraph");
      expect((result.block as ParagraphBlock).content).toBe(expected);
    },
  );

  it("reads matching separators across three menu items", () => {
    const input =
      '<a href="/">Home</a><span style="color: red;">|</span>' +
      '<a href="/shop">Shop</a><span style="color: red;">|</span>' +
      '<a href="/help">Help</a>';
    const { result } = convert(input);

    expect(result.block?.type).toBe("menu");
    expect((result.block as MenuBlock).items.map(({ text }) => text)).toEqual([
      "Home",
      "Shop",
      "Help",
    ]);
    expect((result.block as MenuBlock).separator).toBe("|");
  });

  it("reads top-level anchors as a menu block", () => {
    const { result } = convert(
      '<a href="/a">Alpha</a><span style="color: #cccccc; padding: 0 12px;">|</span><a href="/b">Beta</a>',
    );
    const block = result.block as MenuBlock;

    expect(block.type).toBe("menu");
    expect(block.items.map((i) => [i.text, i.url])).toEqual([
      ["Alpha", "/a"],
      ["Beta", "/b"],
    ]);
    expect(block.separator).toBe("|");
    expect(block.separatorColor).toBe("#cccccc");
    expect(result.entry.blockType).toBe("menu");
  });

  it.each([
    ["Second notice", "color: red;"],
    ["First notice", "color: blue;"],
  ])(
    "keeps differing separators as paragraph content: %s, %s",
    (secondText, secondStyle) => {
      const input =
        '<a href="/">Home</a><span style="color: red;">First notice</span>' +
        `<a href="/shop">Shop</a><span style="${secondStyle}">${secondText}</span>` +
        '<a href="/help">Help</a>';
      const { result } = convert(input);

      expect(result.block?.type).toBe("paragraph");
      expect((result.block as ParagraphBlock).content).toBe(`<p>${input}</p>`);
    },
  );

  it("does not read a paragraph-wrapped anchor as a menu", () => {
    const { result } = convert('<p><a href="/a">Alpha</a></p>');
    expect(result.block!.type).toBe("paragraph");
  });

  it("still reads anchors separated by newlines and a span as a menu", () => {
    const { result } = convert(
      '<a href="/a">Alpha</a>\n<span style="color: #cccccc; padding: 0 12px;">|</span>\n<a href="/b">Beta</a>',
    );
    const block = result.block as MenuBlock;

    expect(block.type).toBe("menu");
    expect(block.items.map((i) => [i.text, i.url])).toEqual([
      ["Alpha", "/a"],
      ["Beta", "/b"],
    ]);
    expect(block.separator).toBe("|");
    expect(result.entry.blockType).toBe("menu");
  });

  it("keeps a leading span as prose instead of a menu separator", () => {
    // A span is a separator only between two links. The span before the first
    // link is the sentence the link finishes, and a menu would store it as
    // the separator and keep only the link label.
    const input = '<span>Read our </span><a href="/policy">policy</a>';
    const { result } = convert(input);
    const block = result.block as ParagraphBlock;

    expect(block.type).toBe("paragraph");
    expect(block.content).toBe(`<p>${input}</p>`);
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "paragraph",
      status: "converted",
    });
  });

  it("keeps a trailing span as prose instead of a menu separator", () => {
    const input = '<a href="/policy">policy</a><span> today</span>';
    const { result } = convert(input);
    const block = result.block as ParagraphBlock;

    expect(block.type).toBe("paragraph");
    expect(block.content).toBe(`<p>${input}</p>`);
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "paragraph",
      status: "converted",
    });
  });

  it("does not read prose plus a trailing anchor as a menu", () => {
    // An mj-text of copy plus a trailing <a> is a paragraph. Classifying it
    // as a menu keeps only the link labels and discards the prose.
    const { result } = convert(
      'No longer want to receive these emails? You can <a href="https://example.com/unsub">unsubscribe here</a>.',
    );
    const block = result.block as ParagraphBlock;

    expect(block.type).toBe("paragraph");
    expect(block.content).toBe(
      '<p>No longer want to receive these emails? You can <a href="https://example.com/unsub">unsubscribe here</a>.</p>',
    );
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "paragraph",
      status: "converted",
    });
  });

  it("does not read anchors separated by a text-node pipe as a menu", () => {
    const { result } = convert(
      "<a>View in browser</a> &nbsp;|&nbsp; <a>Unsubscribe</a>",
    );
    const block = result.block as ParagraphBlock;

    expect(block.type).toBe("paragraph");
    expect(block.content).toBe(
      "<p><a>View in browser</a> &#xa0;|&#xa0; <a>Unsubscribe</a></p>",
    );
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "paragraph",
      status: "converted",
    });
  });

  it("marks an anchor with target=_blank as opening in a new tab", () => {
    const { result } = convert('<a href="/a" target="_blank">Alpha</a>');
    expect((result.block as MenuBlock).items[0].openInNewTab).toBe(true);
  });

  it("does not read the document's mj-attributes cascade as its own color or font-family", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia" /><mj-text color="#123456" /></mj-attributes>',
      '<a href="/a">Alpha</a><a href="/b">Beta</a>',
    );
    const block = result.block as MenuBlock;

    expect("color" in block).toBe(false);
    expect("fontFamily" in block).toBe(false);
  });

  it("reads its own color and font-family over the cascade default", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-all font-family="Georgia" /><mj-text color="#123456" /></mj-attributes>',
      '<a href="/a">Alpha</a><a href="/b">Beta</a>',
      'color="#abcdef" font-family="Verdana"',
    );
    const block = result.block as MenuBlock;

    expect(block.color).toBe("#abcdef");
    expect(block.fontFamily).toBe("Verdana");
  });

  it("does not store a menu item colour the link cascade already provides", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-text color="#202224" /></mj-attributes><mj-style>a { color: #0055ff; text-decoration: none; }</mj-style>',
      '<a href="/" style="color: #0055ff; text-decoration: none">Home</a>',
    );
    const item = (result.block as MenuBlock).items[0];

    expect(result.block?.type).toBe("menu");
    expect("color" in item).toBe(false);
    expect(item.underline).toBe(false);
    expect(item.text).toBe("Home");
  });

  it("keeps a menu item colour that differs from the link cascade", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-text color="#202224" /></mj-attributes><mj-style>a { color: #0055ff; text-decoration: underline; }</mj-style>',
      '<a href="/" style="color: #ff00aa; text-decoration: underline">Home</a>',
    );
    const item = (result.block as MenuBlock).items[0];

    expect(item.color).toBe("#ff00aa");
    expect(item.underline).toBe(true);
  });
});

describe("paragraph fallback", () => {
  it("reads ordinary rich text as a paragraph, preserving markup", () => {
    const { result } = convert("<p>Hello <strong>world</strong></p>");
    const block = result.block as ParagraphBlock;

    expect(block.type).toBe("paragraph");
    expect(block.content).toBe("<p>Hello <strong>world</strong></p>");
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "paragraph",
      status: "converted",
    });
  });

  it("keeps an anchor colour that differs from the document cascade", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-text color="#202224" /></mj-attributes>',
      '<p>See <a href="https://example.com" style="color:#ff00aa;text-decoration:underline">this</a>.</p>',
    );
    const block = result.block as ParagraphBlock;

    expect(block.content).toBe(
      '<p>See <a href="https://example.com" style="color:#ff00aa">this</a>.</p>',
    );
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "paragraph",
      status: "converted",
    });
  });

  it("leaves a doubled anchor colour as written when one value is the derived colour", () => {
    const { result } = convertWithHead(
      "<mj-style>a { color: #0055ff; text-decoration: underline; }</mj-style>",
      '<p><a href="https://example.com" style="color:#ff0000;color:#0055ff">Go</a></p>',
    );
    const block = result.block as ParagraphBlock;

    expect(block.content).toBe(
      '<p><a href="https://example.com" style="color:#ff0000;color:#0055ff">Go</a></p>',
    );
  });

  it("leaves a doubled text-decoration as written", () => {
    const { result } = convert(
      '<p><a href="https://example.com" style="text-decoration:none;text-decoration:underline">Go</a></p>',
    );
    const block = result.block as ParagraphBlock;

    expect(block.content).toBe(
      '<p><a href="https://example.com" style="text-decoration:none;text-decoration:underline">Go</a></p>',
    );
  });

  it("drops an anchor colour copied from an ancestor colour marked important", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-text color="#202224" /></mj-attributes>',
      '<p><span style="color:#ff3549 !important"><a href="https://example.com" style="color:#ff3549;text-decoration:underline">Go</a></span></p>',
    );
    const block = result.block as ParagraphBlock;

    expect(block.content).toBe(
      '<p><span style="color:#ff3549 !important"><a href="https://example.com">Go</a></span></p>',
    );
  });

  it("treats an anchor colour marked important as the derived colour", () => {
    const { result } = convertWithHead(
      "<mj-style>a { color: #0055ff; text-decoration: none; }</mj-style>",
      '<p><a href="https://example.com" style="color:#0055ff !important;text-decoration:none">Go</a></p>',
    );
    const block = result.block as ParagraphBlock;

    expect(block.content).toBe('<p><a href="https://example.com">Go</a></p>');
  });

  it("wraps bare text in a paragraph element", () => {
    const { result } = convert("Just words");
    expect((result.block as ParagraphBlock).content).toBe("<p>Just words</p>");
  });

  it("keeps a bare <br> a void element, so the text after it stays a sibling instead of being swallowed as its child", () => {
    // This is exactly the markup TipTap emits for a hard break and that
    // browser DOM serialization produces: a <br> with no trailing slash. A
    // parser that treats <br> as an ordinary (non-void) element leaves it
    // open, so "Line two" becomes ITS CHILD rather than the next sibling —
    // serialized back out, that reads as `<br>Line two</br>`, and reparsing
    // that anywhere downstream (e.g. loading the block into the editor)
    // invents a second <br> from the dangling `</br>` end tag.
    const { result } = convert("<p>Line one<br>Line two</p>");
    const block = result.block as ParagraphBlock;

    expect(block.content).toBe("<p>Line one<br>Line two</p>");
    expect(block.content).not.toContain("</br>");
  });

  it("carries an mj-text colour in the markup, since ParagraphBlock has no color field", () => {
    const { result } = convert("<p>x</p>", 'color="#445566"');
    const block = result.block as ParagraphBlock;

    expect("color" in block).toBe(false);
    expect(block.content).toBe('<p><span style="color: #445566;">x</span></p>');
  });
});

describe("paragraph alignment, colour and size", () => {
  it("puts the alignment on the <p> and the colour and size in a span inside it", () => {
    const { result } = convert(
      "<p>Hello <strong>world</strong></p>",
      'align="center" color="#4b5563" font-size="15px"',
    );

    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align: center;"><span style="color: #4b5563; font-size: 15px;">Hello <strong>world</strong></span></p>',
    );
    expect(result.entry).toEqual({
      sourceType: "mj-text",
      blockType: "paragraph",
      status: "converted",
    });
  });

  it("wraps bare text in a <p> before styling it", () => {
    const { result } = convert("Just words", 'align="center"');

    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align: center;">Just words</p>',
    );
  });

  it("styles every paragraph, keeping an empty one free of a span", () => {
    const { result } = convert(
      "<p>One</p><p></p><p>Two</p>",
      'align="right" color="#4b5563"',
    );

    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align: right;"><span style="color: #4b5563;">One</span></p>' +
        '<p style="text-align: right;"></p>' +
        '<p style="text-align: right;"><span style="color: #4b5563;">Two</span></p>',
    );
  });

  it("skips left, the start edge, in an LTR document", () => {
    const { result } = convert("<p>x</p>", 'align="left"', "ltr");
    expect((result.block as ParagraphBlock).content).toBe("<p>x</p>");
  });

  it("applies right in an LTR document", () => {
    const { result } = convert("<p>x</p>", 'align="right"', "ltr");
    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align: right;">x</p>',
    );
  });

  it("skips right, the start edge, in an RTL document", () => {
    const { result } = convert("<p>x</p>", 'align="right"', "rtl");
    expect((result.block as ParagraphBlock).content).toBe("<p>x</p>");
  });

  it("applies left in an RTL document", () => {
    const { result } = convert("<p>x</p>", 'align="left"', "rtl");
    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align: left;">x</p>',
    );
  });

  it("keeps justify, which the paragraph editor supports", () => {
    const { result } = convert("<p>x</p>", 'align="justify"');
    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align: justify;">x</p>',
    );
  });

  it("reads alignment, colour and size that arrive through mj-class", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-class name="lead" align="center" color="#4b5563" font-size="18px" /></mj-attributes>',
      "<p>x</p>",
      'mj-class="lead"',
    );

    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align: center;"><span style="color: #4b5563; font-size: 18px;">x</span></p>',
    );
  });

  it("applies a document-wide font size, which has no setting to land in", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-text font-size="16px" /></mj-attributes>',
      "<p>x</p>",
    );

    expect((result.block as ParagraphBlock).content).toBe(
      '<p><span style="font-size: 16px;">x</span></p>',
    );
  });

  it("does not repeat the document-wide colour, which is settings.textColor", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-text color="#123456" /></mj-attributes>',
      "<p>x</p>",
      'align="center"',
    );

    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align: center;">x</p>',
    );
  });

  it("skips 14px, the renderer's own mj-text size", () => {
    const { result } = convert("<p>x</p>", 'font-size="14px"');
    expect((result.block as ParagraphBlock).content).toBe("<p>x</p>");
  });

  it("lets the <p>'s own colour, size and alignment win over the attributes", () => {
    const { result } = convert(
      '<p style="margin: 0; color: #ff0000; text-align: right; font-size: 20px;">x</p>',
      'align="center" color="#4b5563" font-size="15px"',
    );

    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="margin: 0; text-align: right;"><span style="color: #ff0000; font-size: 20px;">x</span></p>',
    );
  });

  it("moves the <p>'s own colour into the span when only alignment applies", () => {
    const { result } = convert(
      '<p style="color: #ff0000;">x</p>',
      'align="center"',
    );

    expect((result.block as ParagraphBlock).content).toBe(
      '<p style="text-align: center;"><span style="color: #ff0000;">x</span></p>',
    );
  });

  it("leaves a span already inside the paragraph with its own values", () => {
    const { result } = convert(
      '<p>a <span style="color: #ff0000; font-size: 20px;">b</span></p>',
      'color="#4b5563" font-size="15px"',
    );

    expect((result.block as ParagraphBlock).content).toBe(
      '<p><span style="color: #4b5563; font-size: 15px;">a <span style="color: #ff0000; font-size: 20px;">b</span></span></p>',
    );
  });

  it("keeps merge tags and a hard break inside the span", () => {
    const { result } = convert(
      "<p>Hi {{first_name}},<br>welcome</p>",
      'color="#4b5563"',
    );

    expect((result.block as ParagraphBlock).content).toBe(
      '<p><span style="color: #4b5563;">Hi {{first_name}},<br>welcome</span></p>',
    );
  });

  it("wraps bare list-item text in a <p> first", () => {
    const { result } = convert(
      "<ul><li>One</li><li><p>Two</p></li></ul>",
      'align="center" color="#4b5563"',
    );

    expect((result.block as ParagraphBlock).content).toBe(
      "<ul>" +
        '<li><p style="text-align: center;"><span style="color: #4b5563;">One</span></p></li>' +
        '<li><p style="text-align: center;"><span style="color: #4b5563;">Two</span></p></li>' +
        "</ul>",
    );
  });

  it("wraps a list item's text but not the nested list after it", () => {
    const { result } = convert(
      "<ol><li><strong>One</strong> first<ul><li>Sub</li></ul></li></ol>",
      'align="center"',
    );

    expect((result.block as ParagraphBlock).content).toBe(
      "<ol><li>" +
        '<p style="text-align: center;"><strong>One</strong> first</p>' +
        '<ul><li><p style="text-align: center;">Sub</p></li></ul>' +
        "</li></ol>",
    );
  });

  it("leaves the markup byte-for-byte untouched when nothing applies", () => {
    const inner = '<p style="margin:0">a&nbsp;b<br>c</p><ul><li>d</li></ul>';
    const { result: plain } = convert(inner);
    const { result } = convertWithHead(
      '<mj-attributes><mj-text color="#123456" /></mj-attributes>',
      inner,
      'align="left" font-size="14px" color="#123456"',
    );

    expect((plain.block as ParagraphBlock).content).toBe(
      '<p style="margin:0">a&#xa0;b<br>c</p><ul><li>d</li></ul>',
    );
    expect((result.block as ParagraphBlock).content).toBe(
      (plain.block as ParagraphBlock).content,
    );
  });

  it("ignores values it cannot read", () => {
    const { result } = convert(
      "<p>x</p>",
      'align="middle" color="not-a-colour" font-size="1.2em"',
    );
    expect((result.block as ParagraphBlock).content).toBe("<p>x</p>");
  });
});

describe("paragraph gap recovery", () => {
  it("recovers a custom paragraph gap from css-class", () => {
    const { result } = convert("<p>x</p>", 'css-class="tpl-rich-text-16"');
    expect((result.block as ParagraphBlock).paragraphSpacing).toBe(16);
  });

  it("omits paragraphSpacing when the gap class matches the default", () => {
    const { result } = convert("<p>x</p>", 'css-class="tpl-rich-text-8"');
    expect("paragraphSpacing" in result.block!).toBe(false);
  });

  it("omits paragraphSpacing when no gap class is present", () => {
    const { result } = convert("<p>x</p>");
    expect("paragraphSpacing" in result.block!).toBe(false);
  });

  it("recovers a fractional paragraph gap", () => {
    const { result } = convert("<p>x</p>", 'css-class="tpl-rich-text-8.5"');
    expect((result.block as ParagraphBlock).paragraphSpacing).toBe(8.5);
  });

  it("ignores a paragraph-gap class on a title, which has no such field", () => {
    const { result } = convert("<h2>T</h2>", 'css-class="tpl-rich-text-16"');
    expect(result.block!.type).toBe("title");
    expect("paragraphSpacing" in result.block!).toBe(false);
  });
});

describe("inherited anchor scan", () => {
  const link = { color: "#0055ff", underline: true };
  const run = (html: string) =>
    stripInheritedAnchorStyles(html, "#202224", link);

  it("keeps an anchor color that differs from its font color in paragraph content", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-text color="#202224" /></mj-attributes>',
      '<p><font color="#f00"><a href="/" style="color:#202224">Go</a></font></p>',
    );
    expect((result.block as ParagraphBlock).content).toBe(
      '<p><font color="#f00"><a href="/" style="color:#202224">Go</a></font></p>',
    );
  });

  it("keeps an anchor color that differs from its font color in title content", () => {
    const { result } = convertWithHead(
      '<mj-attributes><mj-text color="#202224" /></mj-attributes>',
      '<h2><font color="#f00"><a href="/" style="color:#202224">Go</a></font></h2>',
    );
    expect((result.block as TitleBlock).content).toBe(
      '<font color="#f00"><a href="/" style="color:#202224">Go</a></font>',
    );
  });

  it("uses font color unless its style supplies a color", () => {
    const html = '<font color="#f00"><a style="color:#f00">Go</a></font>';
    expect(
      stripInheritedAnchorStyles(html, "#202224", {
        color: "",
        underline: true,
      }),
    ).toBe('<font color="#f00"><a>Go</a></font>');
    expect(
      stripInheritedAnchorStyles(
        '<font color="#f00" style="color:#0000ff"><a style="color:#0000ff">Go</a></font>',
        "#202224",
        { color: "", underline: true },
      ),
    ).toBe('<font color="#f00" style="color:#0000ff"><a>Go</a></font>');
    expect(
      stripInheritedAnchorStyles(
        '<font color="#f00" style="color:"><a style="color:#f00">Go</a></font>',
        "#202224",
        { color: "", underline: true },
      ),
    ).toBe('<font color="#f00" style="color:"><a>Go</a></font>');
    expect(
      stripInheritedAnchorStyles(
        '<font color=#f00><a style="color:#f00">Go</a></font>',
        "#202224",
        { color: "", underline: true },
      ),
    ).toBe("<font color=#f00><a>Go</a></font>");
  });

  it.each([
    // A later `inherit` or `unset` takes the parent colour.
    ['<span style="color:#ff0000;color:inherit">', "#00aa00"],
    ['<span style="color:#ff0000;color:unset">', "#00aa00"],
    [
      '<span style="color:#ff0000!important;color:#0000ff!important">',
      "#0000ff",
    ],
    // An empty or unreadable declaration is dropped.
    ['<span style="color:#ff0000;color: ">', "#ff0000"],
    ['<span style="color:#ff0000;color:currentColor">', "#00aa00"],
    // A style `inherit` beats the font colour.
    ['<font color="#ff0000" style="color:inherit">', "#00aa00"],
  ])("reads the enclosing colour of %s as %s", (opener, enclosing) => {
    const tag = opener.slice(1, opener.search(/[\s>]/));
    const strip = (color: string) =>
      stripInheritedAnchorStyles(
        `<span style="color:#00aa00">${opener}<a style="color:${color}">Go</a></${tag}></span>`,
        "#202224",
        { color: "", underline: true },
      );
    expect(strip(enclosing)).toBe(
      `<span style="color:#00aa00">${opener}<a>Go</a></${tag}></span>`,
    );
    const other = enclosing === "#123456" ? "#654321" : "#123456";
    expect(strip(other)).toContain(`<a style="color:${other}">`);
  });

  it.each([
    ['<span style="color:#ff0000;color:bogus">', "span"],
    ['<span style="color:hsl(120,100%,50%)">', "span"],
    ['<font color="#ff0000" style="color:hsl(120,100%,50%)">', "font"],
    // A translucent colour reads as opaque, so it matches no anchor colour.
    ['<span style="color:rgba(255,0,0,0.5)">', "span"],
    ['<font color="rgba(255,0,0,0.5)" style="color:">', "font"],
    [
      '<span style="color:rgba(255,0,0,0.5)"><span style="color:#00aa00;color:inherit">',
      "span></span",
    ],
  ])(
    "keeps anchor colours under an enclosing colour it can't read: %s",
    (opener, tag) => {
      const html = `<span style="color:#00aa00">${opener}<a style="color:#ff0000">R</a><a style="color:#00aa00">G</a></${tag}></span>`;
      expect(
        stripInheritedAnchorStyles(html, "#202224", {
          color: "",
          underline: true,
        }),
      ).toBe(html);
    },
  );

  it("keeps translucent anchor color in paragraph content", () => {
    const { result } = convertWithHead(
      "<mj-style>a { color: #ff0000; text-decoration: underline; }</mj-style>",
      '<p><a href="/" style="color:rgba(255,0,0,0.5)">Sale</a></p>',
    );
    expect((result.block as ParagraphBlock).content).toBe(
      '<p><a href="/" style="color:rgba(255,0,0,0.5)">Sale</a></p>',
    );
  });

  it("keeps a matching decoration shorthand alongside longhands", () => {
    expect(
      run(
        '<a style="text-decoration:underline;text-decoration-color:red">x</a>',
      ),
    ).toBe(
      '<a style="text-decoration:underline;text-decoration-color:red">x</a>',
    );
    expect(
      run(
        '<a style="text-decoration:underline;text-decoration-line:none">x</a>',
      ),
    ).toBe(
      '<a style="text-decoration:underline;text-decoration-line:none">x</a>',
    );
    expect(
      run(
        '<a style="text-decoration:underline;text-decoration-style:wavy">x</a>',
      ),
    ).toBe(
      '<a style="text-decoration:underline;text-decoration-style:wavy">x</a>',
    );
  });

  it("keeps authored declarations while removing only inherited anchor values", () => {
    expect(run('<a title="x" disabled style = "color:#0055ff">x</a>')).toBe(
      '<a title="x" disabled>x</a>',
    );
    expect(run('<a data-x=one style="color:#0055ff">x</a>')).toBe(
      "<a data-x=one>x</a>",
    );
    expect(run('<a style="color/* x */:#0055ff">x</a>')).toBe("<a>x</a>");
    expect(run('<a style=bad><a style="color:#0055ff">x</a>')).toBe(
      "<a style=bad><a>x</a>",
    );
  });

  it("keeps semicolons and escapes in non-inherited CSS values", () => {
    expect(run("<a style='data:\"a;b\";color:#0055ff'>x</a>")).toBe(
      "<a style='data:\"a;b\"'>x</a>",
    );
    expect(run('<a style="data:var(--x;1);color:#0055ff">x</a>')).toBe(
      '<a style="data:var(--x;1)">x</a>',
    );
    expect(run('<a style="data:a\\;b;color:#0055ff">x</a>')).toBe(
      '<a style="data:a\\;b">x</a>',
    );
    expect(run('<a style=\'data:"a\\";b";color:#0055ff\'>x</a>')).toBe(
      '<a style=\'data:"a\\";b"\'>x</a>',
    );
  });

  it("handles malformed CSS and markup without changing it", () => {
    expect(run('<a style="data:/*oops;color:#0055ff">x</a>')).toBe(
      '<a style="data:/*oops;color:#0055ff">x</a>',
    );
    expect(run('<a style="bad name:1;color:#0055ff">x</a>')).toBe(
      '<a style="bad name:1">x</a>',
    );
    expect(run('<1><a style="color:#ff00aa">x</a>')).toBe(
      '<1><a style="color:#ff00aa">x</a>',
    );
    expect(run("<a/>")).toBe("<a/>");
    expect(run("<a")).toBe("<a");
    expect(run('<a style="color:#0055ff">x</a><')).toBe("<a>x</a><");
  });

  it("uses the nearest concrete ancestor color after inherit", () => {
    expect(
      stripInheritedAnchorStyles(
        '<span style="color:inherit;color:#ff0000"><a style="color:#ff0000">x</a></span>',
        "#202224",
        { color: "", underline: true },
      ),
    ).toBe('<span style="color:inherit;color:#ff0000"><a>x</a></span>');
  });

  it("reads a colour with a long whitespace run in linear time", () => {
    expectLinear((n) => {
      const input = `<span style="color:#ff0000${" ".repeat(n)}x"><a style="color:#ff0000${" ".repeat(n)}y">x</a></span>`;
      return () => run(input);
    }, 4_000);
  });

  it("scans nested coloured spans in linear time", () => {
    expectLinear((n) => {
      const open = '<span style="color:#ff0000">';
      const close = "</span>";
      const depth = Math.max(1, Math.floor(n / (open.length + close.length)));
      const input =
        open.repeat(depth) +
        '<a href="https://example.com">x</a>' +
        close.repeat(depth);
      return () => run(input);
    }, 2_000);
  });

  it("scans unmatched end tags in linear time", () => {
    expectLinear((n) => {
      const end = "</span>";
      const input =
        end.repeat(Math.max(1, Math.floor(n / end.length))) +
        '<a href="https://example.com" style="color:#ff00aa">x</a>';
      return () => run(input);
    }, 2_000);
  });

  it("scans an unterminated quote in linear time", () => {
    expectLinear((n) => {
      const input =
        '<a href="https://example.com" style="color:#0055ff' + "x".repeat(n);
      return () => run(input);
    }, 2_000);
  });

  it("scans an unterminated comment in linear time", () => {
    expectLinear((n) => {
      const input =
        '<span style="/*' +
        "x".repeat(n) +
        '"><a href="https://example.com" style="color:#00aa00">x</a></span><!--' +
        "y".repeat(n);
      return () => run(input);
    }, 2_000);
  });
});
