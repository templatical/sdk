import { createRequire } from "node:module";
import { load } from "cheerio";
import type { Cheerio, CheerioAPI } from "cheerio";
import type { Element } from "domhandler";
import { describe, expect, it } from "vitest";
import { renderToMjml } from "@templatical/renderer";
import type {
  ButtonBlock,
  DividerBlock,
  ImageBlock,
  SectionBlock,
  SpacerBlock,
} from "@templatical/types";
import { buildAttributeCascade } from "../attribute-resolver";
import { convertElement } from "../block-mapper";
import { convertMjmlTemplate } from "../converter";
import {
  mjmlHorizontalInset,
  type ConvertContext,
  type Converted,
} from "../block-base";

function oneBlock(converted: Converted | Converted[] | null): Converted | null {
  if (Array.isArray(converted)) {
    throw new Error("expected a single converted block");
  }
  return converted;
}

function ctxFor(mjml: string): { ctx: ConvertContext; $: CheerioAPI } {
  const $ = load(mjml, { xml: { xmlMode: false, recognizeSelfClosing: true } });
  return {
    $,
    ctx: {
      $,
      cascade: buildAttributeCascade($),
      containerWidth: 600,
      contentWidth: 600,
      columnPadding: 0,
      direction: "ltr",
      warnings: [],
    },
  };
}

function convert(
  mjml: string,
  selector: string,
  overrides: Partial<ConvertContext> = {},
) {
  const { ctx: base, $ } = ctxFor(`<mjml><mj-body>${mjml}</mj-body></mjml>`);
  const ctx = { ...base, ...overrides };
  const $el = $(selector).first() as unknown as Cheerio<Element>;
  return { result: oneBlock(convertElement($el, ctx)), warnings: ctx.warnings };
}

it("keeps alpha rounded to zero transparent on a button and divider", () => {
  const fill = "rgba(255,0,0,0.0004)";
  const button = convert(
    `<mj-button background-color="${fill}">Go</mj-button>`,
    "mj-button",
  ).result;
  const divider = convert(
    `<mj-divider border-color="${fill}" border-width="3px" padding="2px 0 4px" css-class="tpl-hide-mobile" container-background-color="#123456" />`,
    "mj-divider",
  ).result;
  expect((button?.block as ButtonBlock).backgroundColor).toBe("transparent");
  expect(divider?.block?.type).toBe("spacer");
  expect((divider?.block as SpacerBlock).height).toBe(9);
  expect(divider?.entry.status).toBe("converted");
  expect(divider?.entry.note).toContain("9px");
  expect(divider?.block?.visibility).toEqual({ desktop: true, mobile: false });
  expect(divider?.block?.styles.backgroundColor).toBe("#123456");
  expect(divider?.block?.styles.padding).toEqual({
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  });
  const empty = convert(
    `<mj-divider border-color="${fill}" border-width="0px" padding="0" />`,
    "mj-divider",
  ).result;
  expect(empty?.block).toBeNull();
  expect(empty?.entry.status).toBe("skipped");
  const defaultWidth = convert(
    `<mj-divider border-color="${fill}" />`,
    "mj-divider",
  ).result;
  expect(defaultWidth?.block?.type).toBe("spacer");
  expect((defaultWidth?.block as SpacerBlock).height).toBe(1);
});

describe("mj-image", () => {
  it("converts src, alt and align", () => {
    const { result } = convert(
      '<mj-image src="a.png" alt="A cat" align="left" width="300px" />',
      "mj-image",
    );
    const block = result!.block as ImageBlock;

    expect(block.type).toBe("image");
    expect(block.src).toBe("a.png");
    expect(block.alt).toBe("A cat");
    expect(block.align).toBe("left");
    expect(block.width).toBe(300);
    expect(result!.entry).toEqual({
      sourceTag: "mj-image",
      templaticalBlockType: "image",
      status: "converted",
    });
  });

  it('restores width "full" when the px width equals the container width', () => {
    const { result } = convert(
      '<mj-image src="a.png" width="600px" />',
      "mj-image",
    );
    expect((result!.block as ImageBlock).width).toBe("full");
  });

  // MJML caps the image at its column less its own side padding and border,
  // so any px width that reaches that room renders as "full" does.
  it('restores width "full" from the room, not only an exact match', () => {
    const width = (mjml: string, overrides: Partial<ConvertContext> = {}) =>
      (convert(mjml, "mj-image", overrides).result!.block as ImageBlock).width;

    expect(width('<mj-image src="a.png" width="900px" />')).toBe("full");
    expect(
      width('<mj-image src="a.png" width="550px" padding="10px 25px" />'),
    ).toBe("full");
    expect(
      width('<mj-image src="a.png" width="549px" padding="10px 25px" />'),
    ).toBe(549);
    expect(
      width(
        '<mj-image src="a.png" width="542px" padding="10px 25px" border="4px solid #000" />',
      ),
    ).toBe("full");
    expect(
      width('<mj-image src="a.png" width="280px" />', {
        containerWidth: 300,
        contentWidth: 280,
      }),
    ).toBe("full");
  });

  it("reads a link and its new-tab target", () => {
    const { result } = convert(
      '<mj-image src="a.png" href="https://x.test" target="_blank" />',
      "mj-image",
    );
    const block = result!.block as ImageBlock;

    expect(block.linkUrl).toBe("https://x.test");
    expect(block.linkOpenInNewTab).toBe(true);
  });

  it("reads a decorative image from role=presentation", () => {
    const { result } = convert(
      '<mj-image src="a.png" role="presentation" />',
      "mj-image",
    );
    const block = result!.block as ImageBlock;

    expect(block.decorative).toBe(true);
    expect(block.alt).toBe("");
  });

  it("reads padding and border radius", () => {
    const { result } = convert(
      '<mj-image src="a.png" padding="5px 10px" border-radius="8px" />',
      "mj-image",
    );
    const block = result!.block as ImageBlock;

    expect(block.styles.padding).toEqual({
      top: 5,
      right: 10,
      bottom: 5,
      left: 10,
    });
    expect(block.borderRadius).toBe(8);
  });

  it("lets explicit padding longhands override the shorthand, including zero", () => {
    const { result } = convert(
      '<mj-image src="a.png" padding="20px" padding-top="4px" padding-right="8px" padding-bottom="12px" padding-left="0px" />',
      "mj-image",
    );

    expect((result!.block as ImageBlock).styles.padding).toEqual({
      top: 4,
      right: 8,
      bottom: 12,
      left: 0,
    });
    expect(result!.entry.status).toBe("converted");
  });

  it("treats a blank padding longhand as absent", () => {
    const { result } = convert(
      '<mj-image src="a.png" padding="20px 10px" padding-left="" />',
      "mj-image",
    );

    expect((result!.block as ImageBlock).styles.padding).toEqual({
      top: 20,
      right: 10,
      bottom: 20,
      left: 10,
    });
    expect(
      mjmlHorizontalInset({
        padding: "20px 10px",
        "padding-left": "",
      }),
    ).toBe(20);
  });

  it("treats a whitespace-only padding longhand as absent and keeps zero", () => {
    const paddingOf = (longhand: string) =>
      (
        convert(
          `<mj-image src="a.png" padding="20px 10px" padding-left="${longhand}" />`,
          "mj-image",
        ).result!.block as ImageBlock
      ).styles.padding;

    expect(paddingOf(" ")).toEqual({
      top: 20,
      right: 10,
      bottom: 20,
      left: 10,
    });
    expect(paddingOf("0")).toEqual({
      top: 20,
      right: 10,
      bottom: 20,
      left: 0,
    });
  });

  it("omits borderRadius when the attribute is absent", () => {
    const { result } = convert('<mj-image src="a.png" />', "mj-image");
    expect("borderRadius" in result!.block!).toBe(false);
  });

  it("reads a per-corner border-radius", () => {
    const { result } = convert(
      '<mj-image src="a.png" border-radius="8px 8px 0px 0px" />',
      "mj-image",
    );
    expect((result!.block as ImageBlock).borderRadius).toEqual({
      topLeft: 8,
      topRight: 8,
      bottomRight: 0,
      bottomLeft: 0,
    });
    expect(result!.entry.status).toBe("converted");
  });

  it("reads a border-radius it cannot read as square corners and reports it approximated", () => {
    const { result } = convert(
      '<mj-image src="a.png" border-radius="50%" />',
      "mj-image",
    );
    expect("borderRadius" in result!.block!).toBe(false);
    expect(result!.entry).toEqual({
      sourceTag: "mj-image",
      templaticalBlockType: "image",
      status: "approximated",
      note: 'Image border-radius "50%" could not be read; imported as square corners.',
    });
  });

  it("reads its border", () => {
    const { result } = convert(
      '<mj-image src="a.png" border="1px solid #cccccc" />',
      "mj-image",
    );
    const side = { width: 1, style: "solid", color: "#cccccc" };
    expect((result!.block as ImageBlock).border).toEqual({
      top: side,
      right: side,
      bottom: side,
      left: side,
    });
    expect(result!.entry.status).toBe("converted");
  });

  it("omits border when the attribute is absent", () => {
    const { result } = convert('<mj-image src="a.png" />', "mj-image");
    expect("border" in result!.block!).toBe(false);
  });

  it("returns null for an image with no src", () => {
    const { result } = convert("<mj-image />", "mj-image");
    expect(result).toBe(null);
  });
});

