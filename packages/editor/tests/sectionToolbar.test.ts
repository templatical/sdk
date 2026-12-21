// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import {
  createBackgroundImage,
  createParagraphBlock,
  createSectionBlock,
} from "@templatical/types";
import {
  uniformBorder,
} from "@templatical/types/internal";
import type { ColumnLayout } from "@templatical/types";
import SectionToolbar from "../src/components/toolbar/SectionToolbar.vue";
import { TRANSLATIONS_KEY } from "../src/keys";
import en from "../src/i18n/locales/en";

function mountToolbar(block: ReturnType<typeof createSectionBlock>) {
  return mount(SectionToolbar, {
    props: { block },
    global: {
      // Real en translations so every label the toolbar (and its children)
      // references resolves — no hand-maintained stub to drift.
      provide: {
        [TRANSLATIONS_KEY as symbol]: en,
      },
      // The wrapper controls mount ColorPicker + SpacingControl; stub them so
      // these tests exercise SectionToolbar's own logic, not their internals.
      stubs: {
        ColorPicker: true,
        SpacingControl: true,
      },
    },
  });
}

describe("SectionToolbar columns change", () => {
  it("emits both columns and rebalanced children when growing 1 → 2", async () => {
    const section = createSectionBlock();
    section.columns = "1";
    const a = createParagraphBlock();
    section.children = [[a]];

    const wrapper = mountToolbar(section);
    await wrapper.find("select").setValue("2");

    const emits = wrapper.emitted("update");
    expect(emits).toHaveLength(1);
    const payload = emits![0][0] as { columns: string; children: unknown[][] };
    expect(payload.columns).toBe("2");
    expect(payload.children).toHaveLength(2);
    expect(payload.children[0]).toEqual([a]);
    expect(payload.children[1]).toEqual([]);
  });

  it("merges trailing column blocks into the last kept column when shrinking 2 → 1", async () => {
    const section = createSectionBlock();
    section.columns = "2";
    const a = createParagraphBlock();
    const b = createParagraphBlock();
    section.children = [[a], [b]];

    const wrapper = mountToolbar(section);
    await wrapper.find("select").setValue("1");

    const payload = wrapper.emitted("update")![0][0] as {
      columns: string;
      children: unknown[][];
    };
    expect(payload.columns).toBe("1");
    expect(payload.children).toHaveLength(1);
    expect(payload.children[0]).toEqual([a, b]);
  });

  it("emits 2 columns for both '1-2' and '2-1' layouts", async () => {
    const section = createSectionBlock();
    section.columns = "1";
    section.children = [[]];

    const wrapper = mountToolbar(section);
    await wrapper.find("select").setValue("1-2");
    const first = wrapper.emitted("update")![0][0] as {
      columns: string;
      children: unknown[][];
    };
    expect(first.columns).toBe("1-2");
    expect(first.children).toHaveLength(2);

    await wrapper.find("select").setValue("2-1");
    const second = wrapper.emitted("update")![1][0] as {
      columns: string;
      children: unknown[][];
    };
    expect(second.columns).toBe("2-1");
    expect(second.children).toHaveLength(2);
  });

  it("renders the current columns value as selected option", () => {
    const section = createSectionBlock();
    section.columns = "3";
    section.children = [[], [], []];

    const wrapper = mountToolbar(section);
    expect((wrapper.find("select").element as HTMLSelectElement).value).toBe(
      "3",
    );
  });

  it("offers every layout under its own accessible name", () => {
    const wrapper = mountToolbar(createSectionBlock());
    const options = wrapper.findAll("option");
    expect(options.map((option) => option.attributes("value"))).toEqual([
      "1",
      "2",
      "3",
      "4",
      "1-2",
      "2-1",
      "1-3",
      "3-1",
      "1-2-1",
    ]);
    expect(options.map((option) => option.text())).toEqual([
      en.section.column1,
      en.section.column2,
      en.section.column3,
      en.section.column4,
      en.section.ratio12,
      en.section.ratio21,
      en.section.ratio13,
      en.section.ratio31,
      en.section.ratio121,
    ]);
  });

  it("emits four columns for '4' and three for '1-2-1'", async () => {
    const section = createSectionBlock();
    section.columns = "1";
    section.children = [[]];
    const wrapper = mountToolbar(section);

    await wrapper.find("select").setValue("4");
    const four = wrapper.emitted("update")![0][0] as {
      columns: string;
      children: unknown[][];
    };
    expect(four.columns).toBe("4");
    expect(four.children).toHaveLength(4);

    await wrapper.find("select").setValue("1-2-1");
    const sidebar = wrapper.emitted("update")![1][0] as {
      columns: string;
      children: unknown[][];
    };
    expect(sidebar.columns).toBe("1-2-1");
    expect(sidebar.children).toHaveLength(3);
  });

  it("emits two columns for '1-3' and '3-1'", async () => {
    const section = createSectionBlock();
    section.columns = "1";
    section.children = [[]];
    const wrapper = mountToolbar(section);

    await wrapper.find("select").setValue("1-3");
    expect(
      (wrapper.emitted("update")![0][0] as { children: unknown[][] }).children,
    ).toHaveLength(2);

    await wrapper.find("select").setValue("3-1");
    const wide = wrapper.emitted("update")![1][0] as {
      columns: string;
      children: unknown[][];
    };
    expect(wide.columns).toBe("3-1");
    expect(wide.children).toHaveLength(2);
  });
});

