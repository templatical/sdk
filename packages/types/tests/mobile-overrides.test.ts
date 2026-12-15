import { describe, expect, it } from "vitest";
import {
  MOBILE_OVERRIDE_FIELDS,
  OperationError,
  applyMobileOverrides,
  applyOperations,
  createButtonBlock,
  createDefaultTemplateContent,
  createImageBlock,
  createSectionBlock,
  createTitleBlock,
  mobileDesktopField,
  mobileOverrideFields,
  resolveMobileOverrides,
  routeMobileUpdate,
  type Block,
  type TemplateContent,
} from "../src";

const PAD = { top: 1, right: 2, bottom: 3, left: 4 };

function withMobile(block: Block, mobile: unknown): Block {
  return { ...block, mobile } as Block;
}

function hero(): Block {
  return {
    ...createSectionBlock({ columns: "1" }),
    backgroundImage: {
      url: "https://example.com/hero.jpg",
      naturalWidth: 1200,
      naturalHeight: 600,
    },
    hero: { height: "image", verticalAlign: "middle" },
  } as Block;
}

describe("mobileOverrideFields", () => {
  it("lists each block type's fields and nothing for the others", () => {
    expect(mobileOverrideFields("title")).toEqual([
      "padding",
      "fontSize",
      "textAlign",
    ]);
    expect(mobileOverrideFields("image")).toEqual(["padding", "textAlign"]);
    expect(mobileOverrideFields("section")).toEqual(["padding"]);
    expect(mobileOverrideFields("spacer")).toEqual([]);
    expect(mobileOverrideFields("wrapper")).toEqual([]);
    expect(mobileOverrideFields("nope")).toEqual([]);
    expect(mobileOverrideFields("constructor")).toEqual([]);
    expect(mobileOverrideFields("__proto__")).toEqual([]);
  });

  it("only names fields MobileOverrides declares", () => {
    const fields = new Set(Object.values(MOBILE_OVERRIDE_FIELDS).flat());
    expect([...fields].sort()).toEqual(["fontSize", "padding", "textAlign"]);
  });
});

describe("resolveMobileOverrides", () => {
  it("applies usable fields the block type takes", () => {
    expect(
      resolveMobileOverrides(
        withMobile(createTitleBlock(), {
          padding: PAD,
          fontSize: 18,
          textAlign: "center",
        }),
      ),
    ).toEqual({
      applied: { padding: PAD, fontSize: 18, textAlign: "center" },
      ignored: [],
    });
  });

  it("reports fields the type doesn't take", () => {
    expect(
      resolveMobileOverrides(
        withMobile(createImageBlock(), { fontSize: 18, textAlign: "right" }),
      ),
    ).toEqual({
      applied: { textAlign: "right" },
      ignored: [{ field: "fontSize", reason: "type" }],
    });
    expect(
      resolveMobileOverrides(withMobile(createTitleBlock(), { color: "red" }))
        .ignored,
    ).toEqual([{ field: "color", reason: "type" }]);
  });

  it.each([
    ["fontSize", 0],
    ["fontSize", -0.5],
    ["fontSize", -1],
    ["fontSize", Number.POSITIVE_INFINITY],
    ["fontSize", "18"],
    ["textAlign", "justify"],
    ["padding", { top: 1, right: 1, bottom: 1 }],
    ["padding", { top: 1, right: 1, bottom: 1, left: "1" }],
    ["padding", null],
  ])("reports an unusable %s (%j)", (field, value) => {
    expect(
      resolveMobileOverrides(
        withMobile(createTitleBlock(), { [field]: value }),
      ),
    ).toEqual({ applied: {}, ignored: [{ field, reason: "value" }] });
  });

  it("applies a fractional font size above 0", () => {
    expect(
      resolveMobileOverrides(withMobile(createTitleBlock(), { fontSize: 0.5 }))
        .applied,
    ).toEqual({ fontSize: 0.5 });
  });

  it("skips a field set to undefined", () => {
    expect(
      resolveMobileOverrides(
        withMobile(createTitleBlock(), { fontSize: undefined }),
      ),
    ).toEqual({ applied: {}, ignored: [] });
  });

  it("keeps a hero section's desktop padding", () => {
    expect(
      resolveMobileOverrides(withMobile(hero(), { padding: PAD })),
    ).toEqual({
      applied: {},
      ignored: [{ field: "padding", reason: "hero" }],
    });
    expect(
      resolveMobileOverrides(withMobile(createSectionBlock(), { padding: PAD }))
        .applied,
    ).toEqual({ padding: PAD });
  });

  it("applies and reports nothing for a block hidden on mobile", () => {
    const block = {
      ...withMobile(createImageBlock(), { fontSize: 3, padding: PAD }),
      visibility: { desktop: true, mobile: false },
    };
    expect(resolveMobileOverrides(block)).toEqual({ applied: {}, ignored: [] });
  });

  it.each([undefined, null, "big", [1], 4])(
    "treats a non-object mobile (%j) as none",
    (mobile) => {
      expect(
        resolveMobileOverrides(withMobile(createTitleBlock(), mobile)),
      ).toEqual({ applied: {}, ignored: [] });
    },
  );
});

