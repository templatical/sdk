// @vitest-environment happy-dom
import "./dom-stubs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed } from "vue";
import type { VueWrapper } from "@vue/test-utils";
import type { FakeChunk } from "./helpers/fakeChunk";
import { mountEditor } from "./helpers/mount";
import { READ_ONLY_SURFACE_KEY } from "../src/keys";

const chunks = vi.hoisted(() => ({}) as { cell: FakeChunk });

vi.mock("../src/lazyChunks", async () => {
  const { defineComponent, h } = await import("vue");
  const { fakeChunk } = await import("./helpers/fakeChunk");
  chunks.cell = fakeChunk(
    defineComponent({
      name: "TableCellEditorStub",
      setup: () => () => h("div", { "data-testid": "table-cell-editor" }),
    }),
  );
  return { tableCellEditorChunk: chunks.cell };
});

import TableCell from "../src/components/blocks/TableCell.vue";

describe("table cell while its editor downloads", () => {
  let wrapper: VueWrapper<any> | null = null;

  beforeEach(() => chunks.cell.reset());
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  function setup(editing: boolean) {
    wrapper = mountEditor(
      TableCell as never,
      {
        props: {
          content: "Hello there",
          header: false,
          cellStyle: {},
          editing,
          write: () => {},
          colSpan: 1,
          canMergeNext: false,
          canSplit: false,
        },
        provides: { [READ_ONLY_SURFACE_KEY]: computed(() => false) },
      } as never,
    );
    return wrapper;
  }

  it("keeps its text on screen, marks it busy and fetches the editor", () => {
    const w = setup(true);

    expect(chunks.cell.prefetch).toHaveBeenCalledTimes(1);
    expect(w.find('[data-testid="table-cell-editor"]').exists()).toBe(false);
    expect(w.get(".tpl-text-content").text()).toBe("Hello there");
    expect(w.get(".tpl-text-content").attributes("aria-busy")).toBe("true");
  });

  it("swaps the text for the editor once it lands", async () => {
    const w = setup(true);
    await chunks.cell.finish();

    expect(w.find('[data-testid="table-cell-editor"]').exists()).toBe(true);
    expect(w.find(".tpl-text-content").exists()).toBe(false);
  });

  it("starts the download when editing begins after mount", async () => {
    const w = setup(false);
    expect(chunks.cell.prefetch).toHaveBeenCalledTimes(0);
    expect(w.get(".tpl-text-content").attributes("aria-busy")).toBe(undefined);

    await w.setProps({ editing: true });
    expect(chunks.cell.prefetch).toHaveBeenCalledTimes(1);
  });

  it("opens the editor at once when its chunk is already in memory", async () => {
    await chunks.cell.finish();
    const w = setup(true);

    expect(w.find('[data-testid="table-cell-editor"]').exists()).toBe(true);
  });
});
