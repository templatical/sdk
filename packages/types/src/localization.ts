import type { Block } from "./blocks";
import { safeClone } from "./clone";
import { deepEqual } from "./deep-equal";
import { SdkError } from "./config";
import type { CustomBlockDefinition } from "./custom-blocks";
import type { TemplateContent, TemplateSettings } from "./template";

/** A translated text value and the hash of the default value it was written against. */
export interface LocalizedText {
  value: string;
  /** `sourceHash(defaultValue)` when the value was written or kept. */
  sourceHash: string;
}

/** One language's layer on a block. Members are omitted when empty. */
export interface BlockLocaleLayer {
  /** Translated text, by field path. */
  text?: Record<string, LocalizedText>;
  /** Any other property overridden for this language, by field path. */
  set?: Record<string, unknown>;
  /** The block is left out of this language. */
  hidden?: true;
}

/** One language's layer on the template settings. */
export interface SettingsLocaleLayer {
  text?: Record<string, LocalizedText>;
  set?: Record<string, unknown>;
}

/**
 * Each block type's human-readable text, as path patterns. `*` stands for an
 * element id in a list. Custom blocks' text fields come from their definition.
 */
export const TRANSLATABLE_FIELDS: Readonly<Record<string, readonly string[]>> =
  {
    title: ["content"],
    paragraph: ["content"],
    html: ["content"],
    image: ["alt"],
    video: ["alt"],
    button: ["text"],
    menu: ["items.*.text"],
    social: ["icons.*.alt"],
    table: ["rows.*.cells.*.content"],
    countdown: [
      "labelDays",
      "labelHours",
      "labelMinutes",
      "labelSeconds",
      "expiredMessage",
    ],
    custom: ["fieldValues.*"],
  };

/** The settings' human-readable text. */
export const SETTINGS_TRANSLATABLE_FIELDS: readonly string[] = [
  "preheaderText",
];

/** A language tag Templatical accepts: a 2–3 letter language, then 2–8 character subtags. */
export function isLocaleTag(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(value)
  );
}

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const FORBIDDEN_SEGMENTS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** True when every segment is usable: non-empty and not a prototype key. */
export function isSafePath(path: string): boolean {
  return path
    .split(".")
    .every((segment) => segment !== "" && !FORBIDDEN_SEGMENTS.has(segment));
}

function step(current: unknown, segment: string): unknown {
  if (FORBIDDEN_SEGMENTS.has(segment)) return undefined;
  if (Array.isArray(current)) {
    return current.find((item) => isRecord(item) && item.id === segment);
  }
  return isRecord(current) && Object.hasOwn(current, segment)
    ? current[segment]
    : undefined;
}

/**
 * Block fields whose absence renders exactly like one whole object. A layer may
 * override a leaf of one (`visibility.desktop`) while the base leaves the field
 * out; the projection starts from this object.
 */
export const IMPLIED_LOCALE_DEFAULTS: Readonly<
  Record<string, Readonly<Record<string, unknown>>>
> = {
  visibility: { desktop: true, mobile: true },
};

function impliedDefault(
  target: Json,
  key: string,
  base: unknown = target,
): Json | undefined {
  return isRecord(base) &&
    typeof base.type === "string" &&
    Object.hasOwn(IMPLIED_LOCALE_DEFAULTS, key) &&
    base[key] === undefined &&
    target[key] === undefined
    ? (safeClone(IMPLIED_LOCALE_DEFAULTS[key]) as Json)
    : undefined;
}

/**
 * A block with each absent `IMPLIED_LOCALE_DEFAULTS` field filled in, for
 * comparing and resolving layer paths. Pass the base block as `base` to fill a
 * projection of it: a field is filled only where the base leaves it out too, so
 * a language that clears a field the base sets keeps comparing as absent.
 * Returns the input when nothing is filled. Never store the result: the base
 * keeps the field absent.
 */
export function withImpliedLocaleDefaults<T>(
  target: T,
  base: unknown = target,
): T {
  if (!isRecord(target)) return target;
  let result: Json | undefined;
  for (const key of Object.keys(IMPLIED_LOCALE_DEFAULTS)) {
    const value = impliedDefault(target, key, base);
    if (value !== undefined) (result ??= { ...target })[key] = value;
  }
  return (result ?? target) as T;
}

