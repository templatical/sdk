import { describe, expect, it, vi } from "vitest";
import {
  createDefaultTemplateContent,
  createImageBlock,
} from "@templatical/types";
import { lintAccessibility } from "../../src";
import type { LintOptions } from "../../src";

function issuesFor(
  block: ReturnType<typeof createImageBlock>,
  ruleId: string,
  opts?: LintOptions,
) {
  const content = createDefaultTemplateContent();
  content.settings.preheaderText = "x";
  content.blocks = [block];
  return lintAccessibility(content, opts).filter((i) => i.ruleId === ruleId);
}

describe("a11y.img-alt-is-filename", () => {
  it("fires for jpeg-extension alt", () => {
    const block = createImageBlock({ src: "x.png", alt: "hero.jpg" });
    const issues = issuesFor(block, "a11y.img-alt-is-filename");
    expect(issues).toHaveLength(1);
    expect(issues[0].severity).toBe("warning");
  });

  it("does not attach an auto-fix (clearing alt would trip img-missing-alt)", () => {
    const block = createImageBlock({ src: "x.png", alt: "hero.jpg" });
    const issue = issuesFor(block, "a11y.img-alt-is-filename")[0];
    expect(issue.fix).toBeUndefined();
  });

  it("fires for IMG_1234 pattern", () => {
    const block = createImageBlock({ src: "x.png", alt: "IMG_1234" });
    expect(issuesFor(block, "a11y.img-alt-is-filename")).toHaveLength(1);
  });

  it("fires for Screen Shot pattern", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "Screen Shot 2026-01-01",
    });
    expect(issuesFor(block, "a11y.img-alt-is-filename")).toHaveLength(1);
  });

  it("fires for DSC_0001 pattern (Sony/Nikon camera output)", () => {
    const block = createImageBlock({ src: "x.png", alt: "DSC_0001" });
    expect(issuesFor(block, "a11y.img-alt-is-filename")).toHaveLength(1);
  });

  it("fires for DSC-1234 pattern", () => {
    const block = createImageBlock({ src: "x.png", alt: "DSC-1234" });
    expect(issuesFor(block, "a11y.img-alt-is-filename")).toHaveLength(1);
  });

  it("does not fire for descriptive alt", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "Spring sale 30% off",
    });
    expect(issuesFor(block, "a11y.img-alt-is-filename")).toEqual([]);
  });

  it("does not classify a descriptive sentence by a filename prefix", () => {
    for (const alt of [
      "Screenshot of the account settings page",
      "Untitled painting by the featured artist",
      "Untitled portrait of a garden",
    ]) {
      const block = createImageBlock({ src: "x.png", alt });
      expect(issuesFor(block, "a11y.img-alt-is-filename")).toEqual([]);
    }
  });

  it("still flags a generated filename label", () => {
    for (const alt of [
      "Screenshot.png",
      "IMG_1234",
      "Untitled-1",
      "Untitled (1)",
    ]) {
      const block = createImageBlock({ src: "x.png", alt });
      expect(issuesFor(block, "a11y.img-alt-is-filename")).toEqual([
        {
          blockId: block.id,
          ruleId: "a11y.img-alt-is-filename",
          category: "a11y",
          severity: "warning",
          message: `Alt text looks like a filename ("${alt}").`,
          suggestion:
            "Replace with a short description of what the image conveys.",
          reference:
            "https://docs.templatical.com/help/accessibility#a11y-img-alt-is-filename",
          fix: undefined,
        },
      ]);
    }
  });
});

describe("a11y.img-alt-too-long", () => {
  it("fires when alt > 125 chars", () => {
    const block = createImageBlock({ src: "x.png", alt: "a".repeat(126) });
    expect(issuesFor(block, "a11y.img-alt-too-long")).toHaveLength(1);
  });

  it("does not fire at threshold (125)", () => {
    const block = createImageBlock({ src: "x.png", alt: "a".repeat(125) });
    expect(issuesFor(block, "a11y.img-alt-too-long")).toEqual([]);
  });

  it("respects threshold override", () => {
    const block = createImageBlock({ src: "x.png", alt: "a".repeat(50) });
    const content = createDefaultTemplateContent();
    content.settings.preheaderText = "x";
    content.blocks = [block];
    const issues = lintAccessibility(content, {
      a11y: { thresholds: { altMaxLength: 30 } },
    }).filter((i) => i.ruleId === "a11y.img-alt-too-long");
    expect(issues).toHaveLength(1);
  });
});

describe("a11y.img-decorative-needs-empty-alt", () => {
  it("fires when decorative + non-empty alt", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "ignored",
      decorative: true,
    });
    expect(
      issuesFor(block, "a11y.img-decorative-needs-empty-alt"),
    ).toHaveLength(1);
  });

  it("does not fire when decorative + empty alt", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "",
      decorative: true,
    });
    expect(issuesFor(block, "a11y.img-decorative-needs-empty-alt")).toEqual([]);
  });

  it("does not fire when not decorative", () => {
    const block = createImageBlock({ src: "x.png", alt: "Hero" });
    expect(issuesFor(block, "a11y.img-decorative-needs-empty-alt")).toEqual([]);
  });

  it("does not fire for whitespace-only alt (treated as empty)", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "   ",
      decorative: true,
    });
    expect(issuesFor(block, "a11y.img-decorative-needs-empty-alt")).toEqual([]);
  });
});

