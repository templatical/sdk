import { describe, expect, it } from "vitest";
import {
  MOBILE_OVERRIDE_FIELDS,
  applyMobileOverrides,
  mobileDesktopField,
  mobileOverrideFields,
  resolveMobileOverrides,
} from "../src/internal";
import {
  OperationError,
  applyOperations,
  createButtonBlock,
  createDefaultTemplateContent,
  createImageBlock,
  createSectionBlock,
  createTitleBlock,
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
    hero: { height: "image", verticalAlign: "center" },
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