/** The value at a field path, or `undefined` when any segment doesn't resolve. */
export function readPath(target: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(step, target);
}

function pruneLayers<T extends { l10n?: Record<string, BlockLocaleLayer> }>(
  target: T,
): T {
  const result = safeClone(target);
  const resolved = withImpliedLocaleDefaults(target);
  for (const [locale, layer] of Object.entries(result.l10n ?? {})) {
    for (const kind of ["text", "set"] as const) {
      for (const path of Object.keys(layer[kind] ?? {})) {
        const parent = path.includes(".")
          ? readPath(resolved, path.slice(0, path.lastIndexOf(".")))
          : target;
        if (
          !isSafePath(path) ||
          (kind === "text"
            ? readPath(target, path) === undefined
            : !isRecord(parent) && readPath(target, path) === undefined)
        )
          delete layer[kind]![path];
      }
      if (layer[kind] && !Object.keys(layer[kind]!).length) delete layer[kind];
    }
    if (!Object.keys(layer).length) delete result.l10n![locale];
  }
  if (result.l10n && !Object.keys(result.l10n).length) delete result.l10n;
  return deepEqual(result, target) ? target : result;
}

/** Remove unresolved layer paths and empty localization members, recursively. Pure. */
export function pruneLocaleOrphans(block: Block): Block {
  const result = pruneLayers(block);
  if (result.type === "wrapper") {
    const children = result.children.map(pruneLocaleOrphans);
    return children.some((child, i) => child !== result.children[i])
      ? { ...result, children }
      : result;
  }
  if (result.type !== "section") return result;
  const children = result.children.map((column) =>
    column.map(pruneLocaleOrphans),
  );
  return children.some((column, i) =>
    column.some((child, j) => child !== result.children[i][j]),
  )
    ? { ...result, children }
    : result;
}

/** Paths or replacement values that change shared built-in list or section structure. */
export function isStructuralLocalePath(
  block: Block,
  path: string,
  value?: unknown,
): boolean {
  if (block.type === "custom") return false;
  if (block.type === "section") return path === "columns";
  const list =
    block.type === "menu"
      ? "items"
      : block.type === "social"
        ? "icons"
        : block.type === "table"
          ? "rows"
          : null;
  if (!list) return false;
  const segments = path.split(".");
  if (segments[0] !== list) return false;
  if (segments.length === 1) return true;
  const elementPath =
    block.type === "table" && segments[2] === "cells"
      ? segments.slice(0, 4).join(".")
      : segments.slice(0, 2).join(".");
  if (
    block.type === "table" &&
    segments[2] === "cells" &&
    segments.length === 3
  )
    return true;
  const depth = elementPath.split(".").length;
  if (segments[depth] === "id") return true;
  // A cell's span is the table's shape: every language shares it.
  if (block.type === "table" && depth === 4 && segments[4] === "colSpan")
    return true;
  if (segments.length !== depth) return false;
  const before = readPath(block, elementPath);
  if (!isRecord(before) || !isRecord(value) || before.id !== value.id)
    return true;
  if (block.type === "table" && depth === 4)
    return storedSpan(before) !== storedSpan(value);
  if (block.type === "table" && depth === 2) {
    const shape = (cells: unknown) =>
      Array.isArray(cells)
        ? cells.map((cell) =>
            isRecord(cell) ? [cell.id, storedSpan(cell)] : undefined,
          )
        : null;
    return !deepEqual(shape(before.cells), shape(value.cells));
  }
  return false;
}

/** A stored cell's `colSpan`, read as `cellColSpan` reads it (table.ts). */
function storedSpan(cell: Json): number {
  const span = cell.colSpan;
  return typeof span === "number" && Number.isInteger(span) && span >= 2
    ? Math.min(span, 1000)
    : 1;
}

/** Remove unresolved settings layer paths and empty localization members. Pure. */
export function pruneSettingsLocaleOrphans(
  settings: TemplateSettings,
): TemplateSettings {
  return pruneLayers(settings);
}