describe("mobile overrides and language layers", () => {
  function localized(): TemplateContent {
    const content = createDefaultTemplateContent();
    content.settings.locales = ["de"];
    content.blocks = [
      withMobile(createTitleBlock({ id: "t1" }), { fontSize: 20 }),
    ];
    return content;
  }

  it.each(["mobile", "mobile.fontSize"])(
    "refuses a language override of %s",
    (path) => {
      const value = path === "mobile" ? { fontSize: 12 } : 12;
      expect(() =>
        applyOperations(localized(), [
          {
            op: "updateBlockLocale",
            blockId: "t1",
            locale: "de",
            set: { [path]: value },
          },
        ]),
      ).toThrow(OperationError);
    },
  );

  it("still lets updateBlock set the shared value", () => {
    const next = applyOperations(localized(), [
      { op: "updateBlock", blockId: "t1", set: { mobile: { fontSize: 14 } } },
    ]);
    expect((next.blocks[0] as Block).mobile).toEqual({ fontSize: 14 });
  });
});

describe("mobileDesktopField", () => {
  it("names the field each override replaces", () => {
    expect(mobileDesktopField("title", "padding")).toBe("styles.padding");
    expect(mobileDesktopField("title", "textAlign")).toBe("textAlign");
    expect(mobileDesktopField("title", "fontSize")).toBeNull();
    expect(mobileDesktopField("paragraph", "textAlign")).toBeNull();
    expect(mobileDesktopField("button", "fontSize")).toBe("fontSize");
    expect(mobileDesktopField("button", "textAlign")).toBe("align");
    expect(mobileDesktopField("image", "fontSize")).toBeNull();
    expect(mobileDesktopField("spacer", "padding")).toBeNull();
    expect(mobileDesktopField("constructor", "padding")).toBeNull();
  });
});

describe("applyMobileOverrides", () => {
  it("copies applied values onto the fields they replace", () => {
    const button = withMobile(
      createButtonBlock({ fontSize: 18, align: "left" }),
      {
        fontSize: 14,
        textAlign: "center",
        padding: PAD,
      },
    );
    const view = applyMobileOverrides(button) as typeof button & {
      fontSize: number;
      align: string;
    };
    expect(view.fontSize).toBe(14);
    expect(view.align).toBe("center");
    expect(view.styles.padding).toEqual(PAD);
    expect(view.styles.backgroundColor).toBe(button.styles.backgroundColor);
    expect((button as unknown as { fontSize: number }).fontSize).toBe(18);
    expect(view.mobile).toEqual(button.mobile);
  });

  it("returns the block itself when nothing applies", () => {
    const title = createTitleBlock();
    expect(applyMobileOverrides(title)).toBe(title);
    const sizeOnly = withMobile(createTitleBlock(), { fontSize: 14 });
    expect(applyMobileOverrides(sizeOnly)).toBe(sizeOnly);
  });
});

