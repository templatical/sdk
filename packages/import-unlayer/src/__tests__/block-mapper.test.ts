import { describe, it, expect } from "vitest";
import { sourceHash } from "@templatical/types";
import { convertContent as convert } from "../block-mapper";
import type { UnlayerContent, UnlayerContentValues } from "../types";
import { expectLinear } from "./expectLinear";

function convertContent(...args: Parameters<typeof convert>): {
  block: NonNullable<ReturnType<typeof convert>["block"]>;
  entry: ReturnType<typeof convert>["entry"];
} {
  const result = convert(...args);
  if (!result.block) {
    throw new Error(`convertContent(${args[0].type}) returned no block`);
  }
  return { block: result.block, entry: result.entry };
}

function makeContent(
  type: string,
  values: Partial<UnlayerContentValues>,
): UnlayerContent {
  return { type, values: values as UnlayerContentValues };
}

it("keeps alpha rounded to zero transparent on a button and divider", () => {
  const fill = "rgba(255,0,0,0.0004)";
  const button = convertContent(
    makeContent("button", {
      text: "Go",
      buttonColors: { backgroundColor: fill },
    }),
    [],
  );
  const divider = convertContent(
    makeContent("divider", {
      border: {
        borderTopWidth: "1px",
        borderTopStyle: "solid",
        borderTopColor: fill,
      },
      width: "100%",
    }),
    [],
    { columnWidth: 600 },
  );
  expect(button.block.type).toBe("button");
  if (button.block.type === "button")
    expect(button.block.backgroundColor).toBe("transparent");
  expect(divider.block.type).toBe("spacer");
});

it("reports the transparent button fill it stores", () => {
  for (const fill of ["rgba(255,0,0,0.0004)", "rgba(0,0,0,0)"]) {
    const { block, entry } = convertContent(
      makeContent("button", {
        text: "Go",
        buttonColors: { backgroundColor: fill },
      }),
      [],
    );
    if (block.type !== "button") throw new Error("expected button");
    expect(block.backgroundColor).toBe("transparent");
    expect(entry.status).toBe("converted");
    expect(entry.note).toBeUndefined();
  }
});

