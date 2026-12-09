import { describe, expect, it } from "vitest";
import {
  cellColSpan,
  MAX_TABLE_COL_SPAN,
  parseHtmlSpan,
  rowSpanTotal,
  tableColumnCount,
} from "../src";
import type { TableBlock } from "../src";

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