describe("routeMobileUpdate", () => {
  const PAD2 = { top: 9, right: 9, bottom: 9, left: 9 };

  it("writes a changed field to mobile and keeps the block's own value", () => {
    const title = createTitleBlock({ textAlign: "left" });
    expect(routeMobileUpdate(title, { textAlign: "center" })).toEqual({
      textAlign: "left",
      mobile: { textAlign: "center" },
    });
  });

  it("routes padding inside a styles update and keeps the other styles", () => {
    const title = createTitleBlock();
    const view = applyMobileOverrides(title);
    expect(
      routeMobileUpdate(title, {
        styles: { ...view.styles, padding: PAD2 },
      }),
    ).toEqual({
      styles: title.styles,
      mobile: { padding: PAD2 },
    });
  });

  it("keeps an unchanged override when another style changes", () => {
    const title = withMobile(createTitleBlock(), { padding: PAD });
    const view = applyMobileOverrides(title);
    expect(
      routeMobileUpdate(title, {
        styles: { ...view.styles, backgroundColor: "#ff0000" },
      }),
    ).toEqual({
      styles: { ...title.styles, backgroundColor: "#ff0000" },
    });
  });

  it("unsets a value set back to the block's own", () => {
    const title = withMobile(createTitleBlock({ textAlign: "left" }), {
      textAlign: "center",
      fontSize: 12,
    });
    expect(routeMobileUpdate(title, { textAlign: "left" })).toEqual({
      textAlign: "left",
      mobile: { fontSize: 12 },
    });
    const only = withMobile(createTitleBlock({ textAlign: "left" }), {
      textAlign: "center",
    });
    expect(routeMobileUpdate(only, { textAlign: "left" })).toEqual({
      textAlign: "left",
      mobile: undefined,
    });
  });

  it("passes other fields through untouched", () => {
    const title = createTitleBlock();
    expect(routeMobileUpdate(title, { content: "<p>Hi</p>" })).toEqual({
      content: "<p>Hi</p>",
    });
  });

  it("starts from an explicit mobile value", () => {
    const title = withMobile(createTitleBlock(), { fontSize: 12 });
    expect(routeMobileUpdate(title, { mobile: { fontSize: 20 } })).toEqual({
      mobile: { fontSize: 20 },
    });
    expect(routeMobileUpdate(title, { mobile: undefined })).toEqual({
      mobile: undefined,
    });
  });

  it("keeps an absent desktop field absent", () => {
    const title = { ...createTitleBlock() } as Block & Record<string, unknown>;
    delete title.textAlign;
    expect(
      routeMobileUpdate(title, { textAlign: "center" } as Partial<Block>),
    ).toEqual({
      textAlign: undefined,
      mobile: { textAlign: "center" },
    });
  });

  it("routes padding when the same update turns the hero off", () => {
    const section = hero();
    expect(
      routeMobileUpdate(section, {
        hero: undefined,
        styles: { ...section.styles, padding: PAD2 },
      } as Partial<Block>),
    ).toEqual({
      hero: undefined,
      styles: section.styles,
      mobile: { padding: PAD2 },
    });
  });

  it("replaces a dormant hero padding when the update turns the hero off", () => {
    const section = withMobile(hero(), { padding: PAD });
    const routed = routeMobileUpdate(section, {
      hero: undefined,
      styles: { ...section.styles },
    } as Partial<Block>);
    // toEqual would treat an absent `mobile` as undefined: the key must be
    // present to clear the stored value.
    expect(Object.hasOwn(routed, "mobile")).toBe(true);
    expect(routed).toEqual({
      hero: undefined,
      styles: section.styles,
      mobile: undefined,
    });
  });

  it("replaces dormant values when the update shows the block on mobile", () => {
    const title = {
      ...createTitleBlock(),
      visibility: { mobile: false, desktop: true },
      mobile: { padding: PAD, fontSize: 12, textAlign: "right" },
    } as unknown as Block;
    expect(
      routeMobileUpdate(title, {
        visibility: { mobile: true, desktop: true },
        styles: { ...title.styles },
        textAlign: (title as unknown as { textAlign: string }).textAlign,
      } as Partial<Block>),
    ).toEqual({
      visibility: { mobile: true, desktop: true },
      styles: title.styles,
      textAlign: (title as unknown as { textAlign: string }).textAlign,
      mobile: { fontSize: 12 },
    });
  });

  it("replaces a dormant font size when the update shows the button on mobile", () => {
    const button = {
      ...createButtonBlock(),
      visibility: { mobile: false, desktop: true },
      mobile: { fontSize: 11 },
    } as unknown as Block & { fontSize: number };
    const routed = routeMobileUpdate(button, {
      visibility: { mobile: true, desktop: true },
      fontSize: button.fontSize,
    } as Partial<Block>);
    expect(Object.hasOwn(routed, "mobile")).toBe(true);
    expect(routed).toEqual({
      visibility: { mobile: true, desktop: true },
      fontSize: button.fontSize,
      mobile: undefined,
    });
  });

  it("keeps an explicit mobile font size sent with the desktop value", () => {
    const button = createButtonBlock({ fontSize: 18 }) as Block;
    expect(
      routeMobileUpdate(button, {
        fontSize: 18,
        mobile: { fontSize: 14 },
      } as Partial<Block>),
    ).toEqual({ fontSize: 18, mobile: { fontSize: 14 } });
  });

  it("keeps an explicit mobile font size when the update shows the button", () => {
    const button = {
      ...createButtonBlock({ fontSize: 18 }),
      visibility: { mobile: false, desktop: true },
      mobile: { fontSize: 11 },
    } as unknown as Block;
    expect(
      routeMobileUpdate(button, {
        visibility: { mobile: true, desktop: true },
        fontSize: 18,
        mobile: { fontSize: 14 },
      } as Partial<Block>),
    ).toEqual({
      visibility: { mobile: true, desktop: true },
      fontSize: 18,
      mobile: { fontSize: 14 },
    });
  });

  it("routes padding when a language layer cleared the styles", () => {
    const title = { ...createTitleBlock() } as Block & Record<string, unknown>;
    delete title.styles;
    expect(
      routeMobileUpdate(
        title as Block,
        { styles: { padding: PAD2 } } as Partial<Block>,
      ),
    ).toEqual({ mobile: { padding: PAD2 } });
    const bare = { ...createTitleBlock(), styles: {} } as unknown as Block;
    expect(
      routeMobileUpdate(bare, { styles: { padding: PAD2 } } as Partial<Block>),
    ).toEqual({
      styles: { padding: undefined },
      mobile: { padding: PAD2 },
    });
  });

  it("keeps desktop padding when an update turns a hero on with the projected value", () => {
    const configured = withMobile(
      { ...hero(), columns: "2", children: [[], []] } as Block,
      { padding: PAD },
    );
    const view = applyMobileOverrides(configured);
    expect(
      routeMobileUpdate(configured, {
        columns: "1",
        children: [[]],
        styles: view.styles,
      } as Partial<Block>),
    ).toEqual({
      columns: "1",
      children: [[]],
      styles: configured.styles,
    });
  });

  it("leaves a hero's padding on the desktop field", () => {
    const section = hero();
    expect(
      routeMobileUpdate(section, {
        styles: { ...section.styles, padding: PAD2 },
      }),
    ).toEqual({ styles: { ...section.styles, padding: PAD2 } });
  });
});
