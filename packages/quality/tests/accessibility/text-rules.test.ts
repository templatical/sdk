import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
  createTitleBlock,
  createMenuBlock,
  createTableBlock,
  createSectionBlock,
} from "@templatical/types";
import { lintAccessibility } from "../../src";

describe("a11y.text-all-caps", () => {
  function lint(html: string) {
    const block = createParagraphBlock({ content: html });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.blocks = [block];
    return lintAccessibility(content).filter(
      (i) => i.ruleId === "a11y.text-all-caps",
    );
  }

  it("fires for long all-caps paragraph", () => {
    expect(
      lint("<p>THIS IS A WHOLE LINE THAT SHOUTS ENTIRELY UPPERCASE</p>"),
    ).toHaveLength(1);
  });

  it("does not fire for short caps (under threshold)", () => {
    expect(lint("<p>BUY NOW</p>")).toEqual([]);
  });

  it("does not fire for mixed case", () => {
    expect(
      lint("<p>This is a Mixed-case sentence with enough letters here</p>"),
    ).toEqual([]);
  });

  it("fires for long all-caps Cyrillic paragraph", () => {
    expect(
      lint("<p>СКИДКА ПЯТЬДЕСЯТ ПРОЦЕНТОВ ТОЛЬКО СЕГОДНЯ СПЕШИТЕ КУПИТЬ</p>"),
    ).toHaveLength(1);
  });

  it("fires for long all-caps Greek paragraph", () => {
    expect(
      lint(
        "<p>ΜΕΓΑΛΗ ΠΡΟΣΦΟΡΑ ΣΗΜΕΡΑ ΜΟΝΟ ΑΓΟΡΑΣΤΕ ΤΩΡΑ ΧΩΡΙΣ ΚΑΘΥΣΤΕΡΗΣΗ</p>",
      ),
    ).toHaveLength(1);
  });

  it("does not fire for mixed-case Cyrillic", () => {
    expect(
      lint("<p>Это обычное предложение со смешанным регистром букв</p>"),
    ).toEqual([]);
  });

  it("does not fire for Arabic — the script has no case", () => {
    expect(
      lint("<p>مرحبًا نتشرف بدعوتك لحضور الحدث أكّد حضورك بالزر أدناه اليوم</p>"),
    ).toEqual([]);
  });

  it("does not fire for Hebrew — the script has no case", () => {
    expect(
      lint("<p>שלום אנו שמחים להזמין אותך לאירוע נא אשר את הגעתך</p>"),
    ).toEqual([]);
  });
});