describe("SectionToolbar column widths", () => {
  function widthInput(wrapper: ReturnType<typeof mountToolbar>, index: number) {
    return wrapper.get(`[aria-label="Column ${index} width"]`);
  }

  function widthValues(wrapper: ReturnType<typeof mountToolbar>): string[] {
    return wrapper
      .findAll('input[aria-label^="Column "]')
      .map((input) => (input.element as HTMLInputElement).value);
  }

  it("shows Custom only for a usable override, and selects it", () => {
    const custom = createSectionBlock({
      columns: "3",
      columnWidths: [25, 25, 50],
      children: [[], [], []],
    });
    const customToolbar = mountToolbar(custom);
    const customOptions = customToolbar.findAll("option");
    expect(customOptions.map((option) => option.attributes("value"))).toEqual([
      "1",
      "2",
      "3",
      "4",
      "1-2",
      "2-1",
      "1-3",
      "3-1",
      "1-2-1",
      "custom",
    ]);
    expect(customOptions.at(-1)!.text()).toBe(en.section.columnsCustom);
    expect(
      (customToolbar.find("select").element as HTMLSelectElement).value,
    ).toBe("custom");

    const preset = mountToolbar(
      createSectionBlock({ columns: "3", children: [[], [], []] }),
    );
    expect(
      preset.findAll("option").map((option) => option.attributes("value")),
    ).not.toContain("custom");
    expect((preset.find("select").element as HTMLSelectElement).value).toBe(
      "3",
    );

    const unusable = mountToolbar(
      createSectionBlock({
        columns: "3",
        columnWidths: [50, 50],
        children: [[], [], []],
      }),
    );
    expect(
      unusable.findAll("option").map((option) => option.attributes("value")),
    ).not.toContain("custom");
    expect((unusable.find("select").element as HTMLSelectElement).value).toBe(
      "3",
    );
  });

  it("does nothing when Custom is chosen", async () => {
    const wrapper = mountToolbar(
      createSectionBlock({
        columns: "3",
        columnWidths: [25, 25, 50],
        children: [[], [], []],
      }),
    );
    await wrapper.find("select").trigger("change");
    expect(wrapper.emitted("update")).toBeUndefined();
  });

  it("emits columnWidths: undefined together with columns and rebalanced children", async () => {
    const section = createSectionBlock({
      columns: "3",
      columnWidths: [25, 25, 50],
    });
    const a = createParagraphBlock();
    const b = createParagraphBlock();
    const c = createParagraphBlock();
    section.children = [[a], [b], [c]];
    const wrapper = mountToolbar(section);

    await wrapper.find("select").setValue("2");
    const shrunk = wrapper.emitted("update")![0]![0] as {
      columns: string;
      children: unknown[][];
      columnWidths?: number[];
    };
    expect(shrunk.columns).toBe("2");
    expect(shrunk.children).toEqual([[a], [b, c]]);
    expect(Object.hasOwn(shrunk, "columnWidths")).toBe(true);
    expect(shrunk.columnWidths).toBeUndefined();

    await wrapper.find("select").setValue("3");
    const sameCount = wrapper.emitted("update")![1]![0] as {
      columns: string;
      children: unknown[][];
      columnWidths?: number[];
    };
    expect(sameCount.columns).toBe("3");
    expect(sameCount.children).toEqual([[a], [b], [c]]);
    expect(Object.hasOwn(sameCount, "columnWidths")).toBe(true);
    expect(sameCount.columnWidths).toBeUndefined();
  });

  it("shows the preset split, including 33.33 / 33.33 / 33.34", () => {
    const wrapper = mountToolbar(
      createSectionBlock({ columns: "3", children: [[], [], []] }),
    );
    expect(widthValues(wrapper)).toEqual(["33.33", "33.33", "33.34"]);
    expect(wrapper.get('[data-locale-path="columnWidths"]').text()).toContain(
      en.section.columnWidths,
    );
  });

  it("names each column width for assistive tech", () => {
    const wrapper = mountToolbar(
      createSectionBlock({ columns: "3", children: [[], [], []] }),
    );
    expect(widthInput(wrapper, 1).attributes("aria-label")).toBe(
      "Column 1 width",
    );
    expect(widthInput(wrapper, 2).attributes("aria-label")).toBe(
      "Column 2 width",
    );
    expect(widthInput(wrapper, 3).attributes("aria-label")).toBe(
      "Column 3 width",
    );
  });

  it("omits the width inputs on a one-column section", () => {
    const wrapper = mountToolbar(createSectionBlock({ columns: "1" }));
    expect(wrapper.find('[data-locale-path="columnWidths"]').exists()).toBe(
      false,
    );
    expect(widthValues(wrapper)).toEqual([]);
  });

  it("commits on change, and a middle column moves the right neighbour", async () => {
    const wrapper = mountToolbar(
      createSectionBlock({
        columns: "3",
        columnWidths: [25, 25, 50],
        children: [[], [], []],
      }),
    );
    const middle = widthInput(wrapper, 2);
    (middle.element as HTMLInputElement).value = "3";
    await middle.trigger("input");
    expect(wrapper.emitted("update")).toBeUndefined();

    (middle.element as HTMLInputElement).value = "30";
    await middle.trigger("change");
    expect(wrapper.emitted("update")).toEqual([
      [{ columnWidths: [25, 30, 45] }],
    ]);
  });

  it("moves the left neighbour when the last column changes", async () => {
    const wrapper = mountToolbar(
      createSectionBlock({
        columns: "3",
        columnWidths: [25, 25, 50],
        children: [[], [], []],
      }),
    );
    const last = widthInput(wrapper, 3);
    (last.element as HTMLInputElement).value = "40";
    await last.trigger("change");
    expect(wrapper.emitted("update")).toEqual([
      [{ columnWidths: [25, 35, 40] }],
    ]);
  });

  it("clamps a column at 5 and at the pair minus 5", async () => {
    const wrapper = mountToolbar(
      createSectionBlock({
        columns: "3",
        columnWidths: [25, 25, 50],
        children: [[], [], []],
      }),
    );
    const first = widthInput(wrapper, 1);
    (first.element as HTMLInputElement).value = "1";
    await first.trigger("change");
    (first.element as HTMLInputElement).value = "90";
    await first.trigger("change");
    expect(wrapper.emitted("update")).toEqual([
      [{ columnWidths: [5, 45, 50] }],
      [{ columnWidths: [45, 5, 50] }],
    ]);
  });

  it("clamps a pair under 10% to its own floor instead of a negative share", async () => {
    const narrow = mountToolbar(
      createSectionBlock({
        columns: "3",
        columnWidths: [1, 1, 98],
        children: [[], [], []],
      }),
    );
    const narrowFirst = widthInput(narrow, 1);
    (narrowFirst.element as HTMLInputElement).value = "5";
    await narrowFirst.trigger("change");
    const narrowWidths = (
      narrow.emitted("update")![0]![0] as { columnWidths: number[] }
    ).columnWidths;
    expect(narrowWidths).toEqual([1, 1, 98]);
    expect(narrowWidths.every((share) => share > 0)).toBe(true);
    expect(narrowWidths.reduce((sum, share) => sum + share, 0)).toBe(100);

    const tiny = mountToolbar(
      createSectionBlock({
        columns: "3",
        columnWidths: [0.02, 0.02, 99.96],
        children: [[], [], []],
      }),
    );
    const tinyFirst = widthInput(tiny, 1);
    (tinyFirst.element as HTMLInputElement).value = "5";
    await tinyFirst.trigger("change");
    const tinyWidths = (
      tiny.emitted("update")![0]![0] as { columnWidths: number[] }
    ).columnWidths;
    expect(tinyWidths).toEqual([0.02, 0.02, 99.96]);
    expect(tinyWidths.every((share) => share > 0)).toBe(true);
    expect(tinyWidths.reduce((sum, share) => sum + share, 0)).toBe(100);
  });

  it("emits nothing for a non-numeric commit and shows the stored value", async () => {
    const wrapper = mountToolbar(
      createSectionBlock({
        columns: "3",
        columnWidths: [25, 25, 50],
        children: [[], [], []],
      }),
    );
    const first = widthInput(wrapper, 1);
    (first.element as HTMLInputElement).value = "";
    await first.trigger("change");
    (first.element as HTMLInputElement).value = "abc";
    await first.trigger("change");
    expect(wrapper.emitted("update")).toBeUndefined();
    expect((first.element as HTMLInputElement).value).toBe("25");
  });

  it("keeps the row when an unknown layout has no preset to match", async () => {
    const wrapper = mountToolbar(
      createSectionBlock({
        columns: "bogus" as ColumnLayout,
        columnWidths: [30, 70],
        children: [[], []],
      }),
    );
    const first = widthInput(wrapper, 1);
    (first.element as HTMLInputElement).value = "50";
    await first.trigger("change");
    expect(wrapper.emitted("update")).toEqual([[{ columnWidths: [50, 50] }]]);
  });

  it("unsets columnWidths when the commit lands on the preset row", async () => {
    const wrapper = mountToolbar(
      createSectionBlock({
        columns: "2",
        columnWidths: [30, 70],
        children: [[], []],
      }),
    );
    const first = widthInput(wrapper, 1);
    (first.element as HTMLInputElement).value = "50";
    await first.trigger("change");
    expect(wrapper.emitted("update")).toEqual([[{ columnWidths: undefined }]]);
  });

  it("shows the preset numbers for an unusable override and commits a fresh array", async () => {
    const wrapper = mountToolbar(
      createSectionBlock({
        columns: "3",
        columnWidths: [50, 50],
        children: [[], [], []],
      }),
    );
    expect(widthValues(wrapper)).toEqual(["33.33", "33.33", "33.34"]);
    const first = widthInput(wrapper, 1);
    (first.element as HTMLInputElement).value = "40";
    await first.trigger("change");
    expect(wrapper.emitted("update")).toEqual([
      [{ columnWidths: [40, 26.66, 33.34] }],
    ]);
  });
});

