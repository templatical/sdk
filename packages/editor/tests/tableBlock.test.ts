// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { shallowRef, ref, computed, defineComponent, h, nextTick } from "vue";
import { flushPromises } from "@vue/test-utils";
import { mount } from "@vue/test-utils";
import {
  EDITOR_KEY,
  TRANSLATIONS_KEY,
  FONTS_MANAGER_KEY,
  THEME_STYLES_KEY,
  UI_THEME_KEY,
  BLOCK_DEFAULTS_KEY,
  MERGE_TAGS_KEY,
  MERGE_TAG_SYNTAX_KEY,
  ON_REQUEST_MERGE_TAG_KEY,
  ON_REQUEST_MEDIA_KEY,
  DISPLAY_CONDITIONS_KEY,
  ALLOW_CUSTOM_CONDITIONS_KEY,
  CAPABILITIES_KEY,
  READ_ONLY_SURFACE_KEY,
  LOCALIZATION_KEY,
} from "../src/keys";
import { SYNTAX_PRESETS } from "@templatical/types";
import { makeStubTranslations } from "./helpers/translations";
import TableBlock from "../src/components/blocks/TableBlock.vue";
import TableCell from "../src/components/blocks/TableCell.vue";

// The cell editor is TipTap behind a lazy chunk; the table only decides which
// cell has it and where its writes go, so a stand-in records both.
// `__esModule` lets defineAsyncComponent unwrap `default` from the mock.
vi.mock("../src/components/blocks/TableCellEditor.vue", () => ({
  __esModule: true,
  default: defineComponent({
    name: "TableCellEditor",
    props: ["content", "toolbarPosition", "write", "canMergeNext", "canSplit"],
    emits: ["done", "move", "merge-next", "split"],
    setup(props) {
      return () => h("div", { class: "cell-editor-stub" }, props.content);
    },
  }),
}));

function createTableBlock(
  rows: Array<{
    id: string;
    cells: Array<{ id: string; content: string; colSpan?: number }>;
  }>,
) {
  return {
    id: "table-1",
    type: "table" as const,
    rows,
    hasHeaderRow: false,
    fontSize: 14,
    color: "#000",
    textAlign: "left" as const,
    fontFamily: "",
    borderWidth: 1,
    borderColor: "#ccc",
    cellPadding: 8,
    headerBackgroundColor: "",
  } as any;
}

function tableProvides(editor: any) {
  return {
    [EDITOR_KEY as symbol]: editor,
    [TRANSLATIONS_KEY as symbol]: makeStubTranslations(),
    [FONTS_MANAGER_KEY as symbol]: {
      fonts: ref([{ label: "Default", value: "" }]),
      loadCustomFonts: async () => {},
      cleanupFontLinks: () => {},
      setCustomFontsEnabled: () => {},
    },
    [THEME_STYLES_KEY as symbol]: computed(() => ({})),
    [UI_THEME_KEY as symbol]: computed(() => "light"),
    [BLOCK_DEFAULTS_KEY as symbol]: undefined,
    [MERGE_TAGS_KEY as symbol]: shallowRef([]),
    [MERGE_TAG_SYNTAX_KEY as symbol]: SYNTAX_PRESETS.liquid,
    [ON_REQUEST_MERGE_TAG_KEY as symbol]: null,
    [ON_REQUEST_MEDIA_KEY as symbol]: null,
    [DISPLAY_CONDITIONS_KEY as symbol]: [],
    [ALLOW_CUSTOM_CONDITIONS_KEY as symbol]: false,
    [CAPABILITIES_KEY as symbol]: {},
  };
}

function mountTable(
  block: any,
  editor: any,
  attachTo: Element = document.body,
) {
  return mount(TableBlock as any, {
    props: { block, viewport: "desktop" },
    attachTo,
    global: { provide: tableProvides(editor) },
  });
}

