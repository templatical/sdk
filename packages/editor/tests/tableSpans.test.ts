import { describe, expect, it } from "vitest";
import type { TableRowData } from "@templatical/types";
import {
  appendColumn,
  appendRow,
  removeLastColumn,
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
