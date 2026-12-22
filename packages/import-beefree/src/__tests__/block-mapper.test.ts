import { describe, it, expect } from "vitest";
import { HEADING_LEVEL_FONT_SIZE } from "@templatical/types/internal";
import {
  convertModule,
  findStyleAttr,
  skippedModuleEntry,
} from "../block-mapper";
import type { BeeFreeeImageContent, BeeFreeeModule } from "../types";
import { realMenu, realTable, realVideo } from "./fixtures/real-modules";
import { expectLinear } from "./expectLinear";

function makeModule(
  type: string,
  descriptor: BeeFreeeModule["descriptor"],
): BeeFreeeModule {
  return { type, descriptor };
}

it("keeps alpha rounded to zero transparent on a button and divider", () => {
  const fill = "rgba(255,0,0,0.0004)";
  const button = convertModule(
    makeModule("mailup-bee-newsletter-modules-button", {
      button: { label: "Go", style: { "background-color": fill } },
    }),
    [],
  );
  const divider = convertModule(
    makeModule("mailup-bee-newsletter-modules-divider", {
      divider: { style: { "border-top": `1px solid ${fill}` } },
    }),
    [],
  );
  expect(button.block.type).toBe("button");
  if (button.block.type === "button")
    expect(button.block.backgroundColor).toBe("transparent");
  expect(divider.block.type).toBe("spacer");
});

/** The first `<tag …>` in `html`. A quoted value is not split on `>`. */
function firstOpenTag(html: string, tag: string): string {
  const start = html.indexOf(`<${tag}`);
  if (start === -1) return "";
  let i = start + tag.length + 1;
  let quote = "";
  while (i < html.length) {
    const char = html[i] ?? "";
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === ">") {
      return html.slice(start, i + 1);
    }
    i++;
  }
  return html.slice(start);
}

/** Attributes on one open tag. A quoted value stays a single attribute. */
function attributesOf(openTag: string): { name: string; value: string }[] {
  const attrs: { name: string; value: string }[] = [];
  let i = openTag[1] === "/" ? 2 : 1;
  while (i < openTag.length && /[a-z0-9]/i.test(openTag[i] ?? "")) i++;
  while (i < openTag.length && openTag[i] !== ">") {
    while (i < openTag.length && /[\s/]/.test(openTag[i] ?? "")) i++;
    if (i >= openTag.length || openTag[i] === ">") break;
    const nameStart = i;
    while (i < openTag.length && !/[\s=/>]/.test(openTag[i] ?? "")) i++;
    const name = openTag.slice(nameStart, i).toLowerCase();
    while (i < openTag.length && /\s/.test(openTag[i] ?? "")) i++;
    if (openTag[i] !== "=") {
      attrs.push({ name, value: "" });
      continue;
    }
    i++;
    while (i < openTag.length && /\s/.test(openTag[i] ?? "")) i++;
    const quote = openTag[i];
    if (quote === '"' || quote === "'") {
      const end = openTag.indexOf(quote, i + 1);
      attrs.push({
        name,
        value: end === -1 ? openTag.slice(i + 1) : openTag.slice(i + 1, end),
      });
      i = end === -1 ? openTag.length : end + 1;
      continue;
    }
    const valueStart = i;
    while (
      i < openTag.length &&
      !/\s/.test(openTag[i] ?? "") &&
      openTag[i] !== ">"
    )
      i++;
    attrs.push({ name, value: openTag.slice(valueStart, i) });
  }
  return attrs;
}

/**
 * One `style` attribute, and no attribute the payload tried to inject. A
 * payload whose quote is dropped or CSS-escaped leaves no `&quot;` to find;
 * pass `escapedQuote: false` for that case.
 */
function expectClosedStyle(
  html: string,
  tag: string,
  { escapedQuote = true }: { escapedQuote?: boolean } = {},
): string {
  expect(html).not.toContain('" onmouseover=');
  expect(html).not.toContain('"onmouseover=');
  if (escapedQuote) expect(html).toContain("&quot;");
  const open = firstOpenTag(html, tag);
  const attrs = attributesOf(open);
  const styles = attrs.filter((attr) => attr.name === "style");
  expect(styles).toHaveLength(1);
  expect(attrs.some((attr) => attr.name === "onmouseover")).toBe(false);
  return styles[0]?.value ?? "";
}

