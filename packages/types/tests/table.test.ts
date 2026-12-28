import { describe, expect, it } from "vitest";
import {
  canMergeTableCell,
  canSplitTableCell,
  cellColSpan,
  parseHtmlSpan,
  rowSpanTotal,
} from "../src/internal";
import {
  changeTableSpan,
  isStructuralLocalePath,
  localizeBlock,
  sourceHash,
  MAX_TABLE_COL_SPAN,
  tableColumnCount,
} from "../src";
import type { TableBlock, TableRow as Row } from "../src";
import { rebaseDefaultLocale } from "../src/localization";
import { expectLinear } from "./helpers/expectLinear";

describe("cellColSpan", () => {
  it.each([
    [undefined, 1],
    [1, 1],
    [2, 2],
    [7, 7],
    [0, 1],
    [-3, 1],
    [2.5, 1],
    [Number.NaN, 1],
    [Number.POSITIVE_INFINITY, 1],
    ["3", 1],
    [null, 1],
    [MAX_TABLE_COL_SPAN, 1000],
    [MAX_TABLE_COL_SPAN + 5, 1000],
  ])("reads colSpan %s as %s", (colSpan, expected) => {
    expect(cellColSpan({ colSpan } as never)).toBe(expected);
  });

  it("reads a missing cell as 1", () => {
    expect(cellColSpan(null as never)).toBe(1);
  });
});

describe("rowSpanTotal", () => {
  it("adds each cell's span and counts a non-object entry as one column", () => {
    expect(rowSpanTotal([{ colSpan: 3 }, {}, null, "x"])).toBe(6);
  });

  it("is 0 for an empty row", () => {
    expect(rowSpanTotal([])).toBe(0);
  });
});

describe("tableColumnCount", () => {
  const cell = (colSpan?: number) => ({ id: "c", content: "", colSpan });

  it("is the widest row's span total", () => {
    const block = {
      rows: [
        { id: "a", cells: [cell(2), cell()] },
        { id: "b", cells: [cell(), cell(), cell(), cell()] },
        { id: "c", cells: [cell(4)] },
      ],
    } as Pick<TableBlock, "rows">;
    expect(tableColumnCount(block)).toBe(4);
  });

  it("is 0 for a table with no rows", () => {
    expect(tableColumnCount({ rows: [] })).toBe(0);
  });

  it("skips rows and tables whose shape is not usable", () => {
    expect(tableColumnCount({ rows: "x" } as never)).toBe(0);
    expect(
      tableColumnCount({
        rows: [null, { id: "a" }, { id: "b", cells: [cell(2)] }],
      } as never),
    ).toBe(2);
  });
});

describe("parseHtmlSpan", () => {
  it.each([
    [undefined, 1],
    [null, 1],
    ["", 1],
    ["2", 2],
    [" \n+3x", 3],
    ["0", 1],
    ["-2", 1],
    ["abc", 1],
    ["2.9", 2],
    ["99999", 1000],
  ])("reads %j as %s", (value, expected) => {
    expect(parseHtmlSpan(value as string | null | undefined)).toBe(expected);
  });
});

function spanTable(rows: Row[], l10n?: TableBlock["l10n"]): TableBlock {
  return {
    id: "tb",
    type: "table",
    rows,
    hasHeaderRow: false,
    borderColor: "#ccc",
    borderWidth: 1,
    cellPadding: 8,
    fontSize: 14,
    textAlign: "left",
    styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    ...(l10n ? { l10n } : {}),
  } as TableBlock;
}

const fresh = (base: string, value: string) => ({
  value,
  sourceHash: sourceHash(base),
});