describe("a11y.img-linked-no-context", () => {
  it.each(["en", "de", "pl", "ro", "ru", "tr"])(
    "suggests an example in %s that clears the warning",
    (messageLocale) => {
      const linked = (alt: string) =>
        issuesFor(
          createImageBlock({
            src: "x.png",
            alt,
            linkUrl: "https://example.com/sale",
          }),
          "a11y.img-linked-no-context",
          { messageLocale },
        );
      const [issue] = linked("Tulips");
      const example = issue.suggestion.match(/["„«“](.+)["“”»]/u)?.[1];
      expect(example?.split(" ").length).toBeGreaterThan(1);
      expect(linked(example as string)).toEqual([]);
    },
  );

  it("fires when linked image alt has no action verb", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "Smiling person",
      linkUrl: "/buy",
    });
    expect(issuesFor(block, "a11y.img-linked-no-context")).toHaveLength(1);
  });

  it("does not fire when alt contains action verb", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "Buy spring sale tickets",
      linkUrl: "/buy",
    });
    expect(issuesFor(block, "a11y.img-linked-no-context")).toEqual([]);
  });

  it("fires when alt only incidentally contains an action-verb substring", () => {
    // "logo" contains the substring "go" — must not be treated as the action verb.
    const block = createImageBlock({
      src: "x.png",
      alt: "Company logo",
      linkUrl: "/about",
    });
    expect(issuesFor(block, "a11y.img-linked-no-context")).toHaveLength(1);
  });

  it("fires for alt 'forget password' — 'get' is a substring, not the verb", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "forget password",
      linkUrl: "/reset",
    });
    expect(issuesFor(block, "a11y.img-linked-no-context")).toHaveLength(1);
  });

  it.each([
    "Hemen satın alın",
    "Alışveriş fırsatı",
    "ALIŞVERIŞ FIRSATI",
    "ALIŞVERİŞ FIRSATI",
    "SİPARİŞ VERİN",
    "Sipariş verin",
  ])("does not fire for Turkish action alt %s under locale=tr", (alt) => {
    const block = createImageBlock({ src: "x.png", alt, linkUrl: "/shop" });
    expect(
      issuesFor(block, "a11y.img-linked-no-context", { messageLocale: "tr" }),
    ).toEqual([]);
  });

  it("matches English hints on a host whose default locale is Turkish", () => {
    // toLocaleLowerCase() with no argument follows the host locale, where
    // "VIEW" lower-cases to "vıew"; simulate that host.
    const original = String.prototype.toLocaleLowerCase;
    const spy = vi
      .spyOn(String.prototype, "toLocaleLowerCase")
      .mockImplementation(function (this: string, locales?: string | string[]) {
        return original.call(this, locales ?? "tr");
      });
    try {
      const block = createImageBlock({
        src: "x.png",
        alt: "VIEW THE COLLECTION",
        linkUrl: "/shop",
      });
      expect(issuesFor(block, "a11y.img-linked-no-context")).toEqual([]);
    } finally {
      spy.mockRestore();
    }
  });

  it("does not fire when image is not linked", () => {
    const block = createImageBlock({ src: "x.png", alt: "Smiling person" });
    expect(issuesFor(block, "a11y.img-linked-no-context")).toEqual([]);
  });

  it("does not fire when alt is empty (covered by missing-alt)", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "",
      linkUrl: "/buy",
    });
    expect(issuesFor(block, "a11y.img-linked-no-context")).toEqual([]);
  });

  it("does not fire for German action verb under locale=de", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "Frühlingsschlussverkauf jetzt kaufen",
      linkUrl: "/buy",
    });
    expect(
      issuesFor(block, "a11y.img-linked-no-context", { messageLocale: "de" }),
    ).toEqual([]);
  });

  it("does not split a decomposed action verb across a combining mark", () => {
    // NFD of "VİEW": "I" + U+0307 is not a letter, so a raw split yields "vi"/"ew".
    const alt = "VİEW".normalize("NFD");
    expect(alt).toBe("VI\u0307EW");
    const view = createImageBlock({ src: "x.png", alt, linkUrl: "/shop" });
    expect(issuesFor(view, "a11y.img-linked-no-context")).toEqual([]);

    const open = createImageBlock({
      src: "x.png",
      alt: "öffnen".normalize("NFD"),
      linkUrl: "/shop",
    });
    expect(issuesFor(open, "a11y.img-linked-no-context")).toEqual([]);
  });

  it("still flags a decomposed alt that has no action verb", () => {
    const block = createImageBlock({
      src: "x.png",
      alt: "Café photo".normalize("NFD"),
      linkUrl: "/shop",
    });
    expect(issuesFor(block, "a11y.img-linked-no-context")).toEqual([
      {
        blockId: block.id,
        ruleId: "a11y.img-linked-no-context",
        category: "a11y",
        severity: "warning",
        message:
          "This linked image's alt text doesn't say where the link goes.",
        suggestion: 'Say what opens, for example "Shop the spring sale".',
        reference:
          "https://docs.templatical.com/help/accessibility#a11y-img-linked-no-context",
        fix: undefined,
      },
    ]);
  });

  it("does not fire for German action verb under locale=en (cross-locale)", () => {
    // Mirrors vagueLinkText cross-locale behavior: action hints from every
    // registered locale count as context, so an English-locale email with a
    // German alt is still recognized.
    const block = createImageBlock({
      src: "x.png",
      alt: "Jetzt kaufen unsere Aktion",
      linkUrl: "/buy",
    });
    expect(issuesFor(block, "a11y.img-linked-no-context")).toEqual([]);
  });
});