describe("convertModule", () => {
  describe("text", () => {
    it("converts text module with HTML content and inline styles", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-text", {
        style: {
          "padding-top": "5px",
          "padding-right": "10px",
          "padding-bottom": "5px",
          "padding-left": "10px",
        },
        text: {
          style: {
            color: "#555555",
            "font-size": "14px",
            "text-align": "center",
          },
          html: "<p>Hello World</p>",
        },
      });

      const { block, entry } = convertModule(mod, warnings);

      expect(block.type).toBe("paragraph");
      if (block.type === "paragraph") {
        expect(block.content).toContain("Hello World");
        expect(block.content).toContain("color: #555555");
        expect(block.content).toContain("font-size: 14px");
        expect(block.content).toContain("text-align: center");
        // Styles should be on <p> and <span>, not on a <div> wrapper
        expect(block.content).not.toContain("<div");
      }
      expect(entry.status).toBe("converted");
      expect(entry.templaticalBlockType).toBe("paragraph");
      expect(warnings).toHaveLength(0);
    });

    it("uses plain content when no non-default text style provided", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-text", {
        text: {
          html: "<p>Plain</p>",
        },
      });

      const { block } = convertModule(mod, warnings);

      expect(block.type).toBe("paragraph");
      if (block.type === "paragraph") {
        // No inline wrapper when all styles are defaults
        expect(block.content).toBe("<p>Plain</p>");
      }
    });

    // Regression: the old `/<p([^>]*)>([\s\S]*?)<\/p>/g` wrap pattern was
    // polynomial-ReDoS — every `<p` start re-scanned the rest of the input
    // for `</p>`. Adversarial input with many `<p>a` chunks but no `</p>`
    // used to stall the regex. The manual scanner is strictly linear.
    // Coverage slows convertModule's linear passes but not the regex engine,
    // so the old pattern clears the ratio limit under coverage (CI's only mode)
    // from n = 8000, at about 12; at 4000 it reads 9–10. That size needs more
    // than the default 5 s timeout on CI.
    it("wraps paragraph content in linear time on `<p>a<p>a<p>a…` input (ReDoS regression)", () => {
      const wrap = (chunks: number) =>
        makeModule("mailup-bee-newsletter-modules-text", {
          text: {
            style: {
              // Non-default style triggers the wrap branch
              color: "#123456",
            },
            html: "<p>a".repeat(chunks),
          },
        });
      expect(convertModule(wrap(10_000), []).block.type).toBe("paragraph");
      expectLinear((n) => {
        const mod = wrap(n);
        return () => convertModule(mod, []);
      }, 8_000);
    }, 30_000);

    // Unclosed roots stay nested. Styling that chain has to stay linear. CI's
    // coverage run needs more than the default 5 s timeout for the two sizes.
    it.each([
      ["<li>a", "list"],
      ["<h1>a", "text"],
      ["<ul>a", "list"],
    ] as const)(
      "styles unclosed %s in linear time",
      (chunk, kind) => {
        const styled = (tags: number) => {
          const payload = {
            style: { color: "#123456" },
            html: chunk.repeat(tags),
          };
          return makeModule(
            `mailup-bee-newsletter-modules-${kind}`,
            kind === "list" ? { list: payload } : { text: payload },
          );
        };
        expect(convertModule(styled(20_000), []).block.type).toBe("paragraph");
        expectLinear((n) => {
          const mod = styled(n);
          return () => convertModule(mod, []);
        }, 4_000);
      },
      30_000,
    );
  });

  // Beefree paragraphs are margin 0. An absent `paragraphSpacing` renders as
  // the 8px default, so every text or list block states its gap.
  describe("paragraph spacing", () => {
    function spacing(
      kind: "text" | "paragraph" | "list",
      html: string,
    ): number | undefined {
      const descriptor =
        kind === "text"
          ? { text: { html } }
          : kind === "paragraph"
            ? { paragraph: { html } }
            : { list: { html } };
      const { block } = convertModule(
        makeModule(`mailup-bee-newsletter-modules-${kind}`, descriptor),
        [],
      );
      if (block.type !== "paragraph") {
        throw new Error(`expected a paragraph, got ${block.type}`);
      }
      return block.paragraphSpacing;
    }

    it("uses 0 when no paragraph states a margin", () => {
      expect(spacing("text", "<p>One</p><p>Two</p>")).toBe(0);
      expect(spacing("paragraph", "<p>One</p><p>Two</p>")).toBe(0);
      expect(spacing("list", "<ul><li>One</li><li>Two</li></ul>")).toBe(0);
    });

    it("reads a paragraph module's computed paragraphSpacing", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-paragraph", {
          paragraph: {
            html: "<p>One</p>\n<p>Two</p>",
            computedStyle: { paragraphSpacing: "16px" },
          },
        }),
        [],
      );
      expect(block.type).toBe("paragraph");
      if (block.type !== "paragraph") return;
      expect(block.paragraphSpacing).toBe(16);
    });

    it("lets computed paragraphSpacing win over a margin in the html", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-paragraph", {
          paragraph: {
            html: '<p style="margin-bottom: 4px">One</p><p>Two</p>',
            computedStyle: { paragraphSpacing: "15.6px" },
          },
        }),
        [],
      );
      expect(block.type).toBe("paragraph");
      if (block.type !== "paragraph") return;
      expect(block.paragraphSpacing).toBe(16);
    });

    it("falls through to the html margin when paragraphSpacing is not px", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-paragraph", {
          paragraph: {
            html: '<p style="margin-bottom: 12px">One</p>',
            computedStyle: { paragraphSpacing: "1em" },
          },
        }),
        [],
      );
      expect(block.type).toBe("paragraph");
      if (block.type !== "paragraph") return;
      expect(block.paragraphSpacing).toBe(12);
    });

    it("reads margin-bottom from the style attribute, not from text that merely contains style", () => {
      expect(
        spacing(
          "text",
          `<p title="x style='margin-bottom: 9px'" data-style="margin-bottom: 7px" style="margin-bottom: 4px">One</p>`,
        ),
      ).toBe(4);
      expect(
        spacing("text", "<p style=margin-bottom:6px>One</p><p>Two</p>"),
      ).toBe(6);
    });

    it("reads an explicit px margin-bottom", () => {
      expect(
        spacing("text", '<p style="margin-bottom: 12px">One</p><p>Two</p>'),
      ).toBe(12);
      expect(
        spacing(
          "list",
          '<ul><li><p style="margin-bottom: 9px">One</p></li></ul>',
        ),
      ).toBe(9);
    });

    it.each([
      ['<p style="margin: 4px 8px 6px">A</p>', 6],
      ['<p style="margin: 10px 20px">A</p>', 10],
      ['<p style="margin: 0 0 14px 0">A</p>', 14],
      ['<p style="margin: 8px">A</p>', 8],
      ["<p style='margin-bottom: 5px'>A</p>", 5],
    ])("reads the bottom of %s as %i", (html, gap) => {
      expect(spacing("paragraph", html)).toBe(gap);
    });

    it("lets a later margin-bottom replace the shorthand", () => {
      expect(
        spacing("text", '<p style="margin: 10px; margin-bottom: 3px">A</p>'),
      ).toBe(3);
    });

    it("ignores a non-px margin, including one that overrides a px shorthand", () => {
      expect(spacing("text", '<p style="margin-bottom: 1.5em">A</p>')).toBe(0);
      expect(
        spacing("text", '<p style="margin: 10px; margin-bottom: 2em">A</p>'),
      ).toBe(0);
      expect(spacing("text", '<p style="margin-bottom: -4px">A</p>')).toBe(0);
    });

    it("keeps the first explicit px margin when later paragraphs differ", () => {
      expect(
        spacing(
          "text",
          '<p style="margin-bottom: 0px">A</p><p style="margin-bottom: 14px">B</p>',
        ),
      ).toBe(0);
      expect(
        spacing(
          "text",
          '<p>A</p><p style="margin-bottom: 14px">B</p><p style="margin-bottom: 4px">C</p>',
        ),
      ).toBe(14);
    });

    it("rounds a fractional px margin the way other lengths are rounded", () => {
      expect(spacing("text", '<p style="margin-bottom: 8.6px">A</p>')).toBe(9);
      expect(spacing("text", '<p style="margin-bottom: 8.4px">A</p>')).toBe(8);
    });

    it("ignores style when it is only part of another attribute name", () => {
      expect(spacing("text", '<p mystyle="margin-bottom: 12px">A</p>')).toBe(0);
      expect(spacing("text", '<p stylesheet="margin-bottom: 12px">A</p>')).toBe(
        0,
      );
      expect(spacing("text", "<p style>A</p>")).toBe(0);
      expect(
        spacing(
          "text",
          '<p mystyle="margin-bottom: 12px">A</p><p style="margin-bottom: 7px">B</p>',
        ),
      ).toBe(7);
    });
  });

  describe("heading", () => {
    it("converts heading module to title block with level and styles", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-heading", {
        heading: {
          title: "h1",
          text: "Big Title",
          style: {
            "font-size": "32px",
            color: "#111111",
            "text-align": "center",
            "font-weight": "bold",
          },
        },
      });

      const { block, entry } = convertModule(mod, warnings);

      expect(block.type).toBe("title");
      if (block.type === "title") {
        expect(block.content).toBe(
          '<p><span style="font-size: 32px; font-weight: bold">Big Title</span></p>',
        );
        expect(block.level).toBe(1);
        expect(block.color).toBe("#111111");
        expect(block.textAlign).toBe("center");
      }
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe("h1 chosen for 32px; line box differs");
    });

    it("keeps text-align from the module when the heading style omits it", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-heading", {
          style: { "text-align": "center" },
          heading: {
            title: "h1",
            text: "Welcome",
            style: {
              color: "#222222",
              "font-size": "18px",
              "line-height": "120%",
              "letter-spacing": "1px",
              "font-weight": "700",
              "font-family": "'Open Sans', sans-serif",
            },
          },
        }),
        [],
      );

      expect(block.type).toBe("title");
      if (block.type !== "title") return;
      expect(block.level).toBe(4);
      expect(block.color).toBe("#222222");
      expect(block.textAlign).toBe("center");
      expect(block.fontFamily).toBe("'Open Sans', sans-serif");
      expect(block.content).toBe(
        '<p><span style="font-size: 18px; line-height: 1.2; font-weight: 700; letter-spacing: 1px">Welcome</span></p>',
      );
    });

    it("keeps text-align written on the heading tag", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-heading", {
          heading: {
            title: "h2",
            text: '<h2 style="font-size: 23px; text-align: right">Hi</h2>',
          },
        }),
        [],
      );

      expect(block.type).toBe("title");
      if (block.type !== "title") return;
      expect(block.textAlign).toBe("right");
      expect(block.content).toBe(
        '<p><span style="font-size: 23px">Hi</span></p>',
      );
      expect(block.level).toBe(3);
    });

    it("writes font size, line-height and weight onto the heading text", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-heading", {
          heading: {
            title: "h1",
            text: "© Scherer Gruppe 2026",
            style: {
              color: "#ffffff",
              "font-size": "16px",
              "font-weight": "400",
              "line-height": "120%",
              "letter-spacing": "0px",
            },
          },
        }),
        [],
      );

      expect(block.type).toBe("title");
      if (block.type !== "title") return;
      expect(block.level).toBe(4);
      expect(block.color).toBe("#ffffff");
      expect(block.content).toBe(
        '<p><span style="font-size: 16px; line-height: 1.2; font-weight: 400">© Scherer Gruppe 2026</span></p>',
      );
    });

    it("reads font size from the heading tag when the style omits it", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-heading", {
          heading: {
            title: "h1",
            text: '<h1 style="font-size: 18px; line-height: 150%; letter-spacing: 1px">Location</h1>',
          },
        }),
        [],
      );

      expect(block.type).toBe("title");
      if (block.type !== "title") return;
      expect(block.level).toBe(4);
      expect(block.content).toBe(
        '<p><span style="font-size: 18px; line-height: 1.5; letter-spacing: 1px">Location</span></p>',
      );
    });

    it("escapes a quote, an ampersand and a less-than in heading typography", () => {
      const heading = (style: Record<string, string>) => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-heading", {
            heading: { title: "h2", text: "Hi", style },
          }),
          [],
        );
        if (block.type !== "title") throw new Error("expected a title");
        return block.content;
      };

      const quoted = heading({
        "letter-spacing": '1px" onmouseover="x',
        "font-weight": 'bold" onmouseover="y',
      });
      expect(expectClosedStyle(quoted, "span")).toBe(
        "font-weight: bold&quot; onmouseover=&quot;y; letter-spacing: 1px&quot;onmouseover=&quot;x",
      );
      expect(findStyleAttr(firstOpenTag(quoted, "span"))?.value).toBe(
        'font-weight: bold" onmouseover="y; letter-spacing: 1px"onmouseover="x',
      );

      const marked = heading({ "letter-spacing": "1px&<" });
      expect(marked).toBe(
        '<p><span style="letter-spacing: 1px&amp;&lt;">Hi</span></p>',
      );
      expect(marked).not.toContain("&amp;amp;");
    });

    it("keeps an encoded quote inside heading typography and decodes one in the text", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-heading", {
          heading: {
            title: "h2",
            text: "{{ say &quot;hi&quot; }}",
            style: {
              "font-weight":
                "{% if a == &#39;x&#39; &gt; 1 %}{{ b(&quot;c&quot;) onmouseover=&quot;y&quot; }}",
              "letter-spacing": "{{ x&quot; onmouseover=&quot;y }}",
            },
          },
        }),
        [],
      );
      if (block.type !== "title") throw new Error("expected a title");
      const style =
        "font-weight: {% if a == 'x' > 1 %}{{ b(&quot;c&quot;) onmouseover=&quot;y&quot; }}; letter-spacing: {{x&quot;onmouseover=&quot;y}}";
      expect(block.content).toBe(
        `<p><span style="${style}">{{ say "hi" }}</span></p>`,
      );
      expect(expectClosedStyle(block.content, "span")).toBe(style);
      expect(
        attributesOf(firstOpenTag(block.content, "span")).some(
          (attr) => attr.name === "onmouseover",
        ),
      ).toBe(false);
    });

    // The title line box is the level size from HEADING_LEVEL_FONT_SIZE
    // (h1 36, h2 28, h3 22, h4 18). The span keeps Beefree's exact size.
    it.each([
      { px: 18, title: "h1", level: 4, lineBox: 18, note: undefined },
      { px: 23, title: "h1", level: 3, lineBox: 22, note: undefined },
      { px: 28, title: "h1", level: 2, lineBox: 28, note: undefined },
      {
        px: 32,
        title: "h1",
        level: 1,
        lineBox: 36,
        note: "h1 chosen for 32px; line box differs",
      },
      { px: 36, title: "h1", level: 1, lineBox: 36, note: undefined },
      {
        px: 48,
        title: "h2",
        level: 1,
        lineBox: 36,
        note: "h1 chosen for 48px (source h2); line box differs",
      },
      {
        px: 32,
        title: "h3",
        level: 2,
        lineBox: 28,
        note: "h2 chosen for 32px (source h3); line box differs",
      },
    ] as const)(
      "uses h$level for a $px px $title so the line box is $lineBox px",
      ({ px, title, level, lineBox, note }) => {
        const { block, entry } = convertModule(
          makeModule("mailup-bee-newsletter-modules-heading", {
            heading: {
              title,
              text: "Hello",
              style: { "font-size": `${px}px` },
            },
          }),
          [],
        );

        expect(block.type).toBe("title");
        if (block.type !== "title") return;
        expect(block.level).toBe(level);
        expect(HEADING_LEVEL_FONT_SIZE[block.level]).toBe(lineBox);
        expect(block.content).toBe(
          `<p><span style="font-size: ${px}px">Hello</span></p>`,
        );
        expect(entry.note).toBe(note);
        expect(entry.status).toBe(note ? "approximated" : "converted");
      },
    );
  });

  describe("image", () => {
    it("uses a dynamic image source and keeps the static source for preview", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-image", {
          image: {
            src: "https://example.com/qr-placeholder.png?a=1&amp;b=2",
            dynamicSrc: " {{recipient.qr_code}} ",
          },
        }),
        [],
      );
      if (block.type !== "image") throw new Error("expected an image block");
      expect(block.src).toBe("{{recipient.qr_code}}");
      expect(block.placeholderUrl).toBe(
        "https://example.com/qr-placeholder.png?a=1&amp;b=2",
      );
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it.each(["", " \t "])(
      "omits the preview source when a dynamic image has static source %j",
      (src) => {
        const { block, entry } = convertModule(
          makeModule("mailup-bee-newsletter-modules-image", {
            image: { src, dynamicSrc: "{{recipient.qr_code}}" },
          }),
          [],
        );
        if (block.type !== "image") throw new Error("expected an image block");
        expect(block.src).toBe("{{recipient.qr_code}}");
        expect("placeholderUrl" in block).toBe(false);
        expect(entry.status).toBe("converted");
      },
    );

    it("decodes an entity inside the dynamic image source", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-image", {
          image: {
            src: "https://example.com/qr-placeholder.png",
            dynamicSrc: "{{ guest|default(&quot;x&quot;) }}",
          },
        }),
        [],
      );
      if (block.type !== "image") throw new Error("expected an image block");
      expect(block.src).toBe('{{ guest|default("x") }}');
    });

    it.each(["", "  \t\n ", 42 as unknown as string])(
      "keeps the static source for unusable dynamic source %j",
      (dynamicSrc) => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-image", {
            image: {
              src: "https://example.com/qr-placeholder.png",
              dynamicSrc,
            },
          }),
          [],
        );
        if (block.type !== "image") throw new Error("expected an image block");
        expect(block.src).toBe("https://example.com/qr-placeholder.png");
        expect("placeholderUrl" in block).toBe(false);
      },
    );

    it("uses the same dynamic image mapping for an addon", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-addon", {
          image: {
            src: "https://example.com/qr-placeholder.png",
            dynamicSrc: "{{recipient.qr_code}}",
          },
        }),
        [],
      );
      if (block.type !== "image") throw new Error("expected an image block");
      expect(block.src).toBe("{{recipient.qr_code}}");
      expect(block.placeholderUrl).toBe(
        "https://example.com/qr-placeholder.png",
      );
      expect(entry.status).toBe("converted");
    });

    it("converts image with src, alt, width", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-image", {
        image: {
          src: "https://example.com/photo.jpg",
          alt: "A photo",
          width: "300px",
          href: "https://example.com",
          style: {
            "text-align": "center",
          },
        },
      });

      const { block, entry } = convertModule(mod, warnings);

      expect(block.type).toBe("image");
      if (block.type === "image") {
        expect(block.src).toBe("https://example.com/photo.jpg");
        expect("placeholderUrl" in block).toBe(false);
        expect(block.alt).toBe("A photo");
        expect(block.width).toBe(300);
        expect(block.linkUrl).toBe("https://example.com");
        expect(block.align).toBe("center");
      }
      expect(entry.status).toBe("converted");
    });

    // `image.width` × `image.height` is the file Beefree was given (1920 × 466
    // for the hero in a real export), so carrying the height over pins the
    // file's height under a narrower shown width and stretches the image.
    it("never carries image.height over", () => {
      const warnings: string[] = [];
      const withHeight = convertModule(
        makeModule("mailup-bee-newsletter-modules-image", {
          image: { src: "https://x/p.jpg", width: "300px", height: "180px" },
        }),
        warnings,
      ).block;
      const auto = convertModule(
        makeModule("mailup-bee-newsletter-modules-image", {
          image: { src: "https://x/p.jpg", height: "auto" },
        }),
        warnings,
      ).block;

      if (withHeight.type !== "image" || auto.type !== "image")
        throw new Error("expected image blocks");
      expect(withHeight.width).toBe(300);
      expect(withHeight.height).toBeUndefined();
      expect(auto.height).toBeUndefined();
    });

    describe("shown width", () => {
      function shown(
        descriptor: BeeFreeeModule["descriptor"],
        columnWidth?: number,
      ) {
        const block = convertModule(
          makeModule("mailup-bee-newsletter-modules-image", descriptor),
          [],
          { columnWidth },
        ).block;
        if (block.type !== "image") throw new Error("expected an image block");
        return block;
      }

      // The two images of the real export in fixtures/example-1.json.
      it("reads computedStyle, not the file's size", () => {
        const logo = shown(
          {
            image: { src: "l.png", width: "254px", height: "59px" },
            computedStyle: { class: "left fixedwidth", width: "172.5px" },
          },
          600,
        );
        expect([logo.width, logo.height, logo.align]).toEqual([
          173,
          undefined,
          "left",
        ]);

        const hero = shown(
          {
            image: { src: "h.jpg", width: "1920px", height: "466px" },
            computedStyle: { class: "center autowidth", width: "600px" },
          },
          600,
        );
        expect([hero.width, hero.height, hero.align]).toEqual([
          "full",
          undefined,
          "center",
        ]);
      });

      it("stores the file's size as the natural size, only when both are stated", () => {
        const both = shown({
          image: { src: "p.jpg", width: "1920px", height: "466px" },
        });
        expect([both.naturalWidth, both.naturalHeight]).toEqual([1920, 466]);
        const auto = shown({
          image: { src: "p.jpg", width: "1920px", height: "auto" },
        });
        expect([auto.naturalWidth, auto.naturalHeight]).toEqual([
          undefined,
          undefined,
        ]);
      });

      // Beefree shows an autowidth image at its file's width, capped at the
      // column, and records that in computedStyle.width: a 111px logo stays
      // 111px in an 800px template (#1069).
      it("shows an autowidth image at its computed width", () => {
        const logo = shown(
          {
            image: { src: "logo.png", alt: "Logo" },
            computedStyle: { class: "center autowidth", width: "111px" },
          },
          800,
        );
        expect([logo.width, logo.align]).toEqual([111, "center"]);
      });

      it("is full when an autowidth image's computed width reaches the room", () => {
        const at = (px: number) =>
          shown(
            {
              image: { src: "p.png" },
              computedStyle: { class: "autowidth", width: `${px}px` },
            },
            600,
          ).width;
        expect(at(600)).toBe("full");
        expect(at(599)).toBe(599);
      });

      it("falls back to the file's width for an autowidth image without a computed width", () => {
        const at = (file: string) =>
          shown(
            {
              image: { src: "p.png", width: file },
              computedStyle: { class: "center autowidth" },
            },
            600,
          ).width;
        expect(at("240px")).toBe(240);
        expect(at("1920px")).toBe("full");
      });

      // Older exports mark an image that fills its column `fullwidth`, and
      // record a computed width that leaves out the column's padding.
      it("imports a fullwidth image as full", () => {
        const image = shown(
          {
            image: { src: "p.png" },
            computedStyle: {
              class: "center  autowidth  fullwidth",
              width: 230,
            },
          },
          250,
        );
        expect(image.width).toBe("full");
      });

      // Older exports write computedStyle.width as a number of pixels.
      it("reads a numeric computed width", () => {
        const at = (width: number, columnWidth: number) =>
          shown(
            {
              image: { src: "p.png" },
              computedStyle: { class: "center fixedwidth", width },
            },
            columnWidth,
          ).width;
        expect(at(187.5, 250)).toBe(188);
        expect(at(500, 500)).toBe("full");
      });

      // The block stores px, which keeps its size on a phone where a
      // percentage would shrink, so a percentage under 100% is approximated.
      it("converts a computed percentage to px of the room", () => {
        const at = (width: string) => {
          const { block, entry } = convertModule(
            makeModule("mailup-bee-newsletter-modules-image", {
              image: { src: "p.png", width: "1920px" },
              computedStyle: { class: "center fixedwidth", width },
              style: { "padding-left": "10px", "padding-right": "10px" },
            }),
            [],
            { columnWidth: 600 },
          );
          if (block.type !== "image") throw new Error("expected an image");
          return { width: block.width, status: entry.status, note: entry.note };
        };
        expect(at("50%")).toEqual({
          width: 290,
          status: "approximated",
          note: "Image width 50% was converted to 290px.",
        });
        expect(at("33.3%").width).toBe(193);
        expect(at("100%")).toEqual({
          width: "full",
          status: "converted",
          note: undefined,
        });
        expect(at(" 120% ").width).toBe("full");

        // Without a column width there is no room to take a share of.
        const { block, entry } = convertModule(
          makeModule("mailup-bee-newsletter-modules-image", {
            image: { src: "p.png" },
            computedStyle: { width: "50%" },
          }),
          [],
          { columnWidth: undefined },
        );
        expect([block.type === "image" && block.width, entry.note]).toEqual([
          "full",
          "Image width 50% was converted to full width.",
        ]);
      });

      it("is full at exactly the room inside the image's padding", () => {
        const at = (px: number) =>
          shown(
            {
              style: { "padding-left": "20px", "padding-right": "20px" },
              image: { src: "p.jpg", width: "1200px" },
              computedStyle: { class: "fixedwidth", width: `${px}px` },
            },
            600,
          ).width;
        expect(at(560)).toBe("full");
        expect(at(559)).toBe(559);
      });

      it("falls back to image.width without computedStyle", () => {
        expect(
          shown({ image: { src: "p.jpg", width: "300px" } }, 600).width,
        ).toBe(300);
        expect(
          shown({ image: { src: "p.jpg", width: "600px" } }, 600).width,
        ).toBe("full");
      });

      it("keeps a px width as stated when the column is unknown", () => {
        expect(shown({ image: { src: "p.jpg", width: "900px" } }).width).toBe(
          900,
        );
      });

      it("imports an image with no width as full width", () => {
        expect(shown({ image: { src: "p.jpg" } }, 600).width).toBe("full");
      });

      it("prefers the image style's alignment over the class", () => {
        expect(
          shown({
            image: {
              src: "p.jpg",
              width: "100px",
              style: { "text-align": "right" },
            },
            computedStyle: { class: "left fixedwidth", width: "100px" },
          }).align,
        ).toBe("right");
      });

      it("resolves a percentage radius against the shown size", () => {
        const avatar = shown(
          {
            image: {
              src: "a.png",
              width: "400px",
              height: "400px",
              style: { "border-radius": "50%" },
            },
            computedStyle: { class: "center fixedwidth", width: "120px" },
          },
          600,
        );
        expect(avatar.borderRadius).toBe(60);
      });
    });

    // Beefree keeps the radius in the image's own `style` map rather than
    // alongside width/height, so it is read from a different place than every
    // other image property here.
    it("carries a px corner radius from the image style", () => {
      const warnings: string[] = [];
      const rounded = convertModule(
        makeModule("mailup-bee-newsletter-modules-image", {
          image: {
            src: "https://x/p.jpg",
            width: "120px",
            style: { "border-radius": "60px" },
          },
        }),
        warnings,
      ).block;
      const square = convertModule(
        makeModule("mailup-bee-newsletter-modules-image", {
          image: { src: "https://x/p.jpg", width: "120px" },
        }),
        warnings,
      ).block;

      if (rounded.type !== "image" || square.type !== "image")
        throw new Error("expected image blocks");
      expect(rounded.borderRadius).toBe(60);
      expect(square.borderRadius).toBeUndefined();
    });

    function imageWith(image: BeeFreeeImageContent) {
      const block = convertModule(
        makeModule("mailup-bee-newsletter-modules-image", { image }),
        [],
      ).block;
      if (block.type !== "image") throw new Error("expected an image block");
      return block;
    }

    // `border-radius: 50%` is the idiomatic way to write a circular avatar, so
    // it resolves against the width the template stated — a 120px square lands
    // on 60, the same block a literal `60px` produces.
    it("resolves a percentage radius against the stated width", () => {
      expect(
        imageWith({
          src: "https://x/p.jpg",
          width: "120px",
          style: { "border-radius": "50%" },
        }).borderRadius,
      ).toBe(60);
    });

    // 600 is `convertImage`'s fallback, not something Beefree said.
    it("drops a percentage radius when no width was stated", () => {
      expect(
        imageWith({
          src: "https://x/p.jpg",
          style: { "border-radius": "50%" },
        }).borderRadius,
      ).toBeUndefined();
    });

    it("drops a negative radius", () => {
      expect(
        imageWith({
          src: "https://x/p.jpg",
          width: "120px",
          style: { "border-radius": "-5px" },
        }).borderRadius,
      ).toBeUndefined();
    });

    it("creates default block when no image descriptor", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-image", {});

      const { block } = convertModule(mod, warnings);

      expect(block.type).toBe("image");
      if (block.type === "image") {
        expect(block.src).toBe("");
      }
    });
  });

  describe("button", () => {
    it("strips HTML tags from button label", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-button", {
        button: {
          label: "<span>Click <b>Me</b></span>",
          href: "https://example.com",
          style: {
            "background-color": "#ff0000",
            color: "#ffffff",
            "border-radius": "8px",
            "font-size": "18px",
          },
        },
      });

      const { block } = convertModule(mod, warnings);

      expect(block.type).toBe("button");
      if (block.type === "button") {
        expect(block.text).toBe("Click Me");
        expect(block.url).toBe("https://example.com");
        expect(block.backgroundColor).toBe("#ff0000");
        expect(block.textColor).toBe("#ffffff");
        expect(block.borderRadius).toBe(8);
        expect(block.fontSize).toBe(18);
      }
    });

    it("carries the button's alignment across", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-button", {
        button: {
          label: "Click Me",
          href: "https://example.com",
          style: { "text-align": "left" },
        },
      });

      const { block } = convertModule(mod, warnings);

      expect(block.type).toBe("button");
      if (block.type === "button") {
        expect(block.align).toBe("left");
      }
    });

    it("falls back to center when the button has no alignment", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-button", {
        button: { label: "Click Me", href: "https://example.com", style: {} },
      });

      const { block } = convertModule(mod, warnings);

      expect(block.type).toBe("button");
      if (block.type === "button") {
        expect(block.align).toBe("center");
      }
    });

    it("drops a disallowed button destination and reports the approximation", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "Buy", href: "javascript:alert(1)" },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.url).toBe("");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toContain("Dropped the unsafe button link");
    });

    it("keeps literal operators in a plain merge token while stripping label markup", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: {
            label: "<strong>{% if n > 1 %}Buy{% endif %}</strong>",
          },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{% if n > 1 %}Buy{% endif %}",
      );
    });

    it("keeps a comment token and strips markup after an unclosed token", () => {
      const label = (html: string) => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-button", {
            button: { label: html },
          }),
          [],
        );
        return block.type === "button" ? block.text : null;
      };

      expect(label("<strong>{# a > b #}Buy</strong>")).toBe("{# a > b #}Buy");
      expect(label("{{ name <b>Hi</b> {{ more <i>x</i>")).toBe(
        "{{ name Hi {{ more x",
      );
    });

    it("removes inline markup that splits a merge token in a label", () => {
      const label = (html: string) => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-button", {
            button: { label: html },
          }),
          [],
        );
        return block.type === "button" ? block.text : null;
      };

      expect(label("{{ first<strong>_name</strong> }}")).toBe(
        "{{ first_name }}",
      );
      expect(label("{% if a<b>1</b> %}Hi{% endif %}")).toBe(
        "{% if a1 %}Hi{% endif %}",
      );
      expect(label("{{ '<em>' }} {{ \"<b>\" }}")).toBe(
        "{{ '<em>' }} {{ \"<b>\" }}",
      );
      expect(label("{% if n < 2 and m > 1 %}Go{% endif %}")).toBe(
        "{% if n < 2 and m > 1 %}Go{% endif %}",
      );
      expect(label("{{ a <x }}")).toBe("{{ a <x }}");
      expect(label('{{ first<span title=">">_name</span> }}')).toBe(
        "{{ first_name }}",
      );
      expect(label('{{ first<span title="}}">_name</span> }}')).toBe(
        "{{ first_name }}",
      );
      expect(label('{{ "}}" }}')).toBe('{{ "}}" }}');
      expect(label("{{ '<x }}_y' }} <b>go</b>")).toBe("{{ '<x }}_y' }} go");
      expect(label("{{ a<b }}<span>Next</span>")).toBe("{{ a<b }}Next");
      expect(label("{{ first<span title=}}>_name</span> }}")).toBe(
        "{{ first_name }}",
      );
      expect(label("{{ first<span title = x}}y>_name</span> }}")).toBe(
        "{{ first_name }}",
      );
      expect(label("{{ a<b c=d }}")).toBe("{{ a<b c=d }}");
      expect(label("{{ a<b==c}}<span>Next</span>")).toBe("{{ a<b==c}}Next");
      expect(label("{% if a<b and 'x>y' %}Go{% endif %}")).toBe(
        "{% if a<b and 'x>y' %}Go{% endif %}",
      );
      expect(label("{% if a<b<strong> and c</strong> %}Go{% endif %}")).toBe(
        "{% if a<b and c %}Go{% endif %}",
      );
      expect(label("{% if a<b and c>d %}Go{% endif %}")).toBe(
        "{% if a<b and c>d %}Go{% endif %}",
      );
      expect(label("{% if a<b<!-- note --> %}Go{% endif %}")).toBe(
        "{% if a<b %}Go{% endif %}",
      );
      expect(label("{{ first<br>_name }}")).toBe("{{ first_name }}");
      expect(label("{{ first<br />_name }}")).toBe("{{ first_name }}");
      expect(label('{{ first<span title="}}">_name }}Next</span>')).toBe(
        "{{ first_name }}Next",
      );
      expect(label("{{ a<!-- > b }}")).toBe("{{ a<!-- > b }}");
      expect(label("{{ a</ b }}")).toBe("{{ a</ b }}");
      expect(label("{{ first<span><!-- don't -->_name</span> }}")).toBe(
        "{{ first_name }}",
      );
      expect(label("{{ '<!--' }} {{ first<span>_name</span> }}<!-- -->")).toBe(
        "{{ '<!--' }} {{ first_name }}",
      );
      expect(label("{% if a<b and c>d %}<!-- </b> -->Go{% endif %}")).toBe(
        "{% if a<b and c>d %}Go{% endif %}",
      );
      expect(label("{% if a<b and c>d and s == '</b>' %}Go{% endif %}")).toBe(
        "{% if a<b and c>d and s == '</b>' %}Go{% endif %}",
      );
      expect(label("{{ first<x-tag/>_name }}")).toBe("{{ first_name }}");
      expect(
        label(`{{ a<b title='}} {{ first<span title="}}">_name</span> }}`),
      ).toBe("{{ a<b title='}} {{ first_name }}");
      expect(
        label(
          `{{ a<b title=}} {{ a<b title=}} {{ a<b title='}} {{ first<span title="}}">_name</span> }}`,
        ),
      ).toBe(
        "{{ a<b title=}} {{ a<b title=}} {{ a<b title='}} {{ first_name }}",
      );
      expect(label('{{ a<b title="}} }}')).toBe('{{ a<b title="}} }}');
      expect(label("{{ first<!-- }} -->_name }}")).toBe("{{ first_name }}");
      expect(label("{{ a<!-- }} }}")).toBe("{{ a<!-- }} }}");
      expect(label("{{ first<!-- > }} -->_name }}")).toBe("{{ first_name }}");
    });

    it("ends a comparison token at its first text closer", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ a<b c=d}} '<b>Go</b>' {{ name }}" },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{{ a<b c=d}} 'Go' {{ name }}",
      );
    });

    it("skips a later tag's quoted closer after rejecting a comparison", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: {
            label: '{{ a<b==c and <span title="}}">_name</span> }}',
          },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{{ a<b==c and _name }}",
      );
    });

    it("keeps a comparison when a complete quoted string contains a merge opener", () => {
      const label = "{% if a<b and c>d and s == '{{ </b> }}' %}Go{% endif %}";
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(label);
    });

    it("does not assign a later element's closing tag to a comparison", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{% if a<b and c>d %}<b>Go</b>{% endif %}" },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{% if a<b and c>d %}Go{% endif %}",
      );
    });

    it("keeps a matching tag whose closer follows the merge token", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ first<span>_name }}Next</span>" },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{{ first_name }}Next",
      );
    });

    it("leaves a comparison inside a real bold tag intact", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "<b>{% if a<b and c>d %}Go{% endif %}</b>" },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{% if a<b and c>d %}Go{% endif %}",
      );
    });

    it("gives a token tag its closer before a same-name comparison", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ first<b>_name a<b and c>d</b> }}" },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{{ first_name a<b and c>d }}",
      );
    });

    it("leaves an attributed void-name comparison intact", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{% if a<br and c>d %}Go{% endif %}" },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{% if a<br and c>d %}Go{% endif %}",
      );
    });

    it("reads a quoted greater-than sign through an ordinary bold tag", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: '<strong title=">">Go</strong>' },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("Go");
      expect(block.fontWeight).toBeUndefined();
      expect(entry.status).toBe("converted");
    });

    it("keeps an unquoted attribute slash inside a bold opener", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ first<strong title=x/>_name</strong> }}" },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("{{ first_name }}");
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "partial bold in the label is not carried; button imports at regular weight",
      );
    });

    it("pairs tags in the next token after a closer inside a quoted string", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ '}} {{ first<span>_name</span> }} '" },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{{ '}} {{ first_name }} '",
      );
    });

    it("ignores tag-like text inside a quoted string before its token closer", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ '<span>_name</span>' }}" },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{{ '<span>_name</span>' }}",
      );
    });

    it("does not assign a closing tag to a self-closing opener in a token", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ first<x-tag>_name<x-tag/>Tail</x-tag> }}" },
        }),
        [],
      );
      expect(block.type === "button" && block.text).toBe(
        "{{ first_nameTail }}",
      );
    });

    it("notes partial bold when a token contains a less-than operator", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "<strong>{{ a < 2 }}</strong>Go" },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("{{ a < 2 }}Go");
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "partial bold in the label is not carried; button imports at regular weight",
      );
    });

    it("keeps an all-strong token label bold", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "<strong>{{ a < 2 }}Go</strong>" },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("{{ a < 2 }}Go");
      expect(block.fontWeight).toBeUndefined();
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("keeps inline bold boundaries within a merge token", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ first<strong>_name</strong> }}" },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("{{ first_name }}");
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "partial bold in the label is not carried; button imports at regular weight",
      );
    });

    it("does not treat a strong-prefixed custom tag as bold in a token", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ first<strong-chip>_name</strong-chip> }}" },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("{{ first_name }}");
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("keeps a bold inline weight on a custom tag in a token", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: {
            label:
              '{{ first<strong-chip style="font-weight: 700">_name</strong-chip> }}',
          },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("{{ first_name }}");
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "partial bold in the label is not carried; button imports at regular weight",
      );
    });

    it("reads a bold inline weight on a custom tag outside tokens", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: {
            label: '<strong-chip style="font-weight: 700">Go</strong-chip>',
          },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("Go");
      expect(block.fontWeight).toBeUndefined();
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("counts a retained greater-than operator inside a bold token run", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{% if a<strong>></strong>b %}Go{% endif %}" },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("{% if a>b %}Go{% endif %}");
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "partial bold in the label is not carried; button imports at regular weight",
      );
    });

    it.each([
      ["><strong>Go</strong>", ">Go"],
      ["<p><strong>Go</strong>></p>", "Go>"],
    ])(
      "keeps a lone greater-than sign in %s as plain label text",
      (label, text) => {
        const { block, entry } = convertModule(
          makeModule("mailup-bee-newsletter-modules-button", {
            button: { label },
          }),
          [],
        );
        expect(block.type).toBe("button");
        if (block.type !== "button") return;
        expect(block.text).toBe(text);
        expect(block.fontWeight).toBe("regular");
        expect(entry.status).toBe("approximated");
        expect(entry.note).toBe(
          "partial bold in the label is not carried; button imports at regular weight",
        );
      },
    );

    it("ignores a closing tag without an opener when weighing a label", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "</b><strong>Go</em> now</strong>" },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("Go now");
      expect(block.fontWeight).toBeUndefined();
      expect(entry.status).toBe("converted");
    });

    it("ignores malformed closing markup inside a merge token when weighing text", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "<strong>{{ first</ b>_name }}</strong>Go" },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("{{ first_name }}Go");
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("approximated");
    });

    it("ignores token-like text in a tag attribute when weighing a label", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: '<strong title="{{ ignore }}">Go</strong>' },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("Go");
      expect(block.fontWeight).toBeUndefined();
      expect(entry.status).toBe("converted");
    });

    it("pairs same-name markup around comparisons in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: {
            label: "{% if a<b and c>d %}<b>Go</b>{% endif %}".repeat(n),
          },
        });
        return () => convertModule(mod, []);
      }, 1000);
      // Tag pairing and the token scan share cached positions under coverage.
    }, 30_000);

    it("scans bold token boundaries in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "<strong>{{ a < 2 }}</strong>Go".repeat(n) },
        });
        return () => convertModule(mod, []);
      }, 1000);
      // The weight pass scans each token once even under coverage instrumentation.
    }, 30_000);

    it("ignores unmatched closers under deep token markup in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: {
            label: `{{ first${"<span>".repeat(n)}${"</em>".repeat(n)}_name${"</span>".repeat(n)} }}`,
          },
        });
        return () => convertModule(mod, []);
      }, 4000);
      // Unmatched closer lookup must stay constant-time under coverage.
    }, 30_000);

    it("finds one trailing bold tag after adjacent tokens in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ name }}".repeat(n) + "<b>Go</b>" },
        });
        return () => convertModule(mod, []);
      }, 8000);
      // A cached next tag, including a failed search, keeps this linear under coverage.
    }, 30_000);

    it("stops speculating on unclosed tags across merge tokens in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ first<span title=}} ".repeat(n) },
        });
        return () => convertModule(mod, []);
      }, 4000);
      // The tag-scan cache's Map writes cost more under CI's coverage
      // instrumentation; the scan is linear, this is headroom.
    }, 30_000);

    it("bounds tag scans that run into one unclosed quote in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: `${"{{ a<b c=}} ".repeat(n)}' >` },
        });
        return () => convertModule(mod, []);
      }, 4000);
      // The tag-scan cache's Map writes cost more under CI's coverage
      // instrumentation; the scan is linear, this is headroom.
    }, 30_000);

    it("skips unclosed comments across merge tokens in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{<!-- }}".repeat(n) },
        });
        return () => convertModule(mod, []);
      }, 4000);
      // The tag-scan cache's Map writes cost more under CI's coverage
      // instrumentation; the scan is linear, this is headroom.
    }, 30_000);

    it("skips unclosed comments in merge tokens in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: `{{ ${"<!--".repeat(n)} }}` },
        });
        return () => convertModule(mod, []);
      }, 20_000);
      // The tag-scan cache's Map writes cost more under CI's coverage
      // instrumentation; the scan is linear, this is headroom.
    }, 30_000);

    it("finds each comparison token's closer in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ a<b }}".repeat(n) },
        });
        return () => convertModule(mod, []);
      }, 4000);
      // The tag-scan cache's Map writes cost more under CI's coverage
      // instrumentation; the scan is linear, this is headroom.
    }, 30_000);

    it("classifies overlapping attributed tag candidates in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "{{ " + "<a x=".repeat(n) + " ".repeat(n) + "> }}" },
        });
        return () => convertModule(mod, []);
      }, 4000);
      // Repeated candidates share one tag end even under coverage instrumentation.
    }, 30_000);

    it("strips markup inside a merge token in linear time", () => {
      expectLinear((n) => {
        const mod = makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: `{{ ${"<a".repeat(n)} }}` },
        });
        return () => convertModule(mod, []);
      }, 20_000);
      // The tag-scan cache's Map writes cost more under CI's coverage
      // instrumentation; the scan is linear, this is headroom.
    }, 30_000);

    it("uses default styles when no button descriptor", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-button", {});

      const { block } = convertModule(mod, warnings);

      expect(block.type).toBe("button");
      if (block.type === "button") {
        expect(block.backgroundColor).toBe("#333333");
        expect(block.textColor).toBe("#ffffff");
      }
    });

    // Regression: the old `.replace(/<[^>]*>/g, "")` was both incomplete
    // sanitization (left an unterminated `<script` in the label) and
    // polynomial-ReDoS on `<<<<…` inputs. The new `stripTagsPlain` walks
    // the string linearly and discards trailing unterminated tags.
    it("strips unterminated `<script` from the button label (sanitizer regression)", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-button", {
        button: { label: "Hello <script", href: "https://x.test" },
      });
      const { block } = convertModule(mod, warnings);
      if (block.type === "button") {
        expect(block.text).toBe("Hello ");
        expect(block.text).not.toContain("<");
        expect(block.text).not.toContain(">");
      }
    });

    function buttonWith(
      style: Record<string, string | number>,
      moduleStyle?: Record<string, string>,
      label = "Go",
    ) {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          ...(moduleStyle ? { style: moduleStyle } : {}),
          button: {
            label,
            href: "https://example.com",
            // Beefree JSON stores a numeric font-weight; the descriptor type
            // only names strings.
            style: style as Record<string, string>,
          },
        }),
        [],
      );
      if (block.type !== "button") throw new Error("expected a button block");
      return { block, entry };
    }

    it("keeps explicit zero padding on every button side", () => {
      const { block } = buttonWith({
        "padding-top": "0px",
        "padding-right": "0px",
        "padding-bottom": "0px",
        "padding-left": "0px",
      });
      expect(block.buttonPadding).toEqual({
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
      });
    });

    it("keeps zero vertical padding when the line-height is 200%", () => {
      const { block } = buttonWith({
        "font-size": "16px",
        "line-height": "200%",
        "padding-top": "0px",
        "padding-bottom": "0px",
      });
      expect(block.lineHeight).toBe(2);
      expect(block.buttonPadding).toEqual({
        top: 0,
        right: 24,
        bottom: 0,
        left: 24,
      });
    });

    it("keeps one-pixel padding on every button side", () => {
      const { block } = buttonWith({
        "padding-top": "1px",
        "padding-right": "1px",
        "padding-bottom": "1px",
        "padding-left": "1px",
      });
      expect(block.buttonPadding).toEqual({
        top: 1,
        right: 1,
        bottom: 1,
        left: 1,
      });
    });

    it.each([
      ["0px", { top: 0, right: 0, bottom: 0, left: 0 }],
      ["4px 8px", { top: 4, right: 8, bottom: 4, left: 8 }],
      ["1px 2px 3px", { top: 1, right: 2, bottom: 3, left: 2 }],
      ["1px 2px 3px 4px", { top: 1, right: 2, bottom: 3, left: 4 }],
    ] as const)("expands button padding shorthand %s", (padding, expected) => {
      expect(buttonWith({ padding }).block.buttonPadding).toEqual(expected);
    });

    it("lets a readable longhand override its shorthand side", () => {
      expect(
        buttonWith({ padding: "4px 8px", "padding-left": "0px" }).block
          .buttonPadding,
      ).toEqual({
        top: 4,
        right: 8,
        bottom: 4,
        left: 0,
      });
    });

    it("uses defaults for missing, unreadable, and negative padding", () => {
      expect(buttonWith({}).block.buttonPadding).toEqual({
        top: 12,
        right: 24,
        bottom: 12,
        left: 24,
      });
      expect(
        buttonWith({
          "padding-top": "auto",
          "padding-right": "-1px",
          "padding-bottom": "-0.4px",
          "padding-left": "2em",
        }).block.buttonPadding,
      ).toEqual({
        top: 12,
        right: 24,
        bottom: 12,
        left: 24,
      });
      expect(buttonWith({ padding: "auto" }).block.buttonPadding).toEqual({
        top: 12,
        right: 24,
        bottom: 12,
        left: 24,
      });
    });

    it("drops a whole shorthand with a negative side but keeps valid longhands", () => {
      expect(
        buttonWith({ padding: "4px -0.4px", "padding-left": "3px" }).block
          .buttonPadding,
      ).toEqual({
        top: 12,
        right: 24,
        bottom: 12,
        left: 3,
      });
      expect(
        buttonWith({ padding: "4px 8px", "padding-left": "-0.4px" }).block
          .buttonPadding,
      ).toEqual({
        top: 4,
        right: 8,
        bottom: 4,
        left: 8,
      });
    });

    // The label's line height is stored. Padding stays the source padding.
    it("stores a 200% line-height and keeps the source padding", () => {
      const { block } = buttonWith({
        "font-size": "14px",
        "line-height": "200%",
        "padding-top": "10px",
        "padding-right": "20px",
        "padding-bottom": "10px",
        "padding-left": "20px",
      });
      expect(block.lineHeight).toBe(2);
      expect(block.buttonPadding).toEqual({
        top: 10,
        right: 20,
        bottom: 10,
        left: 20,
      });
    });

    it("stores a unitless line-height and keeps the source padding", () => {
      const { block } = buttonWith({
        "font-size": "16px",
        "line-height": "2",
        "padding-top": "5px",
        "padding-bottom": "5px",
      });
      expect(block.lineHeight).toBe(2);
      expect(block.buttonPadding.top).toBe(5);
      expect(block.buttonPadding.bottom).toBe(5);
    });

    it("stores a px line-height divided by the font size", () => {
      const { block } = buttonWith({
        "font-size": "14px",
        "line-height": "28px",
        "padding-top": "10px",
        "padding-bottom": "10px",
      });
      expect(block.lineHeight).toBe(2);
      expect(block.buttonPadding.top).toBe(10);
      expect(block.buttonPadding.bottom).toBe(10);
    });

    it("leaves lineHeight unset when the line-height is already 120%", () => {
      const { block } = buttonWith({
        "font-size": "14px",
        "line-height": "120%",
        "padding-top": "10px",
        "padding-bottom": "10px",
      });
      expect(block.lineHeight).toBeUndefined();
      expect(block.buttonPadding.top).toBe(10);
      expect(block.buttonPadding.bottom).toBe(10);
    });

    it("stores a line-height under 120% and keeps the source padding", () => {
      const { block } = buttonWith({
        "font-size": "14px",
        "line-height": "100%",
        "padding-top": "10px",
        "padding-bottom": "10px",
      });
      expect(block.lineHeight).toBe(1);
      expect(block.buttonPadding.top).toBe(10);
      expect(block.buttonPadding.bottom).toBe(10);
    });

    // Nearest of 400, 500 and 700. A tie takes the lighter stop, so 450 is
    // regular and 600 is medium. Bold is the renderer's own weight, so it
    // leaves the field unset.
    it.each([
      ["400", "regular"],
      ["450", "regular"],
      ["normal", "regular"],
      [400, "regular"],
      ["451", "medium"],
      ["500", "medium"],
      ["599", "medium"],
      ["600", "medium"],
      [600, "medium"],
    ] as const)("maps font-weight %s to %s", (raw, weight) => {
      const { block, entry } = buttonWith({ "font-weight": raw });
      expect(block.fontWeight).toBe(weight);
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it.each([
      "601",
      "700",
      "800",
      "bold",
      "BOLD",
      "bolder",
      " 700 ",
      700,
    ] as const)(
      "leaves font-weight %s unset because the label already renders bold",
      (raw) => {
        const { block, entry } = buttonWith({ "font-weight": raw });
        expect(block.fontWeight).toBeUndefined();
        expect(entry.status).toBe("converted");
        expect(entry.note).toBeUndefined();
      },
    );

    it("imports a missing or unreadable weight as regular without a note", () => {
      for (const raw of [undefined, "", "inherit", "lighter"]) {
        const { block, entry } = buttonWith(
          raw === undefined ? {} : { "font-weight": raw },
        );
        expect(block.fontWeight).toBe("regular");
        expect(entry.status).toBe("converted");
        expect(entry.note).toBeUndefined();
      }
    });

    it.each([
      ["<p><strong>Go</strong></p>", undefined],
      ["<p><b>Go</b></p>", undefined],
      ['<p><span style="font-weight:700">Go</span></p>', undefined],
      ['<p><span style="font-weight:bold">Go</span></p>', undefined],
      ['<p><span style="font-weight:bolder">Go</span></p>', undefined],
      ['<p><span style="font-weight:600">Go</span></p>', undefined],
      ['<p><span style="color:red; font-weight: 700">Go</span></p>', undefined],
      ["<p> \n <strong>Go</strong> </p>", undefined],
      ["<p><!-- plain --><strong>Go</strong></p>", undefined],
      ["<p><strong>Go</strong></p><!-- unclosed", undefined],
      ["<p>Go</p>", "regular"],
    ] as const)("maps missing weight for label %s", (label, expected) => {
      const { block, entry } = buttonWith({}, undefined, label);
      expect(block.fontWeight).toBe(expected);
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it.each([
      "<p><strong>Go</strong><x:y></p>",
      "<p><strong>Go</strong><!doctype x></p>",
      "<p><strong>Go</strong>< unclosed",
    ])("counts only text the label keeps in %s", (label) => {
      const { block, entry } = buttonWith({}, undefined, label);
      expect(block.text).toBe("Go");
      expect(block.fontWeight).toBeUndefined();
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("notes partial bold once when a missing weight flattens a mixed label", () => {
      const { block, entry } = buttonWith(
        {},
        undefined,
        "<p>Pay <strong>now</strong></p>",
      );
      expect(block.text).toBe("Pay now");
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "partial bold in the label is not carried; button imports at regular weight",
      );
    });

    it("keeps one note when partial bold and letter spacing are both dropped", () => {
      const { block, entry } = buttonWith(
        { "letter-spacing": "1px" },
        undefined,
        "Pay <b>now</b>",
      );
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "letter spacing 1px, partial bold in the label are not carried; button imports at regular weight",
      );
    });

    it("keeps an all-strong label bold when the style weight is 400", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: {
            label:
              '<div class="txtTinyMce-wrapper"><p style="word-break:break-word;"><strong>REGISTER NOW</strong></p></div>',
            href: "https://example.com",
            style: { "font-weight": "400", "font-size": "14px" },
          },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("REGISTER NOW");
      expect(block.fontWeight).toBeUndefined();
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("keeps an all-b label bold when the style weight is 500", () => {
      const { block, entry } = buttonWith(
        { "font-weight": "500" },
        undefined,
        "<p><b>Go</b></p>",
      );
      expect(block.fontWeight).toBeUndefined();
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("notes lost partial bold when weight 400 is set", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: {
            label: "<p>Pay <strong>now</strong></p>",
            href: "https://example.com",
            style: { "font-weight": "400" },
          },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.text).toBe("Pay now");
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "partial bold in the label is not carried; button imports at regular weight",
      );
    });

    it("keeps a readable medium weight and notes lost partial bold", () => {
      const { block, entry } = buttonWith(
        { "font-weight": "500" },
        undefined,
        "Go <strong>now</strong>",
      );
      expect(block.fontWeight).toBe("medium");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "partial bold in the label is not carried; button imports at medium weight",
      );
    });

    it("does not note partial bold when the style weight is already bold", () => {
      const { block, entry } = buttonWith(
        { "font-weight": "700" },
        undefined,
        "Go <strong>now</strong>",
      );
      expect(block.fontWeight).toBeUndefined();
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("imports a 100% width as full and keeps the module alignment", () => {
      const { block, entry } = buttonWith(
        { width: "100%" },
        { "text-align": "left" },
      );
      expect(block.width).toBe("full");
      expect(block.align).toBe("left");
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("imports a percentage width other than 100% and keeps the alignment", () => {
      const { block, entry } = buttonWith(
        { width: "50%" },
        { "text-align": "right" },
      );
      expect(block.width).toBe("50%");
      expect(block.align).toBe("right");
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("ignores button.percWidth and reads style.width", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-button", {
          button: {
            label: "Register now",
            href: "https://example.com/register",
            style: { width: "40%" },
            ...{ percWidth: 58 },
          },
        }),
        [],
      );
      expect(block.type).toBe("button");
      if (block.type !== "button") return;
      expect(block.width).toBe("40%");
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("keeps a px width and leaves auto width unset", () => {
      expect(buttonWith({ width: "240px" }).block.width).toBe(240);
      expect(buttonWith({ width: "auto" }).block.width).toBeUndefined();
      expect(buttonWith({}).block.width).toBeUndefined();
    });

    it("maps a drawn border and drops one that paints nothing", () => {
      const drawn = buttonWith({
        "border-top": "2px solid #112233",
        "border-right": "2px solid #112233",
        "border-bottom": "2px solid #112233",
        "border-left": "2px solid #112233",
      });
      expect(drawn.block.border).toEqual({
        top: { width: 2, style: "solid", color: "#112233" },
        right: { width: 2, style: "solid", color: "#112233" },
        bottom: { width: 2, style: "solid", color: "#112233" },
        left: { width: 2, style: "solid", color: "#112233" },
      });
      expect(drawn.entry.status).toBe("converted");

      const ghost = buttonWith({
        "border-top": "0px solid transparent",
        "border-right": "0px solid transparent",
        "border-bottom": "0px solid transparent",
        "border-left": "0px solid transparent",
      });
      expect(ghost.block.border).toBeUndefined();
    });

    it("keeps a single drawn side and reads double as solid", () => {
      const { block } = buttonWith({
        "border-bottom": "1px dashed #abcdef",
        "border-top": "3px double #000000",
      });
      expect(block.border).toEqual({
        top: { width: 3, style: "solid", color: "#000000" },
        right: { width: 0, style: "solid", color: "#000000" },
        bottom: { width: 1, style: "dashed", color: "#abcdef" },
        left: { width: 0, style: "solid", color: "#000000" },
      });
    });

    it("names a letter-spacing in one note and drops a zero", () => {
      const spaced = buttonWith({
        "font-weight": "bold",
        "letter-spacing": "1px",
      });
      expect(spaced.block).not.toHaveProperty("letterSpacing");
      expect(spaced.entry.status).toBe("approximated");
      expect(spaced.entry.note).toBe("letter spacing 1px is not carried");

      const tight = buttonWith({
        "font-weight": "700",
        "letter-spacing": "-1px",
      });
      expect(tight.entry.note).toBe("letter spacing -1px is not carried");

      const em = buttonWith({
        "font-weight": "bold",
        "letter-spacing": "0.05em",
      });
      expect(em.entry.note).toBe("letter spacing 0.05em is not carried");

      for (const letterSpacing of ["0px", "0", "normal"]) {
        const { block, entry } = buttonWith({
          "font-weight": "bold",
          "letter-spacing": letterSpacing,
        });
        expect(block).not.toHaveProperty("letterSpacing");
        expect(entry.status).toBe("converted");
        expect(entry.note).toBeUndefined();
      }
    });

    it("keeps a percentage width and still names letter-spacing", () => {
      const { block, entry } = buttonWith({
        "font-weight": "400",
        "letter-spacing": "1px",
        width: "50%",
      });
      expect(block.fontWeight).toBe("regular");
      expect(block).not.toHaveProperty("letterSpacing");
      expect(block.width).toBe("50%");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe("letter spacing 1px is not carried");
    });

    it("maps a non-bold weight and drops a zero letter-spacing without a note", () => {
      const { block, entry } = buttonWith({
        "font-weight": "400",
        "letter-spacing": "0px",
      });
      expect(block.fontWeight).toBe("regular");
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("strips button label in linear time on adversarial `<<<<…` input (ReDoS regression)", () => {
      const button = (opens: number) =>
        makeModule("mailup-bee-newsletter-modules-button", {
          button: { label: "<".repeat(opens) + "Buy", href: "https://x.test" },
        });
      const { block } = convertModule(button(50_000), []);
      // First `<` opens a tag that never closes — stripper bails and
      // discards the rest, leaving an empty label.
      expect(block).toMatchObject({ type: "button", text: "" });
      expectLinear((n) => {
        const mod = button(n);
        return () => convertModule(mod, []);
      }, 2_000);
    });
  });

  describe("divider", () => {
    it("parses border-top from divider style", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-divider", {
        divider: {
          style: {
            "border-top": "3px dashed #aabbcc",
            width: "75%",
          },
        },
      });

      const { block, entry } = convertModule(mod, warnings);

      expect(block.type).toBe("divider");
      if (block.type === "divider") {
        expect(block.thickness).toBe(3);
        expect(block.lineStyle).toBe("dashed");
        expect(block.color).toBe("#aabbcc");
        expect(block.width).toBe("75%");
      }
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    function dividerWith(
      descriptor: BeeFreeeModule["descriptor"],
      context?: Parameters<typeof convertModule>[2],
    ) {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-divider", descriptor),
        [],
        context,
      );
      if (block.type !== "divider") throw new Error("expected a divider block");
      return { block, entry };
    }

    // A numeric width means pixels, so a percentage must never come through
    // as a bare number: 100% would render as a 100px stub.
    it("imports 100% as full, not as 100 pixels", () => {
      const { block, entry } = dividerWith({
        divider: {
          style: { "border-top": "1px solid #aaaaaa", width: "100%" },
        },
      });
      expect(block.width).toBe("full");
      expect(entry.status).toBe("converted");
    });

    it("imports a divider with no width as full", () => {
      const { block } = dividerWith({
        divider: { style: { "border-top": "1px solid #aaaaaa" } },
      });
      expect(block.width).toBe("full");
    });

    it("keeps a px width as pixels when the column is unknown", () => {
      const { block, entry } = dividerWith({
        divider: { style: { width: "580px" } },
      });
      expect(block.width).toBe(580);
      expect(entry.status).toBe("converted");
    });

    // MJML draws a full divider across the column minus the divider's own
    // padding, so a px width that reaches that already renders as full.
    it("reads a px width that reaches the column's content width as full", () => {
      const descriptor = (width: string): BeeFreeeModule["descriptor"] => ({
        divider: { style: { width } },
        style: { "padding-left": "10px", "padding-right": "10px" },
      });
      expect(
        dividerWith(descriptor("580px"), { columnWidth: 600 }).block.width,
      ).toBe("full");
      expect(
        dividerWith(descriptor("700px"), { columnWidth: 600 }).block.width,
      ).toBe("full");
      expect(
        dividerWith(descriptor("579px"), { columnWidth: 600 }).block.width,
      ).toBe(579);
    });

    it("clamps an out-of-range percentage and says so in the note", () => {
      const over = dividerWith({ divider: { style: { width: "150%" } } });
      expect(over.block.width).toBe("full");
      expect(over.entry.status).toBe("approximated");
      expect(over.entry.note).toBe("Divider width 150% was clamped to 100%.");

      const under = dividerWith({ divider: { style: { width: "-10%" } } });
      expect(under.block.width).toBe("0%");
      expect(under.entry.status).toBe("approximated");
      expect(under.entry.note).toBe("Divider width -10% was clamped to 0%.");
    });

    it("clamps a negative px width to zero and says so in the note", () => {
      const { block, entry } = dividerWith({
        divider: { style: { width: "-5px" } },
      });
      expect(block.width).toBe(0);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe("Divider width -5px was clamped to 0px.");
    });

    // A float printed in exponent form ("1e-7%") would fall outside
    // `DividerPercentWidth`'s pattern and fail validation.
    it("keeps a percentage to two decimals", () => {
      expect(
        dividerWith({ divider: { style: { width: "37.5%" } } }).block.width,
      ).toBe("37.5%");
      expect(
        dividerWith({ divider: { style: { width: "33.3333%" } } }).block.width,
      ).toBe("33.33%");
      expect(
        dividerWith({ divider: { style: { width: "0.0000001%" } } }).block
          .width,
      ).toBe("0%");
    });

    it("imports an unreadable width as full, and says so in the note", () => {
      const { block, entry } = dividerWith({
        divider: { style: { width: "auto" } },
      });
      expect(block.width).toBe("full");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        'Divider width "auto" could not be read; imported as full width.',
      );
    });

    // Templatical centres every divider, so only a divider narrower than its
    // column loses anything by it.
    it("approximates a left- or right-aligned partial divider", () => {
      const left = dividerWith({
        divider: { style: { width: "50%" } },
        computedStyle: { align: "left" },
      });
      expect(left.block.width).toBe("50%");
      expect(left.entry.status).toBe("approximated");
      expect(left.entry.note).toBe(
        "Beefree aligns this divider left; Templatical centres every divider.",
      );

      const right = dividerWith({
        divider: { style: { width: "200px" } },
        computedStyle: { align: "right" },
      });
      expect(right.entry.status).toBe("approximated");
      expect(right.entry.note).toBe(
        "Beefree aligns this divider right; Templatical centres every divider.",
      );
    });

    it("reads the alignment from the module style when computedStyle has none", () => {
      const { entry } = dividerWith({
        divider: { style: { width: "50%" } },
        style: { "text-align": "right" },
      });
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "Beefree aligns this divider right; Templatical centres every divider.",
      );
    });

    it("keeps a centred partial divider and an aligned full one converted", () => {
      const centred = dividerWith({
        divider: { style: { width: "50%" } },
        computedStyle: { align: "center" },
      });
      expect(centred.entry.status).toBe("converted");

      const full = dividerWith({
        divider: { style: { width: "100%" } },
        computedStyle: { align: "left" },
      });
      expect(full.block.width).toBe("full");
      expect(full.entry.status).toBe("converted");
      expect(full.entry.note).toBeUndefined();
    });
  });

  // Beefree templates space content with dividers that draw nothing: only
  // their padding, and a transparent border's width, take up room (#1070).
  describe("divider that draws no line", () => {
    function invisible(
      borderTop: string,
      style: Record<string, string> = {
        "padding-top": "15px",
        "padding-right": "10px",
        "padding-bottom": "15px",
        "padding-left": "10px",
      },
    ) {
      return convertModule(
        makeModule("mailup-bee-newsletter-modules-divider", {
          divider: { style: { "border-top": borderTop, width: "100%" } },
          style,
        }),
        [],
        { columnWidth: 600 },
      );
    }

    function spacerHeight(borderTop: string): number {
      const { block } = invisible(borderTop);
      if (block.type !== "spacer") throw new Error(`expected a spacer`);
      return block.height;
    }

    it("imports a 0px border as a spacer as tall as the padding", () => {
      const { block, entry } = invisible("0px solid transparent");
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
        beeFreeModuleType: "mailup-bee-newsletter-modules-divider",
        templaticalBlockType: "spacer",
        status: "converted",
        note: "The divider draws no line; imported as a 30px spacer.",
      });
    });

    it("adds a transparent border's width to the height", () => {
      expect(spacerHeight("10px solid transparent")).toBe(40);
      expect(spacerHeight("1px solid rgba(0, 0, 0, 0)")).toBe(31);
      expect(spacerHeight("2px solid #ffffff00")).toBe(32);
      expect(spacerHeight("2px solid hsl(0 0% 100% / 0%)")).toBe(32);
    });

    it("leaves out a 0px, none or hidden border's width", () => {
      expect(spacerHeight("0px solid #BBBBBB")).toBe(30);
      expect(spacerHeight("0 solid #BBBBBB")).toBe(30);
      expect(spacerHeight("3px none #BBBBBB")).toBe(30);
      expect(spacerHeight("3px hidden #BBBBBB")).toBe(30);
    });

    // CSS drops a negative padding, so it takes no room and takes none away.
    it("leaves out a negative padding", () => {
      const mixed = invisible("20px solid transparent", {
        "padding-top": "-30px",
        "padding-bottom": "5px",
      });
      expect(mixed.block.type === "spacer" && mixed.block.height).toBe(25);
      expect(
        skippedModuleEntry(
          makeModule("mailup-bee-newsletter-modules-divider", {
            divider: { style: { "border-top": "0px solid transparent" } },
            style: { "padding-top": "-10px" },
          }),
        )?.status,
      ).toBe("skipped");
    });

    it("keeps the module's background colour on the spacer", () => {
      const { block } = invisible("0px solid transparent", {
        "padding-top": "10px",
        "padding-bottom": "10px",
        "background-color": "#F0F0F0",
      });
      expect(block.styles.backgroundColor).toBe("#f0f0f0");
    });

    it("keeps a divider whose border is drawn", () => {
      for (const borderTop of [
        "1px solid #BBBBBB",
        "1px solid rgba(0, 0, 0, 0.5)",
        "2px solid #ffffff80",
      ]) {
        const { block, entry } = invisible(borderTop);
        expect([block.type, entry.status]).toEqual(["divider", "converted"]);
      }
      const { block } = invisible("1px solid rgba(0, 0, 0, 0.5)");
      if (block.type !== "divider") throw new Error("expected a divider");
      expect([block.thickness, block.color]).toEqual([1, "rgba(0, 0, 0, 0.5)"]);
    });
  });

  describe("icons", () => {
    const ICONS = "mailup-bee-newsletter-modules-icons";

    function iconsModule(
      icons: Array<Record<string, string>>,
      overrides: Partial<BeeFreeeModule["descriptor"]> = {},
    ): BeeFreeeModule {
      return makeModule(ICONS, {
        iconsList: { icons },
        computedStyle: {
          iconHeight: "32px",
          iconSpacing: {
            "padding-top": "5px",
            "padding-right": "6px",
            "padding-bottom": "5px",
            "padding-left": "5px",
          },
          itemSpacing: "0px",
        } as unknown as Record<string, string>,
        style: {
          color: "#9d9d9d",
          "font-family": "inherit",
          "font-size": "15px",
          "padding-top": "5px",
          "padding-right": "0px",
          "padding-bottom": "5px",
          "padding-left": "0px",
          "text-align": "center",
        },
        ...overrides,
      });
    }

    const gift = {
      image: "https://example.com/gift.png",
      alt: "Gift",
      href: "https://example.com/gift",
      target: "_blank",
      text: "",
      textPosition: "right",
      width: "48px",
      height: "48px",
    };

    it("imports a single icon without text as an image at the icon height", () => {
      const { block, entry } = convertModule(iconsModule([gift]), [], {
        columnWidth: 600,
      });
      expect(block.type).toBe("image");
      if (block.type !== "image") return;
      expect(block).toMatchObject({
        src: "https://example.com/gift.png",
        alt: "Gift",
        width: 32,
        naturalWidth: 48,
        naturalHeight: 48,
        align: "center",
        linkUrl: "https://example.com/gift",
      });
      // The module's padding plus the space Beefree keeps around each icon.
      expect(block.styles.padding).toEqual({
        top: 10,
        right: 6,
        bottom: 10,
        left: 5,
      });
      expect(entry).toEqual({
        beeFreeModuleType: ICONS,
        templaticalBlockType: "image",
        status: "converted",
      });
    });

    it("keeps the icon's px width when the column is unknown", () => {
      const { block } = convertModule(iconsModule([gift]), []);
      expect(block.type === "image" && block.width).toBe(32);
    });

    it("keeps the icon's aspect ratio at the icon height", () => {
      const { block } = convertModule(
        iconsModule([{ ...gift, width: "325px", height: "303px" }]),
        [],
        { columnWidth: 600 },
      );
      expect(block.type === "image" && block.width).toBe(34);
    });

    function html(module: BeeFreeeModule): { content: string; entry: unknown } {
      const { block, entry } = convertModule(module, [], { columnWidth: 600 });
      if (block.type !== "html") throw new Error("expected an html block");
      return { content: block.content, entry };
    }

    it("rebuilds an icon with text as an HTML table", () => {
      const { content, entry } = html(
        iconsModule([{ ...gift, text: "Free gift", textPosition: "right" }]),
      );
      expect(entry).toEqual({
        beeFreeModuleType: ICONS,
        templaticalBlockType: "html",
        status: "html-fallback",
        note: "Icons module rebuilt as an HTML table.",
      });
      expect(content).toContain('align="center"');
      expect(content).toContain(
        '<a href="https://example.com/gift" target="_blank" style="text-decoration: none;"><img src="https://example.com/gift.png" alt="Gift" width="32" height="32" style="display: block; width: 32px; height: 32px; border: 0;"></a>',
      );
      expect(content).toContain(
        "padding: 5px 6px 5px 5px; vertical-align: middle;",
      );
      expect(content).toContain(
        '<a href="https://example.com/gift" target="_blank" style="color: #9d9d9d; text-decoration: none;">Free gift</a>',
      );
      expect(content).toContain("font-size: 15px");
      expect(content).not.toContain("inherit");
    });

    it("keeps icon label operators in merge tokens and escapes outside markup", () => {
      const { content } = html(
        iconsModule([
          {
            ...gift,
            text: "{% if n < 2 %}Go{% endif %}<b>Sale</b>",
          },
        ]),
      );
      expect(content).toContain(
        "{% if n < 2 %}Go{% endif %}&lt;b&gt;Sale&lt;/b&gt;",
      );
    });

    it("places the text on the side textPosition names", () => {
      const order = (textPosition: string) => {
        const { content } = html(
          iconsModule([{ ...gift, text: "Gift", textPosition }]),
        );
        return content.indexOf("<img") < content.indexOf(">Gift</a>")
          ? "icon first"
          : "text first";
      };
      expect(order("right")).toBe("icon first");
      expect(order("bottom")).toBe("icon first");
      expect(order("left")).toBe("text first");
      expect(order("top")).toBe("text first");

      // top and bottom stack the text on its own row.
      const rows = (textPosition: string) =>
        html(
          iconsModule([{ ...gift, text: "Gift", textPosition }]),
        ).content.split("<tr>").length - 1;
      expect(rows("bottom")).toBe(rows("right") + 1);
      expect(rows("top")).toBe(rows("left") + 1);
    });

    it("rebuilds a row of icons with the items spacing between them", () => {
      const { content } = html(
        iconsModule(
          [
            { ...gift, image: "https://example.com/a.png", alt: "A" },
            { ...gift, image: "https://example.com/b.png", alt: "B" },
            { ...gift, image: "https://example.com/c.png", alt: "C" },
          ],
          {
            computedStyle: {
              iconHeight: "64px",
              itemsSpacing: "15px",
            },
          },
        ),
      );
      const srcs = [...content.matchAll(/<img src="([^"]+)"/g)].map(
        (m) => m[1],
      );
      expect(srcs).toEqual([
        "https://example.com/a.png",
        "https://example.com/b.png",
        "https://example.com/c.png",
      ]);
      expect(content.match(/height="64"/g)).toHaveLength(3);
      expect(content.match(/padding-left: 15px/g)).toHaveLength(2);
    });

    // `itemsSpacing` is the current key and `itemSpacing` the legacy one.
    it("keeps an explicit 0px items spacing over the legacy key", () => {
      const row = (computedStyle: Record<string, string>) =>
        html(
          iconsModule(
            [
              { ...gift, image: "https://example.com/a.png", alt: "A" },
              { ...gift, image: "https://example.com/b.png", alt: "B" },
            ],
            { computedStyle },
          ),
        ).content;
      const zero = row({ itemsSpacing: "0px", itemSpacing: "10px" });
      expect(zero).not.toContain("padding-left:");
      expect(zero.match(/<img /g)).toHaveLength(2);
      expect(
        row({ itemSpacing: "10px" }).match(/padding-left: 10px/g),
      ).toHaveLength(1);
      expect(
        row({ itemsSpacing: "15px", itemSpacing: "10px" }).match(
          /padding-left: 15px/g,
        ),
      ).toHaveLength(1);
    });

    it("sizes an icon by height alone when its file size is unknown", () => {
      const { content } = html(
        iconsModule([{ image: "https://example.com/x.png", alt: "X" }]),
      );
      expect(content).toContain(
        '<img src="https://example.com/x.png" alt="X" height="32" style="display: block; height: 32px; border: 0;">',
      );
    });

    it("escapes what it writes into the HTML", () => {
      const { content } = html(
        iconsModule([
          {
            ...gift,
            alt: 'Say "hi"',
            href: "https://example.com/?a=1&b=2",
            text: "<b>Bold</b> & co",
          },
        ]),
      );
      expect(content).toContain('alt="Say &quot;hi&quot;"');
      expect(content).toContain('href="https://example.com/?a=1&amp;b=2"');
      expect(content).toContain("&lt;b&gt;Bold&lt;/b&gt; &amp; co");
      expect(content).not.toContain("<b>");
    });

    it("escapes quotes in icon text styles and leaves an existing entity", () => {
      const { content } = html(
        iconsModule([{ ...gift, text: "Gift", textPosition: "right" }], {
          style: {
            color: "red&amp;",
            "font-family": "'Evil\"X', sans-serif",
            "font-weight": 'bold" onmouseover="x',
            "font-size": "15px",
            "text-align": "left",
          },
        }),
      );
      const textCell =
        [...content.matchAll(/<td\b[^>]*>/g)].find((match) =>
          match[0].includes("font-family"),
        )?.[0] ?? "";
      expect(expectClosedStyle(textCell, "td", { escapedQuote: false })).toBe(
        "vertical-align: middle; color: red&amp;; font-family: 'Evil\\22 X', sans-serif; font-size: 15px;",
      );
      expect(findStyleAttr(textCell)?.value).toBe(
        "vertical-align: middle; color: red&; font-family: 'Evil\\22 X', sans-serif; font-size: 15px;",
      );
      expect(content).not.toContain("onmouseover");
      expect(content).not.toContain("&amp;amp;");
      expect(content).toContain(
        'style="color: red&amp;; text-decoration: none;"',
      );
    });

    it("keeps a CSS font-weight in icon text styles and drops any other", () => {
      const cell = (weight: string): string => {
        const { content } = html(
          iconsModule([{ ...gift, text: "Gift", textPosition: "right" }], {
            style: { "font-weight": weight, "font-size": "15px" },
          }),
        );
        return (
          [...content.matchAll(/<td\b[^>]*>/g)].find((match) =>
            match[0].includes("font-size"),
          )?.[0] ?? ""
        );
      };
      expect(findStyleAttr(cell(" 700 "))?.value).toBe(
        "vertical-align: middle; font-size: 15px; font-weight: 700;",
      );
      expect(findStyleAttr(cell("heavy"))?.value).toBe(
        "vertical-align: middle; font-size: 15px;",
      );
    });

    it("drops a quote in an icon width, padding or gap and escapes the title", () => {
      const attack = '10px" onmouseover="x';
      const { content } = html(
        iconsModule(
          [
            {
              ...gift,
              text: "Gift",
              width: attack,
              height: attack,
              title: 't" onmouseover="x',
            },
            { ...gift, image: "https://example.com/b.png", alt: "B" },
          ],
          {
            computedStyle: {
              iconHeight: attack,
              itemsSpacing: attack,
              iconSpacing: {
                "padding-top": attack,
                "padding-right": "6px",
                "padding-bottom": "5px",
                "padding-left": "5px",
              },
            } as unknown as Record<string, string>,
          },
        ),
      );
      expect(content).not.toContain('" onmouseover=');
      expect(content).toContain('title="t&quot; onmouseover=&quot;x"');
      expect(content).toContain(' width="10"');
      expect(content).toContain(' height="10"');
      expect(content).toContain(
        'style="display: block; width: 10px; height: 10px; border: 0;"',
      );
      expect(content).toContain(
        'style="padding: 10px 6px 5px 5px; vertical-align: middle;"',
      );
      expect(content).toContain(
        'style="padding-left: 10px; vertical-align: middle;"',
      );
      const titleTag = firstOpenTag(content, "img");
      expect(
        attributesOf(titleTag).some((attr) => attr.name === "onmouseover"),
      ).toBe(false);
      expect(
        attributesOf(titleTag).filter((attr) => attr.name === "style"),
      ).toHaveLength(1);
    });

    it("keeps an encoded quote inside icon attributes and decodes one in the text", () => {
      const { content } = html(
        iconsModule([
          {
            ...gift,
            href: "https://example.com/{% if a == &#39;x&#39; &gt; 1 %}{{ d(&quot;e&quot;) }}",
            alt: "{{ b&#34;c&#x22; }}",
            title: "{{ a(&quot;x&quot;) onmouseover=&quot;y&quot; }}",
            target: "{{ t&#39; }}",
            text: "{% if a == &#39;x&#39; &gt; 1 %}{{ say &quot;hi&quot; }}",
            textPosition: "right",
          },
        ]),
      );

      expect(content).toContain(
        "href=\"https://example.com/{% if a == 'x' > 1 %}{{ d(&quot;e&quot;) }}\"",
      );
      expect(content).toContain('alt="{{ b&quot;c&quot; }}"');
      expect(content).toContain(
        'title="{{ a(&quot;x&quot;) onmouseover=&quot;y&quot; }}"',
      );
      expect(content).toContain('target="{{ t\' }}"');
      expect(content).toContain("{% if a == 'x' > 1 %}{{ say \"hi\" }}");
      expect(content).not.toContain('" onmouseover=');

      const img = attributesOf(firstOpenTag(content, "img"));
      expect(img.filter((attr) => attr.name === "title")).toHaveLength(1);
      expect(img.filter((attr) => attr.name === "alt")).toHaveLength(1);
      expect(img.filter((attr) => attr.name === "src")).toHaveLength(1);
      expect(img.some((attr) => attr.name === "onmouseover")).toBe(false);
      const anchor = attributesOf(firstOpenTag(content, "a"));
      expect(anchor.filter((attr) => attr.name === "href")).toHaveLength(1);
      expect(anchor.some((attr) => attr.name === "onmouseover")).toBe(false);
    });

    it("decodes icon link token operators while escaping plain ampersands", () => {
      const { content } = html(
        iconsModule([
          {
            ...gift,
            text: "Gift",
            href: "https://example.com/?plain=1&raw=2&q={{ q &amp; r }}&cmp={{ a &lt; b }}",
          },
        ]),
      );
      expect(content).toContain(
        'href="https://example.com/?plain=1&amp;raw=2&amp;q={{ q & r }}&amp;cmp={{ a < b }}"',
      );
    });

    it("decodes icon image attribute tokens without opening a quoted attribute", () => {
      const { content } = html(
        iconsModule([
          {
            ...gift,
            text: "Gift",
            image: "https://example.com/{{ a &lt; b }}.png",
            alt: "{{ a &amp; b }}",
            title: "{{ a &lt; b &gt; c }}",
            target: "{{ open(&quot;x&quot;) }}",
          },
        ]),
      );
      expect(content).toContain('src="https://example.com/{{ a < b }}.png"');
      expect(content).toContain('alt="{{ a & b }}"');
      expect(content).toContain('title="{{ a < b > c }}"');
      expect(content).toContain('target="{{ open(&quot;x&quot;) }}"');
    });

    it("keeps decoded merge-token angle brackets literal in icon labels", () => {
      const { content } = html(
        iconsModule([{ ...gift, text: "{{ '&lt;em&gt;' }}" }]),
      );
      expect(content).toContain("{{ '<em>' }}");
    });

    it("rebuilds an item without an image as its text alone", () => {
      const { content } = html(
        iconsModule([{ text: "Call us", textPosition: "right", href: "" }]),
      );
      expect(content).not.toContain("<img");
      expect(content).toContain(">Call us</td>");
    });

    // The table is markup the importer writes, and an HTML block is rendered
    // unsanitized, so an unsafe URL must never reach it.
    it("drops an unsafe icon link or image and says so", () => {
      const warnings: string[] = [];
      const { block } = convertModule(
        iconsModule([
          {
            ...gift,
            href: "javascript:alert(1)",
            text: "Free gift",
          },
          {
            ...gift,
            image: "javascript:alert(2)",
            href: "data:text/html,<b>x</b>",
          },
        ]),
        warnings,
        { columnWidth: 600 },
      );
      if (block.type !== "html") throw new Error("expected an html block");
      expect(block.content).not.toMatch(/javascript:|data:/);
      expect(block.content).not.toContain("<a ");
      expect(block.content).toContain(">Free gift</td>");
      expect(block.content.match(/<img /g)).toHaveLength(1);
      expect(warnings).toEqual([
        'Dropped the unsafe link "javascript:alert(1)" on an Icons item.',
        'Dropped the unsafe image "javascript:alert(2)" on an Icons item.',
        'Dropped the unsafe link "data:text/html,<b>x</b>" on an Icons item.',
      ]);
    });

    it("drops an unsafe link on a lone icon imported as an image", () => {
      const warnings: string[] = [];
      const { block } = convertModule(
        iconsModule([{ ...gift, href: " JavaScript:alert(1)" }]),
        warnings,
        { columnWidth: 600 },
      );
      expect(block.type === "image" && block.linkUrl).toBeUndefined();
      expect(warnings).toEqual([
        'Dropped the unsafe link " JavaScript:alert(1)" on an Icons item.',
      ]);
    });

    it("keeps safe and relative icon links", () => {
      for (const href of [
        "https://example.com",
        "mailto:hi@example.com",
        "/offers",
      ]) {
        const warnings: string[] = [];
        const { block } = convertModule(
          iconsModule([{ ...gift, href }]),
          warnings,
          {
            columnWidth: 600,
          },
        );
        expect([block.type === "image" && block.linkUrl, warnings]).toEqual([
          href,
          [],
        ]);
      }
    });

    it("links nothing when the icon has no href", () => {
      const { content } = html(
        iconsModule([{ ...gift, href: "", text: "Plain" }]),
      );
      expect(content).not.toContain("<a ");
      expect(content).toContain(">Plain</td>");
    });
  });

  // An addon keeps the payload of the module it stands in for, so it converts
  // as that module (#1071).
  describe("addon", () => {
    const ADDON = "mailup-bee-newsletter-modules-addon";

    // The shape of a GIPHY addon in a real export.
    it("converts an addon carrying an image as an image", () => {
      const { block, entry } = convertModule(
        makeModule(ADDON, {
          image: {
            alt: "Image",
            src: "https://media.giphy.com/cat.gif",
            href: "",
            url: "https://giphy.com/gifs/cat",
            width: "480px",
            height: "480px",
          } as BeeFreeeImageContent,
          style: { width: "100%" },
          computedStyle: { class: "center fixedwidth", width: "354.75px" },
        }),
        [],
        { columnWidth: 600 },
      );
      expect(block.type).toBe("image");
      if (block.type !== "image") return;
      expect([block.src, block.width, block.align]).toEqual([
        "https://media.giphy.com/cat.gif",
        355,
        "center",
      ]);
      // `url` is the GIF's page on giphy.com, not a link the author set.
      expect(block.linkUrl).toBeUndefined();
      expect(entry).toEqual({
        beeFreeModuleType: ADDON,
        templaticalBlockType: "image",
        status: "converted",
      });
    });

    it("reads a numeric computed width on an image addon", () => {
      const { block } = convertModule(
        makeModule(ADDON, {
          image: { src: "https://example.com/sticker.gif" },
          computedStyle: { class: "center fixedwidth", width: 256 },
          style: { width: "100%" },
        }),
        [],
        { columnWidth: 600 },
      );
      expect(block.type === "image" && block.width).toBe(256);
    });

    it("converts an addon carrying HTML as an HTML block", () => {
      const { block, entry } = convertModule(
        makeModule(ADDON, { html: { html: "<p>Countdown</p>" } }),
        [],
      );
      expect(block.type === "html" && block.content).toBe("<p>Countdown</p>");
      expect(entry.status).toBe("converted");
    });

    it("converts an addon carrying text, a button or icons as that module", () => {
      const typeOf = (descriptor: BeeFreeeModule["descriptor"]) =>
        convertModule(makeModule(ADDON, descriptor), [], { columnWidth: 600 })
          .block.type;
      expect(typeOf({ paragraph: { html: "<p>Hi</p>" } })).toBe("paragraph");
      expect(typeOf({ heading: { title: "h2", text: "Hi" } })).toBe("title");
      expect(typeOf({ button: { label: "Go" } })).toBe("button");
      expect(
        typeOf({
          iconsList: {
            icons: [
              {
                image: "https://example.com/i.png",
                width: "8px",
                height: "8px",
              },
            ],
          },
          computedStyle: { iconHeight: "16px" },
        }),
      ).toBe("image");
    });

    it("converts an addon carrying menu items as a menu", () => {
      const { block } = convertModule(
        makeModule(ADDON, {
          menuItemsList: {
            items: [{ text: "Home", link: { href: "https://x.test" } }],
          },
        }),
        [],
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.items.map((item) => item.text)).toEqual(["Home"]);
    });

    it("falls back to an HTML comment for an addon with nothing to read", () => {
      const { block, entry } = convertModule(makeModule(ADDON, {}), []);
      expect(block.type === "html" && block.content).toBe(
        `<!-- Unsupported Beefree module: ${ADDON} -->`,
      );
      expect(entry).toEqual({
        beeFreeModuleType: ADDON,
        templaticalBlockType: "html",
        status: "html-fallback",
        note: "The addon carries no content Templatical reads; converted to an HTML block.",
      });
    });
  });

  describe("spacer", () => {
    const SPACER = "mailup-bee-newsletter-modules-spacer";

    function spacer(
      style?: Record<string, string>,
    ): ReturnType<typeof convertModule> {
      return convertModule(
        makeModule(SPACER, style ? { spacer: { style } } : {}),
        [],
      );
    }

    function spacerHeight(style?: Record<string, string>): number {
      const { block } = spacer(style);
      if (block.type !== "spacer") throw new Error("expected a spacer");
      return block.height;
    }

    it("keeps the height Beefree states", () => {
      const { block, entry } = spacer({ height: "40px" });
      expect(block.type === "spacer" && block.height).toBe(40);
      expect(entry).toEqual({
        beeFreeModuleType: SPACER,
        templaticalBlockType: "spacer",
        status: "converted",
      });
      expect(spacerHeight({ height: "12.6px" })).toBe(13);
    });

    // Beefree draws a spacer it has no height for at its 60px default.
    it("uses Beefree's 60px default when the height is absent or unreadable", () => {
      expect(spacerHeight()).toBe(60);
      expect(spacerHeight({})).toBe(60);
      expect(spacerHeight({ height: "" })).toBe(60);
      expect(spacerHeight({ height: "auto" })).toBe(60);
      expect(spacerHeight({ height: "40" })).toBe(60);
      expect(spacerHeight({ height: "-10px" })).toBe(60);
    });

    it("skips a spacer that is 0px tall", () => {
      for (const height of ["0px", "0", "0.0px"]) {
        expect(
          skippedModuleEntry(
            makeModule(SPACER, { spacer: { style: { height } } }),
          ),
        ).toEqual({
          beeFreeModuleType: SPACER,
          templaticalBlockType: null,
          status: "skipped",
          note: "The spacer is 0px tall.",
        });
      }
    });

    it("does not skip a spacer with a height or Beefree's default", () => {
      expect(
        skippedModuleEntry(
          makeModule(SPACER, { spacer: { style: { height: "1px" } } }),
        ),
      ).toBeUndefined();
      expect(skippedModuleEntry(makeModule(SPACER, {}))).toBeUndefined();
    });
  });

  describe("social", () => {
    it("keeps a mail icon's scheme prefix before its href", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "others",
                name: "E-Mail",
                image: {
                  href: "https://www.maxgoelitz.com/en/mailing-list/",
                  prefix: "mailto:",
                },
              },
            ],
          },
        }),
        [],
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons[0].url).toBe(
        "mailto:https://www.maxgoelitz.com/en/mailing-list/",
      );
    });

    it("keeps a custom Xing upload as a custom icon with its own image", () => {
      const warnings: string[] = [];
      const { block, extras, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "custom",
                name: "adcce536-5143-4d1b-99fe-8a09dd82d583",
                image: {
                  alt: "Xing",
                  href: "https://www.xing.com/pages/sonepardeutschland",
                  src: "https://core-beefree.s3.amazonaws.com/images/1eeabd3c-0ab0-6baa-8973-5b41c5e4a053/xing.png",
                  width: 64,
                  height: 64,
                },
              },
            ],
          },
        }),
        warnings,
      );

      expect(extras ?? []).toEqual([]);
      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "custom",
          imageUrl:
            "https://core-beefree.s3.amazonaws.com/images/1eeabd3c-0ab0-6baa-8973-5b41c5e4a053/xing.png",
          url: "https://www.xing.com/pages/sonepardeutschland",
          alt: "Xing",
        }),
      ]);
      expect(warnings).toEqual([]);
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("keeps a custom icon before a following YouTube icon in one row", () => {
      const warnings: string[] = [];
      const { block, extras } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "custom",
                name: "custom-xing",
                image: {
                  alt: "Xing",
                  href: "https://www.xing.com/pages/example",
                  src: "https://cdn.example.com/xing.png",
                },
              },
              {
                name: "youtube",
                image: { href: "https://www.youtube.com/channel/example" },
              },
            ],
          },
        }),
        warnings,
      );

      expect(extras ?? []).toEqual([]);
      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons.map((icon) => [icon.platform, icon.url])).toEqual([
        ["custom", "https://www.xing.com/pages/example"],
        ["youtube", "https://www.youtube.com/channel/example"],
      ]);
      expect(block.icons[0]).toMatchObject({
        imageUrl: "https://cdn.example.com/xing.png",
        alt: "Xing",
      });
      expect(warnings).toEqual([]);
    });

    it("keeps a custom icon between recognised networks in one row", () => {
      const warnings: string[] = [];
      const { block, extras } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                name: "facebook",
                image: { href: "https://facebook.com/page" },
              },
              {
                type: "custom",
                name: "custom-xing",
                image: {
                  alt: "Xing",
                  href: "https://www.xing.com/pages/example",
                  src: "https://cdn.example.com/xing.png",
                },
              },
              {
                name: "linkedin",
                image: { href: "https://linkedin.com/company/example" },
              },
              {
                name: "instagram",
                image: { href: "https://instagram.com/example" },
              },
            ],
          },
        }),
        warnings,
      );

      expect(extras ?? []).toEqual([]);
      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons.map(({ platform }) => platform)).toEqual([
        "facebook",
        "custom",
        "linkedin",
        "instagram",
      ]);
      expect(block.icons[1]).toMatchObject({
        imageUrl: "https://cdn.example.com/xing.png",
        url: "https://www.xing.com/pages/example",
        alt: "Xing",
      });
      expect(warnings).toEqual([]);
    });

    it("keeps an unknown network before a following Facebook icon", () => {
      const warnings: string[] = [];
      const { block, extras } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                name: "myspace",
                image: {
                  alt: "Myspace",
                  href: "https://myspace.com/band",
                  src: "https://cdn.example.com/myspace.png",
                },
              },
              {
                name: "facebook",
                image: { href: "https://facebook.com/page" },
              },
            ],
          },
        }),
        warnings,
      );

      expect(extras ?? []).toEqual([]);
      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "custom",
          imageUrl: "https://cdn.example.com/myspace.png",
          url: "https://myspace.com/band",
          alt: "Myspace",
        }),
        expect.objectContaining({
          platform: "facebook",
          url: "https://facebook.com/page",
        }),
      ]);
      expect(warnings).toEqual([]);
    });

    it("keeps an icon with no link in the row as a website icon", () => {
      const warnings: string[] = [];
      const { block, extras } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                name: "facebook",
                image: { href: "https://facebook.com/page" },
              },
              { name: "myspace", image: { alt: "Myspace" } },
              {
                name: "linkedin",
                image: { href: "https://linkedin.com/company/x" },
              },
            ],
          },
        }),
        warnings,
      );

      expect(extras ?? []).toEqual([]);
      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons.map((icon) => [icon.platform, icon.url])).toEqual([
        ["facebook", "https://facebook.com/page"],
        ["website", "#"],
        ["linkedin", "https://linkedin.com/company/x"],
      ]);
      expect(warnings).toEqual([
        "Custom icon Myspace has no image file; imported as the generic website icon.",
      ]);
    });

    it("maps known platform names to SocialPlatform values", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-social", {
        iconsList: {
          icons: [
            {
              name: "facebook",
              image: { href: "https://facebook.com/page" },
            },
            {
              name: "twitter",
              image: { href: "https://twitter.com/user" },
            },
            {
              id: "instagram",
              image: { href: "https://instagram.com/user" },
            },
          ],
        },
      });

      const { block } = convertModule(mod, warnings);

      expect(block.type).toBe("social");
      if (block.type === "social") {
        expect(block.icons).toHaveLength(3);
        expect(block.icons[0].platform).toBe("facebook");
        expect(block.icons[0].url).toBe("https://facebook.com/page");
        expect(block.icons[1].platform).toBe("twitter");
        expect(block.icons[2].platform).toBe("instagram");
      }
      expect(warnings).toHaveLength(0);
    });

    it("reads the network from the name when the id is a UUID", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-social", {
        iconsList: {
          icons: [
            {
              id: "f232c9a3-1c03-4a9f-abf7-93fae3155a76",
              name: "youtube",
              image: {
                href: "https://www.youtube.com/channel/example",
                alt: "YouTube",
              },
            },
            {
              id: "38683686-a77e-4696-9706-505089c77e03",
              name: "E-Mail",
              image: { href: "https://example.com/contact", alt: "E-Mail" },
            },
            {
              id: "",
              name: "linkedin",
              image: { href: "https://www.linkedin.com/company/example" },
            },
          ],
        },
      });

      const { block } = convertModule(mod, warnings);

      expect(block.type).toBe("social");
      if (block.type === "social") {
        expect(block.icons.map((icon) => icon.platform)).toEqual([
          "youtube",
          "email",
          "linkedin",
        ]);
        expect(block.icons[0].url).toBe(
          "https://www.youtube.com/channel/example",
        );
      }
      expect(warnings).toHaveLength(0);
    });

    it("drops a rejected scheme on a recognised network and keeps a safe link", () => {
      const icon = (
        href: string,
      ): BeeFreeeModule["descriptor"]["iconsList"] => ({
        icons: [
          {
            id: "f232c9a3-1c03-4a9f-abf7-93fae3155a76",
            name: "youtube",
            image: { href, alt: "YouTube" },
          },
        ],
      });
      const rejected: string[] = [];
      const { block: unsafe } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: icon("javascript:alert(1)"),
        }),
        rejected,
      );
      expect(unsafe.type).toBe("social");
      if (unsafe.type !== "social") return;
      expect(unsafe.icons).toHaveLength(1);
      expect(unsafe.icons[0].platform).toBe("youtube");
      expect(unsafe.icons[0].url).toBe("#");
      expect(rejected).toEqual([
        'Dropped the unsafe link "javascript:alert(1)" on a social icon.',
      ]);

      const kept: string[] = [];
      const { block: safe } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: icon("https://www.youtube.com/channel/example"),
        }),
        kept,
      );
      expect(safe.type).toBe("social");
      if (safe.type !== "social") return;
      expect(safe.icons[0].url).toBe("https://www.youtube.com/channel/example");
      expect(kept).toEqual([]);
    });

    it("drops a rejected scheme on an unknown network's image and link", () => {
      const warnings: string[] = [];
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                name: "myspace",
                image: {
                  alt: "Myspace",
                  href: "javascript:alert(1)",
                  src: "javascript:alert(2)",
                },
              },
            ],
          },
        }),
        warnings,
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons.map((icon) => [icon.platform, icon.url])).toEqual([
        ["website", "#"],
      ]);
      expect(JSON.stringify(block)).not.toMatch(/javascript:/);
      expect(warnings).toEqual([
        'Dropped the unsafe link "javascript:alert(1)" on a social icon.',
        'Dropped the unsafe image "javascript:alert(2)" on a social icon.',
        "Custom icon Myspace has no image file; imported as the generic website icon.",
      ]);
    });

    it("reads the network from the link host when the name is a UUID", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-social", {
        iconsList: {
          icons: [
            {
              id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
              name: "bbbbbbbb-cccc-dddd-eeee-ffffffffffff",
              image: {
                href: "https://www.youtube.com/user/example",
                alt: "Channel",
              },
            },
          ],
        },
      });

      const { block } = convertModule(mod, warnings);

      expect(block.type).toBe("social");
      if (block.type === "social") {
        expect(block.icons).toHaveLength(1);
        expect(block.icons[0].platform).toBe("youtube");
      }
      expect(warnings).toHaveLength(0);
    });

    it("maps Xing from the id, name, alt, title, or a xing.com host", () => {
      const platformsOf = (
        fields: Record<string, unknown>,
        image: Record<string, unknown>,
      ) => {
        const warnings: string[] = [];
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-social", {
            iconsList: { icons: [{ ...fields, image }] },
          }),
          warnings,
        );
        if (block.type !== "social") return { icons: [], warnings };
        return { icons: block.icons, warnings };
      };

      const mapped = (
        fields: Record<string, unknown>,
        image: Record<string, unknown>,
      ) => {
        const result = platformsOf(fields, image);
        expect(result.warnings).toEqual([]);
        expect(result.icons).toHaveLength(1);
        return result.icons[0];
      };

      expect(
        mapped({ id: "xing" }, { href: "https://example.com/profile" })
          .platform,
      ).toBe("xing");
      const named = mapped(
        { name: "Xing" },
        { href: "https://example.com/profile" },
      );
      expect(named.platform).toBe("xing");
      expect(named.url).toBe("https://example.com/profile");
      expect(
        mapped(
          { id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" },
          { alt: "XING", href: "https://example.com/profile" },
        ).platform,
      ).toBe("xing");
      expect(
        mapped(
          { id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" },
          { title: "Xing", href: "https://example.com/profile" },
        ).platform,
      ).toBe("xing");
      expect(
        mapped(
          {
            id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
            name: "bbbbbbbb-cccc-dddd-eeee-ffffffffffff",
          },
          { href: "https://www.xing.com/pages/example" },
        ),
      ).toEqual(
        expect.objectContaining({
          platform: "xing",
          url: "https://www.xing.com/pages/example",
        }),
      );
      expect(
        mapped(
          { id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" },
          { href: "https://profile.xing.com/example" },
        ).platform,
      ).toBe("xing");

      for (const href of [
        "https://notxing.com/pages/example",
        "https://evil.example/xing.com",
        "https://xing.com.evil.example/pages",
      ]) {
        expect(
          platformsOf(
            { id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" },
            { alt: "Channel", href },
          ).icons.map((icon) => icon.platform),
        ).not.toContain("xing");
      }
    });

    it("keeps an unknown network in the social row and notes it", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-social", {
        style: { "text-align": "center" },
        computedStyle: { iconsDefaultWidth: 32 },
        iconsList: {
          icons: [
            {
              id: "facebook",
              name: "Facebook",
              image: { href: "https://facebook.com/page" },
            },
            {
              name: "adcce536-5143-4d1b-99fe-8a09dd82d583",
              image: {
                alt: "Vimeo",
                href: "https://vimeo.com/example",
                src: "https://cdn.example.com/vimeo.png",
                target: "_blank",
                width: 64,
                height: 64,
              },
            },
          ],
        },
      });

      const { block, extras, entry } = convertModule(mod, warnings);

      expect(extras ?? []).toEqual([]);
      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "facebook",
          url: "https://facebook.com/page",
        }),
        expect.objectContaining({
          platform: "custom",
          imageUrl: "https://cdn.example.com/vimeo.png",
          url: "https://vimeo.com/example",
          alt: "Vimeo",
        }),
      ]);
      expect(block.align).toBe("center");
      expect(warnings).toEqual([]);
      expect(entry.note).toBeUndefined();
      expect(entry.status).toBe("converted");
    });

    it("imports a social module of only unknown icons as one row", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-social", {
        iconsList: {
          icons: [
            {
              name: "myspace",
              image: { href: "https://myspace.com/band", alt: "Myspace" },
            },
          ],
        },
      });

      const { block, extras } = convertModule(mod, warnings);

      expect(extras ?? []).toEqual([]);
      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons.map((icon) => [icon.platform, icon.url])).toEqual([
        ["website", "https://myspace.com/band"],
      ]);
      expect(warnings).toEqual([
        "Custom icon Myspace has no image file; imported as the generic website icon.",
      ]);
    });

    it("keeps an encoded quote in an unknown network's link and decodes the label", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                name: "myspace",
                image: {
                  alt: "{% if a == &#39;x&#39; %}{{ n&quot; }}",
                  href: "https://example.com/{% if a == &#39;x&#39; &gt; 1 %}{{ id(&quot;a&quot;) }}",
                },
              },
            ],
          },
        }),
        [],
      );
      expect(block.type).toBe("social");
      if (block.type !== "social") throw new Error("expected social");
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "website",
          url: "https://example.com/{% if a == 'x' > 1 %}{{ id(\"a\") }}",
        }),
      ]);
      expect(JSON.stringify(block)).not.toContain("onmouseover");
    });

    it("creates default block when no iconsList", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-social", {});

      const { block } = convertModule(mod, warnings);

      expect(block.type).toBe("social");
      if (block.type === "social") {
        expect(block.icons).toHaveLength(0);
      }
    });

    it("maps alignment, per-icon padding and icon width", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          style: { "text-align": "left" },
          computedStyle: {
            iconsDefaultWidth: 24,
            padding: "0 2.5px 0 2.5px",
          },
          iconsList: {
            icons: [
              {
                id: "facebook",
                image: { href: "https://facebook.com/page" },
              },
              {
                id: "instagram",
                image: { href: "https://instagram.com/user" },
              },
            ],
          },
        }),
        [],
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.align).toBe("left");
      // 2.5px on each side: the gap between icons is the two paddings.
      expect(block.spacing).toBe(5);
      expect(block.iconSize).toBe("small");
      expect(block.iconStyle).toBe("solid");
      expect(block.iconTone).toBeUndefined();
    });

    it("maps a circle dark-gray icon set to circle icons in the dark tone", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          style: { "text-align": "center" },
          computedStyle: { iconsDefaultWidth: 48, padding: "0 5px 0 5px" },
          iconsList: {
            icons: [
              {
                id: "facebook",
                image: {
                  href: "https://facebook.com/page",
                  src: "https://cdn.example.com/social-networks-icon-sets/circle-dark-gray/facebook.png",
                },
              },
            ],
          },
        }),
        [],
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.iconStyle).toBe("circle");
      expect(block.iconTone).toBe("dark");
      expect(block.iconSize).toBe("large");
      expect(block.spacing).toBe(10);
      expect(block.align).toBe("center");
    });

    it("leaves the default icon style when the set has no matching shape", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                id: "facebook",
                image: {
                  href: "https://facebook.com/page",
                  src: "https://cdn.example.com/social-networks-icon-sets/sparkle-neon/facebook.png",
                },
              },
            ],
          },
        }),
        [],
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.iconStyle).toBe("solid");
      expect(block.iconTone).toBeUndefined();
      expect(block.iconSize).toBe("medium");
      expect(block.spacing).toBe(10);
      expect(block.align).toBe("center");
    });

    it("keeps the default icon style when the set name has a malformed percent-escape", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                id: "facebook",
                image: {
                  href: "https://facebook.com/page",
                  src: "https://cdn.example.com/social-networks-icon-sets/circle%E0/facebook.png",
                },
              },
            ],
          },
        }),
        [],
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.iconStyle).toBe("solid");
      expect(block.iconTone).toBeUndefined();
    });

    it("names a generic icon from the title, then the alt, then the name", () => {
      const uuid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
      const { block, extras, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                image: {
                  title: "Artsy",
                  alt: "Custom",
                  href: "https://example.com/partner",
                },
              },
              { image: { alt: "Custom", href: "https://example.com/alt" } },
              { name: "myspace", image: { href: "https://myspace.example/u" } },
              { name: uuid, image: { href: "https://example.com/room" } },
              { image: { href: "https://example.com/plain" } },
            ],
          },
        }),
        [],
      );

      expect(extras ?? []).toEqual([]);
      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons.map((icon) => icon.platform)).toEqual([
        "website",
        "website",
        "website",
        "website",
        "website",
      ]);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        [
          "Custom icon Artsy has no image file; imported as the generic website icon.",
          "Custom icon Custom has no image file; imported as the generic website icon.",
          "Custom icon myspace has no image file; imported as the generic website icon.",
          `Custom icon ${uuid} has no image file; imported as the generic website icon.`,
          "Custom icon custom has no image file; imported as the generic website icon.",
        ].join(" "),
      );
    });

    it("keeps a Spotify icon-set icon as a custom icon", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                name: "spotify",
                image: {
                  alt: "Spotify",
                  href: "https://open.spotify.com/artist/example",
                  src: "https://cdn.example.com/social-networks-icon-sets/circle-color/spotify.png",
                },
              },
            ],
          },
        }),
        warnings,
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "custom",
          imageUrl:
            "https://cdn.example.com/social-networks-icon-sets/circle-color/spotify.png",
          url: "https://open.spotify.com/artist/example",
          alt: "Spotify",
        }),
      ]);
      expect(block.iconStyle).toBe("circle");
      expect(warnings).toEqual([]);
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("imports an imageless custom icon as a website icon", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "custom",
                image: {
                  title: "Artsy",
                  href: "https://www.artsy.net/partner",
                },
              },
            ],
          },
        }),
        warnings,
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "website",
          url: "https://www.artsy.net/partner",
        }),
      ]);
      expect(block.icons[0]).not.toHaveProperty("imageUrl");
      const note =
        "Custom icon Artsy has no image file; imported as the generic website icon.";
      expect(warnings).toEqual([note]);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(note);
    });

    it("imports an imageless custom icon named Xing as the xing icon", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "custom",
                name: "Xing",
                image: { href: "https://www.xing.com/pages/example" },
              },
            ],
          },
        }),
        warnings,
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "xing",
          url: "https://www.xing.com/pages/example",
        }),
      ]);
      const note =
        "Custom icon Xing has no image file; imported as the xing icon.";
      expect(warnings).toEqual([note]);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(note);
    });

    it("drops an unsafe custom image and falls back to a website icon", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "custom",
                image: {
                  title: "Artsy",
                  href: "https://www.artsy.net/partner",
                  src: "javascript:alert(1)",
                },
              },
            ],
          },
        }),
        warnings,
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "website",
          url: "https://www.artsy.net/partner",
        }),
      ]);
      expect(JSON.stringify(block)).not.toMatch(/javascript:/);
      const note =
        "Custom icon Artsy has no image file; imported as the generic website icon.";
      expect(warnings).toEqual([
        'Dropped the unsafe image "javascript:alert(1)" on a social icon.',
        note,
      ]);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(note);
    });

    it("keeps a mailto prefix on a custom icon", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "custom",
                image: {
                  alt: "Mail",
                  href: "partner@example.com",
                  prefix: "mailto:",
                  src: "https://cdn.example.com/mail.png",
                },
              },
            ],
          },
        }),
        [],
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "custom",
          imageUrl: "https://cdn.example.com/mail.png",
          url: "mailto:partner@example.com",
          alt: "Mail",
        }),
      ]);
    });

    it("keeps a tel prefix on a custom icon", () => {
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "custom",
                image: {
                  alt: "Phone",
                  href: "+4930123456",
                  prefix: "tel:",
                  src: "https://cdn.example.com/phone.png",
                },
              },
            ],
          },
        }),
        [],
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "custom",
          imageUrl: "https://cdn.example.com/phone.png",
          url: "tel:+4930123456",
          alt: "Phone",
        }),
      ]);
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("treats a whitespace-only href as a missing link on a custom icon", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "custom",
                image: {
                  alt: "Artsy",
                  href: "   ",
                  src: "https://cdn.example.com/artsy.png",
                },
              },
            ],
          },
        }),
        warnings,
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "custom",
          imageUrl: "https://cdn.example.com/artsy.png",
          url: "#",
          alt: "Artsy",
        }),
      ]);
      expect(warnings).toEqual([]);
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("treats a whitespace-only href as a missing link on a known network", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                name: "facebook",
                image: { href: "   " },
              },
            ],
          },
        }),
        warnings,
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "facebook",
          url: "#",
        }),
      ]);
      expect(block.icons[0]).not.toHaveProperty("imageUrl");
      expect(warnings).toEqual([]);
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("treats a whitespace-only custom image as no image file", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "custom",
                image: {
                  title: "Artsy",
                  href: "https://www.artsy.net/partner",
                  src: "   ",
                },
              },
            ],
          },
        }),
        warnings,
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons).toEqual([
        expect.objectContaining({
          platform: "website",
          url: "https://www.artsy.net/partner",
        }),
      ]);
      expect(block.icons[0]).not.toHaveProperty("imageUrl");
      const note =
        "Custom icon Artsy has no image file; imported as the generic website icon.";
      expect(warnings).toEqual([note]);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(note);
    });

    it("uses alt, then title, then name for a custom icon", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                type: "custom",
                name: "Name",
                image: {
                  alt: "Alt",
                  title: "Title",
                  href: "https://example.com/alt",
                  src: "https://cdn.example.com/alt.png",
                },
              },
              {
                type: "custom",
                name: "Name",
                image: {
                  alt: "  ",
                  title: "Title",
                  href: "https://example.com/title",
                  src: "https://cdn.example.com/title.png",
                },
              },
              {
                type: "custom",
                name: "Name",
                image: {
                  href: "https://example.com/name",
                  src: "https://cdn.example.com/name.png",
                },
              },
              {
                type: "custom",
                image: {
                  href: "https://example.com/none",
                  src: "https://cdn.example.com/{{ file|default(&quot;a&quot;) }}.png",
                },
              },
            ],
          },
        }),
        [],
      );

      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(block.icons[0]).toMatchObject({ alt: "Alt" });
      expect(block.icons[1]).toMatchObject({ alt: "Title" });
      expect(block.icons[2]).toMatchObject({ alt: "Name" });
      expect(block.icons[3]).not.toHaveProperty("alt");
      expect(block.icons[3]).toMatchObject({
        platform: "custom",
        imageUrl: 'https://cdn.example.com/{{ file|default("a") }}.png',
        url: "https://example.com/none",
      });
    });

    it("keeps a mixed module in source order in one social block", () => {
      const warnings: string[] = [];
      const { block, extras, entry } = convertModule(
        makeModule("mailup-bee-newsletter-modules-social", {
          iconsList: {
            icons: [
              {
                name: "facebook",
                image: { href: "https://facebook.com/page" },
              },
              {
                type: "custom",
                image: {
                  alt: "Artsy",
                  href: "https://www.artsy.net",
                  src: "https://cdn.example.com/artsy.png",
                },
              },
              {
                name: "spotify",
                image: {
                  href: "https://open.spotify.com/artist/example",
                  src: "https://cdn.example.com/spotify.png",
                },
              },
              {
                type: "custom",
                name: "Lobby",
                image: { href: "https://example.com/lobby" },
              },
            ],
          },
        }),
        warnings,
      );

      expect(extras ?? []).toEqual([]);
      expect(block.type).toBe("social");
      if (block.type !== "social") return;
      expect(
        block.icons.map((icon) =>
          icon.platform === "custom"
            ? [icon.platform, icon.url, icon.imageUrl]
            : [icon.platform, icon.url],
        ),
      ).toEqual([
        ["facebook", "https://facebook.com/page"],
        [
          "custom",
          "https://www.artsy.net",
          "https://cdn.example.com/artsy.png",
        ],
        [
          "custom",
          "https://open.spotify.com/artist/example",
          "https://cdn.example.com/spotify.png",
        ],
        ["website", "https://example.com/lobby"],
      ]);
      const note =
        "Custom icon Lobby has no image file; imported as the generic website icon.";
      expect(warnings).toEqual([note]);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(note);
    });
  });

  describe("heading edge cases", () => {
    it("falls back to level 2 for out-of-range heading level (h5)", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-heading", {
        heading: {
          title: "h5",
          text: "Small Title",
        },
      });

      const { block } = convertModule(mod, warnings);
      expect(block.type).toBe("title");
      if (block.type === "title") {
        expect(block.level).toBe(2);
      }
    });

    it("falls back to level 2 for non-heading tag", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-heading", {
        heading: {
          title: "span",
          text: "Not a heading tag",
        },
      });

      const { block } = convertModule(mod, warnings);
      expect(block.type).toBe("title");
      if (block.type === "title") {
        expect(block.level).toBe(2);
      }
    });
  });

  describe("video", () => {
    function video(
      fields: Record<string, unknown>,
      descriptor: Partial<BeeFreeeModule["descriptor"]> = {},
    ): BeeFreeeModule {
      return makeModule("mailup-bee-newsletter-modules-video", {
        video: {
          src: "https://www.youtube.com/watch?v=abcdefghijk",
          ...fields,
        },
        ...descriptor,
      } as BeeFreeeModule["descriptor"]);
    }

    it("converts video without video descriptor to empty video block", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-video", {
        style: {
          "padding-top": "10px",
          "padding-right": "10px",
          "padding-bottom": "10px",
          "padding-left": "10px",
        },
      });

      const { block } = convertModule(mod, warnings);
      expect(block.type).toBe("video");
      if (block.type === "video") {
        expect(block.url).toBe("");
      }
    });

    it("imports a real thumbnail-mode export", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(realVideo(), warnings, {
        columnWidth: 600,
      });

      if (block.type !== "video") throw new Error("expected a video");
      expect(block.url).toBe("https://www.youtube.com/watch?v=abcdefghijk");
      expect(block.thumbnailUrl).toBe(
        "https://img.youtube.com/vi/abcdefghijk/maxresdefault.jpg",
      );
      expect(block.alt).toBe("Product tour");
      expect(block.width).toBe("full");
      expect(block.height).toBeUndefined();
      expect(block.align).toBe("center");
      expect(block.styles.padding).toEqual({
        top: 10,
        right: 10,
        bottom: 10,
        left: 10,
      });
      expect(entry).toEqual({
        beeFreeModuleType: "mailup-bee-newsletter-modules-video",
        templaticalBlockType: "video",
        status: "converted",
      });
      expect(warnings).toEqual([]);
    });

    it("reads the alignment from computedStyle.class", () => {
      const left = convertModule(
        video({ mode: "thumbnail" }, { computedStyle: { class: "left" } }),
        [],
      ).block;
      const right = convertModule(
        video({ mode: "thumbnail" }, { computedStyle: { class: "right" } }),
        [],
      ).block;
      if (left.type !== "video" || right.type !== "video")
        throw new Error("expected videos");
      expect(left.align).toBe("left");
      expect(right.align).toBe("right");
    });

    it("keeps a px width under the room and fills it at the room", () => {
      // 600px column less 10px padding each side leaves 580px.
      const at = (width: string) =>
        convertModule(
          video(
            { mode: "thumbnail" },
            {
              style: { width, "padding-left": "10px", "padding-right": "10px" },
              computedStyle: { class: "center", width },
            },
          ),
          [],
          { columnWidth: 600 },
        );

      const under = at("579px");
      const room = at("580px");
      if (under.block.type !== "video" || room.block.type !== "video")
        throw new Error("expected videos");
      expect(under.block.width).toBe(579);
      expect(room.block.width).toBe("full");
      expect(under.entry.status).toBe("converted");
    });

    it("reads style.width when computedStyle has no width", () => {
      const { block } = convertModule(
        video({ mode: "thumbnail" }, { style: { width: "300px" } }),
        [],
        { columnWidth: 600 },
      );
      if (block.type !== "video") throw new Error("expected a video");
      expect(block.width).toBe(300);
    });

    it("converts a percentage under 100% to px of the room, approximated", () => {
      const { block, entry } = convertModule(
        video(
          { mode: "thumbnail" },
          {
            style: {
              width: "50%",
              "padding-left": "10px",
              "padding-right": "10px",
            },
            computedStyle: { class: "center", width: "50%" },
          },
        ),
        [],
        { columnWidth: 600 },
      );
      if (block.type !== "video") throw new Error("expected a video");
      expect(block.width).toBe(290);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe("Video width 50% was converted to 290px.");
    });

    it("fills the column for a percentage when the column width is unknown", () => {
      const { block, entry } = convertModule(
        video(
          { mode: "thumbnail" },
          { computedStyle: { class: "center", width: "50%" } },
        ),
        [],
      );
      if (block.type !== "video") throw new Error("expected a video");
      expect(block.width).toBe("full");
      expect(entry.note).toBe("Video width 50% was converted to full width.");
    });

    it("fills the column when the width is missing or unreadable", () => {
      const missing = convertModule(video({ mode: "thumbnail" }), [], {
        columnWidth: 600,
      });
      const unreadable = convertModule(
        video({ mode: "thumbnail" }, { style: { width: "auto" } }),
        [],
        { columnWidth: 600 },
      );
      if (missing.block.type !== "video" || unreadable.block.type !== "video")
        throw new Error("expected videos");
      expect(missing.block.width).toBe("full");
      expect(unreadable.block.width).toBe("full");
      expect(missing.entry.status).toBe("converted");
      expect(unreadable.entry.status).toBe("converted");
    });

    it.each(["embedded", "custom"])(
      "approximates a %s-mode video, which carries no thumbnail",
      (mode) => {
        const warnings: string[] = [];
        const { block, entry } = convertModule(
          video({ mode, controls: true, loop: false }),
          warnings,
        );
        if (block.type !== "video") throw new Error("expected a video");
        expect(block.thumbnailUrl).toBe("");
        expect(entry.status).toBe("approximated");
        expect(entry.note).toBe(
          `Beefree plays a ${mode} video in place; Templatical links a thumbnail of it.`,
        );
        expect(warnings).toEqual([]);
      },
    );

    it("warns when a video with no thumbnail is not on YouTube or Vimeo", () => {
      const warnings: string[] = [];
      const { entry } = convertModule(
        video({ src: "https://example.com/clip.mp4", mode: "custom" }),
        warnings,
      );
      expect(entry.status).toBe("approximated");
      expect(warnings).toEqual([
        'Video "https://example.com/clip.mp4" has no thumbnail, and Templatical derives one only for YouTube and Vimeo links, so it renders nothing until a thumbnail is set.',
      ]);
    });

    it("does not warn for a Vimeo link with no thumbnail", () => {
      const warnings: string[] = [];
      convertModule(
        video({ src: "https://vimeo.com/123456", mode: "embedded" }),
        warnings,
      );
      expect(warnings).toEqual([]);
    });

    it("does not read a thumbnail from the undocumented video.thumbnail key", () => {
      const { block } = convertModule(
        video({ thumbnail: "https://example.com/old.jpg" }),
        [],
      );
      if (block.type !== "video") throw new Error("expected a video");
      expect(block.thumbnailUrl).toBe("");
    });
  });

  describe("menu", () => {
    function menu(
      descriptor: Partial<BeeFreeeModule["descriptor"]>,
    ): BeeFreeeModule {
      return makeModule("mailup-bee-newsletter-modules-menu", {
        menuItemsList: {
          items: [
            { text: "Home", link: { href: "https://x.test", target: "_self" } },
            { text: "Shop", link: { href: "https://x.test/shop" } },
          ],
        },
        ...descriptor,
      } as BeeFreeeModule["descriptor"]);
    }

    it("imports a real corpus menu", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(realMenu(), warnings);

      if (block.type !== "menu") throw new Error("expected a menu");
      expect(
        block.items.map(({ text, url, openInNewTab, bold, underline }) => ({
          text,
          url,
          openInNewTab,
          bold,
          underline,
        })),
      ).toEqual(
        ["NEW COLLECTION", "FURNITURE", "DECOR", "ACCESSORIES", "BLOG"].map(
          (text) => ({
            text,
            url: "https://www.example.com",
            openInNewTab: false,
            bold: false,
            underline: false,
          }),
        ),
      );
      expect(block.fontSize).toBe(14);
      expect(block.color).toBe("#323e49");
      expect(block.linkColor).toBe("#323e49");
      expect(block.fontFamily).toBeUndefined();
      expect(block.textAlign).toBe("center");
      expect(block.separator).toBe("");
      expect(block.separatorColor).toBe("#323e49");
      expect(block.spacing).toBe(15);
      expect(block.styles.padding).toEqual({
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
      });
      expect(entry).toEqual({
        beeFreeModuleType: "mailup-bee-newsletter-modules-menu",
        templaticalBlockType: "menu",
        status: "approximated",
      });
      expect(warnings).toEqual([]);
    });

    it("opens a _blank item in a new tab and links an item with no href to #", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-menu", {
          menuItemsList: {
            items: [
              {
                text: "New",
                link: { href: "https://x.test", target: "_blank" },
              },
              { text: "None", link: { href: "", target: "_self" } },
            ],
          },
        } as BeeFreeeModule["descriptor"]),
        [],
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.items[0].openInNewTab).toBe(true);
      expect(block.items[0].url).toBe("https://x.test");
      expect(block.items[1].openInNewTab).toBe(false);
      expect(block.items[1].url).toBe("#");
    });

    it("keeps the separator Beefree computed", () => {
      const { block } = convertModule(
        menu({ computedStyle: { separator: "•" } }),
        [],
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.separator).toBe("•");
    });

    it("spaces items by half the left and right item padding", () => {
      const { block } = convertModule(
        menu({
          computedStyle: {
            menuItemsSpacing: {
              "padding-left": "35px",
              "padding-right": "5px",
            },
          },
        }),
        [],
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.spacing).toBe(20);
    });

    it("keeps an explicit 0px item padding", () => {
      const { block } = convertModule(
        menu({
          computedStyle: {
            menuItemsSpacing: { "padding-left": "0px", "padding-right": "0px" },
          },
        }),
        [],
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.spacing).toBe(0);
    });

    it("counts an unreadable side as 0 when the other side is readable", () => {
      const { block } = convertModule(
        menu({
          computedStyle: {
            menuItemsSpacing: {
              "padding-left": "auto",
              "padding-right": "10px",
            },
          },
        }),
        [],
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.spacing).toBe(5);
    });

    it("uses the 10px default spacing when no side is readable", () => {
      const missing = convertModule(menu({}), []).block;
      const unreadable = convertModule(
        menu({
          computedStyle: {
            menuItemsSpacing: { "padding-left": "a", "padding-right": "-4px" },
          },
        }),
        [],
      ).block;
      if (missing.type !== "menu" || unreadable.type !== "menu")
        throw new Error("expected menus");
      expect(missing.spacing).toBe(10);
      expect(unreadable.spacing).toBe(10);
    });

    it("keeps an explicit 0px font size and defaults a missing one to 15px", () => {
      const zero = convertModule(
        menu({ style: { "font-size": "0px" } }),
        [],
      ).block;
      const missing = convertModule(menu({ style: {} }), []).block;
      const unreadable = convertModule(
        menu({ style: { "font-size": "large" } }),
        [],
      ).block;
      if (
        zero.type !== "menu" ||
        missing.type !== "menu" ||
        unreadable.type !== "menu"
      )
        throw new Error("expected menus");
      expect(zero.fontSize).toBe(0);
      expect(missing.fontSize).toBe(15);
      expect(unreadable.fontSize).toBe(15);
    });

    it("colors the separator with the template text color when the menu sets none", () => {
      const { block } = convertModule(menu({ style: {} }), [], {
        textColor: "#333333",
      });
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.separatorColor).toBe("#333333");
      expect("color" in block).toBe(false);
      expect("linkColor" in block).toBe(false);
    });

    it("notes a vertical layout, which imports horizontal", () => {
      const { entry } = convertModule(
        menu({ computedStyle: { layout: "vertical" } }),
        [],
      );
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "Beefree's vertical menu layout was imported horizontal.",
      );
    });

    it("does not read items from the undocumented descriptor.menu key", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-menu", {
          menu: { items: [{ text: "Old", link: "https://x.test" }] },
        } as unknown as BeeFreeeModule["descriptor"]),
        [],
      );
      if (block.type !== "menu") throw new Error("expected a menu");
      expect(block.items).toEqual([]);
    });
  });

  describe("table", () => {
    const row = (...cells: string[]) => ({
      cells: cells.map((html) => ({ html })),
    });
    function table(
      fields: {
        headers?: ReturnType<typeof row>[];
        rows?: ReturnType<typeof row>[];
        style?: Record<string, string>;
        computedStyle?: Record<string, string>;
      } = {},
    ): BeeFreeeModule {
      return makeModule("mailup-bee-newsletter-modules-table", {
        table: {
          content: {
            headers: fields.headers ?? [],
            rows: fields.rows ?? [row("A1", "B1")],
          },
          style: fields.style ?? {},
          computedStyle: fields.computedStyle ?? {},
        },
      } as BeeFreeeModule["descriptor"]);
    }
    const contents = (block: { rows: { cells: { content: string }[] }[] }) =>
      block.rows.map((r) => r.cells.map((c) => c.content));

    it("imports Beefree's documented table", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(realTable(), warnings);

      if (block.type !== "table") throw new Error("expected a table");
      expect(contents(block)).toEqual([
        ["Size", "Width", "Price"],
        ["Small", "40cm", "$20"],
        ["", "", ""],
        ["", "", ""],
      ]);
      expect(block.hasHeaderRow).toBe(true);
      expect(block.headerBackgroundColor).toBe("#eaeaea");
      expect(block.borderWidth).toBe(1);
      expect(block.borderColor).toBe("#dddddd");
      expect(block.cellPadding).toBe(8);
      expect(block.fontSize).toBe(14);
      expect(block.color).toBe("#000000");
      expect(block.fontFamily).toBeUndefined();
      expect(block.textAlign).toBe("left");
      expect(block.styles.padding).toEqual({
        top: 10,
        right: 10,
        bottom: 10,
        left: 10,
      });
      expect(entry).toEqual({
        beeFreeModuleType: "mailup-bee-newsletter-modules-table",
        templaticalBlockType: "table",
        status: "approximated",
        note: "Header row font weight 400, color #505659 not kept; Templatical draws the header bold in the body's color, size and alignment.",
      });
      expect(warnings).toEqual([]);
    });

    it("converts a header Templatical draws the same way", () => {
      const { block, entry } = convertModule(
        table({
          headers: [row("H1", "H2")],
          style: {
            color: "#222222",
            "font-size": "13px",
            "text-align": "center",
          },
          computedStyle: {
            headersFontWeight: "700",
            headersColor: "#222222",
            headersFontSize: "13px",
            headersTextAlign: "center",
            headersBackgroundColor: "#f0f0f0",
          },
        }),
        [],
      );
      if (block.type !== "table") throw new Error("expected a table");
      expect(contents(block)).toEqual([
        ["H1", "H2"],
        ["A1", "B1"],
      ]);
      expect(block.hasHeaderRow).toBe(true);
      expect(block.headerBackgroundColor).toBe("#f0f0f0");
      expect(block.textAlign).toBe("center");
      expect(entry.status).toBe("converted");
      expect(entry.note).toBeUndefined();
    });

    it("names a header font size and alignment that differ from the body", () => {
      const { entry } = convertModule(
        table({
          headers: [row("H")],
          style: { "font-size": "14px", "text-align": "left" },
          computedStyle: {
            headersFontWeight: "bold",
            headersFontSize: "18px",
            headersTextAlign: "center",
          },
        }),
        [],
      );
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "Header row font size 18px, alignment center not kept; Templatical draws the header bold in the body's color, size and alignment.",
      );
    });

    it("compares a header color with the template text color when the body sets none", () => {
      const same = convertModule(
        table({
          headers: [row("H")],
          computedStyle: { headersFontWeight: "700", headersColor: "#333333" },
        }),
        [],
        { textColor: "#333333" },
      ).entry;
      const differs = convertModule(
        table({
          headers: [row("H")],
          computedStyle: { headersFontWeight: "700", headersColor: "#333333" },
        }),
        [],
        { textColor: "#1a1a1a" },
      ).entry;
      expect(same.status).toBe("converted");
      expect(differs.note).toBe(
        "Header row color #333333 not kept; Templatical draws the header bold in the body's color, size and alignment.",
      );
    });

    it("has no header row when Beefree writes no headers", () => {
      const { block, entry } = convertModule(table(), []);
      if (block.type !== "table") throw new Error("expected a table");
      expect(block.hasHeaderRow).toBe(false);
      expect(contents(block)).toEqual([["A1", "B1"]]);
      expect(entry.status).toBe("converted");
    });

    it("imports header rows after the first as body rows, approximated", () => {
      const { block, entry } = convertModule(
        table({
          headers: [row("H1"), row("H2")],
          rows: [row("A")],
          computedStyle: { headersFontWeight: "700" },
        }),
        [],
      );
      if (block.type !== "table") throw new Error("expected a table");
      expect(contents(block)).toEqual([["H1"], ["H2"], ["A"]]);
      expect(block.hasHeaderRow).toBe(true);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe("1 more header row imported as a body row.");
    });

    it("counts several extra header rows in one note", () => {
      const { block, entry } = convertModule(
        table({
          headers: [row("H1"), row("H2"), row("H3")],
          rows: [row("A")],
          computedStyle: { headersFontWeight: "700" },
        }),
        [],
      );
      if (block.type !== "table") throw new Error("expected a table");
      expect(contents(block)).toEqual([["H1"], ["H2"], ["H3"], ["A"]]);
      expect(block.hasHeaderRow).toBe(true);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe("2 more header rows imported as body rows.");
    });

    it("uses one width and color when all four borders match", () => {
      const { block, entry } = convertModule(
        table({
          style: {
            "border-top": "2px solid #eeeeee",
            "border-right": "2px solid #eeeeee",
            "border-bottom": "2px solid #eeeeee",
            "border-left": "2px solid #eeeeee",
          },
        }),
        [],
      );
      if (block.type !== "table") throw new Error("expected a table");
      expect(block.borderWidth).toBe(2);
      expect(block.borderColor).toBe("#eeeeee");
      expect(entry.status).toBe("converted");
    });

    it("uses the widest drawn side when the borders differ, approximated", () => {
      const { block, entry } = convertModule(
        table({
          style: {
            "border-top": "1px solid #dddddd",
            "border-right": "none",
            "border-bottom": "3px solid #000000",
            "border-left": "0px solid transparent",
          },
        }),
        [],
      );
      if (block.type !== "table") throw new Error("expected a table");
      expect(block.borderWidth).toBe(3);
      expect(block.borderColor).toBe("#000000");
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "Table borders differ by side; every cell edge uses 3px #000000.",
      );
    });

    it("counts a side Beefree leaves out as drawing nothing", () => {
      const side = "1px solid #dddddd";
      const { block, entry } = convertModule(
        table({
          style: {
            "border-top": side,
            "border-right": side,
            "border-bottom": side,
          },
        }),
        [],
      );
      if (block.type !== "table") throw new Error("expected a table");
      expect(block.borderWidth).toBe(1);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "Table borders differ by side; every cell edge uses 1px #dddddd.",
      );
    });

    it("keeps an explicit 0px border", () => {
      const { block, entry } = convertModule(
        table({
          style: {
            "border-top": "0px solid #dddddd",
            "border-right": "0px solid #dddddd",
            "border-bottom": "0px solid #dddddd",
            "border-left": "0px solid #dddddd",
          },
        }),
        [],
      );
      if (block.type !== "table") throw new Error("expected a table");
      expect(block.borderWidth).toBe(0);
      expect(entry.status).toBe("converted");
    });

    it("draws no border when every side is none", () => {
      const { block } = convertModule(
        table({
          style: {
            "border-top": "none",
            "border-right": "none",
            "border-bottom": "none",
            "border-left": "none",
          },
        }),
        [],
      );
      if (block.type !== "table") throw new Error("expected a table");
      expect(block.borderWidth).toBe(0);
    });

    it("keeps the default 1px #e0e0e0 border when Beefree states none", () => {
      const { block } = convertModule(table(), []);
      if (block.type !== "table") throw new Error("expected a table");
      expect(block.borderWidth).toBe(1);
      expect(block.borderColor).toBe("#e0e0e0");
    });

    it("notes a dashed border, which is drawn solid", () => {
      const side = "1px dashed #dddddd";
      const { entry } = convertModule(
        table({
          style: {
            "border-top": side,
            "border-right": side,
            "border-bottom": side,
            "border-left": side,
          },
        }),
        [],
      );
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe("Table border style dashed is drawn solid.");
    });

    it("keeps an explicit 0px font size and defaults a missing one to 15px", () => {
      const zero = convertModule(
        table({ style: { "font-size": "0px" } }),
        [],
      ).block;
      const missing = convertModule(table(), []).block;
      if (zero.type !== "table" || missing.type !== "table")
        throw new Error("expected tables");
      expect(zero.fontSize).toBe(0);
      expect(missing.fontSize).toBe(15);
    });

    it("carries the font family", () => {
      const { block } = convertModule(
        table({ style: { "font-family": "'Open Sans', sans-serif" } }),
        [],
      );
      if (block.type !== "table") throw new Error("expected a table");
      expect(block.fontFamily).toBe("'Open Sans', sans-serif");
    });

    it("keeps inline formatting and links in cell content as a clean conversion", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(
        table({
          rows: [
            row(
              "<p><b>Weight</b></p>",
              '<a href="https://example.com" onclick="x()">Buy</a>',
            ),
          ],
        }),
        warnings,
      );

      if (block.type !== "table") throw new Error("expected a table");
      expect(contents(block)).toEqual([
        ["<b>Weight</b>", '<a href="https://example.com">Buy</a>'],
      ]);
      expect(entry.status).toBe("converted");
      expect(warnings).toEqual([]);
    });

    it("turns a cell's paragraphs into line breaks and flags the flattening", () => {
      const warnings: string[] = [];
      const { block, entry } = convertModule(
        table({
          rows: [
            row(
              "<p>First</p><p>Second</p>",
              "First<br>Second<br/>Third",
              "<div>One</div>\n<div>Two</div>",
              "<p><b>Bold</b>face</p>",
            ),
          ],
        }),
        warnings,
      );

      if (block.type !== "table") throw new Error("expected a table");
      expect(contents(block)).toEqual([
        [
          "First<br>Second",
          "First<br>Second<br>Third",
          "One<br>Two",
          "<b>Bold</b>face",
        ],
      ]);
      expect(entry.status).toBe("approximated");
      expect(entry.note).toBe(
        "Markup a table cell can't hold was flattened: paragraphs and list items became line breaks, and other elements were dropped.",
      );
      expect(warnings).toEqual([
        "Markup a table cell can't hold was flattened in one or more cells: paragraphs and list items became line breaks, and images and other elements were dropped.",
      ]);
    });

    it("reads a cell of unclosed paragraph tags in linear time", () => {
      const cell = (n: number) => table({ rows: [row("<p a".repeat(n))] });
      const { block } = convertModule(cell(50_000), []);
      if (block.type !== "table") throw new Error("expected a table");
      expect(contents(block)).toEqual([["&lt;p a".repeat(50_000)]]);
      expectLinear((n) => {
        const mod = cell(n);
        return () => convertModule(mod, []);
      }, 2_000);
    });

    it("keeps a plain-text table as a clean conversion with no warning", () => {
      const warnings: string[] = [];
      const { entry } = convertModule(
        table({ rows: [row("Weight", "10kg")] }),
        warnings,
      );

      expect(entry.status).toBe("converted");
      expect(warnings).toEqual([]);
    });

    it("does not read rows from the undocumented table.rows key", () => {
      const { block } = convertModule(
        makeModule("mailup-bee-newsletter-modules-table", {
          table: { rows: [{ cells: [{ content: "Old" }] }] },
        } as unknown as BeeFreeeModule["descriptor"]),
        [],
      );
      if (block.type !== "table") throw new Error("expected a table");
      expect(block.rows).toEqual([]);
    });
  });

  describe("html", () => {
    it("passes through HTML content", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-html", {
        html: {
          html: '<div class="custom">Custom HTML</div>',
        },
      });

      const { block, entry } = convertModule(mod, warnings);

      expect(block.type).toBe("html");
      if (block.type === "html") {
        expect(block.content).toBe(
          '<div style="font-size:16px;line-height:normal;word-break:normal;text-align:center" align="center"><div class="custom">Custom HTML</div></div>',
        );
      }
      expect(entry.status).toBe("converted");
    });
  });

  describe("edge cases", () => {
    it("convertText with all content sources undefined returns empty", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-text", {});
      const { block } = convertModule(mod, warnings);
      expect(block.type).toBe("paragraph");
      if (block.type === "paragraph") {
        expect(block.content).toBe("");
      }
    });

    it("convertHeading without heading falls back to convertText (paragraph)", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-heading", {
        text: { html: "<p>Fallback text</p>" },
      });
      const { block } = convertModule(mod, warnings);
      expect(block.type).toBe("paragraph");
      if (block.type === "paragraph") {
        expect(block.content).toBe("<p>Fallback text</p>");
      }
    });

    it("convertHeading without title defaults to level 2", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-heading", {
        heading: { text: "Untitled" },
      });
      const { block } = convertModule(mod, warnings);
      expect(block.type).toBe("title");
      if (block.type === "title") {
        expect(block.content).toBe("<p>Untitled</p>");
        expect(block.level).toBe(2);
      }
    });

    it("convertHeading strips heading tags from text that already has them", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-heading", {
        heading: { title: "h1", text: "<h1>Already Tagged</h1>" },
      });
      const { block } = convertModule(mod, warnings);
      expect(block.type).toBe("title");
      if (block.type === "title") {
        expect(block.content).toBe("<p>Already Tagged</p>");
        expect(block.level).toBe(1);
        // Must NOT contain raw heading tags — they are rendered by the block itself
        expect(block.content).not.toContain("<h1>");
      }
    });
  });

  describe("menu — no descriptor", () => {
    it("returns default MenuBlock when menu descriptor has no .menu property", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-menu", {});

      const { block, entry } = convertModule(mod, warnings);

      expect(block.type).toBe("menu");
      if (block.type === "menu") {
        expect(block.items).toHaveLength(0);
      }
      expect(entry.status).toBe("approximated");
      expect(entry.templaticalBlockType).toBe("menu");
    });
  });

  describe("table — no descriptor", () => {
    it("returns default TableBlock when table descriptor has no .table property", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-table", {});

      const { block, entry } = convertModule(mod, warnings);

      expect(block.type).toBe("table");
      if (block.type === "table") {
        // Default table block has 3 rows from createDefaultTableRows(3, 3)
        expect(block.rows).toHaveLength(3);
        expect(block.rows[0].cells).toHaveLength(3);
      }
      expect(entry.status).toBe("converted");
      expect(entry.templaticalBlockType).toBe("table");
    });
  });

  describe("unknown type", () => {
    it("falls back to HTML block with html-fallback status", () => {
      const warnings: string[] = [];
      const mod = makeModule("mailup-bee-newsletter-modules-magic-widget", {
        text: {
          html: "<p>Some content</p>",
        },
      });

      const { block, entry } = convertModule(mod, warnings);

      expect(block.type).toBe("html");
      if (block.type === "html") {
        expect(block.content).toBe("<p>Some content</p>");
      }
      expect(entry.status).toBe("html-fallback");
      expect(entry.templaticalBlockType).toBe("html");
      expect(entry.note).toContain("Unknown module type");
    });

    it("tries multiple descriptor fields for content extraction", () => {
      const warnings: string[] = [];

      // Falls back to html.html
      const mod1 = makeModule("some-unknown-type", {
        html: { html: "<div>Fallback HTML</div>" },
      });
      const { block: b1 } = convertModule(mod1, warnings);
      if (b1.type === "html") {
        expect(b1.content).toBe("<div>Fallback HTML</div>");
      }

      // Falls back to heading.text
      const mod2 = makeModule("some-unknown-type", {
        heading: { text: "Heading fallback" },
      });
      const { block: b2 } = convertModule(mod2, warnings);
      if (b2.type === "html") {
        expect(b2.content).toBe("Heading fallback");
      }

      // Falls back to comment when nothing found
      const mod3 = makeModule("some-unknown-type", {});
      const { block: b3 } = convertModule(mod3, warnings);
      if (b3.type === "html") {
        expect(b3.content).toContain("Unsupported Beefree module");
        expect(b3.content).toContain("some-unknown-type");
      }
    });

    it.each([
      ["paragraph", "<p>Keep me</p>"],
      ["list", "<ul><li>Keep me</li></ul>"],
    ] as const)("keeps %s HTML in an unknown-module fallback", (key, html) => {
      const { block, entry } = convertModule(
        makeModule("some-unknown-type", { [key]: { html } }),
        [],
      );
      expect(block.type === "html" && block.content).toBe(html);
      expect(entry.status).toBe("html-fallback");
    });
  });

  // Null-safety / malformed-input coverage for convertText's content-source
  // fan-out, the unknown-type html-fallback flow, inline font-weight emission,
  // and menu url precedence. Real exports carry partial descriptors.
  describe("malformed / null-safety", () => {
    describe("convertText with no content source", () => {
      it("returns an empty paragraph when text, paragraph, and list are all absent", () => {
        const warnings: string[] = [];
        const mod = makeModule("mailup-bee-newsletter-modules-text", {
          style: { "padding-top": "5px" },
        });

        const { block, entry } = convertModule(mod, warnings);

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          // textContent?.html ?? "" → "" with no wrapping applied.
          expect(block.content).toBe("");
        }
        expect(entry.status).toBe("converted");
        expect(entry.templaticalBlockType).toBe("paragraph");
        expect(warnings).toHaveLength(0);
      });

      it("returns an empty paragraph for a list module with no list content", () => {
        const warnings: string[] = [];
        const mod = makeModule("mailup-bee-newsletter-modules-list", {});

        const { block, entry } = convertModule(mod, warnings);

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          expect(block.content).toBe("");
        }
        expect(entry.status).toBe("converted");
        expect(entry.templaticalBlockType).toBe("paragraph");
      });
    });

    describe("unknown module type — html-fallback flow", () => {
      it("emits an html block and a fully-populated html-fallback report entry", () => {
        const warnings: string[] = [];
        const mod = makeModule("mailup-bee-newsletter-modules-brand-new", {
          html: { html: "<section>hi</section>" },
        });

        const { block, entry } = convertModule(mod, warnings);

        // Unknown type short-circuits before the switch (MODULE_TYPE_MAP miss).
        expect(block.type).toBe("html");
        if (block.type === "html") {
          // convertHtmlFallback pulls html.html since text.html is absent.
          expect(block.content).toBe("<section>hi</section>");
        }
        expect(entry.status).toBe("html-fallback");
        expect(entry.templaticalBlockType).toBe("html");
        expect(entry.beeFreeModuleType).toBe(
          "mailup-bee-newsletter-modules-brand-new",
        );
        expect(entry.note).toBe(
          'Unknown module type "mailup-bee-newsletter-modules-brand-new" converted to HTML block.',
        );
        expect(warnings).toHaveLength(0);
      });
    });

    describe("inlineStylesToHtml font-weight emission", () => {
      it.each(["heavy;x:", "2000"])(
        "drops invalid font-weight %s",
        (weight) => {
          const { block, entry } = convertModule(
            makeModule("mailup-bee-newsletter-modules-text", {
              text: { html: "<p>Hi</p>", style: { "font-weight": weight } },
            }),
            [],
          );
          expect(block.type).toBe("paragraph");
          if (block.type === "paragraph")
            expect(block.content).toBe("<p>Hi</p>");
          expect(entry.status).toBe("converted");
          expect(entry.note).toBeUndefined();
        },
      );

      it("drops a 300-character font stack and notes the approximation", () => {
        const { block, entry } = convertModule(
          makeModule("mailup-bee-newsletter-modules-text", {
            text: {
              html: "<p>Hi</p>",
              style: { "font-family": "A".repeat(300) },
            },
          }),
          [],
        );
        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") expect(block.content).toBe("<p>Hi</p>");
        expect(entry.status).toBe("approximated");
        expect(entry.note).toBe(
          "Font family longer than 256 characters was dropped.",
        );
      });

      it("reports a long family in a heading module's text fallback", () => {
        const { block, entry } = convertModule(
          makeModule("mailup-bee-newsletter-modules-heading", {
            text: {
              html: "<p>Hi</p>",
              style: { "font-family": "A".repeat(300) },
            },
          }),
          [],
        );
        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") expect(block.content).toBe("<p>Hi</p>");
        expect(entry.status).toBe("approximated");
        expect(entry.note).toBe(
          "Font family longer than 256 characters was dropped.",
        );
      });

      it("does NOT emit a weight span for empty font-weight", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-text", {
            text: { html: "<p>Hi</p>", style: { "font-weight": "" } },
          }),
          [],
        );

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          // "" is falsy → guard skips it entirely.
          expect(block.content).toBe("<p>Hi</p>");
          expect(block.content).not.toContain("font-weight");
        }
      });

      it("does NOT emit a weight span for font-weight 'normal'", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-text", {
            text: { html: "<p>Hi</p>", style: { "font-weight": "normal" } },
          }),
          [],
        );

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          expect(block.content).toBe("<p>Hi</p>");
          expect(block.content).not.toContain("font-weight");
        }
      });

      it("emits a weight span for font-weight 'bold'", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-text", {
            text: { html: "<p>Hi</p>", style: { "font-weight": "bold" } },
          }),
          [],
        );

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          expect(block.content).toBe(
            '<p><span style="font-weight: bold">Hi</span></p>',
          );
        }
      });

      it("emits a weight span for font-weight '700'", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-text", {
            text: { html: "<p>Hi</p>", style: { "font-weight": "700" } },
          }),
          [],
        );

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          expect(block.content).toBe(
            '<p><span style="font-weight: 700">Hi</span></p>',
          );
        }
      });

      it.each(["+700", "7e2", "inherit"])(
        "keeps the CSS font-weight %s",
        (weight) => {
          const { block } = convertModule(
            makeModule("mailup-bee-newsletter-modules-text", {
              text: { html: "<p>Hi</p>", style: { "font-weight": weight } },
            }),
            [],
          );

          expect(block.type).toBe("paragraph");
          if (block.type === "paragraph") {
            expect(block.content).toBe(
              `<p><span style="font-weight: ${weight}">Hi</span></p>`,
            );
          }
        },
      );

      it("trims a font-weight before checking it", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-text", {
            text: { html: "<p>Hi</p>", style: { "font-weight": " 700 " } },
          }),
          [],
        );

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          expect(block.content).toBe(
            '<p><span style="font-weight: 700">Hi</span></p>',
          );
        }
      });

      // "400" is the numeric synonym for "normal", so it must not produce a
      // redundant span — matching the import-unlayer importer.
      it("does NOT emit a weight span for font-weight '400'", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-text", {
            text: { html: "<p>Hi</p>", style: { "font-weight": "400" } },
          }),
          [],
        );

        expect(block.type).toBe("paragraph");
        if (block.type === "paragraph") {
          expect(block.content).toBe("<p>Hi</p>");
        }
      });
    });

    // Beefree's paragraph modules write `font-family: inherit`. Carried over,
    // the keyword becomes the block's own font and the sent email falls back
    // to the client's default face instead of the template's.
    describe("CSS-wide keywords as a font", () => {
      const KEYWORDS = ["inherit", "initial", "unset", "revert"];

      it.each(KEYWORDS)("leaves a title's font unset for %s", (keyword) => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-heading", {
            heading: {
              title: "h2",
              text: "Hello",
              style: { "font-family": keyword },
            },
          }),
          [],
        );
        if (block.type !== "title") throw new Error("expected a title block");
        expect(block.fontFamily).toBeUndefined();
      });

      it.each(KEYWORDS)("leaves a button's font unset for %s", (keyword) => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-button", {
            button: { label: "Go", style: { "font-family": keyword } },
          }),
          [],
        );
        if (block.type !== "button") throw new Error("expected a button block");
        expect(block.fontFamily).toBeUndefined();
      });

      it.each(KEYWORDS)("leaves a menu's font unset for %s", (keyword) => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-menu", {
            menuItemsList: {
              items: [{ text: "Home", link: { href: "https://x.test" } }],
            },
            style: { "font-family": keyword },
          }),
          [],
        );
        if (block.type !== "menu") throw new Error("expected a menu block");
        expect(block.fontFamily).toBeUndefined();
      });

      it.each(KEYWORDS)(
        "adds no font-family span to a paragraph for %s",
        (keyword) => {
          const { block } = convertModule(
            makeModule("mailup-bee-newsletter-modules-paragraph", {
              paragraph: {
                html: "<p>Hi</p>",
                style: { "font-family": keyword },
              },
            }),
            [],
          );
          if (block.type !== "paragraph")
            throw new Error("expected a paragraph block");
          expect(block.content).toBe("<p>Hi</p>");
        },
      );

      it("still carries a named font on a title, with its fallbacks", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-heading", {
            heading: {
              text: "Hello",
              style: { "font-family": "'Open Sans', sans-serif" },
            },
          }),
          [],
        );
        if (block.type !== "title") throw new Error("expected a title block");
        expect(block.fontFamily).toBe("'Open Sans', sans-serif");
      });

      it("carries a paragraph's whole font stack into its span", () => {
        const stack =
          "Montserrat, Trebuchet MS, Lucida Grande, Lucida Sans Unicode, Lucida Sans, Tahoma, sans-serif";
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-paragraph", {
            paragraph: {
              html: "<p>Hi</p>",
              style: { "font-family": stack },
            },
          }),
          [],
        );
        if (block.type !== "paragraph")
          throw new Error("expected a paragraph block");
        expect(block.content).toContain(`font-family: ${stack}`);
      });

      it("adds no color span to a paragraph whose color is inherit", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-paragraph", {
            paragraph: { html: "<p>Hi</p>", style: { color: "inherit" } },
          }),
          [],
        );
        if (block.type !== "paragraph")
          throw new Error("expected a paragraph block");
        expect(block.content).toBe("<p>Hi</p>");
      });
    });

    // A title, menu or table without a color of its own inherits the
    // template's `textColor`, the body color the import writes.
    describe("text color", () => {
      it("leaves a title's color unset when the heading sets none", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-heading", {
            heading: { text: "Hello", style: {} },
          }),
          [],
        );
        if (block.type !== "title") throw new Error("expected a title block");
        expect("color" in block).toBe(false);
      });

      it("leaves a menu's color unset when the menu sets none", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-menu", {
            menuItemsList: {
              items: [{ text: "Home", link: { href: "https://x.test" } }],
            },
          }),
          [],
        );
        if (block.type !== "menu") throw new Error("expected a menu block");
        expect("color" in block).toBe(false);
      });

      it("leaves a table's color unset when the table sets none", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-table", {
            table: {
              content: { headers: [], rows: [{ cells: [{ html: "A1" }] }] },
            },
          }),
          [],
        );
        if (block.type !== "table") throw new Error("expected a table block");
        expect("color" in block).toBe(false);
      });

      it("compares a paragraph's color with the template's text color", () => {
        const paragraph = (color: string) =>
          makeModule("mailup-bee-newsletter-modules-paragraph", {
            paragraph: { html: "<p>Hi</p>", style: { color } },
          });
        const context = { textColor: "#333333" };

        const differs = convertModule(paragraph("#1a1a1a"), [], context).block;
        const same = convertModule(paragraph("#333333"), [], context).block;
        if (differs.type !== "paragraph" || same.type !== "paragraph")
          throw new Error("expected paragraph blocks");
        expect(differs.content).toBe(
          '<p><span style="color: #1a1a1a">Hi</span></p>',
        );
        expect(same.content).toBe("<p>Hi</p>");
      });

      it("compares with #1a1a1a when the template's text color is unknown", () => {
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-paragraph", {
            paragraph: { html: "<p>Hi</p>", style: { color: "#1a1a1a" } },
          }),
          [],
        );
        if (block.type !== "paragraph")
          throw new Error("expected a paragraph block");
        expect(block.content).toBe("<p>Hi</p>");
      });
    });

    // Beefree paints a text module's style as the base and the TinyMCE blob
    // on top. Line-height is the exception: the HTML export drops the blob's
    // px line-height and renders the module value as a unitless ratio.
    describe("text, list and link styles", () => {
      function textHtml(
        kind: "text" | "list",
        html: string,
        style: Record<string, string>,
        computedStyle?: Record<string, string>,
      ): string {
        const payload = { html, style, computedStyle };
        const { block } = convertModule(
          makeModule(
            `mailup-bee-newsletter-modules-${kind}`,
            kind === "text" ? { text: payload } : { list: payload },
          ),
          [],
        );
        if (block.type !== "paragraph") {
          throw new Error(`expected a paragraph, got ${block.type}`);
        }
        return block.content;
      }

      it("puts the module font-size on the paragraph so the line box is not the 14px default", () => {
        // mj-text is 14px. A 12px size only on an inner span leaves the
        // paragraph's strut at 14px, so each line is taller than Beefree.
        expect(
          textHtml("text", "<p>Hi</p>", {
            "font-size": "12px",
            "line-height": "150%",
          }),
        ).toBe(
          '<p style="font-size: 12px; line-height: 1.5"><span style="font-size: 12px">Hi</span></p>',
        );
      });

      it("keeps an empty paragraph between text and keeps a module that is only blank", () => {
        // An empty `<p>` is a blank line Beefree draws. It stays in the
        // paragraph, so the renderer fills it; the block is not a spacer.
        // A module whose only paragraph is blank stays that empty paragraph.
        const style = {
          color: "#555555",
          "font-family": "Georgia, serif",
          "line-height": "150%",
        };
        const { block } = convertModule(
          makeModule("mailup-bee-newsletter-modules-text", {
            text: {
              html: "<p>We look forward to seeing you.</p><p></p><p>Sincerely,<br/>Your Event Team</p>",
              style,
            },
          }),
          [],
        );
        expect(block.type).toBe("paragraph");
        if (block.type !== "paragraph") return;
        expect(block.content).toBe(
          '<p style="line-height: 1.5"><span style="color: #555555; font-family: Georgia">We look forward to seeing you.</span></p>' +
            '<p style="line-height: 1.5"></p>' +
            '<p style="line-height: 1.5"><span style="color: #555555; font-family: Georgia">Sincerely,<br/>Your Event Team</span></p>',
        );
        expect(textHtml("text", "<p> </p>", style)).toBe(
          '<p style="line-height: 1.5"></p>',
        );
        expect(textHtml("text", "<p>&nbsp;</p>", style)).toBe(
          '<p style="line-height: 1.5"><span style="color: #555555; font-family: Georgia">&nbsp;</span></p>',
        );
        expect(textHtml("text", "<p><br/></p>", style)).toBe(
          '<p style="line-height: 1.5"><span style="color: #555555; font-family: Georgia"><br/></span></p>',
        );
      });

      it("keeps broken tag text that still has ink, and drops a tag with none", () => {
        // `<scr<b>ipt>` loses `<scr<b>` when tags are removed, leaving `ipt>`.
        // That remainder is text, so the paragraph is not blank. The check
        // never writes the stripped string back into the markup.
        expect(
          textHtml("text", "<p><scr<b>ipt></p>", { color: "#555555" }),
        ).toBe('<p><span style="color: #555555"><scr<b>ipt></span></p>');
        expect(
          textHtml("text", "<p><scr<script>ipt></p>", { color: "#555555" }),
        ).toBe('<p><span style="color: #555555"><scr<script>ipt></span></p>');
        expect(textHtml("text", "<p><b> </b></p>", { color: "#555555" })).toBe(
          "<p></p>",
        );
        expect(textHtml("text", "<p><img></p>", { color: "#555555" })).toBe(
          '<p><span style="color: #555555"><img></span></p>',
        );
      });

      it("writes the module line-height as a unitless ratio and drops the blob px value", () => {
        expect(
          textHtml(
            "text",
            '<p style="line-height: 18px; font-size: 14px">Hi</p>',
            { "line-height": "150%" },
          ),
        ).toBe('<p style="font-size: 14px; line-height: 1.5">Hi</p>');
      });

      it("drops a span line-height so a nested size inherits the module ratio", () => {
        expect(
          textHtml(
            "text",
            '<p style="line-height: 16px"><span style="font-size: 26px; line-height: 31px">Hi</span></p>',
            { "line-height": "120%" },
          ),
        ).toBe(
          '<p style="line-height: 1.2"><span style="font-size: 26px">Hi</span></p>',
        );
      });

      it("keeps a unitless module line-height and applies it when the blob sets none", () => {
        expect(textHtml("text", "<p>Hi</p>", { "line-height": "1.6" })).toBe(
          '<p style="line-height: 1.6">Hi</p>',
        );
      });

      it("keeps the blob line-height when the module sets none", () => {
        expect(
          textHtml(
            "text",
            '<p style="line-height: 18px"><span style="line-height: 31px">Hi</span></p>',
            {},
          ),
        ).toBe(
          '<p style="line-height: 18px"><span style="line-height: 31px">Hi</span></p>',
        );
      });

      // An unquoted style value ends at whitespace or `>`. Removing it must
      // drop that attribute and the space before it, and a merged value is
      // quoted so a space or semicolon stays inside the attribute.
      it("rewrites an unquoted style without eating the tag or leaving the value bare", () => {
        const lineHeight = { "line-height": "120%" };
        expect(
          textHtml(
            "text",
            "<span style=line-height:31px>Hi</span>",
            lineHeight,
          ),
        ).toBe("<span>Hi</span>");
        expect(
          textHtml(
            "text",
            "<span style=color:red;font-size:12px;line-height:31px>Hi</span>",
            lineHeight,
          ),
        ).toBe('<span style="color:red; font-size:12px">Hi</span>');
        expect(
          textHtml("text", "<p style=text-align:right>Hi</p>", {
            "line-height": "180%",
          }),
        ).toBe('<p style="text-align:right; line-height: 1.8">Hi</p>');
        expect(
          textHtml(
            "text",
            "<span class=note style=line-height:31px>Hi</span>",
            lineHeight,
          ),
        ).toBe("<span class=note>Hi</span>");
        expect(
          textHtml(
            "text",
            "<span style=line-height:31px hidden>Hi</span>",
            lineHeight,
          ),
        ).toBe("<span hidden>Hi</span>");
        expect(
          textHtml(
            "text",
            "<span hidden style=line-height:31px>Hi</span>",
            lineHeight,
          ),
        ).toBe("<span hidden>Hi</span>");
      });

      it("rewrites quoted and single-quoted styles, and a tag with no style", () => {
        const lineHeight = { "line-height": "120%" };
        expect(
          textHtml(
            "text",
            '<span style="line-height: 31px">Hi</span>',
            lineHeight,
          ),
        ).toBe("<span>Hi</span>");
        expect(
          textHtml(
            "text",
            '<span style="color: red; line-height: 31px">Hi</span>',
            lineHeight,
          ),
        ).toBe('<span style="color: red">Hi</span>');
        expect(
          textHtml(
            "text",
            "<span style='line-height: 31px'>Hi</span>",
            lineHeight,
          ),
        ).toBe("<span>Hi</span>");
        expect(
          textHtml(
            "text",
            "<span style='color: red; line-height: 31px'>Hi</span>",
            lineHeight,
          ),
        ).toBe('<span style="color: red">Hi</span>');
        expect(
          textHtml(
            "text",
            '<span class="note" style="line-height: 31px">Hi</span>',
            lineHeight,
          ),
        ).toBe('<span class="note">Hi</span>');
        expect(textHtml("text", "<p>Hi</p>", { "line-height": "150%" })).toBe(
          '<p style="line-height: 1.5">Hi</p>',
        );
      });

      // A nested block stops the paragraph from taking a fresh span, so the
      // module font is merged into the paragraph's own style. Single quotes
      // in that family must not end a single-quoted attribute.
      it("merges a quoted font-family into a single-quoted style on a paragraph and a nested span", () => {
        const html = textHtml(
          "text",
          "<p style='color: red'><span style='color: navy'>Hi</span><div>There</div></p>",
          { "font-family": "'Open Sans', sans-serif" },
        );
        expect(html).toBe(
          "<p style=\"color: red; font-family: 'Open Sans', sans-serif\"><span style='color: navy'>Hi</span><div><span style=\"font-family: 'Open Sans', sans-serif\">There</span></div></p>",
        );
        const open = html.slice(0, html.indexOf(">") + 1);
        expect(findStyleAttr(open)?.value).toBe(
          "color: red; font-family: 'Open Sans', sans-serif",
        );
      });

      it("escapes a quote and an ampersand when rewriting a double-quoted style", () => {
        const html = textHtml(
          "text",
          '<p style="font: a &lt; &quot;b&amp;c&quot;"><div></div></p>',
          { "letter-spacing": '1"&' },
        );
        const open = html.slice(0, html.indexOf(">") + 1);
        expect(open).toBe(
          '<p style="font: a &lt; &quot;b&amp;c&quot;; letter-spacing: 1&quot;&amp;">',
        );
        expect(findStyleAttr(open)?.value).toBe(
          'font: a < "b&c"; letter-spacing: 1"&',
        );
        expect(html).toBe(`${open}<div></div></p>`);
      });

      it("treats a style attribute with no value as empty", () => {
        expect(
          textHtml("text", "<p style>Hi</p>", { "line-height": "150%" }),
        ).toBe('<p style="line-height: 1.5">Hi</p>');
        expect(
          textHtml("text", "<p style hidden>Hi</p>", { "line-height": "150%" }),
        ).toBe('<p style="line-height: 1.5" hidden>Hi</p>');
        expect(
          textHtml("text", "<span style>Hi</span>", { "line-height": "120%" }),
        ).toBe("<span>Hi</span>");
      });

      it("keeps an encoded quote inside a letter-spacing span and decodes one in the text", () => {
        const html = textHtml("text", "<p>{{ say &quot;hi&quot; }}</p>", {
          "letter-spacing": "{{ x&quot; onmouseover=&quot;y }}",
        });
        expect(html).toBe(
          '<p><span style="letter-spacing: {{x&quot;onmouseover=&quot;y}}">{{ say "hi" }}</span></p>',
        );
        expect(html).not.toContain('" onmouseover=');
        const attrs = attributesOf(firstOpenTag(html, "span"));
        expect(attrs.filter((attr) => attr.name === "style")).toHaveLength(1);
        expect(attrs.some((attr) => attr.name === "onmouseover")).toBe(false);
      });

      it("carries letter-spacing on the text span and skips a zero spacing", () => {
        expect(textHtml("text", "<p>Hi</p>", { "letter-spacing": "1px" })).toBe(
          '<p><span style="letter-spacing: 1px">Hi</span></p>',
        );
        expect(textHtml("text", "<p>Hi</p>", { "letter-spacing": "0px" })).toBe(
          "<p>Hi</p>",
        );
      });

      it("keeps a single-quoted font stack inside one span style attribute", () => {
        const html = textHtml("text", "<p>Hi</p>", {
          "font-family": "'Open Sans', sans-serif",
        });
        expect(html).toBe(
          `<p><span style="font-family: 'Open Sans', sans-serif">Hi</span></p>`,
        );
        expect(findStyleAttr(firstOpenTag(html, "span"))?.value).toBe(
          "font-family: 'Open Sans', sans-serif",
        );
      });

      it("escapes a quote in the leaf span and drops an invalid weight", () => {
        const html = textHtml("text", "<p>Hi</p>", {
          "letter-spacing": '1px" onmouseover="x',
          "font-weight": 'bold" onmouseover="w',
          color: 'red" onmouseover="c',
          "font-family": "'Evil\"X', sans-serif",
        });
        expect(expectClosedStyle(html, "span")).toBe(
          "color: red&quot; onmouseover=&quot;c; font-family: 'Evil\\22 X', sans-serif; letter-spacing: 1px&quot;onmouseover=&quot;x",
        );
        expect(findStyleAttr(firstOpenTag(html, "span"))?.value).toBe(
          'color: red" onmouseover="c; font-family: \'Evil\\22 X\', sans-serif; letter-spacing: 1px"onmouseover="x',
        );
      });

      it("escapes an ampersand and a less-than in leaf letter-spacing and keeps an entity", () => {
        expect(
          textHtml("text", "<p>Hi</p>", { "letter-spacing": "1px&<" }),
        ).toBe('<p><span style="letter-spacing: 1px&amp;&lt;">Hi</span></p>');
        const encoded = textHtml("text", "<p>Hi</p>", {
          "letter-spacing": "1&quot;px",
        });
        expect(encoded).toBe(
          '<p><span style="letter-spacing: 1&quot;px">Hi</span></p>',
        );
        expect(encoded).not.toContain("&amp;quot;");
        expect(findStyleAttr(firstOpenTag(encoded, "span"))?.value).toBe(
          'letter-spacing: 1"px',
        );
      });

      it("escapes a quote in text-align on the paragraph", () => {
        const html = textHtml("text", "<p>Hi</p>", {
          "text-align": 'center" onmouseover="x',
        });
        expect(expectClosedStyle(html, "p")).toBe(
          "text-align: center&quot; onmouseover=&quot;x",
        );
        expect(findStyleAttr(firstOpenTag(html, "p"))?.value).toBe(
          'text-align: center" onmouseover="x',
        );
      });

      it("keeps a length or normal line-height and drops a keyword that is not one", () => {
        expect(textHtml("text", "<p>Hi</p>", { "line-height": "16px" })).toBe(
          '<p style="line-height: 16px">Hi</p>',
        );
        expect(textHtml("text", "<p>Hi</p>", { "line-height": "16 px" })).toBe(
          '<p style="line-height: 16px">Hi</p>',
        );
        expect(textHtml("text", "<p>Hi</p>", { "line-height": "1.5em" })).toBe(
          '<p style="line-height: 1.5em">Hi</p>',
        );
        expect(textHtml("text", "<p>Hi</p>", { "line-height": "2REM" })).toBe(
          '<p style="line-height: 2rem">Hi</p>',
        );
        expect(textHtml("text", "<p>Hi</p>", { "line-height": "normal" })).toBe(
          '<p style="line-height: normal">Hi</p>',
        );
        expect(
          textHtml("text", "<p>Hi</p>", { "line-height": "inherit" }),
        ).toBe("<p>Hi</p>");
        expect(textHtml("text", "<p>Hi</p>", { "line-height": "  " })).toBe(
          "<p>Hi</p>",
        );
        expect(textHtml("text", "<p>Hi</p>", { "line-height": "bogus" })).toBe(
          "<p>Hi</p>",
        );
      });

      it("drops a keyword letter-spacing", () => {
        expect(
          textHtml("text", "<p>Hi</p>", { "letter-spacing": "normal" }),
        ).toBe("<p>Hi</p>");
        expect(
          textHtml("text", "<p>Hi</p>", { "letter-spacing": " inherit " }),
        ).toBe("<p>Hi</p>");
        expect(textHtml("text", "<p>Hi</p>", { "letter-spacing": "   " })).toBe(
          "<p>Hi</p>",
        );
      });

      it("keeps a comment, a bare < and an unclosed tag in the text", () => {
        const color = { color: "#555555" };
        expect(textHtml("text", "<p>Hi <!-- note --> there</p>", color)).toBe(
          '<p><span style="color: #555555">Hi <!-- note --> there</span></p>',
        );
        expect(textHtml("text", "<p>Hi <!-- note</p>", color)).toBe(
          '<p><span style="color: #555555">Hi <!-- note</p></span>',
        );
        expect(textHtml("text", "<p>1 < 2</p>", color)).toBe(
          '<p><span style="color: #555555">1 < 2</span></p>',
        );
        expect(textHtml("text", "<p>a<>b</p>", color)).toBe(
          '<p><span style="color: #555555">a<>b</span></p>',
        );
        expect(textHtml("text", "<p>Hi</p", color)).toBe(
          '<p><span style="color: #555555">Hi</p</span>',
        );
        expect(textHtml("text", '<p>Hi <span class="x"', color)).toBe(
          '<p><span style="color: #555555">Hi <span class="x"</span>',
        );
      });

      it("does not override a text-align the blob already sets", () => {
        expect(
          textHtml("text", '<p style="text-align: right">Hi</p>', {
            "text-align": "center",
            "line-height": "180%",
          }),
        ).toBe('<p style="text-align: right; line-height: 1.8">Hi</p>');
      });

      it("styles a heading and a leaf div the same way as a paragraph", () => {
        expect(
          textHtml("text", "<h2>Title</h2>", {
            color: "#222222",
            "font-size": "18px",
            "line-height": "150%",
          }),
        ).toBe(
          '<h2 style="font-size: 18px; line-height: 1.5"><span style="font-size: 18px; color: #222222">Title</span></h2>',
        );
        expect(
          textHtml("text", "<div>Hello</div>", {
            color: "#222222",
            "line-height": "150%",
          }),
        ).toBe(
          '<div style="line-height: 1.5"><span style="color: #222222">Hello</span></div>',
        );
      });

      it("writes the list box Beefree renders onto ul, ol and li", () => {
        // Outer text sits 20px in: half of the 40px indent, which is what the
        // export's -20px wrapper does against the 40px UA padding. A nested
        // list keeps the full indent. Margins are 0, and the marker reverts
        // to the UA (disc, then circle).
        expect(textHtml("list", '<ul start="1"><li>One</li></ul>', {})).toBe(
          '<ul start="1" style="margin-top: 0; margin-bottom: 0; padding-left: 20px; list-style-type: revert"><li style="margin: 0">One</li></ul>',
        );
        expect(
          textHtml("list", "<ol><li>One<ul><li>Two</li></ul></li></ol>", {}),
        ).toBe(
          '<ol style="margin-top: 0; margin-bottom: 0; padding-left: 20px; list-style-type: revert"><li style="margin: 0">One<ul style="margin-top: 0; margin-bottom: 0; padding-left: 40px; list-style-type: revert"><li style="margin: 0">Two</li></ul></li></ol>',
        );
      });

      it("uses liIndent for the list padding and the end side when the list is rtl", () => {
        expect(
          textHtml(
            "list",
            "<ul><li>One<ul><li>Two</li></ul></li></ul>",
            {
              direction: "rtl",
            },
            { liIndent: "60px" },
          ),
        ).toBe(
          '<ul style="margin-top: 0; margin-bottom: 0; padding-right: 30px; list-style-type: revert"><li style="margin: 0">One<ul style="margin-top: 0; margin-bottom: 0; padding-right: 60px; list-style-type: revert"><li style="margin: 0">Two</li></ul></li></ul>',
        );
      });

      it("keeps a margin, padding or marker the list html already sets", () => {
        expect(
          textHtml(
            "list",
            '<ul style="margin-top: 4px; padding-left: 8px; list-style-type: square"><li style="margin-top: 2px">One</li></ul>',
            {},
          ),
        ).toBe(
          '<ul style="margin-top: 4px; padding-left: 8px; list-style-type: square; margin-bottom: 0"><li style="margin-top: 2px">One</li></ul>',
        );
      });

      it("leaves a list inside a text module on the renderer defaults", () => {
        expect(textHtml("text", "<ul><li>One</li></ul>", {})).toBe(
          "<ul><li>One</li></ul>",
        );
      });

      it("styles list items and the list root without overriding blob styles", () => {
        expect(
          textHtml("list", "<ul><li>One</li></ul>", {
            color: "#555555",
            "font-size": "14px",
            "font-family": "Georgia, serif",
            "letter-spacing": "1px",
            "line-height": "200%",
            "text-align": "center",
          }),
        ).toBe(
          '<ul style="font-size: 14px; text-align: center; line-height: 2; margin-top: 0; margin-bottom: 0; padding-left: 20px; list-style-type: revert"><li style="font-size: 14px; text-align: center; line-height: 2; margin: 0"><span style="font-size: 14px; color: #555555; font-family: Georgia; letter-spacing: 1px">One</span></li></ul>',
        );
        expect(
          textHtml(
            "list",
            '<ul><li style="text-align: right"><span style="font-size: 18px; color: #111111">One</span></li></ul>',
            {
              color: "#555555",
              "font-size": "14px",
              "line-height": "200%",
              "text-align": "center",
            },
          ),
        ).toBe(
          '<ul style="font-size: 14px; text-align: center; line-height: 2; margin-top: 0; margin-bottom: 0; padding-left: 20px; list-style-type: revert"><li style="text-align: right; font-size: 14px; line-height: 2; margin: 0"><span style="font-size: 14px; color: #555555"><span style="font-size: 18px; color: #111111">One</span></span></li></ul>',
        );
      });

      it("paints the module link color on an anchor that has none", () => {
        expect(
          textHtml(
            "text",
            '<p><a href="https://example.com" style="text-decoration: underline;">Read</a></p>',
            {},
            { linkColor: "#4397C7" },
          ),
        ).toBe(
          '<p><a href="https://example.com" style="text-decoration: underline; color: #4397c7">Read</a></p>',
        );
      });

      it("keeps a blob anchor color ahead of the module link color", () => {
        expect(
          textHtml(
            "text",
            '<p><a href="https://example.com" style="color: #ff0000; text-decoration: underline">Go</a></p>',
            { linkColor: "#4397c7" },
          ),
        ).toBe(
          '<p><a href="https://example.com" style="color: #ff0000; text-decoration: underline">Go</a></p>',
        );
      });

      it("reads link-color from the module style and leaves an anchor unset when neither is set", () => {
        expect(
          textHtml("text", '<p><a href="https://example.com">Go</a></p>', {
            "link-color": "#112233",
          }),
        ).toBe(
          '<p><a href="https://example.com" style="color: #112233">Go</a></p>',
        );
        expect(
          textHtml("text", '<p><a href="https://example.com">Go</a></p>', {}),
        ).toBe('<p><a href="https://example.com">Go</a></p>');
      });

      it("colors a list-item anchor from computedStyle", () => {
        expect(
          textHtml(
            "list",
            "<ul><li><a href=\"https://example.com\" style='text-decoration: underline'>One</a></li></ul>",
            { "line-height": "200%" },
            { linkColor: "#333333" },
          ),
        ).toBe(
          '<ul style="line-height: 2; margin-top: 0; margin-bottom: 0; padding-left: 20px; list-style-type: revert"><li style="line-height: 2; margin: 0"><a href="https://example.com" style="text-decoration: underline; color: #333333">One</a></li></ul>',
        );
      });
    });
  });
});

