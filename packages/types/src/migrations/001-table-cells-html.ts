import type { MigrationDocument, MigrationStep } from "./step";

/**
 * 0 → 1: table cells become inline HTML. Before 1.0 a cell held plain text,
 * which the renderer escaped; from 1.0 it holds the markup the cell shows.
 * This step escapes `&`, `<` and `>` in each stored cell so it renders the
 * same text as before.
 *
 * A merge-tag or logic-tag span is the one piece of markup a 0.x cell could
 * carry that the renderer read as markup (it replaced the span with its
 * token), so a span is kept as written: it renders the same token now, and the
 * editor shows it as a tag. Line breaks stay text, as the 0.x renderer emitted
 * them, so a cell does not gain a `<br>` it never rendered.
 *
 * Translated cell text in a block's `l10n` layers is converted the same way. A
 * translation that matched its base cell's text keeps matching it, so it does
 * not turn stale.
 *
 * Frozen once 1.0 is released: a step never imports from the rest of the
 * package, so a later change to a shared helper cannot change what it does.
 */
export const step001: MigrationStep = {
  from: 0,
  to: 1,
  migrate(document: MigrationDocument): void {
    walkBlocks(document.blocks);
  },
};

const CELL_CONTENT_PATH = /^rows\.([^.]+)\.cells\.([^.]+)\.content$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function walkBlocks(blocks: unknown): void {
  if (!Array.isArray(blocks)) return;
  for (const block of blocks) {
    if (!isRecord(block)) continue;
    if (block.type === "table") migrateTable(block);
    if (block.type === "section" && Array.isArray(block.children)) {
      for (const column of block.children) walkBlocks(column);
    } else if (Array.isArray(block.children)) {
      walkBlocks(block.children);
    }
  }
}

function migrateTable(table: Record<string, unknown>): void {
  const before = new Map<string, string>();
  const after = new Map<string, string>();
  for (const row of asArray(table.rows)) {
    if (!isRecord(row)) continue;
    for (const cell of asArray(row.cells)) {
      if (!isRecord(cell) || typeof cell.content !== "string") continue;
      const converted = cellHtml(cell.content);
      before.set(`${String(row.id)}.${String(cell.id)}`, cell.content);
      after.set(`${String(row.id)}.${String(cell.id)}`, converted);
      cell.content = converted;
    }
  }

  if (!isRecord(table.l10n)) return;
  for (const layer of Object.values(table.l10n)) {
    if (!isRecord(layer)) continue;
    if (isRecord(layer.text)) {
      for (const [path, entry] of Object.entries(layer.text)) {
        const match = CELL_CONTENT_PATH.exec(path);
        if (!match || !isRecord(entry) || typeof entry.value !== "string") {
          continue;
        }
        entry.value = cellHtml(entry.value);
        const key = `${match[1]}.${match[2]}`;
        const oldBase = before.get(key);
        const newBase = after.get(key);
        if (
          oldBase !== undefined &&
          newBase !== undefined &&
          entry.sourceHash === sourceHash(oldBase)
        ) {
          entry.sourceHash = sourceHash(newBase);
        }
      }
    }
    if (isRecord(layer.set)) {
      for (const [path, value] of Object.entries(layer.set)) {
        if (CELL_CONTENT_PATH.test(path)) {
          if (typeof value === "string") layer.set[path] = cellHtml(value);
        } else if (path === "rows") {
          for (const row of asArray(value)) migrateRow(row);
        } else if (/^rows\.[^.]+$/.test(path)) {
          migrateRow(value);
        } else if (/^rows\.[^.]+\.cells$/.test(path)) {
          for (const cell of asArray(value)) migrateCell(cell);
        } else if (/^rows\.[^.]+\.cells\.[^.]+$/.test(path)) {
          migrateCell(value);
        }
      }
    }
  }
}

function migrateRow(row: unknown): void {
  if (!isRecord(row)) return;
  for (const cell of asArray(row.cells)) migrateCell(cell);
}

function migrateCell(cell: unknown): void {
  if (isRecord(cell) && typeof cell.content === "string") {
    cell.content = cellHtml(cell.content);
  }
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Escape a 0.x cell's text, keeping its merge-tag and logic-tag spans. */
function cellHtml(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const open = findTagSpan(text, i);
    if (open === null) {
      out += escapeText(text.slice(i));
      break;
    }
    out += escapeText(text.slice(i, open.start));
    out += text.slice(open.start, open.end);
    i = open.end;
  }
  return out;
}

/**
 * The next merge-tag or logic-tag span at or after `from`, as the 0.x
 * renderer found it: an opening `<span` whose attributes name
 * `data-merge-tag` or `data-logic-merge-tag`, up to the first `</span>`.
 */
function findTagSpan(
  text: string,
  from: number,
): { start: number; end: number } | null {
  let cursor = from;
  while (cursor < text.length) {
    const start = text.indexOf("<span", cursor);
    if (start === -1) return null;
    const boundary = text[start + 5];
    if (
      boundary !== ">" &&
      boundary !== " " &&
      boundary !== "\t" &&
      boundary !== "\n" &&
      boundary !== "\r" &&
      boundary !== "/"
    ) {
      cursor = start + 5;
      continue;
    }
    let quote: string | null = null;
    let tagEnd = -1;
    let restart = -1;
    for (let j = start + 5; j < text.length; j++) {
      const char = text[j];
      if (quote !== null) {
        if (char === quote) quote = null;
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === ">") {
        tagEnd = j;
        break;
      } else if (char === "<" && text.startsWith("<span", j)) {
        restart = j;
        break;
      }
    }
    if (restart !== -1) {
      cursor = restart;
      continue;
    }
    if (tagEnd === -1) return null;
    const attrs = text
      .slice(start + 5, tagEnd)
      .replace(/"[^"]*"|'[^']*'/g, '""');
    if (/(?:^|[\s/])data-(?:logic-)?merge-tag\s*=/i.test(attrs)) {
      const close = text.indexOf("</span>", tagEnd + 1);
      if (close === -1) return null;
      return { start, end: close + 7 };
    }
    cursor = tagEnd + 1;
  }
  return null;
}

function escapeText(text: string): string {
  return text.replace(/[&<>]/g, (char) =>
    char === "&" ? "&amp;" : char === "<" ? "&lt;" : "&gt;",
  );
}

/** FNV-1a over UTF-8, as `l10n` translations record their source text. */
function sourceHash(value: string): string {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(value)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
