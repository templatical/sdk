import { describe, expect, it } from "vitest";
import { convertLeaf, type MapContext } from "../block-mapper";
import type { ChamaileonNode } from "../types";
import type {
  ButtonBlock,
  DividerBlock,
  HtmlBlock,
  ImageBlock,
  ParagraphBlock,
  TitleBlock,
  VideoBlock,
} from "@templatical/types";

const ctx = (): MapContext => ({
  bodyWidth: 600,
  columnWidth: 600,
  variables: [],
  warnings: [],
});

const node = (partial: ChamaileonNode): ChamaileonNode => partial;

describe("button", () => {
  it("keeps alpha rounded to zero transparent on a button and divider", () => {
    const fill = "rgba(255,0,0,0.0004)";
    const button = convertLeaf(
      node({
        type: "button",
        attrs: { text: "Go" },
        style: { backgroundColor: fill },
      }),
      ctx(),
    );
    const divider = convertLeaf(
      node({
        type: "divider",
        attrs: { hideOnMobile: true },
        style: { color: fill, width: 3, paddingTop: 2, paddingBottom: 4 },
      }),
      ctx(),
    );
    expect((button.block as ButtonBlock).backgroundColor).toBe("transparent");
    const keywordButton = convertLeaf(
      node({
        type: "button",
        attrs: { text: "Go" },
        style: { backgroundColor: "transparent" },
      }),
      ctx(),
    );
    expect((keywordButton.block as ButtonBlock).backgroundColor).toBe(
      "transparent",
    );
    expect(divider.block?.type).toBe("spacer");
    expect(
      (divider.block as import("@templatical/types").SpacerBlock).height,
    ).toBe(9);
    expect(divider.entry.status).toBe("converted");
    expect(divider.entry.note).toContain("9px");
    expect(divider.block?.visibility).toEqual({ desktop: true, mobile: false });
    const empty = convertLeaf(
      node({ type: "divider", attrs: {}, style: { color: fill, width: 0 } }),
      ctx(),
    );
    expect(empty.block).toBeNull();
    expect(empty.entry.status).toBe("skipped");
    const defaultWidth = convertLeaf(
      node({ type: "divider", attrs: {}, style: { color: "transparent" } }),
      ctx(),
    );
    expect(defaultWidth.block?.type).toBe("spacer");
    expect(
      (defaultWidth.block as import("@templatical/types").SpacerBlock).height,
    ).toBe(1);
    const opaqueZero = convertLeaf(
      node({
        type: "divider",
        attrs: {},
        style: { color: "#ff0000", width: 0 },
      }),
      ctx(),
    );
    expect(opaqueZero.block).toBeNull();
    expect(opaqueZero.entry.status).toBe("skipped");
    const hidden = convertLeaf(
      node({
        type: "divider",
        attrs: {},
        style: { type: "none", width: 4, paddingTop: 2 },
      }),
      ctx(),
    );
    expect(hidden.block?.type).toBe("spacer");
    expect(
      (hidden.block as import("@templatical/types").SpacerBlock).height,
    ).toBe(2);
    const legacyZero = convertLeaf(
      node({
        type: "divider",
        attrs: { lineStyle: "0px solid #ff0000" },
        style: {},
      }),
      ctx(),
    );
    expect(legacyZero.block).toBeNull();
    expect(legacyZero.entry.status).toBe("skipped");
  });
  it("keeps a partly transparent fill without treating it as an outline", () => {
    const { block, entry } = convertLeaf(
      node({
        type: "button",
        attrs: { text: "Go", href: "https://example.test" },
        style: { backgroundColor: "rgba(0,0,0,0.5)" },
      }),
      ctx(),
    );
    expect((block as ButtonBlock).backgroundColor).toBe("rgba(0, 0, 0, 0.5)");
    expect(entry.status).toBe("converted");
    expect(entry.note).toBeUndefined();
  });

  it("maps a 2.0 kebab-case filled button", () => {
    const { block, entry } = convertLeaf(
      node({
        type: "button",
        attrs: {
          text: "Download the App",
          href: "https://x.test",
          align: "center",
        },
        style: {
          "background-color": "#00a591",
          color: "#ffffff",
          "border-radius": "5px",
          "font-size": "16px",
        },
      }),
      ctx(),
    );
    const b = block as ButtonBlock;
    expect(b.type).toBe("button");
    expect(b.text).toBe("Download the App");
    expect(b.url).toBe("https://x.test");
    expect(b.backgroundColor).toBe("#00a591");
    expect(b.textColor).toBe("#ffffff");
    expect(b.borderRadius).toBe(5);
    expect(entry.status).toBe("converted");
    expect(entry.sourceTag).toBe("button");
  });

  it("strips a 4.x HTML label and unwraps a variable fill", () => {
    const { block } = convertLeaf(
      node({
        type: "button",
        attrs: { text: "<p>Details</p>\n", href: "" },
        style: {
          backgroundColor: { reference: "SecondaryColor", default: "#5C9AEB" },
          color: "#ffffff",
        },
      }),
      ctx(),
    );
    const b = block as ButtonBlock;
    expect(b.text).toBe("Details");
    expect(b.backgroundColor).toBe("#5c9aeb");
  });

  it("does not keep factory #333333 on an outlined button", () => {
    const { block, entry } = convertLeaf(
      node({
        type: "button",
        attrs: { text: "Let's do step one", href: "" },
        style: {
          "background-color": null,
          color: "#00a591",
          "border-left": "1px solid #00a591",
          "border-radius": "5px",
        },
      }),
      ctx(),
    );
    const b = block as ButtonBlock;
    expect(b.backgroundColor).toBe("#ffffff");
    expect(b.textColor).toBe("#00a591");
    expect(entry.status).toBe("approximated");
    expect(entry.note).toMatch(/outlined/i);
  });

  describe("line height", () => {
    function lineHeightOf(style: Record<string, unknown>) {
      const { block, entry } = convertLeaf(
        node({
          type: "button",
          attrs: { text: "Go", href: "https://x.test" },
          style: { backgroundColor: "#0094c5", ...style },
        }),
        ctx(),
      );
      return {
        lineHeight: (block as ButtonBlock).lineHeight,
        status: entry.status,
        note: entry.note,
      };
    }

    // Chamaileon's own defaults: a 25px line on an 18px label.
    it("reads a px line height over the label's font size", () => {
      expect(lineHeightOf({ lineHeight: "25px", fontSize: "18px" })).toEqual({
        lineHeight: 1.39,
        status: "converted",
        note: undefined,
      });
      expect(
        lineHeightOf({ "line-height": "32px", "font-size": "16px" }).lineHeight,
      ).toBe(2);
    });

    it("also reads a percentage, a number and em", () => {
      expect(lineHeightOf({ lineHeight: "150%" }).lineHeight).toBe(1.5);
      expect(lineHeightOf({ lineHeight: 1.75 }).lineHeight).toBe(1.75);
      expect(lineHeightOf({ lineHeight: "2em" }).lineHeight).toBe(2);
    });

    it("measures against the 15px default label when no font size is set", () => {
      expect(lineHeightOf({ lineHeight: "30px" }).lineHeight).toBe(2);
    });

    it("leaves a line height of 1.2 and a missing one unset", () => {
      for (const style of [{ lineHeight: "18px" }, {}]) {
        expect(lineHeightOf(style)).toEqual({
          lineHeight: undefined,
          status: "converted",
          note: undefined,
        });
      }
    });

    it("notes a value it cannot keep and imports it at 1.2", () => {
      expect(lineHeightOf({ lineHeight: "auto" })).toEqual({
        lineHeight: undefined,
        status: "approximated",
        note: 'Button line-height "auto" could not be read; imported at 1.2.',
      });
    });

    it("bounds a long unreadable line height in the report note", () => {
      expect(lineHeightOf({ lineHeight: "x".repeat(81) })).toEqual({
        lineHeight: undefined,
        status: "approximated",
        note: `Button line-height "${"x".repeat(80)}…" could not be read; imported at 1.2.`,
      });
    });

    it("joins the outline note and the line-height note", () => {
      expect(
        lineHeightOf({ backgroundColor: null, lineHeight: "0px" }).note,
      ).toBe(
        'outlined button has no Templatical equivalent. Button line-height "0px" could not be read; imported at 1.2.',
      );
    });
  });
});