describe("mj-button", () => {
  it("converts text, url and appearance", () => {
    const { result } = convert(
      '<mj-button href="https://x.test" background-color="#ff6600" color="#ffffff" font-size="16px" border-radius="4px" inner-padding="12px 24px" align="right" padding="10px">Buy now</mj-button>',
      "mj-button",
    );
    const block = result!.block as ButtonBlock;

    expect(block.type).toBe("button");
    expect(block.text).toBe("Buy now");
    expect(block.url).toBe("https://x.test");
    expect(block.backgroundColor).toBe("#ff6600");
    expect(block.textColor).toBe("#ffffff");
    expect(block.fontSize).toBe(16);
    expect(block.borderRadius).toBe(4);
    expect(block.buttonPadding).toEqual({
      top: 12,
      right: 24,
      bottom: 12,
      left: 24,
    });
    expect(block.align).toBe("right");
    expect(block.styles.padding).toEqual({
      top: 10,
      right: 10,
      bottom: 10,
      left: 10,
    });
    expect(result!.entry.status).toBe("converted");
  });

  it("reads the new-tab target", () => {
    const { result } = convert(
      '<mj-button href="https://x.test" target="_blank">Go</mj-button>',
      "mj-button",
    );
    expect((result!.block as ButtonBlock).openInNewTab).toBe(true);
  });

  it("does not read its own background-color (the button's fill) as styles.backgroundColor", () => {
    const { result } = convert(
      '<mj-button href="https://x.test" background-color="#ff6600">Buy</mj-button>',
      "mj-button",
    );
    const block = result!.block as ButtonBlock;

    expect(block.backgroundColor).toBe("#ff6600");
    expect("backgroundColor" in block.styles).toBe(false);
  });

  it("reads container-background-color as styles.backgroundColor", () => {
    const { result } = convert(
      '<mj-button href="https://x.test" container-background-color="#111111">Buy</mj-button>',
      "mj-button",
    );
    const block = result!.block as ButtonBlock;

    expect(block.styles.backgroundColor).toBe("#111111");
  });

  it("keeps the factory borderRadius and buttonPadding when absent from the source", () => {
    const { result } = convert(
      '<mj-button href="https://x.test">Go</mj-button>',
      "mj-button",
    );
    const block = result!.block as ButtonBlock;

    expect(block.borderRadius).toBe(6);
    expect(block.buttonPadding).toEqual({
      top: 12,
      right: 24,
      bottom: 12,
      left: 24,
    });
  });

  it("honours an explicit zero borderRadius and inner-padding rather than falling back", () => {
    const { result } = convert(
      '<mj-button href="https://x.test" border-radius="0" inner-padding="0">Go</mj-button>',
      "mj-button",
    );
    const block = result!.block as ButtonBlock;

    expect(block.borderRadius).toBe(0);
    expect(block.buttonPadding).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
  });

  it("returns null for a button with no label", () => {
    const { result } = convert(
      '<mj-button href="https://x.test">   </mj-button>',
      "mj-button",
    );
    expect(result).toBe(null);
  });

  it("keeps an image-only button and its link in an HTML fallback", () => {
    const { result } = convert(
      '<mj-button href="https://shop.test/buy" target="_blank"><img src="buy.png" alt="Buy"></mj-button>',
      "mj-button",
    );

    expect(result!.block!.type).toBe("html");
    expect((result!.block as { content: string }).content).toBe(
      '<a href="https://shop.test/buy" target="_blank"><img src="buy.png" alt="Buy"></a>',
    );
    expect(result!.entry).toEqual({
      sourceTag: "mj-button",
      templaticalBlockType: "html",
      status: "approximated",
      note: "Button HTML and link were kept; MJML button styling was not retained.",
    });

    const imported = convertMjmlTemplate(
      '<mjml><mj-body><mj-section><mj-column><mj-button href="https://shop.test/buy"><img src="buy.png" alt="Buy"></mj-button></mj-column></mj-section></mj-body></mjml>',
    );
    expect(imported.report.entries).toContainEqual({
      sourceTag: "mj-button",
      templaticalBlockType: "html",
      status: "approximated",
      note: "Button HTML and link were kept; MJML button styling was not retained.",
    });
  });
});