describe("canMergeTableCell / canSplitTableCell", () => {
  const rows: Row[] = [
    {
      id: "r",
      cells: [
        { id: "a", content: "", colSpan: 2 },
        { id: "b", content: "" },
      ],
    },
  ];

  it("merges only before another cell and splits only a spanning cell", () => {
    expect(canMergeTableCell(rows, "r", "a")).toBe(true);
    expect(canMergeTableCell(rows, "r", "b")).toBe(false);
    expect(canMergeTableCell(rows, "x", "a")).toBe(false);
    expect(canMergeTableCell(rows, "r", "x")).toBe(false);
    expect(canSplitTableCell(rows, "r", "a")).toBe(true);
    expect(canSplitTableCell(rows, "r", "b")).toBe(false);
    expect(canSplitTableCell(rows, "x", "a")).toBe(false);
  });

  it("refuses a merge past 1000 columns and a row with no cell array", () => {
    const wide: Row[] = [
      {
        id: "r",
        cells: [
          { id: "a", content: "", colSpan: 999 },
          { id: "b", content: "", colSpan: 2 },
        ],
      },
      { id: "broken" } as never,
    ];
    expect(canMergeTableCell(wide, "r", "a")).toBe(false);
    expect(canMergeTableCell(wide, "broken", "a")).toBe(false);
  });
});