/** Write at a field path; returns false when the path's parent doesn't resolve. */
export function writePath(
  target: Record<string, unknown>,
  path: string,
  value: unknown,
): boolean {
  if (!isSafePath(path)) return false;
  const segments = path.split(".");
  const last = segments.pop()!;
  if (segments.length === 1) {
    const implied = impliedDefault(target, segments[0]);
    if (implied !== undefined) target[segments[0]] = implied;
  }
  const parent = segments.reduce<unknown>(step, target);
  if (Array.isArray(parent)) {
    const index = parent.findIndex(
      (item) => isRecord(item) && item.id === last,
    );
    if (index < 0) return false;
    parent[index] = safeClone(value);
    return true;
  }
  if (!isRecord(parent)) return false;
  // `null` in a layer's `set` means the property is absent in this language.
  if (value === null) delete parent[last];
  else parent[last] = safeClone(value);
  return true;
}

/** Expand a pattern against a block: `*` → each element id present. */
function expand(target: unknown, pattern: string): string[] {
  const [head, ...rest] = pattern.split(".");
  if (head === undefined) return [""];
  const out: string[] = [];
  if (head === "*") {
    const list = Array.isArray(target) ? target : [];
    for (const item of list) {
      if (!isRecord(item) || typeof item.id !== "string") continue;
      for (const tail of rest.length ? expand(item, rest.join(".")) : [""]) {
        out.push(tail ? `${item.id}.${tail}` : item.id);
      }
    }
    return out;
  }
  const next = isRecord(target) ? target[head] : undefined;
  if (rest.length === 0) return next === undefined ? [] : [head];
  for (const tail of expand(next, rest.join("."))) out.push(`${head}.${tail}`);
  return out;
}

/**
 * A block's translatable text paths, with element ids filled in. A custom
 * block's `fieldValues.<key>` counts only for its definition's `text` and
 * `textarea` fields, so without `definitions` it has none.
 */
export function translatableFields(
  block: Block,
  definitions: readonly CustomBlockDefinition[] = [],
): string[] {
  if (block.type === "custom") {
    const definition = definitions.find(
      (candidate) => candidate.type === (block as unknown as Json).customType,
    );
    const textKeys = new Set(
      (definition?.fields ?? [])
        .filter((field) => field.type === "text" || field.type === "textarea")
        .map((field) => field.key),
    );
    const values = (block as unknown as Json).fieldValues;
    return isRecord(values)
      ? Object.keys(values)
          .filter((key) => textKeys.has(key))
          .map((key) => `fieldValues.${key}`)
      : [];
  }
  // Dots delimit path segments, so these imported element ids have no localization path.
  const localizableId = (item: { id: string }) => !item.id.includes(".");
  const target =
    block.type === "menu"
      ? { ...block, items: block.items.filter(localizableId) }
      : block.type === "social"
        ? { ...block, icons: block.icons.filter(localizableId) }
        : block.type === "table"
          ? {
              ...block,
              rows: block.rows.filter(localizableId).map((row) => ({
                ...row,
                cells: row.cells.filter(localizableId),
              })),
            }
          : block;
  return (TRANSLATABLE_FIELDS[block.type] ?? []).flatMap((pattern) =>
    expand(target, pattern),
  );
}

/** Is `path` an instance of `pattern`, where `*` matches one segment? */
export function matchesPathPattern(pattern: string, path: string): boolean {
  const want = pattern.split(".");
  const have = path.split(".");
  return (
    want.length === have.length &&
    want.every((segment, i) => segment === "*" || segment === have[i])
  );
}

/** Is `path` an instance of one of the block type's text patterns? */
export function isTranslatablePath(blockType: string, path: string): boolean {
  return (TRANSLATABLE_FIELDS[blockType] ?? []).some((pattern) =>
    matchesPathPattern(pattern, path),
  );
}