describe("SectionToolbar border radius", () => {
  it("shows 0 when borderRadius is unset", () => {
    const wrapper = mountToolbar(createSectionBlock());
    const input = wrapper.find('input[type="number"]');
    expect((input.element as HTMLInputElement).value).toBe("0");
  });

  it("reflects an existing borderRadius", () => {
    const wrapper = mountToolbar(createSectionBlock({ borderRadius: 14 }));
    const input = wrapper.find('input[type="number"]');
    expect((input.element as HTMLInputElement).value).toBe("14");
  });

  it("emits an update with the new borderRadius on input", async () => {
    const wrapper = mountToolbar(createSectionBlock());
    await wrapper.find('input[type="number"]').setValue("20");

    const emits = wrapper.emitted("update");
    expect(emits).toHaveLength(1);
    expect(emits![0][0]).toEqual({ borderRadius: 20 });
  });
});

describe("SectionToolbar wrapper (outer frame)", () => {
  const framed = () =>
    createSectionBlock({
      wrapper: {
        backgroundColor: "#0000ff",
        padding: { top: 20, right: 20, bottom: 20, left: 20 },
      },
    });

  it("enabling the wrapper emits a default frame with padding", async () => {
    const wrapper = mountToolbar(createSectionBlock());
    const toggle = wrapper.find('button[role="switch"]');
    expect(toggle.attributes("aria-checked")).toBe("false");

    await toggle.trigger("click");

    const emits = wrapper.emitted("update");
    expect(emits).toHaveLength(1);
    expect(emits![0][0]).toEqual({
      wrapper: { padding: { top: 20, right: 20, bottom: 20, left: 20 } },
    });
  });

  it("disabling the wrapper clears it (wrapper: undefined)", async () => {
    const wrapper = mountToolbar(framed());
    const toggle = wrapper.find('button[role="switch"]');
    expect(toggle.attributes("aria-checked")).toBe("true");

    await toggle.trigger("click");

    const emits = wrapper.emitted("update");
    expect(emits).toHaveLength(1);
    expect((emits![0][0] as { wrapper?: unknown }).wrapper).toBeUndefined();
  });

  it("changing the wrapper radius merges with the existing frame", async () => {
    const wrapper = mountToolbar(framed());
    // With a wrapper present there are three number inputs: [0] the section's
    // own borderRadius, [1] its border width, [2] the wrapper's borderRadius.
    const inputs = wrapper.findAll('input[type="number"]');
    expect(inputs).toHaveLength(3);

    await inputs[2].setValue("16");

    expect(wrapper.emitted("update")![0][0]).toEqual({
      wrapper: {
        backgroundColor: "#0000ff",
        padding: { top: 20, right: 20, bottom: 20, left: 20 },
        borderRadius: 16,
      },
    });
  });
});