describe("changeTableSpan", () => {
  const twoCells = (): Row[] => [
    {
      id: "r",
      cells: [
        { id: "a", content: "Price" },
        { id: "b", content: "Total" },
      ],
    },
  ];

  it("merges both cells' text in every language", () => {
    const block = spanTable(twoCells(), {
      de: {
        text: {
          "rows.r.cells.a.content": fresh("Price", "Preis"),
          "rows.r.cells.b.content": fresh("Total", "Summe"),
        },
      },
      fr: { text: { "rows.r.cells.b.content": fresh("Total", "Somme") } },
      es: { hidden: true },
    });
    const next = changeTableSpan(block, "r", "a", "merge", "en")!;

    expect(next.rows).toEqual([
      { id: "r", cells: [{ id: "a", content: "Price<br>Total", colSpan: 2 }] },
    ]);
    expect(next.l10n).toEqual({
      de: {
        text: {
          "rows.r.cells.a.content": fresh("Price<br>Total", "Preis<br>Summe"),
        },
      },
      fr: {
        text: {
          // "Price" was never translated, so the merged text is out of date.
          "rows.r.cells.a.content": {
            value: "Price<br>Somme",
            sourceHash: sourceHash("Price"),
          },
        },
      },
      es: { hidden: true },
    });
    expect(block.rows[0].cells).toHaveLength(2);
  });

  it("keeps a merge fresh when a joined translation equals its default", () => {
    const block = spanTable(twoCells(), {
      de: {
        text: {
          "rows.r.cells.a.content": fresh("Price", "Preis"),
          "rows.r.cells.b.content": fresh("Total", "Total"),
        },
      },
    });
    const next = changeTableSpan(block, "r", "a", "merge", "en")!;
    expect(next.l10n!.de.text).toEqual({
      "rows.r.cells.a.content": fresh("Price<br>Total", "Preis<br>Total"),
    });
  });

  it("keeps a confirmed translation equal to its default across successive merges", () => {
    const rows = (): Row[] => [
      {
        id: "r",
        cells: [
          { id: "a", content: "SKU" },
          { id: "b", content: "ID" },
          { id: "c", content: "Price" },
        ],
      },
    ];
    const layer = {
      de: {
        text: {
          "rows.r.cells.a.content": fresh("SKU", "SKU"),
          "rows.r.cells.b.content": fresh("ID", "ID"),
          "rows.r.cells.c.content": fresh("Price", "Preis"),
        },
      },
    };
    const expected = {
      "rows.r.cells.a.content": fresh(
        "SKU<br>ID<br>Price",
        "SKU<br>ID<br>Preis",
      ),
    };
    const input = spanTable(rows(), layer);
    const snapshot = structuredClone(input);
    const firstTwo = changeTableSpan(input, "r", "a", "merge", "en")!;
    expect(input).toEqual(snapshot);
    expect(firstTwo.l10n!.de.text).toEqual({
      "rows.r.cells.a.content": fresh("SKU<br>ID", "SKU<br>ID"),
      "rows.r.cells.c.content": fresh("Price", "Preis"),
    });
    expect(
      changeTableSpan(firstTwo, "r", "a", "merge", "en")!.l10n!.de.text,
    ).toEqual(expected);
    const lastTwo = changeTableSpan(
      spanTable(rows(), layer),
      "r",
      "b",
      "merge",
      "en",
    )!;
    expect(
      changeTableSpan(lastTwo, "r", "a", "merge", "en")!.l10n!.de.text,
    ).toEqual(expected);
  });

  it("keeps a stale translation stale when the merged text equals the default", () => {
    const block = spanTable(
      [
        {
          id: "r",
          cells: [
            { id: "a", content: "Hello" },
            { id: "b", content: "" },
          ],
        },
      ],
      {
        de: {
          text: {
            "rows.r.cells.a.content": {
              value: "Hello",
              sourceHash: sourceHash("Hi"),
            },
          },
        },
      },
    );
    expect(
      changeTableSpan(block, "r", "a", "merge", "en")!.l10n!.de.text,
    ).toEqual({
      "rows.r.cells.a.content": {
        value: "Hello",
        sourceHash: sourceHash("Hi"),
      },
    });
  });

  it("keeps a stale translation stale when it joins an untranslated cell equal to the default", () => {
    const block = spanTable(twoCells(), {
      de: {
        text: {
          "rows.r.cells.a.content": {
            value: "Price",
            sourceHash: sourceHash("Cost"),
          },
        },
      },
    });
    expect(
      changeTableSpan(block, "r", "a", "merge", "en")!.l10n!.de.text,
    ).toEqual({
      "rows.r.cells.a.content": {
        value: "Price<br>Total",
        sourceHash: sourceHash("Cost"),
      },
    });
  });

  it("marks a merge out of date when every candidate hash equals the merged default's", () => {
    // "8XkcqQ" and "" share the FNV-1a hash 811c9dc5.
    expect(sourceHash("8XkcqQ")).toBe(sourceHash(""));
    const block = spanTable(
      [
        {
          id: "r",
          cells: [
            { id: "a", content: "8XkcqQ" },
            { id: "b", content: "" },
          ],
        },
      ],
      { de: { text: { "rows.r.cells.b.content": fresh("", "Hallo") } } },
    );
    expect(
      changeTableSpan(block, "r", "a", "merge", "en")!.l10n!.de.text,
    ).toEqual({
      "rows.r.cells.a.content": { value: "8XkcqQ<br>Hallo", sourceHash: "" },
    });
  });

  it("leaves a merge of two untranslated cells untranslated", () => {
    const block = spanTable(twoCells(), { de: { text: {} } });
    const next = changeTableSpan(block, "r", "a", "merge", "en")!;
    expect(next.rows[0].cells[0].content).toBe("Price<br>Total");
    expect(next.l10n?.de?.text?.["rows.r.cells.a.content"]).toBe(undefined);
  });

  it("keeps a merge fresh when the untranslated side's default is blank or overridden", () => {
    const block = spanTable(
      [
        {
          id: "r",
          cells: [
            { id: "a", content: "Price" },
            { id: "b", content: "<b></b>" },
          ],
        },
        {
          id: "r2",
          cells: [
            { id: "c", content: "Price" },
            { id: "d", content: "Total" },
          ],
        },
      ],
      {
        de: {
          text: {
            "rows.r.cells.a.content": fresh("Price", "Preis"),
            "rows.r2.cells.c.content": fresh("Price", "Preis"),
          },
          set: { "rows.r2.cells.d": { id: "d", content: "Summe" } },
        },
      },
    );
    const merged = changeTableSpan(
      changeTableSpan(block, "r", "a", "merge", "en")!,
      "r2",
      "c",
      "merge",
      "en",
    )!;
    expect(merged.l10n!.de.text).toEqual({
      "rows.r.cells.a.content": fresh("Price", "Preis"),
      "rows.r2.cells.c.content": fresh("Price<br>Total", "Preis<br>Summe"),
    });
  });

  it("refuses to merge into a missing next cell", () => {
    const rows = [
      { id: "r", cells: [{ id: "a", content: "A" }, null] },
    ] as unknown as Row[];
    expect(canMergeTableCell(rows, "r", "a")).toBe(false);
    expect(changeTableSpan(spanTable(rows), "r", "a", "merge", "en")).toBe(
      null,
    );
  });

  it("adds no line for a next cell that is blank but formatted, and keeps a lone merge tag", () => {
    const rows: Row[] = [
      {
        id: "r",
        cells: [
          { id: "a", content: "A" },
          { id: "b", content: "<strong>&nbsp;</strong> <em>&#160;</em>" },
          {
            id: "c",
            content: '<span data-merge-tag="{{ x }}" data-label="X"></span>',
          },
        ],
      },
    ];
    const once = changeTableSpan(spanTable(rows), "r", "a", "merge", "en")!;
    expect(once.rows[0].cells[0].content).toBe("A");
    const twice = changeTableSpan(once, "r", "a", "merge", "en")!;
    expect(twice.rows[0].cells[0]).toEqual({
      id: "a",
      content: 'A<br><span data-merge-tag="{{ x }}" data-label="X"></span>',
      colSpan: 3,
    });
  });

  it("reads an unclosed < as content and an upper-case entity as blank", () => {
    const merge = (next: string) =>
      changeTableSpan(
        spanTable([
          {
            id: "r",
            cells: [
              { id: "a", content: "A" },
              { id: "b", content: next },
            ],
          },
        ]),
        "r",
        "a",
        "merge",
        "en",
      )!.rows[0].cells[0].content;
    expect(merge("a < b")).toBe("A<br>a < b");
    expect(merge("<br>&NBSP; &#XA0;")).toBe("A");
    expect(merge("&amp;")).toBe("A<br>&amp;");
  });

  it("checks a cell for blankness in linear time", () => {
    const build = (n: number) => {
      const table = spanTable([
        {
          id: "r",
          cells: [
            { id: "a", content: "A" },
            { id: "b", content: "<".repeat(n) },
          ],
        },
      ]);
      return () => changeTableSpan(table, "r", "a", "merge", "en");
    };
    expectLinear(build, 4000);
    const merged = build(20_000)()!;
    expect(merged.rows[0].cells[0].content).toBe(`A<br>${"<".repeat(20_000)}`);
  }, 30_000);

  it("doesn't let a stale hash that matches the merged default mark the translation fresh", () => {
    // German was translated from "Price<br>Total"; the default then changed to
    // "Price", and merging with "Total" recreates the old text.
    const block = spanTable(twoCells(), {
      de: {
        text: {
          "rows.r.cells.a.content": fresh("Price<br>Total", "Preis"),
        },
      },
    });
    const next = changeTableSpan(block, "r", "a", "merge", "en")!;
    expect(next.rows[0].cells[0].content).toBe("Price<br>Total");
    expect(next.l10n!.de.text!["rows.r.cells.a.content"]).toEqual({
      value: "Preis<br>Total",
      sourceHash: sourceHash("Price"),
    });
  });

  it("keeps a merged translation stale when a joined one was", () => {
    const block = spanTable(twoCells(), {
      de: {
        text: {
          "rows.r.cells.a.content": fresh("Price", "Preis"),
          "rows.r.cells.b.content": { value: "Summe", sourceHash: "00000000" },
        },
      },
    });
    const next = changeTableSpan(block, "r", "a", "merge", "en")!;
    expect(next.l10n!.de.text!["rows.r.cells.a.content"]).toEqual({
      value: "Preis<br>Summe",
      sourceHash: "00000000",
    });
  });

  it("drops a translation that the merge makes equal to the base", () => {
    const rows: Row[] = [
      {
        id: "r",
        cells: [
          { id: "a", content: "X" },
          { id: "b", content: "" },
        ],
      },
    ];
    const block = spanTable(rows, {
      de: { text: { "rows.r.cells.b.content": fresh("", " ") } },
    });
    expect(changeTableSpan(block, "r", "a", "merge", "en")!.l10n).toBe(
      undefined,
    );
  });

  it("rewrites a whole-row override as text entries on the new cells", () => {
    const rows: Row[] = [
      {
        id: "r",
        cells: [
          { id: "a", content: "A" },
          { id: "b", content: "B" },
          { id: "c", content: "C" },
        ],
      },
    ];
    const block = spanTable(rows, {
      de: {
        set: {
          "rows.r": {
            id: "r",
            cells: [
              { id: "a", content: "A-de" },
              { id: "b", content: "B" },
              { id: "c", content: "C-de" },
            ],
          },
          "rows.r.cells.c.content": "C-de",
        },
      },
    });
    const next = changeTableSpan(block, "r", "a", "merge", "en")!;
    expect(next.l10n).toEqual({
      de: {
        text: {
          // The override keeps "B" as the default, so it is untranslated.
          "rows.r.cells.a.content": {
            value: "A-de<br>B",
            sourceHash: sourceHash("A"),
          },
          "rows.r.cells.c.content": fresh("C", "C-de"),
        },
      },
    });
  });

  it("keeps a merge stale when the next default cell is blank and its translation was stale", () => {
    const rows: Row[] = [
      {
        id: "r",
        cells: [
          { id: "a", content: "Price" },
          { id: "b", content: "" },
        ],
      },
    ];
    // b was translated from "Price" and then cleared in the default.
    const block = spanTable(rows, {
      de: {
        text: {
          "rows.r.cells.a.content": fresh("Price", "Preis"),
          "rows.r.cells.b.content": fresh("Price", "Summe"),
        },
      },
    });
    const next = changeTableSpan(block, "r", "a", "merge", "en")!;
    const entry = next.l10n!.de.text!["rows.r.cells.a.content"];
    expect(entry.value).toBe("Preis<br>Summe");
    expect(entry.sourceHash).not.toBe(sourceHash("Price"));
    expect(entry.sourceHash).toBe(sourceHash(""));
  });

  it("uses a former default's hash when the stored stale hash matches the merged default", () => {
    const rows: Row[] = [
      {
        id: "r",
        cells: [
          { id: "a", content: "X" },
          { id: "b", content: "X" },
        ],
      },
    ];
    const merged = "X<br>X";
    const block = spanTable(rows, {
      de: {
        text: {
          "rows.r.cells.a.content": {
            value: "x-de",
            sourceHash: sourceHash(merged),
          },
        },
      },
    });
    const next = changeTableSpan(block, "r", "a", "merge", "en")!;
    expect(next.l10n!.de.text!["rows.r.cells.a.content"]).toEqual({
      value: "x-de<br>X",
      sourceHash: sourceHash("X"),
    });
  });

  it("keeps a stale translation whose text equals the default when splitting", () => {
    const rows: Row[] = [
      { id: "r", cells: [{ id: "a", content: "New", colSpan: 2 }] },
    ];
    const de = {
      text: { "rows.r.cells.a.content": fresh("Old", "New") },
    };
    const next = changeTableSpan(
      spanTable(rows, { de }),
      "r",
      "a",
      "split",
      "en",
    )!;
    expect(next.l10n).toEqual({ de });
  });

  it("splits a cell into empty cells and keeps its translations", () => {
    const rows: Row[] = [
      {
        id: "r",
        cells: [
          { id: "a", content: "Total", colSpan: 3 },
          { id: "b", content: "9" },
        ],
      },
    ];
    const de = { text: { "rows.r.cells.a.content": fresh("Total", "Summe") } };
    const next = changeTableSpan(
      spanTable(rows, { de }),
      "r",
      "a",
      "split",
      "en",
    )!;
    expect(
      next.rows[0].cells.map((cell) => [cell.content, cell.colSpan]),
    ).toEqual([
      ["Total", undefined],
      ["", undefined],
      ["", undefined],
      ["9", undefined],
    ]);
    expect(next.rows[0].cells[0]).not.toHaveProperty("colSpan");
    expect(new Set(next.rows[0].cells.map((cell) => cell.id)).size).toBe(4);
    expect(next.l10n).toEqual({ de });
  });

  it("drops a translation of a cell stored without content, as pruning does", () => {
    const rows = [
      { id: "r", cells: [{ id: "a" }, { id: "b", content: "B" }] },
    ] as unknown as Row[];
    const next = changeTableSpan(
      spanTable(rows, {
        de: {
          text: {
            "rows.r.cells.a.content": fresh("", "A-de"),
            "rows.r.cells.b.content": fresh("B", "B-de"),
          },
        },
      }),
      "r",
      "a",
      "merge",
      "en",
    )!;
    expect(next.rows[0].cells).toEqual([{ id: "a", content: "B", colSpan: 2 }]);
    expect(next.l10n).toEqual({
      de: { text: { "rows.r.cells.a.content": fresh("B", "B-de") } },
    });
  });

  it("reads missing contents as empty and returns null when it can't apply", () => {
    const rows = [
      { id: "r", cells: [{ id: "a" }, { id: "b", content: "B" }] },
      { id: "r2", cells: [{ id: "x", content: "X" }] },
    ] as unknown as Row[];
    const de = {
      text: {
        "rows.r.cells.b.content": fresh("B", "B-de"),
        "rows.r2.cells.x.content": fresh("X", "X-de"),
      },
    };
    const merged = changeTableSpan(
      spanTable(rows, { de }),
      "r",
      "a",
      "merge",
      "en",
    )!;
    expect(merged.rows[0].cells).toEqual([
      { id: "a", content: "B", colSpan: 2 },
    ]);
    expect(merged.l10n!.de.text).toEqual({
      "rows.r2.cells.x.content": fresh("X", "X-de"),
      "rows.r.cells.a.content": fresh("B", "B-de"),
    });
    const noContentAfter = [
      {
        id: "r",
        cells: [
          { id: "a", colSpan: 2 },
          { id: "b", content: "" },
        ],
      },
    ] as unknown as Row[];
    const split = changeTableSpan(
      spanTable(noContentAfter, {
        de: { text: { "rows.r.cells.b.content": fresh("", "B-de") } },
      }),
      "r",
      "a",
      "split",
      "en",
    )!;
    expect(split.rows[0].cells[0]).toEqual({ id: "a" });
    expect(split.l10n!.de.text).toEqual({
      "rows.r.cells.b.content": fresh("", "B-de"),
    });
    const reversed = [
      { id: "r", cells: [{ id: "b", content: "B" }, { id: "a" }] },
    ] as unknown as Row[];
    expect(
      changeTableSpan(spanTable(reversed), "r", "b", "merge", "en")!.rows[0]
        .cells,
    ).toEqual([{ id: "b", content: "B", colSpan: 2 }]);
    expect(
      changeTableSpan(spanTable(twoCells()), "r", "b", "merge", "en"),
    ).toBe(null);
    expect(
      changeTableSpan(spanTable(twoCells()), "r", "a", "split", "en"),
    ).toBe(null);
  });
});

