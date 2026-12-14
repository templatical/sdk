import { describe, expect, it } from "vitest";
import mjml2html from "mjml";
import {
  createButtonBlock,
  createDefaultTemplateContent,
  createDividerBlock,
  createImageBlock,
  createMenuBlock,
  createParagraphBlock,
  createSectionBlock,
  createSocialIconsBlock,
  createSpacerBlock,
  createTitleBlock,
} from "@templatical/types";
import type {
  Block,
  MobileOverrides,
  SpacingValue,
  TemplateContent,
} from "@templatical/types";
import { getCssClasses, renderToMjml } from "../src";
import { mobileClass, mobileStylesheet } from "../src/mobile";

const PAD: SpacingValue = { top: 4, right: 8, bottom: 12, left: 16 };

function doc(blocks: Block[]): TemplateContent {
  return { ...createDefaultTemplateContent(), blocks };
}

function withMobile<T extends Block>(block: T, mobile: MobileOverrides): T {
  return { ...block, mobile };
}

function rules(block: Block): string[] {
  const sheet = mobileStylesheet([block]);
  return sheet
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("."));
}

async function compile(blocks: Block[]): Promise<string> {
  const { html } = await mjml2html(await renderToMjml(doc(blocks)), {
    validationLevel: "strict",
  });
  return html;
}

describe("mobile overrides: class", () => {
  it("derives one stable class from the block id", () => {
    const block = withMobile(createTitleBlock({ id: "hero-title" }), {
      fontSize: 24,
    });
    expect(mobileClass(block)).toBe("tpl-m-hero-title");
    expect(mobileClass(block)).toBe(mobileClass({ ...block }));
    expect(
      mobileClass(withMobile(createTitleBlock({ id: "other" }), { fontSize: 24 })),
    ).not.toBe(mobileClass(block));
  });

  it("keeps distinct ids in distinct classes", () => {
    const a = withMobile(createTitleBlock({ id: "b5f2f" }), { fontSize: 14 });
    const b = withMobile(createTitleBlock({ id: "b60bf1" }), { fontSize: 24 });
    expect(mobileClass(a)).toBe("tpl-m-b5f2f");
    expect(mobileClass(b)).toBe("tpl-m-b60bf1");
    expect(
      mobileClass(withMobile(createTitleBlock({ id: "a_b" }), { fontSize: 1 })),
    ).toBe("tpl-m-a_5f_b");
    expect(
      mobileClass(withMobile(createTitleBlock({ id: "a b" }), { fontSize: 1 })),
    ).toBe("tpl-m-a_20_b");
  });

  it("gives no class to a block without a renderable override", () => {
    expect(mobileClass(createTitleBlock())).toBe("");
    expect(mobileClass(withMobile(createTitleBlock(), {}))).toBe("");
    // Image takes no font size, spacer takes nothing.
    expect(mobileClass(withMobile(createImageBlock(), { fontSize: 20 }))).toBe(
      "",
    );
    expect(mobileClass(withMobile(createSpacerBlock(), { padding: PAD }))).toBe(
      "",
    );
  });

  it("gives no class to a block without a string id", () => {
    const block = {
      ...withMobile(createTitleBlock(), { fontSize: 20 }),
      id: undefined,
    } as unknown as Block;
    expect(mobileClass(block)).toBe("");
  });

  it("ignores unusable values", () => {
    for (const mobile of [
      { fontSize: 0 },
      { fontSize: -3 },
      { fontSize: Number.NaN },
      { textAlign: "justify" },
      { padding: { top: 1, right: 1, bottom: 1 } },
      { padding: null },
    ]) {
      const block = withMobile(
        createTitleBlock(),
        mobile as unknown as MobileOverrides,
      );
      expect(mobileClass(block)).toBe("");
    }
  });

  it("gives no class to a block hidden on mobile", () => {
    const block = {
      ...withMobile(createTitleBlock(), { fontSize: 20 }),
      visibility: { desktop: true, mobile: false },
    };
    expect(mobileClass(block)).toBe("");
    expect(getCssClasses(block)).toBe("tpl-hide-mobile");
  });

  it("joins the visibility classes on one attribute", () => {
    const block = {
      ...withMobile(createTitleBlock(), { fontSize: 20 }),
      visibility: { desktop: false, mobile: true },
    };
    expect(getCssClasses(block)).toBe(`tpl-hide-desktop ${mobileClass(block)}`);
    const shown = withMobile(createTitleBlock(), { fontSize: 20 });
    expect(getCssClasses(shown)).toBe(mobileClass(shown));
  });
});

