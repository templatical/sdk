import { describe, expect, it, vi } from "vitest";
import {
  generateId,
  createTitleBlock,
  createParagraphBlock,
  createImageBlock,
  createButtonBlock,
  createDividerBlock,
  createSectionBlock,
  createSlotBlock,
  createVideoBlock,
  createSocialIconsBlock,
  createSpacerBlock,
  createHtmlBlock,
  createMenuBlock,
  createTableBlock,
  createCountdownBlock,
  createWrapperBlock,
  createCustomBlock,
  createBlock,
  cloneBlock,
  applyOperations,
  createDefaultTemplateContent,
  BUTTON_BLOCK_DEFAULTS,
  DEFAULT_BLOCK_DEFAULTS,
  type CustomBlockDefinition,
  type BlockDefaults,
  type SectionBlock,
} from "../src";

describe("generateId", () => {
  it("returns a UUID string", () => {
    const id = generateId();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it("returns unique IDs", () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateId()));
    expect(ids.size).toBe(100);
  });
});

describe("block factory functions", () => {
  it("creates a title block with defaults", () => {
    const block = createTitleBlock();
    expect(block.type).toBe("title");
    expect(block.content).toBe("<p>Enter your title</p>");
    expect(block.level).toBe(2);
    expect(block.id).toMatch(/^[0-9a-f-]+$/);
  });

  it("creates a title block with partial overrides", () => {
    const block = createTitleBlock({ level: 3, color: "#000" });
    expect(block.level).toBe(3);
    expect(block.color).toBe("#000");
    expect(block.type).toBe("title");
  });

  it("creates a paragraph block with defaults", () => {
    const block = createParagraphBlock();
    expect(block.type).toBe("paragraph");
    expect(block.content).toBe("<p>Enter your text here</p>");
    expect(block.id).toMatch(/^[0-9a-f-]+$/);
  });

  it("creates a paragraph block with partial overrides", () => {
    const block = createParagraphBlock({ content: "<p>Custom</p>" });
    expect(block.content).toBe("<p>Custom</p>");
    expect(block.type).toBe("paragraph");
  });

  it("creates an image block with defaults", () => {
    const block = createImageBlock();
    expect(block.type).toBe("image");
    expect(block.src).toBe("");
    expect(block.width).toBe("full");
  });

  // An absent height is what makes the renderer emit no `height` attribute, so
  // MJML's own `auto` default applies and the image keeps its aspect ratio.
  // A numeric default here would silently stretch every new image.
  it("creates an image block with no height, and keeps an explicit one", () => {
    expect(createImageBlock().height).toBeUndefined();
    expect(createImageBlock({ height: 180 }).height).toBe(180);
  });

  it("creates a video block with no height, and keeps an explicit one", () => {
    expect(createVideoBlock().height).toBeUndefined();
    expect(createVideoBlock({ height: 220 }).height).toBe(220);
  });

  // Absent, not 0: the renderer emits no `border-radius` attribute for either,
  // but a stored 0 would show up in every exported template's JSON as though
  // the author had chosen square corners.
  it("creates an image block with no corner radius, and keeps an explicit one", () => {
    expect(createImageBlock().borderRadius).toBeUndefined();
    expect(createImageBlock({ borderRadius: 60 }).borderRadius).toBe(60);
  });

  // Absent, not false: an omitted flag follows the automatic full-width rule,
  // and storing false on every new image would turn that rule off.
  it("leaves an image's mobile width unset, and keeps an explicit one", () => {
    expect(createImageBlock().fluidOnMobile).toBeUndefined();
    expect(createImageBlock({ fluidOnMobile: true }).fluidOnMobile).toBe(true);
    expect(createImageBlock({ fluidOnMobile: false }).fluidOnMobile).toBe(
      false,
    );
  });

  it("creates a button block with defaults", () => {
    const block = createButtonBlock();
    expect(block.type).toBe("button");
    expect(block.text).toBe("Click Here");
    expect(block.backgroundColor).toBe("#333333");
    // Matches MJML's own default, so a new button renders where it always did.
    expect(block.align).toBe("center");
  });

  it("creates a button block with an explicit align", () => {
    const block = createButtonBlock({ align: "left" });
    expect(block.align).toBe("left");
  });

  // Absent, not "bold": an omitted weight renders bold, and storing the
  // default on every new button would write it into templates that never
  // chose a weight.
  it("leaves a button's weight unset, and keeps an explicit one", () => {
    expect(createButtonBlock().fontWeight).toBeUndefined();
    expect(createButtonBlock({ fontWeight: "regular" }).fontWeight).toBe(
      "regular",
    );
    expect(createButtonBlock({ fontWeight: "medium" }).fontWeight).toBe(
      "medium",
    );
    expect(createButtonBlock({ fontWeight: "bold" }).fontWeight).toBe("bold");
  });

  it("creates a divider block with defaults", () => {
    const block = createDividerBlock();
    expect(block.type).toBe("divider");
    expect(block.lineStyle).toBe("solid");
  });

  it("creates a section block with defaults", () => {
    const block = createSectionBlock();
    expect(block.type).toBe("section");
    expect(block.columns).toBe("1");
    expect(block.children).toEqual([[]]);
    // borderRadius + wrapper are opt-in: absent by default so existing content is unchanged.
    expect(block.borderRadius).toBeUndefined();
    expect(block.wrapper).toBeUndefined();
    // stackOnMobile is opt-in: absent means columns stack on mobile (MJML default).
    expect(block.stackOnMobile).toBeUndefined();
  });

  it("applies a borderRadius override on a section block", () => {
    const block = createSectionBlock({ borderRadius: 12 });
    expect(block.borderRadius).toBe(12);
  });

  it("applies a stackOnMobile override on a section block", () => {
    expect(createSectionBlock({ stackOnMobile: false }).stackOnMobile).toBe(
      false,
    );
    expect(createSectionBlock({ stackOnMobile: true }).stackOnMobile).toBe(
      true,
    );
  });

  it("applies a wrapper (outer frame) override on a section block", () => {
    const block = createSectionBlock({
      wrapper: {
        backgroundColor: "#123456",
        padding: { top: 10, right: 10, bottom: 10, left: 10 },
        borderRadius: 6,
      },
    });
    expect(block.wrapper?.backgroundColor).toBe("#123456");
    expect(block.wrapper?.padding).toEqual({
      top: 10,
      right: 10,
      bottom: 10,
      left: 10,
    });
    expect(block.wrapper?.borderRadius).toBe(6);
  });

  it("creates a video block with defaults", () => {
    const block = createVideoBlock();
    expect(block.type).toBe("video");
    expect(block.url).toBe("");
  });

  it("creates a social icons block with defaults", () => {
    const block = createSocialIconsBlock();
    expect(block.type).toBe("social");
    expect(block.icons).toEqual([]);
  });

  it("creates a spacer block with defaults", () => {
    const block = createSpacerBlock();
    expect(block.type).toBe("spacer");
    expect(block.height).toBe(24);
  });

  it("creates an html block with defaults", () => {
    const block = createHtmlBlock();
    expect(block.type).toBe("html");
    expect(block.content).toBe("");
  });

  it("creates a menu block with defaults", () => {
    const block = createMenuBlock();
    expect(block.type).toBe("menu");
    expect(block.items).toEqual([]);
  });

  it("creates a table block with 3x3 grid", () => {
    const block = createTableBlock();
    expect(block.type).toBe("table");
    expect(block.rows).toHaveLength(3);
    expect(block.rows[0].cells).toHaveLength(3);
  });

  it("creates a countdown block with defaults", () => {
    const block = createCountdownBlock();
    expect(block.type).toBe("countdown");
    expect(block.showDays).toBe(true);
  });

  it("creates a custom block from definition", () => {
    const definition: CustomBlockDefinition = {
      type: "product-card",
      name: "Product Card",
      fields: [
        { key: "title", label: "Title", type: "text", default: "Hello" },
        { key: "count", label: "Count", type: "number", default: 5 },
        { key: "active", label: "Active", type: "boolean" },
      ],
      template: "<div>{{title}}</div>",
    };

    const block = createCustomBlock(definition);
    expect(block.type).toBe("custom");
    expect(block.customType).toBe("product-card");
    expect(block.fieldValues.title).toBe("Hello");
    expect(block.fieldValues.count).toBe(5);
    expect(block.fieldValues.active).toBe(false);
  });
});