describe("partly transparent colours", () => {
  it("keeps an rgba() alpha between 0 and 1 on text, backgrounds and borders", () => {
    const paragraph = convertModule(
      makeModule("mailup-bee-newsletter-modules-paragraph", {
        paragraph: {
          html: "<p>Para</p>",
          style: { color: "rgba(255, 0, 0, 0.5)" },
        },
        style: { "background-color": "rgba(10, 20, 30, 0.25)" },
      }),
      [],
    );
    expect(paragraph.entry.status).toBe("converted");
    if (paragraph.block.type !== "paragraph") throw new Error("paragraph");
    expect(paragraph.block.content).toContain("color: rgba(255, 0, 0, 0.5)");
    expect(paragraph.block.styles.backgroundColor).toBe(
      "rgba(10, 20, 30, 0.25)",
    );

    const divider = convertModule(
      makeModule("mailup-bee-newsletter-modules-divider", {
        divider: { style: { "border-top": "2px solid rgba(0, 0, 255, 0.4)" } },
      }),
      [],
    );
    expect(divider.entry.status).toBe("converted");
    if (divider.block.type !== "divider") throw new Error("divider");
    expect(divider.block.color).toBe("rgba(0, 0, 255, 0.4)");

    const button = convertModule(
      makeModule("mailup-bee-newsletter-modules-button", {
        button: {
          label: "Go",
          href: "https://example.test",
          style: {
            "background-color": "rgba(0, 128, 0, 0.5)",
            color: "rgba(255, 255, 255, 0.8)",
            "border-top": "1px solid rgba(0, 0, 0, 0.3)",
          },
        },
      }),
      [],
    );
    expect(button.entry.status).toBe("converted");
    if (button.block.type !== "button") throw new Error("button");
    expect(button.block.backgroundColor).toBe("rgba(0, 128, 0, 0.5)");
    expect(button.block.textColor).toBe("rgba(255, 255, 255, 0.8)");
    expect(button.block.border?.top.color).toBe("rgba(0, 0, 0, 0.3)");
  });

  it("reports a hidden text colour only where the import drops it", () => {
    const kept = convertModule(
      makeModule("mailup-bee-newsletter-modules-button", {
        button: {
          label: "Go",
          href: "https://example.test",
          style: { color: "hsla(0, 0%, 100%, 0)" },
        },
      }),
      [],
    );
    if (kept.block.type !== "button") throw new Error("button");
    expect(kept.block.textColor).toBe("hsla(0, 0%, 100%, 0)");
    expect(kept.entry.status).toBe("converted");

    const spacer = convertModule(
      makeModule("mailup-bee-newsletter-modules-paragraph", {
        paragraph: { html: "<p></p>", style: { color: "rgba(0, 0, 0, 0)" } },
      }),
      [],
    );
    expect(spacer.block.type).toBe("spacer");
    const inline = convertModule(
      makeModule("mailup-bee-newsletter-modules-paragraph", {
        paragraph: {
          html: '<p><span style="color: #ff0000">Para</span></p>',
          style: { color: "rgba(0, 0, 0, 0)" },
        },
      }),
      [],
    );
    if (inline.block.type !== "paragraph") throw new Error("paragraph");
    expect(inline.block.content).toContain("#ff0000");
    expect(inline.entry.note).toContain("text without its own colour");
    expect(spacer.entry.note ?? "").not.toContain("draws nothing");
  });

  it("reads an rgba() alpha of 0 as unset and of 1 as hex", () => {
    const paragraph = convertModule(
      makeModule("mailup-bee-newsletter-modules-paragraph", {
        paragraph: {
          html: "<p>Para</p>",
          style: { color: "rgba(255, 0, 0, 0)" },
        },
        style: { "background-color": "rgba(10, 20, 30, 1)" },
      }),
      [],
    );
    if (paragraph.block.type !== "paragraph") throw new Error("paragraph");
    expect(paragraph.block.content).not.toContain("color:");
    expect(paragraph.block.styles.backgroundColor).toBe("#0a141e");
    expect(paragraph.entry.status).toBe("approximated");
    expect(paragraph.entry.note).toBe(
      'The module text colour "rgba(255, 0, 0, 0)" draws nothing and is dropped; text without its own colour imports in the inherited colour.',
    );

    const button = convertModule(
      makeModule("mailup-bee-newsletter-modules-button", {
        button: {
          label: "Go",
          href: "https://example.test",
          style: { color: "rgba(0, 0, 0, 0)" },
        },
      }),
      [],
    );
    if (button.block.type !== "button") throw new Error("button");
    expect(button.block.textColor).toBe("#ffffff");
    expect(button.entry.status).toBe("approximated");
    expect(button.entry.note).toContain(
      'The label colour "rgba(0, 0, 0, 0)" draws nothing; the button imports with white text.',
    );
  });
});