describe("mj-button line-height", () => {
  function button(attrs: string): ButtonBlock {
    const { result } = convert(
      `<mj-button href="https://x.test" ${attrs}>Go</mj-button>`,
      "mj-button",
    );
    return result!.block as ButtonBlock;
  }

  it.each([
    ['line-height="200%" font-size="14px"', 2],
    ['line-height="150%" font-size="14px"', 1.5],
    ['line-height="1.5" font-size="14px"', 1.5],
    ['line-height="28px" font-size="14px"', 2],
    ['line-height="100%" font-size="14px"', 1],
    ['line-height="33.333%" font-size="14px"', 0.33],
    ['line-height="1.005" font-size="14px"', 1.01],
    ['line-height="120.6%" font-size="14px"', 1.21],
    ['line-height=".5" font-size="14px"', 0.5],
    ['line-height=".5%" font-size="14px"', 0.01],
    ['line-height=".5px" font-size="14px"', 0.04],
    ['line-height="2em" font-size="14px"', 2],
    ['line-height=".5em" font-size="14px"', 0.5],
  ] as const)("stores %s as lineHeight %s", (attrs, expected) => {
    const block = button(attrs);
    expect(block.lineHeight).toBe(expected);
    expect(block.fontSize).toBe(14);
  });

  it.each([
    'line-height="120%"',
    'line-height="119.5%"',
    'line-height="1.2em"',
  ])("leaves lineHeight unset for %s and stays converted", (attrs) => {
    const { result } = convert(
      `<mj-button href="https://x.test" font-size="14px" ${attrs}>Go</mj-button>`,
      "mj-button",
    );
    const block = result!.block as ButtonBlock;
    expect(block.lineHeight).toBeUndefined();
    expect("lineHeight" in block).toBe(false);
    expect(result!.entry.status).toBe("converted");
    expect(result!.entry.note).toBeUndefined();
  });

  it.each([
    [
      'line-height="2rem"',
      'Button line-height "2rem" could not be read; imported at 1.2.',
    ],
    [
      'line-height="normal"',
      'Button line-height "normal" could not be read; imported at 1.2.',
    ],
    [
      'line-height="calc(1px + 2px)"',
      'Button line-height "calc(1px + 2px)" could not be read; imported at 1.2.',
    ],
    [
      'line-height="0%"',
      'Button line-height "0%" could not be read; imported at 1.2.',
    ],
    [
      'line-height="0px"',
      'Button line-height "0px" could not be read; imported at 1.2.',
    ],
    [
      'line-height="0.001"',
      'Button line-height "0.001" could not be read; imported at 1.2.',
    ],
    [
      'line-height="0em"',
      'Button line-height "0em" could not be read; imported at 1.2.',
    ],
  ] as const)("approximates %s", (attrs, note) => {
    const { result } = convert(
      `<mj-button href="https://x.test" font-size="14px" ${attrs}>Go</mj-button>`,
      "mj-button",
    );
    const block = result!.block as ButtonBlock;
    expect(block.lineHeight).toBeUndefined();
    expect(result!.entry.status).toBe("approximated");
    expect(result!.entry.note).toBe(note);
  });

  it("leaves lineHeight unset when the attribute is missing", () => {
    const block = button('font-size="14px"');
    expect(block.lineHeight).toBeUndefined();
    expect("lineHeight" in block).toBe(false);
    expect(block.fontSize).toBe(14);
  });

  it("leaves a non-finite percentage unset and names it", () => {
    const raw = `${"9".repeat(400)}%`;
    const { result } = convert(
      `<mj-button href="https://x.test" font-size="14px" line-height="${raw}">Go</mj-button>`,
      "mj-button",
    );
    const block = result!.block as ButtonBlock;
    expect(block.lineHeight).toBeUndefined();
    expect(block.fontSize).toBe(14);
    expect(result!.entry.status).toBe("approximated");
    expect(result!.entry.note).toBe(
      `Button line-height "${raw}" could not be read; imported at 1.2.`,
    );
  });

  it("divides a px line-height by the factory font size when the source omits one", () => {
    const block = button('line-height="30px"');
    expect(block.fontSize).toBe(15);
    expect(block.lineHeight).toBe(2);
  });
});

describe("mj-button border-radius", () => {
  it("reads a per-corner border-radius", () => {
    const { result } = convert(
      '<mj-button href="https://x.test" border-radius="8px 0px 8px 0px">Go</mj-button>',
      "mj-button",
    );
    expect((result!.block as ButtonBlock).borderRadius).toEqual({
      topLeft: 8,
      topRight: 0,
      bottomRight: 8,
      bottomLeft: 0,
    });
    expect(result!.entry.status).toBe("converted");
  });

  it("reads a border-radius it cannot read as square corners and reports it approximated", () => {
    const { result } = convert(
      '<mj-button href="https://x.test" border-radius="50%">Go</mj-button>',
      "mj-button",
    );
    expect((result!.block as ButtonBlock).borderRadius).toBe(0);
    expect(result!.entry).toEqual({
      sourceTag: "mj-button",
      templaticalBlockType: "button",
      status: "approximated",
      note: 'Button border-radius "50%" could not be read; imported as square corners.',
    });
  });
});

describe("mj-button border", () => {
  function borderOf(attributes: string) {
    const { result } = convert(
      `<mj-button href="https://x.test" ${attributes}>Go</mj-button>`,
      "mj-button",
    );
    const block = result!.block as ButtonBlock;
    return {
      border: "border" in block ? block.border : "absent",
      entry: result!.entry,
    };
  }

  const converted = {
    sourceTag: "mj-button",
    templaticalBlockType: "button",
    status: "converted",
  };

  function approximated(note: string) {
    return { ...converted, status: "approximated", note };
  }

  // What the editor's border control gives a side before a width is entered.
  const undrawn = { width: 0, style: "solid", color: "#000000" };

  it("reads border onto all four sides", () => {
    const side = { width: 2, style: "dashed", color: "#00ff00" };
    expect(borderOf('border="2px dashed #00ff00"')).toEqual({
      border: { top: side, right: side, bottom: side, left: side },
      entry: converted,
    });
  });

  it("reads each border-<side>, leaving the sides it does not name undrawn", () => {
    expect(
      borderOf(
        'border-top="2px solid #ff0000" border-bottom="1px dotted #0000ff"',
      ),
    ).toEqual({
      border: {
        top: { width: 2, style: "solid", color: "#ff0000" },
        right: undrawn,
        bottom: { width: 1, style: "dotted", color: "#0000ff" },
        left: undrawn,
      },
      entry: converted,
    });
  });

  it("lets a border-<side> override border on that side", () => {
    const base = { width: 1, style: "solid", color: "#000000" };
    expect(
      borderOf('border="1px solid #000000" border-left="3px dashed #ff0000"'),
    ).toEqual({
      border: {
        top: base,
        right: base,
        bottom: base,
        left: { width: 3, style: "dashed", color: "#ff0000" },
      },
      entry: converted,
    });
  });

  it("omits border when nothing is drawn", () => {
    expect(borderOf("")).toEqual({ border: "absent", entry: converted });
    expect(borderOf('border="none"')).toEqual({
      border: "absent",
      entry: converted,
    });
  });

  it("narrows a style the block model lacks to solid and reports it approximated", () => {
    const side = { width: 3, style: "solid", color: "#000000" };
    expect(borderOf('border="3px double #000000"')).toEqual({
      border: { top: side, right: side, bottom: side, left: side },
      entry: approximated(
        'Button border "3px double #000000" uses style double; imported as solid.',
      ),
    });
  });

  it("leaves a side it cannot read undrawn and reports it approximated", () => {
    expect(
      borderOf('border-top="2em solid red" border-bottom="1px solid #000000"'),
    ).toEqual({
      border: {
        top: undrawn,
        right: undrawn,
        bottom: { width: 1, style: "solid", color: "#000000" },
        left: undrawn,
      },
      entry: approximated(
        'Button border-top "2em solid red" could not be read; imported without it.',
      ),
    });
    expect(borderOf('border="thin solid red"')).toEqual({
      border: "absent",
      entry: approximated(
        'Button border "thin solid red" could not be read; imported without it.',
      ),
    });
  });

  it("does not report a border that every border-<side> overrides", () => {
    const side = { width: 1, style: "solid", color: "#000000" };
    expect(
      borderOf(
        'border="3px double #000000" border-top="1px solid #000000" border-right="1px solid #000000" border-bottom="1px solid #000000" border-left="1px solid #000000"',
      ),
    ).toEqual({
      border: { top: side, right: side, bottom: side, left: side },
      entry: converted,
    });
  });

  it("joins notes from border-radius and border when the width is a percentage", () => {
    const result = borderOf(
      'width="50%" border-radius="1em" border="3px ridge #000000"',
    );
    expect(result.entry).toEqual(
      approximated(
        'Button border-radius "1em" could not be read; imported as square corners. ' +
          'Button border "3px ridge #000000" uses style ridge; imported as solid.',
      ),
    );
  });
});

