import { load } from "cheerio";
import { describe, expect, it } from "vitest";
import { expectLinear } from "./expectLinear";
import { CSS_LENGTH_UNITS } from "../style-parser";
import {
  applyFontStylesToParagraphs,
  convertElement,
  convertHtmlFallback,
  convertInlineRun,
  isButtonCell,
  isInlineContent,
  isProseAnchor,
  isSpacerCell,
  looksLikeButton,
  skippedElementEntry,
  walkContentNodes,
} from "../block-mapper";
import type { Element } from "domhandler";
import type { Cheerio } from "cheerio";

function firstEl(html: string, selector: string) {
  const $ = load(html);
  const $el = $(selector).first() as unknown as Cheerio<Element>;
  return { $, $el };
}

/** The child nodes of a `<td>`, text nodes and comments included. */
function cellNodes(inner: string, cellAttrs = "") {
  const $ = load(`<table><tr><td ${cellAttrs}>${inner}</td></tr></table>`);
  const $cell = $("td").first() as unknown as Cheerio<Element>;
  return { $, $cell, nodes: $cell.contents().toArray() };
}

describe("convertElement — headings", () => {
  it("converts h1 to title block with level 1", () => {
    const { $, $el } = firstEl(
      '<h1 style="color:#ff0000;text-align:center;font-family:Arial">Hello</h1>',
      "h1",
    );
    const r = convertElement($el, $);
    expect(r).not.toBeNull();
    expect(r!.entry).toEqual({
      sourceTag: "h1",
      templaticalBlockType: "title",
      status: "converted",
    });
    if (r!.block.type !== "title") throw new Error("expected title block");
    expect(r!.block.level).toBe(1);
    expect(r!.block.color).toBe("#ff0000");
    expect(r!.block.textAlign).toBe("center");
    expect(r!.block.fontFamily).toBe("Arial");
    expect(r!.block.content).toContain("Hello");
  });

  it("clamps h5/h6 to level 4", () => {
    const { $, $el } = firstEl("<h6>Hi</h6>", "h6");
    const r = convertElement($el, $)!;
    if (r.block.type !== "title") throw new Error("expected title block");
    expect(r.block.level).toBe(4);
  });

  it("emits empty paragraph wrapper for empty heading", () => {
    const { $, $el } = firstEl("<h2></h2>", "h2");
    const r = convertElement($el, $)!;
    if (r.block.type !== "title") throw new Error("expected title block");
    expect(r.block.content).toBe("<p></p>");
  });
});

