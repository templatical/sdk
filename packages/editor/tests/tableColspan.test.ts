// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import type { Editor } from "@tiptap/core";
import type { TableBlock } from "@templatical/types";
import { createTableBlock } from "@templatical/types";
import ParagraphToolbar from "../src/components/blocks/ParagraphToolbar.vue";
import TableToolbar from "../src/components/toolbar/TableToolbar.vue";
import de from "../src/i18n/locales/de";
import { POPOVER_ROOT_KEY, TRANSLATIONS_KEY } from "../src/keys";
import { mountEditor } from "./helpers/mount";

function stubEditor(): Editor {
  const chain: Record<string, () => unknown> = new Proxy(
    {},
    { get: () => () => chain },
  );
  return {
    isActive: () => false,
    getAttributes: () => ({}),
    chain: () => chain,
  } as unknown as Editor;
}

function mountToolbar(slots?: Record<string, () => unknown>) {
  return mountEditor(ParagraphToolbar, {
    props: {
      editor: stubEditor(),
      toolbarPosition: { top: 0, left: 0 },
      isLoading: false,
      canRequestMergeTag: false,
      canInsertLogicTag: false,
      inline: true,
    },
    slots,
    provides: {
      [TRANSLATIONS_KEY]: de,
      [POPOVER_ROOT_KEY]: ref(document.createElement("div")),
    },
    global: {
      stubs: { teleport: true, ColorPicker: true, EmojiPickerDropdown: true },
    },
  });
}

describe("ParagraphToolbar actions slot", () => {
  it("renders its actions after a separator", () => {
    const wrapper = mountToolbar({
      actions: () => h("button", { "data-testid": "extra" }, "x"),
    });
    const extra = wrapper.get('[data-testid="extra"]');
    expect(extra.text()).toBe("x");
    expect(
      extra.element.previousElementSibling?.getAttribute("aria-hidden"),
    ).toBe("true");
  });

  it("adds no separator without actions", () => {
    const withActions = mountToolbar({ actions: () => h("i") });
    const without = mountToolbar();
    expect(
      withActions.findAll('span[aria-hidden="true"]').length -
        without.findAll('span[aria-hidden="true"]').length,
    ).toBe(1);
  });
});

function tableOf(cells: Array<Array<number | undefined>>): TableBlock {
  const block = createTableBlock() as TableBlock;
  block.rows = cells.map((spans, r) => ({
    id: `r${r}`,
    cells: spans.map((colSpan, c) => ({
      id: `c${r}-${c}`,
      content: "",
      ...(colSpan ? { colSpan } : {}),
    })),
  }));
  return block;
}

function mountTableToolbar(block: TableBlock) {
  return mountEditor(TableToolbar, {
    props: { block, fontFamilies: [{ value: "", label: "Default" }] },
  });
}

describe("TableToolbar with spanning cells", () => {
  const buttons = (wrapper: ReturnType<typeof mountTableToolbar>) =>
    wrapper.findAll("button").slice(0, 4);

  it("counts columns through spans", () => {
    const wrapper = mountTableToolbar(tableOf([[3], [undefined, undefined]]));
    const counts = wrapper
      .findAll("span.tpl\\:min-w-\\[20px\\]")
      .map((span) => span.text());
    expect(counts).toEqual(["2", "3"]);
  });

  it("adds a row as wide as the table", async () => {
    const wrapper = mountTableToolbar(tableOf([[3]]));
    await buttons(wrapper)[1].trigger("click");
    const [update] = wrapper.emitted("update")![0] as [Partial<TableBlock>];
    expect(update.rows![1].cells).toHaveLength(3);
  });

  it("shrinks a cell that spans into the removed column", async () => {
    const wrapper = mountTableToolbar(tableOf([[3], [undefined, 2]]));
    await buttons(wrapper)[2].trigger("click");
    const [update] = wrapper.emitted("update")![0] as [Partial<TableBlock>];
    expect(update.rows!.map((row) => row.cells.map((c) => c.colSpan))).toEqual([
      [2],
      [undefined, undefined],
    ]);
  });

  it("allows removing a column when one spanning cell makes the table wide", () => {
    const wrapper = mountTableToolbar(tableOf([[2]]));
    expect(buttons(wrapper)[2].attributes("disabled")).toBeUndefined();
  });
});

describe("TableCellEditor cell actions", () => {
  it("shows Merge and Split in the toolbar, labelled, disabled when not possible, and emitting", async () => {
    const { default: TableCellEditor } =
      await import("../src/components/blocks/TableCellEditor.vue");
    const ToolbarStub = defineComponent({
      name: "ParagraphToolbar",
      setup(_, { slots }) {
        return () => h("div", slots.actions?.());
      },
    });
    const wrapper = mountEditor(TableCellEditor, {
      props: {
        content: "x",
        toolbarPosition: { top: 0, left: 0 },
        write: vi.fn(),
        canMergeNext: true,
        canSplit: false,
      },
      provides: { [TRANSLATIONS_KEY]: de },
      global: {
        stubs: {
          ParagraphToolbar: ToolbarStub,
          RichTextLinkDialog: true,
          RichTextEditorContent: true,
        },
      },
    });
    await flushPromises();
    const merge = wrapper.get('[data-testid="table-cell-merge-next"]');
    const split = wrapper.get('[data-testid="table-cell-split"]');
    expect(merge.attributes("aria-label")).toBe("Mit nächster Zelle verbinden");
    expect(split.attributes("title")).toBe("Zelle teilen");
    expect(merge.attributes("disabled")).toBeUndefined();
    expect(split.attributes("disabled")).toBe("");

    await merge.trigger("click");
    expect(wrapper.emitted("merge-next")).toHaveLength(1);
    expect(wrapper.emitted("split")).toBeUndefined();

    await wrapper.setProps({ canSplit: true });
    await split.trigger("click");
    expect(wrapper.emitted("split")).toHaveLength(1);
    wrapper.unmount();
  });
});
