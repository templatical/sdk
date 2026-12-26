import type { MigrationDocument, MigrationStep } from "./step";

/**
 * 0 → 1: the stored shape 1.0 reads. Three changes, each rendering the
 * template exactly as before:
 *
 * - A section hero's `verticalAlign` `"middle"` becomes `"center"`.
 * - A countdown's `backgroundColor` (the digits' background) becomes
 *   `digitBackgroundColor`, so it no longer reads like `styles.backgroundColor`.
 * - Table cells become inline HTML, described below.
 *
 * Before 1.0 a table cell held plain text,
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
  blockTypes: ["table", "section", "countdown"],
  blockFields: { section: ["hero"], countdown: ["backgroundColor"] },
  settings: false,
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
    if (block.type === "section") migrateSection(block);
    if (block.type === "countdown") migrateCountdown(block);
    if (block.type === "section" && Array.isArray(block.children)) {
      for (const column of block.children) walkBlocks(column);
    } else if (Array.isArray(block.children)) {
      walkBlocks(block.children);
    }
    walkLocalizedChildren(block);
  }
}

/**
 * A language layer can replace a block's children (`set.children`), and a
 * block among them is rendered in that language like any other.
 */
function walkLocalizedChildren(block: Record<string, unknown>): void {
  if (!isRecord(block.l10n)) return;
  for (const layer of Object.values(block.l10n)) {
    if (!isRecord(layer) || !isRecord(layer.set)) continue;
    for (const [path, value] of Object.entries(layer.set)) {
      if (path !== "children" && !path.startsWith("children.")) continue;
      // A path into a block below the children (`children.tb1.rows.r1…`)
      // overrides one of its fields. Overrides resolve in the base, so the
      // path is walked through the base until it reaches the block.
      const below = pathBelowBlock(block, layer.set, path);
      if (below !== null) {
        migrateOverride(below.type, layer.set, path, below.path, value);
        continue;
      }
      if (!Array.isArray(value)) {
        walkBlocks([value]);
        continue;
      }
      for (const item of value) {
        walkBlocks(Array.isArray(item) ? item : [item]);
      }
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
        migrateTableOverride(layer.set, path, path, value);
      }
    }
  }
}

/**
 * Convert a language override of a table field: `tablePath` is the override's
 * path from the table (`rows`, `rows.r1.cells.c1.content`, …), `key` its key
 * in `set`.
 */
function migrateTableOverride(
  set: Record<string, unknown>,
  key: string,
  tablePath: string,
  value: unknown,
): void {
  if (CELL_CONTENT_PATH.test(tablePath)) {
    if (typeof value === "string") set[key] = cellHtml(value);
  } else if (tablePath === "rows") {
    for (const row of asArray(value)) migrateRow(row);
  } else if (/^rows\.[^.]+$/.test(tablePath)) {
    migrateRow(value);
  } else if (/^rows\.[^.]+\.cells$/.test(tablePath)) {
    for (const cell of asArray(value)) migrateCell(cell);
  } else if (/^rows\.[^.]+\.cells\.[^.]+$/.test(tablePath)) {
    migrateCell(value);
  }
}

/**
 * Convert a language override of a field of a block of `type`: `fieldPath` is
 * the override's path from the block, `key` its key in `set`.
 */
function migrateOverride(
  type: unknown,
  set: Record<string, unknown>,
  key: string,
  fieldPath: string,
  value: unknown,
): void {
  if (type === "table") {
    migrateTableOverride(set, key, fieldPath, value);
  } else if (type === "section") {
    if (fieldPath === "hero") migrateHero(value);
    else if (fieldPath === "hero.verticalAlign" && value === "middle") {
      set[key] = "center";
    }
  } else if (type === "countdown" && fieldPath === "backgroundColor") {
    renameKey(
      set,
      key,
      `${key.slice(0, -"backgroundColor".length)}digitBackgroundColor`,
    );
  }
}

function migrateSection(section: Record<string, unknown>): void {
  migrateHero(section.hero);
  for (const set of layerSets(section)) {
    for (const [path, value] of Object.entries(set)) {
      migrateOverride("section", set, path, path, value);
    }
  }
}

function migrateHero(hero: unknown): void {
  if (isRecord(hero) && hero.verticalAlign === "middle") {
    hero.verticalAlign = "center";
  }
}

