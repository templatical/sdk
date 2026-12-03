import { describe, expect, it } from "vitest";
import { inferTextBlock, stripTags } from "../content-inference";
import { expectLinear } from "./expectLinear";

describe("inferTextBlock closing-tag scan", () => {
  it("finds the closing tag in the original string when lowercasing changes its length", () => {
    expect(inferTextBlock("<h1>İ</h1>")).toEqual({
      kind: "title",
      level: 1,
      inner: "İ",
    });
  });

  it("ignores closing-tag text inside a quoted attribute or a comment", () => {
    expect(inferTextBlock('<h1><span title="</h1>">Title</span></h1>')).toEqual(
      {
        kind: "title",
        level: 1,
        inner: '<span title="</h1>">Title</span>',
      },
    );
    expect(inferTextBlock("<h2>A<!-- </h2> -->B</h2>")).toEqual({
      kind: "title",
      level: 2,
      inner: "A<!-- </h2> -->B",
    });
  });

  it("matches the level's closing tag in any case and passes other levels", () => {
    expect(inferTextBlock("<H3>Big <h4>x</h4> news</H3 >")).toEqual({
      kind: "title",
      level: 3,
      inner: "Big <h4>x</h4> news",
    });
  });

  it("still makes two same-level headings, or an unclosed one, a paragraph", () => {
    expect(inferTextBlock("<h1>A</h1><h1>B</h1>").kind).toBe("paragraph");
    expect(inferTextBlock("<h1>A<!-- open").kind).toBe("paragraph");
    expect(inferTextBlock("<h1>A <b x='1").kind).toBe("paragraph");
    expect(inferTextBlock("<h1>A <").kind).toBe("paragraph");
  });

  it("scans a long heading in linear time", () => {
    expectLinear((n) => {
      const html = `<h1>${'<span title="</h1>">x</span>'.repeat(n)}</h1>`;
      return () => inferTextBlock(html);
    }, 2000);
  });
});

describe("inferTextBlock", () => {
  it("reads a single heading root as a title, keeping its level", () => {
    expect(inferTextBlock("<h3>Big news</h3>")).toEqual({
      kind: "title",
      level: 3,
      inner: "Big news",
    });
  });

  it("keeps inline markup inside a heading", () => {
    const result = inferTextBlock("<h2>Hello <strong>you</strong></h2>");
    expect(result).toEqual({
      kind: "title",
      level: 2,
      inner: "Hello <strong>you</strong>",
    });
  });

  it("clamps h5 to level 4 and records the original", () => {
    expect(inferTextBlock("<h5>Small</h5>")).toEqual({
      kind: "title",
      level: 4,
      inner: "Small",
      clampedFrom: 5,
    });
  });

  it("does not read two headings as a title", () => {
    expect(inferTextBlock("<h1>A</h1><h2>B</h2>")).toEqual({
      kind: "paragraph",
      html: "<h1>A</h1><h2>B</h2>",
    });
  });

  it("does not read a heading with a sibling as a title", () => {
    expect(inferTextBlock("<h1>A</h1><p>B</p>")).toEqual({
      kind: "paragraph",
      html: "<h1>A</h1><p>B</p>",
    });
  });

  it("does not read two headings of the same level as one title", () => {
    // A text element holds several blocks. Two of one level are a paragraph,
    // the same as a heading followed by a different level.
    expect(inferTextBlock("<h1>A</h1><h1>B</h1>")).toEqual({
      kind: "paragraph",
      html: "<h1>A</h1><h1>B</h1>",
    });
  });

  it("reads an unclosed heading as a paragraph", () => {
    // Coverage for a heading whose open tag never closes, and one with no
    // close tag. The old regex already returned a paragraph for both. The
    // case that fails on that regex is the quoted greater-than below.
    expect(inferTextBlock("<h1")).toEqual({
      kind: "paragraph",
      html: "<h1",
    });
    expect(inferTextBlock("<h1>Title")).toEqual({
      kind: "paragraph",
      html: "<h1>Title",
    });
  });

  it("reads ordinary rich text as a paragraph, preserving markup", () => {
    expect(
      inferTextBlock('<p><span style="font-size:10px;">Spring Sale</span></p>'),
    ).toEqual({
      kind: "paragraph",
      html: '<p><span style="font-size:10px;">Spring Sale</span></p>',
    });
  });

  it("wraps bare text in a paragraph element", () => {
    expect(inferTextBlock("Just words")).toEqual({
      kind: "paragraph",
      html: "<p>Just words</p>",
    });
  });

  it("returns an empty paragraph for missing content", () => {
    expect(inferTextBlock(undefined)).toEqual({
      kind: "paragraph",
      html: "<p></p>",
    });
  });

  it("returns an empty paragraph for whitespace-only content", () => {
    expect(inferTextBlock("   \n  ")).toEqual({
      kind: "paragraph",
      html: "<p></p>",
    });
  });

  it("tolerates attributes and whitespace on the heading tag", () => {
    expect(inferTextBlock('  <h1 style="margin:0">Title</h1>  ')).toEqual({
      kind: "title",
      level: 1,
      inner: "Title",
    });
  });

  it("keeps a greater-than inside a heading attribute out of the title", () => {
    expect(inferTextBlock('<h1 title="x>y">Title</h1>')).toEqual({
      kind: "title",
      level: 1,
      inner: "Title",
    });
  });

  it("omits clampedFrom entirely when the level is not clamped", () => {
    expect("clampedFrom" in inferTextBlock("<h1>Title</h1>")).toBe(false);
  });

  it("includes clampedFrom and clamps h6 to level 4", () => {
    expect(inferTextBlock("<h6>Small</h6>")).toEqual({
      kind: "title",
      level: 4,
      inner: "Small",
      clampedFrom: 6,
    });
  });

  it("infers a sole h1 as a title", () => {
    expect(
      inferTextBlock(
        '<h1 style="text-align: center;">WELCOME TO MY COMPANY</h1>',
      ),
    ).toEqual({
      kind: "title",
      level: 1,
      inner: "WELCOME TO MY COMPANY",
    });
  });

  it("infers a paragraph otherwise", () => {
    const r = inferTextBlock('<p style="text-align: center;">Hello</p>');
    expect(r.kind).toBe("paragraph");
    if (r.kind === "paragraph") {
      expect(r.html).toContain("Hello");
    }
  });
});