describe("image", () => {
  it("reads 2.0 style.src", () => {
    const { block } = convertLeaf(
      node({
        type: "image",
        attrs: { altText: "Logo", align: "center" },
        style: { src: "https://cdn.test/logo.png", width: "72px" },
      }),
      ctx(),
    );
    const b = block as ImageBlock;
    expect(b.src).toBe("https://cdn.test/logo.png");
    expect(b.alt).toBe("Logo");
    expect(b.width).toBe(72);
  });

  // MJML caps the image at its column less its own side padding, so the
  // boundary is that room, not the column.
  it("is full at exactly the room inside the image's padding", () => {
    const at = (width: number) =>
      (
        convertLeaf(
          node({
            type: "image",
            attrs: { src: "https://cdn.test/x.png" },
            style: {
              width: `${width}px`,
              paddingLeft: "20px",
              paddingRight: "20px",
            },
          }),
          ctx(),
        ).block as ImageBlock
      ).width;
    expect(at(560)).toBe("full");
    expect(at(559)).toBe(559);
  });

  it("measures a video thumbnail against the same room", () => {
    const at = (width: number) =>
      (
        convertLeaf(
          node({
            type: "video",
            attrs: {
              src: "https://cdn.test/t.png",
              href: "https://youtu.be/x",
            },
            style: {
              width: `${width}px`,
              paddingLeft: "20px",
              paddingRight: "20px",
            },
          }),
          ctx(),
        ).block as VideoBlock
      ).width;
    expect(at(560)).toBe("full");
    expect(at(559)).toBe(559);
  });

  it("reads 4.x attrs.src and treats body-width as full", () => {
    const { block } = convertLeaf(
      node({
        type: "image",
        attrs: { src: "https://cdn.test/hero.png", altText: "" },
        style: { width: "600px" },
      }),
      ctx(),
    );
    expect((block as ImageBlock).width).toBe("full");
  });
});

