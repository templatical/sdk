// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import {
  createDefaultTemplateContent,
  createImageBlock,
  createParagraphBlock,
  createSectionBlock,
  createTitleBlock,
  type Block,
  type TemplateContent,
} from "@templatical/types";
import { openLanguages } from "./helpers/localization";
import { mobileTextPresentation } from "../src/utils/mobileTextPresentation";

const PAD = { top: 3, right: 5, bottom: 7, left: 9 };

function content(): TemplateContent {
  const result = createDefaultTemplateContent();
  result.settings.locale = "en";
  result.blocks = [
    createTitleBlock({ id: "title", content: "Hello", textAlign: "left" }),
    createParagraphBlock({ id: "para", content: "<p>Body</p>" }),
    createImageBlock({ id: "image", src: "https://example.com/a.png" }),
  ];
  return result;
}

async function open(blocks?: (base: TemplateContent) => void) {
  const base = content();
  blocks?.(base);
  const opened = await openLanguages({ content: base, localization: undefined });
  return opened;
}

async function settle(): Promise<void> {
  await nextTick();
  await vi.dynamicImportSettled();
  await flushPromises();
}

function stored(editor: { content: { value: TemplateContent } }, id: string) {
  return editor.content.value.blocks.find((block) => block.id === id) as Block &
    Record<string, unknown>;
}

describe("mobileTextPresentation", () => {
  const title = (mobile: Block["mobile"]) =>
    ({ ...createTitleBlock(), mobile }) as Block;

  it("turns the rules on only in the mobile viewport", () => {
    const block = title({ fontSize: 14, textAlign: "center" });
    expect(mobileTextPresentation(block, "desktop")).toEqual({
      classes: [],
      style: {},
    });
    expect(mobileTextPresentation(block, "mobile")).toEqual({
      classes: ["tpl-mobile-font-size", "tpl-mobile-text-align"],
      style: {
        "--tpl-mobile-font-size": "14px",
        "--tpl-mobile-text-align": "center",
      },
    });
  });

  it("sizes a button but leaves its alignment to the align field", () => {
    const button = {
      ...createTitleBlock(),
      type: "button",
      mobile: { fontSize: 12, textAlign: "right" },
    } as unknown as Block;
    expect(mobileTextPresentation(button, "mobile")).toEqual({
      classes: ["tpl-mobile-font-size"],
      style: { "--tpl-mobile-font-size": "12px" },
    });
  });

  it("ignores values the block does not render", () => {
    const image = {
      ...createImageBlock(),
      mobile: { fontSize: 12, textAlign: "right" },
    } as Block;
    expect(mobileTextPresentation(image, "mobile")).toEqual({
      classes: [],
      style: {},
    });
    expect(mobileTextPresentation(title({ fontSize: 0 }), "mobile")).toEqual({
      classes: [],
      style: {},
    });
  });
});

function heroAndPlain(base: TemplateContent): void {
  base.blocks = [
    {
      ...createSectionBlock({ id: "hero", columns: "1", children: [[]] }),
      backgroundImage: {
        url: "https://example.com/hero.jpg",
        naturalWidth: 1200,
        naturalHeight: 600,
      },
      hero: { height: "image", verticalAlign: "middle" },
    } as Block,
    createSectionBlock({ id: "plain", columns: "1", children: [[]] }),
  ];
}

async function openMobileSection(
  wrapper: Awaited<ReturnType<typeof open>>["wrapper"],
): Promise<void> {
  const header = wrapper.get('[data-testid="block-settings-mobile"]');
  if (!wrapper.get('[data-testid="block-settings-mobile-content"]').isVisible())
    await header.trigger("click");
  await settle();
}