/** FNV-1a 32-bit over the UTF-8 bytes, as 8 lowercase hex digits. */
export function sourceHash(value: string): string {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(value)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function withoutL10n<T extends Json>(value: T): T {
  const { l10n: _l10n, ...rest } = value;
  return rest as T;
}

function orderedSetEntries(
  set: Record<string, unknown> = {},
): [string, unknown][] {
  // Stable sorting retains insertion order among paths at the same depth.
  return Object.entries(set).sort(
    ([left], [right]) => left.split(".").length - right.split(".").length,
  );
}

/**
 * One block in one language, without its `l10n` and without recursing into
 * children: the editor renders each block through this. For the default
 * locale it only strips `l10n`. Paths that no longer resolve are skipped.
 * Property overrides apply from shallow to deep paths.
 */
export function localizeBlock(
  block: Block,
  locale: string,
  defaultLocale: string,
): Block {
  const json = block as unknown as Json;
  const view = safeClone(withoutL10n(json));
  return applyBlockLocaleLayer(block, view, locale, defaultLocale);
}

function applyBlockLocaleLayer(
  block: Block,
  view: Json,
  locale: string,
  defaultLocale: string,
): Block {
  const json = block as unknown as Json;
  if (locale === defaultLocale) return view as unknown as Block;
  const layer = (json.l10n as Record<string, BlockLocaleLayer> | undefined)?.[
    locale
  ];
  if (!layer) return view as unknown as Block;
  for (const [path, value] of orderedSetEntries(layer.set))
    writePath(view, path, value);
  for (const [path, text] of Object.entries(layer.text ?? {}))
    if (readPath(block, path) !== undefined) writePath(view, path, text.value);
  if (block.type === "table") useSharedSpans(json, view);
  // Cached HTML belongs to the default fields; a localized custom block
  // needs its resolver to render those fields again. Its stylesheet is shared.
  if (
    block.type === "custom" &&
    (Object.keys(layer.text ?? {}).length > 0 ||
      Object.keys(layer.set ?? {}).length > 0)
  )
    delete view.renderedHtml;
  return view as unknown as Block;
}

/**
 * Give each cell of a table's language view the default row's span. Spans are
 * shared structure, and a whole-cell or whole-row override stored before a
 * later span change still carries the earlier span.
 */
function useSharedSpans(block: Json, view: Json): void {
  if (!Array.isArray(block.rows) || !Array.isArray(view.rows)) return;
  for (const row of view.rows) {
    if (!isRecord(row) || !Array.isArray(row.cells)) continue;
    const baseRow = block.rows.find(
      (entry: unknown) => isRecord(entry) && entry.id === row.id,
    ) as Json | undefined;
    const baseCells = Array.isArray(baseRow?.cells) ? baseRow.cells : [];
    for (const cell of row.cells) {
      if (!isRecord(cell)) continue;
      const base = baseCells.find(
        (entry: unknown) => isRecord(entry) && entry.id === cell.id,
      ) as Json | undefined;
      if (!base) continue;
      if (Object.hasOwn(base, "colSpan")) cell.colSpan = base.colSpan;
      else delete cell.colSpan;
    }
  }
}

function localizeBlockOwnFields(
  block: Block,
  locale: string,
  defaultLocale: string,
): Block {
  const json = block as unknown as Json;
  // Only sections and wrappers have children, and `resolveLocale` projects
  // those into new arrays, so they are left out of this block's own copy.
  if (
    (json.type !== "section" && json.type !== "wrapper") ||
    !Array.isArray(json.children)
  )
    return localizeBlock(block, locale, defaultLocale);
  const { children, ...own } = withoutL10n(json);
  const view = safeClone(own) as Json;
  view.children = children;
  return applyBlockLocaleLayer(block, view, locale, defaultLocale);
}

function isHidden(block: Block, locale: string): boolean {
  return (
    (block as unknown as Json & { l10n?: Record<string, BlockLocaleLayer> })
      .l10n?.[locale]?.hidden === true
  );
}

function stripSettings(settings: TemplateSettings): TemplateSettings {
  const { locales: _locales, l10n: _l10n, ...rest } = settings;
  return rest as TemplateSettings;
}

/** The template's default (source) language. */
export function defaultLocaleOf(content: TemplateContent): string {
  return content.settings?.locale ?? "en";
}

/**
 * One language of a template, as a plain template: hidden blocks dropped,
 * overrides and translations applied, missing values left at the default
 * (LD3), and no localization fields left. Pure: `content` is not changed.
 */
export function resolveLocale(
  content: TemplateContent,
  locale: string,
  options?: { missing?: "throw" | "default" },
): TemplateContent {
  const fallback = defaultLocaleOf(content);
  const locales = content.settings?.locales ?? [];
  if (locale !== fallback && !locales.includes(locale)) {
    if (options?.missing === "default") locale = fallback;
    else
      throw new SdkError(`This template has no "${locale}" version.`, {
        code: "unknown_locale",
      });
  }
  const project = (blocks: Block[]): Block[] =>
    blocks.flatMap((block) => {
      if (locale !== fallback && isHidden(block, locale)) return [];
      const layer = block.l10n?.[locale];
      const touchesChildPath = [
        ...Object.keys(layer?.set ?? {}),
        ...Object.keys(layer?.text ?? {}),
      ].some((path) => path.startsWith("children."));
      const view = (touchesChildPath
        ? localizeBlock(block, locale, fallback)
        : localizeBlockOwnFields(block, locale, fallback)) as unknown as Json;
      if (view.type === "section" && Array.isArray(view.children)) {
        view.children = (view.children as Block[][]).map((column) =>
          project(column),
        );
      } else if (view.type === "wrapper" && Array.isArray(view.children)) {
        view.children = project(view.children as Block[]);
      }
      return [view as unknown as Block];
    });
  const settings = safeClone(
    stripSettings(content.settings),
  ) as unknown as Json;
  const layer = content.settings?.l10n?.[locale];
  if (locale !== fallback && layer) {
    for (const [path, value] of orderedSetEntries(layer.set))
      writePath(settings, path, value);
    for (const [path, text] of Object.entries(layer.text ?? {}))
      if (readPath(content.settings, path) !== undefined)
        writePath(settings, path, text.value);
  }
  settings.locale = locale;
  return {
    schemaVersion: content.schemaVersion,
    blocks: project(content.blocks),
    settings: settings as unknown as TemplateSettings,
  };
}

export interface LocaleCoverage {
  translated: string[];
  missing: string[];
  stale: string[];
}

/**
 * Which translatable fields of one language are translated, missing or stale,
 * as field ids, in document order with settings last. Hidden blocks and empty
 * defaults don't count.
 */
export function localeCoverage(
  content: TemplateContent,
  locale: string,
  definitions: readonly CustomBlockDefinition[] = [],
): LocaleCoverage {
  const result: LocaleCoverage = { translated: [], missing: [], stale: [] };
  const visit = (
    id: string,
    target: unknown,
    paths: string[],
    texts: Record<string, LocalizedText> | undefined,
  ) => {
    for (const path of paths) {
      const value = readPath(target, path);
      if (typeof value !== "string") continue;
      const text = texts?.[path];
      // An empty default isn't missing, but an existing translation of it can be stale.
      if (!text && value === "") continue;
      if (!text) result.missing.push(`${id}/${path}`);
      else if (text.sourceHash !== sourceHash(value))
        result.stale.push(`${id}/${path}`);
      else result.translated.push(`${id}/${path}`);
    }
  };
  const walk = (blocks: Block[]) => {
    for (const block of blocks) {
      if (isHidden(block, locale)) continue;
      const layer = (
        block as unknown as { l10n?: Record<string, BlockLocaleLayer> }
      ).l10n?.[locale];
      visit(
        block.id,
        block,
        translatableFields(block, definitions),
        layer?.text,
      );
      const children = (block as unknown as Json).children;
      if (block.type === "section" && Array.isArray(children)) {
        for (const column of children as Block[][]) walk(column);
      } else if (block.type === "wrapper" && Array.isArray(children)) {
        walk(children as Block[]);
      }
    }
  };
  walk(content.blocks);
  visit(
    "settings",
    content.settings,
    [...SETTINGS_TRANSLATABLE_FIELDS],
    content.settings?.l10n?.[locale]?.text,
  );
  return result;
}

/** Ids of blocks hidden in `locale`, depth first. Pure. */
export function localeHiddenBlocks(
  content: TemplateContent,
  locale: string,
): string[] {
  if (
    locale === defaultLocaleOf(content) ||
    !content.settings.locales?.includes(locale)
  )
    return [];
  const ids: string[] = [];
  const walk = (blocks: Block[]) => {
    for (const block of blocks) {
      if (isHidden(block, locale)) ids.push(block.id);
      if (block.type === "section") block.children.forEach(walk);
      else if (block.type === "wrapper") walk(block.children);
    }
  };
  walk(content.blocks);
  return ids;
}

/** Field ids with a nonempty default that would keep the current default's value if `locale` became the default. Pure. */
export function defaultLocaleGaps(
  content: TemplateContent,
  locale: string,
  definitions: readonly CustomBlockDefinition[] = [],
): string[] {
  if (
    locale === defaultLocaleOf(content) ||
    !content.settings.locales?.includes(locale)
  )
    return [];
  const gaps: string[] = [];
  const collect = (id: string, target: Json, paths: readonly string[]) => {
    gaps.push(
      ...defaultLocaleGapPaths(target, locale, paths).map(
        (path) => `${id}/${path}`,
      ),
    );
  };
  const walk = (blocks: Block[]) => {
    for (const block of blocks) {
      collect(
        block.id,
        block as unknown as Json,
        translatableFields(block, definitions),
      );
      if (block.type === "section") block.children.forEach(walk);
      else if (block.type === "wrapper") walk(block.children);
    }
  };
  walk(content.blocks);
  collect(
    "settings",
    content.settings as unknown as Json,
    SETTINGS_TRANSLATABLE_FIELDS,
  );
  return gaps;
}

function defaultLocaleGapPaths(
  target: Json,
  locale: string,
  paths: readonly string[],
): string[] {
  const layer = (target.l10n as Record<string, BlockLocaleLayer> | undefined)?.[
    locale
  ];
  return paths.filter((path) => {
    const value = readPath(target, path);
    // An empty default has no text to keep, as in localeCoverage.
    if (typeof value !== "string" || value === "" || layer?.text?.[path])
      return false;
    return !Object.keys(layer?.set ?? {}).some(
      (key) =>
        (path === key || path.startsWith(`${key}.`)) &&
        (!key.includes(".") ||
          readPath(target, key.slice(0, key.lastIndexOf("."))) !== undefined),
    );
  });
}

/** Promote a language's layers to the base. Membership and visibility are checked by the engine. */
export function rebaseDefaultLocale(
  content: TemplateContent,
  locale: string,
  customTextFields: Readonly<Record<string, readonly string[]>> = {},
): TemplateContent {
  const previous = defaultLocaleOf(content);
  const rebase = <T extends { l10n?: Record<string, BlockLocaleLayer> }>(
    target: T,
    textPath: (path: string) => boolean,
    textPaths: readonly string[],
  ): T => {
    const gapPaths = defaultLocaleGapPaths(
      target as unknown as Json,
      locale,
      textPaths,
    );
    const resolvedTarget = withImpliedLocaleDefaults(target);
    const layers = safeClone(target.l10n ?? {});
    const promoted = layers[locale] ?? {};
    const next = safeClone(target) as T & Json;
    delete next.l10n;
    for (const [path, value] of orderedSetEntries(promoted.set))
      writePath(next, path, value);
    for (const [path, value] of Object.entries(promoted.text ?? {}))
      if (readPath(target, path) !== undefined)
        writePath(next, path, value.value);
    // An override stored before a later span change still carries the old span.
    if ((target as unknown as Json).type === "table")
      useSharedSpans(target as unknown as Json, next);
    delete layers[locale];
    const old: BlockLocaleLayer = {};
    const paths = new Set([
      ...Object.keys(promoted.set ?? {}),
      ...Object.keys(promoted.text ?? {}),
      ...gapPaths,
    ]);
    for (const path of paths) {
      const before = readPath(resolvedTarget, path);
      const after = readPath(next, path);
      if (deepEqual(before, after)) {
        // Keep the former default current even when the new default has no
        // translation and inherits this value unchanged.
        if (
          (promoted.text?.[path] || gapPaths.includes(path)) &&
          textPath(path) &&
          typeof before === "string" &&
          before !== ""
        )
          (old.text ??= {})[path] = {
            value: before,
            sourceHash: sourceHash(before),
          };
        continue;
      }
      if (
        textPath(path) &&
        typeof before === "string" &&
        typeof after === "string"
      )
        (old.text ??= {})[path] = {
          value: before,
          sourceHash: sourceHash(after),
        };
      else
        (old.set ??= {})[path] =
          before === undefined ? null : safeClone(before);
    }
    const restoreSubtrees = (layer: BlockLocaleLayer, projected: Json) => {
      const roots = new Set<string>();
      for (const path of Object.keys(layer.set ?? {})) {
        const segments = path.split(".");
        const resolvedNext = withImpliedLocaleDefaults(next, target);
        while (segments.length > 1) {
          const parent = readPath(
            resolvedNext,
            segments.slice(0, -1).join("."),
          );
          if (
            isRecord(parent) ||
            (Array.isArray(parent) &&
              readPath(next, segments.join(".")) !== undefined)
          )
            break;
          segments.pop();
        }
        const root = segments.join(".");
        if (root !== path) roots.add(root);
      }
      for (const root of roots) {
        for (const kind of ["text", "set"] as const) {
          for (const path of Object.keys(layer[kind] ?? {}))
            if (path === root || path.startsWith(`${root}.`))
              delete layer[kind]![path];
        }
        const value = readPath(
          withImpliedLocaleDefaults(projected, target),
          root,
        );
        (layer.set ??= {})[root] =
          value === undefined ? null : safeClone(value);
      }
      if (layer.text && !Object.keys(layer.text).length) delete layer.text;
    };
    for (const layer of Object.values(layers)) {
      // A missing parent needs the whole prior projection, including inherited
      // siblings and all of this language's overrides and translated values.
      const projected = safeClone(target) as T & Json;
      for (const [path, value] of orderedSetEntries(layer.set))
        writePath(projected, path, value);
      for (const [path, entry] of Object.entries(layer.text ?? {}))
        if (readPath(target, path) !== undefined)
          writePath(projected, path, entry.value);
      for (const [path, entry] of Object.entries(layer.text ?? {})) {
        const after = readPath(next, path);
        if (typeof after !== "string") {
          (layer.set ??= {})[path] = entry.value;
          delete layer.text![path];
        } else {
          const before = readPath(target, path);
          if (
            typeof before === "string" &&
            entry.sourceHash === sourceHash(before)
          )
            entry.sourceHash = sourceHash(after);
        }
      }
      restoreSubtrees(layer, projected);
    }
    if (Object.keys(old).length) {
      restoreSubtrees(old, target as T & Json);
      layers[previous] = old;
    }
    if (Object.keys(layers).length) next.l10n = layers;
    return next;
  };
  const walk = (blocks: Block[]): Block[] =>
    blocks.map((block) => {
      // Captured paths travel with the operation; prior text entries still
      // identify custom text when the caller has no definitions.
      const textPaths =
        block.type === "custom"
          ? [
              ...new Set([
                ...(Object.hasOwn(customTextFields, block.id)
                  ? customTextFields[block.id]!
                  : []),
                ...Object.values(block.l10n ?? {}).flatMap((layer) =>
                  Object.keys(layer.text ?? {}),
                ),
              ]),
            ]
          : translatableFields(block);
      const next = rebase(
        block,
        (path) =>
          block.type === "custom"
            ? textPaths.includes(path)
            : isTranslatablePath(block.type, path),
        textPaths,
      );
      if (
        block.type === "custom" &&
        next.type === "custom" &&
        !deepEqual(block.fieldValues, next.fieldValues)
      )
        delete next.renderedHtml;
      if (next.type === "section") next.children = next.children.map(walk);
      else if (next.type === "wrapper") next.children = walk(next.children);
      return next;
    });
  const settings = rebase(
    content.settings,
    (path) => SETTINGS_TRANSLATABLE_FIELDS.includes(path),
    SETTINGS_TRANSLATABLE_FIELDS,
  );
  settings.locale = locale;
  settings.locales = content.settings.locales!.map((tag) =>
    tag === locale ? previous : tag,
  );
  return {
    schemaVersion: content.schemaVersion,
    blocks: walk(content.blocks),
    settings,
  };
}
