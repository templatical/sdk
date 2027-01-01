import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createSectionBlock,
  createSocialBlock,
  type SocialIcon,
} from "@templatical/types";
import { lintStructure } from "../../src";
import type { LintOptions } from "../../src";

const RULE = "structure.social-icon-missing-image";

function hits(icons: SocialIcon[], options: LintOptions = {}) {
  const content = createDefaultTemplateContent();
  const block = createSocialBlock({ icons });
  content.blocks = [block];
  return {
    block,
    issues: lintStructure(content, options).filter((i) => i.ruleId === RULE),
  };
}

const custom = (id: string, imageUrl: string): SocialIcon => ({
  id,
  platform: "custom",
  url: `https://example.com/${id}`,
  imageUrl,
  alt: "Example",
});

describe(RULE, () => {
  it("does not fire when a custom icon has an image URL", () => {
    expect(hits([custom("gh", "https://cdn.example/gh.png")]).issues).toEqual(
      [],
    );
  });

  it("fires once per custom icon whose image is missing, not a string, or blank", () => {
    const icons: SocialIcon[] = [
      custom("missing", "https://cdn.example/placeholder.png"),
      { id: "fb", platform: "facebook", url: "https://facebook.com" },
      custom("blank", "  \n"),
      custom("spaces", "   "),
    ];
    delete (icons[0] as { imageUrl?: string }).imageUrl;
    const numeric = custom("number", "https://cdn.example/placeholder.png");
    (numeric as { imageUrl: unknown }).imageUrl = 5;
    icons.splice(3, 0, numeric);
    const { block, issues } = hits(icons);
    expect(issues.map((issue) => issue.message)).toEqual([
      "Icon 1 has no image, so it will be missing from the email.",
      "Icon 3 has no image, so it will be missing from the email.",
      "Icon 4 has no image, so it will be missing from the email.",
      "Icon 5 has no image, so it will be missing from the email.",
    ]);
    expect(issues.map((issue) => issue.blockId)).toEqual([
      block.id,
      block.id,
      block.id,
      block.id,
    ]);
    expect(issues[0]).toMatchObject({
      severity: "error",
      suggestion: "Add an image, choose a platform, or remove the icon.",
      reference:
        "https://docs.templatical.com/help/layout#structure-social-icon-missing-image",
    });
  });

  it("ignores built-in icons", () => {
    expect(
      hits([
        { id: "fb", platform: "facebook", url: "https://facebook.com" },
        { id: "tw", platform: "twitter", url: "https://twitter.com" },
      ]).issues,
    ).toEqual([]);
  });

  it("treats a merge-tag imageUrl as present", () => {
    expect(hits([custom("brand", "{{ brand_icon }}")]).issues).toEqual([]);
  });

  it("explains in German", () => {
    const { issues } = hits([custom("gh", "")], { messageLocale: "de" });
    expect(issues[0].message).toBe(
      "Symbol 1 hat kein Bild und fehlt deshalb in der E-Mail.",
    );
    expect(issues[0].suggestion).toBe(
      "Füge ein Bild hinzu, wähle eine Plattform oder entferne das Symbol.",
    );
  });

  it("fires for a social block nested in a section", () => {
    const content = createDefaultTemplateContent();
    const social = createSocialBlock({
      icons: [custom("gh", "")],
    });
    const section = createSectionBlock();
    section.children = [[social]];
    content.blocks = [section];
    const issues = lintStructure(content).filter((i) => i.ruleId === RULE);
    expect(issues).toHaveLength(1);
    expect(issues[0].blockId).toBe(social.id);
    expect(issues[0].message).toBe("Icon 1 has no image, so it will be missing from the email.");
  });

  describe("severity override", () => {
    const blank = () => [custom("gh", "")];

    it("lowers to warning", () => {
      const { issues } = hits(blank(), {
        rules: { [RULE]: "warning" },
      });
      expect(issues[0].severity).toBe("warning");
    });

    it("turns off", () => {
      expect(hits(blank(), { rules: { [RULE]: "off" } }).issues).toEqual([]);
    });

    it("is silent when linting is disabled", () => {
      expect(hits(blank(), { disabled: true }).issues).toEqual([]);
    });
  });
});