describe("SectionToolbar border", () => {
  it("emits a border when a width is entered", async () => {
    const wrapper = mountToolbar(createSectionBlock());
    await wrapper
      .find('[data-testid="section-border-width-input"]')
      .setValue("2");

    expect(wrapper.emitted("update")![0][0]).toEqual({
      border: uniformBorder({ width: 2, style: "solid", color: "#000000" }),
    });
  });

  it("removes the border when the width goes to 0", async () => {
    const wrapper = mountToolbar(
      createSectionBlock({
        border: uniformBorder({ width: 2, style: "dashed", color: "#cccccc" }),
      }),
    );
    await wrapper
      .find('[data-testid="section-border-width-input"]')
      .setValue("0");

    expect(wrapper.emitted("update")![0][0]).toEqual({ border: undefined });
  });
});

describe("SectionToolbar stack-on-mobile toggle", () => {
  const twoCol = (stackOnMobile?: boolean) =>
    createSectionBlock({ columns: "2", stackOnMobile });

  // The wrapper toggle is always present; target the stack toggle by its
  // accessible name so the two don't get confused.
  const stackToggle = (wrapper: ReturnType<typeof mountToolbar>) => {
    const toggle = wrapper.find(
      `button[role="switch"][aria-label="${en.section.stackOnMobile}"]`,
    );
    return toggle.exists() ? toggle : undefined;
  };

  it("is not rendered for a single-column section", () => {
    const wrapper = mountToolbar(createSectionBlock({ columns: "1" }));
    expect(stackToggle(wrapper)).toBeUndefined();
  });

  it.each(["4", "1-3", "3-1", "1-2-1"] as const)(
    "is shown for the %s layout",
    (columns) => {
      const count = { "4": 4, "1-3": 2, "3-1": 2, "1-2-1": 3 }[columns];
      const wrapper = mountToolbar(
        createSectionBlock({
          columns,
          children: Array.from({ length: count }, () => []),
        }),
      );
      expect(stackToggle(wrapper)!.attributes("aria-checked")).toBe("true");
    },
  );

  it("is checked by default for a multi-column section (columns stack)", () => {
    const toggle = stackToggle(mountToolbar(twoCol()));
    expect(toggle!.attributes("aria-checked")).toBe("true");
  });

  it("emits stackOnMobile:false when unchecked", async () => {
    const wrapper = mountToolbar(twoCol());
    await stackToggle(wrapper)!.trigger("click");

    const emits = wrapper.emitted("update");
    expect(emits).toHaveLength(1);
    expect(emits![0][0]).toEqual({ stackOnMobile: false });
  });

  it("shows unchecked when opted out and re-checking emits stackOnMobile:true", async () => {
    const wrapper = mountToolbar(twoCol(false));
    const toggle = stackToggle(wrapper)!;
    expect(toggle.attributes("aria-checked")).toBe("false");

    await toggle.trigger("click");
    expect(wrapper.emitted("update")![0][0]).toEqual({ stackOnMobile: true });
  });
});