describe("a11y.text-justified", () => {
  function build(html: string) {
    const block = createParagraphBlock({ content: html });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.blocks = [block];
    return { block, content };
  }

  function lint(html: string) {
    const { content } = build(html);
    return lintAccessibility(content).filter(
      (i) => i.ruleId === "a11y.text-justified",
    );
  }

  /** Runs the rule's fix and returns the rewritten paragraph HTML. */
  function applyFix(html: string): string {
    const { block, content } = build(html);
    const issue = lintAccessibility(content).find(
      (i) => i.ruleId === "a11y.text-justified",
    );
    if (issue?.fix === undefined) {
      throw new Error("expected a fixable a11y.text-justified issue");
    }
    let patched = block.content;
    issue.fix.apply({
      updateBlock: (_id, patch) => {
        patched = (patch as { content: string }).content;
      },
      getBlock: (id) => (block.id === id ? block : undefined),
      updateSettings: () => {},
      removeBlock: () => {},
    });
    return patched;
  }

  it("fires for a justified paragraph", () => {
    const issues = lint('<p style="text-align: justify">Body copy.</p>');
    expect(issues).toHaveLength(1);
    expect(issues[0].severity).toBe("warning");
    expect(issues[0].message).toContain("Justified text");
  });

  it("does not fire for left, center or right", () => {
    for (const align of ["left", "center", "right"]) {
      expect(lint(`<p style="text-align: ${align}">Body copy.</p>`)).toEqual(
        [],
      );
    }
  });

  it("does not fire for an unaligned paragraph", () => {
    expect(lint("<p>Body copy.</p>")).toEqual([]);
  });

  // `justify-content` is common in hand-written flexbox markup (three of the
  // playground's showcase templates carry one). A rule matching the bare
  // token `justify` would flag every one of them.
  it("does not fire for justify-content", () => {
    expect(
      lint('<p style="display: flex; justify-content: center">Body.</p>'),
    ).toEqual([]);
  });

  it("tolerates casing and whitespace variants from imported markup", () => {
    expect(lint('<p style="TEXT-ALIGN : JUSTIFY">Body.</p>')).toHaveLength(1);
    expect(lint("<p style='text-align:justify;'>Body.</p>")).toHaveLength(1);
  });

  it("detects text-align: justify !important and the fix removes it", () => {
    const html = '<p style="text-align: justify !important">Body copy.</p>';
    const { block, content } = build(html);
    const issues = lintAccessibility(content).filter(
      (i) => i.ruleId === "a11y.text-justified",
    );
    expect(issues.map(({ fix, ...issue }) => issue)).toEqual([
      {
        blockId: block.id,
        ruleId: "a11y.text-justified",
        severity: "warning",
        message:
          "Justified text stretches word spacing into uneven 'rivers' of white space, which is hardest to track for dyslexic and low-vision readers.",
        suggestion: "Use left-aligned text.",
        reference:
          "https://www.w3.org/WAI/WCAG21/Understanding/visual-presentation",
      },
    ]);
    expect(applyFix(html)).toBe("<p>Body copy.</p>");
  });

  it("strips a spaced !important flag and keeps sibling declarations", () => {
    const html =
      '<p style="color: red; text-align: justify ! important">Body.</p>';
    expect(lint(html)).toHaveLength(1);
    expect(applyFix(html)).toBe('<p style="color: red">Body.</p>');
  });

  it("fires for a paragraph nested in a section column", () => {
    const paragraph = createParagraphBlock({
      content: '<p style="text-align: justify">Body.</p>',
    });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.blocks = [createSectionBlock({ children: [[paragraph]] })];
    const issues = lintAccessibility(content).filter(
      (i) => i.ruleId === "a11y.text-justified",
    );
    expect(issues).toHaveLength(1);
    expect(issues[0].blockId).toBe(paragraph.id);
  });

  it("fix removes the style attribute when text-align was its only declaration", () => {
    expect(applyFix('<p style="text-align: justify">Body copy.</p>')).toBe(
      "<p>Body copy.</p>",
    );
  });

  // TipTap merges every extension's renderHTML into one `style` attribute,
  // so dropping the attribute wholesale would discard the line height.
  it("fix preserves sibling declarations", () => {
    expect(
      applyFix(
        '<p style="text-align: justify; line-height: 1.8">Body copy.</p>',
      ),
    ).toBe('<p style="line-height: 1.8">Body copy.</p>');
  });

  it("fix preserves semicolons inside a URL in an unquoted style", () => {
    expect(
      applyFix(
        "<p style=background:url(data:text/css,foo;text-align:justify;color:red);text-align:justify>Body</p>",
      ),
    ).toBe(
      '<p style="background:url(data:text/css,foo;text-align:justify;color:red)">Body</p>',
    );
  });

  it("fix preserves semicolons inside a CSS string", () => {
    expect(
      applyFix(
        `<p style="content:'one;text-align:justify;two';text-align:justify">Body</p>`,
      ),
    ).toBe(`<p style="content:'one;text-align:justify;two'">Body</p>`);
  });

  it("fix preserves named character references in a sibling declaration", () => {
    expect(
      applyFix(
        '<p style="font-family: &quot;Open Sans&quot;; text-align: justify">Body</p>',
      ),
    ).toBe('<p style="font-family: &quot;Open Sans&quot;">Body</p>');
  });

  it("fix preserves decimal character references in a sibling declaration", () => {
    expect(
      applyFix(
        '<p style="font-family: &#39;Open Sans&#39;; text-align: justify">Body</p>',
      ),
    ).toBe('<p style="font-family: &#39;Open Sans&#39;">Body</p>');
  });

  it("fix preserves hex character references in a sibling declaration", () => {
    expect(
      applyFix(
        '<p style="font-family: &#x27;Open Sans&#x27;; text-align: justify">Body</p>',
      ),
    ).toBe('<p style="font-family: &#x27;Open Sans&#x27;">Body</p>');
  });

  it("reports and fixes a declaration separated by a decimal character reference", () => {
    const html = '<p style="color:red&#59;text-align:justify">Body</p>';
    expect(lint(html)).toHaveLength(1);
    expect(applyFix(html)).toBe('<p style="color:red">Body</p>');
  });

  it("reports and fixes a declaration separated by a hex character reference", () => {
    const html = '<p style="color:&#35;123&#x3b;text-align:justify">Body</p>';
    expect(lint(html)).toHaveLength(1);
    expect(applyFix(html)).toBe('<p style="color:&#35;123">Body</p>');
  });

  it("fix preserves literal semicolons inside a character-reference-quoted value", () => {
    const html =
      '<p style="content:&quot;one;text-align:justify;two&quot;; text-align:justify">Body</p>';
    expect(lint(html)).toHaveLength(1);
    expect(applyFix(html)).toBe(
      '<p style="content:&quot;one;text-align:justify;two&quot;">Body</p>',
    );
  });

  it("does not report text-align inside a character-reference-quoted value", () => {
    expect(
      lint(
        '<p style="content:&quot;one;text-align:justify;two&quot;">Body</p>',
      ),
    ).toEqual([]);
  });

  it("fix preserves semicolons inside a function with encoded parentheses", () => {
    const html =
      '<p style="background:url&#40;foo;text-align:justify&#41;;text-align:justify">Body</p>';
    expect(lint(html)).toHaveLength(1);
    expect(applyFix(html)).toBe(
      '<p style="background:url&#40;foo;text-align:justify&#41;">Body</p>',
    );
  });

  it("fix preserves a semicolon escaped by an encoded backslash", () => {
    const html = '<p style="content:one&#92;;two;text-align:justify">Body</p>';
    expect(lint(html)).toHaveLength(1);
    expect(applyFix(html)).toBe('<p style="content:one&#92;;two">Body</p>');
  });

  it("does not treat text-align inside a URL as a declaration", () => {
    expect(
      lint(
        '<p style="background:url(data:text/css,foo;text-align:justify;color:red)">Body</p>',
      ),
    ).toEqual([]);
  });

  it("fix skips commented markup before a justified tag", () => {
    expect(
      applyFix('<!-- <p style=" --> <p style="text-align:justify">Body</p>'),
    ).toBe('<!-- <p style=" --> <p>Body</p>');
  });

  it("fix unsets rather than forcing left, so the paragraph inherits", () => {
    expect(applyFix('<p style="text-align: justify">Body.</p>')).not.toContain(
      "text-align",
    );
  });

  it("fix leaves a non-justified sibling paragraph untouched", () => {
    expect(
      applyFix(
        '<p style="text-align: justify">One.</p><p style="text-align: center">Two.</p>',
      ),
    ).toBe('<p>One.</p><p style="text-align: center">Two.</p>');
  });

  it("fix rewrites a single-quoted style without injecting an attribute", () => {
    expect(
      applyFix(
        `<p style='color:red" rel="opener; text-align: justify'>Body</p>`,
      ),
    ).toBe(`<p style="color:red&quot; rel=&quot;opener">Body</p>`);
  });

  it("fix keeps a double-quoted style entity as written", () => {
    // The first semicolon ends the entity; the second ends the declaration.
    expect(
      applyFix('<p style="color: &copy;; text-align: justify">Body</p>'),
    ).toBe('<p style="color: &copy;">Body</p>');
  });

  it("respects a severity override", () => {
    const { content } = build('<p style="text-align: justify">Body.</p>');
    const issues = lintAccessibility(content, {
      accessibility: { rules: { "a11y.text-justified": "error" } },
    }).filter((i) => i.ruleId === "a11y.text-justified");
    expect(issues).toHaveLength(1);
    expect(issues[0].severity).toBe("error");
  });

  it("can be turned off", () => {
    const { content } = build('<p style="text-align: justify">Body.</p>');
    expect(
      lintAccessibility(content, {
        accessibility: { rules: { "a11y.text-justified": "off" } },
      }).filter((i) => i.ruleId === "a11y.text-justified"),
    ).toEqual([]);
  });
});