describe("mobile overrides: rules", () => {
  it("writes padding, size and alignment for a text block", () => {
    const block = withMobile(createParagraphBlock(), {
      padding: PAD,
      fontSize: 14,
      textAlign: "center",
    });
    const cls = `.${mobileClass(block)}`;
    expect(rules(block)).toEqual([
      `${cls} { padding: 4px 8px 12px 16px !important; }`,
      `${cls} * { font-size: 14px !important; }`,
      `${cls} * { text-align: center !important; }`,
    ]);
  });

  it.each([
    ["left", "0", "auto"],
    ["center", "auto", "auto"],
    ["right", "auto", "0"],
  ] as const)(
    "moves a button's table with its margins (%s)",
    (align, left, right) => {
      const block = withMobile(createButtonBlock(), { textAlign: align });
      const cls = `.${mobileClass(block)}`;
      expect(rules(block)).toEqual([
        `${cls} { text-align: ${align} !important; }`,
        `${cls} > table { margin-left: ${left} !important; margin-right: ${right} !important; }`,
      ]);
    },
  );

  it("aligns social icons through the cell alone", () => {
    const block = withMobile(createSocialIconsBlock(), { textAlign: "right" });
    expect(rules(block)).toEqual([
      `.${mobileClass(block)} { text-align: right !important; }`,
    ]);
  });

  it("pads a section's first cell, with or without a background image", () => {
    const block = withMobile(createSectionBlock(), { padding: PAD });
    const cls = `.${mobileClass(block)}`;
    expect(rules(block)).toEqual([
      `${cls} > table > tbody > tr > td, ${cls} > div > table > tbody > tr > td { padding: 4px 8px 12px 16px !important; }`,
    ]);
  });

  it("skips the padding of a section shown as a hero", () => {
    const block = withMobile(
      {
        ...createSectionBlock({ columns: "1" }),
        backgroundImage: {
          url: "https://example.com/hero.jpg",
          naturalWidth: 1200,
          naturalHeight: 600,
        },
        hero: { height: "image", verticalAlign: "middle" },
      } as Block,
      { padding: PAD },
    );
    expect(mobileClass(block)).toBe("");
  });

  it("visits section children", () => {
    const child = withMobile(createDividerBlock(), { padding: PAD });
    const section = createSectionBlock({ columns: "1", children: [[child]] });
    expect(mobileStylesheet([section])).toContain(`.${mobileClass(child)} {`);
  });

  it("writes a rule once for blocks that share an id and values", () => {
    const one = withMobile(createDividerBlock({ id: "dup" }), { padding: PAD });
    const sheet = mobileStylesheet([one, { ...one }]);
    expect(sheet.match(/\{ padding:/g)).toHaveLength(1);
  });

  it("writes nothing when no block has an override", () => {
    expect(mobileStylesheet([createTitleBlock(), createSectionBlock()])).toBe(
      "",
    );
  });
});

describe("mobile overrides: renderToMjml", () => {
  it("leaves a template without overrides unchanged", async () => {
    const blocks = [createTitleBlock({ id: "t" }), createMenuBlock({ id: "m" })];
    const plain = await renderToMjml(doc(blocks));
    expect(plain).not.toContain("tpl-m-");
    expect(plain.match(/@media/g)).toHaveLength(2);
    expect(
      await renderToMjml(
        doc(blocks.map((block) => ({ ...block, mobile: {} }))),
      ),
    ).toBe(plain);
  });

  it("adds the breakpoint block after the visibility rules", async () => {
    const block = withMobile(createTitleBlock(), { fontSize: 22 });
    const mjml = await renderToMjml(doc([block]));
    const hide = mjml.indexOf(".tpl-hide-desktop {");
    const mobile = mjml.indexOf("@media only screen and (max-width: 480px) {", hide);
    expect(hide).toBeGreaterThan(-1);
    expect(mobile).toBeGreaterThan(hide);
    expect(mjml).toContain(
      `css-class="${mobileClass(block)} tpl-rich-text tpl-rich-text-8"`,
    );
  });
});

describe("mobile overrides: mjml@5 output", () => {
  it("puts a column child's class on the padded cell", async () => {
    const blocks = [
      withMobile(createTitleBlock(), { padding: PAD }),
      withMobile(createButtonBlock(), { padding: PAD, textAlign: "center" }),
      withMobile(createImageBlock({ src: "https://example.com/a.png" }), {
        textAlign: "right",
      }),
      withMobile(createDividerBlock(), { padding: PAD }),
    ];
    const html = await compile(blocks);
    for (const block of blocks) {
      const cls = mobileClass(block);
      expect(html).toMatch(
        new RegExp(`<td [^>]*class="[^"]*\\b${cls}\\b[^"]*"[^>]*padding:`),
      );
    }
    // Button and image: the table the margin rule moves is the cell's child.
    for (const block of blocks.slice(1, 3)) {
      expect(html).toMatch(
        new RegExp(`class="[^"]*\\b${mobileClass(block)}\\b[^"]*"[^>]*>\\s*<table`),
      );
    }
  });

  it("keeps the section's padded cell where the selector looks", async () => {
    const plain = withMobile(createSectionBlock({ id: "s1" }), { padding: PAD });
    const withImage = withMobile(
      {
        ...createSectionBlock({ id: "s2" }),
        backgroundImage: { url: "https://example.com/bg.jpg" },
      } as Block,
      { padding: PAD },
    );
    const html = await compile([plain, withImage]);
    expect(html).toMatch(
      new RegExp(
        `<div class="${mobileClass(plain)}"[^>]*>\\s*<table[^>]*>\\s*<tbody>\\s*<tr>\\s*<td style="[^"]*padding:`,
      ),
    );
    expect(html).toMatch(
      new RegExp(
        `<div class="${mobileClass(withImage)}"[^>]*>\\s*<div[^>]*>\\s*<table[^>]*>\\s*<tbody>\\s*<tr>\\s*<td style="[^"]*padding:`,
      ),
    );
  });

  it("keeps the rules in the compiled head", async () => {
    const block = withMobile(createParagraphBlock(), { fontSize: 13 });
    const html = await compile([block]);
    const head = html.slice(0, html.indexOf("<body"));
    expect(head).toContain(
      `.${mobileClass(block)} * { font-size: 13px !important; }`,
    );
  });
});