describe("convertContent", () => {
  describe("text", () => {
    it("reports a dropped unsafe Lexical link as an approximation", () => {
      const warnings: string[] = [];
      const { block, entry } = convertContent(
        makeContent("text", {
          textJson: {
            root: {
              type: "root",
              children: [
                {
                  type: "paragraph",
                  children: [
                    {
                      type: "link",
                      url: "javascript:alert(1)",
                      children: [{ type: "text", text: "Unsafe" }],
                    },
                  ],
                },
              ],
            },
          },
        }),
        warnings,
      );
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      expect(block.content).toBe("<p>Unsafe</p>");
      expect(entry).toEqual({
        unlayerContentType: "text",
        templaticalBlockType: "paragraph",
        status: "approximated",
        note: "An unsafe Lexical link URL was dropped; its text was kept.",
      });
      expect(warnings).toEqual([
        'Dropped unsafe Lexical link URL "javascript:alert(1)"; kept link text.',
      ]);
    });
    it("keeps a safe Lexical link converted without a warning", () => {
      const warnings: string[] = [];
      const { block, entry } = convertContent(
        makeContent("paragraph", {
          textJson: {
            root: {
              type: "root",
              children: [
                {
                  type: "paragraph",
                  children: [
                    {
                      type: "link",
                      url: "https://example.com/",
                      children: [{ type: "text", text: "Safe" }],
                    },
                  ],
                },
              ],
            },
          },
        }),
        warnings,
      );
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      expect(block.content).toBe(
        '<p><a href="https://example.com/">Safe</a></p>',
      );
      expect(entry.status).toBe("converted");
      expect(warnings).toEqual([]);
    });
    it("accepts a CSS string as a typed content font family", () => {
      const source: UnlayerContent = {
        type: "text",
        values: { text: "Hello", fontFamily: "Arial, sans-serif" },
      };
      const { block, entry } = convertContent(source, []);
      expect(block.type).toBe("paragraph");
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      expect(block.content).toBe(
        '<p><span style="font-family: Arial">Hello</span></p>',
      );
      expect(entry.status).toBe("converted");
    });
    it("converts text content with inline color, font-size, alignment", () => {
      const warnings: string[] = [];
      const content = makeContent("text", {
        text: "<p>Hello World</p>",
        color: "#555555",
        fontSize: "14px",
        textAlign: "center",
        containerPadding: "5px 10px",
      });

      const { block, entry } = convertContent(content, warnings);

      expect(block.type).toBe("paragraph");
      if (block.type === "paragraph") {
        expect(block.content).toContain("Hello World");
        expect(block.content).toContain("color: #555555");
        expect(block.content).toContain("font-size: 14px");
        expect(block.content).toContain("text-align: center");
        expect(block.styles?.padding).toEqual({
          top: 5,
          right: 10,
          bottom: 5,
          left: 10,
        });
      }
      expect(entry.status).toBe("converted");
      expect(entry.templaticalBlockType).toBe("paragraph");
      expect(warnings).toHaveLength(0);
    });

    it("leaves content untouched when no non-default styles provided", () => {
      const { block } = convertContent(
        makeContent("text", { text: "<p>Plain</p>" }),
        [],
      );

      expect(block.type).toBe("paragraph");
      if (block.type === "paragraph") {
        expect(block.content).toBe("<p>Plain</p>");
      }
    });

    // A span only restates a colour when it differs from the one the
    // paragraph inherits, the template's `textColor`.
    it("keeps a colour span that differs from the template text colour", () => {
      const { block } = convertContent(
        makeContent("text", { text: "<p>Hi</p>", color: "#1a1a1a" }),
        [],
        { textColor: "#333333" },
      );
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      expect(block.content).toBe(
        '<p><span style="color: #1a1a1a">Hi</span></p>',
      );
    });

    it("drops a colour span that matches the template text colour", () => {
      const { block } = convertContent(
        makeContent("text", { text: "<p>Hi</p>", color: "#333333" }),
        [],
        { textColor: "#333333" },
      );
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      expect(block.content).toBe("<p>Hi</p>");
    });

    it("compares against the fallback text colour when no context is passed", () => {
      const { block } = convertContent(
        makeContent("text", { text: "<p>Hi</p>", color: "#1a1a1a" }),
        [],
      );
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      expect(block.content).toBe("<p>Hi</p>");
    });

    // Alignment and weight are declarations the importer chooses. A value
    // outside that set must not close the style attribute. Colour and font
    // stacks are encoded into the attribute instead.
    it("keeps imported style declarations inside the style attribute", () => {
      const brokenAlign = convertContent(
        makeContent("text", {
          text: "<p>Hello</p>",
          textAlign: 'center" onclick="alert(1)',
        }),
        [],
      ).block;
      if (brokenAlign.type !== "paragraph")
        throw new Error("expected a paragraph");
      expect(brokenAlign.content).toBe("<p>Hello</p>");

      const justified = convertContent(
        makeContent("text", { text: "<p>Hello</p>", textAlign: "justify" }),
        [],
      ).block;
      if (justified.type !== "paragraph")
        throw new Error("expected a paragraph");
      expect(justified.content).toBe(
        '<p style="text-align: justify">Hello</p>',
      );

      const right = convertContent(
        makeContent("text", { text: "<p>Hello</p>", textAlign: "right" }),
        [],
      ).block;
      if (right.type !== "paragraph") throw new Error("expected a paragraph");
      expect(right.content).toBe('<p style="text-align: right">Hello</p>');

      for (const fontWeight of ["normal", "400"] as const) {
        const plain = convertContent(
          makeContent("text", { text: "<p>Hello</p>", fontWeight }),
          [],
        ).block;
        if (plain.type !== "paragraph") throw new Error("expected a paragraph");
        expect(plain.content).toBe("<p>Hello</p>");
      }

      const bold = convertContent(
        makeContent("text", { text: "<p>Hello</p>", fontWeight: "bold" }),
        [],
      ).block;
      if (bold.type !== "paragraph") throw new Error("expected a paragraph");
      expect(bold.content).toBe(
        '<p><span style="font-weight: bold">Hello</span></p>',
      );

      const weighted = convertContent(
        makeContent("text", {
          text: "<p>Hello</p>",
          fontWeight: 700,
          color: "#112233",
        }),
        [],
      ).block;
      if (weighted.type !== "paragraph")
        throw new Error("expected a paragraph");
      expect(weighted.content).toBe(
        '<p><span style="color: #112233; font-weight: 700">Hello</span></p>',
      );

      const brokenWeight = convertContent(
        makeContent("text", {
          text: "<p>Hello</p>",
          fontWeight: '700" onclick="alert(1)',
          color: "#112233",
        }),
        [],
      ).block;
      if (brokenWeight.type !== "paragraph")
        throw new Error("expected a paragraph");
      expect(brokenWeight.content).toBe(
        '<p><span style="color: #112233">Hello</span></p>',
      );

      const encoded = convertContent(
        makeContent("text", {
          text: "<p>Hello</p>",
          color: 'red&<>"',
        }),
        [],
      ).block;
      if (encoded.type !== "paragraph") throw new Error("expected a paragraph");
      expect(encoded.content).toBe(
        '<p><span style="color: red&amp;&lt;&gt;&quot;">Hello</span></p>',
      );

      const family = convertContent(
        makeContent("text", {
          text: "<p>Hello</p>",
          fontFamily: { value: "'foo\"bar', serif" },
        }),
        [],
      ).block;
      if (family.type !== "paragraph") throw new Error("expected a paragraph");
      // The font stack is normalised by @templatical/types, which writes a
      // quote inside a family name as the CSS escape \22.
      expect(family.content).toBe(
        `<p><span style="font-family: 'foo\\22 bar', serif">Hello</span></p>`,
      );
    });

    it("appends alignment to a paragraph that already has a style", () => {
      const { block } = convertContent(
        makeContent("text", {
          text: '<p style="line-height: 150%;">Hello</p>',
          textAlign: "center",
        }),
        [],
      );
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      // The source declaration already ends in `;`, and the alignment is
      // appended after another separator.
      expect(block.content).toBe(
        '<p style="line-height: 150%;; text-align: center">Hello</p>',
      );
    });

    it('puts the span after a quoted ">" in the paragraph tag', () => {
      const { block } = convertContent(
        makeContent("text", {
          text: '<p title="2 > 1">Copy</p>',
          color: "#123456",
        }),
        [],
      );
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      expect(block.content).toBe(
        '<p title="2 > 1"><span style="color: #123456">Copy</span></p>',
      );
    });

    it("wraps bare text in <p> tags", () => {
      const { block } = convertContent(
        makeContent("text", { text: "Bare" }),
        [],
      );

      expect(block.type).toBe("paragraph");
      if (block.type === "paragraph") {
        expect(block.content).toBe("<p>Bare</p>");
      }
    });

    // Regression: the old `/<p([^>]*)>([\s\S]*?)<\/p>/g` wrap pattern was
    // polynomial-ReDoS — every `<p` start re-scanned the rest of the input
    // for `</p>`. Adversarial input with many `<p>a` chunks but no `</p>`
    // used to stall the regex. The manual scanner is strictly linear.
    it("wraps paragraph content in linear time on `<p>a<p>a<p>a…` input (ReDoS regression)", () => {
      const wrap = (chunks: number) =>
        makeContent("text", {
          text: "<p>a".repeat(chunks),
          // Provide a non-default text style so the wrapping branch runs.
          color: "#123456",
        });
      expect(convertContent(wrap(10_000), []).block.type).toBe("paragraph");
      expectLinear((n) => {
        const content = wrap(n);
        return () => convertContent(content, []);
      }, 1_000);
    });
  });

  describe("heading", () => {
    it("maps headingType to level and applies styles", () => {
      const { block, entry } = convertContent(
        makeContent("heading", {
          headingType: "h1",
          text: "Big Title",
          color: "#111111",
          textAlign: "center",
          fontFamily: { value: "Helvetica, Arial, sans-serif" },
        }),
        [],
      );

      expect(block.type).toBe("title");
      if (block.type === "title") {
        expect(block.level).toBe(1);
        expect(block.color).toBe("#111111");
        expect(block.textAlign).toBe("center");
        expect(block.fontFamily).toBe("Helvetica, Arial, sans-serif");
        expect(block.content).toContain("Big Title");
      }
      expect(entry.status).toBe("converted");
    });

    // `TitleBlock.color` unset inherits the template's `textColor`.
    it("leaves a heading with no colour of its own to inherit", () => {
      const { block } = convertContent(
        makeContent("heading", { text: "x" }),
        [],
      );
      if (block.type !== "title") throw new Error("expected a title");
      expect(block.color).toBeUndefined();
      expect("color" in block).toBe(false);
    });

    it("falls back to level 2 for missing/invalid headingType", () => {
      const { block } = convertContent(
        makeContent("heading", { text: "x" }),
        [],
      );
      if (block.type === "title") {
        expect(block.level).toBe(2);
      }
    });
  });

  describe("image", () => {
    it("maps src/alt/link/align", () => {
      const { block, entry } = convertContent(
        makeContent("image", {
          src: { url: "https://cdn.test/i.jpg", width: 480, height: 200 },
          altText: "alt",
          textAlign: "left",
          action: {
            name: "web",
            values: { href: "https://x.test", target: "_blank" },
          },
        }),
        [],
      );

      expect(block.type).toBe("image");
      if (block.type === "image") {
        expect(block.src).toBe("https://cdn.test/i.jpg");
        expect(block.alt).toBe("alt");
        expect(block.width).toBe(480);
        // `src.height` is the file's height, never the shown one.
        expect(block.height).toBeUndefined();
        expect(block.align).toBe("left");
        expect(block.linkUrl).toBe("https://x.test");
        expect(block.linkOpenInNewTab).toBe(true);
      }
      expect(entry.status).toBe("converted");
    });

    // Height has no default, unlike width: absent means "derive it from the
    // width" all the way down to the renderer, so inventing one would pin a
    // box the source template never asked for.
    it("leaves height unset when src.height is missing or not positive", () => {
      const missing = convertContent(
        makeContent("image", { src: { url: "u", width: 480 } }),
        [],
      ).block;
      const zero = convertContent(
        makeContent("image", { src: { url: "u", width: 480, height: 0 } }),
        [],
      ).block;
      if (missing.type !== "image" || zero.type !== "image")
        throw new Error("expected image blocks");
      expect(missing.height).toBeUndefined();
      expect(zero.height).toBeUndefined();
    });

    // `values.borderRadius` is shared with the button mapper: Unlayer keeps one
    // flat values bag per content type, so the same key carries the image's
    // radius here and the button's there.
    it("carries a px corner radius, and leaves it unset otherwise", () => {
      const rounded = convertContent(
        makeContent("image", {
          src: { url: "u", width: 120 },
          borderRadius: "60px",
        }),
        [],
      ).block;
      const square = convertContent(
        makeContent("image", { src: { url: "u", width: 120 } }),
        [],
      ).block;
      if (rounded.type !== "image" || square.type !== "image")
        throw new Error("expected image blocks");
      expect(rounded.borderRadius).toBe(60);
      expect(square.borderRadius).toBeUndefined();
    });

    function imageWith(values: Record<string, unknown>) {
      const { block } = convertContent(makeContent("image", values), []);
      if (block.type !== "image") throw new Error("expected an image block");
      return block;
    }

    // `border-radius: 50%` is the idiomatic way to write a circular avatar, so
    // it resolves against the width the template stated.
    it("resolves a percentage radius against the stated width", () => {
      expect(
        imageWith({ src: { url: "u", width: 120 }, borderRadius: "50%" })
          .borderRadius,
      ).toBe(60);
    });

    // The shorter side, so a wide image becomes a pill rather than acquiring a
    // radius larger than its own height.
    it("resolves a percentage against the shorter side when both are known", () => {
      expect(
        imageWith({
          src: { url: "u", width: 600, height: 200 },
          borderRadius: "50%",
        }).borderRadius,
      ).toBe(100);
    });

    // 600 is `convertImage`'s fallback, not something Unlayer said.
    it("drops a percentage radius when no width was stated", () => {
      expect(
        imageWith({ src: { url: "u" }, borderRadius: "50%" }).borderRadius,
      ).toBeUndefined();
    });

    it("drops a negative radius", () => {
      expect(
        imageWith({ src: { url: "u", width: 120 }, borderRadius: "-5px" })
          .borderRadius,
      ).toBeUndefined();
    });

    // `src.width` × `src.height` is the uploaded file, so a stated height
    // would pin the file's height under a narrower shown width and stretch it.
    it("never carries src.height over", () => {
      expect(
        imageWith({ src: { url: "u", width: 480, height: 199.6 } }).height,
      ).toBeUndefined();
      expect(
        imageWith({ src: { url: "u", width: 1920, height: 466 } }).height,
      ).toBeUndefined();
    });

    // Never rendered: the editor's aspect-ratio lock reads it.
    it("stores the file's size as the natural size, only when both are stated", () => {
      const both = imageWith({ src: { url: "u", width: 1600, height: 799.6 } });
      expect([both.naturalWidth, both.naturalHeight]).toEqual([1600, 800]);
      const widthOnly = imageWith({ src: { url: "u", width: 1600 } });
      expect([widthOnly.naturalWidth, widthOnly.naturalHeight]).toEqual([
        undefined,
        undefined,
      ]);
    });

    it("imports an image with no stated width as full width", () => {
      const block = imageWith({ src: { url: "u" } });
      expect(block.width).toBe("full");
      expect(block.align).toBe("center");
    });

    function shown(
      src: Record<string, unknown>,
      columnWidth = 600,
      containerPadding?: string,
    ) {
      const { block, entry } = convertContent(
        makeContent("image", {
          src: { url: "u", ...src },
          ...(containerPadding ? { containerPadding } : {}),
        }),
        [],
        { columnWidth },
      );
      if (block.type !== "image") throw new Error("expected an image block");
      return { width: block.width, status: entry.status, note: entry.note };
    }

    describe("shown width", () => {
      // Unlayer's own sample design stores `width: 1600` on every image, the
      // uploaded file's size, and sizes each one with autoWidth/maxWidth.
      it("autoWidth shows the file's width, capped at the column", () => {
        expect(shown({ width: 120 }).width).toBe(120);
        expect(shown({ width: 120, autoWidth: true }).width).toBe(120);
        expect(shown({ width: 1600, autoWidth: true }).width).toBe("full");
      });

      it("is full at exactly the room inside the image's padding", () => {
        expect(shown({ width: 560 }, 600, "10px 20px").width).toBe("full");
        expect(shown({ width: 559 }, 600, "10px 20px").width).toBe(559);
      });

      it("reads the column it lands in", () => {
        expect(shown({ width: 300 }, 300).width).toBe("full");
        expect(shown({ width: 300 }, 600).width).toBe(300);
      });

      it("maxWidth under 100% becomes px of the room, with a note", () => {
        const logo = shown(
          { width: 1600, autoWidth: false, maxWidth: "11%" },
          700,
        );
        expect(logo).toEqual({
          width: 77,
          status: "approximated",
          note: "Unlayer shows this image at 11% of its column; imported as 77px, which keeps its size on a phone.",
        });
        expect(
          shown(
            { width: 1600, autoWidth: false, maxWidth: "75%" },
            700,
            "0px 0px 32px",
          ).width,
        ).toBe(525);
      });

      it("maxWidth of 100% is full and converted", () => {
        expect(
          shown({ width: 1600, autoWidth: false, maxWidth: "100%" }),
        ).toEqual({ width: "full", status: "converted", note: undefined });
      });

      it("rounds a positive width under 1px up to 1px", () => {
        expect(
          shown({ width: 1600, autoWidth: false, maxWidth: "0.5%" }, 60),
        ).toEqual({
          width: 1,
          status: "approximated",
          note: "Unlayer shows this image at 0.5% of its column; imported as 1px, which keeps its size on a phone.",
        });
        expect(
          shown({ width: 1600, autoWidth: false, maxWidth: "0.4px" }, 60),
        ).toEqual({
          width: 1,
          status: "approximated",
          note: "Unlayer shows this image at 0.4px; imported as 1px, the smallest drawable width.",
        });
        // 1px in a 1px room is the column, so it stays full.
        expect(
          shown({ width: 10, autoWidth: false, maxWidth: "0.4%" }, 1),
        ).toEqual({
          width: "full",
          status: "approximated",
          note: "Unlayer shows this image at 0.4% of its column; imported as full width.",
        });
        expect(
          shown({ width: 10, autoWidth: false, maxWidth: "99.9%" }, 1),
        ).toEqual({
          width: "full",
          status: "approximated",
          note: "Unlayer shows this image at 99.9% of its column; imported as full width.",
        });
        expect(
          shown({ width: 10, autoWidth: false, maxWidth: "0.4px" }, 1),
        ).toEqual({
          width: "full",
          status: "approximated",
          note: "Unlayer shows this image at 0.4px; imported as full width after rounding up to the smallest drawable width.",
        });
        expect(
          shown({ width: 1600, autoWidth: false, maxWidth: "1px" }, 60),
        ).toEqual({ width: 1, status: "converted", note: undefined });
        expect(
          shown({ width: 1600, autoWidth: false, maxWidth: "100%" }, 60),
        ).toEqual({ width: "full", status: "converted", note: undefined });
        expect(
          shown({ width: 1600, autoWidth: false, maxWidth: "50%" }, 0),
        ).toEqual({ width: "full", status: "converted", note: undefined });
      });

      it("an unreadable or missing maxWidth is full", () => {
        expect(
          shown({ width: 1600, autoWidth: false, maxWidth: "wide" }),
        ).toEqual({
          width: "full",
          status: "approximated",
          note: 'Image maxWidth "wide" could not be read; imported as full width.',
        });
        expect(shown({ width: 1600, autoWidth: false })).toEqual({
          width: "full",
          status: "converted",
          note: undefined,
        });
      });

      it("resolves a percentage radius against the shown size", () => {
        const { block } = convertContent(
          makeContent("image", {
            src: {
              url: "u",
              width: 1600,
              height: 800,
              autoWidth: false,
              maxWidth: "11%",
            },
            borderRadius: "50%",
          }),
          [],
          { columnWidth: 700 },
        );
        if (block.type !== "image") throw new Error("expected an image block");
        // Shown at 77 × 39 (the file's 2:1 ratio): half the shorter side,
        // 19.5, rounds to 20.
        expect(block.borderRadius).toBe(20);
      });
    });
  });

  describe("button", () => {
    it("maps text, href, colors, padding, fontSize", () => {
      const { block, entry } = convertContent(
        makeContent("button", {
          text: "<span>Click me</span>",
          href: { name: "web", values: { href: "https://t.test" } },
          buttonColors: { color: "#ffffff", backgroundColor: "#222222" },
          borderRadius: "8px",
          padding: "10px 20px",
          fontSize: "18px",
        }),
        [],
      );

      expect(block.type).toBe("button");
      if (block.type === "button") {
        expect(block.text).toBe("Click me");
        expect(block.url).toBe("https://t.test");
        expect(block.backgroundColor).toBe("#222222");
        expect(block.textColor).toBe("#ffffff");
        expect(block.borderRadius).toBe(8);
        expect(block.fontSize).toBe(18);
        expect(block.buttonPadding).toEqual({
          top: 10,
          right: 20,
          bottom: 10,
          left: 20,
        });
      }
      expect(entry.status).toBe("converted");
    });

    describe("line height", () => {
      function lineHeightOf(lineHeight: string | undefined, fontSize = "16px") {
        const { block, entry } = convertContent(
          makeContent("button", { text: "Go", lineHeight, fontSize }),
          [],
        );
        if (block.type !== "button") throw new Error("expected a button");
        return {
          lineHeight: block.lineHeight,
          status: entry.status,
          note: entry.note,
        };
      }

      it("reads a percentage, a number, px over the font size and em", () => {
        expect(lineHeightOf("150%").lineHeight).toBe(1.5);
        expect(lineHeightOf("1.75").lineHeight).toBe(1.75);
        expect(lineHeightOf("24px").lineHeight).toBe(1.5);
        expect(lineHeightOf("44px", "18px").lineHeight).toBe(2.44);
        expect(lineHeightOf("2em").lineHeight).toBe(2);
        expect(lineHeightOf(".9").lineHeight).toBe(0.9);
        expect(lineHeightOf("150%")).toEqual({
          lineHeight: 1.5,
          status: "converted",
          note: undefined,
        });
      });

      it("leaves Unlayer's 120% default, normal and a missing value unset", () => {
        for (const value of ["120%", "1.2", "normal", undefined]) {
          expect(lineHeightOf(value)).toEqual({
            lineHeight: undefined,
            status: "converted",
            note: undefined,
          });
        }
      });

      it("notes a value it cannot keep and imports it at 1.2", () => {
        for (const value of ["tall", "0", "0.001", "9".repeat(400)]) {
          expect(lineHeightOf(value)).toEqual({
            lineHeight: undefined,
            status: "approximated",
            note: `Button line-height "${value}" could not be read; imported at 1.2.`,
          });
        }
      });
    });

    describe("width from size", () => {
      function widthOf(size: UnlayerContentValues["size"]) {
        const { block, entry } = convertContent(
          makeContent("button", { text: "Go", size }),
          [],
        );
        if (block.type !== "button") throw new Error("expected a button");
        return { width: block.width, status: entry.status, note: entry.note };
      }

      it("fits the label while autoWidth is on or unset", () => {
        expect(widthOf({ autoWidth: true, width: "40%" })).toEqual({
          width: undefined,
          status: "converted",
          note: undefined,
        });
        expect(widthOf(undefined)).toEqual({
          width: undefined,
          status: "converted",
          note: undefined,
        });
        expect(widthOf({ width: "40%" })).toEqual({
          width: undefined,
          status: "converted",
          note: undefined,
        });
      });

      it("keeps a share of the column as a percentage", () => {
        expect(widthOf({ autoWidth: false, width: "40%" })).toEqual({
          width: "40%",
          status: "converted",
          note: undefined,
        });
        expect(widthOf({ autoWidth: false, width: "33.333 %" })).toEqual({
          width: "33.33%",
          status: "converted",
          note: undefined,
        });
      });

      it("spans the column at 100%, including a share that rounds to it", () => {
        expect(widthOf({ autoWidth: false, width: "100%" })).toEqual({
          width: "full",
          status: "converted",
          note: undefined,
        });
        expect(widthOf({ autoWidth: false, width: "100.004%" })).toEqual({
          width: "full",
          status: "converted",
          note: undefined,
        });
      });

      it("clamps a share above 100% to the column and notes it", () => {
        expect(widthOf({ autoWidth: false, width: "150%" })).toEqual({
          width: "full",
          status: "approximated",
          note: "Button width 150% was clamped to 100%.",
        });
      });

      it("fits the label and notes a share that rounds to 0", () => {
        expect(widthOf({ autoWidth: false, width: "0.004%" })).toEqual({
          width: undefined,
          status: "approximated",
          note: "Button width 0.004% has no usable size; imported as fit to content.",
        });
      });

      it("fits the label and notes a width that is not a percentage", () => {
        expect(widthOf({ autoWidth: false, width: "200px" })).toEqual({
          width: undefined,
          status: "approximated",
          note: 'Button width "200px" is not a percentage; imported as fit to content.',
        });
        expect(widthOf({ autoWidth: false })).toEqual({
          width: undefined,
          status: "approximated",
          note: "Button width is not set; imported as fit to content.",
        });
      });
    });

    it("carries the button's alignment across", () => {
      const { block } = convertContent(
        makeContent("button", { text: "Hi", textAlign: "right" }),
        [],
      );
      if (block.type === "button") {
        expect(block.align).toBe("right");
      }
    });

    it("falls back to center when the button has no alignment", () => {
      const { block } = convertContent(
        makeContent("button", { text: "Hi" }),
        [],
      );
      if (block.type === "button") {
        expect(block.align).toBe("center");
      }
    });

    it("uses default url '#' when href missing", () => {
      const { block } = convertContent(
        makeContent("button", { text: "Hi" }),
        [],
      );
      if (block.type === "button") {
        expect(block.url).toBe("#");
      }
    });

    // Regression: the old `.replace(/<[^>]*>/g, "")` was both incomplete
    // sanitization (left an unterminated `<script` in the label) and
    // polynomial-ReDoS on `<<<<…` inputs. The new `stripTagsPlain`
    // walks the string linearly and discards trailing unterminated tags.
    it("strips unterminated `<script` from the button label (sanitizer regression)", () => {
      const { block } = convertContent(
        makeContent("button", { text: "Hello <script" }),
        [],
      );
      if (block.type === "button") {
        expect(block.text).toBe("Hello ");
        expect(block.text).not.toContain("<");
        expect(block.text).not.toContain(">");
      }
    });

    it("strips stray `>` characters left by malformed input", () => {
      const { block } = convertContent(
        makeContent("button", { text: "A > B > C" }),
        [],
      );
      if (block.type === "button") {
        expect(block.text).toBe("A  B  C");
      }
    });

    it("strips button label in linear time on adversarial `<<<<…` input (ReDoS regression)", () => {
      const button = (opens: number) =>
        makeContent("button", { text: "<".repeat(opens) + "Buy" });
      const { block } = convertContent(button(50_000), []);
      // Every `<` opens a tag that never closes — the stripper bails at
      // the first unterminated tag and discards the rest. Result is empty.
      expect(block).toMatchObject({ type: "button", text: "" });
      expectLinear((n) => {
        const content = button(n);
        return () => convertContent(content, []);
      }, 2_000);
    });
  });

  describe("divider", () => {
    function dividerWith(
      values: Partial<UnlayerContentValues>,
      columnWidth?: number,
    ) {
      const { block, entry } = convertContent(
        makeContent("divider", values),
        [],
        { columnWidth },
      );
      if (block.type !== "divider") throw new Error("expected a divider block");
      return { block, entry };
    }

    // A percentage is a share of the column, which `DividerBlock.width` holds
    // as a percentage string. A bare number there would mean pixels.
    it("maps the border object and keeps a percentage width as a percentage", () => {
      const { block, entry } = dividerWith({
        border: {
          borderTopWidth: "2px",
          borderTopStyle: "dashed",
          borderTopColor: "#cccccc",
        },
        width: "80%",
      });

      expect(block.thickness).toBe(2);
      expect(block.lineStyle).toBe("dashed");
      expect(block.color).toBe("#cccccc");
      expect(block.width).toBe("80%");
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("imports a missing width and 100% as full", () => {
      expect(dividerWith({}).block.width).toBe("full");
      expect(dividerWith({ width: "" }).block.width).toBe("full");
      expect(dividerWith({ width: "100%" }).block.width).toBe("full");
      expect(dividerWith({ width: "100.0%" }).block.width).toBe("full");
      expect(dividerWith({ width: "100%" }).entry.status).toBe("converted");
    });

    it("keeps a fractional or spaced percentage", () => {
      expect(dividerWith({ width: "33.5%" }).block.width).toBe("33.5%");
      expect(dividerWith({ width: " 50 % " }).block.width).toBe("50%");
      expect(dividerWith({ width: "0%" }).block.width).toBe("0%");
    });

    // `DividerPercentWidth` is patterned; a tiny float would print as
    // `1e-7%`, which the schema rejects.
    it("rounds a percentage to two decimals", () => {
      expect(dividerWith({ width: "33.3333%" }).block.width).toBe("33.33%");
      expect(dividerWith({ width: "0.0000001%" }).block.width).toBe("0%");
      expect(dividerWith({ width: "99.999%" }).block.width).toBe("full");
    });

    it("clamps a percentage outside 0–100% and reports the clamp", () => {
      const over = dividerWith({ width: "150%" });
      expect(over.block.width).toBe("full");
      expect(over.entry.status).toBe("approximated");
      expect(over.entry.note).toBe("Divider width 150% was clamped to 100%.");

      const under = dividerWith({ width: "-10%" });
      expect(under.block.width).toBe("0%");
      expect(under.entry.status).toBe("approximated");
      expect(under.entry.note).toBe("Divider width -10% was clamped to 0%.");
    });

    it("keeps a px width narrower than its column", () => {
      const { block, entry } = dividerWith({ width: "300px" }, 600);
      expect(block.width).toBe(300);
      expect(entry.status).toBe("converted");
    });

    it("imports a px width that reaches its column as full", () => {
      expect(dividerWith({ width: "600px" }, 600).block.width).toBe("full");
      expect(dividerWith({ width: "640px" }, 600).block.width).toBe("full");
      expect(dividerWith({ width: "599px" }, 600).block.width).toBe(599);
    });

    // `mj-divider` draws 100% across the column less the divider's own side
    // padding, so that span is what a px width has to reach.
    it("measures a px width against the column less the divider's side padding", () => {
      const even = { containerPadding: "10px 20px" };
      expect(dividerWith({ ...even, width: "560px" }, 600).block.width).toBe(
        "full",
      );
      expect(dividerWith({ ...even, width: "559px" }, 600).block.width).toBe(
        559,
      );

      const uneven = { containerPadding: "0px 30px 0px 10px" };
      expect(dividerWith({ ...uneven, width: "560px" }, 600).block.width).toBe(
        "full",
      );
      expect(dividerWith({ ...uneven, width: "559px" }, 600).block.width).toBe(
        559,
      );
    });

    it("measures against a 600px body when no column width is passed", () => {
      expect(dividerWith({ width: "600px" }).block.width).toBe("full");
      expect(dividerWith({ width: "599px" }).block.width).toBe(599);
    });

    it("reads a unitless width as px", () => {
      expect(dividerWith({ width: "250" }, 600).block.width).toBe(250);
      expect(
        dividerWith({ width: 250 as unknown as string }, 600).block.width,
      ).toBe(250);
    });

    it("clamps a negative px width to 0 and reports the clamp", () => {
      const { block, entry } = dividerWith({ width: "-5px" }, 600);
      expect(block.width).toBe(0);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe("Divider width -5px was clamped to 0px.");
    });

    it("imports an unreadable width as full and reports it", () => {
      const { block, entry } = dividerWith({ width: "auto" });
      expect(block.width).toBe("full");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        'Divider width "auto" could not be read; imported as full width.',
      );
    });

    // Unlayer aligns a partial divider with `textAlign`; Templatical centres
    // every divider.
    it("reports a left- or right-aligned partial divider as approximated", () => {
      const left = dividerWith({ width: "50%", textAlign: "left" });
      expect(left.block.width).toBe("50%");
      expect(left.entry.status).toBe("approximated");
      expect(left.entry.note).toBe(
        "Unlayer aligns this divider left; Templatical centres every divider.",
      );

      const right = dividerWith({ width: "200px", textAlign: "right" }, 600);
      expect(right.block.width).toBe(200);
      expect(right.entry.status).toBe("approximated");
      expect(right.entry.note).toBe(
        "Unlayer aligns this divider right; Templatical centres every divider.",
      );
    });

    it("converts a centred partial divider and an aligned full-width one", () => {
      expect(
        dividerWith({ width: "50%", textAlign: "center" }).entry.status,
      ).toBe("converted");
      expect(
        dividerWith({ width: "100%", textAlign: "left" }).entry.status,
      ).toBe("converted");
      expect(
        dividerWith({ width: "600px", textAlign: "right" }, 600).entry.status,
      ).toBe("converted");
    });

    it("reports a clamp and an alignment together", () => {
      const { block, entry } = dividerWith({
        width: "-10%",
        textAlign: "left",
      });
      expect(block.width).toBe("0%");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "Divider width -10% was clamped to 0%. Unlayer aligns this divider left; Templatical centres every divider.",
      );
    });
  });

  describe("html", () => {
    it("passes html through", () => {
      const { block, entry } = convertContent(
        makeContent("html", { html: "<div>raw</div>" }),
        [],
      );

      expect(block.type).toBe("html");
      if (block.type === "html") {
        expect(block.content).toBe("<div>raw</div>");
      }
      expect(entry.status).toBe("converted");
    });
  });

  describe("menu", () => {
    it("maps items and marks status as approximated", () => {
      const { block, entry } = convertContent(
        makeContent("menu", {
          menu: {
            items: [
              {
                key: "1",
                text: "About",
                link: { name: "web", values: { href: "/about" } },
              },
              {
                key: "2",
                text: "Contact",
                link: {
                  name: "web",
                  values: { href: "/contact", target: "_blank" },
                },
              },
            ],
          },
          separator: "-",
          fontSize: "14px",
        }),
        [],
      );

      expect(block.type).toBe("menu");
      if (block.type === "menu") {
        expect(block.items).toHaveLength(2);
        expect(block.items[0].text).toBe("About");
        expect(block.items[0].url).toBe("/about");
        expect(block.items[1].openInNewTab).toBe(true);
        expect(block.separator).toBe("-");
      }
      expect(entry.status).toBe("approximated");
      expect(entry.note).toContain("approximately");
    });

    // `MenuBlock.color` unset inherits the template's `textColor`.
    it("leaves a menu with no colour of its own to inherit, and keeps a stated one", () => {
      const bare = convertContent(
        makeContent("menu", { menu: { items: [] } }),
        [],
      ).block;
      if (bare.type !== "menu") throw new Error("expected a menu");
      expect(bare.color).toBeUndefined();
      expect("color" in bare).toBe(false);

      const coloured = convertContent(
        makeContent("menu", { menu: { items: [] }, color: "#222222" }),
        [],
      ).block;
      if (coloured.type !== "menu") throw new Error("expected a menu");
      expect(coloured.color).toBe("#222222");
    });
  });

  describe("social", () => {
    it("maps recognized icons by name", () => {
      const warnings: string[] = [];
      const { block, entry } = convertContent(
        makeContent("social", {
          icons: {
            icons: [
              { name: "Facebook", url: "https://fb.test/p" },
              { name: "X", url: "https://x.test/p" },
              { name: "MySpace", url: "https://nope.test/p" },
            ],
          },
        }),
        warnings,
      );

      expect(block.type).toBe("social");
      if (block.type === "social") {
        expect(block.icons).toHaveLength(2);
        expect(block.icons[0].platform).toBe("facebook");
        expect(block.icons[1].platform).toBe("twitter");
      }
      expect(warnings).toHaveLength(1);
      expect(warnings[0]).toContain("MySpace");
      expect(entry.status).toBe("converted");
    });

    it("treats an inherited object key as an unknown platform", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("social", {
          icons: {
            icons: [
              { name: "constructor", url: "https://example.com/c" },
              { name: "Facebook", url: "https://fb.test/p" },
            ],
          },
        }),
        warnings,
      );

      expect(warnings).toEqual([
        'Unrecognized social icon "constructor" was skipped.',
      ]);
      if (block.type !== "social") throw new Error("expected a social block");
      expect(block.icons.map((icon) => icon.platform)).toEqual(["facebook"]);
    });

    it("maps a Xing icon by name", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("social", {
          icons: {
            icons: [
              { name: "Xing", url: "https://www.xing.com/pages/example" },
            ],
          },
        }),
        warnings,
      );

      expect(warnings).toEqual([]);
      expect(block.type).toBe("social");
      if (block.type !== "social") throw new Error("expected a social block");
      expect(block.icons).toHaveLength(1);
      expect(block.icons[0].platform).toBe("xing");
      expect(block.icons[0].url).toBe("https://www.xing.com/pages/example");
    });
  });

  describe("video", () => {
    it("maps videoUrl/thumbnailUrl", () => {
      const { block, entry } = convertContent(
        makeContent("video", {
          videoUrl: "https://yt.test/abc",
          thumbnailUrl: "https://yt.test/abc.jpg",
          altText: "demo",
        }),
        [],
      );

      expect(block.type).toBe("video");
      if (block.type === "video") {
        expect(block.url).toBe("https://yt.test/abc");
        expect(block.thumbnailUrl).toBe("https://yt.test/abc.jpg");
        expect(block.alt).toBe("demo");
      }
      expect(entry.status).toBe("converted");
    });
  });

  describe("timer", () => {
    it("returns html-fallback with explanatory note", () => {
      const { block, entry } = convertContent(makeContent("timer", {}), []);

      expect(block.type).toBe("html");
      if (block.type === "html") {
        expect(block.content).toContain("timer");
      }
      expect(entry.status).toBe("html-fallback");
      expect(entry.templaticalBlockType).toBe("html");
    });
  });

  describe("form", () => {
    it("returns no block and a skipped entry", () => {
      const warnings: string[] = [];
      const result = convert(
        makeContent("form", {
          hideMobile: true,
          _languages: { fr: { text: "<p>Formulaire</p>" } },
        }),
        warnings,
      );

      expect(result.block).toBeUndefined();
      expect(result.entry).toEqual({
        unlayerContentType: "form",
        templaticalBlockType: null,
        status: "skipped",
        note: "Unlayer forms have no Templatical equivalent and are skipped. Most email clients block form submission anyway.",
      });
      expect(warnings).toEqual([]);
    });
  });

  describe("unknown type", () => {
    it("falls back to HtmlBlock with note", () => {
      const { block, entry } = convertContent(
        makeContent("custom-foobar", {}),
        [],
      );

      expect(block.type).toBe("html");
      expect(entry.status).toBe("html-fallback");
      expect(entry.note).toContain("custom-foobar");
    });
  });

  describe("a fallback node with no values", () => {
    it.each(["timer", "custom-foobar"])(
      "imports %s as an html fallback with no padding",
      (type) => {
        const content = { id: "x", type } as unknown as UnlayerContent;
        const { block, entry } = convertContent(content, []);

        expect(block.type).toBe("html");
        expect(block.styles.padding).toEqual({
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
        });
        expect(entry.status).toBe("html-fallback");
      },
    );
  });

  // A divider that draws no line only spaces content: its padding, and a
  // transparent border's width, take up room.
  describe("divider that draws no line", () => {
    function undrawn(
      border: UnlayerContentValues["border"],
      containerPadding = "15px 10px",
    ) {
      return convertContent(
        makeContent("divider", { border, containerPadding, width: "100%" }),
        [],
        { columnWidth: 600 },
      );
    }

    function spacerHeight(border: UnlayerContentValues["border"]): number {
      const { block } = undrawn(border);
      if (block.type !== "spacer") throw new Error("expected a spacer");
      return block.height;
    }

    const solid = (borderTopWidth: string, borderTopColor: string) => ({
      borderTopWidth,
      borderTopStyle: "solid",
      borderTopColor,
    });

    it("imports a 0px border as a spacer as tall as the padding", () => {
      const { block, entry } = undrawn(solid("0px", "transparent"));
      expect(block.type).toBe("spacer");
      if (block.type !== "spacer") return;
      expect(block.height).toBe(30);
      expect(block.styles.padding).toEqual({
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
      });
      expect(entry).toEqual({
        unlayerContentType: "divider",
        templaticalBlockType: "spacer",
        status: "converted",
        note: "The divider draws no line; imported as a 30px spacer.",
      });
    });

    it("adds a transparent border's width to the height", () => {
      expect(spacerHeight(solid("10px", "transparent"))).toBe(40);
      expect(spacerHeight(solid("1px", "rgba(0, 0, 0, 0)"))).toBe(31);
      expect(spacerHeight(solid("2px", "#ffffff00"))).toBe(32);
    });

    it("leaves out a 0px, none or hidden border's width", () => {
      expect(spacerHeight(solid("0px", "#BBBBBB"))).toBe(30);
      expect(
        spacerHeight({
          borderTopWidth: "3px",
          borderTopStyle: "none",
          borderTopColor: "#BBBBBB",
        }),
      ).toBe(30);
      expect(
        spacerHeight({
          borderTopWidth: "3px",
          borderTopStyle: "hidden",
          borderTopColor: "#BBBBBB",
        }),
      ).toBe(30);
    });

    // CSS drops a negative padding, so it takes no room and takes none away.
    it("leaves out a negative padding", () => {
      expect(
        spacerHeight({
          borderTopWidth: "20px",
          borderTopStyle: "solid",
          borderTopColor: "transparent",
        }),
      ).toBe(50);
      const { block } = undrawn(solid("0px", "transparent"), "-10px 0px");
      expect(block.type === "spacer" && block.height).toBe(0);
      const mixed = convertContent(
        makeContent("divider", {
          border: solid("20px", "transparent"),
          containerPadding: "-10px 0px 0px",
        }),
        [],
        { columnWidth: 600 },
      ).block;
      expect(mixed.type === "spacer" && mixed.height).toBe(20);
    });

    it("keeps a divider whose border is drawn", () => {
      for (const border of [
        solid("1px", "#BBBBBB"),
        solid("1px", "rgba(0, 0, 0, 0.5)"),
        undefined,
      ]) {
        const { block, entry } = undrawn(border);
        expect([block.type, entry.status]).toEqual(["divider", "converted"]);
      }
      const { block } = undrawn(solid("1px", "rgba(0, 0, 0, 0.5)"));
      if (block.type !== "divider") throw new Error("expected a divider");
      expect([block.thickness, block.color]).toEqual([1, "rgba(0, 0, 0, 0.5)"]);
    });
  });

  describe("spacer", () => {
    it("derives height from containerPadding fallback", () => {
      const { block } = convertContent(
        makeContent("spacer", { containerPadding: "12px 0" }),
        [],
      );
      expect(block.type).toBe("spacer");
      if (block.type === "spacer") {
        expect(block.height).toBe(24);
      }
    });
  });

  describe("visibility", () => {
    it("maps hideMobile and hideDesktop and leaves both-visible unset", () => {
      const mobile = convertContent(
        makeContent("text", { text: "<p>Hi</p>", hideMobile: true }),
        [],
      );
      expect(mobile.block.visibility).toEqual({ desktop: true, mobile: false });
      expect(mobile.entry).toEqual({
        unlayerContentType: "text",
        templaticalBlockType: "paragraph",
        status: "converted",
      });

      const desktop = convertContent(
        makeContent("button", { text: "Go", hideDesktop: true }),
        [],
      ).block;
      expect(desktop.visibility).toEqual({ desktop: false, mobile: true });

      const both = convertContent(
        makeContent("image", { hideMobile: true, hideDesktop: true }),
        [],
      ).block;
      expect(both.visibility).toEqual({ desktop: false, mobile: false });

      const shown = convertContent(
        makeContent("text", {
          text: "<p>Hi</p>",
          hideMobile: false,
          hideDesktop: false,
        }),
        [],
      ).block;
      expect(shown.visibility).toBeUndefined();
    });
  });

  describe("language overrides", () => {
    const base =
      '<p><span style="font-size: 20px; color: #111111">Hello</span></p>';

    it("keeps base styling when a translation also sends a colour", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("text", {
          text: "<p>Hello</p>",
          color: "#111111",
          fontSize: "20px",
          _languages: {
            fr: { text: "<p>Bonjour</p>", color: "#ff0000" },
          },
        }),
        warnings,
      );
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      expect(block.content).toBe(base);
      expect(block.l10n?.fr.text?.content).toEqual({
        value:
          '<p><span style="font-size: 20px; color: #111111">Bonjour</span></p>',
        sourceHash: sourceHash(base),
      });
      expect(block.content).not.toContain("#ff0000");
      expect(block.l10n?.fr.text?.content.value).not.toContain("#ff0000");
      expect(warnings).toEqual([
        'Dropped language "fr" key "color": no language mapping for this format.',
      ]);
    });

    it("inherits base styling for a text-only translation", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("text", {
          text: "<p>Hello</p>",
          color: "#111111",
          fontSize: "20px",
          _languages: { fr: { text: "<p>Bonjour</p>" } },
        }),
        warnings,
      );
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      expect(block.l10n?.fr.text?.content).toEqual({
        value:
          '<p><span style="font-size: 20px; color: #111111">Bonjour</span></p>',
        sourceHash: sourceHash(base),
      });
      expect(warnings).toEqual([]);
    });

    it("drops a non-object language entry and keeps the base block", () => {
      const warnings: string[] = [];
      const { block, entry } = convertContent(
        makeContent("text", {
          text: "<p>Hello</p>",
          _languages: { fr: null, es: { text: "<p>Hola</p>" } },
        }),
        warnings,
      );
      if (block.type !== "paragraph") throw new Error("expected a paragraph");
      expect(block.content).toBe("<p>Hello</p>");
      expect(block.l10n?.fr).toBeUndefined();
      expect(block.l10n?.es.text?.content).toEqual({
        value: "<p>Hola</p>",
        sourceHash: sourceHash("<p>Hello</p>"),
      });
      expect(entry.status).toBe("converted");
      expect(warnings).toEqual([
        'Dropped language "fr" on "text": the translation is not an object.',
      ]);

      const arrayWarnings: string[] = [];
      const arrayEntry = convertContent(
        makeContent("text", {
          text: "<p>Hello</p>",
          _languages: { de: ["Hallo"] },
        }),
        arrayWarnings,
      );
      expect(arrayEntry.block.l10n).toBeUndefined();
      expect(arrayWarnings).toEqual([
        'Dropped language "de" on "text": the translation is not an object.',
      ]);

      const stringWarnings: string[] = [];
      const stringEntry = convertContent(
        makeContent("text", {
          text: "<p>Hello</p>",
          _languages: { it: "Ciao" },
        }),
        stringWarnings,
      );
      expect(stringEntry.block.l10n).toBeUndefined();
      expect(stringWarnings).toEqual([
        'Dropped language "it" on "text": the translation is not an object.',
      ]);
    });

    it("maps a reordered keyed menu translation by item key", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("menu", {
          menu: {
            items: [
              {
                key: "home",
                text: "Home",
                link: { values: { href: "https://example.com/home" } },
              },
              { key: "about", text: "About" },
            ],
          },
          _languages: {
            fr: {
              menu: {
                items: [
                  {
                    key: "about",
                    text: "À propos",
                    link: { values: { href: "https://example.com/a-propos" } },
                  },
                  { key: "home", text: "Accueil" },
                ],
              },
            },
          },
        }),
        warnings,
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.items[0].url).toBe("https://example.com/home");
      expect(block.items[1].url).toBe("#");
      expect(block.l10n?.fr.text).toEqual({
        [`items.${block.items[0].id}.text`]: {
          value: "Accueil",
          sourceHash: sourceHash("Home"),
        },
        [`items.${block.items[1].id}.text`]: {
          value: "À propos",
          sourceHash: sourceHash("About"),
        },
      });
      expect(warnings).toEqual([
        'Dropped language "fr" key "link": no language mapping for this format.',
      ]);
    });

    it("warns when a translated menu key matches no source item", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("menu", {
          menu: {
            items: [
              { key: "home", text: "Home" },
              { key: "about", text: "About" },
            ],
          },
          _languages: {
            fr: {
              menu: {
                items: [
                  { key: "ghost", text: "Fantôme" },
                  { key: "about", text: "À propos" },
                ],
              },
            },
          },
        }),
        warnings,
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.l10n?.fr.text).toEqual({
        [`items.${block.items[1].id}.text`]: {
          value: "À propos",
          sourceHash: sourceHash("About"),
        },
      });
      expect(warnings).toEqual([
        'Dropped language "fr" menu item "ghost": no matching source item.',
      ]);
    });

    it("maps a keyless menu translation by position", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("menu", {
          menu: { items: [{ text: "Home" }, { text: "About" }] },
          _languages: {
            fr: {
              menu: { items: [{ text: "Accueil" }, { text: "À propos" }] },
            },
          },
        }),
        warnings,
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.l10n?.fr.text).toEqual({
        [`items.${block.items[0].id}.text`]: {
          value: "Accueil",
          sourceHash: sourceHash("Home"),
        },
        [`items.${block.items[1].id}.text`]: {
          value: "À propos",
          sourceHash: sourceHash("About"),
        },
      });
      expect(warnings).toEqual([]);
    });

    it("maps by position when the translation items have no keys", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("menu", {
          menu: {
            items: [
              { key: "home", text: "Home" },
              { key: "about", text: "About" },
            ],
          },
          _languages: {
            fr: {
              menu: { items: [{ text: "Accueil" }, { text: "À propos" }] },
            },
          },
        }),
        warnings,
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.l10n?.fr.text).toEqual({
        [`items.${block.items[0].id}.text`]: {
          value: "Accueil",
          sourceHash: sourceHash("Home"),
        },
        [`items.${block.items[1].id}.text`]: {
          value: "À propos",
          sourceHash: sourceHash("About"),
        },
      });
      expect(warnings).toEqual([]);
    });

    it("maps by position when the source items have no keys", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("menu", {
          menu: { items: [{ text: "Home" }, { text: "About" }] },
          _languages: {
            fr: {
              menu: {
                items: [
                  { key: "about", text: "À propos" },
                  { key: "home", text: "Accueil" },
                ],
              },
            },
          },
        }),
        warnings,
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.l10n?.fr.text).toEqual({
        [`items.${block.items[0].id}.text`]: {
          value: "À propos",
          sourceHash: sourceHash("Home"),
        },
        [`items.${block.items[1].id}.text`]: {
          value: "Accueil",
          sourceHash: sourceHash("About"),
        },
      });
      expect(warnings).toEqual([
        'Dropped language "fr" key "key": no language mapping for this format.',
      ]);
    });

    it("keeps positional menu mapping when item keys are duplicated", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("menu", {
          menu: {
            items: [
              { key: "a", text: "Home" },
              { key: "a", text: "About" },
            ],
          },
          _languages: {
            fr: {
              menu: {
                items: [
                  { key: "a", text: "Second" },
                  { key: "b", text: "First" },
                ],
              },
            },
          },
        }),
        warnings,
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.l10n?.fr.text).toEqual({
        [`items.${block.items[0].id}.text`]: {
          value: "Second",
          sourceHash: sourceHash("Home"),
        },
        [`items.${block.items[1].id}.text`]: {
          value: "First",
          sourceHash: sourceHash("About"),
        },
      });
      expect(warnings).toEqual([
        'Dropped language "fr" key "key": no language mapping for this format.',
      ]);
    });

    it("keeps positional menu mapping when an item key is empty", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("menu", {
          menu: {
            items: [
              { key: "", text: "Home" },
              { key: "about", text: "About" },
            ],
          },
          _languages: {
            fr: {
              menu: {
                items: [
                  { key: "about", text: "À propos" },
                  { key: "", text: "Accueil" },
                ],
              },
            },
          },
        }),
        warnings,
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.l10n?.fr.text).toEqual({
        [`items.${block.items[0].id}.text`]: {
          value: "À propos",
          sourceHash: sourceHash("Home"),
        },
        [`items.${block.items[1].id}.text`]: {
          value: "Accueil",
          sourceHash: sourceHash("About"),
        },
      });
      expect(warnings).toEqual([
        'Dropped language "fr" key "key": no language mapping for this format.',
      ]);
    });

    it("drops a menu translation when the source has no items", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("menu", {
          _languages: { fr: { menu: { items: [{ text: "Accueil" }] } } },
        }),
        warnings,
      );
      expect(block.type).toBe("menu");
      expect(block.l10n).toBeUndefined();
      expect(warnings).toEqual([
        'Dropped language "fr" menu translation: item count differs from the source.',
      ]);
    });

    it("skips a menu item translation that has no string text", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("menu", {
          menu: { items: [{ text: "Home" }] },
          _languages: {
            fr: { menu: { items: [{} as { text: string }] } },
          },
        }),
        warnings,
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.l10n).toBeUndefined();
      expect(warnings).toEqual([]);
    });

    it("does not restyle a block that has no translated fields", () => {
      const warnings: string[] = [];
      const { block } = convertContent(
        makeContent("spacer", {
          containerPadding: "10px",
          _languages: { fr: { text: "x" } },
        }),
        warnings,
      );
      expect(block.type).toBe("spacer");
      expect(block.l10n).toBeUndefined();
      expect(warnings).toEqual([
        'Dropped language "fr" key "text": no language mapping for this format.',
      ]);
    });
  });

  // Null-safety / malformed-input coverage for the hand-rolled <p> scanner and
  // the per-block converters. Real-world Unlayer exports occasionally carry
  // truncated HTML or missing optional fields — these must degrade, not crash.
  describe("malformed / null-safety", () => {
    describe("convertText malformed <p>", () => {
      // The wrap branch only runs when a non-default style is present, so each
      // case supplies `color` to exercise wrapParagraphInner's bail paths.
      it("does not throw on an unclosed <p> and leaves the fragment intact", () => {
        const warnings: string[] = [];
        const { block, entry } = convertContent(
          makeContent("text", { text: "<p>Unclosed", color: "#123456" }),
          warnings,
        );

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          // No `</p>` to close → scanner dumps the remainder unchanged.
          expect(block.content).toBe("<p>Unclosed");
        }
        expect(entry.status).toBe("converted");
        expect(entry.templaticalBlockType).toBe("paragraph");
        expect(warnings).toHaveLength(0);
      });

      it("does not throw on two consecutive unclosed <p> tags", () => {
        const { block } = convertContent(
          makeContent("text", { text: "<p>start<p>middle", color: "#123456" }),
          [],
        );

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          // First `<p` has no `</p>` after it → remainder dumped as-is.
          expect(block.content).toBe("<p>start<p>middle");
        }
      });

      it("wraps the unclosed fragment's content when a closing </p> appears later", () => {
        const { block } = convertContent(
          makeContent("text", {
            text: "<p>first</p><p>second",
            color: "#123456",
          }),
          [],
        );

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          // First (closed) paragraph is wrapped; trailing unclosed one is left.
          expect(block.content).toBe(
            '<p><span style="color: #123456">first</span></p><p>second',
          );
        }
      });

      it("recognizes a <p> with a newline right after the tag name as valid", () => {
        const { block } = convertContent(
          makeContent("text", { text: "<p\n>Hello</p>", color: "#123456" }),
          [],
        );

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          // `\n` is in the allowed post-tag-name char set → treated as a real
          // <p>, so its inner content gets the styled span.
          expect(block.content).toBe(
            '<p\n><span style="color: #123456">Hello</span></p>',
          );
        }
      });
    });

    describe("convertImage missing src", () => {
      it("produces an image block with empty src and default sizing, no crash", () => {
        const { block, entry } = convertContent(makeContent("image", {}), []);

        expect(block.type).toBe("image");
        if (block.type === "image") {
          expect(block.src).toBe("");
          expect(block.alt).toBe("");
          expect(block.width).toBe("full");
          expect(block.align).toBe("center");
          expect(block.linkUrl).toBeUndefined();
        }
        expect(entry.status).toBe("converted");
        expect(entry.templaticalBlockType).toBe("image");
      });
    });

    describe("convertButton with null/absent optionals", () => {
      it("falls back to defaults when buttonColors is null and href/padding absent", () => {
        const { block, entry } = convertContent(
          // buttonColors typed as optional object; real exports can send null.
          makeContent("button", {
            buttonColors: null as unknown as undefined,
          }),
          [],
        );

        expect(block.type).toBe("button");
        if (block.type === "button") {
          expect(block.text).toBe("Button");
          expect(block.url).toBe("#");
          expect(block.backgroundColor).toBe("#4f46e5");
          expect(block.textColor).toBe("#ffffff");
          expect(block.fontSize).toBe(16);
          expect(block.buttonPadding).toEqual({
            top: 12,
            right: 24,
            bottom: 12,
            left: 24,
          });
        }
        expect(entry.status).toBe("converted");
        expect(entry.templaticalBlockType).toBe("button");
      });
    });

    describe("parseHeadingLevel fallback", () => {
      it("falls back to level 2 for an in-shape but out-of-range heading (h5)", () => {
        const { block } = convertContent(
          makeContent("heading", { headingType: "h5", text: "x" }),
          [],
        );
        expect(block.type).toBe("title");
        if (block.type === "title") {
          expect(block.level).toBe(2);
        }
      });

      it("falls back to level 2 for a double-digit heading (h7)", () => {
        const { block } = convertContent(
          makeContent("heading", { headingType: "h7", text: "x" }),
          [],
        );
        expect(block.type).toBe("title");
        if (block.type === "title") {
          expect(block.level).toBe(2);
        }
      });

      it("falls back to level 2 for a non-heading tag (span)", () => {
        const { block } = convertContent(
          makeContent("heading", { headingType: "span", text: "x" }),
          [],
        );
        expect(block.type).toBe("title");
        if (block.type === "title") {
          expect(block.level).toBe(2);
        }
      });
    });
  });
});

