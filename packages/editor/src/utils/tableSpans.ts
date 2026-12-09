import type { TableCellData, TableRowData } from "@templatical/types";
import {
  cellColSpan,
  generateId,
  MAX_TABLE_COL_SPAN,
  rowSpanTotal,
  tableColumnCount,
} from "@templatical/types";

/**
 * Row and column edits that keep each cell's `colSpan`. Every function
 * returns new rows and leaves the ones it was given untouched; a cell it does
 * not change keeps its object, so Vue skips it.
 */

function emptyCell(): TableCellData {
  return { id: generateId(), content: "" };
}

/** The cell with `colSpan` set to `span`, or removed when `span` is 1. */
function withSpan(cell: TableCellData, span: number): TableCellData {
  const { colSpan: _colSpan, ...rest } = cell;
  return span > 1 ? { ...rest, colSpan: span } : rest;
}

/** No visible content: an empty cell, or one holding only breaks and spaces. */
function isBlankCell(html: string): boolean {
  return (
    html
      .replace(/<br\s*\/?>/gi, "")
      .replace(/&nbsp;/g, "")
      .trim() === ""
  );
}

/** The rows with one row's cells replaced. The row is known to exist. */
function updateRow(
  rows: TableRowData[],
  rowId: string,
  update: (cells: TableCellData[]) => TableCellData[],
): TableRowData[] {
  const index = rows.findIndex((row) => row.id === rowId);
  const next = [...rows];
  next[index] = { ...rows[index], cells: update(rows[index].cells) };
  return next;
}

/** Whether the cell has a cell after it in its row to merge with. */
export function canMergeNext(
  rows: TableRowData[],
  rowId: string,
  cellId: string,
): boolean {
  const cells = rows.find((row) => row.id === rowId)?.cells ?? [];
  const index = cells.findIndex((cell) => cell.id === cellId);
  return (
    index !== -1 &&
    index < cells.length - 1 &&
    cellColSpan(cells[index]) + cellColSpan(cells[index + 1]) <=
      MAX_TABLE_COL_SPAN
  );
}

/** Whether the cell spans more than one column. */
export function canSplit(
  rows: TableRowData[],
  rowId: string,
  cellId: string,
): boolean {
  const cell = rows
    .find((row) => row.id === rowId)
    ?.cells.find((entry) => entry.id === cellId);
  return cell !== undefined && cellColSpan(cell) > 1;
}

/**
 * Join the cell with the one after it: the cell spans both, and holds both
 * contents on separate lines (a blank side adds no line). `null` when there
 * is nothing to merge with.
 */
export function mergeWithNext(
  rows: TableRowData[],
  rowId: string,
  cellId: string,
): TableRowData[] | null {
  if (!canMergeNext(rows, rowId, cellId)) return null;
  return updateRow(rows, rowId, (cells) => {
    const index = cells.findIndex((cell) => cell.id === cellId);
    const cell = cells[index];
    const next = cells[index + 1];
    const left = cell.content ?? "";
    const right = next.content ?? "";
    const content = isBlankCell(right)
      ? left
      : isBlankCell(left)
        ? right
        : `${left}<br>${right}`;
    const merged = withSpan(
      { ...cell, content },
      cellColSpan(cell) + cellColSpan(next),
    );
    return [...cells.slice(0, index), merged, ...cells.slice(index + 2)];
  });
}

/**
 * Give back the columns a cell spans: the cell keeps its content in its
 * first column, followed by an empty cell per column it covered. `null` when
 * it spans one column.
 */
export function splitCell(
  rows: TableRowData[],
  rowId: string,
  cellId: string,
): TableRowData[] | null {
  if (!canSplit(rows, rowId, cellId)) return null;
  return updateRow(rows, rowId, (cells) => {
    const index = cells.findIndex((cell) => cell.id === cellId);
    const cell = cells[index];
    const restored = Array.from({ length: cellColSpan(cell) - 1 }, emptyCell);
    return [
      ...cells.slice(0, index),
      withSpan(cell, 1),
      ...restored,
      ...cells.slice(index + 1),
    ];
  });
}

/** A new row of single-column cells, one per column (3 for an empty table). */
export function appendRow(rows: TableRowData[]): TableRowData[] {
  const count = tableColumnCount({ rows }) || 3;
  return [
    ...rows,
    { id: generateId(), cells: Array.from({ length: count }, emptyCell) },
  ];
}

/** A new single-column cell at the end of every row. */
export function appendColumn(rows: TableRowData[]): TableRowData[] {
  return rows.map((row) => ({ ...row, cells: [...row.cells, emptyCell()] }));
}

/**
 * Remove the last column. A cell that spans into it loses one column; a
 * cell that sits in it alone is removed. A row too short to reach the last
 * column is left as it is.
 */
export function removeLastColumn(rows: TableRowData[]): TableRowData[] {
  const count = tableColumnCount({ rows });
  return rows.map((row) => {
    if (row.cells.length === 0 || rowSpanTotal(row.cells) < count) return row;
    const last = row.cells[row.cells.length - 1];
    const span = cellColSpan(last);
    const cells =
      span > 1
        ? [...row.cells.slice(0, -1), withSpan(last, span - 1)]
        : row.cells.slice(0, -1);
    return { ...row, cells };
  });
}
