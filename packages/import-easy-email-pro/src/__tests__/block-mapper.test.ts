import {
  elementIdIssues,
  createDefaultTemplateContent,
} from "@templatical/types";
import { describe, expect, it } from "vitest";
import { convertLeaf, isLeafType } from "../block-mapper";
import { contextFromPage } from "../normalize";
import type { EasyEmailProNode } from "../types";
import type {
  ButtonBlock,
  DividerBlock,
  HtmlBlock,
  ImageBlock,
  MenuBlock,
  ParagraphBlock,
  SocialIconsBlock,
  SpacerBlock,
  TableBlock,
  TitleBlock,
  VideoBlock,
} from "@templatical/types";

const emptyPage: EasyEmailProNode = {
  type: "page",
  data: {},
  attributes: {},
  children: [],
};
function map(
  node: EasyEmailProNode,
  page: EasyEmailProNode = emptyPage,
  contentWidth?: number,
) {
  return convertLeaf(node, {
    resolve: contextFromPage(page),
    warnings: [],
    ...(contentWidth !== undefined ? { contentWidth } : {}),
  });
}

function dividerWidth(
  attributes: Record<string, unknown>,
  contentWidth?: number,
): DividerBlock["width"] {
  const { blocks } = map(
    { type: "standard-divider", data: {}, attributes, children: [] },
    emptyPage,
    contentWidth,
  );
  return (blocks[0] as DividerBlock).width;
}