describe("a language view uses the shared spans", () => {
  it("ignores a span a stored whole-cell or whole-row override carries", () => {
    const block = spanTable(
      [
        {
          id: "r",
          cells: [
            { id: "a", content: "A" },
            { id: "b", content: "B" },
          ],
        },
        { id: "r2", cells: [{ id: "c", content: "C", colSpan: 2 }] },
      ],
      {
        de: {
          set: {
            "rows.r.cells.a": { id: "a", content: "A-de", colSpan: 2 },
            "rows.r2": {
              id: "r2",
              cells: [{ id: "c", content: "C-de" }],
            },
          },
        },
      },
    );
    const de = localizeBlock(block, "de", "en") as TableBlock;
    expect(de.rows.map((row) => row.cells)).toEqual([
      [
        { id: "a", content: "A-de" },
        { id: "b", content: "B" },
      ],
      [{ id: "c", content: "C-de", colSpan: 2 }],
    ]);
  });
});

describe("promoting a language keeps the shared spans", () => {
  function promoted(colSpan?: number): TableBlock {
    const block = spanTable(
      [
        {
          id: "r",
          cells: [{ id: "a", content: "A", ...(colSpan ? { colSpan } : {}) }],
        },
      ],
      {
        de: {
          set: { "rows.r.cells.a": { id: "a", content: "A-de", colSpan: 2 } },
        },
      },
    );
    const content = {
      schemaVersion: 1,
      settings: { width: 600, locale: "en", locales: ["en", "de"] },
      blocks: [block],
    } as unknown as Parameters<typeof rebaseDefaultLocale>[0];
    return rebaseDefaultLocale(content, "de").blocks[0] as TableBlock;
  }

  it("drops a span a stored override kept after the column was removed", () => {
    const table = promoted();
    expect(table.rows[0].cells).toEqual([{ id: "a", content: "A-de" }]);
    expect(table.l10n?.en?.set?.["rows.r.cells.a"]).toEqual({
      id: "a",
      content: "A",
    });
  });

  it("keeps a span the default row still has", () => {
    const table = promoted(2);
    expect(table.rows[0].cells).toEqual([
      { id: "a", content: "A-de", colSpan: 2 },
    ]);
  });
});

