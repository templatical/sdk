import type { TableCellData, TableRowData } from "@templatical/types";
import { cellColSpan, rowSpanTotal } from "@templatical/types/internal";
import { generateId, tableColumnCount } from "@templatical/types";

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