describe("partly transparent colours", () => {
  it("reports a colour that draws nothing as approximated, with the fallback named", () => {
    const text = convertContent(
      makeContent("text", {
        text: "<p>Hidden</p>",
        color: "rgba(255, 0, 0, 0%)",
      }),
      [],
    );
    expect(text.entry.status).toBe("approximated");
    expect(text.entry.note).toBe(
      'The text colour "rgba(255, 0, 0, 0%)" draws nothing; it imports as the template\'s text colour.',
    );

    const heading = convertContent(
      makeContent("heading", { text: "Hidden", color: "rgba(0, 0, 0, 0)" }),
      [],
    );
    expect(heading.entry.status).toBe("approximated");
    expect(heading.entry.note).toBe(
      'The text colour "rgba(0, 0, 0, 0)" draws nothing; it imports as the default title colour.',
    );

    const button = convertContent(
      makeContent("button", {
        text: "Go",
        buttonColors: {
          color: "rgba(0, 0, 0, 0)",
          backgroundColor: "transparent",
        },
      }),
      [],
    );
    expect(button.entry.status).toBe("approximated");
    expect(button.entry.note).toContain(
      'The label colour "rgba(0, 0, 0, 0)" draws nothing; it imports as white text.',
    );
    if (button.block.type !== "button") throw new Error("expected button");
    expect(button.block.backgroundColor).toBe("transparent");

    const opaque = convertContent(
      makeContent("text", { text: "<p>Shown</p>", color: "rgb(255, 0, 0)" }),
      [],
    );
    expect(opaque.entry.status).toBe("converted");

    const kept = convertContent(
      makeContent("button", {
        text: "Go",
        buttonColors: { color: "hsla(0, 0%, 100%, 0)" },
      }),
      [],
    );
    if (kept.block.type !== "button") throw new Error("button");
    expect(kept.block.textColor).toBe("hsla(0, 0%, 100%, 0)");
    expect(kept.entry.status).toBe("converted");

    const wrapped = convertContent(
      makeContent("button", {
        text: "Go",
        buttonColors: { color: "rgba(0,\n0, 0, 0)" },
      }),
      [],
    );
    expect(wrapped.entry.status).toBe("approximated");
  });

  it("keeps an rgba() alpha between 0 and 1 on text, buttons and dividers", () => {
    const text = convertContent(
      makeContent("text", {
        text: "<p>Para</p>",
        color: "rgba(255, 0, 0, 0.5)",
      }),
      [],
    );
    expect(text.entry.status).toBe("converted");
    if (text.block.type !== "paragraph") throw new Error("paragraph");
    expect(text.block.content).toContain("color: rgba(255, 0, 0, 0.5)");

    const button = convertContent(
      makeContent("button", {
        text: "Go",
        buttonColors: {
          color: "rgba(255, 255, 255, 0.8)",
          backgroundColor: "rgba(0, 128, 0, 0.5)",
        },
      }),
      [],
    );
    expect(button.entry.status).toBe("converted");
    if (button.block.type !== "button") throw new Error("button");
    expect(button.block.backgroundColor).toBe("rgba(0, 128, 0, 0.5)");
    expect(button.block.textColor).toBe("rgba(255, 255, 255, 0.8)");

    const divider = convertContent(
      makeContent("divider", {
        border: {
          borderTopWidth: "2px",
          borderTopStyle: "solid",
          borderTopColor: "rgba(0, 0, 255, 0.4)",
        },
      }),
      [],
    );
    expect(divider.entry.status).toBe("converted");
    if (divider.block.type !== "divider") throw new Error("divider");
    expect(divider.block.color).toBe("rgba(0, 0, 255, 0.4)");
  });

  it("reads an rgba() alpha of 0 as unset and of 1 as hex", () => {
    const text = convertContent(
      makeContent("text", { text: "<p>Para</p>", color: "rgba(255, 0, 0, 0)" }),
      [],
    );
    if (text.block.type !== "paragraph") throw new Error("paragraph");
    expect(text.block.content).not.toContain("color:");

    const button = convertContent(
      makeContent("button", {
        text: "Go",
        buttonColors: {
          color: "rgba(0, 0, 0, 0)",
          backgroundColor: "rgba(0, 128, 0, 1)",
        },
      }),
      [],
    );
    if (button.block.type !== "button") throw new Error("button");
    expect(button.block.textColor).toBe("#ffffff");
    expect(button.block.backgroundColor).toBe("#008000");
  });
});