describe("mj-button font-family", () => {
  function fontOf(mjml: string) {
    const { ctx, $ } = ctxFor(mjml);
    const $el = $("mj-button").first() as unknown as Cheerio<Element>;
    const block = oneBlock(convertElement($el, ctx))!.block as ButtonBlock;
    return "fontFamily" in block ? block.fontFamily : "absent";
  }

  it("keeps its own font-family stack", () => {
    expect(
      fontOf(
        `<mjml><mj-body><mj-button href="https://x.test" font-family="'Open Sans', Arial, sans-serif">Go</mj-button></mj-body></mjml>`,
      ),
    ).toBe("'Open Sans', Arial, sans-serif");
  });

  it("omits fontFamily when the attribute is absent", () => {
    expect(
      fontOf(
        '<mjml><mj-body><mj-button href="https://x.test">Go</mj-button></mj-body></mjml>',
      ),
    ).toBe("absent");
  });

  it("does not read the document font that reaches it through mj-all", () => {
    const head =
      '<mj-head><mj-attributes><mj-all font-family="Inter, sans-serif" /></mj-attributes></mj-head>';
    expect(
      fontOf(
        `<mjml>${head}<mj-body><mj-button href="https://x.test">Go</mj-button></mj-body></mjml>`,
      ),
    ).toBe("absent");
    expect(
      fontOf(
        `<mjml>${head}<mj-body><mj-button href="https://x.test" font-family="Georgia, serif">Go</mj-button></mj-body></mjml>`,
      ),
    ).toBe("Georgia");
  });
});

describe("mj-button width", () => {
  /** `"absent"` when the block has no `width` key — a fit-to-content button. */
  function buttonWith(
    width: string | null,
    extra = "",
    overrides: Partial<ConvertContext> = {},
  ) {
    const markup =
      width === null
        ? `<mj-button href="https://x.test" ${extra}>Go</mj-button>`
        : `<mj-button href="https://x.test" width="${width}" ${extra}>Go</mj-button>`;
    const { result } = convert(markup, "mj-button", overrides);
    const block = result!.block as ButtonBlock;
    return {
      width: "width" in block ? block.width : "absent",
      entry: result!.entry,
    };
  }

  const converted = {
    sourceTag: "mj-button",
    templaticalBlockType: "button",
    status: "converted",
  };

  function approximated(note: string) {
    return {
      sourceTag: "mj-button",
      templaticalBlockType: "button",
      status: "approximated",
      note,
    };
  }

  it("reads a missing width as fit to content", () => {
    expect(buttonWith(null)).toEqual({ width: "absent", entry: converted });
  });

  it('reads 100% as "full"', () => {
    expect(buttonWith("100%")).toEqual({ width: "full", entry: converted });
    expect(buttonWith("100.0%").width).toBe("full");
  });

  it("reads a px width as that many px", () => {
    expect(buttonWith("240px")).toEqual({ width: 240, entry: converted });
    expect(buttonWith("240").width).toBe(240);
    expect(buttonWith("240.4px").width).toBe(240);
  });

  it("keeps a px width that reaches or passes the column as px", () => {
    // The renderer writes "full" as 100% and a number as px, so a px width
    // never stands for "full".
    expect(buttonWith("600px")).toEqual({ width: 600, entry: converted });
    expect(buttonWith("700px")).toEqual({ width: 700, entry: converted });
  });

  it("imports a percentage above 0 and below 100 as that percentage", () => {
    expect(buttonWith("50%")).toEqual({ width: "50%", entry: converted });
    expect(buttonWith("40%").width).toBe("40%");
    expect(buttonWith("33.333%").width).toBe("33.33%");
    expect(buttonWith("33.3%").width).toBe("33.3%");
    expect(buttonWith("0.05%")).toEqual({ width: "0.05%", entry: converted });
  });

  it("rounds a percentage at the midpoint and at the 0 and 100 boundaries", () => {
    expect(buttonWith("0.145%")).toEqual({ width: "0.15%", entry: converted });
    expect(buttonWith("33.335%")).toEqual({
      width: "33.34%",
      entry: converted,
    });
    expect(buttonWith("99.995%")).toEqual({ width: "full", entry: converted });
    expect(buttonWith("0.004%")).toEqual({
      width: "absent",
      entry: approximated(
        "Button width 0.004% has no usable size; imported as fit to content.",
      ),
    });
  });

  it("keeps a percentage when the column and the button have side padding", () => {
    expect(buttonWith("50%", 'padding="10px 50px"')).toEqual({
      width: "50%",
      entry: converted,
    });
    expect(buttonWith("40%", "", { columnPadding: 40 }).width).toBe("40%");
    expect(
      buttonWith("40%", 'padding="10px 50px"', { containerWidth: 300 }).width,
    ).toBe("40%");
  });

  it('clamps a percentage above 100 to "full" and reports it approximated', () => {
    expect(buttonWith("150%")).toEqual({
      width: "full",
      entry: approximated("Button width 150% was clamped to 100%."),
    });
  });

  it("reads a width it cannot read as fit to content and reports it approximated", () => {
    expect(buttonWith("auto")).toEqual({
      width: "absent",
      entry: approximated(
        'Button width "auto" could not be read; imported as fit to content.',
      ),
    });
    expect(buttonWith("2em")).toEqual({
      width: "absent",
      entry: approximated(
        'Button width "2em" could not be read; imported as fit to content.',
      ),
    });
  });

  it("reads a width with no usable size as fit to content and reports it approximated", () => {
    for (const raw of ["0px", "0", "-10px", "0.4px", "0%", "-10%"]) {
      expect(buttonWith(raw)).toEqual({
        width: "absent",
        entry: approximated(
          `Button width ${raw} has no usable size; imported as fit to content.`,
        ),
      });
    }
  });
});

describe("mj-divider", () => {
  it("converts thickness, style and colour", () => {
    const { result } = convert(
      '<mj-divider border-width="2px" border-style="dashed" border-color="#cccccc" padding="20px" />',
      "mj-divider",
    );
    const block = result!.block as DividerBlock;

    expect(block.type).toBe("divider");
    expect(block.thickness).toBe(2);
    expect(block.lineStyle).toBe("dashed");
    expect(block.color).toBe("#cccccc");
    expect(result!.entry.status).toBe("converted");
  });

  it("narrows an unsupported border style to solid", () => {
    const { result } = convert(
      '<mj-divider border-style="groove" />',
      "mj-divider",
    );
    expect((result!.block as DividerBlock).lineStyle).toBe("solid");
  });

  it("keeps the factory thickness when border-width is absent", () => {
    const { result } = convert("<mj-divider />", "mj-divider");
    expect((result!.block as DividerBlock).thickness).toBe(1);
  });

  it("skips an explicit zero border-width that takes no room", () => {
    const { result } = convert('<mj-divider border-width="0" />', "mj-divider");
    expect(result!.block).toBeNull();
    expect(result!.entry.status).toBe("skipped");
  });
});