describe("convertLeaf", () => {
  it("keeps alpha-zero button fills and divider lines transparent", () => {
    for (const fill of ["rgba(0,0,0,0)", "rgba(255,0,0,0.0004)"]) {
      const button = map({
        type: "standard-button",
        data: {},
        attributes: { "background-color": fill },
        children: [{ text: "Go" }],
      }).blocks[0] as ButtonBlock;
      expect(button.backgroundColor).toBe("transparent");
      const divider = map({
        type: "standard-divider",
        data: {},
        visible: "desktop",
        attributes: {
          "border-color": fill,
          "border-width": "3px",
          "padding-top": "2px",
          "padding-bottom": "4px",
        },
        children: [],
      });
      expect(divider.blocks[0].type).toBe("spacer");
      expect((divider.blocks[0] as SpacerBlock).height).toBe(9);
      expect(divider.entries[0].status).toBe("converted");
      expect(divider.entries[0].note).toContain("9px");
      expect(divider.blocks[0].visibility).toEqual({
        desktop: true,
        mobile: false,
      });
      const empty = map({
        type: "standard-divider",
        data: {},
        attributes: { "border-color": fill, "border-width": "0px" },
        children: [],
      });
      expect(empty.blocks).toEqual([]);
      expect(empty.entries[0].status).toBe("skipped");
      const defaultWidth = map({
        type: "standard-divider",
        data: {},
        attributes: { "border-color": fill },
        children: [],
      });
      expect(defaultWidth.blocks[0].type).toBe("spacer");
      expect((defaultWidth.blocks[0] as SpacerBlock).height).toBe(1);
      const opaqueZero = map({
        type: "standard-divider",
        data: {},
        attributes: { "border-color": "#ff0000", "border-width": "0px" },
        children: [],
      });
      expect(opaqueZero.blocks).toEqual([]);
      expect(opaqueZero.entries[0].status).toBe("skipped");
    }
  });
  it("maps a paragraph from children text, not from a missing field", () => {
    const { blocks, entries } = map({
      type: "standard-paragraph",
      data: {},
      attributes: { "font-size": "36px" },
      children: [{ text: "St. Patrick's Day" }],
    });
    expect(blocks[0].type).toBe("paragraph");
    expect((blocks[0] as ParagraphBlock).content).toBe(
      '<p style="font-size: 36px">St. Patrick\'s Day</p>',
    );
    expect(entries[0]).toEqual({
      sourceType: "standard-paragraph",
      blockType: "paragraph",
      status: "converted",
    });
  });

  it("maps standard-text to a paragraph, the same way as standard-paragraph", () => {
    const { blocks, entries } = map({
      type: "standard-text",
      data: {},
      attributes: {
        color: "#ff0000",
        "font-size": "18px",
        align: "center",
        "padding-top": "10px",
      },
      children: [{ text: "Hello " }, { text: "world", bold: true }],
    });
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe("paragraph");
    expect((blocks[0] as ParagraphBlock).content).toBe(
      '<p style="color: #ff0000; font-size: 18px; text-align: center">Hello <strong>world</strong></p>',
    );
    expect(blocks[0].styles.padding).toEqual({
      top: 10,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(entries).toEqual([
      {
        sourceType: "standard-text",
        blockType: "paragraph",
        status: "converted",
      },
    ]);
  });

  it("keeps a styled paragraph with no children inside a p", () => {
    const { blocks } = map({
      type: "standard-paragraph",
      data: {},
      attributes: { align: "right" },
    });
    expect((blocks[0] as ParagraphBlock).content).toBe(
      '<p style="text-align: right"></p>',
    );
  });

  it("wraps an html-block-node paragraph in a div so its alignment stays on the block", () => {
    const { blocks, entries } = map({
      type: "standard-paragraph",
      data: {},
      attributes: { align: "right" },
      children: [
        {
          type: "html-block-node",
          data: { tagName: "div" },
          children: [{ text: "Menu" }],
        },
      ],
    });
    expect((blocks[0] as ParagraphBlock).content).toBe(
      '<div style="text-align: right"><div>Menu</div></div>',
    );
    expect(entries[0].status).toBe("converted");
  });

  it("keeps the inline html-node children of a standard-text", () => {
    const { blocks, entries } = map({
      type: "standard-text",
      data: {},
      attributes: { align: "center", "font-size": "56px" },
      children: [
        { text: "" },
        {
          type: "html-node",
          data: { tagName: "em" },
          attributes: { style: "font-style: italic" },
          children: [{ text: "The Studio," }],
        },
        { text: "" },
        {
          type: "html-node",
          data: { tagName: "br" },
          attributes: {},
          children: [{ text: "" }],
        },
        { text: "est. 2019" },
      ],
    });
    expect((blocks[0] as ParagraphBlock).content).toBe(
      '<p style="font-size: 56px; text-align: center"><em style="font-style: italic">The Studio,</em><br />est. 2019</p>',
    );
    expect(entries[0].status).toBe("converted");
  });

  it("keeps a mergetag inside a paragraph as a liquid token", () => {
    const { blocks } = map({
      type: "standard-paragraph",
      data: {},
      attributes: {},
      children: [
        { text: "Hello " },
        {
          type: "mergetag",
          data: {},
          attributes: {},
          children: [{ text: "customer.name" }],
        },
        { text: ", here is your order" },
      ],
    });
    expect((blocks[0] as ParagraphBlock).content).toBe(
      "Hello {{ customer.name }}, here is your order",
    );
  });

  it("html-fallbacks an html-node that sits in a column on its own", () => {
    const node: EasyEmailProNode = {
      type: "html-node",
      data: { tagName: "span" },
      attributes: {},
      children: [{ text: "stray" }],
    };
    const { blocks, entries } = map(node);
    expect(blocks[0].type).toBe("html");
    expect((blocks[0] as HtmlBlock).content).toBe(JSON.stringify(node));
    expect(entries[0]).toEqual({
      sourceType: "html-node",
      blockType: "html",
      status: "html-fallback",
      note: 'Unknown Easy Email Pro type "html-node"; preserved as HTML.',
    });
  });

  it("reads standard-text through blockAttributes and the TEXT category", () => {
    const page: EasyEmailProNode = {
      type: "page",
      data: {
        blockAttributes: { "standard-text": { color: "#00ff00" } },
        categoryAttributes: { TEXT: { "padding-left": "7px" } },
      },
      attributes: {},
      children: [],
    };
    const { blocks } = map(
      {
        type: "standard-text",
        data: {},
        attributes: {},
        children: [{ text: "Cascade" }],
      },
      page,
    );
    expect((blocks[0] as ParagraphBlock).content).toBe(
      '<p style="color: #00ff00">Cascade</p>',
    );
    expect(blocks[0].styles.padding.left).toBe(7);
  });

  it("maps standard-h1 to Title level 1", () => {
    const { blocks } = map({
      type: "standard-h1",
      data: {},
      attributes: {},
      children: [{ text: "Hello" }],
    });
    expect(blocks[0].type).toBe("title");
    expect((blocks[0] as TitleBlock).level).toBe(1);
    expect((blocks[0] as TitleBlock).content).toBe("Hello");
  });

  it("uses button children text, not data.content", () => {
    const { blocks } = map({
      type: "standard-button",
      data: { content: "Button" },
      attributes: {
        "background-color": "#C5900C",
        href: "https://x.test",
        width: "100%",
      },
      children: [{ text: "Book a table" }],
    });
    const b = blocks[0] as ButtonBlock;
    expect(b.text).toBe("Book a table");
    expect(b.url).toBe("https://x.test");
    expect(b.backgroundColor).toBe("#c5900c");
    expect(b.width).toBe("full");
  });

  describe("button width", () => {
    function widthOf(width: unknown, extra: Record<string, unknown> = {}) {
      const { blocks, entries } = map({
        type: "standard-button",
        data: {},
        attributes: { "background-color": "#C5900C", width, ...extra },
        children: [{ text: "Go" }],
      });
      return {
        width: (blocks[0] as ButtonBlock).width,
        status: entries[0].status,
        note: entries[0].note,
      };
    }

    it("keeps a share of the column as a percentage", () => {
      expect(widthOf("40%")).toEqual({
        width: "40%",
        status: "converted",
        note: undefined,
      });
      expect(widthOf(" 33.333% ")).toEqual({
        width: "33.33%",
        status: "converted",
        note: undefined,
      });
    });

    it("spans the column at 100%, including a share that rounds to it", () => {
      expect(widthOf("100.004%")).toEqual({
        width: "full",
        status: "converted",
        note: undefined,
      });
    });

    it("clamps a share above 100% and notes it", () => {
      expect(widthOf("140%")).toEqual({
        width: "full",
        status: "approximated",
        note: "Button width 140% was clamped to 100%.",
      });
    });

    it("fits the label and notes a share of 0 or below", () => {
      expect(widthOf("0%")).toEqual({
        width: undefined,
        status: "approximated",
        note: "Button width 0% has no usable size; imported as fit to content.",
      });
      expect(widthOf("-20%")).toEqual({
        width: undefined,
        status: "approximated",
        note: "Button width -20% has no usable size; imported as fit to content.",
      });
    });

    it("fits the label and notes an unreadable percentage", () => {
      expect(widthOf("wide%")).toEqual({
        width: undefined,
        status: "approximated",
        note: "Button width wide% could not be read; imported as fit to content.",
      });
    });

    it("keeps a px width and an unset width as before", () => {
      expect(widthOf("180px").width).toBe(180);
      expect(widthOf(undefined).width).toBeUndefined();
    });

    it("reads a line height, px over the factory 15px label when no font size is set", () => {
      const lineHeightOf = (value: unknown) => {
        const { blocks, entries } = map({
          type: "standard-button",
          data: {},
          attributes: { "background-color": "#C5900C", "line-height": value },
          children: [{ text: "Go" }],
        });
        return {
          lineHeight: (blocks[0] as ButtonBlock).lineHeight,
          status: entries[0].status,
          note: entries[0].note,
        };
      };
      expect(lineHeightOf("150%")).toEqual({
        lineHeight: 1.5,
        status: "converted",
        note: undefined,
      });
      expect(lineHeightOf(1.75).lineHeight).toBe(1.75);
      expect(lineHeightOf("30px").lineHeight).toBe(2);
      expect(lineHeightOf("2em").lineHeight).toBe(2);
      for (const unset of ["120%", "normal", "", undefined]) {
        expect(lineHeightOf(unset)).toEqual({
          lineHeight: undefined,
          status: "converted",
          note: undefined,
        });
      }
      expect(lineHeightOf("tall")).toEqual({
        lineHeight: undefined,
        status: "approximated",
        note: 'Button line-height "tall" could not be read; imported at 1.2.',
      });
    });

    // The label renders at the button's own 30px, so 200% stays 2.
    it("keeps a relative line height as a multiple of the button's own px font size", () => {
      const lineHeightOf = (attributes: Record<string, unknown>) => {
        const { blocks, entries } = map({
          type: "standard-button",
          data: {},
          attributes: { "background-color": "#C5900C", ...attributes },
          children: [{ text: "Go" }],
        });
        return {
          fontSize: (blocks[0] as ButtonBlock).fontSize,
          lineHeight: (blocks[0] as ButtonBlock).lineHeight,
          status: entries[0].status,
          note: entries[0].note,
        };
      };
      expect(
        lineHeightOf({ "font-size": "30px", "line-height": "200%" }),
      ).toEqual({
        fontSize: 30,
        lineHeight: 2,
        status: "converted",
        note: undefined,
      });
      expect(
        lineHeightOf({ "font-size": "30px", "line-height": "2em" }).lineHeight,
      ).toBe(2);
      expect(
        lineHeightOf({ "font-size": "30px", "line-height": "1.5" }).lineHeight,
      ).toBe(1.5);
      // Beside a font size it can't read, the ratio stays on the 15px label;
      // the font-size note is the only loss.
      for (const lineHeight of ["150%", "1.5em", "1.5"]) {
        expect(
          lineHeightOf({ "font-size": "2em", "line-height": lineHeight }),
        ).toEqual({
          fontSize: 15,
          lineHeight: 1.5,
          status: "approximated",
          note: 'Button font-size "2em" could not be read; imported at 15px.',
        });
      }
    });

    it("joins the outline note and the width note", () => {
      expect(
        widthOf("0%", {
          "background-color": undefined,
          "border-enabled": true,
        }),
      ).toEqual({
        width: undefined,
        status: "approximated",
        note: "outlined button has no Templatical equivalent. Button width 0% has no usable size; imported as fit to content.",
      });
    });
  });

  it("does not keep factory #333333 on an outlined button", () => {
    const { blocks, entries } = map({
      type: "standard-button",
      data: { content: "Button" },
      attributes: {
        "border-enabled": true,
        "border-color": "#C5900C",
        "border-width": "3px",
        color: "#C5900C",
      },
      children: [{ text: "Ghost" }],
    });
    const b = blocks[0] as ButtonBlock;
    expect(b.backgroundColor).toBe("#ffffff");
    expect(b.textColor).toBe("#c5900c");
    expect(entries[0].status).toBe("approximated");
    expect(entries[0].note).toMatch(/outline/i);
  });

  it("maps an image src and href", () => {
    const { blocks } = map({
      type: "standard-image",
      data: {},
      attributes: {
        src: "https://cdn.test/x.png",
        href: "https://x.test",
        alt: "Hero",
      },
      children: [{ text: "" }],
    });
    const img = blocks[0] as ImageBlock;
    expect(img.src).toBe("https://cdn.test/x.png");
    expect(img.linkUrl).toBe("https://x.test");
    expect(img.alt).toBe("Hero");
  });

  describe("image width", () => {
    function image(attributes: Record<string, unknown>, contentWidth?: number) {
      const { blocks, entries } = map(
        {
          type: "standard-image",
          data: {},
          attributes: { src: "https://cdn.test/x.png", ...attributes },
          children: [{ text: "" }],
        },
        emptyPage,
        contentWidth,
      );
      return {
        width: (blocks[0] as ImageBlock).width,
        status: entries[0].status,
        note: entries[0].note,
      };
    }

    // The attribute used to be dropped, so every sized image (a logo) imported
    // as full width.
    it("keeps a px width narrower than the column", () => {
      expect(image({ width: "120px" }, 600)).toEqual({
        width: 120,
        status: "converted",
        note: undefined,
      });
    });

    it("is full at exactly the room inside the image's padding", () => {
      expect(
        image(
          { width: "560px", "padding-left": "20px", "padding-right": "20px" },
          600,
        ).width,
      ).toBe("full");
      expect(
        image(
          { width: "559px", "padding-left": "20px", "padding-right": "20px" },
          600,
        ).width,
      ).toBe(559);
    });

    it("is full when missing, unreadable or 100%", () => {
      expect(image({}, 600).width).toBe("full");
      expect(image({ width: "wide" }, 600).width).toBe("full");
      expect(image({ width: "100%" }, 600).width).toBe("full");
    });

    it("keeps a px width as stated when the column is unknown", () => {
      expect(image({ width: "900px" }).width).toBe(900);
    });

    it("turns a percentage into px of the room, with a note", () => {
      expect(image({ width: "50%" }, 600)).toEqual({
        width: 300,
        status: "approximated",
        note: "Image width 50% imported as 300px, which keeps its size on a phone.",
      });
      expect(image({ width: "50%" })).toEqual({
        width: "full",
        status: "approximated",
        note: "Image width 50% has no known column to resolve against; imported as full width.",
      });
    });

    it("rounds a positive percentage that would be 0px up to 1px", () => {
      expect(image({ width: "1%" }, 40)).toEqual({
        width: 1,
        status: "approximated",
        note: "Image width 1% imported as 1px, which keeps its size on a phone.",
      });
    });

    it("leaves a percentage in a zero-size box at full width", () => {
      expect(image({ width: "1%" }, 0)).toEqual({
        width: "full",
        status: "converted",
        note: undefined,
      });
    });
  });

  it("skips placeholder with no entry", () => {
    const { blocks, entries } = map({
      type: "placeholder",
      data: {},
      attributes: {},
      children: [{ text: "" }],
    });
    expect(blocks).toEqual([]);
    expect(entries).toEqual([]);
  });

  it("bakes blockAttributes paragraph color into content HTML", () => {
    const page: EasyEmailProNode = {
      type: "page",
      data: { blockAttributes: { "standard-paragraph": { color: "#FFFFFF" } } },
      attributes: {},
      children: [],
    };
    const { blocks } = map(
      {
        type: "standard-paragraph",
        data: {},
        attributes: {},
        children: [{ text: "Hi" }],
      },
      page,
    );
    expect((blocks[0] as ParagraphBlock).content).toBe(
      '<p style="color: #ffffff">Hi</p>',
    );
  });

  it("maps marketing-countdown to overlay text plus an image, never countdown", () => {
    const { blocks, entries } = map({
      type: "marketing-countdown",
      data: { remainingTime: 24, unit: "hour" },
      attributes: { src: "https://cdn.test/timer.gif" },
      children: [
        {
          type: "text",
          attributes: { color: "#ffffff" },
          children: [{ text: "SUMMER SALE" }],
        },
      ],
    });
    expect(blocks.map((b) => b.type)).toEqual(["paragraph", "image"]);
    expect((blocks[0] as ParagraphBlock).content).toBe(
      '<p style="color: #ffffff">SUMMER SALE</p>',
    );
    expect((blocks[1] as ImageBlock).src).toBe("https://cdn.test/timer.gif");
    expect(blocks.some((b) => b.type === "countdown")).toBe(false);
    expect(entries.every((e) => e.status === "approximated")).toBe(true);
  });

  it("reports a marketing-countdown with no GIF and no overlay as skipped", () => {
    const { blocks, entries } = map({
      type: "marketing-countdown",
      data: { remainingTime: 24, unit: "hour" },
      attributes: {},
      children: [],
    });
    expect(blocks).toEqual([]);
    expect(entries).toEqual([
      {
        sourceType: "marketing-countdown",
        blockType: null,
        status: "skipped",
        note: "marketing-countdown has no GIF src and no overlay text; nothing to import.",
      },
    ]);
  });

  it("html-fallbacks a node with no type as unknown", () => {
    const node = {
      data: {},
      attributes: {},
      children: [],
    } as EasyEmailProNode;
    const { entries } = map(node);
    expect(entries[0]).toEqual({
      sourceType: "unknown",
      blockType: "html",
      status: "html-fallback",
      note: 'Unknown Easy Email Pro type "unknown"; preserved as HTML.',
    });
  });

  it("html-fallbacks an unknown type with JSON.stringify", () => {
    const node: EasyEmailProNode = {
      type: "amp_carousel",
      data: {},
      attributes: {},
      children: [],
    };
    const { blocks, entries } = map(node);
    expect(blocks[0].type).toBe("html");
    expect((blocks[0] as { content: string }).content).toBe(
      JSON.stringify(node),
    );
    expect(entries[0]).toEqual({
      sourceType: "amp_carousel",
      blockType: "html",
      status: "html-fallback",
      note: 'Unknown Easy Email Pro type "amp_carousel"; preserved as HTML.',
    });
  });

  it("maps raw to an HtmlBlock holding data.content", () => {
    const { blocks, entries } = map({
      type: "raw",
      data: { content: '<!-- htmlmin:ignore --><div class="x">Raw</div>' },
      attributes: {},
      children: [],
    });
    expect(blocks).toHaveLength(1);
    expect(blocks[0].type).toBe("html");
    expect((blocks[0] as HtmlBlock).content).toBe(
      '<!-- htmlmin:ignore --><div class="x">Raw</div>',
    );
    expect(blocks[0].styles.padding).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(entries).toEqual([
      {
        sourceType: "raw",
        blockType: "html",
        status: "converted",
      },
    ]);
  });

  it("html-fallbacks a raw node whose data.content is not a string", () => {
    const node: EasyEmailProNode = {
      type: "raw",
      data: { value: { content: "<!-- legacy -->" } },
      attributes: {},
      children: [],
    };
    const { blocks, entries } = map(node);
    expect((blocks[0] as HtmlBlock).content).toBe(JSON.stringify(node));
    expect(entries[0].status).toBe("html-fallback");
    expect(entries[0].sourceType).toBe("raw");
  });

  it("maps a divider as converted", () => {
    const { blocks, entries } = map({
      type: "standard-divider",
      data: {},
      attributes: {},
      children: [],
    });
    expect(blocks[0].type).toBe("divider");
    expect(entries[0]).toEqual({
      sourceType: "standard-divider",
      blockType: "divider",
      status: "converted",
    });
  });

  it("makes a divider full-width when its width is missing or 100%", () => {
    expect(dividerWidth({})).toBe("full");
    expect(dividerWidth({ width: "" })).toBe("full");
    expect(dividerWidth({ width: "100%" })).toBe("full");
    expect(dividerWidth({ width: "auto" })).toBe("full");
  });

  it("keeps any other percentage, clamped to 0-100", () => {
    expect(dividerWidth({ width: "50%" })).toBe("50%");
    expect(dividerWidth({ width: " 12.5 % " })).toBe("12.5%");
    expect(dividerWidth({ width: "33.333%" })).toBe("33.33%");
    expect(dividerWidth({ width: "0%" })).toBe("0%");
    expect(dividerWidth({ width: "-10%" })).toBe("0%");
    expect(dividerWidth({ width: "150%" })).toBe("full");
  });

  it("keeps a px divider width when the column width is unknown", () => {
    expect(dividerWidth({ width: "300px" })).toBe(300);
    expect(dividerWidth({ width: 120 })).toBe(120);
  });

  it("makes a px divider full once it fills the room its column leaves it", () => {
    expect(dividerWidth({ width: "300px" }, 300)).toBe("full");
    expect(dividerWidth({ width: "301px" }, 300)).toBe("full");
    expect(dividerWidth({ width: "299px" }, 300)).toBe(299);
    const padded = { "padding-left": "25px", "padding-right": "25px" };
    expect(dividerWidth({ ...padded, width: "550px" }, 600)).toBe("full");
    expect(dividerWidth({ ...padded, width: "549px" }, 600)).toBe(549);
  });

  it("maps a spacer height from px", () => {
    const { blocks, entries } = map({
      type: "standard-spacer",
      data: {},
      attributes: { height: "40px" },
      children: [],
    });
    expect(blocks[0].type).toBe("spacer");
    expect((blocks[0] as SpacerBlock).height).toBe(40);
    expect(entries[0]).toEqual({
      sourceType: "standard-spacer",
      blockType: "spacer",
      status: "converted",
    });
  });

  it("maps navbar links onto menu items", () => {
    const { blocks, entries } = map({
      type: "standard-navbar",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-navbar-link",
          data: {},
          attributes: { href: "https://a.test" },
          children: [{ text: "Home" }],
        },
        {
          type: "standard-navbar-link",
          data: {},
          attributes: { href: "https://b.test" },
          children: [{ text: "Menu" }],
        },
      ],
    });
    const menu = blocks[0] as MenuBlock;
    expect(
      elementIdIssues({ ...createDefaultTemplateContent(), blocks: [menu] }),
    ).toEqual([]);
    expect(menu.type).toBe("menu");
    expect(menu.items).toHaveLength(2);
    expect(menu.items[0].text).toBe("Home");
    expect(menu.items[0].url).toBe("https://a.test");
    expect(menu.items[1].text).toBe("Menu");
    expect(menu.items[1].url).toBe("https://b.test");
    expect(entries[0]).toEqual({
      sourceType: "standard-navbar",
      blockType: "menu",
      status: "converted",
    });
  });

  it("maps a social element platform from the src path and approximates custom src", () => {
    const { blocks, entries } = map({
      type: "standard-social",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            src: "https://cdn.test/icons/facebook.png",
            href: "https://example.com/x",
          },
          children: [],
        },
      ],
    });
    const social = blocks[0] as SocialIconsBlock;
    expect(social.type).toBe("social");
    expect(social.icons).toHaveLength(1);
    expect(social.icons[0].platform).toBe("facebook");
    expect(social.icons[0].url).toBe("https://example.com/x");
    expect(entries[0].status).toBe("approximated");
    expect(entries[0].sourceType).toBe("standard-social");
    expect(entries[0].blockType).toBe("social");
    expect(entries[0].note).toBe(
      "A recognised platform's own image was not used; it keeps the built-in icon.",
    );
  });

  it("names a platform from its domain and its subdomains, not from a substring", () => {
    function platforms(
      icons: Array<{ href?: string; src?: string; alt?: string }>,
    ): string[] {
      const { blocks } = map({
        type: "standard-social",
        data: {},
        attributes: {},
        children: icons.map((icon) => ({
          type: "standard-social-element",
          data: {},
          attributes: icon,
          children: [],
        })),
      });
      return (blocks[0] as SocialIconsBlock).icons.map((icon) => icon.platform);
    }

    expect(
      platforms([
        { href: "https://www.facebook.com/acme" },
        { href: "https://m.facebook.com/acme" },
        { href: "https://www.youtube-nocookie.com/embed/x" },
        { href: "https://telegram.org/acme" },
        { href: "https://github.com/acme" },
      ]),
    ).toEqual(["facebook", "facebook", "youtube", "telegram", "github"]);

    const { blocks, entries } = map({
      type: "standard-social",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            href: "https://notfacebook.example/acme",
            src: "https://cdn.example.com/artsy.png",
            alt: "Artsy",
          },
          children: [],
        },
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            href: "https://facebook.example/acme",
            src: "https://cdn.example.com/mark.png",
          },
          children: [],
        },
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            href: "https://facebook.com.evil.example/acme",
            src: "https://cdn.example.com/other.png",
          },
          children: [],
        },
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            href: "https://pages.github.io/acme",
            src: "https://cdn.example.com/pages.png",
          },
          children: [],
        },
      ],
    });
    expect(
      (blocks[0] as SocialIconsBlock).icons.map((icon) => icon.platform),
    ).toEqual(["custom", "custom", "custom", "custom"]);
    expect((blocks[0] as SocialIconsBlock).icons[0]).toMatchObject({
      imageUrl: "https://cdn.example.com/artsy.png",
      url: "https://notfacebook.example/acme",
      alt: "Artsy",
    });
    expect(entries[0].status).toBe("converted");
    expect(entries[0].note).toBeUndefined();
  });

  it("recognizes social hosts before query strings and fragments", () => {
    const { blocks, entries } = map({
      type: "standard-social",
      data: {},
      attributes: {},
      children: [
        "https://www.facebook.com?ref=email",
        "https://m.facebook.com#profile",
        "https://facebook.com/acme?ref=email#profile",
        "https://evilfacebook.com?ref=email",
      ].map((href) => ({
        type: "standard-social-element",
        data: {},
        attributes: { href, src: "https://cdn.example.com/icon.png" },
        children: [],
      })),
    });
    expect(
      (blocks[0] as SocialIconsBlock).icons.map((icon) => icon.platform),
    ).toEqual(["facebook", "facebook", "facebook", "custom"]);
    expect(entries[0].status).toBe("approximated");
  });

  it("imports an unrecognised social element with a src as a custom icon", () => {
    const { blocks, entries } = map({
      type: "standard-social",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            src: "https://cdn.example.com/artsy.png",
            href: "https://artsy.net",
            alt: "Artsy",
          },
          children: [],
        },
      ],
    });
    const social = blocks[0] as SocialIconsBlock;
    expect(social.icons[0]).toMatchObject({
      platform: "custom",
      imageUrl: "https://cdn.example.com/artsy.png",
      url: "https://artsy.net",
      alt: "Artsy",
    });
    expect(entries[0]).toEqual({
      sourceType: "standard-social",
      blockType: "social",
      status: "converted",
    });
  });

  it("omits a blank alt on a custom social icon", () => {
    const { blocks } = map({
      type: "standard-social",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            src: "https://cdn.example.com/artsy.png",
            href: "https://artsy.net",
            alt: "  ",
          },
          children: [],
        },
      ],
    });
    const icon = (blocks[0] as SocialIconsBlock).icons[0];
    expect(icon).toMatchObject({
      platform: "custom",
      imageUrl: "https://cdn.example.com/artsy.png",
      url: "https://artsy.net",
    });
    expect(icon).not.toHaveProperty("alt");
  });

  it("keeps a custom social icon with no href as an empty link", () => {
    const { blocks } = map({
      type: "standard-social",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            src: "https://cdn.example.com/artsy.png",
            alt: "Artsy",
          },
          children: [],
        },
      ],
    });
    const { id, ...icon } = (blocks[0] as SocialIconsBlock).icons[0];
    expect(id).toEqual(expect.any(String));
    expect(icon).toEqual({
      platform: "custom",
      imageUrl: "https://cdn.example.com/artsy.png",
      alt: "Artsy",
      url: "",
    });
  });

  it("stays converted when a custom icon sits beside a recognised platform with no src", () => {
    const { blocks, entries } = map({
      type: "standard-social",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-social-element",
          data: {},
          attributes: { href: "https://facebook.com/acme" },
          children: [],
        },
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            src: "https://cdn.example.com/artsy.png",
            href: "https://artsy.net",
            alt: "Artsy",
          },
          children: [],
        },
      ],
    });
    expect(
      (blocks[0] as SocialIconsBlock).icons.map((icon) => icon.platform),
    ).toEqual(["facebook", "custom"]);
    expect(entries[0].status).toBe("converted");
    expect(entries[0].note).toBeUndefined();
  });

  it("keeps a recognised platform that has a custom src and approximates that row", () => {
    const { blocks, entries } = map({
      type: "standard-social",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            src: "https://cdn.example.com/facebook-gold.png",
            href: "https://facebook.com/acme",
          },
          children: [],
        },
        {
          type: "standard-social-element",
          data: {},
          attributes: {
            src: "https://cdn.example.com/artsy.png",
            href: "https://artsy.net",
          },
          children: [],
        },
      ],
    });
    const icons = (blocks[0] as SocialIconsBlock).icons;
    expect(icons[0]).toMatchObject({
      platform: "facebook",
      url: "https://facebook.com/acme",
    });
    expect(icons[0]).not.toHaveProperty("imageUrl");
    expect(icons[1]).toMatchObject({
      platform: "custom",
      imageUrl: "https://cdn.example.com/artsy.png",
      url: "https://artsy.net",
    });
    expect(entries[0].status).toBe("approximated");
    expect(entries[0].note).toBe(
      "A recognised platform's own image was not used; it keeps the built-in icon.",
    );
  });

  it("maps an unrecognised social element with no src to a website icon", () => {
    const { blocks, entries } = map({
      type: "standard-social",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-social-element",
          data: {},
          attributes: { href: "https://artsy.net/partner" },
          children: [],
        },
      ],
    });
    const icon = (blocks[0] as SocialIconsBlock).icons[0];
    expect(icon).toMatchObject({
      platform: "website",
      url: "https://artsy.net/partner",
    });
    expect(icon).not.toHaveProperty("imageUrl");
    expect(entries[0].status).toBe("approximated");
    expect(entries[0].note).toBe(
      'Unrecognised social icon mapped to "website".',
    );
  });

  it("maps table2 rows and cells from serialiseChildren", () => {
    const { blocks, entries } = map({
      type: "standard-table2",
      data: {},
      attributes: {},
      children: [
        {
          type: "tr",
          data: {},
          attributes: {},
          children: [
            {
              type: "td",
              data: {},
              attributes: {},
              children: [{ text: "A" }],
            },
            {
              type: "td",
              data: {},
              attributes: {},
              children: [{ text: "B" }],
            },
          ],
        },
      ],
    });
    const table = blocks[0] as TableBlock;
    expect(table.type).toBe("table");
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0].cells).toHaveLength(2);
    expect(table.rows[0].cells[0].content).toBe("A");
    expect(table.rows[0].cells[1].content).toBe("B");
    expect(entries[0]).toEqual({
      sourceType: "standard-table2",
      blockType: "table",
      status: "converted",
    });
  });

  it("flattens block markup in a table2 cell to line breaks and approximates", () => {
    const block = (tagName: string, text: string): EasyEmailProNode => ({
      type: "html-block-node",
      data: { tagName },
      attributes: {},
      children: [{ text }],
    });
    const { blocks, entries } = map({
      type: "standard-table2",
      data: {},
      attributes: {},
      children: [
        {
          type: "tr",
          data: {},
          attributes: {},
          children: [
            {
              type: "td",
              data: {},
              attributes: {},
              children: [block("p", "One"), block("p", "Two")],
            },
            {
              type: "td",
              data: {},
              attributes: {},
              children: [{ text: "a & b" }],
            },
          ],
        },
      ],
    });
    const table = blocks[0] as TableBlock;
    expect(table.rows[0].cells.map((cell) => cell.content)).toEqual([
      "One<br>Two",
      "a &amp; b",
    ]);
    expect(entries).toEqual([
      {
        sourceType: "standard-table2",
        blockType: "table",
        status: "approximated",
        note: "Markup a table cell can't hold was flattened in one or more cells: paragraphs and list items became line breaks, and images and other elements were dropped.",
      },
    ]);
  });

  it("reports a table2 cell whose paragraph colour is dropped as approximated", () => {
    const { blocks, entries } = map({
      type: "standard-table2",
      data: {},
      attributes: {},
      children: [
        {
          type: "tr",
          data: {},
          attributes: {},
          children: [
            {
              type: "td",
              data: {},
              attributes: {},
              children: [
                {
                  type: "html-node",
                  data: { tagName: "p" },
                  attributes: { style: "color:red" },
                  children: [{ text: "Red" }],
                },
              ],
            },
          ],
        },
      ],
    });
    expect((blocks[0] as TableBlock).rows[0].cells[0].content).toBe("Red");
    expect(entries[0].status).toBe("approximated");
  });

  it("maps table2 rows and cells from the standard-table2-tr / -td shape", () => {
    const td = (text: string, bold = false): EasyEmailProNode => ({
      type: "standard-table2-td",
      data: { rowspan: 1, colspan: 1 },
      attributes: {},
      children: [{ text, ...(bold ? { bold: true } : {}) }],
    });
    const { blocks, entries } = map({
      type: "standard-table2",
      data: {},
      attributes: { cellpadding: "10px" },
      children: [
        {
          type: "standard-table2-tr",
          data: {},
          attributes: { "background-color": "#7daa55" },
          children: [td("Item", true), td("Price", true)],
        },
        {
          type: "standard-table2-tr",
          data: {},
          attributes: {},
          children: [td("Tea"), td("$4")],
        },
      ],
    });
    const table = blocks[0] as TableBlock;
    expect(table.type).toBe("table");
    expect(
      table.rows.map((row) => row.cells.map((cell) => cell.content)),
    ).toEqual([
      ["<strong>Item</strong>", "<strong>Price</strong>"],
      ["Tea", "$4"],
    ]);
    expect(table.hasHeaderRow).toBe(false);
    expect(entries).toEqual([
      {
        sourceType: "standard-table2",
        blockType: "table",
        status: "converted",
      },
    ]);
  });

  it("keeps a table2 row nested one level inside a table body", () => {
    const { blocks } = map({
      type: "standard-table2",
      data: {},
      attributes: {},
      children: [
        {
          type: "tbody",
          data: {},
          attributes: {},
          children: [
            {
              type: "standard-table2-tr",
              data: {},
              attributes: {},
              children: [
                {
                  type: "standard-table2-td",
                  data: {},
                  attributes: {},
                  children: [{ text: "Nested row" }],
                },
              ],
            },
          ],
        },
      ],
    });
    expect((blocks[0] as TableBlock).rows[0].cells[0].content).toBe(
      "Nested row",
    );
  });

  it("skips a navbar with no links and writes no entry", () => {
    const { blocks, entries } = map({
      type: "standard-navbar",
      data: {},
      attributes: {},
      children: [],
    });
    expect(blocks).toEqual([]);
    expect(entries).toEqual([]);
  });

  it("maps common-video with a URL to a video block", () => {
    const { blocks, entries } = map({
      type: "common-video",
      data: {},
      attributes: { src: "https://youtube.com/watch?v=abc" },
      children: [],
    });
    const video = blocks[0] as VideoBlock;
    expect(video.type).toBe("video");
    expect(video.url).toBe("https://youtube.com/watch?v=abc");
    expect(entries[0]).toEqual({
      sourceType: "common-video",
      blockType: "video",
      status: "converted",
    });
  });

  it("html-fallbacks common-video without a URL", () => {
    const node: EasyEmailProNode = {
      type: "common-video",
      data: {},
      attributes: {},
      children: [],
    };
    const { blocks, entries } = map(node);
    expect(blocks[0].type).toBe("html");
    expect((blocks[0] as HtmlBlock).content).toBe(JSON.stringify(node));
    expect(entries[0].status).toBe("html-fallback");
    expect(entries[0].sourceType).toBe("common-video");
  });

  it("clamps a heading past h4 to level 4 and approximates", () => {
    const { blocks, entries } = map({
      type: "standard-h5",
      data: {},
      attributes: {},
      children: [{ text: "Small" }],
    });
    expect((blocks[0] as TitleBlock).type).toBe("title");
    expect((blocks[0] as TitleBlock).level).toBe(4);
    expect((blocks[0] as TitleBlock).content).toBe("Small");
    expect(entries[0].status).toBe("approximated");
    expect(entries[0].note).toMatch(/h5/i);
  });

  it("omits image linkUrl when href is unset", () => {
    const { blocks } = map({
      type: "standard-image",
      data: {},
      attributes: { src: "https://cdn.test/x.png", alt: "Hero" },
      children: [{ text: "" }],
    });
    expect("linkUrl" in blocks[0]).toBe(false);
  });

  it("maps image border-radius when greater than 0", () => {
    const { blocks } = map({
      type: "standard-image",
      data: {},
      attributes: {
        src: "https://cdn.test/x.png",
        "border-radius": "8px",
      },
      children: [{ text: "" }],
    });
    expect((blocks[0] as ImageBlock).borderRadius).toBe(8);
  });

  it("keeps a standard-text overlay on a marketing-countdown", () => {
    const { blocks, entries } = map({
      type: "marketing-countdown",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-text",
          data: {},
          attributes: {},
          children: [{ text: "ENDS SOON" }],
        },
      ],
    });
    expect(blocks.map((b) => b.type)).toEqual(["paragraph"]);
    expect((blocks[0] as ParagraphBlock).content).toBe("ENDS SOON");
    expect(entries).toEqual([
      {
        sourceType: "marketing-countdown",
        blockType: "paragraph",
        status: "approximated",
        note: "marketing-countdown GIF is the timer, kept as an image; a Templatical countdown block needs a countdown image provider",
      },
    ]);
  });

  it("gives every countdown block the countdown visibility, intersected with the overlay", () => {
    const desktop = map({
      type: "marketing-countdown",
      data: {},
      attributes: { src: "https://cdn.test/timer.gif" },
      visible: "desktop",
      children: [
        {
          type: "text",
          attributes: {},
          children: [{ text: "SALE" }],
        },
      ],
    });
    expect(desktop.blocks.map((block) => block.visibility)).toEqual([
      { desktop: true, mobile: false },
      { desktop: true, mobile: false },
    ]);

    const overlayDesktop = map({
      type: "marketing-countdown",
      data: {},
      attributes: {},
      children: [
        {
          type: "standard-paragraph",
          data: {},
          attributes: {},
          visible: "desktop",
          children: [{ text: "SALE" }],
        },
      ],
    });
    expect(overlayDesktop.blocks[0].visibility).toEqual({
      desktop: true,
      mobile: false,
    });

    const bothDesktop = map({
      type: "marketing-countdown",
      data: {},
      attributes: {},
      visible: "desktop",
      children: [
        {
          type: "text",
          attributes: {},
          visible: "desktop",
          children: [{ text: "SALE" }],
        },
      ],
    });
    expect(bothDesktop.blocks[0].visibility).toEqual({
      desktop: true,
      mobile: false,
    });

    const hidden = map({
      type: "marketing-countdown",
      data: {},
      attributes: {},
      visible: "desktop",
      children: [
        {
          type: "text",
          attributes: {},
          visible: "mobile",
          children: [{ text: "SALE" }],
        },
      ],
    });
    expect(hidden.blocks[0].visibility).toEqual({
      desktop: false,
      mobile: false,
    });

    const mobile = map({
      type: "marketing-countdown",
      data: {},
      attributes: {},
      visible: "mobile",
      children: [
        {
          type: "text",
          attributes: {},
          visible: "mobile",
          children: [{ text: "SALE" }],
        },
      ],
    });
    expect(mobile.blocks[0].visibility).toEqual({
      desktop: false,
      mobile: true,
    });
  });

  it("skips the countdown image when src is unset", () => {
    const { blocks, entries } = map({
      type: "marketing-countdown",
      data: {},
      attributes: {},
      children: [
        {
          type: "text",
          attributes: {},
          children: [{ text: "SALE" }],
        },
      ],
    });
    expect(blocks.map((b) => b.type)).toEqual(["paragraph"]);
    expect(entries.every((e) => e.status === "approximated")).toBe(true);
    expect(
      entries.every((e) => String(e.note).includes("marketing-countdown")),
    ).toBe(true);
  });

  it("reads leaf padding from attributes", () => {
    const { blocks } = map({
      type: "standard-paragraph",
      data: {},
      attributes: {
        "padding-top": "12px",
        "padding-right": "8px",
        "padding-bottom": "4px",
        "padding-left": "2px",
      },
      children: [{ text: "Padded" }],
    });
    expect(blocks[0].styles.padding).toEqual({
      top: 12,
      right: 8,
      bottom: 4,
      left: 2,
    });
  });

  it("maps visible desktop and omits visibility when absent", () => {
    const desktop = map({
      type: "standard-paragraph",
      data: {},
      attributes: {},
      visible: "desktop",
      children: [{ text: "Desk" }],
    });
    expect(desktop.blocks[0].visibility).toEqual({
      desktop: true,
      mobile: false,
    });

    const absent = map({
      type: "standard-paragraph",
      data: {},
      attributes: {},
      children: [{ text: "All" }],
    });
    expect("visibility" in absent.blocks[0]).toBe(false);
  });
});

describe("isLeafType", () => {
  it("recognises listed leaves including placeholder and common-video", () => {
    expect(isLeafType("standard-paragraph")).toBe(true);
    expect(isLeafType("standard-text")).toBe(true);
    expect(isLeafType("raw")).toBe(true);
    expect(isLeafType("standard-h3")).toBe(true);
    expect(isLeafType("placeholder")).toBe(true);
    expect(isLeafType("common-video")).toBe(true);
    expect(isLeafType("marketing-countdown")).toBe(true);
  });

  it("rejects structure nodes and missing types", () => {
    expect(isLeafType("standard-section")).toBe(false);
    expect(isLeafType("standard-column")).toBe(false);
    expect(isLeafType(undefined)).toBe(false);
  });
});