describe("divider", () => {
  it("parses 2.0 attrs.lineStyle", () => {
    const { block } = convertLeaf(
      node({
        type: "divider",
        attrs: { lineStyle: "2px solid #00a591" },
        style: {},
      }),
      ctx(),
    );
    const b = block as DividerBlock;
    expect(b.thickness).toBe(2);
    expect(b.lineStyle).toBe("solid");
    expect(b.color).toBe("#00a591");
    expect(b.width).toBe("full");
  });

  it("treats 4.x style.width as thickness, not block width", () => {
    const { block } = convertLeaf(
      node({
        type: "divider",
        attrs: {},
        style: { width: "2px", type: "solid", color: "#a9a9a9" },
      }),
      ctx(),
    );
    const b = block as DividerBlock;
    expect(b.thickness).toBe(2);
    expect(b.width).toBe("full");
  });
});

describe("text", () => {
  it("does not inherit title style from a nested __proto__ key", () => {
    const { block, entry } = convertLeaf(
      node({
        type: "text",
        attrs: { text: "<h1>Welcome</h1>" },
        style: JSON.parse(
          '{"h1":{"__proto__":{"color":"red","fontFamily":"Arial"}}}',
        ),
      }),
      ctx(),
    );
    const title = block as TitleBlock;
    expect({ color: title.color, fontFamily: title.fontFamily }).toEqual({
      color: undefined,
      fontFamily: undefined,
    });
    expect(entry.status).toBe("converted");
  });

  it("maps a sole h1 to a title", () => {
    const { block, entry } = convertLeaf(
      node({
        type: "text",
        attrs: { text: '<h1 style="text-align: center;">WELCOME</h1>' },
        style: { color: "#000000" },
      }),
      ctx(),
    );
    const b = block as TitleBlock;
    expect(b.type).toBe("title");
    expect(b.level).toBe(1);
    expect(entry.templaticalBlockType).toBe("title");
  });
});

describe("video", () => {
  it("maps 4.x attrs.link to url and attrs.src to thumbnailUrl", () => {
    const { block, entry } = convertLeaf(
      node({
        type: "video",
        attrs: {
          src: "https://placehold.co/600x338.png",
          link: "https://youtube.com/watch?v=abc",
          altText: "Clip",
        },
        style: {},
      }),
      ctx(),
    );
    const b = block as VideoBlock;
    expect(b.type).toBe("video");
    expect(b.url).toBe("https://youtube.com/watch?v=abc");
    expect(b.thumbnailUrl).toBe("https://placehold.co/600x338.png");
    expect(b.alt).toBe("Clip");
    expect(JSON.stringify(b)).not.toContain("#333333");
    expect(entry.sourceTag).toBe("video");
    expect(entry.templaticalBlockType).toBe("video");
    expect(entry.status).toBe("converted");
  });
});

