import { describe, expect, it, vi } from "vitest";
import { ref } from "@vue/reactivity";
import {
  createDefaultTemplateContent,
  createTableBlock,
  localizeBlock,
  sourceHash,
  type TableBlock,
} from "@templatical/types";
import { useEditor } from "../src/editor";
import { useHistory } from "../src/history";
import { useHistoryInterceptor } from "../src/history-interceptor";

/**
 * Merge and split change a table's shared shape: every language sees the
 * same spans, and each keeps its own cell text.
 */

function setup(options: { locales?: string[]; locked?: boolean } = {}) {
  const content = createDefaultTemplateContent();
  content.settings.locale = "en";
  content.settings.locales = ["de"];
  content.blocks = [
    createTableBlock({
      id: "tb",
      hasHeaderRow: false,
      rows: [
        {
          id: "r",
          cells: [
            { id: "a", content: "Price" },
            { id: "b", content: "Total" },
          ],
        },
      ],
      l10n: {
        de: {
          text: {
            "rows.r.cells.a.content": {
              value: "Preis",
              sourceHash: sourceHash("Price"),
            },
            "rows.r.cells.b.content": {
              value: "Summe",
              sourceHash: sourceHash("Total"),
            },
          },
        },
      },
    }),
  ];
  const onStructureChange = vi.fn();
  const editor = useEditor({
    content,
    onStructureChange,
    localization: options.locales ? { locales: options.locales } : undefined,
    // Another session holds the table for French only: a text edit in German
    // is allowed, a change to the table's shape is not.
    lockedBlocks: options.locked
      ? ref(
          new Map([
            [
              "tb",
              { blockId: "tb", holder: { sessionId: "other" }, locale: "fr" },
            ],
          ]),
        )
      : undefined,
    lockSessionId: options.locked ? "me" : undefined,
  });
  const history = useHistory({
    content: editor.content,
    setContent: editor.setContent,
  });
  useHistoryInterceptor(editor, history);
  const table = () => editor.content.value.blocks[0] as TableBlock;
  const de = () => localizeBlock(table(), "de", "en") as TableBlock;
  return { editor, history, table, de, onStructureChange };
}

describe("changeTableSpan", () => {
  it("merges in the default language without losing the next cell's translation", () => {
    const { editor, table, de, onStructureChange } = setup();
    editor.changeTableSpan("tb", "r", "a", "merge");

    expect(table().rows[0].cells).toEqual([
      { id: "a", content: "Price<br>Total", colSpan: 2 },
    ]);
    expect(de().rows[0].cells).toEqual([
      { id: "a", content: "Preis<br>Summe", colSpan: 2 },
    ]);
    expect(editor.state.isDirty).toBe(true);
    expect(onStructureChange).not.toHaveBeenCalled();
  });

  it("merges from a language view into the shared row and every language", () => {
    const { editor, table, de, onStructureChange } = setup();
    editor.setActiveLocale("de");
    editor.changeTableSpan("tb", "r", "a", "merge");

    expect(table().rows[0].cells).toEqual([
      { id: "a", content: "Price<br>Total", colSpan: 2 },
    ]);
    expect(de().rows[0].cells[0].content).toBe("Preis<br>Summe");
    expect(onStructureChange).toHaveBeenCalledTimes(1);
  });

  it("splits from a language view, keeping the shared row's width", () => {
    const { editor, table, de } = setup();
    editor.changeTableSpan("tb", "r", "a", "merge");
    editor.setActiveLocale("de");
    editor.changeTableSpan("tb", "r", "a", "split");

    expect(table().rows[0].cells.map((cell) => cell.colSpan)).toEqual([
      undefined,
      undefined,
    ]);
    expect(table().rows[0].cells[0].content).toBe("Price<br>Total");
    expect(de().rows[0].cells.map((cell) => cell.content)).toEqual([
      "Preis<br>Summe",
      "",
    ]);
  });

  it("undoes a merge in one step", () => {
    const { editor, history, table, de } = setup();
    editor.changeTableSpan("tb", "r", "a", "merge");
    history.undo();

    expect(table().rows[0].cells.map((cell) => cell.content)).toEqual([
      "Price",
      "Total",
    ]);
    expect(de().rows[0].cells.map((cell) => cell.content)).toEqual([
      "Preis",
      "Summe",
    ]);
  });

  it("does nothing for a change that can't apply, a block that isn't a table, a locked table or a language outside the list", () => {
    const plain = setup();
    const before = JSON.stringify(plain.table());
    plain.editor.changeTableSpan("tb", "r", "b", "merge");
    plain.editor.changeTableSpan("tb", "r", "a", "split");
    plain.editor.changeTableSpan("missing", "r", "a", "merge");
    expect(JSON.stringify(plain.table())).toBe(before);
    expect(plain.history.canUndo.value).toBe(false);

    const locked = setup({ locked: true });
    locked.editor.setActiveLocale("de");
    locked.editor.changeTableSpan("tb", "r", "a", "merge");
    expect(locked.table().rows[0].cells).toHaveLength(2);
    locked.editor.updateBlock("tb", {
      rows: [
        {
          id: "r",
          cells: [
            { id: "a", content: "Kosten" },
            { id: "b", content: "Summe" },
          ],
        },
      ],
    });
    expect(locked.de().rows[0].cells[0].content).toBe("Kosten");

    const outside = setup({ locales: ["fr"] });
    outside.editor.setActiveLocale("de");
    outside.editor.changeTableSpan("tb", "r", "a", "merge");
    expect(outside.table().rows[0].cells).toHaveLength(2);
  });
});

describe("a span edit in a language view", () => {
  it("changes the shared span, not a language override", () => {
    const { editor, table } = setup();
    editor.changeTableSpan("tb", "r", "a", "merge");
    editor.setActiveLocale("de");
    const view = localizeBlock(table(), "de", "en") as TableBlock;
    editor.updateBlock("tb", {
      rows: [
        {
          id: "r",
          cells: [{ ...view.rows[0].cells[0], colSpan: 3 }],
        },
      ],
    });

    expect(table().rows[0].cells[0].colSpan).toBe(3);
    expect(JSON.stringify(table().l10n)).not.toContain("colSpan");

    editor.updateBlock("tb", {
      rows: [{ id: "r", cells: [{ id: "a", content: "Preis<br>Summe" }] }],
    });
    expect(table().rows[0].cells[0]).not.toHaveProperty("colSpan");
  });
});