describe("TableBlock", () => {
  function twoByTwo() {
    return createTableBlock([
      {
        id: "r1",
        cells: [
          { id: "c1", content: "<strong>Weight</strong>" },
          { id: "c2", content: "a &amp; b" },
        ],
      },
      {
        id: "r2",
        cells: [
          { id: "c3", content: "" },
          { id: "c4", content: "last" },
        ],
      },
    ]);
  }

  async function settle(): Promise<void> {
    await flushPromises();
    await nextTick();
  }

  it("renders each cell's inline HTML", () => {
    const wrapper = mountTable(twoByTwo(), {
      selectBlock: vi.fn(),
      updateBlock: vi.fn(),
    });
    const cells = wrapper.findAll("td");
    expect(cells).toHaveLength(4);
    expect(cells[0].find("strong").text()).toBe("Weight");
    expect(cells[1].text()).toBe("a & b");
    expect(cells[2].classes()).toContain("tpl-table-cell--empty");
    // The placeholder's `attr()` reads the span the pseudo-element is on.
    expect(cells[2].get("span").attributes("data-placeholder")).toBe(
      "table.cellPlaceholder",
    );
    expect(cells[3].classes()).not.toContain("tpl-table-cell--empty");
    wrapper.unmount();
  });

  it("shows the empty-cell placeholder only where the cell can be edited", () => {
    // A preview shows the email as sent, where an empty cell is blank.
    const editor = { selectBlock: vi.fn(), updateBlock: vi.fn() };
    const preview = mount(TableBlock as any, {
      props: { block: twoByTwo(), viewport: "desktop" },
      global: {
        provide: {
          ...tableProvides(editor),
          [READ_ONLY_SURFACE_KEY as symbol]: computed(() => true),
        },
      },
    });
    const cells = preview.findAll("td");
    expect(cells[2].text()).toBe("");
    expect(cells[2].classes()).not.toContain("tpl-table-cell--empty");
    expect(preview.findAll(".tpl-table-cell--empty")).toHaveLength(0);
    preview.unmount();

    const editing = mountTable(twoByTwo(), editor);
    expect(editing.findAll(".tpl-table-cell--empty")).toHaveLength(1);
    editing.unmount();
  });

  it("strips script and event handlers from stored cell HTML", () => {
    const wrapper = mountTable(
      createTableBlock([
        {
          id: "r1",
          cells: [
            {
              id: "c1",
              content:
                '<img src="x" onerror="alert(1)"><script>alert(2)</script>ok',
            },
          ],
        },
      ]),
      { selectBlock: vi.fn(), updateBlock: vi.fn() },
    );
    const html = wrapper.get("td").html();
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("<script");
    expect(wrapper.get("td").text()).toBe("ok");
    wrapper.unmount();
  });

  it("shows a merge tag in a cell by its label", () => {
    const wrapper = mount(TableBlock as any, {
      props: {
        block: createTableBlock([
          {
            id: "r1",
            cells: [
              {
                id: "c1",
                content:
                  'Hi <span data-merge-tag="{{ first_name }}">{{ first_name }}</span>',
              },
            ],
          },
        ]),
        viewport: "desktop",
      },
      global: {
        provide: {
          ...tableProvides({ selectBlock: vi.fn(), updateBlock: vi.fn() }),
          [MERGE_TAGS_KEY as symbol]: shallowRef([
            { label: "First name", value: "{{ first_name }}" },
          ]),
        },
      },
    });
    expect(wrapper.get("td").text()).toBe("Hi First name");
    wrapper.unmount();
  });

  it("re-renders a cell that is not being edited when its content changes", async () => {
    const wrapper = mountTable(twoByTwo(), {
      selectBlock: vi.fn(),
      updateBlock: vi.fn(),
    });
    const next = twoByTwo();
    next.rows[0].cells[1].content = "<em>changed</em>";
    await wrapper.setProps({ block: next, viewport: "desktop" });
    expect(wrapper.findAll("td")[1].find("em").text()).toBe("changed");
    wrapper.unmount();
  });

  it("selects the table and edits the clicked cell, one at a time", async () => {
    const editor = { selectBlock: vi.fn(), updateBlock: vi.fn() };
    const wrapper = mountTable(twoByTwo(), editor);

    await wrapper.findAll("td")[1].trigger("click");
    await settle();
    expect(editor.selectBlock).toHaveBeenCalledWith("table-1");
    let editors = wrapper.findAllComponents({ name: "TableCellEditor" });
    expect(editors).toHaveLength(1);
    expect(editors[0].props("content")).toBe("a &amp; b");

    await wrapper.findAll("td")[3].trigger("click");
    await settle();
    editors = wrapper.findAllComponents({ name: "TableCellEditor" });
    expect(editors).toHaveLength(1);
    expect(editors[0].props("content")).toBe("last");
    wrapper.unmount();
  });

  it("starts editing a focused cell on Enter", async () => {
    const wrapper = mountTable(twoByTwo(), {
      selectBlock: vi.fn(),
      updateBlock: vi.fn(),
    });
    const cell = wrapper.findAll("td")[0];
    expect(cell.attributes("tabindex")).toBe("0");
    await cell.trigger("keydown", { key: "Enter" });
    await settle();
    expect(
      wrapper.findComponent({ name: "TableCellEditor" }).props("content"),
    ).toBe("<strong>Weight</strong>");
    expect(wrapper.findAll("td")[0].attributes("tabindex")).toBeUndefined();
    wrapper.unmount();
  });

  it("writes only the edited cell into rows", async () => {
    const block = twoByTwo();
    const editor = { selectBlock: vi.fn(), updateBlock: vi.fn() };
    const wrapper = mountTable(block, editor);
    await wrapper.findAll("td")[2].trigger("click");
    await settle();

    const write = wrapper
      .findComponent({ name: "TableCellEditor" })
      .props("write") as (html: string) => void;
    write("1 &lt; 2<br>3");

    expect(editor.updateBlock).toHaveBeenCalledExactlyOnceWith("table-1", {
      rows: [
        block.rows[0],
        {
          id: "r2",
          cells: [
            { id: "c3", content: "1 &lt; 2<br>3" },
            { id: "c4", content: "last" },
          ],
        },
      ],
    });
    wrapper.unmount();
  });

  it("moves the editor to the next and previous cell, row by row, and stops at the ends", async () => {
    const wrapper = mountTable(twoByTwo(), {
      selectBlock: vi.fn(),
      updateBlock: vi.fn(),
    });
    const editing = () =>
      wrapper.findComponent({ name: "TableCellEditor" }).exists()
        ? wrapper.findComponent({ name: "TableCellEditor" }).props("content")
        : null;

    await wrapper.findAll("td")[1].trigger("click");
    await settle();
    wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("move", 1);
    await settle();
    expect(editing()).toBe("");

    wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("move", -1);
    await settle();
    expect(editing()).toBe("a &amp; b");

    await wrapper.findAll("td")[3].trigger("click");
    await settle();
    wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("move", 1);
    await settle();
    expect(editing()).toBe(null);
    wrapper.unmount();
  });

  it.each([
    ["Tab from the last cell", 3, 1],
    ["Shift+Tab from the first cell", 0, -1],
  ] as const)("returns focus to the cell on %s", async (_name, index, step) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const wrapper = mountTable(
      twoByTwo(),
      { selectBlock: vi.fn(), updateBlock: vi.fn() },
      host,
    );
    await wrapper.findAll("td")[index].trigger("click");
    await settle();
    wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("move", step);
    await settle();

    expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
      false,
    );
    expect(document.activeElement).toBe(wrapper.findAll("td")[index].element);
    wrapper.unmount();
    host.remove();
  });

  it("returns focus to the cell in the right row when cell ids repeat across rows", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const wrapper = mountTable(
      createTableBlock([
        { id: "r1", cells: [{ id: "c1", content: "first" }] },
        { id: "r2", cells: [{ id: "c1", content: "second" }] },
      ]),
      { selectBlock: vi.fn(), updateBlock: vi.fn() },
      host,
    );
    await wrapper.findAll("td")[1].trigger("click");
    await settle();
    wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("move", 1);
    await settle();
    expect(document.activeElement).toBe(wrapper.findAll("td")[1].element);
    wrapper.unmount();
    host.remove();
  });

  it("ends the edit on done, and when the edited cell is removed", async () => {
    const block = twoByTwo();
    const wrapper = mountTable(block, {
      selectBlock: vi.fn(),
      updateBlock: vi.fn(),
    });
    await wrapper.findAll("td")[0].trigger("click");
    await settle();
    wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("done");
    await settle();
    expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
      false,
    );

    await wrapper.findAll("td")[3].trigger("click");
    await settle();
    const without = twoByTwo();
    without.rows[1].cells = without.rows[1].cells.slice(0, 1);
    await wrapper.setProps({ block: without, viewport: "desktop" });
    await settle();
    expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
      false,
    );
    wrapper.unmount();
  });

  it("lets a cell click reach the block wrapper, so a link in it never navigates", async () => {
    const outer = vi.fn();
    const host = document.createElement("div");
    host.addEventListener("click", outer);
    document.body.appendChild(host);
    const wrapper = mountTable(
      twoByTwo(),
      {
        selectBlock: vi.fn(),
        updateBlock: vi.fn(),
      },
      host,
    );
    await wrapper.findAll("td")[0].trigger("click");
    expect(outer).toHaveBeenCalledTimes(1);
    wrapper.unmount();
    host.remove();
  });

  it("opens no cell editor during a saved-blocks pick session", async () => {
    const editor = { selectBlock: vi.fn(), updateBlock: vi.fn() };
    const wrapper = mount(TableBlock as any, {
      props: { block: twoByTwo(), viewport: "desktop" },
      global: {
        provide: {
          ...tableProvides(editor),
          [CAPABILITIES_KEY as symbol]: {
            savedBlocks: { isPicking: computed(() => true) },
          },
        },
      },
    });
    await wrapper.findAll("td")[0].trigger("click");
    await settle();
    expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
      false,
    );
    expect(editor.selectBlock).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  describe("while another session holds a lock", () => {
    /** `lockOf` as the collaboration capability answers it, over one lock. */
    function mountWithLock(lock: { locale: string | null } | null) {
      const heldLock = shallowRef(lock);
      const activeLocale = ref<string | null>("de");
      const editor = { selectBlock: vi.fn(), updateBlock: vi.fn() };
      const lockOf = (blockId: string, locale = activeLocale.value) => {
        const held = heldLock.value;
        if (!held || blockId !== "table-1") return null;
        const blocks =
          held.locale === null || locale === null || held.locale === locale;
        return blocks ? { blockId, ...held } : null;
      };
      const wrapper = mount(TableBlock as any, {
        props: { block: twoByTwo(), viewport: "desktop" },
        attachTo: document.body,
        global: {
          provide: {
            ...tableProvides(editor),
            [CAPABILITIES_KEY as symbol]: {
              collaboration: { lockOf, agentHighlightOf: () => null },
            },
          },
        },
      });
      return { wrapper, editor, heldLock };
    }

    it.each([
      { name: "click", event: ["click"] },
      { name: "Enter", event: ["keydown", { key: "Enter" }] },
    ] as const)("refuses to open a cell on $name", async ({ event }) => {
      const { wrapper, editor, heldLock } = mountWithLock({ locale: null });
      const [type, init] = event;
      await wrapper.findAll("td")[0].trigger(type, init);
      await settle();
      expect(editor.selectBlock).not.toHaveBeenCalled();
      expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
        false,
      );

      heldLock.value = null;
      await wrapper.findAll("td")[0].trigger(type, init);
      await settle();
      expect(editor.selectBlock).toHaveBeenCalledExactlyOnceWith("table-1");
      expect(
        wrapper.findComponent({ name: "TableCellEditor" }).props("content"),
      ).toBe("<strong>Weight</strong>");
      wrapper.unmount();
    });

    it("refuses a lock on the language being edited, and opens for one on another", async () => {
      const { wrapper, editor, heldLock } = mountWithLock({ locale: "de" });
      await wrapper.findAll("td")[0].trigger("click");
      await settle();
      expect(editor.selectBlock).not.toHaveBeenCalled();
      expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
        false,
      );

      heldLock.value = { locale: "fr" };
      await wrapper.findAll("td")[0].trigger("click");
      await settle();
      expect(editor.selectBlock).toHaveBeenCalledExactlyOnceWith("table-1");
      expect(
        wrapper.findComponent({ name: "TableCellEditor" }).props("content"),
      ).toBe("<strong>Weight</strong>");
      wrapper.unmount();
    });

    it("closes the open cell when a lock on its language arrives, not on another", async () => {
      const { wrapper, editor, heldLock } = mountWithLock(null);
      await wrapper.findAll("td")[0].trigger("click");
      await settle();

      heldLock.value = { locale: "fr" };
      await settle();
      expect(
        wrapper.findComponent({ name: "TableCellEditor" }).props("content"),
      ).toBe("<strong>Weight</strong>");

      heldLock.value = { locale: null };
      await settle();
      expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
        false,
      );
      expect(editor.updateBlock).not.toHaveBeenCalled();

      // The lock going away doesn't bring the edit back.
      heldLock.value = null;
      await settle();
      expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
        false,
      );
      wrapper.unmount();
    });
  });

  it("edits, writes, moves from and finishes a header cell", async () => {
    const block = twoByTwo();
    block.hasHeaderRow = true;
    const editor = { selectBlock: vi.fn(), updateBlock: vi.fn() };
    const wrapper = mountTable(block, editor);
    await wrapper.findAll("th")[0].trigger("click");
    await settle();
    const cellEditor = wrapper.findComponent({ name: "TableCellEditor" });
    expect(cellEditor.props("content")).toBe("<strong>Weight</strong>");

    (cellEditor.props("write") as (html: string) => void)("<em>W</em>");
    expect(editor.updateBlock).toHaveBeenCalledExactlyOnceWith("table-1", {
      rows: [
        {
          id: "r1",
          cells: [
            { id: "c1", content: "<em>W</em>" },
            { id: "c2", content: "a &amp; b" },
          ],
        },
        block.rows[1],
      ],
    });

    cellEditor.vm.$emit("move", 1);
    await settle();
    expect(
      wrapper.findComponent({ name: "TableCellEditor" }).props("content"),
    ).toBe("a &amp; b");
    wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("done");
    await settle();
    expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
      false,
    );
    wrapper.unmount();
  });

  it("ends the edit when the surface turns read-only, and ignores a late write", async () => {
    const readOnly = ref(false);
    const editor = { selectBlock: vi.fn(), updateBlock: vi.fn() };
    const wrapper = mount(TableBlock as any, {
      props: { block: twoByTwo(), viewport: "desktop" },
      global: {
        provide: {
          ...tableProvides(editor),
          [READ_ONLY_SURFACE_KEY as symbol]: readOnly,
        },
      },
    });
    await wrapper.findAll("td")[0].trigger("click");
    await settle();
    const write = wrapper
      .findComponent({ name: "TableCellEditor" })
      .props("write") as (html: string) => void;

    readOnly.value = true;
    await settle();

    expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
      false,
    );
    write("late");
    expect(editor.updateBlock).not.toHaveBeenCalled();

    readOnly.value = false;
    await settle();
    await wrapper.findAll("td")[1].trigger("click");
    await settle();
    expect(
      wrapper.findComponent({ name: "TableCellEditor" }).props("content"),
    ).toBe("a &amp; b");
    wrapper.unmount();
  });

  it("treats a cell with no content as empty, and ignores keys other than Enter", async () => {
    const block = createTableBlock([
      { id: "h", cells: [{ id: "h1" } as any] },
      { id: "r1", cells: [{ id: "c1" } as any] },
    ]);
    block.hasHeaderRow = true;
    const wrapper = mountTable(block, {
      selectBlock: vi.fn(),
      updateBlock: vi.fn(),
    });
    expect(wrapper.get("th").classes()).toContain("tpl-table-cell--empty");
    const cell = wrapper.get("td");
    expect(cell.classes()).toContain("tpl-table-cell--empty");
    await cell.trigger("keydown", { key: "a" });
    await settle();
    expect(wrapper.findComponent({ name: "TableCellEditor" }).exists()).toBe(
      false,
    );
    wrapper.unmount();
  });

  it("renders header cells as th with the header style", () => {
    const block = twoByTwo();
    block.hasHeaderRow = true;
    block.headerBackgroundColor = "#eeeeee";
    const wrapper = mountTable(block, {
      selectBlock: vi.fn(),
      updateBlock: vi.fn(),
    });
    const headers = wrapper.findAll("th");
    expect(headers).toHaveLength(2);
    expect(headers[0].attributes("style")).toContain("font-weight: bold");
    expect(wrapper.findAllComponents(TableCell)[0].props("header")).toBe(true);
    wrapper.unmount();
  });

  describe("column spans", () => {
    function spanning() {
      return createTableBlock([
        {
          id: "r1",
          cells: [
            { id: "a", content: "A", colSpan: 2 },
            { id: "b", content: "B" },
          ],
        },
        {
          id: "r2",
          cells: [
            { id: "c", content: "C" },
            { id: "d", content: "" },
            { id: "e", content: "E" },
          ],
        },
      ]);
    }

    it("renders colspan on a spanning cell only", () => {
      const wrapper = mountTable(spanning(), {
        selectBlock: vi.fn(),
        updateBlock: vi.fn(),
      });
      const cells = wrapper.findAll("td");
      expect(cells.map((cell) => cell.attributes("colspan"))).toEqual([
        "2",
        undefined,
        undefined,
        undefined,
        undefined,
      ]);
      wrapper.unmount();
    });

    it("tells the cell editor whether it can merge or split", async () => {
      const wrapper = mountTable(spanning(), {
        selectBlock: vi.fn(),
        updateBlock: vi.fn(),
      });
      await wrapper.findAll("td")[0].trigger("click");
      await settle();
      let cellEditor = wrapper.findComponent({ name: "TableCellEditor" });
      expect(cellEditor.props("canMergeNext")).toBe(true);
      expect(cellEditor.props("canSplit")).toBe(true);

      await wrapper.findAll("td")[4].trigger("click");
      await settle();
      cellEditor = wrapper.findComponent({ name: "TableCellEditor" });
      expect(cellEditor.props("canMergeNext")).toBe(false);
      expect(cellEditor.props("canSplit")).toBe(false);
      wrapper.unmount();
    });

    it("asks core to merge or split the edited cell, keeping the edit open", async () => {
      const block = spanning();
      block.hasHeaderRow = true;
      const editor = {
        selectBlock: vi.fn(),
        updateBlock: vi.fn(),
        changeTableSpan: vi.fn(),
      };
      const wrapper = mountTable(block, editor);
      await wrapper.findAll("th")[0].trigger("click");
      await settle();
      wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("merge-next");
      wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("split");
      await wrapper.findAll("td")[0].trigger("click");
      await settle();
      wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("merge-next");
      wrapper.findComponent({ name: "TableCellEditor" }).vm.$emit("split");

      expect(editor.changeTableSpan.mock.calls).toEqual([
        ["table-1", "r1", "a", "merge"],
        ["table-1", "r1", "a", "split"],
        ["table-1", "r2", "c", "merge"],
        ["table-1", "r2", "c", "split"],
      ]);
      expect(editor.updateBlock).not.toHaveBeenCalled();
      expect(
        wrapper.findComponent({ name: "TableCellEditor" }).props("content"),
      ).toBe("C");
      wrapper.unmount();
    });

    it("disables merge and split while another session holds the table's structure", async () => {
      const isBlockLocked = vi.fn(
        (_id: string, structure?: boolean) => structure === true,
      );
      const wrapper = mountTable(spanning(), {
        selectBlock: vi.fn(),
        updateBlock: vi.fn(),
        isBlockLocked,
      });
      await wrapper.findAll("td")[0].trigger("click");
      await settle();
      const cellEditor = wrapper.findComponent({ name: "TableCellEditor" });
      expect(cellEditor.props("canMergeNext")).toBe(false);
      expect(cellEditor.props("canSplit")).toBe(false);
      expect(isBlockLocked).toHaveBeenCalledWith("table-1", true);
      wrapper.unmount();
    });

    it("disables merge and split in a language that isn't enabled for authoring", async () => {
      const activeLocale = ref<string | null>("fr");
      const editor = {
        selectBlock: vi.fn(),
        updateBlock: vi.fn(),
        activeLocale,
      };
      const wrapper = mount(TableBlock as any, {
        props: { block: spanning(), viewport: "desktop" },
        global: {
          provide: {
            ...tableProvides(editor),
            [LOCALIZATION_KEY as symbol]: { locales: ["en", "de"] },
          },
        },
      });
      await wrapper.findAll("td")[0].trigger("click");
      await settle();
      let cellEditor = wrapper.findComponent({ name: "TableCellEditor" });
      expect(cellEditor.props("canMergeNext")).toBe(false);
      expect(cellEditor.props("canSplit")).toBe(false);

      activeLocale.value = "de";
      await settle();
      cellEditor = wrapper.findComponent({ name: "TableCellEditor" });
      expect(cellEditor.props("canMergeNext")).toBe(true);
      expect(cellEditor.props("canSplit")).toBe(true);
      wrapper.unmount();
    });

    it("changes no span while the surface is read-only", async () => {
      const readOnly = ref(false);
      const editor = {
        selectBlock: vi.fn(),
        updateBlock: vi.fn(),
        changeTableSpan: vi.fn(),
      };
      const wrapper = mount(TableBlock as any, {
        props: { block: spanning(), viewport: "desktop" },
        global: {
          provide: {
            ...tableProvides(editor),
            [READ_ONLY_SURFACE_KEY as symbol]: readOnly,
          },
        },
      });
      await wrapper.findAll("td")[0].trigger("click");
      await settle();
      const cell = wrapper.findAllComponents(TableCell)[0];
      readOnly.value = true;
      await settle();
      cell.vm.$emit("merge-next");
      cell.vm.$emit("split");
      expect(editor.changeTableSpan).not.toHaveBeenCalled();
      wrapper.unmount();
    });
  });
});