describe("mj-divider width", () => {
  function dividerWith(width: string | null, extra = "") {
    const markup =
      width === null
        ? `<mj-divider ${extra} />`
        : `<mj-divider width="${width}" ${extra} />`;
    const { result } = convert(markup, "mj-divider");
    return {
      width: (result!.block as DividerBlock).width,
      entry: result!.entry,
    };
  }

  const converted = {
    sourceTag: "mj-divider",
    templaticalBlockType: "divider",
    status: "converted",
  };

  function approximated(note: string) {
    return {
      sourceTag: "mj-divider",
      templaticalBlockType: "divider",
      status: "approximated",
      note,
    };
  }

  it('reads a missing width as "full"', () => {
    expect(dividerWith(null)).toEqual({ width: "full", entry: converted });
  });

  it('reads 100% as "full"', () => {
    expect(dividerWith("100%")).toEqual({ width: "full", entry: converted });
    expect(dividerWith("100.0%").width).toBe("full");
  });

  it("keeps any other percentage as a share of the column", () => {
    expect(dividerWith("50%")).toEqual({ width: "50%", entry: converted });
    expect(dividerWith("37.5%").width).toBe("37.5%");
    expect(dividerWith("0%").width).toBe("0%");
  });

  it("keeps a percentage to two decimals, which never prints in exponent form", () => {
    expect(dividerWith("33.333%").width).toBe("33.33%");
    expect(dividerWith("0.0000001%").width).toBe("0%");
  });

  it('clamps a percentage above 100 to "full" and reports it approximated', () => {
    expect(dividerWith("150%")).toEqual({
      width: "full",
      entry: {
        sourceTag: "mj-divider",
        templaticalBlockType: "divider",
        status: "approximated",
        note: "Divider width 150% was clamped to 100%.",
      },
    });
  });

  it("clamps a negative percentage to 0% and reports it approximated", () => {
    expect(dividerWith("-10%")).toEqual({
      width: "0%",
      entry: {
        sourceTag: "mj-divider",
        templaticalBlockType: "divider",
        status: "approximated",
        note: "Divider width -10% was clamped to 0%.",
      },
    });
  });

  it("keeps a px width narrower than the column as px", () => {
    expect(dividerWith("200px")).toEqual({ width: 200, entry: converted });
    expect(dividerWith("200").width).toBe(200);
    expect(dividerWith("0px").width).toBe(0);
  });

  it('reads a px width that reaches the column as "full"', () => {
    expect(dividerWith("600px")).toEqual({ width: "full", entry: converted });
    expect(dividerWith("700px")).toEqual({ width: "full", entry: converted });
  });

  it("measures a px width against the column less the divider's side padding", () => {
    expect(dividerWith("560px", 'padding="10px 20px"')).toEqual({
      width: "full",
      entry: converted,
    });
    expect(dividerWith("559px", 'padding="10px 20px"').width).toBe(559);
  });

  it("clamps a negative px width to 0 and reports it approximated", () => {
    expect(dividerWith("-10px")).toEqual({
      width: 0,
      entry: {
        sourceTag: "mj-divider",
        templaticalBlockType: "divider",
        status: "approximated",
        note: "Divider width -10px was clamped to 0px.",
      },
    });
  });

  it('reads a width it cannot read as "full" and reports it approximated', () => {
    expect(dividerWith("auto")).toEqual({
      width: "full",
      entry: approximated(
        'Divider width "auto" could not be read; imported as full width.',
      ),
    });
    expect(dividerWith("2em").entry).toEqual(
      approximated(
        'Divider width "2em" could not be read; imported as full width.',
      ),
    );
  });

  it("reports a partial-width divider aligned left or right as approximated", () => {
    expect(dividerWith("50%", 'align="left"')).toEqual({
      width: "50%",
      entry: approximated(
        "MJML aligns this divider left; Templatical centres every divider.",
      ),
    });
    expect(dividerWith("200px", 'align="RIGHT"')).toEqual({
      width: 200,
      entry: approximated(
        "MJML aligns this divider right; Templatical centres every divider.",
      ),
    });
  });

  it("keeps a centred or full-width divider converted whatever its align", () => {
    expect(dividerWith("50%", 'align="center"').entry).toEqual(converted);
    expect(dividerWith("100%", 'align="left"').entry).toEqual(converted);
    expect(dividerWith(null, 'align="right"').entry).toEqual(converted);
  });

  it("joins a clamp note and an alignment note", () => {
    expect(dividerWith("-10%", 'align="right"')).toEqual({
      width: "0%",
      entry: approximated(
        "Divider width -10% was clamped to 0%. MJML aligns this divider right; Templatical centres every divider.",
      ),
    });
  });
});

describe("mj-spacer", () => {
  it("converts height", () => {
    const { result } = convert('<mj-spacer height="32px" />', "mj-spacer");
    const block = result!.block as SpacerBlock;

    expect(block.type).toBe("spacer");
    expect(block.height).toBe(32);
    expect(result!.entry.status).toBe("converted");
  });

  it("keeps the factory height when the attribute is absent", () => {
    const { result } = convert("<mj-spacer />", "mj-spacer");
    expect((result!.block as SpacerBlock).height).toBe(24);
  });

  it("honours an explicit zero height rather than falling back", () => {
    const { result } = convert('<mj-spacer height="0" />', "mj-spacer");
    expect((result!.block as SpacerBlock).height).toBe(0);
  });
});

describe("visibility", () => {
  it("carries css-class visibility onto the block", () => {
    const { result } = convert(
      '<mj-spacer height="10px" css-class="tpl-hide-mobile" />',
      "mj-spacer",
    );
    expect(result!.block!.visibility).toEqual({ desktop: true, mobile: false });
  });

  it("warns about foreign css classes and does not set visibility", () => {
    const { result, warnings } = convert(
      '<mj-spacer height="10px" css-class="promo" />',
      "mj-spacer",
    );

    expect("visibility" in result!.block!).toBe(false);
    expect(warnings).toEqual([
      'Dropped CSS class "promo" on <mj-spacer> — consumer CSS has no Templatical equivalent.',
    ]);
  });
});

