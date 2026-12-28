import type { Block, TableBlock, TableCell, TableRow } from "./blocks";
import { safeClone } from "./clone";
import { generateId } from "./factory";
import type { BlockLocaleLayer, LocalizedText } from "./localization";
import {
  localizeBlock,
  pruneLocaleOrphans,
  readPath,
  sourceHash,
} from "./localization";

/** The largest span HTML allows; browsers clamp `colspan` to it. */
export const MAX_TABLE_COL_SPAN = 1000;

/**
 * The number of columns a cell spans: its `colSpan` when that is an integer
 * of at least 2, capped at `MAX_TABLE_COL_SPAN`, and 1 otherwise. Stored
 * templates are untrusted JSON, so every reader goes through this.
 */
export function cellColSpan(cell: Pick<TableCell, "colSpan">): number {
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
        ? cellColSpan(cell as TableCell)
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
 * An HTML `colspan` attribute read as browsers read it: leading whitespace,
 * an optional `+`, then digits; anything else, or 0, is 1. The result is
 * capped at `MAX_TABLE_COL_SPAN`. For importers reading cell markup. A
 * `rowspan` reads differently (0 spans the rest of the row group), so it
 * needs its own parser.
 */
export function parseHtmlSpan(value: string | null | undefined): number {
  const match = /^[\t\n\f\r ]*\+?(\d+)/.exec(value ?? "");
  if (!match) return 1;
  const span = Number(match[1]);
  return span < 1 ? 1 : Math.min(span, MAX_TABLE_COL_SPAN);
}

const BLANK_ENTITIES = ["&nbsp;", "&#160;", "&#xa0;"];

/**
 * No visible content: an empty cell, or one holding only tags, white space
 * and non-breaking-space entities. One pass, each tag skipped to its `>`: a
 * tag-stripping regex rescans the rest of the input from every `<` and grows
 * quadratically on a run of `<` (CodeQL js/polynomial-redos). A `<` with no
 * `>` after it is text, so the cell is not blank.
 */
function isBlankCell(html: string): boolean {
  // A merge or logic tag is content even though its span holds no text.
  if (/data-(?:logic-)?merge-tag/i.test(html)) return false;
  let i = 0;
  while (i < html.length) {
    const char = html[i];
    if (char === "<") {
      const end = html.indexOf(">", i + 1);
      if (end === -1) return false;
      i = end + 1;
    } else if (char === "&") {
      const entity = BLANK_ENTITIES.find(
        (name) => html.slice(i, i + name.length).toLowerCase() === name,
      );
      if (!entity) return false;
      i += entity.length;
    } else if (char.trim() === "") {
      i += 1;
    } else {
      return false;
    }
  }
  return true;
}

/** Two cells' contents on separate lines; a blank side adds no line. */
function joinCellContents(left: string, right: string): string {
  if (isBlankCell(right)) return left;
  if (isBlankCell(left)) return right;
  return `${left}<br>${right}`;
}

/** The cell with `colSpan` set to `span`, or removed when `span` is 1. */
function withSpan(cell: TableCell, span: number): TableCell {
  const { colSpan: _colSpan, ...rest } = cell;
  return span > 1 ? { ...rest, colSpan: span } : rest;
}

function findCell(
  rows: readonly TableRow[],
  rowId: string,
  cellId: string,
): { cells: TableCell[]; index: number } | null {
  const cells = rows.find((row) => row.id === rowId)?.cells;
  if (!Array.isArray(cells)) return null;
  const index = cells.findIndex((cell) => cell?.id === cellId);
  return index === -1 ? null : { cells, index };
}

/**
 * Whether the cell has a cell after it in its row to merge with, without
 * passing `MAX_TABLE_COL_SPAN`.
 */
export function canMergeTableCell(
  rows: readonly TableRow[],
  rowId: string,
  cellId: string,
): boolean {
  const found = findCell(rows, rowId, cellId);
  if (!found) return false;
  const { cells, index } = found;
  const next: unknown = cells[index + 1];
  if (typeof next !== "object" || next === null) return false;
  return (
    cellColSpan(cells[index]) + cellColSpan(next as TableCell) <=
    MAX_TABLE_COL_SPAN
  );
}

/** Whether the cell spans more than one column, so it can be split. */
export function canSplitTableCell(
  rows: readonly TableRow[],
  rowId: string,
  cellId: string,
): boolean {
  const found = findCell(rows, rowId, cellId);
  return found !== null && cellColSpan(found.cells[found.index]) > 1;
}

/** Merge a cell with the next one in its row, or split it. */
export type TableSpanChange = "merge" | "split";

/**
 * Merge a cell with the next one in its row, or split it, in the default
 * language and every language layer. Returns the changed block, or `null`
 * when the change can't apply.
 *
 * Merging gives the cell both cells' spans and, in each language, both
 * cells' contents on separate lines, so no language loses the next cell's
 * text. A merged translation is up to date only when every translation it
 * joins was. Splitting gives back the columns the cell spans as empty cells
 * after it; the cell keeps its content and translations. The cell keeps its
 * id either way. `defaultLocale` is the template's default language, which
 * the base content is written in.
 */
export function changeTableSpan(
  block: TableBlock,
  rowId: string,
  cellId: string,
  change: TableSpanChange,
  defaultLocale: string,
): TableBlock | null {
  if (
    change === "merge"
      ? !canMergeTableCell(block.rows, rowId, cellId)
      : !canSplitTableCell(block.rows, rowId, cellId)
  ) {
    return null;
  }
  const result = safeClone(block);
  const row = result.rows.find((entry) => entry.id === rowId)!;
  const index = row.cells.findIndex((cell) => cell.id === cellId);
  const cell = row.cells[index];
  let nextId: string | null = null;
  if (change === "merge") {
    const next = row.cells[index + 1];
    nextId = next.id;
    row.cells.splice(
      index,
      2,
      withSpan(
        {
          ...cell,
          content: joinCellContents(cell.content ?? "", next.content ?? ""),
        },
        cellColSpan(cell) + cellColSpan(next),
      ),
    );
  } else {
    row.cells.splice(
      index,
      1,
      withSpan(cell, 1),
      ...Array.from({ length: cellColSpan(cell) - 1 }, (): TableCell => ({
        id: generateId(),
        content: "",
      })),
    );
  }
  for (const [locale, layer] of Object.entries(result.l10n ?? {})) {
    relocalizeRow(
      block,
      result,
      rowId,
      cellId,
      nextId,
      locale,
      defaultLocale,
      layer,
    );
  }
  return pruneLocaleOrphans(result as Block) as TableBlock;
}

/**
 * Rewrite one language's entries for the changed row as text entries on the
 * new cells. Whole-row and whole-cell overrides of that row can't describe
 * the new cells, so they are replaced too; a cell holds no other field a
 * language can override.
 */
function relocalizeRow(
  before: TableBlock,
  after: TableBlock,
  rowId: string,
  cellId: string,
  mergedId: string | null,
  locale: string,
  defaultLocale: string,
  layer: BlockLocaleLayer,
): void {
  const view = localizeBlock(before as Block, locale, defaultLocale);
  const prefix = `rows.${rowId}`;
  const path = (id: string) => `${prefix}.cells.${id}.content`;
  const effective = (id: string) => {
    const value = readPath(view, path(id));
    return typeof value === "string" ? value : "";
  };
  const baseOf = (id: string) => {
    const value = readPath(before, path(id));
    return typeof value === "string" ? value : "";
  };
  const previousText = { ...layer.text };
  /** The entry's hash when it is out of date, else `null`. */
  const staleHash = (id: string) => {
    const entry = previousText[path(id)];
    return entry && entry.sourceHash !== sourceHash(baseOf(id))
      ? entry.sourceHash
      : null;
  };
  /** Whether the cell shows its own non-blank default, untranslated. */
  const untranslated = (id: string) =>
    !previousText[path(id)] &&
    !isBlankCell(baseOf(id)) &&
    effective(id) === baseOf(id);
  for (const kind of ["text", "set"] as const) {
    for (const key of Object.keys(layer[kind] ?? {})) {
      if (key === prefix || key.startsWith(`${prefix}.`)) {
        delete layer[kind]![key];
      }
    }
  }
  const row = after.rows.find((entry) => entry.id === rowId)!;
  const text: Record<string, LocalizedText> = {};
  for (const cell of row.cells) {
    const base = cell.content ?? "";
    if (cell.id === cellId && mergedId !== null) {
      const value = joinCellContents(effective(cellId), effective(mergedId));
      const merged = sourceHash(base);
      const stale = [staleHash(cellId), staleHash(mergedId)].filter(
        (hash): hash is string => hash !== null,
      );
      const incomplete = untranslated(cellId) || untranslated(mergedId);
      // Text equal to the default still needs an entry when it joins an
      // out-of-date translation, or only confirmed ones: without it the cell
      // reads as untranslated. Joining an untranslated cell leaves it so.
      if (
        value === base &&
        stale.length === 0 &&
        (incomplete ||
          (!previousText[path(cellId)] && !previousText[path(mergedId)]))
      ) {
        continue;
      }
      text[path(cellId)] = {
        value,
        // A stale translation stays stale, and so does one that joins a cell
        // still showing its untranslated default: its hash must not equal
        // the merged default's. A stored stale hash can, and so can one
        // cell's former default. Two different former defaults can share a
        // 32-bit hash, so every candidate can equal it; "" then marks the
        // entry out of date, since `sourceHash` is always 8 characters.
        sourceHash:
          stale.length === 0 && !incomplete
            ? merged
            : ([
                ...stale,
                sourceHash(baseOf(cellId)),
                sourceHash(baseOf(mergedId)),
              ].find((hash) => hash !== merged) ?? ""),
      };
      continue;
    }
    if (readPath(before, path(cell.id)) === undefined) continue;
    const value = effective(cell.id);
    const previous = previousText[path(cell.id)];
    // A translation the change keeps stays as stored, hash included, even
    // when its text equals the default.
    if (previous?.value === value) text[path(cell.id)] = previous;
    else if (value !== base) {
      text[path(cell.id)] = { value, sourceHash: sourceHash(base) };
    }
  }
  if (Object.keys(text).length > 0) layer.text = { ...layer.text, ...text };
}