describe("a language view of a malformed table", () => {
  it("leaves rows and cells it can't match as they are", () => {
    const rowsNotArray = { ...spanTable([]), rows: "x" } as never;
    expect(
      (localizeBlock(rowsNotArray, "de", "en") as unknown as { rows: unknown })
        .rows,
    ).toBe("x");
    const rowsOverridden = spanTable([], { de: { set: { rows: "y" } } });
    expect(
      (
        localizeBlock(rowsOverridden, "de", "en") as unknown as {
          rows: unknown;
        }
      ).rows,
    ).toBe("y");
    const block = spanTable(
      [
        null,
        { id: "r1", cells: "x" },
        { id: "r2", cells: [null, { id: "a", content: "A", colSpan: 2 }] },
        { id: "r3" },
      ] as unknown as Row[],
      {
        de: {
          set: {
            "rows.r2.cells.a": { id: "a", content: "A-de" },
            "rows.r3": { id: "r3", cells: [{ id: "n", content: "N" }] },
          },
        },
      },
    );
    const de = localizeBlock(block, "de", "en") as unknown as {
      rows: unknown[];
    };
    expect(de.rows).toEqual([
      null,
      { id: "r1", cells: "x" },
      { id: "r2", cells: [null, { id: "a", content: "A-de", colSpan: 2 }] },
      { id: "r3", cells: [{ id: "n", content: "N" }] },
    ]);
  });
});