describe("the fallback ladder", () => {
  it("omits an image without src inside a fallback", () => {
    const { result } = convert(
      "<mj-unknown><mj-image /><mj-text>Visible</mj-text></mj-unknown>",
      "mj-unknown",
    );

    expect(result!.block).toMatchObject({
      type: "html",
      content: "Visible",
    });
    expect(result!.entry).toMatchObject({
      sourceTag: "mj-unknown",
      status: "html-fallback",
      note: expect.stringContaining("<mj-image>"),
    });
  });

  it("keeps carousel images with no alt and reports an omitted image", () => {
    const { result } = convert(
      '<mj-carousel><mj-carousel-image /><mj-carousel-image src="kept.png" /></mj-carousel>',
      "mj-carousel",
    );

    expect(result!.block).toMatchObject({
      type: "html",
      content: '<img src="kept.png" alt width="600" style="max-width:100%">',
    });
    expect(result!.entry).toEqual({
      sourceTag: "mj-carousel",
      templaticalBlockType: "html",
      status: "approximated",
      note: "Carousel interaction has no Templatical equivalent; its 1 images were kept as static HTML. 1 image(s) without src were omitted.",
    });
  });

  it("falls back when every carousel image lacks src", () => {
    const { result } = convert(
      "<mj-carousel><mj-carousel-image /></mj-carousel>",
      "mj-carousel",
    );

    expect(result!.block).toMatchObject({ type: "html", content: "" });
    expect(result!.entry).toMatchObject({
      sourceTag: "mj-carousel",
      status: "html-fallback",
      note: expect.stringContaining("<mj-carousel-image>"),
    });
  });

  it("converts mj-raw to an html block, preserving inner markup", () => {
    const { result } = convert(
      "<mj-raw><!--[if mso]>x<![endif]--></mj-raw>",
      "mj-raw",
    );

    expect(result!.block!.type).toBe("html");
    expect((result!.block as { content: string }).content).toBe(
      "<!--[if mso]>x<![endif]-->",
    );
    expect(result!.entry).toEqual({
      sourceTag: "mj-raw",
      templaticalBlockType: "html",
      status: "converted",
    });
  });

  it("falls back for mj-carousel and mj-accordion too", () => {
    expect(convert("<mj-carousel />", "mj-carousel").result!.entry.status).toBe(
      "html-fallback",
    );
    expect(
      convert("<mj-accordion />", "mj-accordion").result!.entry.status,
    ).toBe("html-fallback");
  });

  it("renders carousel images as HTML with links and reports the lost interaction", () => {
    const { result } = convert(
      '<mj-carousel><mj-carousel-image src="first.png" alt="First" href="https://shop.test/first" /><mj-carousel-image src="second.png" alt="Second" /></mj-carousel>',
      "mj-carousel",
    );

    expect(result!.block!.type).toBe("html");
    expect((result!.block as { content: string }).content).toBe(
      '<a href="https://shop.test/first"><img src="first.png" alt="First" width="600" style="max-width:100%"></a><img src="second.png" alt="Second" width="600" style="max-width:100%">',
    );
    expect(result!.entry).toEqual({
      sourceTag: "mj-carousel",
      templaticalBlockType: "html",
      status: "approximated",
      note: "Carousel interaction has no Templatical equivalent; its 2 images were kept as static HTML.",
    });
  });

  it("keeps carousel images visible after rendering and MJML compilation", async () => {
    const source =
      '<mjml><mj-body><mj-section><mj-column><mj-carousel><mj-carousel-image src="first.png" alt="First" href="https://shop.test/first" /><mj-carousel-image src="second.png" alt="Second" /></mj-carousel></mj-column></mj-section></mj-body></mjml>';
    const imported = convertMjmlTemplate(source);
    const rendered = await renderToMjml(imported.content);
    // The renderer package has MJML as a devDependency; this importer does not.
    const mjml2html = createRequire(
      new URL("../../../renderer/package.json", import.meta.url),
    )("mjml") as (source: string) => Promise<{ html: string }>;
    const html = (await mjml2html(rendered)).html;

    expect(
      imported.report.entries.some(
        (entry) => entry.sourceTag === "mj-carousel",
      ),
    ).toBe(true);
    expect(html).toContain('<img src="first.png"');
    expect(rendered).not.toContain("<mj-carousel-image");
    expect(html).toContain('src="second.png"');
    expect(html).toContain('href="https://shop.test/first"');
  });

  it("skips mj-include and names the path it could not resolve", () => {
    const { result } = convert(
      '<mj-include path="./header.mjml" />',
      "mj-include",
    );

    expect(result).toEqual({
      block: null,
      entry: {
        sourceTag: "mj-include",
        templaticalBlockType: null,
        status: "skipped",
        note: 'Cannot resolve <mj-include path="./header.mjml"> — the importer reads a single string and has no filesystem access. Inline the include before importing.',
      },
    });
  });

  it("flattens an unknown mj-* wrapper to visible HTML", () => {
    const { result } = convert(
      '<mj-widget data-widget-id="42"><mj-image src="widget.png" alt="Widget" /></mj-widget>',
      "mj-widget",
    );

    expect(result!.block!.type).toBe("html");
    expect((result!.block as { content: string }).content).toBe(
      '<img src="widget.png" alt="Widget" width="600" style="max-width:100%">',
    );
    expect(result!.entry.status).toBe("html-fallback");
    expect(result!.entry.note).toContain("<mj-widget>");
    expect(result!.entry.note).toContain("<mj-image>");
  });

  it("keeps tables, navbar links and social links in a flattened wrapper", () => {
    const content = (mjml: string) => {
      const { result } = convert(mjml, "mj-widget");
      return (result!.block as { content: string }).content;
    };

    expect(
      content(
        "<mj-widget><mj-table><tr><td>A</td><td>B</td></tr></mj-table></mj-widget>",
      ),
    ).toBe("<table><tr><td>A</td><td>B</td></tr></table>");
    expect(
      content(
        '<mj-widget><mj-navbar><mj-navbar-link href="https://shop.test">Buy</mj-navbar-link></mj-navbar></mj-widget>',
      ),
    ).toBe('<a href="https://shop.test">Buy</a>');
    expect(
      content(
        '<mj-widget><mj-social><mj-social-element href="https://x.test/me" src="x.png" alt="X">Follow</mj-social-element></mj-social></mj-widget>',
      ),
    ).toBe('<a href="https://x.test/me"><img src="x.png" alt="X">Follow</a>');
  });

  it("uses the parent navbar base URL inside accordion fallback HTML", () => {
    const { result } = convert(
      '<mj-accordion><mj-accordion-text><mj-navbar base-url="https://shop.test"><mj-navbar-link href="/buy">Buy</mj-navbar-link><mj-navbar-link href="https://other.test/x">Other</mj-navbar-link><mj-navbar-link href="">Home</mj-navbar-link></mj-navbar></mj-accordion-text></mj-accordion>',
      "mj-accordion",
    );

    expect((result!.block as { content: string }).content).toBe(
      '<a href="https://shop.test/buy">Buy</a><a href="https://shop.testhttps://other.test/x">Other</a><a href="https://shop.test">Home</a>',
    );
  });

  it("preserves and escapes a resolved table role in fallback HTML", () => {
    const { result } = convert(
      '<mj-accordion><mj-accordion-text><mj-table role="presentation &amp; layout"><tr><td>Cell</td></tr></mj-table></mj-accordion-text></mj-accordion>',
      "mj-accordion",
    );

    expect((result!.block as { content: string }).content).toBe(
      '<table role="presentation &amp; layout"><tr><td>Cell</td></tr></table>',
    );
  });

  it("preserves an inherited mj-table role in fallback HTML", () => {
    const { ctx, $ } = ctxFor(
      '<mjml><mj-head><mj-attributes><mj-table role="presentation" /></mj-attributes></mj-head><mj-body><mj-accordion><mj-accordion-text><mj-table><tr><td>Cell</td></tr></mj-table></mj-accordion-text></mj-accordion></mj-body></mjml>',
    );
    const $accordion = $(
      "mj-body mj-accordion",
    ).first() as unknown as Cheerio<Element>;
    const result = oneBlock(convertElement($accordion, ctx));

    expect((result!.block as { content: string }).content).toBe(
      '<table role="presentation"><tr><td>Cell</td></tr></table>',
    );
  });

  it("gives icon-only social links without a usable image visible text", () => {
    const { result } = convert(
      '<mj-accordion><mj-accordion-text><mj-social><mj-social-element name="facebook" href="https://fb.test/me" /><mj-social-element name="linkedin" src=" " href="https://li.test/me" /><mj-social-element name="github" href="https://gh.test/me">Follow</mj-social-element><mj-social-element href="https://site.test/me" /></mj-social></mj-accordion-text></mj-accordion>',
      "mj-accordion",
    );

    expect((result!.block as { content: string }).content).toBe(
      '<a href="https://fb.test/me">facebook</a><a href="https://li.test/me">linkedin</a><a href="https://gh.test/me">Follow</a><a href="https://site.test/me">social</a>',
    );
  });

  it("keeps a social element's own image markup instead of a label", () => {
    const { result } = convert(
      '<mj-accordion><mj-accordion-text><mj-social><mj-social-element name="facebook" href="https://fb.test/me"><img src="https://site.test/icon.png" alt="Facebook"></mj-social-element></mj-social></mj-accordion-text></mj-accordion>',
      "mj-accordion",
    );

    expect((result!.block as { content: string }).content).toBe(
      '<a href="https://fb.test/me"><img src="https://site.test/icon.png" alt="Facebook"></a>',
    );
  });

  it("compiles a nested unknown widget's image to a visible image", async () => {
    const source =
      '<mjml><mj-body><mj-section><mj-column><mj-widget><mj-image src="widget.png" alt="Widget" /></mj-widget></mj-column></mj-section></mj-body></mjml>';
    const imported = convertMjmlTemplate(source);
    const rendered = await renderToMjml(imported.content);
    const mjml2html = createRequire(
      new URL("../../../renderer/package.json", import.meta.url),
    )("mjml") as (source: string) => Promise<{ html: string }>;
    const html = (await mjml2html(rendered)).html;

    expect(html).toContain('<img src="widget.png" alt="Widget"');
    expect(html).not.toContain("<mj-widget");
  });

  it("compiles a lone carousel image in a column with its link", async () => {
    const source =
      '<mjml><mj-body><mj-section><mj-column><mj-carousel-image src="lone.png" alt="Lone" href="https://shop.test/lone" /></mj-column></mj-section></mj-body></mjml>';
    const imported = convertMjmlTemplate(source);
    const rendered = await renderToMjml(imported.content);
    const mjml2html = createRequire(
      new URL("../../../renderer/package.json", import.meta.url),
    )("mjml") as (source: string) => Promise<{ html: string }>;
    const html = (await mjml2html(rendered)).html;

    expect(html).toContain(
      '<a href="https://shop.test/lone"><img src="lone.png" alt="Lone"',
    );
    expect(html).not.toContain("<mj-carousel-image");
    expect(imported.report.entries).toContainEqual(
      expect.objectContaining({
        sourceTag: "mj-carousel-image",
        status: "html-fallback",
        note: expect.stringContaining("<mj-carousel-image>"),
      }),
    );
  });

  it("compiles a column-nested hero's text and image", async () => {
    const source =
      '<mjml><mj-body><mj-section><mj-column><mj-hero><mj-text><p>Hello hero</p></mj-text><mj-image src="hero.png" alt="Hero" /></mj-hero></mj-column></mj-section></mj-body></mjml>';
    const imported = convertMjmlTemplate(source);
    const section = imported.content.blocks[0] as SectionBlock;
    const fallback = section.children[0][0] as {
      type: "html";
      content: string;
    };
    const rendered = await renderToMjml(imported.content);
    const mjml2html = createRequire(
      new URL("../../../renderer/package.json", import.meta.url),
    )("mjml") as (source: string) => Promise<{ html: string }>;
    const html = (await mjml2html(rendered)).html;

    expect(fallback.content).toBe(
      '<p>Hello hero</p><img src="hero.png" alt="Hero" width="600" style="max-width:100%">',
    );
    expect(html).toContain("<p>Hello hero</p>");
    expect(html).toContain('<img src="hero.png" alt="Hero"');
    expect(html).not.toContain("<mj-hero");
    expect(imported.report.entries).toContainEqual(
      expect.objectContaining({
        sourceTag: "mj-hero",
        status: "html-fallback",
      }),
    );
  });

  it("maps common MJML leaves while retaining ordinary HTML", () => {
    const { result } = convert(
      '<mj-widget><div class="card"><mj-text><strong>Hi</strong></mj-text><mj-button href="https://shop.test">Buy</mj-button><mj-divider /><mj-spacer height="10px" /><mj-raw><em>Raw</em></mj-raw></div></mj-widget>',
      "mj-widget",
    );

    expect((result!.block as { content: string }).content).toBe(
      '<div class="card"><strong>Hi</strong><a href="https://shop.test">Buy</a><hr><em>Raw</em></div>',
    );
    expect(result!.entry.status).toBe("html-fallback");
  });

  it("keeps the displayed width of a fallback image, never the file size", () => {
    const html = (mjml: string, overrides: Partial<ConvertContext> = {}) => {
      const { result } = convert(mjml, "mj-widget", overrides);
      return (result!.block as { content: string }).content;
    };
    const image = (attrs: string, overrides?: Partial<ConvertContext>) =>
      html(
        `<mj-widget><mj-image src="large.png" ${attrs} /></mj-widget>`,
        overrides,
      );

    expect(image('width="40px"')).toBe(
      '<img src="large.png" alt width="40" style="max-width:100%">',
    );
    expect(image('width="40px" href="https://shop.test"')).toBe(
      '<a href="https://shop.test"><img src="large.png" alt width="40" style="max-width:100%"></a>',
    );
    expect(image("")).toBe(
      '<img src="large.png" alt width="600" style="max-width:100%">',
    );
    expect(image('width="900px"')).toBe(
      '<img src="large.png" alt width="600" style="max-width:100%">',
    );
    expect(image('width="550px" padding="10px 25px"')).toBe(
      '<img src="large.png" alt width="550" style="max-width:100%">',
    );
    expect(image('width="549px" padding="10px 25px"')).toBe(
      '<img src="large.png" alt width="549" style="max-width:100%">',
    );
    expect(
      image('width="542px" padding="10px 25px" border="4px solid #000"'),
    ).toBe('<img src="large.png" alt width="542" style="max-width:100%">');
    expect(image('width="40px" padding="10px 25px"')).toBe(
      '<img src="large.png" alt width="40" style="max-width:100%">',
    );
    expect(image("", { contentWidth: 280 })).toBe(
      '<img src="large.png" alt width="280" style="max-width:100%">',
    );
    expect(image('width="50%"')).toBe(
      '<img src="large.png" alt width="300" style="max-width:100%">',
    );
    expect(image('width="100%"')).toBe(
      '<img src="large.png" alt width="600" style="max-width:100%">',
    );
    expect(image('width="150%"')).toBe(
      '<img src="large.png" alt width="600" style="max-width:100%">',
    );
    expect(image('width="0%"')).toBe(
      '<img src="large.png" alt width="0" style="max-width:100%">',
    );
    expect(image('width="0"')).toBe(
      '<img src="large.png" alt width="0" style="max-width:100%">',
    );
    expect(image('width="-5px"')).toBe(
      '<img src="large.png" alt width="0" style="max-width:100%">',
    );
    expect(image('width="2em"')).toBe(
      '<img src="large.png" alt width="600" style="max-width:100%">',
    );
    expect(image('padding="0 10px" padding-left=" "')).toBe(
      '<img src="large.png" alt width="580" style="max-width:100%">',
    );
    expect(image('padding="20px"', { contentWidth: 10 })).toBe(
      '<img src="large.png" alt width="0" style="max-width:100%">',
    );
  });

  it("keeps a carousel image's displayed width in fallback HTML", () => {
    const { result } = convert(
      '<mj-carousel><mj-carousel-image src="slide.png" alt="Slide" width="40px" /></mj-carousel>',
      "mj-carousel",
    );

    expect((result!.block as { content: string }).content).toBe(
      '<img src="slide.png" alt="Slide" width="40" style="max-width:100%">',
    );
  });

  it("keeps a nested carousel image's displayed width when the tag is flattened", () => {
    const { result } = convert(
      '<mj-widget><mj-carousel-image src="slide.png" alt="Slide" width="40px" /></mj-widget>',
      "mj-widget",
    );

    expect((result!.block as { content: string }).content).toBe(
      '<img src="slide.png" alt="Slide" width="40" style="max-width:100%">',
    );
  });

  it("draws no fallback divider whose border paints nothing", () => {
    const html = (divider: string) => {
      const { result } = convert(
        `<mj-widget>${divider}<mj-text>Hi</mj-text></mj-widget>`,
        "mj-widget",
      );
      return (result!.block as { content: string }).content;
    };

    expect(html("<mj-divider />")).toBe("<hr>Hi");
    expect(
      html(
        '<mj-divider border-width="2px" border-style="dashed" border-color="#cccccc" />',
      ),
    ).toBe("<hr>Hi");
    expect(html('<mj-divider border-width="2em" />')).toBe("<hr>Hi");
    expect(html('<mj-divider border-color="rgba(0, 0, 0, 0.5)" />')).toBe(
      "<hr>Hi",
    );
    expect(html('<mj-divider border-style="none" padding="0" />')).toBe("Hi");
    expect(
      html('<mj-divider border-style="none" border-width="4px" padding="0" />'),
    ).toBe("Hi");
    expect(
      html('<mj-divider border-style="none" padding="20px -0.4px" />'),
    ).toBe("Hi");
    expect(html('<mj-divider border-width="0" padding="10px 0" />')).toBe(
      '<div style="height:20px"></div>Hi',
    );
    expect(
      html(
        '<mj-divider border-style="hidden" border-width="20px" padding="8px 0" />',
      ),
    ).toBe('<div style="height:16px"></div>Hi');
    expect(html('<mj-divider border-color="transparent" padding="0" />')).toBe(
      "Hi",
    );
    expect(
      html(
        '<mj-divider border-color="transparent" border-width="2em" padding="10px" />',
      ),
    ).toBe('<div style="height:20px"></div>Hi');
    expect(
      html(
        '<mj-divider border-color="transparent" border-width="4px" padding="0" />',
      ),
    ).toBe('<div style="height:4px"></div>Hi');
    expect(
      html(
        '<mj-divider border-color="rgba(0, 0, 0, 0)" border-width="6px" padding="1px 0" />',
      ),
    ).toBe('<div style="height:8px"></div>Hi');
    expect(
      html('<mj-divider border-color="#00000000" border-width="3px" />'),
    ).toBe('<div style="height:3px"></div>Hi');
    expect(html('<mj-divider border-color="#0000" border-width="3px" />')).toBe(
      '<div style="height:3px"></div>Hi',
    );
    expect(
      html(
        '<mj-divider border-color="hsla(0, 0%, 100%, 0)" border-width="5px" padding="0" />',
      ),
    ).toBe('<div style="height:5px"></div>Hi');
    expect(
      html(
        '<mj-divider border-color="transparent" border-width="20px" padding="-10px" />',
      ),
    ).toBe('<div style="height:20px"></div>Hi');
    expect(
      html(
        '<mj-divider border-color="transparent" border-width="20px" padding="20px" padding-top="-10px" />',
      ),
    ).toBe('<div style="height:60px"></div>Hi');
    expect(
      html(
        '<mj-divider border-style="none" padding="20px" padding-top="-0.4px" />',
      ),
    ).toBe('<div style="height:40px"></div>Hi');
    expect(
      html(
        '<mj-divider border-style="none" padding="20px 10px" padding-top=" " />',
      ),
    ).toBe('<div style="height:40px"></div>Hi');
    expect(
      html('<mj-divider border-style="none" padding="20px" padding-top="0" />'),
    ).toBe('<div style="height:20px"></div>Hi');
  });

  it("keeps painted fallback divider widths within the line's available room", () => {
    const html = (divider: string, overrides: Partial<ConvertContext> = {}) => {
      const { result } = convert(
        `<mj-widget>${divider}<mj-text>Hi</mj-text></mj-widget>`,
        "mj-widget",
        overrides,
      );
      return (result!.block as { content: string }).content;
    };

    expect(html("<mj-divider />")).toBe("<hr>Hi");
    expect(html('<mj-divider width="100%" />')).toBe("<hr>Hi");
    expect(html('<mj-divider width="40%" />')).toBe(
      '<hr style="width:40%;margin-left:auto;margin-right:auto">Hi',
    );
    expect(html('<mj-divider width="120px" />')).toBe(
      '<hr style="width:120px;margin-left:auto;margin-right:auto">Hi',
    );
    const room = { containerWidth: 300, columnPadding: 20 };
    expect(html('<mj-divider width="239px" padding="0 20px" />', room)).toBe(
      '<hr style="width:239px;margin-left:auto;margin-right:auto">Hi',
    );
    expect(html('<mj-divider width="240px" padding="0 20px" />', room)).toBe(
      "<hr>Hi",
    );
  });

  it("keeps ordinary HTML unchanged in a fallback", () => {
    const { result } = convert(
      '<div class="card"><span data-id="42">Hello</span></div>',
      "div",
    );

    expect((result!.block as { content: string }).content).toBe(
      '<div class="card"><span data-id="42">Hello</span></div>',
    );
    expect(result!.entry.status).toBe("html-fallback");
    expect(result!.entry.note).toBe(
      "<div> is not an MJML element; its HTML markup was preserved.",
    );
  });

  it("keeps accordion title and body visible while flattening MJML tags", () => {
    const { result } = convert(
      "<mj-accordion><mj-accordion-element><mj-accordion-title>Details</mj-accordion-title><mj-accordion-text><p>Body</p></mj-accordion-text></mj-accordion-element></mj-accordion>",
      "mj-accordion",
    );

    expect((result!.block as { content: string }).content).toBe(
      "Details<p>Body</p>",
    );
    expect(result!.entry.note).toContain("<mj-accordion-text>");
  });
});
