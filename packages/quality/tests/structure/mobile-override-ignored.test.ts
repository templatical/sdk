import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createImageBlock,
  createSectionBlock,
  createSpacerBlock,
  createTitleBlock,
  type Block,
  type MobileOverrides,
} from "@templatical/types";
import { lintStructure } from "../../src";
import type { LintOptions } from "../../src";

const RULE = "structure.mobile-override-ignored";
const PAD = { top: 1, right: 2, bottom: 3, left: 4 };

function hits(blocks: Block[], options: LintOptions = {}) {
  const content = createDefaultTemplateContent();
  content.blocks = blocks;
  return lintStructure(content, options).filter(
    (issue) => issue.ruleId === RULE,
  );
}

function withMobile(block: Block, mobile: unknown): Block {
  return { ...block, mobile: mobile as MobileOverrides };
}

describe(RULE, () => {
  it("does not fire without mobile overrides or for usable ones", () => {
    expect(hits([createTitleBlock()])).toEqual([]);
    expect(
      hits([
        withMobile(createTitleBlock(), {
          padding: PAD,
          fontSize: 18,
          textAlign: "center",
        }),
        withMobile(createImageBlock(), { textAlign: "right" }),
      ]),
    ).toEqual([]);
  });

  it("names the fields a block type doesn't take", () => {
    const image = withMobile(createImageBlock(), {
      fontSize: 18,
      textAlign: "left",
    });
    const issues = hits([image]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ blockId: image.id, severity: "warning" });
    expect(issues[0].message).toBe(
      "This kind of block has no phone setting for fontSize, so it has no effect.",
    );
    expect(issues[0].suggestion).toBe(
      "You can leave it, or ask your technical team to remove it.",
    );
    expect(
      hits([withMobile(createSpacerBlock(), { padding: PAD, fontSize: 2 })])[0]
        .message,
    ).toBe(
      "This kind of block has no phone setting for padding, fontSize, so it has no effect.",
    );
  });

  it("explains an unusable value", () => {
    const issues = hits([
      withMobile(createTitleBlock(), { fontSize: 0, textAlign: "justify" }),
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toBe(
      "The phone setting for fontSize, textAlign can't be used, so phones show the same as computers.",
    );
  });

  it("explains a hero's padding", () => {
    const hero = withMobile(
      {
        ...createSectionBlock({ columns: "1" }),
        backgroundImage: {
          url: "https://example.com/hero.jpg",
          naturalWidth: 1200,
          naturalHeight: 600,
        },
        hero: { height: "image", verticalAlign: "center" },
      } as Block,
      { padding: PAD },
    );
    const issues = hits([hero]);
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toBe(
      "A hero keeps the same padding on phones, so this phone setting has no effect.",
    );
  });

  it("stays silent for a block hidden on mobile", () => {
    const block = {
      ...withMobile(createImageBlock(), { fontSize: 3 }),
      visibility: { desktop: true, mobile: false },
    };
    expect(hits([block])).toEqual([]);
  });

  it("ignores a mobile value that isn't an object", () => {
    expect(hits([withMobile(createTitleBlock(), "big")])).toEqual([]);
    expect(hits([withMobile(createTitleBlock(), [1])])).toEqual([]);
  });

  it("speaks the active locale", () => {
    const issues = hits([withMobile(createImageBlock(), { fontSize: 18 })], {
      messageLocale: "de",
    });
    expect(issues[0].message).toBe(
      "Diese Art von Block hat keine Smartphone-Einstellung für fontSize, deshalb wirkt sie nicht.",
    );
  });
});