describe("a11y.text-low-contrast", () => {
  function lintTitle(color: string, bg: string, level: 1 | 2 | 3 | 4 = 2) {
    const block = createTitleBlock({
      content: "<p>Hi</p>",
      color,
      level,
    });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.settings.backgroundColor = bg;
    content.blocks = [block];
    return lintAccessibility(content).filter(
      (i) => i.ruleId === "a11y.text-low-contrast",
    );
  }

  it("fires when heading contrast below 4.5 (small heading)", () => {
    expect(lintTitle("#aaaaaa", "#cccccc", 4)).toHaveLength(1);
  });

  it("uses 3:1 threshold for H1 (36px ≥ 24px = WCAG large)", () => {
    // #888888 on white ≈ 3.5:1 — passes 3:1 but fails 4.5:1.
    expect(lintTitle("#888888", "#ffffff", 1)).toEqual([]);
  });

  it("uses 3:1 threshold for H2 (28px ≥ 24px = WCAG large)", () => {
    expect(lintTitle("#888888", "#ffffff", 2)).toEqual([]);
  });

  it("uses 4.5:1 threshold for H3 (22px < 24px, not WCAG large)", () => {
    // Same 3.5:1 color pair fails strict 4.5:1 requirement for H3.
    const issues = lintTitle("#888888", "#ffffff", 3);
    expect(issues).toHaveLength(1);
    expect(issues[0].suggestion).toMatch(/4\.5:1/);
  });

  it("uses 4.5:1 threshold for H4 (18px < 24px, not WCAG large)", () => {
    // Previously passed (18px ≥ 18 → relaxed 3:1); now fails strict.
    const issues = lintTitle("#888888", "#ffffff", 4);
    expect(issues).toHaveLength(1);
    expect(issues[0].suggestion).toMatch(/4\.5:1/);
  });

  it("does not fire when colors are not opaque hex", () => {
    expect(lintTitle("transparent", "#ffffff")).toEqual([]);
  });

  it("resolves against the title's own backgroundColor (block bg wins over template bg)", () => {
    // Template bg is white, but the title sets its own black bg. Near-black
    // text on black-bg should fire even though near-black on white would pass.
    const block = createTitleBlock({
      content: "<p>Hi</p>",
      color: "#0a0a0a",
      level: 3,
      styles: {
        backgroundColor: "#000000",
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
      },
    });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.settings.backgroundColor = "#ffffff";
    content.blocks = [block];
    const issues = lintAccessibility(content).filter(
      (i) => i.ruleId === "a11y.text-low-contrast",
    );
    expect(issues).toHaveLength(1);
  });

  it("flags a colorless title using the inherited document textColor", () => {
    // The title sets no color, so it inherits the document textColor. A
    // low-contrast document color must still be flagged (H3 = strict 4.5:1).
    const block = createTitleBlock({ content: "<p>Hi</p>", level: 3 });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.settings.backgroundColor = "#ffffff";
    content.settings.textColor = "#888888"; // ≈3.5:1 on white → fails 4.5:1
    content.blocks = [block];
    const issues = lintAccessibility(content).filter(
      (i) => i.ruleId === "a11y.text-low-contrast",
    );
    expect(issues).toHaveLength(1);
  });

  it("does not flag a colorless title when the inherited document textColor contrasts", () => {
    const block = createTitleBlock({ content: "<p>Hi</p>", level: 3 });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.settings.backgroundColor = "#ffffff";
    content.settings.textColor = "#000000"; // black on white → passes
    content.blocks = [block];
    const issues = lintAccessibility(content).filter(
      (i) => i.ruleId === "a11y.text-low-contrast",
    );
    expect(issues).toEqual([]);
  });
});