describe("SectionToolbar wrapper background image", () => {
  it("writes the image into the wrapper, keeping its other fields", async () => {
    const section = createSectionBlock({
      wrapper: {
        backgroundColor: "#f1f5f9",
        padding: { top: 20, right: 20, bottom: 20, left: 20 },
      },
    });
    const wrapper = mountToolbar(section);

    await wrapper
      .get('[data-testid="section-wrapper-bg-url"] input')
      .setValue("https://cdn.test/band.jpg");

    const emits = wrapper.emitted("update")!;
    expect(emits[emits.length - 1][0]).toEqual({
      wrapper: {
        backgroundColor: "#f1f5f9",
        padding: { top: 20, right: 20, bottom: 20, left: 20 },
        backgroundImage: createBackgroundImage("https://cdn.test/band.jpg"),
      },
    });
  });

  it("has no wrapper image control while the wrapper is off", () => {
    const wrapper = mountToolbar(createSectionBlock());
    expect(
      wrapper.find('[data-testid="section-wrapper-bg-url"]').exists(),
    ).toBe(false);
  });
});

describe("SectionToolbar in hero mode", () => {
  const measured = {
    ...createBackgroundImage("https://cdn.test/hero.jpg"),
    naturalWidth: 1200,
    naturalHeight: 800,
  };

  it("hides the border while the hero applies, without clearing it", () => {
    const section = createSectionBlock({
      backgroundImage: measured,
      hero: { height: "image", verticalAlign: "middle" },
      border: uniformBorder({ width: 2, style: "solid", color: "#ff0000" }),
    });
    const wrapper = mountToolbar(section);
    expect(
      wrapper.find('[data-testid="section-border-width-input"]').exists(),
    ).toBe(false);
    expect(wrapper.emitted("update")).toBeUndefined();
  });

  it("shows the border when the hero doesn't apply", () => {
    const section = createSectionBlock({
      columns: "2",
      children: [[], []],
      backgroundImage: measured,
      hero: { height: "image", verticalAlign: "middle" },
    });
    const wrapper = mountToolbar(section);
    expect(
      wrapper.find('[data-testid="section-border-width-input"]').exists(),
    ).toBe(true);
  });
});