describe("convertElement — paragraphs", () => {
  it("converts p to paragraph block", () => {
    const { $, $el } = firstEl("<p>hello world</p>", "p");
    const r = convertElement($el, $)!;
    expect(r.entry.templaticalBlockType).toBe("paragraph");
    expect(r.entry.status).toBe("converted");
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("hello world");
  });

  it("wraps bare text in <p>", () => {
    const { $, $el } = firstEl("<div>just text</div>", "div");
    const r = convertElement($el, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("<p>");
    expect(r.block.content).toContain("just text");
  });

  it("returns null for empty text container", () => {
    const { $, $el } = firstEl("<p>   </p>", "p");
    expect(convertElement($el, $)).toBeNull();
  });

  it("applies inline color and font-size as inner span", () => {
    const { $, $el } = firstEl(
      '<p style="color:#0000ff;font-size:18px">hi</p>',
      "p",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("color: #0000ff");
    expect(r.block.content).toContain("font-size: 18px");
  });

  it("applies a container's font styles only to real paragraphs", () => {
    // `<pre>` starts with `<p`, so a scan that is not a parsed paragraph
    // opens on the pre and closes on the following `</p>`.
    const { $, $el } = firstEl(
      '<div style="color:#cc0000"><pre>Sample</pre><p>Copy</p></div>',
      "div",
    );
    const r = convertElement($el, $)!;
    expect(r.entry).toEqual({
      sourceTag: "div",
      templaticalBlockType: "paragraph",
      status: "converted",
    });
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toBe(
      '<pre>Sample</pre><p><span style="color: #cc0000">Copy</span></p>',
    );
  });

  it("keeps raw-text offsets aligned after non-ASCII text", () => {
    expect(
      applyFontStylesToParagraphs(
        "İ<xmp><p>Example</p></xmp><p>Copy</p>",
        "color: #cc0000",
      ),
    ).toBe(
      'İ<xmp><p>Example</p></xmp><p><span style="color: #cc0000">Copy</span></p>',
    );
  });

  it("does not treat a custom-element name as a raw-text tag", () => {
    expect(
      applyFontStylesToParagraphs(
        "<style-card></style-card><p>Copy</p>",
        "color: #cc0000",
      ),
    ).toBe(
      '<style-card></style-card><p><span style="color: #cc0000">Copy</span></p>',
    );
    expect(
      applyFontStylesToParagraphs(
        "<style><p>Example</p></style><p>Copy</p>",
        "color: #cc0000",
      ),
    ).toBe(
      '<style><p>Example</p></style><p><span style="color: #cc0000">Copy</span></p>',
    );
  });

  it("keeps a pre's leading newline beside a styled paragraph", () => {
    // The HTML parser drops the newline immediately after `<pre>`, so three
    // source newlines are the fragment `<p>Copy</p><pre>\n\nSample</pre>`.
    // Styling the paragraph must leave those two newlines in place.
    const { $, $el } = firstEl(
      '<div style="color:#cc0000"><p>Copy</p><pre>\n\n\nSample</pre></div>',
      "div",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toBe(
      '<p><span style="color: #cc0000">Copy</span></p><pre>\n\nSample</pre>',
    );
  });

  it("does not split a pre that a synthetic paragraph wraps", () => {
    const { $, $el } = firstEl(
      '<div style="color:#cc0000"><pre>Sample</pre></div>',
      "div",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toBe(
      '<p><span style="color: #cc0000"><pre>Sample</pre></span></p>',
    );
  });

  it("does not style a param or a picture as a paragraph", () => {
    const { $, $el } = firstEl(
      '<div style="color:#cc0000">' +
        '<param name="movie" value="a.swf">' +
        '<picture><source src="x"></picture>' +
        "<p>Copy</p></div>",
      "div",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toBe(
      '<param name="movie" value="a.swf">' +
        '<picture><source src="x"></picture>' +
        '<p><span style="color: #cc0000">Copy</span></p>',
    );
  });

  it("leaves merge tags and entities inside a styled paragraph as written", () => {
    const { $, $el } = firstEl(
      '<div style="color:#cc0000"><p>Hello {{ name }} {% if x %} &amp;&nbsp;</p></div>',
      "div",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toBe(
      '<p><span style="color: #cc0000">Hello {{ name }} {% if x %} &amp;&nbsp;</span></p>',
    );
  });

  it.each(["script", "style", "textarea", "title", "xmp"])(
    "leaves paragraph-shaped text in <%s> untouched",
    (tag) => {
      const source = `<${tag}><p>Example</p></${tag}><p>Copy</p>`;
      expect(applyFontStylesToParagraphs(source, "color: #cc0000")).toBe(
        `<${tag}><p>Example</p></${tag}><p><span style="color: #cc0000">Copy</span></p>`,
      );
    },
  );

  it("keeps plaintext and an unclosed raw-text element literal to the end", () => {
    expect(
      applyFontStylesToParagraphs(
        "<plaintext><p>Example</p><p>Copy</p>",
        "color: #cc0000",
      ),
    ).toBe("<plaintext><p>Example</p><p>Copy</p>");
    expect(
      applyFontStylesToParagraphs("<script><p>Example</p>", "color: #cc0000"),
    ).toBe("<script><p>Example</p>");
  });

  it.each(["</scripture>", "</script/>", "</script >"])(
    "does not mistake %s for script text markup",
    (closeCandidate) => {
      const source = `<script><p>Example</p>${closeCandidate}<p>Copy</p></script><p>After</p>`;
      const expected =
        closeCandidate === "</scripture>"
          ? `<script><p>Example</p></scripture><p>Copy</p></script><p><span style="color: #cc0000">After</span></p>`
          : `<script><p>Example</p>${closeCandidate}<p><span style="color: #cc0000">Copy</span></p></script><p><span style="color: #cc0000">After</span></p>`;
      expect(applyFontStylesToParagraphs(source, "color: #cc0000")).toBe(
        expected,
      );
    },
  );

  it("wraps paragraph font styles in linear time", () => {
    expectLinear((n) => {
      const html =
        '<p>Copy</p><pre title="a>b">\n\nSample</pre><!-- </p> -->'.repeat(n);
      return () => applyFontStylesToParagraphs(html, "color: #cc0000");
    }, 4_000);
  });

  it("hands the caller one image-only anchor per image and leaves the source tree in place", () => {
    const html =
      '<div><a href="https://shop.test/look">' +
      '<img src="https://cdn.test/one.jpg" alt="One">' +
      '<img src="https://cdn.test/two.jpg" alt="Two">' +
      '<img src="https://cdn.test/three.jpg" alt="Three">' +
      "</a></div>";
    const $ = load(html);
    const $host = $("div").first() as unknown as Cheerio<Element>;
    const before = $("a img")
      .toArray()
      .map((el) => $(el).attr("src"));
    const walked: string[] = [];
    walkContentNodes(
      $host,
      $,
      () => {
        throw new Error("image-only split must not emit a text run");
      },
      ($child, tag) => {
        expect(tag).toBe("a");
        walked.push($child.find("img").attr("src") ?? "");
        expect($child.find("img")).toHaveLength(1);
        expect($child.attr("href")).toBe("https://shop.test/look");
      },
    );
    expect(walked).toEqual(before);
    expect(
      $("a img")
        .toArray()
        .map((el) => $(el).attr("src")),
    ).toEqual(before);
  });

  it("splits an image-only link in linear time", () => {
    expectLinear((n) => {
      const images = Array.from(
        { length: n },
        (_, i) => `<img src="https://cdn.test/${i}.jpg" alt="${i}">`,
      ).join("");
      const $ = load(
        `<div><a href="https://shop.test/look">${images}</a></div>`,
      );
      const $host = $("div").first() as unknown as Cheerio<Element>;
      return () => {
        walkContentNodes(
          $host,
          $,
          () => undefined,
          () => undefined,
        );
      };
    }, 24);
  });

  it("applies text-align on the <p>", () => {
    const { $, $el } = firstEl('<p style="text-align:center">hi</p>', "p");
    const r = convertElement($el, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("text-align: center");
  });

  it("applies container text-align to an inner <p> that has a non-style attribute", () => {
    // Real email HTML routinely carries class/id/dir on the inner <p>. The
    // alignment must still be applied even though the <p> has no leading
    // style attribute for the narrow `<p style="...">`/`<p>` matchers to hit.
    const { $, $el } = firstEl(
      '<div style="text-align:center"><p class="lead">Centered</p></div>',
      "div",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("Centered");
    expect(r.block.content).toContain("text-align: center");
    expect(r.block.content).toContain('class="lead"');
  });

  it("merges text-align into an inner <p> that already has a style attribute", () => {
    const { $, $el } = firstEl(
      '<div style="text-align:right"><p style="color:#123456">Right</p></div>',
      "div",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("text-align: right");
    expect(r.block.content).toContain("color:#123456");
  });
});

describe("convertElement — a paragraph's own alignment wins over its container's", () => {
  function contentOf(html: string): string {
    const { $, $el } = firstEl(html, "div");
    const r = convertElement($el, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    return r.block.content;
  }

  it("keeps a <p>'s own text-align", () => {
    expect(
      contentOf(
        '<div style="text-align:center"><p style="text-align:right">Own</p></div>',
      ),
    ).toBe('<p style="text-align:right">Own</p>');
  });

  it("keeps an own left, which is not the absence of an alignment", () => {
    expect(
      contentOf(
        '<div style="text-align:center"><p style="color:#123456;text-align:left">Own</p></div>',
      ),
    ).toBe('<p style="color:#123456;text-align:left">Own</p>');
  });

  it("aligns only the <p>s that state no alignment of their own", () => {
    expect(
      contentOf(
        '<div style="text-align:center">' +
          '<p style="text-align:right">A</p><p>B</p>' +
          "</div>",
      ),
    ).toBe(
      '<p style="text-align:right">A</p><p style="text-align: center">B</p>',
    );
  });

  it("reads text-align: inherit as stating nothing", () => {
    // `inherit` takes the container's value, so the container's alignment is
    // what the paragraph renders with.
    expect(
      contentOf(
        '<div style="text-align:center"><p style="text-align:inherit">A</p></div>',
      ),
    ).toBe('<p style="text-align:inherit; text-align: center">A</p>');
  });
});

describe("convertElement — images", () => {
  it("converts img with src/alt/width", () => {
    const { $, $el } = firstEl(
      '<img src="https://x/img.jpg" alt="hero" width="320" />',
      "img",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "image") throw new Error("expected image block");
    expect(r.block.src).toBe("https://x/img.jpg");
    expect(r.block.alt).toBe("hero");
    expect(r.block.width).toBe(320);
  });

  it("preserves empty alt for decorative images", () => {
    const { $, $el } = firstEl(
      '<img src="https://x/decor.png" alt="" />',
      "img",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "image") throw new Error("expected image block");
    expect(r.block.alt).toBe("");
  });

  it("falls back to the width style, then to full width", () => {
    const r1 = (() => {
      const { $, $el } = firstEl('<img src="x" style="width:480px" />', "img");
      return convertElement($el, $)!;
    })();
    const r2 = (() => {
      const { $, $el } = firstEl('<img src="x" />', "img");
      return convertElement($el, $)!;
    })();
    if (r1.block.type !== "image") throw new Error();
    if (r2.block.type !== "image") throw new Error();
    expect(r1.block.width).toBe(480);
    expect(r2.block.width).toBe("full");
  });

  describe("image width against the column", () => {
    it("keeps an image a percentage min-width may lift when no column is known", () => {
      const { $, $el } = firstEl(
        '<img src="x" style="width:300px;height:40px;max-width:0;min-width:50%" />',
        "img",
      );
      expect(convertElement($el, $, undefined)!.block.type).toBe("image");
    });

    it("leaves a full-width image with a smaller min-width alone in a fractional column", () => {
      const { block, entry } = image(
        '<img src="x" style="width:100%;min-width:100px" />',
        300.5,
      );
      expect(block.width).toBe("full");
      expect(entry.status).toBe("converted");
    });

    it("reads a positive sign on a length constraint", () => {
      expect(
        image('<img src="x" style="width:300px;max-width:+200px" />', 600).block
          .width,
      ).toBe(200);
      expect(
        image('<img src="x" style="width:500px;max-width:+50%" />', 600).block
          .width,
      ).toBe(300);
      expect(
        image('<img src="x" style="width:300px;max-width:-200px" />', 600).block
          .width,
      ).toBe(300);
    });

    it("reads a long zero-like max-width in linear time", () => {
      expectLinear((n) => {
        const html = `<img src="x" style="width:300px;max-width:${"0".repeat(n)}x" />`;
        return () => image(html, 600);
      }, 20_000);
    });

    function image(html: string, room?: number) {
      const { $, $el } = firstEl(html, "img");
      const { block, entry } = convertElement($el, $, room)!;
      if (block.type !== "image") throw new Error("expected an image block");
      return { block, entry };
    }

    it("maps a border-box image's content width after padding and borders", () => {
      const borderBox = image(
        '<img src="https://x.test/image.png" style="box-sizing:border-box;width:80px;padding:0 20px;border:2px solid #000" />',
        600,
      );
      expect(borderBox.block.width).toBe(36);
      expect(borderBox.block.styles.padding.left).toBe(20);

      const contentBox = image(
        '<img src="https://x.test/image.png" style="box-sizing:content-box;width:80px;padding:0 20px" />',
        600,
      );
      expect(contentBox.block.width).toBe(80);
      expect(contentBox.entry.status).toBe("converted");
    });

    it("resolves border-box width constraints before subtracting its sides", () => {
      const capped = image(
        '<img src="https://x.test/image.png" style="box-sizing:border-box;width:120px;max-width:100px;padding:0 20px" />',
        600,
      );
      expect(capped.block.width).toBe(60);
      expect(capped.entry.status).toBe("converted");
    });

    it("keeps a border-box image with no content width as a spacer", () => {
      const { $, $el } = firstEl(
        '<img src="x" style="box-sizing:border-box;width:60px;max-width:40px;padding:0 20px;height:40px" />',
        "img",
      );
      const result = convertElement($el, $, 600)!;
      expect(result.block.type).toBe("spacer");
      if (result.block.type !== "spacer") throw new Error("expected spacer");
      expect(result.block.height).toBe(40);
      expect(result.entry).toEqual({
        sourceTag: "img",
        templaticalBlockType: "spacer",
        status: "approximated",
        note: "The image's max-width 40px draws it at no width; its 40px height imported as a spacer.",
      });

      const drawn = image(
        '<img src="x" style="box-sizing:border-box;width:60px;max-width:80px;padding:0 20px;height:40px" />',
        600,
      );
      expect(drawn.block.width).toBe(20);
      expect(drawn.entry.status).toBe("converted");
    });

    it("keeps a border-box 100% image full width inside its padding", () => {
      const full = image(
        '<img src="https://x.test/image.png" style="box-sizing:border-box;width:100%;padding:0 20px" />',
        600,
      );
      expect(full.block.width).toBe("full");
      expect(full.entry.status).toBe("converted");
    });

    it("reports the border a full-width border-box image loses", () => {
      const full = image(
        '<img src="https://x.test/image.png" style="box-sizing:border-box;width:100%;padding:0 20px;border:2px solid #000" />',
        600,
      );
      expect(full.block.width).toBe("full");
      expect(full.block.styles.padding.left).toBe(20);
      expect(full.entry).toEqual({
        sourceTag: "img",
        templaticalBlockType: "image",
        status: "approximated",
        note: "Image side border 4px is not carried; the full-width image draws 560px wide where the source drew 556px.",
      });
    });

    it("is full at exactly the room inside the image's padding", () => {
      const at = (px: number) =>
        image(`<img src="x" width="${px}" style="padding:0 20px" />`, 600).block
          .width;
      expect(at(560)).toBe("full");
      expect(at(559)).toBe(559);
    });

    it("keeps a px width as stated when the room is unknown", () => {
      expect(image('<img src="x" width="900" />').block.width).toBe(900);
    });

    it("uses full width when the attribute is not a valid width", () => {
      expect(
        image('<img src="https://x.test/image.png" width="bogus" />', 600).block
          .width,
      ).toBe("full");
    });

    it("uses a zero width attribute as the source when min-width lifts it", () => {
      const lifted = image(
        '<img src="https://x.test/image.png" width="0" style="min-width:100px" />',
        600,
      );
      expect(lifted.block.width).toBe(100);
      expect(lifted.entry).toMatchObject({
        status: "approximated",
        note: "Image width 0 raised by min-width 100px; imported as 100px, which keeps its size on a phone.",
      });
    });

    it("resolves zero percent before an unknown-column fallback", () => {
      const lifted = image('<img src="x" style="width:0%;min-width:100px" />');
      expect(lifted.block.width).toBe(100);
      expect(lifted.entry).toEqual({
        sourceTag: "img",
        templaticalBlockType: "image",
        status: "approximated",
        note: "Image width 0% raised by min-width 100px; imported as 100px, which keeps its size on a phone.",
      });
      expect(image('<img src="x" style="width:50%" />').block.width).toBe(
        "full",
      );
    });

    it("is full at 100%", () => {
      expect(image('<img src="x" width="100%" />', 600).block.width).toBe(
        "full",
      );
      expect(image('<img src="x" style="width:100%" />', 600).block.width).toBe(
        "full",
      );
    });

    it("approximates CSS auto using the stated width when intrinsic size is unavailable", () => {
      const sized = image(
        '<img src="x" width="300" style="width:auto" />',
        600,
      );
      expect(sized.block.width).toBe(300);
      expect(sized.entry).toMatchObject({
        status: "approximated",
        note: expect.stringContaining("intrinsic size"),
      });

      const unstated = image('<img src="x" style="width:auto" />', 600);
      expect(unstated.block.width).toBe("full");
      expect(unstated.entry).toMatchObject({
        status: "approximated",
        note: expect.stringContaining("intrinsic size"),
      });

      const capped = image(
        '<img src="x" width="900" style="width:auto" />',
        600,
      );
      expect(capped.block.width).toBe("full");
      expect(capped.entry.status).toBe("approximated");
    });

    it("turns a percentage into px of the room, with a note", () => {
      const half = image('<img src="x" width="50%" />', 600);
      expect(half.block.width).toBe(300);
      expect(half.entry.status).toBe("approximated");
      expect(half.entry.note).toBe(
        "Image width 50% imported as 300px, which keeps its size on a phone.",
      );

      const unknown = image('<img src="x" width="50%" />');
      expect(unknown.block.width).toBe("full");
      expect(unknown.entry.note).toBe(
        "Image width 50% has no known column to resolve against; imported as full width.",
      );
    });

    it("uses a signed CSS percentage instead of the width attribute", () => {
      const { block, entry } = image(
        '<img src="x" width="120" style="width:+50%" />',
        600,
      );
      expect(block.width).toBe(300);
      expect(entry).toEqual({
        sourceTag: "img",
        templaticalBlockType: "image",
        status: "approximated",
        note: "Image width +50% imported as 300px, which keeps its size on a phone.",
      });
    });

    it("resolves CSS percentage width against the column before image padding", () => {
      const { block, entry } = image(
        '<img src="https://example.com/hero.png" width="300" style="width:50%;padding:0 20px" />',
        600,
      );
      expect(block.width).toBe(300);
      expect(block.styles.padding).toEqual({
        top: 0,
        right: 20,
        bottom: 0,
        left: 20,
      });
      expect(entry).toEqual({
        sourceTag: "img",
        templaticalBlockType: "image",
        status: "approximated",
        note: "Image width 50% imported as 300px, which keeps its size on a phone.",
      });
    });

    it.each(["95%", "100%", "150%"])(
      "reports a CSS width of %s that overflows the image's padded room",
      (width) => {
        const { block, entry } = image(
          `<img src="https://example.com/hero.png" style="width:${width};padding:0 20px" />`,
          600,
        );
        expect(block.width).toBe("full");
        expect(entry).toEqual({
          sourceTag: "img",
          templaticalBlockType: "image",
          status: "approximated",
          note: `Image width ${width} exceeds its 560px padded room; imported as full width.`,
        });
      },
    );

    it("keeps an unpadded 100% CSS width as a plain full-width image", () => {
      const { block, entry } = image(
        '<img src="https://example.com/hero.png" style="width:100%" />',
        600,
      );
      expect(block.width).toBe("full");
      expect(entry).toEqual({
        sourceTag: "img",
        templaticalBlockType: "image",
        status: "converted",
      });
    });

    it("uses a signed CSS pixel width before the width attribute", () => {
      const { block, entry } = image(
        '<img src="https://example.com/image.png" width="300" style="width:+120px" />',
        600,
      );
      expect(block.width).toBe(120);
      expect(entry).toEqual({
        sourceTag: "img",
        templaticalBlockType: "image",
        status: "converted",
      });
    });

    it("rounds a fractional CSS pixel width before mapping it", () => {
      const width = (css: string) =>
        image(
          `<img src="https://example.com/image.png" style="width:${css}" />`,
          600,
        ).block.width;
      expect(width("120.5px")).toBe(121);
      expect(width("120.4px")).toBe(120);
      expect(width("+120px")).toBe(120);
      expect(width("599.6px")).toBe("full");
    });

    it("falls back to the width attribute for an invalid CSS length", () => {
      const { block } = image(
        '<img src="https://example.com/image.png" width="300" style="width:120 px" />',
        600,
      );
      expect(block.width).toBe(300);
    });

    it("keeps the padding warning intact when min-width leaves the mapped width full", () => {
      const { block, entry } = image(
        '<img src="x" style="width:100px;min-width:200px;padding:0 300px" />',
        600,
      );
      expect(block.width).toBe("full");
      expect(entry).toEqual({
        sourceTag: "img",
        templaticalBlockType: "image",
        status: "approximated",
        note: "Image side padding 600px leaves no room in its 600px column; the image can't show at its source width.",
      });
    });

    it("uses the CSS width before the HTML width attribute", () => {
      // A browser shows the style, so the attribute is only the fallback.
      // `auto` needs the unavailable intrinsic size and uses the stated
      // attribute as an approximation; `100%` fills the column.
      expect(
        image('<img src="x" width="300" style="width:120px" />', 600).block
          .width,
      ).toBe(120);
      expect(
        image('<img src="x" width="300" style="width:100%" />', 600).block
          .width,
      ).toBe("full");
      expect(
        image('<img src="x" width="300" style="width:auto" />', 600).block
          .width,
      ).toBe(300);
      expect(
        image(
          '<img src="x" width="200" style="width:100%;max-width:200px" />',
          600,
        ).block.width,
      ).toBe(200);
      expect(
        image('<img src="x" style="width:100%;max-width:100%" />', 600).block
          .width,
      ).toBe("full");
      expect(
        image('<img src="x" width="300" style="max-width:50%" />', 600).block
          .width,
      ).toBe(300);
      expect(
        image('<img src="x" width="500" style="max-width:50%" />', 600).block
          .width,
      ).toBe(300);
      expect(
        image('<img src="x" style="max-width:240px" />', undefined).block.width,
      ).toBe(240);
      const capped = image(
        '<img src="x" style="width:50%;max-width:200px" />',
        600,
      );
      expect(capped.block.width).toBe(200);
      expect(
        image(
          '<img src="x" width="300" style="width:300px;min-width:300px;max-width:200px" />',
          600,
        ).block.width,
      ).toBe(300);
      expect(
        image(
          '<img src="x" style="width:100%;min-width:50%;max-width:200px" />',
          600,
        ).block.width,
      ).toBe(300);
      expect(
        image(
          '<img src="x" style="width:300px;min-width:400px;max-width:200px" />',
          600,
        ).block.width,
      ).toBe(400);
      expect(
        image(
          '<img src="x" style="width:300px;min-width:700px;max-width:200px" />',
          600,
        ).block.width,
      ).toBe("full");
      expect(
        image(
          '<img src="x" style="width:300px;min-width:400px;max-width:500px" />',
          600,
        ).block.width,
      ).toBe(400);
      expect(
        image('<img src="x" style="width:100px;min-width:400px" />', 600).block
          .width,
      ).toBe(400);
      expect(
        image(
          '<img src="x" style="width:100px;max-width:200px;min-width:400px" />',
          600,
        ).block.width,
      ).toBe(400);
      const raised = image(
        '<img src="x" style="width:50%;max-width:200px;min-width:700px" />',
        600,
      );
      expect(raised.block.width).toBe("full");
      expect(raised.entry).toMatchObject({
        status: "approximated",
        note: "Image width 50% raised by min-width 700px; imported as full width.",
      });
      const pinned = image(
        '<img src="x" style="width:50%;max-width:200px;min-width:200px" />',
        600,
      );
      expect(pinned.block.width).toBe(200);
      expect(pinned.entry).toMatchObject({
        note: "Image width 50% capped by max-width 200px; imported as 200px, which keeps its size on a phone.",
      });
      expect(
        image(
          '<img src="x" style="width:auto;padding-left:400px;padding-right:400px" />',
          600,
        ).block.width,
      ).toBe("full");
      const percentFloor = image(
        '<img src="x" style="width:100px;min-width:50%" />',
        600,
      );
      expect(percentFloor.block.width).toBe(300);
      expect(percentFloor.entry).toMatchObject({
        status: "approximated",
        note: "Image min-width 50% imported as 300px, which keeps its size on a phone.",
      });
      const percentCap = image(
        '<img src="x" style="width:500px;max-width:50%" />',
        600,
      );
      expect(percentCap.block.width).toBe(300);
      expect(percentCap.entry).toMatchObject({
        status: "approximated",
        note: "Image max-width 50% imported as 300px, which keeps its size on a phone.",
      });
      expect(
        image('<img src="x" style="width:100px;min-width:300px" />', 600).entry
          .status,
      ).toBe("converted");
      const floorOverCap = image(
        '<img src="x" style="width:500px;max-width:100px;min-width:50%" />',
        600,
      );
      expect(floorOverCap.block.width).toBe(300);
      expect(floorOverCap.entry).toMatchObject({
        status: "approximated",
        note: "Image min-width 50% imported as 300px, which keeps its size on a phone.",
      });
      const capOnly = image('<img src="x" style="max-width:240px" />', 600);
      expect(capOnly.block.width).toBe(240);
      expect(capOnly.entry).toMatchObject({
        status: "approximated",
        note: "Image has no stated width; max-width 240px imported as 240px, which keeps its size on a phone.",
      });
      expect(
        image('<img src="x" style="width:300px;max-width:240px" />', 600).entry
          .status,
      ).toBe("converted");
      const zeroCap = image(
        '<img src="x" style="width:300px;max-width:0px" />',
        600,
      );
      expect(zeroCap.block.width).toBe(300);
      expect(zeroCap.entry).toMatchObject({
        status: "approximated",
        note: "Image max-width 0px draws it at zero width; imported as 300px.",
      });
      expect(
        image('<img src="x" style="width:300px;max-width:none" />', 600).entry
          .status,
      ).toBe("converted");
      const bareDecimalCap = image(
        '<img src="x" style="width:300px;max-width:.5%" />',
        600,
      );
      expect(bareDecimalCap.block.width).toBe(3);
      expect(bareDecimalCap.entry).toMatchObject({
        status: "approximated",
        note: "Image max-width .5% imported as 3px, which keeps its size on a phone.",
      });
      expect(
        image('<img src="x" style="max-width:0" />', 600).entry,
      ).toMatchObject({
        status: "approximated",
        note: "Image max-width 0 draws it at zero width; imported as full width.",
      });
      const statedCapped = image(
        '<img src="x" width="100" style="width:auto;max-width:50px" />',
        600,
      );
      expect(statedCapped.block.width).toBe(50);
      expect(statedCapped.entry).toMatchObject({
        status: "approximated",
        note: "Image width auto uses an unavailable intrinsic size; capped by max-width 50px; imported as 50px.",
      });
      const percentFull = image(
        '<img src="x" style="width:100px;min-width:100%" />',
        600,
      );
      expect(percentFull.block.width).toBe("full");
      expect(percentFull.entry).toMatchObject({
        status: "approximated",
        note: "Image min-width 100% imported as full width.",
      });
      const autoCapped = image(
        '<img src="x" style="width:auto;max-width:180px" />',
        600,
      );
      expect(autoCapped.block.width).toBe(180);
      expect(autoCapped.entry).toMatchObject({
        status: "approximated",
        note: "Image width auto uses an unavailable intrinsic size; capped by max-width 180px; imported as 180px.",
      });
      expect(capped.entry).toMatchObject({
        status: "approximated",
        note: "Image width 50% capped by max-width 200px; imported as 200px, which keeps its size on a phone.",
      });
      expect(
        image('<img src="x" width="320" style="max-width:50%" />', undefined)
          .block.width,
      ).toBe(320);

      const half = image('<img src="x" width="300" style="width:50%" />', 600);
      expect(half.block.width).toBe(300);
      expect(half.entry).toEqual({
        sourceTag: "img",
        templaticalBlockType: "image",
        status: "approximated",
        note: "Image width 50% imported as 300px, which keeps its size on a phone.",
      });

      expect(image('<img src="x" width="300" />', 600).block.width).toBe(300);
    });

    it("reads the room for an image-only link too", () => {
      const { $, $el } = firstEl(
        '<a href="https://x.test"><img src="x" width="600" /></a>',
        "a",
      );
      const { block } = convertElement($el, $, 600)!;
      if (block.type !== "image") throw new Error("expected an image block");
      expect(block.width).toBe("full");
      expect(block.linkUrl).toBe("https://x.test");
    });
  });

  // A source template that pins a height is expressing a fixed layout box;
  // dropping it silently reflows the import. There is no default, because
  // absent means "derive it from the width" all the way down to the renderer.
  it("carries an explicit height from the attribute or the style", () => {
    const fromAttr = (() => {
      const { $, $el } = firstEl(
        '<img src="x" width="320" height="180" />',
        "img",
      );
      return convertElement($el, $)!;
    })();
    const fromStyle = (() => {
      const { $, $el } = firstEl(
        '<img src="x" style="width:320px;height:180px" />',
        "img",
      );
      return convertElement($el, $)!;
    })();
    if (fromAttr.block.type !== "image") throw new Error();
    if (fromStyle.block.type !== "image") throw new Error();
    expect(fromAttr.block.height).toBe(180);
    expect(fromStyle.block.height).toBe(180);
  });

  // The style wins over the attribute in a browser, so a responsive image with
  // both shows at its aspect ratio; pinning the attribute's height would
  // stretch it once the width changes (on a phone, or a "full" import).
  it("lets a height:auto style override the height attribute", () => {
    const { $, $el } = firstEl(
      '<img src="x" width="600" height="300" style="width:100%;height:auto" />',
      "img",
    );
    const { block } = convertElement($el, $, 600)!;
    if (block.type !== "image") throw new Error("expected an image block");
    expect(block.width).toBe("full");
    expect(block.height).toBeUndefined();
    expect(convertElement($el, $, 600)!.entry.status).toBe("converted");
  });

  it("reports an explicit zero height that ImageBlock cannot hold", () => {
    const { $, $el } = firstEl(
      '<img src="https://x.test/image.png" height="40" style="width:200px;height:0" />',
      "img",
    );
    const result = convertElement($el, $, 600)!;
    if (result.block.type !== "image") throw new Error("expected image");
    expect(result.block.width).toBe(200);
    expect(result.block.height).toBeUndefined();
    expect(result.entry).toEqual({
      sourceTag: "img",
      templaticalBlockType: "image",
      status: "approximated",
      note: "Image height 0 cannot be stored; imported at its aspect ratio.",
    });
  });

  it("leaves the height unset when the source has none, or says auto", () => {
    const none = (() => {
      const { $, $el } = firstEl('<img src="x" width="320" />', "img");
      return convertElement($el, $)!;
    })();
    // `height="auto"` and `height:auto` are the common way a responsive email
    // says "no fixed height" — parsing them as 0 would collapse the image.
    const autoAttr = (() => {
      const { $, $el } = firstEl('<img src="x" height="auto" />', "img");
      return convertElement($el, $)!;
    })();
    const autoStyle = (() => {
      const { $, $el } = firstEl('<img src="x" style="height:auto" />', "img");
      return convertElement($el, $)!;
    })();
    if (none.block.type !== "image") throw new Error();
    if (autoAttr.block.type !== "image") throw new Error();
    if (autoStyle.block.type !== "image") throw new Error();
    expect(none.block.height).toBeUndefined();
    expect(autoAttr.block.height).toBeUndefined();
    expect(autoStyle.block.height).toBeUndefined();
  });

  // Rounded avatars are common in imported templates, and there the radius is
  // the whole shape: dropping it turns a circle back into a square.
  it("carries a px corner radius from the style", () => {
    const { $, $el } = firstEl(
      '<img src="x" width="120" style="border-radius:60px" />',
      "img",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "image") throw new Error();
    expect(r.block.borderRadius).toBe(60);
  });

  function imageFrom(html: string) {
    const { $, $el } = firstEl(html, "img");
    const r = convertElement($el, $)!;
    if (r.block.type !== "image") throw new Error("expected an image block");
    return r.block;
  }

  it("leaves the radius unset for a square image", () => {
    expect(
      imageFrom('<img src="x" width="120" />').borderRadius,
    ).toBeUndefined();
  });

  // `border-radius:50%` is the idiomatic way to write a circular avatar, and
  // the whole point of importing a radius is that the circle survives. It
  // resolves against the width the template stated, so a 120px square lands on
  // 60 — the same block a hand-authored `60px` produces.
  it("resolves a percentage radius against the stated width", () => {
    expect(
      imageFrom('<img src="x" width="120" style="border-radius:50%" />')
        .borderRadius,
    ).toBe(60);
  });

  // The shorter side, so a wide image becomes a pill rather than acquiring a
  // radius larger than its own height.
  it("resolves a percentage against the shorter side when both are known", () => {
    expect(
      imageFrom(
        '<img src="x" width="600" height="200" style="border-radius:50%" />',
      ).borderRadius,
    ).toBe(100);
  });

  // 600 is `convertImage`'s fallback, not something the template said. Resolving
  // against it would invent a 300px radius out of nothing.
  it("drops a percentage radius when no width was stated", () => {
    expect(
      imageFrom('<img src="x" style="border-radius:50%" />').borderRadius,
    ).toBeUndefined();
  });

  // Invalid CSS, and the editor's own toolbar refuses it — so it must not
  // arrive through the importer either.
  it("drops a negative radius", () => {
    expect(
      imageFrom('<img src="x" width="120" style="border-radius:-5px" />')
        .borderRadius,
    ).toBeUndefined();
    expect(
      imageFrom('<img src="x" width="120" style="border-radius:-50%" />')
        .borderRadius,
    ).toBeUndefined();
  });
});

describe("convertElement — anchors", () => {
  it("converts styled anchor to button", () => {
    const { $, $el } = firstEl(
      '<a href="https://example.com" target="_blank" style="background-color:#ff0000;padding:10px 20px;border-radius:6px;color:#ffffff">Click</a>',
      "a",
    );
    const r = convertElement($el, $)!;
    expect(r.entry.templaticalBlockType).toBe("button");
    if (r.block.type !== "button") throw new Error("expected button block");
    expect(r.block.text).toBe("Click");
    expect(r.block.url).toBe("https://example.com");
    expect(r.block.openInNewTab).toBe(true);
    expect(r.block.backgroundColor).toBe("#ff0000");
    expect(r.block.textColor).toBe("#ffffff");
    expect(r.block.borderRadius).toBe(6);
    expect(r.block.buttonPadding).toEqual({
      top: 10,
      right: 20,
      bottom: 10,
      left: 20,
    });
  });

  it("reports an inline SVG dropped from a styled button", () => {
    const { $, $el } = firstEl(
      '<a href="https://x.test" style="background:#123456"><svg><circle r="4"></circle></svg>Go</a>',
      "a",
    );
    const result = convertElement($el, $)!;
    if (result.block.type !== "button") throw new Error("expected button");
    expect(result.block.text).toBe("Go");
    expect(result.entry).toEqual({
      sourceTag: "a",
      templaticalBlockType: "button",
      status: "approximated",
      note: "An SVG inside the link is not carried.",
    });
  });

  it("names each visible kind a styled button drops once", () => {
    const { $, $el } = firstEl(
      '<a href="https://x.test" style="background:#123456">' +
        '<svg><circle r="4"></circle></svg><svg></svg>' +
        '<video controls src="https://x.test/v.mp4"></video>' +
        '<hr style="border-top:1px solid #000">Go</a>',
      "a",
    );
    const result = convertElement($el, $)!;
    expect(result.entry.note).toBe(
      "An SVG inside the link is not carried. A video inside the link is not carried. A divider inside the link is not carried.",
    );
  });

  it("does not report a hidden SVG in a button", () => {
    const { $, $el } = firstEl(
      '<a href="https://x.test" style="background:#123456"><svg style="display:none"></svg>Go</a>',
      "a",
    );
    expect(convertElement($el, $)!.entry).toEqual({
      sourceTag: "a",
      templaticalBlockType: "button",
      status: "converted",
    });
  });

  it("does not report hidden non-text descendants of a button", () => {
    const { $, $el } = firstEl(
      '<a href="https://x.test" style="background:#123456">' +
        '<span style="display:none"><svg></svg></span>' +
        "<span hidden><svg></svg></span>" +
        '<svg style="visibility:hidden"></svg><input type="hidden">' +
        '<hr style="border:0;height:0;margin:0">Go</a>',
      "a",
    );
    expect(convertElement($el, $)!.entry).toEqual({
      sourceTag: "a",
      templaticalBlockType: "button",
      status: "converted",
    });
  });

  it("reports a child that overrides inherited hidden visibility", () => {
    const { $, $el } = firstEl(
      '<a href="https://x.test" style="background:#123456">' +
        '<span style="visibility:hidden"><svg style="visibility:visible"></svg></span>Go</a>',
      "a",
    );
    expect(convertElement($el, $)!.entry.note).toBe(
      "An SVG inside the link is not carried.",
    );
  });

  describe("button line height", () => {
    function lineHeightOf(style: string) {
      const { $, $el } = firstEl(
        `<a href="https://example.com" style="background-color:#ff0000;padding:0 20px;color:#ffffff;${style}">Click</a>`,
        "a",
      );
      const r = convertElement($el, $)!;
      if (r.block.type !== "button") throw new Error("expected button block");
      return {
        lineHeight: r.block.lineHeight,
        status: r.entry.status,
        note: r.entry.note,
      };
    }

    // A bulletproof anchor sets its height with line-height.
    it("reads px over the font size, a percentage, a number and em", () => {
      expect(lineHeightOf("font-size:16px;line-height:44px")).toEqual({
        lineHeight: 2.75,
        status: "converted",
        note: undefined,
      });
      expect(lineHeightOf("line-height:32px").lineHeight).toBe(2);
      expect(lineHeightOf("line-height:150%").lineHeight).toBe(1.5);
      expect(lineHeightOf("line-height:1.4").lineHeight).toBe(1.4);
      expect(lineHeightOf("line-height:2em").lineHeight).toBe(2);
    });

    it("leaves normal, 1.2 and a missing value unset", () => {
      for (const style of ["line-height:normal", "line-height:1.2", ""]) {
        expect(lineHeightOf(style)).toEqual({
          lineHeight: undefined,
          status: "converted",
          note: undefined,
        });
      }
    });

    it("notes a value it cannot keep and imports it at 1.2", () => {
      expect(lineHeightOf("line-height:calc(1em + 4px)")).toEqual({
        lineHeight: undefined,
        status: "approximated",
        note: 'Button line-height "calc(1em + 4px)" could not be read; imported at 1.2.',
      });
    });
  });

  const BUTTON_STYLE =
    "background-color:#ff0000;padding:10px 20px;border-radius:6px;color:#ffffff";

  function buttonInCell(cellAttrs: string) {
    const { $, $el } = firstEl(
      `<table><tr><td ${cellAttrs}><a href="https://example.com" style="${BUTTON_STYLE}">Click</a></td></tr></table>`,
      "a",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "button") throw new Error("expected button block");
    return r.block;
  }

  it("reads button alignment from the wrapping cell's text-align", () => {
    expect(buttonInCell('style="text-align:left"').align).toBe("left");
  });

  it("reads button alignment from the wrapping cell's legacy align attribute", () => {
    expect(buttonInCell('align="right"').align).toBe("right");
  });

  it("prefers the cell's text-align over its align attribute", () => {
    // CSS wins in every modern client, so the attribute is the fallback.
    expect(buttonInCell('align="right" style="text-align:left"').align).toBe(
      "left",
    );
  });

  it("centers a button whose cell says nothing about alignment", () => {
    expect(buttonInCell("").align).toBe("center");
  });

  it("centers a button with no wrapping cell at all", () => {
    const { $, $el } = firstEl(
      `<a href="https://example.com" style="${BUTTON_STYLE}">Click</a>`,
      "a",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "button") throw new Error("expected button block");
    expect(r.block.align).toBe("center");
  });

  it("ignores the anchor's own text-align", () => {
    // The anchor is sized to its content, so its text-align says nothing
    // about where the button sits — only the cell does.
    const { $, $el } = firstEl(
      `<table><tr><td><a href="https://example.com" style="${BUTTON_STYLE};text-align:right">Click</a></td></tr></table>`,
      "a",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "button") throw new Error("expected button block");
    expect(r.block.align).toBe("center");
  });

  it("plain anchor falls back to paragraph (approximated)", () => {
    const { $, $el } = firstEl('<a href="https://x.com">link</a>', "a");
    const r = convertElement($el, $)!;
    expect(r.entry.templaticalBlockType).toBe("paragraph");
    expect(r.entry.status).toBe("approximated");
  });

  const LINKED_SRC = "https://cdn.test/autumn-hero.jpg";
  const LINKED_ALT = "Autumn sale banner";
  const LINKED_HREF = "https://shop.test/autumn";

  it("maps an image-only anchor to an image with linkUrl", () => {
    const { $, $el } = firstEl(
      `<a href="${LINKED_HREF}"><img src="${LINKED_SRC}" alt="${LINKED_ALT}"></a>`,
      "a",
    );
    const r = convertElement($el, $)!;
    expect(r.entry.sourceTag).toBe("a");
    expect(r.entry.templaticalBlockType).toBe("image");
    expect(r.entry.status).toBe("converted");
    expect("note" in r.entry).toBe(false);
    if (r.block.type !== "image") throw new Error("expected image block");
    expect(r.block.src).toBe(LINKED_SRC);
    expect(r.block.alt).toBe(LINKED_ALT);
    expect(r.block.linkUrl).toBe(LINKED_HREF);
  });

  it("maps a styled image-only anchor to an image, not a button", () => {
    // A button built from an image-only anchor is labelled by the factory
    // default and discards the image. The image case is decided first.
    const { $, $el } = firstEl(
      `<a style="background:#f00;padding:8px 16px" href="${LINKED_HREF}">` +
        `<img src="${LINKED_SRC}" alt="${LINKED_ALT}"></a>`,
      "a",
    );
    const r = convertElement($el, $)!;
    expect(r.entry.templaticalBlockType).toBe("image");
    expect(r.entry.status).toBe("converted");
    if (r.block.type !== "image") throw new Error("expected image block");
    expect(r.block.src).toBe(LINKED_SRC);
    expect(r.block.alt).toBe(LINKED_ALT);
    expect(r.block.linkUrl).toBe(LINKED_HREF);
    expect(r.block.type).not.toBe("button");
  });

  it("sets linkOpenInNewTab when the wrapping anchor targets _blank", () => {
    const { $, $el } = firstEl(
      `<a href="${LINKED_HREF}" target="_blank">` +
        `<img src="${LINKED_SRC}" alt="${LINKED_ALT}"></a>`,
      "a",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "image") throw new Error("expected image block");
    expect(r.block.linkOpenInNewTab).toBe(true);
  });

  it("omits linkOpenInNewTab when the wrapping anchor has no _blank target", () => {
    const { $, $el } = firstEl(
      `<a href="${LINKED_HREF}"><img src="${LINKED_SRC}" alt="${LINKED_ALT}"></a>`,
      "a",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "image") throw new Error("expected image block");
    expect("linkOpenInNewTab" in r.block).toBe(false);
  });
});

describe("convertElement — divider", () => {
  it("converts hr to divider block", () => {
    const { $, $el } = firstEl(
      '<hr style="border-top: 2px dashed #cccccc" />',
      "hr",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "divider") throw new Error("expected divider block");
    expect(r.block.lineStyle).toBe("dashed");
    expect(r.block.thickness).toBe(2);
    expect(r.block.color).toBe("#cccccc");
  });

  it("parses the border shorthand (thickness/style/color) when no border-top is set", () => {
    const { $, $el } = firstEl('<hr style="border:3px solid #999999" />', "hr");
    const r = convertElement($el, $)!;
    if (r.block.type !== "divider") throw new Error("expected divider block");
    expect(r.block.thickness).toBe(3);
    expect(r.block.lineStyle).toBe("solid");
    expect(r.block.color).toBe("#999999");
  });

  it("prefers border-top over the border shorthand and maps dotted style", () => {
    const { $, $el } = firstEl(
      '<hr style="border:1px solid #000000;border-top:4px dotted #abcdef" />',
      "hr",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "divider") throw new Error("expected divider block");
    expect(r.block.thickness).toBe(4);
    expect(r.block.lineStyle).toBe("dotted");
    expect(r.block.color).toBe("#abcdef");
  });

  it("falls back to defaults when no border styles are present", () => {
    // No border-top / border → parseBorderShorthand returns its own fallback
    // (width 0, solid, #000000). thickness 0 becomes 1 via `|| 1`; the
    // shorthand's #000000 color is truthy so it wins over the #e5e7eb default.
    const { $, $el } = firstEl("<hr />", "hr");
    const r = convertElement($el, $)!;
    if (r.block.type !== "divider") throw new Error("expected divider block");
    expect(r.block.thickness).toBe(1);
    expect(r.block.lineStyle).toBe("solid");
    expect(r.block.color).toBe("#000000");
  });
});

// What an <hr> draws decides what it imports as: a drawn top border is the
// line, a background with a height is the line when the border draws nothing,
// and an <hr> that draws neither only spaces content.
describe("convertElement — <hr> by what it draws", () => {
  function convert(style: string) {
    const { $, $el } = firstEl(`<hr style="${style}" />`, "hr");
    return convertElement($el, $, 600)!;
  }

  function spacerHeight(style: string): number {
    const { block } = convert(style);
    if (block.type !== "spacer") throw new Error(`expected a spacer`);
    return block.height;
  }

  it("draws the line with its background when the border draws nothing", () => {
    for (const [style, thickness, color] of [
      ["border: 0; height: 1px; background: #cccccc;", 1, "#cccccc"],
      ["border: none; height: 2px; background-color: #ddd;", 2, "#dddddd"],
    ] as const) {
      const { block, entry } = convert(style);
      if (block.type !== "divider") throw new Error("expected a divider");
      expect([block.thickness, block.color, block.lineStyle]).toEqual([
        thickness,
        color,
        "solid",
      ]);
      expect(entry).toEqual({
        sourceTag: "hr",
        templaticalBlockType: "divider",
        status: "converted",
      });
    }
  });

  // `border:0; border-bottom:1px solid #ccc` is a common email <hr>.
  it("draws the line with the bottom border when the top draws nothing", () => {
    for (const [style, thickness, color, lineStyle] of [
      ["border: 0; border-bottom: 1px solid #cccccc;", 1, "#cccccc", "solid"],
      ["border-bottom: 2px dashed #dddddd;", 2, "#dddddd", "dashed"],
    ] as const) {
      const { block, entry } = convert(style);
      if (block.type !== "divider") throw new Error("expected a divider");
      expect([block.thickness, block.color, block.lineStyle]).toEqual([
        thickness,
        color,
        lineStyle,
      ]);
      expect(entry.status).toBe("converted");
    }
  });

  it("applies border longhands over the shorthand", () => {
    for (const [style, thickness, color, lineStyle] of [
      [
        "border: 0; border-top: 1px solid transparent; border-top-color: #cccccc;",
        1,
        "#cccccc",
        "solid",
      ],
      [
        "border: none; border-top-width: 2px; border-top-style: dashed; border-top-color: #dddddd;",
        2,
        "#dddddd",
        "dashed",
      ],
      [
        "border: 0; border-width: 0 0 1px; border-style: solid; border-color: #eeeeee;",
        1,
        "#eeeeee",
        "solid",
      ],
    ] as const) {
      const { block } = convert(style);
      if (block.type !== "divider")
        throw new Error(`expected a divider: ${style}`);
      expect([block.thickness, block.color, block.lineStyle]).toEqual([
        thickness,
        color,
        lineStyle,
      ]);
    }
    expect(
      convert("border-top: 1px solid #cccccc; border-top-color: transparent;")
        .block.type,
    ).not.toBe("divider");
  });

  it("keeps a drawn top border over the bottom border", () => {
    const { block } = convert(
      "border-top: 1px solid #eeeeee; border-bottom: 3px solid #000000;",
    );
    if (block.type !== "divider") throw new Error("expected a divider");
    expect([block.thickness, block.color]).toEqual([1, "#eeeeee"]);
  });

  it("keeps a drawn top border over the background", () => {
    const { block } = convert(
      "border-top: 1px solid #eeeeee; height: 3px; background: #000000;",
    );
    if (block.type !== "divider") throw new Error("expected a divider");
    expect([block.thickness, block.color]).toEqual([1, "#eeeeee"]);
  });

  it("imports an <hr> that draws nothing as a spacer of the room it takes", () => {
    const { block, entry } = convert(
      "border: 0; border-top: 0px solid transparent; margin: 20px 0;",
    );
    expect(block.type).toBe("spacer");
    if (block.type !== "spacer") return;
    expect(block.height).toBe(40);
    expect(block.styles.padding).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(entry).toEqual({
      sourceTag: "hr",
      templaticalBlockType: "spacer",
      status: "converted",
      note: "The divider draws no line; imported as a 40px spacer.",
    });
  });

  it("counts margins, padding, height and a transparent border", () => {
    expect(
      spacerHeight(
        "border: none; margin-top: 10px; margin-bottom: 15px; padding: 5px 0;",
      ),
    ).toBe(35);
    expect(
      spacerHeight("border: 0; border-top: 10px solid transparent; margin: 0;"),
    ).toBe(10);
    expect(spacerHeight("border: 0; height: 4px; margin: 8px 0;")).toBe(20);
    expect(
      spacerHeight("border: 0; height: 2px; background: transparent;"),
    ).toBe(2);
    expect(spacerHeight("border: 0; margin: 6px 0 9px;")).toBe(15);
  });

  it("counts the room of transparent top and bottom borders", () => {
    expect(
      spacerHeight("border: 0; border-bottom: 10px solid transparent;"),
    ).toBe(10);
    expect(spacerHeight("border: 4px solid transparent;")).toBe(8);
  });

  // CSS drops a negative padding or height, so neither takes room away; a
  // negative margin is valid and does.
  it("leaves out a negative padding or height, never a negative margin", () => {
    expect(
      spacerHeight(
        "border: 0; border-top: 20px solid transparent; padding-top: -30px; padding-bottom: 5px;",
      ),
    ).toBe(25);
    expect(spacerHeight("border: 0; height: -10px; padding: 5px 0;")).toBe(10);
    expect(spacerHeight("border: 0; padding: 20px 0; margin-top: -5px;")).toBe(
      35,
    );
  });
});

describe("skippedElementEntry", () => {
  it("rejects whitespace inside CSS lengths while keeping adjacent zero units", () => {
    for (const maximum of ["0 px", "0 %"]) {
      const { $, $el } = firstEl(
        `<img src="https://example.com/image.png" style="width:300px;max-width:${maximum}" />`,
        "img",
      );
      expect(skippedElementEntry($el, $, 600)).toBeUndefined();
      const { block } = convertElement($el, $, 600)!;
      expect(block.type === "image" && block.width).toBe(300);
    }
    for (const maximum of ["0px", "0%"]) {
      const { $, $el } = firstEl(
        `<img src="https://example.com/image.png" style="width:300px;max-width:${maximum}" />`,
        "img",
      );
      expect(skippedElementEntry($el, $, 600)?.status).toBe("skipped");
    }
  });

  it("skips zero max-width in every supported length unit, but not time or grid units", () => {
    for (const unit of CSS_LENGTH_UNITS) {
      const { $, $el } = firstEl(
        `<img src="https://example.com/image.png" style="width:300px;max-width:0${unit}" />`,
        "img",
      );
      expect(skippedElementEntry($el, $, 600)?.status).toBe("skipped");
    }
    for (const unit of ["s", "fr"]) {
      const { $, $el } = firstEl(
        `<img src="https://example.com/image.png" style="width:300px;max-width:0${unit}" />`,
        "img",
      );
      expect(skippedElementEntry($el, $, 600)).toBeUndefined();
      const { block } = convertElement($el, $, 600)!;
      expect(block.type === "image" && block.width).toBe(300);
    }
  });
  it("skips an <img> that a zero max-width draws at no width", () => {
    const { $, $el } = firstEl(
      '<img src="x" style="width:300px;max-width:0px" />',
      "img",
    );
    expect(skippedElementEntry($el, $)).toEqual({
      sourceTag: "img",
      templaticalBlockType: null,
      status: "skipped",
      note: "The image's max-width of zero draws nothing.",
    });
  });

  it("keeps an <img> whose min-width lifts it over a zero max-width", () => {
    const { $, $el } = firstEl(
      '<img src="x" style="width:300px;max-width:0;min-width:120px" />',
      "img",
    );
    expect(skippedElementEntry($el, $)).toBeUndefined();
    const { block, entry } = convertElement($el, $, 600)!;
    expect(block.type === "image" && block.width).toBe(120);
    expect(entry.status).toBe("converted");
  });

  it("keeps an <img> whose max-width is none", () => {
    const { $, $el } = firstEl(
      '<img src="x" style="width:300px;max-width:none" />',
      "img",
    );
    expect(skippedElementEntry($el, $)).toBeUndefined();
  });

  // A negative margin pulls content up; a spacer can't be negative, and MJML
  // rejects a negative mj-spacer height.
  it("skips an <hr> whose margins add up to less than nothing", () => {
    const { $, $el } = firstEl(
      '<hr style="border: 0; margin: -10px 0;" />',
      "hr",
    );
    expect(skippedElementEntry($el, $)?.status).toBe("skipped");
    const { block } = convertElement($el, $, 600)!;
    expect(block.type === "spacer" && block.height).toBe(0);
  });

  // A longhand alone declares the border, so the browser's default line no
  // longer applies.
  it("skips an <hr> whose padding longhands zero out the shorthand", () => {
    const { $, $el } = firstEl(
      '<hr style="border: 0; padding: 10px 0; padding-top: 0; padding-bottom: 0;" />',
      "hr",
    );
    expect(skippedElementEntry($el, $)?.status).toBe("skipped");
  });

  it("skips an <hr> whose border is a zero length in another unit", () => {
    const { $, $el } = firstEl('<hr style="border: 0em;" />', "hr");
    expect(skippedElementEntry($el, $)?.status).toBe("skipped");
  });

  it("skips an <hr> whose only border style is a 0 border-width", () => {
    const { $, $el } = firstEl('<hr style="border-width: 0;" />', "hr");
    expect(skippedElementEntry($el, $)?.status).toBe("skipped");
  });

  it("skips an <hr> that draws nothing and takes no space", () => {
    const { $, $el } = firstEl('<hr style="border: 0; margin: 0;" />', "hr");
    expect(skippedElementEntry($el, $)).toEqual({
      sourceTag: "hr",
      templaticalBlockType: null,
      status: "skipped",
      note: "The divider draws no line and takes no space.",
    });
  });

  it("leaves an <hr> that draws a line or takes space to convertElement", () => {
    for (const html of [
      "<hr />",
      '<hr style="border: 0; height: 1px; background: #cccccc;" />',
      '<hr style="border: 0; margin: 10px 0;" />',
      '<hr style="border: 0; border-bottom: 1px solid #cccccc;" />',
    ]) {
      const { $, $el } = firstEl(html, "hr");
      expect([html, skippedElementEntry($el, $)]).toEqual([html, undefined]);
    }
  });
});

describe("convertElement — divider width", () => {
  function dividerFrom(html: string, room?: number) {
    const { $, $el } = firstEl(html, "hr");
    const r = convertElement($el, $, room)!;
    if (r.block.type !== "divider") throw new Error("expected divider block");
    return { block: r.block, entry: r.entry };
  }

  function widthOf(html: string, room?: number) {
    return dividerFrom(html, room).block.width;
  }

  const CONVERTED = {
    sourceTag: "hr",
    templaticalBlockType: "divider",
    status: "converted",
  };

  function approximated(note: string) {
    return { ...CONVERTED, status: "approximated", note };
  }

  it("spans the column when the <hr> states no width", () => {
    const { block, entry } = dividerFrom("<hr />");
    expect(block.width).toBe("full");
    expect(entry).toEqual(CONVERTED);
  });

  it("spans the column at 100% or auto, stated as an attribute or a style", () => {
    expect(widthOf('<hr width="100%" />')).toBe("full");
    expect(widthOf('<hr style="width:100%" />')).toBe("full");
    // `auto` is how a block-level <hr> renders when nothing sets a width.
    expect(dividerFrom('<hr style="width:auto" />')).toEqual({
      block: expect.objectContaining({ width: "full" }),
      entry: CONVERTED,
    });
  });

  it("keeps any other percentage as a share of the column, to two decimals", () => {
    expect(widthOf('<hr width="50%" />')).toBe("50%");
    expect(widthOf('<hr style="width: 33.5%" />')).toBe("33.5%");
    expect(widthOf('<hr style="width:33.3333%" />')).toBe("33.33%");
    expect(widthOf('<hr width="0%" />')).toBe("0%");
    expect(dividerFrom('<hr width="50%" />').entry).toEqual(CONVERTED);
  });

  it("clamps a percentage to 0–100 and reports the clamp", () => {
    expect(dividerFrom('<hr width="150%" />')).toEqual({
      block: expect.objectContaining({ width: "full" }),
      entry: approximated("Divider width 150% was clamped to 100%."),
    });
    expect(dividerFrom('<hr style="width:-10%" />')).toEqual({
      block: expect.objectContaining({ width: "0%" }),
      entry: approximated("Divider width -10% was clamped to 0%."),
    });
  });

  it("imports an unreadable width as the full column and reports it", () => {
    expect(dividerFrom('<hr style="width:20em" />')).toEqual({
      block: expect.objectContaining({ width: "full" }),
      entry: approximated(
        'Divider width "20em" could not be read; imported as full width.',
      ),
    });
  });

  it("keeps a pixel width in pixels", () => {
    expect(widthOf('<hr width="200" />')).toBe(200);
    expect(widthOf('<hr style="width:120px" />')).toBe(120);
    expect(dividerFrom('<hr width="200" />').entry).toEqual(CONVERTED);
  });

  it("clamps a negative pixel width to 0 and reports it", () => {
    expect(dividerFrom('<hr style="width:-20px" />')).toEqual({
      block: expect.objectContaining({ width: 0 }),
      entry: approximated("Divider width -20px was clamped to 0px."),
    });
  });

  it("reads the style before the attribute", () => {
    // CSS beats a presentational attribute in every browser.
    expect(widthOf('<hr width="50%" style="width:200px" />')).toBe(200);
  });

  it("spans the column when a pixel width reaches the room the line has", () => {
    expect(widthOf('<hr width="300" />', 300)).toBe("full");
    expect(widthOf('<hr style="width:400px" />', 300)).toBe("full");
    expect(widthOf('<hr width="299" />', 300)).toBe(299);
  });

  it("takes the divider's own side padding out of the room", () => {
    // mj-divider draws 100% across its column less its own padding.
    expect(widthOf('<hr width="280" style="padding:0 10px" />', 300)).toBe(
      "full",
    );
    expect(widthOf('<hr width="279" style="padding:0 10px" />', 300)).toBe(279);
  });

  it("keeps a pixel width when the room is unknown", () => {
    expect(widthOf('<hr width="900" />')).toBe(900);
  });

  it("reports a partial divider the source aligns left or right", () => {
    const left = approximated(
      "The source aligns this divider left; Templatical centres every divider.",
    );
    expect(dividerFrom('<hr width="50%" align="left" />').entry).toEqual(left);
    // Margins that are not auto leave the line at the start of the column.
    expect(dividerFrom('<hr style="width:50%;margin:0" />').entry).toEqual(
      left,
    );
    expect(
      dividerFrom('<hr style="width:200px;margin:0 0 0 auto" />').entry,
    ).toEqual(
      approximated(
        "The source aligns this divider right; Templatical centres every divider.",
      ),
    );
  });

  it("does not report a centred or a full-width divider's alignment", () => {
    expect(dividerFrom('<hr width="50%" />').entry).toEqual(CONVERTED);
    expect(dividerFrom('<hr style="width:50%;margin:0 auto" />').entry).toEqual(
      CONVERTED,
    );
    // CSS margins beat the presentational attribute.
    expect(
      dividerFrom('<hr width="50%" align="left" style="margin:8px auto" />')
        .entry,
    ).toEqual(CONVERTED);
    expect(dividerFrom('<hr style="margin:0" />').entry).toEqual(CONVERTED);
    expect(
      dividerFrom('<hr width="300" style="margin:0" />', 300).entry,
    ).toEqual(CONVERTED);
  });
});

describe("convertElement — empty text containers return null", () => {
  it("returns null for an empty <p> with no media children", () => {
    const { $, $el } = firstEl("<td><p></p></td>", "p");
    expect(convertElement($el, $)).toBeNull();
  });

  it("returns null for a whitespace-only <span>", () => {
    const { $, $el } = firstEl("<span>   </span>", "span");
    expect(convertElement($el, $)).toBeNull();
  });

  it("returns null for an empty <div> with no media children", () => {
    const { $, $el } = firstEl("<div></div>", "div");
    expect(convertElement($el, $)).toBeNull();
  });

  it("still converts an empty <span> that wraps an image", () => {
    // The null guard only fires when there is no text AND no img/a descendant.
    const { $, $el } = firstEl(
      '<span><img src="https://x/x.png" alt="" /></span>',
      "span",
    );
    const r = convertElement($el, $)!;
    expect(r.entry.templaticalBlockType).toBe("paragraph");
    expect(r.entry.status).toBe("converted");
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("<img");
  });
});

describe("convertElement — fallback", () => {
  it("unknown element produces html-fallback", () => {
    const { $, $el } = firstEl("<custom-tag>x</custom-tag>", "custom-tag");
    const r = convertElement($el, $)!;
    expect(r.entry.status).toBe("html-fallback");
    expect(r.entry.templaticalBlockType).toBe("html");
    if (r.block.type !== "html") throw new Error("expected html block");
    expect(r.block.content).toContain("custom-tag");
  });
});

describe("convertHtmlFallback", () => {
  it("returns html block containing element outerHTML", () => {
    const { $, $el } = firstEl("<section>raw</section>", "section");
    const block = convertHtmlFallback($el, $, "preserved");
    if (block.type !== "html") throw new Error("expected html block");
    expect(block.content).toContain("section");
    expect(block.content).toContain("raw");
    expect(block.content).toContain("preserved");
  });
});

describe("looksLikeButton", () => {
  it("matches background-color", () => {
    expect(looksLikeButton({ "background-color": "#ff0000" })).toBe(true);
  });
  it("matches padding", () => {
    expect(looksLikeButton({ padding: "10px" })).toBe(true);
  });
  it("matches border-radius", () => {
    expect(looksLikeButton({ "border-radius": "6px" })).toBe(true);
  });
  it("matches inline-block display", () => {
    expect(looksLikeButton({ display: "inline-block" })).toBe(true);
  });
  it("does not match plain text styles", () => {
    expect(looksLikeButton({ color: "#000000" })).toBe(false);
  });
});

describe("isProseAnchor", () => {
  function anchor(html: string) {
    return firstEl(`<table><tr><td>${html}</td></tr></table>`, "a").$el;
  }

  it("reads an unstyled link with text as prose", () => {
    expect(
      isProseAnchor(anchor('<a href="https://x.test/go">read on</a>')),
    ).toBe(true);
  });

  it("reads a link styled only for colour as prose", () => {
    expect(
      isProseAnchor(
        anchor('<a style="color:#2b8a3e" href="https://x.test/go">read on</a>'),
      ),
    ).toBe(true);
  });

  it("reads an in-page anchor with text as prose", () => {
    // No href at all. Folding still keeps more than the per-element path,
    // which reads the anchor's inner HTML and drops the element.
    expect(isProseAnchor(anchor('<a name="top">Back to top</a>'))).toBe(true);
  });

  it("refuses a link the source styled as a button", () => {
    // Every arm of `looksLikeButton`, so the fold cannot swallow a call to
    // action however the source declared one.
    expect(
      isProseAnchor(
        anchor('<a style="background:#ff0000" href="https://x.test">Buy</a>'),
      ),
    ).toBe(false);
    expect(
      isProseAnchor(
        anchor('<a style="padding:8px 16px" href="https://x.test">Buy</a>'),
      ),
    ).toBe(false);
    expect(
      isProseAnchor(
        anchor('<a style="border-radius:6px" href="https://x.test">Buy</a>'),
      ),
    ).toBe(false);
    expect(
      isProseAnchor(
        anchor('<a style="display:inline-block" href="https://x.test">Buy</a>'),
      ),
    ).toBe(false);
  });

  it("refuses a link carrying no text of its own", () => {
    // `convertInlineRun` emits nothing for a run with no text, so an
    // image-only link must stay a block rather than folding into one.
    expect(
      isProseAnchor(
        anchor(
          '<a href="https://x.test/go"><img src="https://x.test/p.png"></a>',
        ),
      ),
    ).toBe(false);
  });

  it("refuses a link that wraps an image plus text", () => {
    // Folding would keep the image as raw markup inside a paragraph. The
    // image is a first-class block with linkUrl; the text is a sibling.
    expect(
      isProseAnchor(
        anchor(
          '<a href="https://shop.test/autumn">' +
            '<img src="https://cdn.test/autumn-hero.jpg" alt="Autumn sale banner">' +
            "Shop now</a>",
        ),
      ),
    ).toBe(false);
  });

  it("refuses a link whose text is only whitespace", () => {
    expect(isProseAnchor(anchor('<a href="https://x.test/go">  </a>'))).toBe(
      false,
    );
  });
});

describe("isSpacerCell", () => {
  it("matches empty td with explicit height", () => {
    const { $el } = firstEl(
      '<table><tr><td height="20"></td></tr></table>',
      "td",
    );
    expect(isSpacerCell($el)).toBe(true);
  });

  it("does not match cell with text", () => {
    const { $el } = firstEl(
      '<table><tr><td height="20">hi</td></tr></table>',
      "td",
    );
    expect(isSpacerCell($el)).toBe(false);
  });

  it("does not match cell containing img", () => {
    const { $el } = firstEl(
      '<table><tr><td height="20"><img src="x" /></td></tr></table>',
      "td",
    );
    expect(isSpacerCell($el)).toBe(false);
  });

  it("does not match cell without height", () => {
    const { $el } = firstEl("<table><tr><td></td></tr></table>", "td");
    expect(isSpacerCell($el)).toBe(false);
  });
});

describe("isButtonCell", () => {
  const imageSrc = "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
  it("matches td with single styled anchor", () => {
    const { $, $el } = firstEl(
      '<table><tr><td><a href="x" style="background:#ff0000;padding:10px">Go</a></td></tr></table>',
      "td",
    );
    const r = isButtonCell($el, $);
    expect(r.match).toBe(true);
    expect(r.anchor).toBeDefined();
  });

  it("matches td with bg+plain anchor (cell-styled button)", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#ff0000;padding:10px;border-radius:4px"><a href="x">Go</a></td></tr></table>',
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(true);
  });

  it("does not match td with multiple anchors", () => {
    const { $, $el } = firstEl(
      '<table><tr><td><a href="a">A</a><a href="b">B</a></td></tr></table>',
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("does not match td with plain anchor and no styling", () => {
    const { $, $el } = firstEl(
      '<table><tr><td><a href="x">link</a></td></tr></table>',
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("does not classify a styled cell as a button when its anchor has no href", () => {
    // Legacy email patterns wrap a styled link-like span in a <td> with
    // background/padding/radius. Without an href, treating it as a button
    // produces a clickable element with href="#", which is wrong — it
    // should fall through to the regular text-conversion path.
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#ff0000;padding:10px;border-radius:4px"><a>Go</a></td></tr></table>',
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("does not classify a styled cell as a button when its anchor has empty href", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#ff0000;padding:10px;border-radius:4px"><a href="">Go</a></td></tr></table>',
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("matches a styled cell whose entire text is the anchor's", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#0b7285;padding:14px">' +
        '<a href="https://events.test/claim">Claim your seat</a>' +
        "</td></tr></table>",
      "td",
    );
    const r = isButtonCell($el, $);
    expect(r.match).toBe(true);
    expect(r.anchor?.attr("href")).toBe("https://events.test/claim");
  });

  it("matches a styled cell whose text differs from the anchor's only by whitespace", () => {
    // Nested tags and source indentation add whitespace that never renders,
    // so the comparison normalises both sides.
    const { $, $el } = firstEl(
      '<table><tr><td style="padding:14px">\n  ' +
        '<a href="https://events.test/claim">Claim\n  your seat</a>\n' +
        "</td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(true);
  });

  it("does not classify a styled cell as a button when the anchor is a fragment of its prose", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#0b7285;padding:14px">' +
        'Read the <a href="https://legal.test/terms">terms</a> before you continue' +
        "</td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("does not classify an outer cell as a button when it wraps a nested button cell plus prose", () => {
    // `find("a")` matches at any depth, so a callout cell holding copy and a
    // nested CTA cell reaches the cell-styling arm too.
    const { $, $el } = firstEl(
      '<table><tr><td style="padding:14px">Callout copy about the offer' +
        '<table><tr><td style="padding:10px">' +
        '<a href="https://shop.test/buy">Purchase Now</a>' +
        "</td></tr></table></td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("does not classify a cell as a button when a self-styled anchor sits in its prose", () => {
    // The anchor-styling arm carries the same whole-cell requirement: its own
    // background says the link is a button, not that the link is the cell.
    const { $, $el } = firstEl(
      "<table><tr><td>Callout copy about the offer " +
        '<a href="https://shop.test/buy" ' +
        'style="background:#0b7285;padding:12px 20px">Purchase Now</a>' +
        "</td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("still matches a sole styled anchor inside otherwise empty wrappers", () => {
    const { $, $el } = firstEl(
      "<table><tr><td><div><p>" +
        '<a href="https://shop.test/buy" style="background:#0b7285;padding:12px 20px">Buy</a>' +
        "</p></div></td></tr></table>",
      "td",
    );
    const r = isButtonCell($el, $);
    expect(r.match).toBe(true);
    expect(r.anchor?.attr("href")).toBe("https://shop.test/buy");
  });

  it("still matches an anchor carrying its own button styling in a whole-cell position", () => {
    // Negative control for the anchor-styling arm: the whole-cell requirement
    // must not stop a self-styled CTA being read as a button.
    const { $, $el } = firstEl(
      '<table><tr><td><a href="https://shop.test/buy" ' +
        'style="background:#0b7285;padding:12px 20px;border-radius:9px">Purchase Now</a>' +
        "</td></tr></table>",
      "td",
    );
    const r = isButtonCell($el, $);
    expect(r.match).toBe(true);
    expect(r.anchor?.attr("href")).toBe("https://shop.test/buy");
  });

  it("does not match a cell whose entire content is a linked image", () => {
    // `isWholeCellAnchor` compares normalised text; an `<a><img></a>` is
    // `"" === ""` and would otherwise pass. A button labelled from that
    // empty text is the factory default and the image is discarded.
    const { $, $el } = firstEl(
      "<table><tr><td>" +
        '<a href="https://shop.test/autumn">' +
        '<img src="https://cdn.test/autumn-hero.jpg" alt="Autumn sale banner">' +
        "</a></td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("does not match a cell whose entire content is a styled linked image", () => {
    const { $, $el } = firstEl(
      "<table><tr><td>" +
        '<a style="background:#f00;padding:8px 16px" href="https://shop.test/autumn">' +
        '<img src="https://cdn.test/autumn-hero.jpg" alt="Autumn sale banner">' +
        "</a></td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("does not match a styled cell wrapping a linked image", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#f00;padding:8px 16px">' +
        '<a href="https://shop.test/autumn">' +
        '<img src="https://cdn.test/autumn-hero.jpg" alt="Autumn sale banner">' +
        "</a></td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("does not match a styled anchor wrapping an image plus text", () => {
    const { $, $el } = firstEl(
      "<table><tr><td>" +
        '<a style="background:#f00;padding:8px 16px" href="https://shop.test/autumn">' +
        '<img src="https://cdn.test/autumn-hero.jpg" alt="Autumn sale banner">' +
        "Shop now</a></td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("matches a padded coloured cell whose only extra node is a zero-height undrawn divider", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#0b7285;padding:14px">' +
        '<hr style="border:0;height:0;margin:0">' +
        '<a href="https://shop.test/buy">Buy</a>' +
        "</td></tr></table>",
      "td",
    );
    const r = isButtonCell($el, $);
    expect(r.match).toBe(true);
    expect(r.anchor?.attr("href")).toBe("https://shop.test/buy");
  });

  it("matches a painted button cell beside a skipped image", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#0b7285;padding:14px">' +
        `<img src="${imageSrc}" style="width:300px;max-width:0">` +
        '<a href="https://shop.test/buy">Buy</a>' +
        "</td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(true);
  });

  it("uses known column width when deciding whether a tiny image blocks a button", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#0b7285;padding:14px">' +
        `<img src="${imageSrc}" style="width:300px;max-width:0.01%">` +
        '<a href="https://shop.test/buy">Buy</a>' +
        "</td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $, 600).match).toBe(true);
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("keeps a zero-width image with height as cell content", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#0b7285;padding:14px">' +
        `<img src="${imageSrc}" style="width:300px;max-width:0;height:20px">` +
        '<a href="https://shop.test/buy">Buy</a>' +
        "</td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("keeps a visible image as cell content beside a link", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#0b7285;padding:14px">' +
        `<img src="${imageSrc}" width="40">` +
        '<a href="https://shop.test/buy">Buy</a>' +
        "</td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });

  it("does not match a padded coloured cell that holds a drawn divider beside the anchor", () => {
    const { $, $el } = firstEl(
      '<table><tr><td style="background:#0b7285;padding:14px">' +
        "<hr>" +
        '<a href="https://shop.test/buy">Buy</a>' +
        "</td></tr></table>",
      "td",
    );
    expect(isButtonCell($el, $).match).toBe(false);
  });
});

describe("isInlineContent", () => {
  it("reads a bare text node as inline content", () => {
    const { nodes } = cellNodes("just text");
    expect(nodes.map(isInlineContent)).toEqual([true]);
  });

  it("reads every inline formatting tag as inline content", () => {
    const { nodes } = cellNodes(
      "<br><em>e</em><strong>s</strong><i>i</i><b>b</b><u>u</u>" +
        "<small>sm</small><sub>sb</sub><sup>sp</sup>",
    );
    expect(nodes.map((node) => (node as Element).tagName)).toEqual([
      "br",
      "em",
      "strong",
      "i",
      "b",
      "u",
      "small",
      "sub",
      "sup",
    ]);
    expect(nodes.map(isInlineContent)).toEqual([
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
  });

  it("excludes <a>, which is classified by isProseAnchor instead", () => {
    // An anchor is not unconditionally inline: a styled one is a button. So
    // the cell walk asks `isProseAnchor` per anchor, and this predicate keeps
    // reading `<a>` as a block — which is also what `packagingTablesOf`
    // needs, since a cell holding a link has content that must not be
    // discarded as packaging.
    const { nodes } = cellNodes('<a href="https://x.test/go">link</a>');
    expect(nodes.map(isInlineContent)).toEqual([false]);
  });

  it("excludes block-producing and unknown elements", () => {
    const { nodes } = cellNodes(
      "<p>p</p><div>d</div><span>s</span><h2>h</h2>" +
        '<img src="https://x.test/a.jpg"><hr><table></table><marquee>m</marquee>',
    );
    expect(nodes.map(isInlineContent)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("excludes a comment node", () => {
    const { nodes } = cellNodes("<!-- *|IF:X|* -->");
    expect(nodes.map((node) => node.type)).toEqual(["comment"]);
    expect(nodes.map(isInlineContent)).toEqual([false]);
  });
});

describe("convertInlineRun", () => {
  it("builds one paragraph from a run, styled by the cell that holds it", () => {
    const { $, $cell, nodes } = cellNodes(
      "Lead <strong>copy</strong>",
      'style="padding:8px 12px;color:#ff0000;font-size:22px;text-align:right"',
    );
    const r = convertInlineRun(nodes, $cell, $);
    expect(r).not.toBeNull();
    expect(r!.entry).toEqual({
      sourceTag: "td",
      templaticalBlockType: "paragraph",
      status: "converted",
    });
    if (r!.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    // The run's own markup survives inside the wrapping <p>; the cell's
    // colour, size and alignment are what style it.
    expect(r!.block.content).toBe(
      '<p style="text-align: right">' +
        '<span style="font-size: 22px; color: #ff0000">' +
        "Lead <strong>copy</strong>" +
        "</span></p>",
    );
    // The cell's padding is not the run's own. The cell walk insets every
    // block the cell holds by it, so reading it here as well would count it
    // twice for bare text and not at all for the blocks beside it.
    expect(r!.block.styles.padding).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
  });

  it("keeps a line break inside the paragraph rather than beside it", () => {
    const { $, $cell, nodes } = cellNodes("Hello<br>World");
    const r = convertInlineRun(nodes, $cell, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toBe("<p>Hello<br>World</p>");
  });

  it("reports the cell's own tag, so a <th> is not reported as a <td>", () => {
    const $ = load("<table><tr><th>Header <em>copy</em></th></tr></table>");
    const $cell = $("th").first() as unknown as Cheerio<Element>;
    const r = convertInlineRun($cell.contents().toArray(), $cell, $)!;
    expect(r.entry.sourceTag).toBe("th");
  });

  it("returns null for a run carrying no text", () => {
    const { $, $cell, nodes } = cellNodes("&nbsp;<br><br>");
    expect(convertInlineRun(nodes, $cell, $)).toBeNull();
  });
});

describe("convertElement — a container wrapping one block-level element", () => {
  it("types a heading the container wraps, rather than burying it in a paragraph", () => {
    const { $, $el } = firstEl("<div><h3>Wrapped heading</h3></div>", "div");
    const r = convertElement($el, $)!;
    expect(r.entry).toEqual({
      sourceTag: "h3",
      templaticalBlockType: "title",
      status: "converted",
    });
    if (r.block.type !== "title") throw new Error("expected title block");
    // `level: 3` is off the factory default (2), so this cannot pass on a
    // default that merely survived.
    expect(r.block.level).toBe(3);
    expect(r.block.content).toBe("<p>Wrapped heading</p>");
  });

  it("reads <center> and <main> as containers too, from the one container list", () => {
    const center = firstEl("<center><h4>Centered</h4></center>", "center");
    const rc = convertElement(center.$el, center.$)!;
    expect(rc.entry.sourceTag).toBe("h4");
    if (rc.block.type !== "title") throw new Error("expected title block");
    expect(rc.block.level).toBe(4);

    const main = firstEl("<main><h3>Main</h3></main>", "main");
    const rm = convertElement(main.$el, main.$)!;
    expect(rm.entry.sourceTag).toBe("h3");
    if (rm.block.type !== "title") throw new Error("expected title block");
    expect(rm.block.level).toBe(3);
  });

  it("carries the container's styling onto the element that takes its place", () => {
    const { $, $el } = firstEl(
      '<div style="color:#ff0000;text-align:center;font-family:Georgia, serif;padding:7px">' +
        '<h3 style="margin:0">Styled heading</h3>' +
        "</div>",
      "div",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "title") throw new Error("expected title block");
    expect(r.block.color).toBe("#ff0000");
    expect(r.block.textAlign).toBe("center");
    expect(r.block.fontFamily).toBe("Georgia");
    expect(r.block.styles.padding).toEqual({
      top: 7,
      right: 7,
      bottom: 7,
      left: 7,
    });
  });

  it("lets the element's own declarations win over the container's", () => {
    const { $, $el } = firstEl(
      '<div style="color:#ff0000;text-align:center">' +
        '<h3 style="color:#0000ff;text-align:right">Own styling</h3>' +
        "</div>",
      "div",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "title") throw new Error("expected title block");
    expect(r.block.color).toBe("#0000ff");
    expect(r.block.textAlign).toBe("right");
  });

  it("treats `inherit` as stating nothing, so the container's value survives", () => {
    // mjml@5 emits exactly this shape: every visual property on the wrapper,
    // and `inherit` on the heading. Letting `inherit` shadow the wrapper drops
    // the colour and reads the alignment off nothing.
    const { $, $el } = firstEl(
      '<div style="font-family:Arial, sans-serif;font-size:22px;text-align:center;color:#ff0000">' +
        '<h3 style="margin:0;font-size:inherit;color:inherit;line-height:inherit;font-weight:700">Inheriting heading</h3>' +
        "</div>",
      "div",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "title") throw new Error("expected title block");
    expect(r.block.color).toBe("#ff0000");
    expect(r.block.textAlign).toBe("center");
    expect(r.block.fontFamily).toBe("Arial");
  });

  it("unwraps through nested containers, accumulating their styling", () => {
    const { $, $el } = firstEl(
      '<div style="color:#ff0000">' +
        '<div style="text-align:right"><h4>Deeply wrapped</h4></div>' +
        "</div>",
      "div",
    );
    const r = convertElement($el, $)!;
    expect(r.entry.sourceTag).toBe("h4");
    if (r.block.type !== "title") throw new Error("expected title block");
    expect(r.block.level).toBe(4);
    expect(r.block.content).toBe("<p>Deeply wrapped</p>");
    expect(r.block.color).toBe("#ff0000");
    expect(r.block.textAlign).toBe("right");
  });

  it("tolerates whitespace and comments around the element", () => {
    const { $, $el } = firstEl(
      "<div>\n  <!-- merge tag -->\n  <h3>Spaced heading</h3>\n</div>",
      "div",
    );
    const r = convertElement($el, $)!;
    expect(r.entry.sourceTag).toBe("h3");
    if (r.block.type !== "title") throw new Error("expected title block");
    expect(r.block.content).toBe("<p>Spaced heading</p>");
  });

  it("reads a bare &nbsp; as whitespace, as the rest of the package does", () => {
    const { $, $el } = firstEl(
      "<div>&nbsp;<h3>Padded heading</h3></div>",
      "div",
    );
    const r = convertElement($el, $)!;
    expect(r.entry.sourceTag).toBe("h3");
    if (r.block.type !== "title") throw new Error("expected title block");
    expect(r.block.content).toBe("<p>Padded heading</p>");
  });

  it("skips a container wrapping an empty heading, as it skips an empty container", () => {
    const wrapped = firstEl("<div><h3></h3></div>", "div");
    expect(convertElement(wrapped.$el, wrapped.$)).toBeNull();

    const bare = firstEl("<div></div>", "div");
    expect(convertElement(bare.$el, bare.$)).toBeNull();
  });
});

describe("convertElement — a container it must not unwrap", () => {
  it("leaves two block-level children alone", () => {
    const { $, $el } = firstEl("<div><h3>Title</h3><p>Prose</p></div>", "div");
    const r = convertElement($el, $)!;
    expect(r.entry.sourceTag).toBe("div");
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("<h3>Title</h3>");
    expect(r.block.content).toContain("<p>Prose</p>");
  });

  it("leaves lead text beside the element alone", () => {
    const { $, $el } = firstEl("<div>Lead text<h3>Title</h3></div>", "div");
    const r = convertElement($el, $)!;
    expect(r.entry.sourceTag).toBe("div");
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("Lead text");
    expect(r.block.content).toContain("<h3>Title</h3>");
  });

  it("leaves a rendering inline sibling alone", () => {
    const { $, $el } = firstEl("<div><br><h3>Title</h3></div>", "div");
    const r = convertElement($el, $)!;
    expect(r.entry.sourceTag).toBe("div");
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("<br>");
    expect(r.block.content).toContain("<h3>Title</h3>");
  });

  it("leaves a container holding a table alone", () => {
    const { $, $el } = firstEl(
      "<div><table><tr><td><h3>In a cell</h3></td></tr></table></div>",
      "div",
    );
    const r = convertElement($el, $)!;
    expect(r.entry.sourceTag).toBe("div");
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("<table>");
  });

  it("leaves a container alone when the table sits inside the heading", () => {
    // The one shape where refusing a table-holding container decides the
    // outcome on its own: the sole child *is* an unwrappable heading, and the
    // table is below it. Both traversals descend a container holding a table,
    // so this subtree belongs to them — typing it as a title here would claim
    // a mapping for markup `convertElement` never owns, and put a whole table
    // inside a title block.
    const { $, $el } = firstEl(
      '<div><h3>Heading <table role="presentation"><tr><td>cell</td></tr></table></h3></div>',
      "div",
    );
    const r = convertElement($el, $)!;
    expect(r.entry).toEqual({
      sourceTag: "div",
      templaticalBlockType: "paragraph",
      status: "converted",
    });
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("<h3>Heading ");
  });

  it("leaves an mjml column container alone", () => {
    // A `div.mj-column-per-*` holds a whole table, which is what keeps it out
    // of this rule: unwrapping it would hand `convertElement` a <table> it has
    // no mapping for, and the traversals reach its rows through the container
    // descent instead.
    const { $, $el } = firstEl(
      '<div class="mj-column-per-50 mj-outlook-group-fix" style="width:100%">' +
        "<table><tbody><tr><td><div><h3>Column copy</h3></div></td></tr></tbody></table>" +
        "</div>",
      "div",
    );
    const r = convertElement($el, $)!;
    expect(r.entry.sourceTag).toBe("div");
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toContain("<table>");
  });

  it("leaves a wrapped <p> alone, keeping the attributes it carries", () => {
    // `p` is deliberately outside the unwrap set. `convertParagraph` reads an
    // element's inner HTML, so unwrapping the <p> would drop it and every
    // attribute on it, where mapping the container keeps that markup inside
    // the paragraph's content — and a wrapped <p> is already a paragraph, so
    // there is no typing defect to trade it for.
    const { $, $el } = firstEl(
      '<div style="text-align:center"><p class="lead" dir="ltr">Wrapped copy</p></div>',
      "div",
    );
    const r = convertElement($el, $)!;
    expect(r.entry).toEqual({
      sourceTag: "div",
      templaticalBlockType: "paragraph",
      status: "converted",
    });
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toBe(
      '<p class="lead" dir="ltr" style="text-align: center">Wrapped copy</p>',
    );
  });

  it("leaves a wrapped image alone", () => {
    // `img` is outside the unwrap set for the same reason: a wrapped image
    // already keeps its markup inside the paragraph, and admitting it would
    // widen a heading-typing rule into image mapping.
    const { $, $el } = firstEl(
      '<div><img src="hero.png" alt="Hero" width="600"></div>',
      "div",
    );
    const r = convertElement($el, $)!;
    expect(r.entry.sourceTag).toBe("div");
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toBe(
      '<p><img src="hero.png" alt="Hero" width="600"></p>',
    );
  });

  it("leaves a container of prose alone", () => {
    const { $, $el } = firstEl(
      '<div><span style="font-weight:bold">inline only</span></div>',
      "div",
    );
    const r = convertElement($el, $)!;
    expect(r.entry).toEqual({
      sourceTag: "div",
      templaticalBlockType: "paragraph",
      status: "converted",
    });
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toBe(
      '<p><span style="font-weight:bold">inline only</span></p>',
    );
  });

  it("leaves an unknown element wrapping one block-level element alone", () => {
    const { $, $el } = firstEl("<article><h3>Title</h3></article>", "article");
    const r = convertElement($el, $)!;
    expect(r.entry).toEqual({
      sourceTag: "article",
      templaticalBlockType: "html",
      status: "html-fallback",
      note: 'Unknown element "article" preserved as HTML block.',
    });
    if (r.block.type !== "html") throw new Error("expected html block");
    expect(r.block.content).toContain("<h3>Title</h3>");
  });
});

describe("font stacks", () => {
  it("keeps a non-built-in font stack on a title, re-quoted with single quotes", () => {
    const { $, $el } = firstEl(
      '<h1 style="font-family:&quot;Helvetica Neue&quot;, Arial, sans-serif">Hi</h1>',
      "h1",
    );
    const r = convertElement($el, $)!;
    if (r.block.type !== "title") throw new Error("expected title block");
    expect(r.block.fontFamily).toBe("'Helvetica Neue', Arial, sans-serif");
  });

  it("carries the whole stack into a paragraph run's font span", () => {
    // The source's `"` comes out as `'`, so the stack can't end the span's
    // double-quoted style attribute.
    const { $, $cell, nodes } = cellNodes(
      "Body copy",
      'style="font-family:&quot;Helvetica Neue&quot;, Montserrat, sans-serif;font-size:22px"',
    );
    const r = convertInlineRun(nodes, $cell, $)!;
    if (r.block.type !== "paragraph")
      throw new Error("expected paragraph block");
    expect(r.block.content).toBe(
      "<p><span style=\"font-size: 22px; font-family: 'Helvetica Neue', Montserrat, sans-serif\">" +
        "Body copy</span></p>",
    );
  });
});
