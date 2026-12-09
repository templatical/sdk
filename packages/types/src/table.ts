import type { TableBlock, TableCellData } from "./blocks";

/** The largest span HTML allows; browsers clamp `colspan` to it. */
export const MAX_TABLE_COL_SPAN = 1000;

/**
 * The number of columns a cell spans: its `colSpan` when that is an integer
 * of at least 2, capped at `MAX_TABLE_COL_SPAN`, and 1 otherwise. Stored
 * templates are untrusted JSON, so every reader goes through this.
 */
export function cellColSpan(cell: Pick<TableCellData, "colSpan">): number {
  const span = (cell as { colSpan?: unknown } | null)?.colSpan;
  if (typeof span !== "number" || !Number.isInteger(span) || span < 2) {
    return 1;
  }
  return Math.min(span, MAX_TABLE_COL_SPAN);
}

/** The columns a row's cells span in total. */
export function rowSpanTotal(cells: readonly unknown[]): number {
  let total = 0;
  for (const cell of cells) {
    total +=
      typeof cell === "object" && cell !== null
        ? cellColSpan(cell as TableCellData)
        : 1;
  }
  return total;
}

/**
 * The table's column count: the widest row, counting each cell's span. 0
 * for a table with no rows. A row whose cells are not an array counts as
 * empty.
 */
export function tableColumnCount(block: Pick<TableBlock, "rows">): number {
  let count = 0;
  const rows = Array.isArray(block.rows) ? block.rows : [];
  for (const row of rows) {
    const cells = (row as { cells?: unknown } | null)?.cells;
    if (!Array.isArray(cells)) continue;
    count = Math.max(count, rowSpanTotal(cells));
  }
  return count;
}

/**
 * An HTML `colspan` or `rowspan` attribute read as browsers read it: leading
 * whitespace, an optional `+`, then digits; anything else, or 0, is 1. The
 * result is capped at `MAX_TABLE_COL_SPAN`. For importers reading cell
 * markup.
 */
export function parseHtmlSpan(value: string | null | undefined): number {
  const match = /^[\t\n\f\r ]*\+?(\d+)/.exec(value ?? "");
  if (!match) return 1;
  const span = Number(match[1]);
  return span < 1 ? 1 : Math.min(span, MAX_TABLE_COL_SPAN);
}