describe("typed-text", () => {
  it("maps subType title to a TitleBlock", () => {
    const { block, entry } = convertLeaf(
      node({
        type: "typed-text",
        attrs: { text: "Welcome" },
        style: { subType: "title" },
      }),
      ctx(),
    );
    const b = block as TitleBlock;
    expect(b.type).toBe("title");
    expect(b.content).toBe("Welcome");
    expect(b.level).toBe(1);
    expect(entry.sourceTag).toBe("typed-text");
    expect(entry.templaticalBlockType).toBe("title");
    expect(entry.status).toBe("converted");
  });

  it("maps subType list to an approximated Paragraph", () => {
    const { block, entry } = convertLeaf(
      node({
        type: "typed-text",
        attrs: { text: "<ul><li>One</li></ul>" },
        style: { subType: "list" },
      }),
      ctx(),
    );
    const b = block as ParagraphBlock;
    expect(b.type).toBe("paragraph");
    expect(b.content).toBe("<ul><li>One</li></ul>");
    expect(entry.sourceTag).toBe("typed-text");
    expect(entry.templaticalBlockType).toBe("paragraph");
    expect(entry.status).toBe("approximated");
    expect(entry.note).toMatch(/list/);
  });
});

describe("code", () => {
  it("maps attrs.html onto HtmlBlock content", () => {
    const { block, entry } = convertLeaf(
      node({
        type: "code",
        attrs: { html: "<table><tr><td>X</td></tr></table>" },
        style: {},
      }),
      ctx(),
    );
    const b = block as HtmlBlock;
    expect(b.type).toBe("html");
    expect(b.content).toBe("<table><tr><td>X</td></tr></table>");
    expect(entry.sourceTag).toBe("code");
    expect(entry.templaticalBlockType).toBe("html");
    expect(entry.status).toBe("converted");
  });
});

describe("dynamic-image", () => {
  it("maps to an approximated ImageBlock naming the source type", () => {
    const { block, entry } = convertLeaf(
      node({
        type: "dynamic-image",
        attrs: { src: "https://cdn.test/dyn.png", altText: "Hero" },
        style: {},
      }),
      ctx(),
    );
    const b = block as ImageBlock;
    expect(b.type).toBe("image");
    expect(b.src).toBe("https://cdn.test/dyn.png");
    expect(b.alt).toBe("Hero");
    expect(entry.sourceTag).toBe("dynamic-image");
    expect(entry.templaticalBlockType).toBe("image");
    expect(entry.status).toBe("approximated");
    expect(entry.note).toMatch(/dynamic-image/);
  });
});

describe("unknown type", () => {
  it("quotes at most 80 characters of an unknown type in its note", () => {
    const type = "x".repeat(81);
    const { entry } = convertLeaf(node({ type }), ctx());
    expect(entry.sourceTag).toBe(type);
    expect(entry.note).toBe(
      `${"x".repeat(80)}… has no Templatical block equivalent; the original node is preserved as JSON.`,
    );
  });
  it("html-fallbacks with JSON.stringify of the node", () => {
    const n = node({ type: "countdown", attrs: { foo: 1 } });
    const { block, entry } = convertLeaf(n, ctx());
    expect(block?.type).toBe("html");
    expect(entry.status).toBe("html-fallback");
    expect((block as { content: string }).content).toContain('"countdown"');
  });
});

describe("visibility", () => {
  it("maps hideOnMobile onto the block", () => {
    const { block } = convertLeaf(
      node({
        type: "text",
        attrs: { text: "<p>Hi</p>", hideOnMobile: true },
        style: {},
      }),
      ctx(),
    );
    expect(block?.visibility).toEqual({ desktop: true, mobile: false });
  });

  it("omits visibility when both flags are false", () => {
    const { block } = convertLeaf(
      node({
        type: "text",
        attrs: { text: "<p>Hi</p>", hideOnMobile: false, hideOnDesktop: false },
        style: {},
      }),
      ctx(),
    );
    expect("visibility" in (block ?? {})).toBe(false);
  });
});