describe("createBlock", () => {
  it("creates blocks by type string", () => {
    expect(createBlock("title").type).toBe("title");
    expect(createBlock("paragraph").type).toBe("paragraph");
    expect(createBlock("image").type).toBe("image");
    expect(createBlock("button").type).toBe("button");
    expect(createBlock("section").type).toBe("section");
    expect(createBlock("divider").type).toBe("divider");
    expect(createBlock("spacer").type).toBe("spacer");
    expect(createBlock("html").type).toBe("html");
    expect(createBlock("social").type).toBe("social");
    expect(createBlock("menu").type).toBe("menu");
    expect(createBlock("table").type).toBe("table");
    expect(createBlock("video").type).toBe("video");
    expect(createBlock("countdown").type).toBe("countdown");
  });

  it("throws for unknown block type", () => {
    expect(() => createBlock("unknown" as never)).toThrow(
      "Unknown block type: unknown",
    );
  });

  it("throws for custom block type (requires definition)", () => {
    expect(() => createBlock("custom" as never)).toThrow(
      "Unknown block type: custom",
    );
  });
});

describe("cloneBlock", () => {
  it("copies a wrapper subtree once and remints every block ID", () => {
    const leaf = createParagraphBlock({ content: "<p>Leaf</p>" });
    const section = createSectionBlock({ children: [[leaf]] });
    const source = createWrapperBlock({ children: [section] });
    const stringify = vi.spyOn(JSON, "stringify");
    let cloned;
    try {
      cloned = cloneBlock(source);
      expect(stringify).toHaveBeenCalledTimes(1);
    } finally {
      stringify.mockRestore();
    }
    if (cloned.type !== "wrapper" || cloned.children[0].type !== "section")
      throw new Error("unexpected clone shape");
    const copySection = cloned.children[0];
    const copyLeaf = copySection.children[0][0];
    const sourceIds = [source.id, section.id, leaf.id];
    const copyIds = [cloned.id, copySection.id, copyLeaf.id];
    expect(new Set(copyIds).size).toBe(3);
    for (const id of copyIds) expect(sourceIds).not.toContain(id);
    expect({
      ...cloned,
      id: source.id,
      children: [
        {
          ...copySection,
          id: section.id,
          children: [[{ ...copyLeaf, id: leaf.id }]],
        },
      ],
    }).toEqual(source);
  });
  it("creates a deep copy with a new ID", () => {
    const original = createTitleBlock({ content: "<p>Test</p>" });
    const cloned = cloneBlock(original);

    expect(cloned.id).not.toBe(original.id);
    expect(cloned.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(cloned.type).toBe("title");
    if (cloned.type === "title") {
      expect(cloned.content).toBe("<p>Test</p>");
    }
  });

  it("recursively clones section children with new IDs", () => {
    const child = createParagraphBlock();
    const section = createSectionBlock({ children: [[child]] });
    const cloned = cloneBlock(section);

    expect(cloned.id).not.toBe(section.id);
    expect(cloned.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    if (cloned.type === "section") {
      expect(cloned.children[0][0].id).not.toBe(child.id);
      expect(cloned.children[0][0].id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
    }
  });

  it("gives table rows and cells, menu items and social icons new IDs", () => {
    const table = createTableBlock();
    const menu = createMenuBlock({
      items: [
        {
          id: "home",
          text: "Home",
          url: "https://example.com",
          openInNewTab: false,
          bold: false,
          underline: false,
        },
      ],
    });
    const social = createSocialIconsBlock({
      icons: [{ id: "x", platform: "twitter", url: "https://x.com" }],
    });

    const clonedTable = cloneBlock(table);
    const clonedMenu = cloneBlock(menu);
    const clonedSocial = cloneBlock(social);

    if (
      clonedTable.type !== "table" ||
      clonedMenu.type !== "menu" ||
      clonedSocial.type !== "social"
    ) {
      throw new Error("cloneBlock changed the block type");
    }
    const ids = (items: { id: string }[]) => items.map((item) => item.id);
    const cellIds = (rows: { cells: { id: string }[] }[]) =>
      rows.flatMap((row) => ids(row.cells));

    expect(table.rows.length).toBeGreaterThan(0);
    expect(menu.items.length).toBeGreaterThan(0);
    expect(social.icons.length).toBeGreaterThan(0);
    for (const id of ids(clonedTable.rows)) {
      expect(ids(table.rows)).not.toContain(id);
    }
    for (const id of cellIds(clonedTable.rows)) {
      expect(cellIds(table.rows)).not.toContain(id);
    }
    for (const id of ids(clonedMenu.items)) {
      expect(ids(menu.items)).not.toContain(id);
    }
    for (const id of ids(clonedSocial.icons)) {
      expect(ids(social.icons)).not.toContain(id);
    }
  });

  it("does not mutate the original", () => {
    const original = createButtonBlock({ text: "Original" });
    const cloned = cloneBlock(original);
    if (cloned.type === "button") {
      (cloned as { text: string }).text = "Modified";
    }
    expect(original.text).toBe("Original");
  });

  it("recursively clones deeply nested sections (section within section)", () => {
    const innerChild = createParagraphBlock({ content: "<p>Inner</p>" });
    const innerSection = createSectionBlock({ children: [[innerChild]] });
    const outerSection = createSectionBlock({ children: [[innerSection]] });

    const cloned = cloneBlock(outerSection);

    expect(cloned.id).not.toBe(outerSection.id);
    expect(cloned.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    if (cloned.type === "section") {
      const clonedInner = cloned.children[0][0];
      expect(clonedInner.id).not.toBe(innerSection.id);
      expect(clonedInner.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
      if (clonedInner.type === "section") {
        const clonedInnerChild = clonedInner.children[0][0];
        expect(clonedInnerChild.id).not.toBe(innerChild.id);
        expect(clonedInnerChild.id).toMatch(
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
        );
      }
    }
  });

  it("ensures ALL nested IDs are unique after cloning", () => {
    const child1 = createParagraphBlock();
    const child2 = createImageBlock();
    const child3 = createButtonBlock();
    const section = createSectionBlock({
      columns: "3",
      children: [[child1], [child2], [child3]],
    });
    const cloned = cloneBlock(section);

    const originalIds = [section.id, child1.id, child2.id, child3.id];
    const clonedIds: string[] = [cloned.id];
    if (cloned.type === "section") {
      for (const col of cloned.children) {
        for (const block of col) {
          clonedIds.push(block.id);
        }
      }
    }

    // No cloned ID should match any original ID
    for (const clonedId of clonedIds) {
      expect(originalIds).not.toContain(clonedId);
    }

    // All cloned IDs should be unique among themselves
    expect(new Set(clonedIds).size).toBe(clonedIds.length);
  });

  it("clones non-section block without touching children", () => {
    const block = createImageBlock({ src: "https://example.com/img.png" });
    const cloned = cloneBlock(block);
    expect(cloned.id).not.toBe(block.id);
    expect(cloned.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    if (cloned.type === "image") {
      expect(cloned.src).toBe("https://example.com/img.png");
    }
  });
});

describe("createCustomBlock edge cases", () => {
  it("creates custom block with empty fields array", () => {
    const definition: CustomBlockDefinition = {
      type: "empty-block",
      name: "Empty Block",
      fields: [],
      template: "<div></div>",
    };
    const block = createCustomBlock(definition);
    expect(block.fieldValues).toEqual({});
    expect(block.customType).toBe("empty-block");
  });

  it("creates custom block with repeatable field defaults to empty array", () => {
    const definition: CustomBlockDefinition = {
      type: "list-block",
      name: "List Block",
      fields: [
        {
          key: "items",
          label: "Items",
          type: "repeatable",
          fields: [{ key: "name", label: "Name", type: "text" }],
        },
      ],
      template: "<div></div>",
    };
    const block = createCustomBlock(definition);
    expect(block.fieldValues.items).toEqual([]);
  });

  it("creates custom block with all field types using defaults", () => {
    const definition: CustomBlockDefinition = {
      type: "full-block",
      name: "Full Block",
      fields: [
        { key: "title", label: "Title", type: "text" },
        { key: "desc", label: "Desc", type: "textarea" },
        { key: "img", label: "Image", type: "image" },
        { key: "clr", label: "Color", type: "color" },
        { key: "num", label: "Number", type: "number" },
        {
          key: "sel",
          label: "Select",
          type: "select",
          options: [{ label: "A", value: "a" }],
        },
        { key: "flag", label: "Flag", type: "boolean" },
      ],
      template: "<div></div>",
    };
    const block = createCustomBlock(definition);
    expect(block.fieldValues.title).toBe("");
    expect(block.fieldValues.desc).toBe("");
    expect(block.fieldValues.img).toBe("");
    expect(block.fieldValues.clr).toBe("");
    expect(block.fieldValues.num).toBe(0);
    expect(block.fieldValues.sel).toBe("");
    expect(block.fieldValues.flag).toBe(false);
  });

  it("creates custom block with dataSource sets dataSourceFetched", () => {
    const definition: CustomBlockDefinition = {
      type: "data-block",
      name: "Data Block",
      fields: [],
      template: "<div></div>",
      dataSource: {
        label: "Fetch Data",
        onFetch: async () => null,
      },
    };
    const block = createCustomBlock(definition);
    expect(block.dataSourceFetched).toBe(false);
  });

  it("creates custom block without dataSource does not set dataSourceFetched", () => {
    const definition: CustomBlockDefinition = {
      type: "simple-block",
      name: "Simple Block",
      fields: [],
      template: "<div></div>",
    };
    const block = createCustomBlock(definition);
    expect(block).not.toHaveProperty("dataSourceFetched");
  });
});

describe("createCustomBlock with defaultStyles", () => {
  it("uses base 10px padding when no defaultStyles provided", () => {
    const definition: CustomBlockDefinition = {
      type: "plain",
      name: "Plain",
      fields: [],
      template: "<div></div>",
    };
    const block = createCustomBlock(definition);
    expect(block.styles.padding).toEqual({
      top: 10,
      right: 10,
      bottom: 10,
      left: 10,
    });
    expect(block.styles.backgroundColor).toBeUndefined();
  });

  it("overrides padding when defaultStyles.padding provided", () => {
    const definition: CustomBlockDefinition = {
      type: "no-pad",
      name: "No Pad",
      fields: [],
      template: "<div></div>",
      defaultStyles: {
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
      },
    };
    const block = createCustomBlock(definition);
    expect(block.styles.padding).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    // backgroundColor remains at base (undefined)
    expect(block.styles.backgroundColor).toBeUndefined();
  });

  it("overrides only specified BlockStyles keys (partial merge)", () => {
    const definition: CustomBlockDefinition = {
      type: "bg-only",
      name: "BG Only",
      fields: [],
      template: "<div></div>",
      defaultStyles: {
        backgroundColor: "#fafafa",
      },
    };
    const block = createCustomBlock(definition);
    expect(block.styles.backgroundColor).toBe("#fafafa");
    // padding stays at base 10
    expect(block.styles.padding).toEqual({
      top: 10,
      right: 10,
      bottom: 10,
      left: 10,
    });
  });

  it("combines defaultStyles with dataSource without conflict", () => {
    const definition: CustomBlockDefinition = {
      type: "data-styled",
      name: "Data Styled",
      fields: [],
      template: "<div></div>",
      dataSource: { label: "Fetch", onFetch: async () => null },
      defaultStyles: {
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
      },
    };
    const block = createCustomBlock(definition);
    expect(block.dataSourceFetched).toBe(false);
    expect(block.styles.padding).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
  });

  it("still populates fieldValues alongside defaultStyles", () => {
    const definition: CustomBlockDefinition = {
      type: "styled-fields",
      name: "Styled Fields",
      fields: [{ key: "title", label: "Title", type: "text", default: "Hi" }],
      template: "<div>{{title}}</div>",
      defaultStyles: {
        padding: { top: 5, right: 5, bottom: 5, left: 5 },
      },
    };
    const block = createCustomBlock(definition);
    expect(block.fieldValues.title).toBe("Hi");
    expect(block.styles.padding).toEqual({
      top: 5,
      right: 5,
      bottom: 5,
      left: 5,
    });
  });
});

describe("createBlock with blockDefaults", () => {
  it("applies title defaults via createBlock", () => {
    const defaults: BlockDefaults = {
      title: { level: 3, color: "#000000" },
    };
    const block = createBlock("title", defaults);
    expect(block.type).toBe("title");
    if (block.type === "title") {
      expect(block.level).toBe(3);
      expect(block.color).toBe("#000000");
      expect(block.content).toBe("<p>Enter your title</p>");
    }
  });

  it("applies paragraph defaults via createBlock", () => {
    const defaults: BlockDefaults = {
      paragraph: { content: "<p>Custom paragraph</p>" },
    };
    const block = createBlock("paragraph", defaults);
    expect(block.type).toBe("paragraph");
    if (block.type === "paragraph") {
      expect(block.content).toBe("<p>Custom paragraph</p>");
    }
  });

  it("applies button defaults with deep-merged nested styles", () => {
    const defaults: BlockDefaults = {
      button: {
        backgroundColor: "#ff6600",
        styles: { padding: { top: 20, right: 10, bottom: 20, left: 10 } },
      },
    };
    const block = createBlock("button", defaults);
    if (block.type === "button") {
      expect(block.backgroundColor).toBe("#ff6600");
      expect(block.textColor).toBe("#ffffff");
      expect(block.styles.padding.top).toBe(20);
      expect(block.styles.padding.right).toBe(10);
    }
  });

  it("deep merges buttonPadding", () => {
    const defaults: BlockDefaults = {
      button: { buttonPadding: { top: 20 } },
    };
    const block = createBlock("button", defaults);
    if (block.type === "button") {
      expect(block.buttonPadding.top).toBe(20);
      expect(block.buttonPadding.right).toBe(24);
      expect(block.buttonPadding.bottom).toBe(12);
    }
  });

  it("replaces arrays in table rows", () => {
    const customRows = [{ id: "r1", cells: [{ id: "c1", content: "Custom" }] }];
    const defaults: BlockDefaults = {
      table: { rows: customRows },
    };
    const block = createBlock("table", defaults);
    if (block.type === "table") {
      expect(block.rows).toEqual(customRows);
      expect(block.hasHeaderRow).toBe(true);
    }
  });

  it("applies divider defaults", () => {
    const defaults: BlockDefaults = {
      divider: { color: "#eeeeee", thickness: 2 },
    };
    const block = createBlock("divider", defaults);
    if (block.type === "divider") {
      expect(block.color).toBe("#eeeeee");
      expect(block.thickness).toBe(2);
      expect(block.lineStyle).toBe("solid");
    }
  });

  it("applies spacer defaults", () => {
    const defaults: BlockDefaults = {
      spacer: { height: 40 },
    };
    const block = createBlock("spacer", defaults);
    if (block.type === "spacer") {
      expect(block.height).toBe(40);
    }
  });

  it("applies image defaults", () => {
    const defaults: BlockDefaults = {
      image: { alt: "Default alt", width: "300px" },
    };
    const block = createBlock("image", defaults);
    if (block.type === "image") {
      expect(block.alt).toBe("Default alt");
      expect(block.width).toBe("300px");
      expect(block.align).toBe("center");
    }
  });

  it("applies video defaults", () => {
    const defaults: BlockDefaults = {
      video: { alt: "Watch now" },
    };
    const block = createBlock("video", defaults);
    if (block.type === "video") {
      expect(block.alt).toBe("Watch now");
      expect(block.url).toBe("");
    }
  });

  it("applies social defaults", () => {
    const defaults: BlockDefaults = {
      social: { iconSize: "large", spacing: 20 },
    };
    const block = createBlock("social", defaults);
    if (block.type === "social") {
      expect(block.iconSize).toBe("large");
      expect(block.spacing).toBe(20);
      expect(block.iconStyle).toBe("solid");
    }
  });

  it("applies html defaults", () => {
    const defaults: BlockDefaults = {
      html: { content: "<div>Default</div>" },
    };
    const block = createBlock("html", defaults);
    if (block.type === "html") {
      expect(block.content).toBe("<div>Default</div>");
    }
  });

  it("applies menu defaults", () => {
    const defaults: BlockDefaults = {
      menu: { separator: "-", fontSize: 16 },
    };
    const block = createBlock("menu", defaults);
    if (block.type === "menu") {
      expect(block.separator).toBe("-");
      expect(block.fontSize).toBe(16);
      // No baked-in color — a new menu inherits the document textColor.
      expect(block.color).toBeUndefined();
    }
  });

  it("applies section defaults", () => {
    const defaults: BlockDefaults = {
      section: { columns: "2" },
    };
    const block = createBlock("section", defaults);
    if (block.type === "section") {
      expect(block.columns).toBe("2");
    }
  });

  it("applies countdown defaults", () => {
    const defaults: BlockDefaults = {
      countdown: { digitFontSize: 48, digitColor: "#000000" },
    };
    const block = createBlock("countdown", defaults);
    if (block.type === "countdown") {
      expect(block.digitFontSize).toBe(48);
      expect(block.digitColor).toBe("#000000");
      expect(block.labelColor).toBe("#6b7280");
    }
  });

  it("returns default block when blockDefaults is undefined", () => {
    const block = createBlock("title", undefined);
    if (block.type === "title") {
      expect(block.level).toBe(2);
      // No baked-in color — a new title inherits the document textColor.
      expect(block.color).toBeUndefined();
    }
  });

  it("returns default block when blockDefaults is empty object", () => {
    const block = createBlock("title", {});
    if (block.type === "title") {
      expect(block.level).toBe(2);
    }
  });

  it("ignores defaults for other block types", () => {
    const defaults: BlockDefaults = {
      title: { level: 3 },
    };
    const block = createBlock("button", defaults);
    if (block.type === "button") {
      expect(block.fontSize).toBe(15);
    }
  });

  it("preserves id and type even when defaults try to override them", () => {
    const defaults: BlockDefaults = {
      title: { content: "Custom" } as any,
    };
    const block = createBlock("title", defaults);
    expect(block.type).toBe("title");
    expect(block.id).toMatch(/^[0-9a-f-]+$/);
  });
});

describe("factory deep merge vs shallow spread", () => {
  it("deep merges styles.padding", () => {
    const block = createTitleBlock({
      styles: { padding: { top: 20, right: 20, bottom: 20, left: 20 } },
    } as any);
    expect(block.styles.padding.top).toBe(20);
    expect(block.styles.padding.bottom).toBe(20);
  });

  it("deep merges partial padding preserving other padding values", () => {
    const block = createButtonBlock({
      styles: { padding: { top: 30 } },
    } as any);
    expect(block.styles.padding.top).toBe(30);
    expect(block.styles.padding.right).toBe(10);
  });
});

describe("layout block factories", () => {
  it("createSlotBlock returns type slot with zero padding and a uuid", () => {
    const block = createSlotBlock();
    expect(block.type).toBe("slot");
    expect(block.styles.padding).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
    expect(block.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it("createWrapperBlock returns type wrapper with empty children", () => {
    const block = createWrapperBlock();
    expect(block.type).toBe("wrapper");
    expect(block.children).toEqual([]);
    expect(block.styles.padding).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
  });

  it("createBlock(slot) throws", () => {
    expect(() => createBlock("slot")).toThrow(
      "[Templatical] slot cannot be inserted into content. Use createSlotBlock() to build a layout.",
    );
  });

  it("createBlock(wrapper) throws", () => {
    expect(() => createBlock("wrapper")).toThrow(
      "[Templatical] wrapper cannot be inserted into content. Use createWrapperBlock() to build a layout.",
    );
  });

  it("cloneBlock remints a wrapper and its children", () => {
    const child = createTitleBlock();
    const originalChildId = child.id;
    const cloned = cloneBlock(createWrapperBlock({ children: [child] }));
    expect(cloned.type).toBe("wrapper");
    expect(cloned.id).not.toBe(createWrapperBlock().id);
    expect(cloned.children[0].id).not.toBe(originalChildId);
    expect(cloned.children[0].type).toBe("title");
  });
});

/** Every object and array reachable from `value`, `value` itself included. */
function objectsIn(value: unknown, found = new Set<object>()): Set<object> {
  if (typeof value !== "object" || value === null || found.has(value)) {
    return found;
  }
  found.add(value);
  for (const child of Object.values(value)) {
    objectsIn(child, found);
  }
  return found;
}

/** The objects and arrays reachable from both `a` and `b`. */
function sharedObjects(a: unknown, b: unknown): object[] {
  const inB = objectsIn(b);
  return [...objectsIn(a)].filter((object) => inB.has(object));
}

describe("factories never share nested objects", () => {
  const INSERTABLE_TYPES = Object.keys(DEFAULT_BLOCK_DEFAULTS) as Array<
    keyof typeof DEFAULT_BLOCK_DEFAULTS
  >;

  it.each(INSERTABLE_TYPES)(
    "%s: two blocks share nothing with each other or the built-in defaults",
    (type) => {
      const first = createBlock(type);
      const second = createBlock(type);

      expect(sharedObjects(first, second)).toEqual([]);
      expect(sharedObjects(first, DEFAULT_BLOCK_DEFAULTS)).toEqual([]);
    },
  );

  it("mutating one button's padding leaves the defaults and other buttons intact", () => {
    const first = createButtonBlock();
    const second = createButtonBlock({ text: "Buy now" });

    first.buttonPadding.top = 99;
    second.buttonPadding.left = 0;

    expect(BUTTON_BLOCK_DEFAULTS.buttonPadding).toEqual({
      top: 12,
      right: 24,
      bottom: 12,
      left: 24,
    });
    expect(first.buttonPadding).toEqual({
      top: 99,
      right: 24,
      bottom: 12,
      left: 24,
    });
    expect(second.buttonPadding).toEqual({
      top: 12,
      right: 24,
      bottom: 12,
      left: 0,
    });
    expect(createButtonBlock().buttonPadding).toEqual({
      top: 12,
      right: 24,
      bottom: 12,
      left: 24,
    });
  });

  it("gives every block created from one blockDefaults its own copy", () => {
    const blockDefaults: BlockDefaults = {
      button: { buttonPadding: { top: 20, right: 30, bottom: 20, left: 30 } },
      section: {
        wrapper: {
          backgroundColor: "#f4f4f4",
          padding: { top: 16, right: 16, bottom: 16, left: 16 },
        },
      },
      social: {
        icons: [{ id: "s1", platform: "facebook", url: "https://f.example" }],
      },
      menu: {
        items: [
          {
            id: "m1",
            text: "Shop",
            url: "https://shop.example",
            openInNewTab: false,
            bold: false,
            underline: false,
          },
        ],
      },
      table: { rows: [{ id: "r1", cells: [{ id: "c1", content: "Cell" }] }] },
    };
    const before = JSON.parse(JSON.stringify(blockDefaults)) as BlockDefaults;

    for (const type of [
      "button",
      "section",
      "social",
      "menu",
      "table",
    ] as const) {
      const first = createBlock(type, blockDefaults);
      const second = createBlock(type, blockDefaults);

      expect(sharedObjects(first, second)).toEqual([]);
      expect(sharedObjects(first, blockDefaults)).toEqual([]);
    }

    const button = createBlock("button", blockDefaults);
    const section = createBlock("section", blockDefaults);
    const social = createBlock("social", blockDefaults);
    if (button.type === "button") button.buttonPadding.top = 0;
    if (section.type === "section") section.wrapper!.padding!.left = 0;
    if (social.type === "social")
      social.icons[0].url = "https://changed.example";

    expect(blockDefaults).toEqual(before);
    const next = createBlock("section", blockDefaults);
    expect(next.type === "section" && next.wrapper).toEqual({
      backgroundColor: "#f4f4f4",
      padding: { top: 16, right: 16, bottom: 16, left: 16 },
    });
  });

  // The boundary: defaults are copied, a caller's own values are not. Code
  // that builds a section around a block it keeps a reference to — and reads
  // that block back after the editor updates it — relies on this.
  it("keeps the objects a caller passes directly", () => {
    const image = createImageBlock({ src: "https://cdn.example/a.png" });
    const column = [image];
    const section = createSectionBlock({ children: [column] });

    expect(section.children[0]).toBe(column);
    expect(section.children[0][0]).toBe(image);
  });

  it("sizes omitted section children to the column layout", () => {
    const two = createSectionBlock({ columns: "2" });
    const fromDefaults = createBlock("section", {
      section: { columns: "2" },
    });
    const preset = createSectionBlock({ columns: "1-2-1" });
    const four = createSectionBlock({ columns: "4" });
    const one = createSectionBlock({ columns: "1" });

    expect(two.children).toEqual([[], []]);
    expect(two.children[0]).not.toBe(two.children[1]);
    if (fromDefaults.type !== "section") {
      throw new Error("createBlock(section) changed the block type");
    }
    expect(fromDefaults.columns).toBe("2");
    expect(fromDefaults.children).toEqual([[], []]);
    expect(preset.children).toEqual([[], [], []]);
    expect(four.children).toHaveLength(4);
    expect(one.children).toEqual([[]]);

    two.children[0].push(createParagraphBlock({ content: "<p>Left</p>" }));
    expect(two.children[1]).toEqual([]);
    expect(createSectionBlock({ columns: "2" }).children).toEqual([[], []]);
  });

  it("keeps caller-supplied section children even when the layout is wider", () => {
    const image = createImageBlock({ src: "https://cdn.example/a.png" });
    const column = [image];
    const section = createSectionBlock({ columns: "2", children: [column] });

    expect(section.columns).toBe("2");
    expect(section.children).toHaveLength(1);
    expect(section.children[0]).toBe(column);
    expect(section.children[0][0]).toBe(image);
  });

  it("remints block ids copied from section defaults", () => {
    const paragraph = createParagraphBlock({ content: "<p>Hi</p>" });
    const originalId = paragraph.id;
    const defaults: BlockDefaults = {
      section: { children: [[paragraph]] },
    };

    const first = createBlock("section", defaults);
    const second = createBlock("section", defaults);
    if (first.type !== "section" || second.type !== "section") {
      throw new Error("createBlock(section) changed the block type");
    }
    const firstParagraph = first.children[0][0];
    const secondParagraph = second.children[0][0];

    expect(firstParagraph.id).not.toBe(originalId);
    expect(secondParagraph.id).not.toBe(originalId);
    expect(secondParagraph.id).not.toBe(firstParagraph.id);
    expect(firstParagraph.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(secondParagraph.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(firstParagraph).not.toBe(paragraph);
    expect(secondParagraph).not.toBe(firstParagraph);
    if (firstParagraph.type === "paragraph") {
      expect(firstParagraph.content).toBe("<p>Hi</p>");
    }
    expect(paragraph.id).toBe(originalId);
    expect(defaults.section?.children?.[0][0].id).toBe(originalId);

    const inserted = applyOperations(createDefaultTemplateContent(), [
      { op: "addBlock", block: first, parent: null, after: null },
      { op: "addBlock", block: second, parent: null, after: first.id },
    ]);
    const sections = inserted.blocks.filter(
      (block): block is SectionBlock => block.type === "section",
    );
    expect(sections).toHaveLength(2);
    expect(sections[0].children[0][0].id).toBe(firstParagraph.id);
    expect(sections[1].children[0][0].id).toBe(secondParagraph.id);
  });

  it("gives each custom block its own copy of a repeatable default", () => {
    const definition: CustomBlockDefinition = {
      type: "list",
      name: "List",
      template: "",
      fields: [
        {
          key: "items",
          type: "repeatable",
          label: "Items",
          fields: [{ key: "t", type: "text", label: "T" }],
          default: [{ t: "one" }],
        },
      ],
      defaultStyles: { padding: { top: 4, right: 4, bottom: 4, left: 4 } },
    };

    const first = createCustomBlock(definition);
    const second = createCustomBlock(definition);

    expect(sharedObjects(first, second)).toEqual([]);
    expect(sharedObjects(first, definition)).toEqual([]);

    const items = first.fieldValues.items as Array<{ t: string }>;
    items[0].t = "changed";
    items.push({ t: "two" });

    expect(definition.fields[0]).toMatchObject({ default: [{ t: "one" }] });
    expect(second.fieldValues.items).toEqual([{ t: "one" }]);
    expect(createCustomBlock(definition).fieldValues.items).toEqual([
      { t: "one" },
    ]);
  });
});
