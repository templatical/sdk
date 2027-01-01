import { describe, expect, it } from "vitest";
import {
  createBackgroundImage,
  createDefaultTemplateContent,
  createSectionBlock,
  type BackgroundImage,
  type Block,
  type SectionHero,
} from "@templatical/types";
import { lintStructure } from "../../src";
import type { LintOptions } from "../../src";

const RULE = "structure.hero-not-applied";
const MEASURED: BackgroundImage = {
  ...createBackgroundImage("https://cdn.test/hero.jpg"),
  naturalWidth: 1200,
  naturalHeight: 800,
};
const MATCH: SectionHero = { height: "image", verticalAlign: "center" };

function hits(blocks: Block[], options: LintOptions = {}) {
  const content = createDefaultTemplateContent();
  content.blocks = blocks;
  return lintStructure(content, options).filter((i) => i.ruleId === RULE);
}

describe(RULE, () => {
  it("does not fire without hero", () => {
    expect(hits([createSectionBlock({ backgroundImage: MEASURED })])).toEqual(
      [],
    );
  });

  it("does not fire for a hero that applies", () => {
    expect(
      hits([createSectionBlock({ backgroundImage: MEASURED, hero: MATCH })]),
    ).toEqual([]);
  });

  it("does not fire for a fixed height over an unmeasured image", () => {
    const section = createSectionBlock({
      backgroundImage: createBackgroundImage("https://cdn.test/hero.jpg"),
      hero: { height: 300, verticalAlign: "top" },
    });
    expect(hits([section])).toEqual([]);
  });

  it("explains a hero with more than one column", () => {
    const section = createSectionBlock({
      columns: "2",
      children: [[], []],
      backgroundImage: MEASURED,
      hero: MATCH,
    });
    const issues = hits([section]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      blockId: section.id,
      severity: "warning",
    });
    expect(issues[0].message).toBe(
      "A hero needs a single column, so this shows as a normal section.",
    );
    expect(issues[0].suggestion).toBe(
      "If you want a hero, switch to one column.",
    );
  });

  it("explains a hero without a background image", () => {
    const issues = hits([createSectionBlock({ hero: MATCH })]);
    expect(issues[0].message).toBe(
      "A hero needs a background image, so this shows as a normal section.",
    );
    expect(issues[0].suggestion).toBe(
      "Add a background image, or set the height to “Fit content”.",
    );
  });

  it("explains a hero that can't match an image of unknown size", () => {
    const issues = hits([
      createSectionBlock({
        backgroundImage: createBackgroundImage("{{ hero_url }}"),
        hero: MATCH,
      }),
    ]);
    expect(issues[0].message).toBe(
      "The size of the background image isn't known, so this hero shows as a normal section.",
    );
    expect(issues[0].suggestion).toBe(
      "Set a fixed height for the hero.",
    );
  });

  it("explains in German", () => {
    const issues = hits([createSectionBlock({ hero: MATCH })], {
      messageLocale: "de",
    });
    expect(issues[0].message).toBe(
      "Ein Hero braucht ein Hintergrundbild, deshalb erscheint hier ein normaler Abschnitt.",
    );
    expect(issues[0].suggestion).toBe(
      "Füge ein Hintergrundbild hinzu oder stelle die Höhe auf „Wie Inhalt“.",
    );
  });

  describe("severity override", () => {
    const imageless = () => createSectionBlock({ hero: MATCH });

    it("raises to error", () => {
      const issues = hits([imageless()], {
        rules: { [RULE]: "error" },
      });
      expect(issues[0].severity).toBe("error");
    });

    it("turns off", () => {
      expect(hits([imageless()], { rules: { [RULE]: "off" } })).toEqual([]);
    });

    it("is silent when linting is disabled", () => {
      expect(hits([imageless()], { disabled: true })).toEqual([]);
    });
  });
});