function migrateCountdown(countdown: Record<string, unknown>): void {
  renameKey(countdown, "backgroundColor", "digitBackgroundColor");
  for (const set of layerSets(countdown)) {
    for (const [path, value] of Object.entries(set)) {
      migrateOverride("countdown", set, path, path, value);
    }
  }
}

/** Each language layer's `set` on a block. */
function layerSets(block: Record<string, unknown>): Record<string, unknown>[] {
  if (!isRecord(block.l10n)) return [];
  return Object.values(block.l10n).flatMap((layer) =>
    isRecord(layer) && isRecord(layer.set) ? [layer.set] : [],
  );
}

/**
 * Rename `from` to `to` in place, keeping the key's position. A value already
 * stored under `to` wins, and `from` is dropped.
 *
 * Keys go back with `defineProperty`, never assignment: stored JSON can carry
 * an own `"__proto__"` key, and assigning it would replace the object's
 * prototype instead of restoring the key.
 */
function renameKey(
  target: Record<string, unknown>,
  from: string,
  to: string,
): void {
  if (!Object.hasOwn(target, from)) return;
  const entries = Object.entries(target);
  const keepTo = Object.hasOwn(target, to);
  for (const [name] of entries) delete target[name];
  for (const [name, value] of entries) {
    if (name === from && keepTo) continue;
    Object.defineProperty(target, name === from ? to : name, {
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }
}

/**
 * The block below `block` whose field `path` overrides, with the rest of
 * `path` from that block, or `null` when it reaches no block before its last
 * segment. Array elements are
 * found by `id`, as language paths address them. A shallower override in the
 * same layer (`children` replaced) is what the path resolves through, as
 * localization applies it first.
 */
function pathBelowBlock(
  block: Record<string, unknown>,
  set: Record<string, unknown>,
  path: string,
): { type: unknown; path: string } | null {
  const segments = path.split(".");
  let current: unknown = block;
  for (let index = 0; index < segments.length - 1; index++) {
    const segment = segments[index];
    const prefix = segments.slice(0, index + 1).join(".");
    current = Object.hasOwn(set, prefix)
      ? set[prefix]
      : Array.isArray(current)
        ? current.find((item) => isRecord(item) && item.id === segment)
        : isRecord(current) && Object.hasOwn(current, segment)
          ? current[segment]
          : undefined;
    if (current === undefined) return null;
    // A block whose own children the path continues into is passed through.
    if (
      isRecord(current) &&
      typeof current.type === "string" &&
      segments[index + 1] !== "children"
    ) {
      return { type: current.type, path: segments.slice(index + 1).join(".") };
    }
  }
  return null;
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
    const names = attributeNames(text.slice(start + 5, tagEnd));
    if (names.has("data-merge-tag") || names.has("data-logic-merge-tag")) {
      const close = text.indexOf("</span>", tagEnd + 1);
      if (close === -1) return null;
      return { start, end: close + 7 };
    }
    cursor = tagEnd + 1;
  }
  return null;
}

/**
 * The names of the attributes with a value in an open tag's attribute text,
 * read as the 0.x renderer read them: a value runs to its closing quote, or,
 * unquoted, to the next whitespace, so `title=a/data-merge-tag=x` is one
 * `title`.
 */
function attributeNames(attrs: string): Set<string> {
  const names = new Set<string>();
  const space = /[\t\n\f\r ]/;
  let i = 0;
  while (i < attrs.length) {
    while (i < attrs.length && (space.test(attrs[i]) || attrs[i] === "/")) i++;
    const nameStart = i;
    while (
      i < attrs.length &&
      !space.test(attrs[i]) &&
      attrs[i] !== "=" &&
      attrs[i] !== ">" &&
      attrs[i] !== "/"
    ) {
      i++;
    }
    if (i === nameStart) {
      i++;
      continue;
    }
    const name = attrs.slice(nameStart, i).toLowerCase();
    while (i < attrs.length && space.test(attrs[i])) i++;
    // A name with no value held no token, so it never made a span a tag.
    if (attrs[i] !== "=") continue;
    names.add(name);
    i++;
    while (i < attrs.length && space.test(attrs[i])) i++;
    const quote = attrs[i];
    if (quote === '"' || quote === "'") {
      const close = attrs.indexOf(quote, i + 1);
      i = close === -1 ? attrs.length : close + 1;
    } else {
      while (i < attrs.length && !space.test(attrs[i])) i++;
    }
  }
  return names;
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