describe("colSpan is table structure in a language layer", () => {
  const block = spanTable([
    {
      id: "r",
      cells: [
        { id: "a", content: "A", colSpan: 2 },
        { id: "b", content: "B" },
      ],
    },
  ]);

  it("refuses a colSpan override and a cell or row override with another span", () => {
    expect(isStructuralLocalePath(block, "rows.r.cells.a.colSpan", 3)).toBe(
      true,
    );
    expect(
      isStructuralLocalePath(block, "rows.r.cells.a", {
        id: "a",
        content: "x",
        colSpan: 3,
      }),
    ).toBe(true);
    expect(
      isStructuralLocalePath(block, "rows.r", {
        id: "r",
        cells: [
          { id: "a", content: "x" },
          { id: "b", content: "y", colSpan: 2 },
        ],
      }),
    ).toBe(true);
  });

  it("allows content overrides that keep the span", () => {
    expect(isStructuralLocalePath(block, "rows.r.cells.a.content", "x")).toBe(
      false,
    );
    expect(
      isStructuralLocalePath(block, "rows.r.cells.a", {
        id: "a",
        content: "x",
        colSpan: 2,
      }),
    ).toBe(false);
    expect(
      isStructuralLocalePath(block, "rows.r", {
        id: "r",
        cells: [
          { id: "a", content: "x", colSpan: 2 },
          { id: "b", content: "y", colSpan: 1.5 },
        ],
      }),
    ).toBe(false);
    expect(
      isStructuralLocalePath(block, "rows.r", { id: "r", cells: "x" }),
    ).toBe(true);
    expect(
      isStructuralLocalePath(block, "rows.r", {
        id: "r",
        cells: [null, { id: "b", content: "y" }],
      }),
    ).toBe(true);
    const menu = {
      id: "m",
      type: "menu",
      items: [{ id: "i", text: "Home", url: "/" }],
    } as never;
    expect(
      isStructuralLocalePath(menu, "items.i", {
        id: "i",
        text: "Start",
        url: "/",
      }),
    ).toBe(false);
  });
});
