import { describe, expect, it } from "vitest";
import type { TableRowData } from "@templatical/types";
import {
  appendColumn,
  appendRow,
  canMergeNext,
  canSplit,
  mergeWithNext,
  removeLastColumn,
  splitCell,
} from "../src/utils/tableSpans";

function rows(): TableRowData[] {
  return [
    {
      id: "r0",
      cells: [
        { id: "a", content: "A", colSpan: 2 },
        { id: "b", content: "B" },
      ],
    },
    {
      id: "r1",
      cells: [
        { id: "c", content: "C" },
        { id: "d", content: "" },
        { id: "e", content: "E" },
      ],
    },
  ];
}

const shape = (input: TableRowData[]) =>
  input.map((row) => row.cells.map((cell) => [cell.content, cell.colSpan]));

describe("canMergeNext / canSplit", () => {
  it("allows a merge only before another cell in the row", () => {
    expect(canMergeNext(rows(), "r1", "c")).toBe(true);
    expect(canMergeNext(rows(), "r1", "e")).toBe(false);
    expect(canMergeNext(rows(), "missing", "c")).toBe(false);
    expect(canMergeNext(rows(), "r1", "missing")).toBe(false);
  });

  it("refuses a merge that would pass the 1000-column cap", () => {
    const wide: TableRowData[] = [
      {
        id: "r",
        cells: [
          { id: "x", content: "", colSpan: 999 },
          { id: "y", content: "", colSpan: 2 },
        ],
      },
    ];
    expect(canMergeNext(wide, "r", "x")).toBe(false);
    expect(mergeWithNext(wide, "r", "x")).toBe(null);
  });

  it("allows a split only for a spanning cell", () => {
    expect(canSplit(rows(), "r0", "a")).toBe(true);
    expect(canSplit(rows(), "r0", "b")).toBe(false);
    expect(canSplit(rows(), "r0", "missing")).toBe(false);
  });
});

describe("mergeWithNext", () => {
  it("spans both cells and keeps both contents on separate lines", () => {
    const merged = mergeWithNext(rows(), "r0", "a")!;
    expect(shape(merged)[0]).toEqual([["A<br>B", 3]]);
  });

  it("adds no line for a blank side", () => {
    expect(shape(mergeWithNext(rows(), "r1", "c")!)[1]).toEqual([
      ["C", 2],
      ["E", undefined],
    ]);
    expect(shape(mergeWithNext(rows(), "r1", "d")!)[1]).toEqual([
      ["C", undefined],
      ["E", 2],
    ]);
  });

  it("treats a cell of breaks and spaces as blank", () => {
    const input: TableRowData[] = [
      {
        id: "r",
        cells: [
          { id: "x", content: "X" },
          { id: "y", content: " <br>&nbsp;<br/> " },
        ],
      },
    ];
    expect(shape(mergeWithNext(input, "r", "x")!)).toEqual([[["X", 2]]]);
  });

  it("reads a cell stored without content as empty", () => {
    const input = [
      {
        id: "r",
        cells: [{ id: "x" }, { id: "y", content: "Y" }],
      },
    ] as unknown as TableRowData[];
    expect(shape(mergeWithNext(input, "r", "x")!)).toEqual([[["Y", 2]]]);
    const reversed = [
      { id: "r", cells: [{ id: "y", content: "Y" }, { id: "x" }] },
    ] as unknown as TableRowData[];
    expect(shape(mergeWithNext(reversed, "r", "y")!)).toEqual([[["Y", 2]]]);
  });

  it("leaves the input and the other rows untouched", () => {
    const input = rows();
    const merged = mergeWithNext(input, "r1", "c")!;
    expect(shape(input)[1]).toHaveLength(3);
    expect(merged[0]).toBe(input[0]);
  });

  it("is null when there is no next cell", () => {
    expect(mergeWithNext(rows(), "r1", "e")).toBe(null);
  });
});

describe("splitCell", () => {
  it("keeps the content in the first column and adds an empty cell per covered column", () => {
    const split = splitCell(rows(), "r0", "a")!;
    expect(shape(split)[0]).toEqual([
      ["A", undefined],
      ["", undefined],
      ["B", undefined],
    ]);
    expect(split[0].cells[0]).not.toHaveProperty("colSpan");
    expect(split[0].cells[0].id).toBe("a");
    expect(split[0].cells[1].id).not.toBe("a");
  });

  it("is null for a single-column cell", () => {
    expect(splitCell(rows(), "r0", "b")).toBe(null);
  });
});

describe("row and column edits", () => {
  it("appends a row with one cell per column, counting spans", () => {
    const next = appendRow(rows());
    expect(next).toHaveLength(3);
    expect(next[2].cells).toHaveLength(3);
    expect(next[2].cells.every((cell) => cell.colSpan === undefined)).toBe(
      true,
    );
  });

  it("appends three cells to an empty table", () => {
    expect(appendRow([])[0].cells).toHaveLength(3);
  });

  it("appends a column to every row", () => {
    expect(appendColumn(rows()).map((row) => row.cells.length)).toEqual([3, 4]);
  });

  it("removes the last column, shrinking a cell that spans into it", () => {
    const input: TableRowData[] = [
      {
        id: "r0",
        cells: [
          { id: "a", content: "A" },
          { id: "b", content: "B", colSpan: 2 },
        ],
      },
      ...rows().slice(1),
      { id: "short", cells: [{ id: "s", content: "S" }] },
      { id: "empty", cells: [] },
    ];
    const next = removeLastColumn(input);
    expect(shape(next)).toEqual([
      [
        ["A", undefined],
        ["B", undefined],
      ],
      [
        ["C", undefined],
        ["", undefined],
      ],
      [["S", undefined]],
      [],
    ]);
    expect(next[2]).toBe(input[2]);
  });

  it("keeps a span above 2 when removing the last column", () => {
    const input: TableRowData[] = [
      { id: "r", cells: [{ id: "a", content: "A", colSpan: 3 }] },
    ];
    expect(shape(removeLastColumn(input))).toEqual([[["A", 2]]]);
  });
});