describe("a11y.text-too-small", () => {
  it("fires for menu fontSize < 14", () => {
    const block = createMenuBlock({ fontSize: 12 });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.blocks = [block];
    const issues = lintAccessibility(content).filter(
      (i) => i.ruleId === "a11y.text-too-small",
    );
    expect(issues).toHaveLength(1);
  });

  it("fires for table fontSize < 14", () => {
    const block = createTableBlock({ fontSize: 11, hasHeaderRow: true });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.blocks = [block];
    const issues = lintAccessibility(content).filter(
      (i) => i.ruleId === "a11y.text-too-small",
    );
    expect(issues).toHaveLength(1);
  });

  it("does not fire at threshold (14)", () => {
    const block = createMenuBlock({ fontSize: 14 });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.blocks = [block];
    expect(
      lintAccessibility(content).filter(
        (i) => i.ruleId === "a11y.text-too-small",
      ),
    ).toEqual([]);
  });

  it("respects minFontSize threshold override", () => {
    const block = createMenuBlock({ fontSize: 14 });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.blocks = [createSectionBlock({ children: [[block]] })];
    const issues = lintAccessibility(content, {
      accessibility: { thresholds: { minFontSize: 16 } },
    }).filter((i) => i.ruleId === "a11y.text-too-small");
    expect(issues).toHaveLength(1);
  });
});