describe("stripTags", () => {
  it("returns the visible text of a button label", () => {
    expect(stripTags("<p>Buy <strong>now</strong></p>")).toBe("Buy now");
  });

  it("keeps a word boundary where a line break or a block edge was the separator", () => {
    expect(stripTags("Buy<br>now")).toBe("Buy now");
    expect(stripTags("<p>Buy</p><p>now</p>")).toBe("Buy now");
    expect(stripTags("<h1>Buy</h1><h1>now</h1>")).toBe("Buy now");
  });

  it("does not insert a separator for an inline tag", () => {
    expect(stripTags("Buy<strong>now</strong>")).toBe("Buynow");
  });

  it("collapses whitespace", () => {
    expect(stripTags("<p>Buy\n   now</p>")).toBe("Buy now");
  });

  it("decodes the entities Chamaileon emits", () => {
    expect(stripTags("<p>Ben &amp; Jerry&#39;s &lt;3 &nbsp;you</p>")).toBe(
      "Ben & Jerry's <3 you",
    );
  });

  it("returns an empty string for missing input", () => {
    expect(stripTags(undefined)).toBe("");
  });

  it("returns an empty string for empty input", () => {
    expect(stripTags("")).toBe("");
  });

  it("does not leak an attribute value containing '>' into the text", () => {
    // The scan resolves each open tag with a quote-aware forward search, so a
    // `>` inside a quoted attribute does not end the tag. `/<[^>]*>/g` stopped
    // at that `>` and left the rest of the attribute — `y">` here — in the
    // label. Pinned because a future "simplify this back to a regex" would
    // reintroduce the leak silently: the text is a button label, so the only
    // symptom is stray markup in a rendered email.
    expect(stripTags('<p title="x>y">Buy now</p>')).toBe("Buy now");
    expect(stripTags('<span style="a>b">Go</span>')).toBe("Go");
  });

  it("leaves an unterminated tag literally in the output", () => {
    // `/<[^>]*>/g` can never complete a match without a closing `>`, so a
    // dangling `<b` at the end of the string is left untouched. The linear
    // scan must reproduce that exactly: it emits the remainder verbatim
    // once it hits a tag that never closes.
    expect(stripTags("<p>a<b")).toBe("a<b");
  });

  it("resolves a run of unclosed tags in linear time", () => {
    // Adversarial input for the pre-fix `/<[^>]*>/g`: many `<` starts and no
    // `>` anywhere, so `[^>]*` backtracks at every one of them. At 80 KB the
    // old regex took over nine seconds (measured); this asserts the fixed
    // scan's cost grows linearly with the input. Nothing here is a complete tag,
    // so the whole input passes through unchanged (no whitespace or
    // entities to collapse either).
    const input = "<".repeat(80_000);
    expect(stripTags(input)).toBe(input);
    expectLinear((n) => {
      const value = "<".repeat(n);
      return () => stripTags(value);
    }, 2_000);
  });

  it("strips a 4.x button label wrapped in a paragraph", () => {
    expect(stripTags("<p>Details</p>\n")).toBe("Details");
  });
});