describe("Mobile settings section", () => {
  it("writes the title's phone alignment to mobile and leaves the block's own", async () => {
    const { wrapper, editor } = await open();
    editor.selectBlock("title");
    await settle();
    expect(
      wrapper.get('[data-testid="block-settings-mobile-content"]').isVisible(),
    ).toBe(false);
    await openMobileSection(wrapper);

    const field = wrapper.get('[data-mobile-field="textAlign"]');
    expect(field.find('[data-testid="field-mobile-pill"]').exists()).toBe(false);
    await field.get('button[aria-label="Center"]').trigger("click");
    await settle();

    expect(stored(editor, "title").textAlign).toBe("left");
    expect(stored(editor, "title").mobile).toEqual({ textAlign: "center" });
    expect(field.get('[data-testid="field-mobile-pill"]').text()).toBe(
      "Mobile",
    );
    const desktopRow = wrapper.get('[data-locale-path="textAlign"]');
    expect(
      desktopRow.get('button[aria-label="Left"]').attributes("aria-checked"),
    ).toBe("true");

    await field.get('[data-testid="field-mobile-reset"]').trigger("click");
    await settle();
    expect(stored(editor, "title").mobile).toBeUndefined();
    expect(stored(editor, "title").textAlign).toBe("left");
  });

  it("opens with the block's mobile values shown", async () => {
    const { wrapper, editor } = await open((base) => {
      (base.blocks[0] as Block).mobile = { textAlign: "right" };
    });
    editor.selectBlock("title");
    await settle();
    const content = wrapper.get(
      '[data-testid="block-settings-mobile-content"]',
    );
    expect(content.isVisible()).toBe(true);
    expect(
      content
        .get('[data-mobile-field="textAlign"] button[aria-label="Right"]')
        .attributes("aria-checked"),
    ).toBe("true");
  });

  it("edits the block's own values in the mobile viewport", async () => {
    const { wrapper, editor } = await open((base) => {
      (base.blocks[0] as Block).mobile = { textAlign: "right" };
    });
    editor.setViewport("mobile");
    editor.selectBlock("title");
    await settle();
    const desktopRow = wrapper.get('[data-locale-path="textAlign"]');
    expect(
      desktopRow.get('button[aria-label="Left"]').attributes("aria-checked"),
    ).toBe("true");
    await desktopRow.get('button[aria-label="Center"]').trigger("click");
    await settle();
    expect(stored(editor, "title").textAlign).toBe("center");
    expect(stored(editor, "title").mobile).toEqual({ textAlign: "right" });
  });

  it("keeps the other mobile values when one field resets", async () => {
    const { wrapper, editor } = await open((base) => {
      (base.blocks[0] as Block).mobile = { textAlign: "right", padding: PAD };
    });
    editor.selectBlock("title");
    await settle();
    await wrapper
      .get('[data-mobile-field="textAlign"] [data-testid="field-mobile-reset"]')
      .trigger("click");
    await settle();
    expect(stored(editor, "title").mobile).toEqual({ padding: PAD });
  });

  it("shows the desktop padding until a phone padding is set", async () => {
    const { wrapper, editor } = await open();
    editor.selectBlock("title");
    await settle();
    await openMobileSection(wrapper);
    const field = wrapper.get('[data-mobile-field="padding"]');
    const top = field.get('input[aria-label="Top"]');
    const desktopTop = (stored(editor, "title").styles as Block["styles"])
      .padding.top;
    expect((top.element as HTMLInputElement).value).toBe(String(desktopTop));
    expect(field.find('[data-testid="field-mobile-pill"]').exists()).toBe(false);

    await top.setValue("2");
    await top.trigger("input");
    await settle();
    const mobile = stored(editor, "title").mobile as { padding: { top: number } };
    expect(mobile.padding.top).toBe(2);
    expect(
      (stored(editor, "title").styles as Block["styles"]).padding.top,
    ).toBe(desktopTop);
    expect(field.get('[data-testid="field-mobile-pill"]').text()).toBe(
      "Mobile",
    );
  });

  it("ignores a mobile font size of 0", async () => {
    const { wrapper, editor } = await open((base) => {
      (base.blocks[1] as Block).mobile = { fontSize: 13 };
    });
    editor.selectBlock("para");
    await settle();
    const input = wrapper.get('[data-testid="mobile-font-size"]');
    await input.setValue("0");
    await input.trigger("change");
    await settle();
    expect(stored(editor, "para").mobile).toEqual({ fontSize: 13 });
    expect((input.element as HTMLInputElement).value).toBe("13");
  });

  it("sets and clears a paragraph's mobile font size and alignment", async () => {
    const { wrapper, editor } = await open();
    editor.selectBlock("para");
    await settle();
    await openMobileSection(wrapper);

    const input = wrapper.get('[data-testid="mobile-font-size"]');
    expect((input.element as HTMLInputElement).value).toBe("");
    await input.setValue("13");
    await input.trigger("change");
    await settle();
    expect(stored(editor, "para").mobile).toEqual({ fontSize: 13 });

    const group = wrapper.get(
      '[data-mobile-field="textAlign"] [role="radiogroup"]',
    );
    const labelId = group.attributes("aria-labelledby");
    expect(wrapper.get(`[id="${labelId}"]`).text()).toBe("Alignment on phones");
    const sizeLabel = wrapper.get('[data-mobile-field="fontSize"] label');
    expect(sizeLabel.attributes("for")).toBe(input.attributes("id"));
    expect(input.attributes("id")).not.toContain("para");
    await wrapper
      .get('[data-mobile-field="textAlign"] button[aria-label="Right"]')
      .trigger("click");
    await settle();
    expect(stored(editor, "para").mobile).toEqual({
      fontSize: 13,
      textAlign: "right",
    });

    const sizeInput = wrapper.get('[data-testid="mobile-font-size"]');
    await sizeInput.setValue("");
    await sizeInput.trigger("change");
    await settle();
    expect(stored(editor, "para").mobile).toEqual({ textAlign: "right" });

    await wrapper
      .get('[data-mobile-field="textAlign"] [data-testid="field-mobile-reset"]')
      .trigger("click");
    await settle();
    expect(stored(editor, "para").mobile).toBeUndefined();
  });

  it("offers no section for a hero, and padding for a plain section", async () => {
    const { wrapper, editor } = await open(heroAndPlain);
    editor.selectBlock("hero");
    await settle();
    expect(wrapper.find('[data-testid="block-settings-mobile"]').exists()).toBe(
      false,
    );
    editor.selectBlock("plain");
    await settle();
    await openMobileSection(wrapper);
    expect(
      wrapper
        .findAll("[data-mobile-field]")
        .map((field) => field.attributes("data-mobile-field")),
    ).toEqual(["padding"]);
  });

  it("keeps only a reset for padding stored before hero mode", async () => {
    const { wrapper, editor } = await open((base) => {
      heroAndPlain(base);
      (base.blocks[0] as Block).mobile = { padding: PAD };
    });
    editor.selectBlock("hero");
    await settle();
    const row = wrapper.get('[data-mobile-field="hero-padding"]');
    expect(row.find('input[aria-label="Top"]').exists()).toBe(false);
    expect(wrapper.find('[data-mobile-field="padding"]').exists()).toBe(false);
    await row.get('[data-testid="field-mobile-reset"]').trigger("click");
    await settle();
    expect(stored(editor, "hero").mobile).toBeUndefined();
    expect(wrapper.find('[data-testid="block-settings-mobile"]').exists()).toBe(
      false,
    );
  });

  it("offers no section for a block hidden on mobile", async () => {
    const { wrapper, editor } = await open((base) => {
      (base.blocks[0] as Block).visibility = { desktop: true, mobile: false };
    });
    editor.selectBlock("title");
    await settle();
    expect(wrapper.find('[data-testid="block-settings-mobile"]').exists()).toBe(
      false,
    );
  });

  it("lists the image's padding and alignment", async () => {
    const { wrapper, editor } = await open();
    editor.selectBlock("image");
    await settle();
    await openMobileSection(wrapper);
    expect(
      wrapper
        .findAll("[data-mobile-field]")
        .map((field) => field.attributes("data-mobile-field")),
    ).toEqual(["padding", "textAlign"]);
  });
});

describe("mobile viewport canvas", () => {
  function blockContent(wrapper: Awaited<ReturnType<typeof open>>["wrapper"], id: string) {
    return wrapper.get(`[data-block-id="${id}"] .tpl-block-content`);
  }

  it("shows mobile values only in the mobile viewport", async () => {
    const { wrapper, editor } = await open((base) => {
      (base.blocks[0] as Block).mobile = {
        fontSize: 15,
        textAlign: "center",
        padding: PAD,
      };
    });
    await settle();

    let title = blockContent(wrapper, "title");
    expect(title.classes()).not.toContain("tpl-mobile-font-size");
    expect(title.attributes("style")).not.toContain("3px 5px 7px 9px");

    editor.setViewport("mobile");
    await settle();
    title = blockContent(wrapper, "title");
    expect(title.classes()).toEqual(
      expect.arrayContaining(["tpl-mobile-font-size", "tpl-mobile-text-align"]),
    );
    const style = title.attributes("style") ?? "";
    expect(style).toContain("--tpl-mobile-font-size: 15px");
    expect(style).toContain("--tpl-mobile-text-align: center");
    expect(style).toContain("padding: 3px 5px 7px 9px");
  });
});
