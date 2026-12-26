import { elementIdIssues } from "./element-ids";
import type { Block } from "./blocks";
import type { CustomBlockDefinition } from "./custom-blocks";
import { safeClone } from "./clone";
import {
  CURRENT_SCHEMA_VERSION,
  migrateBlocks,
  migrateTemplate,
  readSchemaVersion,
} from "./schema-version";
import { MIGRATION_STEPS, type MigrationStep } from "./migrations";
import { deepEqual } from "./deep-equal";
import {
  defaultLocaleOf,
  localeHiddenBlocks,
  rebaseDefaultLocale,
  isLocaleTag,
  isSafePath,
  isTranslatablePath,
  isStructuralLocalePath,
  readPath,
  pruneLocaleOrphans,
  withImpliedLocaleDefaults,
  pruneSettingsLocaleOrphans,
  SETTINGS_TRANSLATABLE_FIELDS,
  translatableFields,
  type BlockLocaleLayer,
  type LocalizedText,
  type SettingsLocaleLayer,
} from "./localization";
import type { TemplateContent, TemplateSettings } from "./template";

/** Where a block sits: the top level, a section column, or wrapper children. */
export type BlockParent =
  null | { sectionId: string; column: number } | { wrapperId: string };

const SECTION_WRAPPER_IN_WRAPPER =
  "Sections with a wrapper cannot be placed inside wrappers.";

/** Insert `block` into `parent`, after the sibling `after` (`null`: first). */
export interface AddBlockOperation {
  op: "addBlock";
  /**
   * A non-empty string `id` and a string `type`. A section brings columns of
   * blocks in `children`; a wrapper brings a flat child list.
   */
  block: Block;
  parent: BlockParent;
  after: string | null;
}

/**
 * Move a block to `parent`, after the sibling `after` (`null`: first). The
 * sibling list is the target container with the moved block taken out.
 */
export interface MoveBlockOperation {
  op: "moveBlock";
  blockId: string;
  parent: BlockParent;
  after: string | null;
  /**
   * The block's current position: its parent and its previous sibling. A key
   * left out counts as `null`.
   */
  expect?: { parent: BlockParent; after: string | null };
}

/** Delete a block and its descendants, if it is a section or wrapper. */
export interface DeleteBlockOperation {
  op: "deleteBlock";
  blockId: string;
  /** The whole current block, children included, compared exactly. */
  expect?: { block: Block };
}

/**
 * Replace top-level keys of a block (`set`, a `styles` object included) and
 * remove others (`unset`). `id`, `type`, `children` and `l10n` can't be touched, and
 * a section's `columns` can't be unset. On a section, `set.columns` resizes
 * `children` to the layout's column count.
 */
export interface UpdateBlockOperation {
  op: "updateBlock";
  blockId: string;
  set?: Record<string, unknown>;
  unset?: string[];
  /** Expected current values by key; `null` matches `null` or an absent key. */
  expect?: Record<string, unknown>;
  /**
   * `true` refuses the update (`precondition_failed`) when it would drop a
   * language's `text` or `set` entry that resolves now, such as the
   * translation of an item the update removes. `invertOperations` sets it, so
   * an undo can't prune a translation someone wrote after the edit it undoes.
   */
  expectNoPrune?: boolean;
}

/** Replace and remove top-level keys of `content.settings`. */
export interface UpdateSettingsOperation {
  op: "updateSettings";
  set?: Partial<TemplateSettings>;
  unset?: string[];
  /** Expected current values by key; `null` matches `null` or an absent key. */
  expect?: Record<string, unknown>;
  /** As on {@link UpdateBlockOperation}, for the settings' own language layers. */
  expectNoPrune?: boolean;
}

/**
 * Replace `blocks` and `settings` wholesale. An explicit older
 * `schemaVersion` is migrated; the resulting document is always current.
 * The engine checks only that `blocks` is an array,
 * `settings` an object, element ids contain no "." or "/", and a
 * `schemaVersion` is an integer from 0 to `CURRENT_SCHEMA_VERSION`.
 */
export interface SetContentOperation {
  op: "setContent";
  /** Without `schemaVersion`, payload migration starts at the batch version. */
  content: Omit<TemplateContent, "schemaVersion"> & { schemaVersion?: number };
}

export interface AddLocaleOperation {
  op: "addLocale";
  locale: string;
  /** Index in `settings.locales` to insert at; default the end. Undo uses it to restore order. */
  position?: number;
}

export interface RemoveLocaleOperation {
  op: "removeLocale";
  locale: string;
  /** Guard: the locale's block and settings layers must match exactly; absent means no layer. */
  expect?: {
    blocks: Record<string, BlockLocaleLayer>;
    settings?: SettingsLocaleLayer;
  };
}

export interface SetDefaultLocaleOperation {
  op: "setDefaultLocale";
  /** A language already in `settings.locales`. */
  locale: string;
  /**
   * Custom block ids mapped to their registered text/textarea
   * `fieldValues.<key>` paths. Paths must resolve to strings on existing custom
   * blocks; `__proto__`, `constructor` and `prototype` are forbidden map keys.
   * Captured in the operation so replay needs no field definitions;
   * omitted means only existing custom text entries identify text fields.
   */
  customTextFields?: Record<string, string[]>;
}

/**
 * Capture a default-language change with custom text paths from definitions. Pure.
 * Throws `invalid_operation` at index 0 if a captured custom block id is a
 * forbidden metadata key (`__proto__`, `constructor` or `prototype`).
 */
export function createSetDefaultLocaleOperation(
  content: TemplateContent,
  locale: string,
  definitions: readonly CustomBlockDefinition[] = [],
): SetDefaultLocaleOperation {
  const customTextFields = Object.fromEntries(
    blocksIn(content.blocks).flatMap((block) => {
      if (block.type !== "custom") return [];
      const paths = translatableFields(
        block as unknown as Block,
        definitions,
      ).filter((path) => typeof readPath(block, path) === "string");
      if (
        paths.length &&
        FORBIDDEN_CUSTOM_TEXT_FIELDS_KEYS.has(block.id as string)
      )
        fail("invalid_operation", 0, CUSTOM_TEXT_FIELDS_ERROR);
      return paths.length ? [[block.id as string, paths]] : [];
    }),
  );
  return {
    op: "setDefaultLocale",
    locale,
    ...(Object.keys(customTextFields).length ? { customTextFields } : {}),
  };
}

export interface LocaleLayerExpect {
  text?: Record<string, LocalizedText | null>;
  /** `null` matches an absent override. */
  set?: Record<string, unknown>;
  hidden?: boolean;
}

export interface UpdateBlockLocaleOperation {
  op: "updateBlockLocale";
  blockId: string;
  locale: string;
  text?: Record<string, LocalizedText>;
  set?: Record<string, unknown>;
  unset?: string[];
  hidden?: boolean;
  expect?: LocaleLayerExpect;
}

export interface UpdateSettingsLocaleOperation {
  op: "updateSettingsLocale";
  locale: string;
  text?: Record<string, LocalizedText>;
  set?: Record<string, unknown>;
  unset?: string[];
  expect?: Omit<LocaleLayerExpect, "hidden">;
}

/**
 * One change to a template, in the vocabulary the editor, the CLI's `edit`
 * command and collaboration backends share. Positions are
 * anchored to a sibling rather than an index, so an operation means the same
 * thing after someone else's change lands first.
 */
export type Operation =
  | AddBlockOperation
  | MoveBlockOperation
  | DeleteBlockOperation
  | UpdateBlockOperation
  | UpdateSettingsOperation
  | SetContentOperation
  | AddLocaleOperation
  | RemoveLocaleOperation
  | SetDefaultLocaleOperation
  | UpdateBlockLocaleOperation
  | UpdateSettingsLocaleOperation;

/** Why {@link applyOperations} refused a batch. */
export type OperationErrorCode =
  | "block_exists"
  | "block_missing"
  | "anchor_missing"
  | "precondition_failed"
  | "lock_held"
  | "locked_by_others"
  | "invalid_operation"
  | "schema_version_unsupported";

/**
 * A refused batch. `opIndex` is the 0-based index of the operation that
 * failed; nothing in the batch was applied. `blockId`, when set, is the block
 * the refusal is about: the locked block for `lock_held` and
 * `locked_by_others`, the clashing id for `block_exists`, the missing block or
 * section for `block_missing`, the missing anchor for `anchor_missing`.
 */
export class OperationError extends Error {
  readonly code: OperationErrorCode;
  readonly opIndex: number;
  readonly blockId?: string;

  constructor(
    code: OperationErrorCode,
    opIndex: number,
    message: string,
    blockId?: string,
  ) {
    super(message);
    this.name = "OperationError";
    this.code = code;
    this.opIndex = opIndex;
    if (blockId !== undefined) this.blockId = blockId;
  }
}

/** A lock as the engine sees it: which session holds which block. */
export interface OperationLock {
  blockId: string;
  sessionId: string;
  /** Absent or `null` holds the default language and structure. */
  locale?: string | null;
}

/**
 * Who is acting, and which blocks sessions hold. Omit it to apply with no
 * locks at all, which is how an editor applies a batch the server accepted.
 */
export interface OperationContext {
  /** Schema version in which this batch's payloads were written. */
  schemaVersion?: number;
  /** Unexpired locks only. */
  locks?: readonly OperationLock[];
  /** The acting session; `null` (headless) treats every lock as another's. */
  session?: string | null;
}

/**
 * The column count of a section layout. `"1"` → 1. `"3"` and `"1-2-1"` → 3.
 * `"4"` → 4. `"2"`, `"1-2"`, `"2-1"`, `"1-3"` and `"3-1"` → 2. Anything else
 * → 2. The section toolbar uses this rule.
 */
export function getColumnCount(layout: unknown): number {
  if (layout === "1") return 1;
  if (layout === "3" || layout === "1-2-1") return 3;
  if (layout === "4") return 4;
  return 2;
}

/**
 * Apply a batch to a copy of `content` and return the copy. All or nothing:
 * the first operation that can't apply throws an {@link OperationError}, and
 * `content` is untouched.
 *
 * `addLocale` and `removeLocale` manage language versions. `updateBlockLocale`
 * and `updateSettingsLocale` change their layers: unset, text, set, then hidden.
 * Empty localization members are pruned. Only `updateBlockLocale` checks
 * language locks; the membership and settings-layer operations ignore locks.
 * `setDefaultLocale` promotes a version to the base and checks every lock.
 *
 * Pass the writer's `schemaVersion` in `context` when applying a received
 * batch. Newer batches are refused. Older whole-block and whole-content
 * payloads migrate; partial patches to fields a migration step changed are
 * refused. Without the option, payloads are treated as current.
 * An older document is migrated on the returned copy before the batch runs.
 *
 * Each operation is checked in a fixed order, and the first failing check
 * decides the error:
 *
 * 1. its shape (`invalid_operation`), a section's `columns` in `unset` included;
 * 2. the blocks it names (`block_missing`, `block_exists`);
 * 3. locks (`lock_held`, `locked_by_others`);
 * 4. preconditions (`precondition_failed`);
 * 5. placement (`invalid_operation`): an illegal section or wrapper parent,
 *    a descendant cycle, or a block after itself;
 * 6. the target container (`block_missing`, `invalid_operation`);
 * 7. the anchor (`anchor_missing`);
 * 8. the change itself (`invalid_operation`): a layout that drops non-empty columns.
 */
export function applyOperations(
  content: TemplateContent,
  ops: readonly Operation[],
  context: OperationContext = {},
): TemplateContent {
  const schemaVersion = batchSchemaVersion(context);
  const current = prepareOperationsContent(content);
  applyPreparedOperationsInPlace(current, ops, context, schemaVersion);
  return current;
}

/** Copy a document into the shape operations run against. */
export function prepareOperationsContent(
  content: TemplateContent,
): TemplateContent {
  const draft = safeClone(content);
  return readSchemaVersion(draft.schemaVersion) < CURRENT_SCHEMA_VERSION
    ? migrateTemplate(draft).content
    : draft;
}

/**
 * {@link applyOperations} without the copy: `content` itself changes, and an
 * older document is migrated and stamped current first. When an operation
 * throws, the ones before it have already applied, so use this only on a
 * draft you can throw away, or with operations known to apply.
 */
export function applyOperationsInPlace(
  content: TemplateContent,
  ops: readonly Operation[],
  context: OperationContext = {},
): void {
  const schemaVersion = batchSchemaVersion(context);
  if (readSchemaVersion(content.schemaVersion) < CURRENT_SCHEMA_VERSION) {
    reconcilePreparedValue(content, prepareOperationsContent(content));
  }
  applyPreparedOperationsInPlace(content, ops, context, schemaVersion);
}

/** Copy migration changes into the supplied tree, retaining unchanged references. */
function reconcilePreparedValue(current: unknown, prepared: unknown): unknown {
  if (Array.isArray(current) && Array.isArray(prepared)) {
    for (let index = 0; index < prepared.length; index++) {
      const value = reconcilePreparedValue(current[index], prepared[index]);
      if (value !== current[index]) current[index] = value;
    }
    if (current.length !== prepared.length) current.length = prepared.length;
    return current;
  }
  if (isRecord(current) && isRecord(prepared)) {
    for (const key of Object.keys(current)) {
      if (!Object.hasOwn(prepared, key)) delete current[key];
    }
    for (const [key, next] of Object.entries(prepared)) {
      const value = reconcilePreparedValue(current[key], next);
      if (value !== current[key]) current[key] = value;
    }
    return current;
  }
  return prepared;
}

function batchSchemaVersion(context: OperationContext): number {
  const schemaVersion =
    context.schemaVersion === undefined
      ? CURRENT_SCHEMA_VERSION
      : context.schemaVersion;
  if (
    !Number.isInteger(schemaVersion) ||
    schemaVersion < 0 ||
    schemaVersion > CURRENT_SCHEMA_VERSION
  ) {
    fail(
      "schema_version_unsupported",
      0,
      `Batch schemaVersion ${schemaVersion} is unsupported; this SDK reads up to ${CURRENT_SCHEMA_VERSION}.`,
    );
  }
  return schemaVersion;
}

function applyPreparedOperationsInPlace(
  content: TemplateContent,
  ops: readonly Operation[],
  context: OperationContext,
  schemaVersion: number,
): void {
  const engine: EngineContext = {
    schemaVersion,
    locks: context.locks ?? [],
    session: context.session ?? null,
  };
  ops.forEach((op, index) => applyOne(content, op, index, engine));
}

// ---------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------

interface EngineContext {
  schemaVersion: number;
  locks: readonly OperationLock[];
  session: string | null;
}

type Json = Record<string, unknown>;

interface Location {
  block: Json;
  /** The list the block sits in, changed in place. */
  list: unknown[];
  index: number;
  parent: BlockParent;
}

const IMMUTABLE_KEYS: ReadonlySet<string> = new Set([
  "id",
  "type",
  "children",
  "l10n",
]);
/** A language layer may not override these: every language shares them. */
const BLOCK_LOCALE_IMMUTABLE_KEYS: ReadonlySet<string> = new Set([
  ...IMMUTABLE_KEYS,
  "mobile",
]);
const SETTINGS_IMMUTABLE_KEYS: ReadonlySet<string> = new Set([
  "locales",
  "l10n",
]);
const SETTINGS_LOCALE_IMMUTABLE_KEYS: ReadonlySet<string> = new Set([
  "locale",
  "locales",
  "l10n",
]);
const FORBIDDEN_CUSTOM_TEXT_FIELDS_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);
const CUSTOM_TEXT_FIELDS_ERROR =
  "customTextFields must map existing custom block ids to lists of string fieldValues paths.";

function fail(
  code: OperationErrorCode,
  index: number,
  message: string,
  blockId?: string,
): never {
  throw new OperationError(code, index, message, blockId);
}

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSection(block: Json): boolean {
  return block.type === "section";
}

/** The top-level blocks, read only: anything but a list reads as none. */
function topLevelOf(content: TemplateContent): unknown[] {
  return Array.isArray(content.blocks) ? content.blocks : [];
}

/** A section's columns, read only: anything but a list reads as empty. */
function columnsOf(section: Json): unknown[][] {
  const children = section.children;
  if (!Array.isArray(children)) return [];
  return children.map((column) => (Array.isArray(column) ? column : []));
}

/** Locations in document order, including children of wrappers and sections. */
function* walkLocations(
  list: unknown[],
  parent: BlockParent,
): Generator<Location> {
  for (let index = 0; index < list.length; index++) {
    const block = list[index];
    if (!isRecord(block)) continue;
    yield { block, list, index, parent };
    if (typeof block.id !== "string") continue;
    if (isSection(block)) {
      for (const [column, children] of columnsOf(block).entries()) {
        yield* walkLocations(children, { sectionId: block.id, column });
      }
    } else if (block.type === "wrapper" && Array.isArray(block.children)) {
      yield* walkLocations(block.children, { wrapperId: block.id });
    }
  }
}

function locate(content: TemplateContent, blockId: string): Location | null {
  for (const location of walkLocations(topLevelOf(content), null)) {
    if (location.block.id === blockId) return location;
  }
  return null;
}

/** A block's id and every descendant id, in document order. */
export function blockIdsOf(block: unknown): string[] {
  if (!isRecord(block)) return [];
  const ids = typeof block.id === "string" ? [block.id] : [];
  // One push per id: spreading a wide container's ids into push() passes them
  // as arguments and throws past the engine's argument limit.
  if (isSection(block)) {
    for (const column of columnsOf(block))
      for (const id of idsIn(column)) ids.push(id);
  } else if (block.type === "wrapper" && Array.isArray(block.children)) {
    for (const id of idsIn(block.children)) ids.push(id);
  }
  return ids;
}

function idsIn(blocks: readonly unknown[]): string[] {
  return blocks.flatMap(blockIdsOf);
}

// --- 1. Shape ----------------------------------------------------------------

function readBlockId(op: Json, index: number): string {
  if (typeof op.blockId !== "string" || op.blockId === "") {
    return fail("invalid_operation", index, "blockId must be a block id.");
  }
  return op.blockId;
}

/** `parent` is required: a root, section column, or wrapper child list. */
function readParent(op: Json, index: number): BlockParent {
  const parent = op.parent;
  if (parent === null) return null;
  if (
    isRecord(parent) &&
    typeof parent.sectionId === "string" &&
    typeof parent.column === "number" &&
    Number.isInteger(parent.column)
  ) {
    return { sectionId: parent.sectionId, column: parent.column };
  }
  if (
    isRecord(parent) &&
    typeof parent.wrapperId === "string" &&
    parent.wrapperId !== "" &&
    !Object.hasOwn(parent, "sectionId") &&
    !Object.hasOwn(parent, "column")
  ) {
    return { wrapperId: parent.wrapperId };
  }
  return fail(
    "invalid_operation",
    index,
    'parent must be null, { "sectionId", "column" }, or { "wrapperId" }.',
  );
}

/** `after` is required: `null`, or a block id. */
function readAfter(op: Json, index: number): string | null {
  const after = op.after;
  if (after === null) return null;
  if (typeof after === "string" && after !== "") return after;
  return fail("invalid_operation", index, "after must be null or a block id.");
}

/** `expect`, or `null` when it is absent or `null`. */
function readExpect(op: Json, index: number): Json | null {
  const expect = op.expect;
  if (expect === undefined || expect === null) return null;
  if (isRecord(expect)) return expect;
  return fail("invalid_operation", index, "expect must be an object.");
}

/**
 * `expectNoPrune`; absent reads as `false`. `null` is refused like any other
 * non-boolean: reading it as `false` would skip the guard and prune.
 */
function readExpectNoPrune(op: Json, index: number): boolean {
  const value = op.expectNoPrune;
  if (value === undefined) return false;
  if (typeof value === "boolean") return value;
  return fail("invalid_operation", index, "expectNoPrune must be a boolean.");
}

/**
 * `set` and `unset`, either absent or `null`, but not both empty. A key that
 * holds `undefined` isn't set: JSON drops it on the way to a server.
 */
function readChanges(
  op: Json,
  index: number,
  immutable: ReadonlySet<string>,
): { set: Json; unset: string[] } {
  const set = op.set ?? null;
  const unset = op.unset ?? [];
  if (
    (set !== null && !isRecord(set)) ||
    !Array.isArray(unset) ||
    !unset.every((key) => typeof key === "string")
  ) {
    fail(
      "invalid_operation",
      index,
      "set must be an object and unset a list of keys.",
    );
  }
  const values = set === null ? {} : set;
  const keys = Object.keys(values).filter((key) => values[key] !== undefined);
  if (keys.length === 0 && unset.length === 0) {
    fail("invalid_operation", index, "Set or unset at least one key.");
  }
  for (const key of [...keys, ...unset]) {
    if (immutable.has(key)) {
      fail("invalid_operation", index, `"${key}" can't be set or unset.`);
    }
  }
  const clash = unset.find((key) => keys.includes(key));
  if (clash !== undefined) {
    fail("invalid_operation", index, `"${clash}" is both set and unset.`);
  }
  return {
    set: Object.fromEntries(keys.map((key) => [key, values[key]])),
    unset: unset as string[],
  };
}

/**
 * A new block: a non-empty string id and a string type. A section has a list
 * of columns, each a list of such blocks, and sits only at the top level, so
 * no section goes into a column.
 */
function assertNewBlock(
  block: unknown,
  index: number,
  placement: "root" | "column" | "wrapper",
): asserts block is Json {
  if (
    !isRecord(block) ||
    typeof block.id !== "string" ||
    block.id === "" ||
    typeof block.type !== "string"
  ) {
    fail(
      "invalid_operation",
      index,
      "A block needs a non-empty string id and a string type.",
    );
  }
  if (block.type === "wrapper") {
    if (placement !== "root") {
      fail(
        "invalid_operation",
        index,
        placement === "column"
          ? "Wrappers can only be placed at the top level."
          : "Wrappers cannot be placed inside wrappers.",
      );
    }
    if (!Array.isArray(block.children)) {
      fail(
        "invalid_operation",
        index,
        "A wrapper needs children: a list of blocks.",
      );
    }
    for (const child of block.children) assertNewBlock(child, index, "wrapper");
    return;
  }
  if (!isSection(block)) return;
  if (placement === "column") {
    fail(
      "invalid_operation",
      index,
      "Sections can only be placed at the top level.",
    );
  }
  if (placement === "wrapper" && block.wrapper) {
    fail("invalid_operation", index, SECTION_WRAPPER_IN_WRAPPER);
  }
  const columns = block.children;
  if (
    !Array.isArray(columns) ||
    !columns.every((column) => Array.isArray(column))
  ) {
    fail(
      "invalid_operation",
      index,
      "A section needs children: a list of columns, each a list of blocks.",
    );
  }
  for (const column of columns as unknown[][]) {
    for (const child of column) assertNewBlock(child, index, "column");
  }
}

// --- 3. Locks ----------------------------------------------------------------

function heldByOthers(engine: EngineContext, lock: OperationLock): boolean {
  return engine.session === null || lock.sessionId !== engine.session;
}

function assertUnlocked(
  engine: EngineContext,
  ids: readonly string[],
  index: number,
): void {
  const held = engine.locks.find(
    (lock) => ids.includes(lock.blockId) && heldByOthers(engine, lock),
  );
  if (held) {
    fail(
      "lock_held",
      index,
      `Block "${held.blockId}" is being edited in another session.`,
      held.blockId,
    );
  }
}

function assertUnlockedLocale(
  engine: EngineContext,
  blockId: string,
  locale: string,
  index: number,
): void {
  const held = engine.locks.find(
    (lock) =>
      heldByOthers(engine, lock) &&
      lock.blockId === blockId &&
      ((lock.locale ?? null) === null || lock.locale === locale),
  );
  if (held) {
    fail(
      "lock_held",
      index,
      `Block "${blockId}" is being edited in another session.`,
      blockId,
    );
  }
}

// --- 4. Preconditions --------------------------------------------------------

/**
 * Each `expect` key against the current value, where an absent key reads as
 * `null`: an expected `null` matches `null` or absent. Values compare with
 * {@link deepEqual}.
 */
function assertExpected(
  target: Json,
  expect: Json,
  index: number,
  blockId?: string,
): void {
  for (const [key, expected] of Object.entries(expect)) {
    if (expected === undefined) continue;
    const current =
      Object.hasOwn(target, key) && target[key] !== undefined
        ? target[key]
        : null;
    if (!deepEqual(current, expected)) {
      fail(
        "precondition_failed",
        index,
        blockId === undefined
          ? `Setting "${key}" has changed since.`
          : `"${key}" of block "${blockId}" has changed since.`,
        blockId,
      );
    }
  }
}

/**
 * Refuse a change that drops a language entry that resolves now: one the
 * current layers keep after pruning and `next`'s layers lose. Entries that
 * already resolve to nothing are pruned either way and don't count.
 */
function assertNothingPruned(
  current: Json,
  next: Json,
  prune: (target: Json) => { l10n?: Record<string, BlockLocaleLayer> },
  index: number,
  blockId?: string,
): void {
  const kept = prune(current).l10n ?? {};
  const after = prune(next).l10n ?? {};
  for (const [locale, layer] of Object.entries(kept)) {
    for (const kind of ["text", "set"] as const) {
      for (const path of Object.keys(layer[kind] ?? {})) {
        if (Object.hasOwn(after[locale]?.[kind] ?? {}, path)) continue;
        fail(
          "precondition_failed",
          index,
          `Locale path "${path}" of "${locale}" would be dropped.`,
          blockId,
        );
      }
    }
  }
}

// --- 6 and 7. Container and anchor --------------------------------------------

/** The list a block goes into, changed in place. */
function container(
  content: TemplateContent,
  parent: BlockParent,
  index: number,
): unknown[] {
  if (parent === null) {
    if (!Array.isArray(content.blocks)) content.blocks = [];
    return content.blocks;
  }
  if ("wrapperId" in parent) {
    const found = locate(content, parent.wrapperId);
    if (!found) {
      return fail(
        "block_missing",
        index,
        `No wrapper with id "${parent.wrapperId}".`,
        parent.wrapperId,
      );
    }
    if (found.block.type !== "wrapper") {
      return fail(
        "invalid_operation",
        index,
        `Block "${parent.wrapperId}" isn't a wrapper.`,
      );
    }
    if (!Array.isArray(found.block.children)) {
      return fail(
        "invalid_operation",
        index,
        `Wrapper "${parent.wrapperId}" has no children list.`,
      );
    }
    return found.block.children;
  }
  const found = locate(content, parent.sectionId);
  if (!found) {
    return fail(
      "block_missing",
      index,
      `No section with id "${parent.sectionId}".`,
      parent.sectionId,
    );
  }
  if (!isSection(found.block)) {
    return fail(
      "invalid_operation",
      index,
      `Block "${parent.sectionId}" isn't a section.`,
    );
  }
  const children = found.block.children;
  if (
    !Array.isArray(children) ||
    parent.column < 0 ||
    parent.column >= children.length
  ) {
    return fail(
      "invalid_operation",
      index,
      `Section "${parent.sectionId}" has no column ${parent.column}.`,
    );
  }
  if (!Array.isArray(children[parent.column])) children[parent.column] = [];
  return children[parent.column] as unknown[];
}

function insertionIndex(
  list: readonly unknown[],
  after: string | null,
  index: number,
): number {
  if (after === null) return 0;
  const position = list.findIndex(
    (sibling) => isRecord(sibling) && sibling.id === after,
  );
  if (position === -1) {
    return fail(
      "anchor_missing",
      index,
      `No block "${after}" in the target container.`,
      after,
    );
  }
  return position + 1;
}

// --- 8. The change -----------------------------------------------------------

/** Grow with empty columns, or drop trailing columns that are already empty. */
function resizeColumns(
  section: Json,
  layout: unknown,
  index: number,
  blockId: string,
): void {
  const count = getColumnCount(layout);
  const columns: unknown[] = Array.isArray(section.children)
    ? section.children
    : [];
  for (let column = count; column < columns.length; column++) {
    const removed = columns[column];
    if (Array.isArray(removed) && removed.length > 0) {
      fail(
        "invalid_operation",
        index,
        `Column ${column} of section "${blockId}" still holds blocks, so the layout can't drop it.`,
      );
    }
  }
  const next = columns.slice(0, count);
  while (next.length < count) next.push([]);
  section.children = next;
}

/**
 * Set and unset top-level keys; a set value is a copy.
 *
 * Writes go through assignment and `delete`, never `Object.defineProperty`:
 * the editor applies remote batches in place to its reactive content, and a
 * Vue reactive proxy has no `defineProperty` trap, so a defined key changes
 * the object without re-rendering the block. `__proto__` is the one key that
 * needs `defineProperty`, because assigning it would replace the prototype.
 */
function change(target: Json, set: Json, unset: readonly string[]): void {
  for (const [key, value] of Object.entries(set)) {
    if (key === "__proto__") {
      Object.defineProperty(target, key, {
        value: safeClone(value),
        writable: true,
        enumerable: true,
        configurable: true,
      });
    } else {
      target[key] = safeClone(value);
    }
  }
  for (const key of unset) delete target[key];
}

/** Each element id containing "." or "/", with the id of the block that holds it. */
function dottedElementIds(
  content: TemplateContent,
): { id: string; blockId: string | undefined }[] {
  return elementIdIssues(content).map((issue) => {
    const blockPath = issue.path.replace(/\.(items|icons|rows)\[.*$/, "");
    const block = blockPath
      .replace(/\[(\d+)\]/g, ".$1")
      .split(".")
      .reduce<unknown>((value, key) => (value as Json)[key], content) as Json;
    return {
      id: issue.id,
      blockId: typeof block.id === "string" ? block.id : undefined,
    };
  });
}

/**
 * Refuse an element id containing "." or "/" anywhere in `content`: such an id
 * can't key a language path, so no operation may write one.
 */
function assertElementIds(content: TemplateContent, index: number): void {
  const [issue] = dottedElementIds(content);
  if (!issue) return;
  fail(
    "invalid_operation",
    index,
    `Element id "${issue.id}" must not contain "." or "/".`,
    issue.blockId,
  );
}

// --- The operations ----------------------------------------------------------

/**
 * Whether a later migration step refuses an older batch's patch of `block`.
 * Each of `paths` (top-level keys or language paths) is judged against the
 * block it reaches: a language path through a wrapper's `children`
 * (`children.cd1.backgroundColor`) names a field of that child. A step that
 * names a type's changed fields (`blockFields`) refuses only a path that
 * starts at one of them. A step that names a type alone refuses the patch
 * when the type is the block's own and `wholeType` holds, and any path that
 * reaches a child of that type. A path to a child the wrapper doesn't hold
 * can't be judged by its type, so it is refused when the step changes that
 * field name on any type, or changes some type whole.
 */
function olderPatchRefused(
  steps: readonly MigrationStep[],
  block: Json,
  wholeType: boolean,
  paths: readonly string[],
): boolean {
  const own = String(block.type);
  const targets = paths.map((path) => pathTarget(block, path));
  return steps.some((step) => {
    if (step.blockTypes.includes(own) && !fieldsOf(step, own) && wholeType) {
      return true;
    }
    return targets.some(({ type, field, child }) => {
      if (type === null) {
        return step.blockTypes.some((stepType) => {
          const fields = fieldsOf(step, stepType);
          return fields ? fields.includes(field) : true;
        });
      }
      if (!step.blockTypes.includes(type)) return false;
      const fields = fieldsOf(step, type);
      return fields ? fields.includes(field) : child;
    });
  });
}

function fieldsOf(step: MigrationStep, type: string): readonly string[] | null {
  return step.blockFields && Object.hasOwn(step.blockFields, type)
    ? step.blockFields[type]
    : null;
}

/**
 * The block `path` names a field of, starting from `block`. Only a wrapper
 * holds child blocks a language path can reach: `children.<id>` at the
 * path's start, or right after a child reached that way, found by `id`.
 * Every other path, `fieldValues.children…` included, is a field of the
 * block it starts on. `field` is the path's first segment below the block
 * reached, `child` whether that block is a descendant, and `type` is `null`
 * for a child the wrapper doesn't hold.
 */
function pathTarget(
  block: Json,
  path: string,
): { type: string | null; field: string; child: boolean } {
  const segments = path.split(".");
  let target = block;
  let start = 0;
  while (
    target.type === "wrapper" &&
    segments[start] === "children" &&
    start + 2 < segments.length
  ) {
    const id = segments[start + 1];
    const next = Array.isArray(target.children)
      ? target.children.find((item) => isRecord(item) && item.id === id)
      : undefined;
    if (!isRecord(next)) {
      return { type: null, field: segments[start + 2], child: true };
    }
    target = next;
    start += 2;
  }
  return {
    type: String(target.type),
    field: segments[start],
    child: target !== block,
  };
}

function keysOf(value: unknown): string[] {
  return isRecord(value) ? Object.keys(value) : [];
}

function stringsOf(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function applyOne(
  content: TemplateContent,
  raw: Operation,
  index: number,
  engine: EngineContext,
): void {
  const op: unknown = raw;
  if (!isRecord(op) || typeof op.op !== "string") {
    fail(
      "invalid_operation",
      index,
      'Each operation must be an object with an "op".',
    );
  }
  const steps = MIGRATION_STEPS.slice(engine.schemaVersion);
  if (steps.length) {
    if (op.op === "updateBlock" || op.op === "updateBlockLocale") {
      const location =
        typeof op.blockId === "string" ? locate(content, op.blockId) : null;
      if (
        location &&
        olderPatchRefused(
          steps,
          location.block as unknown as Json,
          op.op === "updateBlockLocale" || op.set !== undefined,
          op.op === "updateBlock"
            ? [...keysOf(op.set), ...stringsOf(op.unset), ...keysOf(op.expect)]
            : [
                ...keysOf(op.text),
                ...keysOf(op.set),
                ...stringsOf(op.unset),
                ...(isRecord(op.expect)
                  ? [...keysOf(op.expect.text), ...keysOf(op.expect.set)]
                  : []),
              ],
        )
      ) {
        fail(
          "schema_version_unsupported",
          index,
          `An older batch cannot patch ${String(location.block.type)} block ${op.blockId}.`,
          op.blockId as string,
        );
      }
    }
    if (
      op.op === "removeLocale" &&
      isRecord(op.expect) &&
      isRecord(op.expect.blocks)
    ) {
      for (const blockId of Object.keys(op.expect.blocks)) {
        const location = locate(content, blockId);
        const layer = op.expect.blocks[blockId];
        if (
          location &&
          olderPatchRefused(
            steps,
            location.block as unknown as Json,
            true,
            isRecord(layer)
              ? [...keysOf(layer.text), ...keysOf(layer.set)]
              : [],
          )
        ) {
          fail(
            "schema_version_unsupported",
            index,
            `An older batch cannot compare the locale guard for ${String(location.block.type)} block ${blockId}. Rebuild the guard from current content.`,
            blockId,
          );
        }
      }
    }
    if (
      (op.op === "updateSettings" || op.op === "updateSettingsLocale") &&
      steps.some((step) => step.settings)
    ) {
      fail(
        "schema_version_unsupported",
        index,
        "An older batch cannot patch settings.",
      );
    }
  }
  switch (op.op) {
    case "addBlock":
      return addBlock(
        content,
        engine.schemaVersion === CURRENT_SCHEMA_VERSION
          ? op
          : {
              ...op,
              block: migrateBlocks([op.block], engine.schemaVersion)[0],
            },
        index,
      );
    case "moveBlock":
      return moveBlock(content, op, index, engine);
    case "deleteBlock":
      return deleteBlock(content, op, index, engine);
    case "updateBlock":
      return updateBlock(content, op, index, engine);
    case "updateSettings":
      return updateSettings(content, op, index);
    case "setContent":
      if (!isRecord(op.content) || !Array.isArray(op.content.blocks))
        return setContent(content, op, index, engine);
      {
        const explicit = op.content.schemaVersion !== undefined;
        const from = explicit ? op.content.schemaVersion : engine.schemaVersion;
        if (
          typeof from !== "number" ||
          !Number.isInteger(from) ||
          from < 0 ||
          from > CURRENT_SCHEMA_VERSION
        ) {
          if (engine.schemaVersion === CURRENT_SCHEMA_VERSION)
            return setContent(content, op, index, engine);
          fail(
            "schema_version_unsupported",
            index,
            `Content schemaVersion ${String(from)} is unsupported.`,
          );
        }
        const replacement =
          from < CURRENT_SCHEMA_VERSION
            ? ({
                ...migrateTemplate({ ...op.content, schemaVersion: from })
                  .content,
              } as Record<string, unknown>)
            : op.content;
        if (!explicit && from < CURRENT_SCHEMA_VERSION)
          delete replacement.schemaVersion;
        return setContent(
          content,
          { ...op, content: replacement },
          index,
          engine,
        );
      }
    case "setDefaultLocale":
      return setDefaultLocale(content, op, index, engine);
    case "addLocale":
      return addLocale(content, op, index);
    case "removeLocale":
      return removeLocale(content, op, index);
    case "updateBlockLocale":
      return updateBlockLocale(content, op, index, engine);
    case "updateSettingsLocale":
      return updateSettingsLocale(content, op, index);
    default:
      fail("invalid_operation", index, `Unknown operation "${op.op}".`);
  }
}

function addBlock(content: TemplateContent, op: Json, index: number): void {
  const parent = readParent(op, index);
  const after = readAfter(op, index);
  const block = op.block;
  assertNewBlock(
    block,
    index,
    parent === null ? "root" : "wrapperId" in parent ? "wrapper" : "column",
  );
  assertElementIds(
    {
      schemaVersion: content.schemaVersion,
      blocks: [block as unknown as Block],
      settings: content.settings,
    },
    index,
  );

  const existing = new Set(idsIn(topLevelOf(content)));
  const seen = new Set<string>();
  for (const id of blockIdsOf(block)) {
    if (existing.has(id) || seen.has(id)) {
      fail(
        "block_exists",
        index,
        `A block with id "${id}" already exists.`,
        id,
      );
    }
    seen.add(id);
  }

  const list = container(content, parent, index);
  const position = insertionIndex(list, after, index);
  assertSlotPlacement(content, block, parent, index, true);
  list.splice(position, 0, safeClone(block));
}

function moveBlock(
  content: TemplateContent,
  op: Json,
  index: number,
  engine: EngineContext,
): void {
  const blockId = readBlockId(op, index);
  const parent = readParent(op, index);
  const after = readAfter(op, index);
  const expect = readExpect(op, index);
  const expectedParent =
    expect && expect.parent !== undefined
      ? readParent({ parent: expect.parent }, index)
      : null;

  const location = locate(content, blockId);
  if (!location) {
    return fail(
      "block_missing",
      index,
      `No block with id "${blockId}".`,
      blockId,
    );
  }
  assertUnlocked(engine, blockIdsOf(location.block), index);
  if (expect) {
    const previous =
      location.index > 0 ? location.list[location.index - 1] : null;
    const currentAfter = isRecord(previous) ? (previous.id ?? null) : null;
    if (
      !deepEqual(location.parent, expectedParent) ||
      !deepEqual(currentAfter, expect.after ?? null)
    ) {
      fail(
        "precondition_failed",
        index,
        `Block "${blockId}" has moved since.`,
        blockId,
      );
    }
  }
  if (
    parent !== null &&
    ("wrapperId" in parent ? parent.wrapperId : parent.sectionId) === blockId
  ) {
    fail(
      "invalid_operation",
      index,
      "A block cannot be moved into itself or its descendants.",
    );
  }
  if (
    parent !== null &&
    blockIdsOf(location.block).includes(
      "wrapperId" in parent ? parent.wrapperId : parent.sectionId,
    )
  ) {
    fail(
      "invalid_operation",
      index,
      "A block cannot be moved into itself or its descendants.",
    );
  }
  if (isSection(location.block) && parent !== null && "sectionId" in parent) {
    fail(
      "invalid_operation",
      index,
      "Sections can only be placed at the top level.",
    );
  }
  if (
    isSection(location.block) &&
    location.block.wrapper &&
    parent !== null &&
    "wrapperId" in parent
  ) {
    fail("invalid_operation", index, SECTION_WRAPPER_IN_WRAPPER);
  }
  if (location.block.type === "wrapper" && parent !== null) {
    fail(
      "invalid_operation",
      index,
      "wrapperId" in parent
        ? "Wrappers cannot be placed inside wrappers."
        : "Wrappers can only be placed at the top level.",
    );
  }
  if (after === blockId) {
    fail("invalid_operation", index, "A block can't be placed after itself.");
  }

  // The target is resolved before the block leaves its place, so a missing or
  // wrong parent is reported as such. It is a live list: when it is also the
  // block's own list, the anchor is looked up without the moved block.
  const target = container(content, parent, index);
  // The anchor, then the change, are checked before anything moves.
  insertionIndex(
    target.filter((sibling) => sibling !== location.block),
    after,
    index,
  );
  assertSlotPlacement(content, location.block, parent, index, false);
  location.list.splice(location.index, 1);
  target.splice(insertionIndex(target, after, index), 0, location.block);
}

function deleteBlock(
  content: TemplateContent,
  op: Json,
  index: number,
  engine: EngineContext,
): void {
  const blockId = readBlockId(op, index);
  const expect = readExpect(op, index);

  const location = locate(content, blockId);
  if (!location) {
    return fail(
      "block_missing",
      index,
      `No block with id "${blockId}".`,
      blockId,
    );
  }
  assertUnlocked(engine, blockIdsOf(location.block), index);
  const expectedBlock =
    expect &&
    expect.block !== undefined &&
    engine.schemaVersion < CURRENT_SCHEMA_VERSION
      ? migrateBlocks([expect.block], engine.schemaVersion)[0]
      : expect?.block;
  if (expect && !deepEqual(location.block, expectedBlock ?? null)) {
    fail(
      "precondition_failed",
      index,
      `Block "${blockId}" has changed since.`,
      blockId,
    );
  }
  location.list.splice(location.index, 1);
}

function updateBlock(
  content: TemplateContent,
  op: Json,
  index: number,
  engine: EngineContext,
): void {
  const blockId = readBlockId(op, index);
  const { set, unset } = readChanges(op, index, IMMUTABLE_KEYS);
  const expect = readExpect(op, index);
  const expectNoPrune = readExpectNoPrune(op, index);

  const location = locate(content, blockId);
  if (!location) {
    return fail(
      "block_missing",
      index,
      `No block with id "${blockId}".`,
      blockId,
    );
  }
  const block = location.block;
  const section = isSection(block);
  // Shape, but only knowable once the block is found: a section keeps its layout.
  if (section && unset.includes("columns")) {
    fail(
      "invalid_operation",
      index,
      "A section's columns can't be unset; set another layout instead.",
    );
  }
  assertUnlocked(engine, [blockId], index);
  if (expect) assertExpected(block, expect, index, blockId);
  const next = { ...block };
  change(next, set, unset);
  if (expectNoPrune)
    assertNothingPruned(
      block,
      next,
      (target) => pruneLocaleOrphans(target as unknown as Block),
      index,
      blockId,
    );
  if (
    section &&
    location.parent !== null &&
    "wrapperId" in location.parent &&
    set.wrapper
  ) {
    fail("invalid_operation", index, SECTION_WRAPPER_IN_WRAPPER);
  }
  assertElementIds(
    {
      schemaVersion: content.schemaVersion,
      blocks: [next as unknown as Block],
      settings: content.settings,
    },
    index,
  );
  if (section && Object.hasOwn(set, "columns")) {
    resizeColumns(block, set.columns, index, blockId);
  }
  change(block, set, unset);
  const pruned = pruneLocaleOrphans(block as unknown as Block);
  if (!deepEqual(block.l10n, pruned.l10n)) {
    if (pruned.l10n) block.l10n = pruned.l10n;
    else delete block.l10n;
  }
  if (
    (section || block.type === "wrapper") &&
    !deepEqual(block.children, (pruned as unknown as Json).children)
  )
    block.children = (pruned as unknown as Json).children;
}

function updateSettings(
  content: TemplateContent,
  op: Json,
  index: number,
): void {
  const { set, unset } = readChanges(op, index, SETTINGS_IMMUTABLE_KEYS);
  const expect = readExpect(op, index);
  const expectNoPrune = readExpectNoPrune(op, index);
  if (
    content.settings?.locales?.length &&
    (Object.hasOwn(set, "locale") || unset.includes("locale"))
  ) {
    fail(
      "invalid_operation",
      index,
      "The default locale can't change while language versions exist.",
    );
  }
  if (!isRecord(content.settings)) {
    content.settings = {} as TemplateSettings;
  }
  const settings = content.settings as unknown as Json;
  if (expect) assertExpected(settings, expect, index);
  if (expectNoPrune) {
    const next = { ...settings };
    change(next, set, unset);
    assertNothingPruned(
      settings,
      next,
      (target) =>
        pruneSettingsLocaleOrphans(target as unknown as TemplateSettings),
      index,
    );
  }
  change(settings, set, unset);
  const pruned = pruneSettingsLocaleOrphans(content.settings);
  if (!deepEqual(settings.l10n, pruned.l10n)) {
    if (pruned.l10n) settings.l10n = pruned.l10n;
    else delete settings.l10n;
  }
}

function readLocale(op: Json, index: number): string {
  const locale = op.locale;
  // A language tag can't be a prototype key; the explicit check keeps one out
  // of every layer map whatever isLocaleTag accepts.
  if (
    !isLocaleTag(locale) ||
    locale === "__proto__" ||
    locale === "constructor" ||
    locale === "prototype"
  ) {
    fail("invalid_operation", index, "locale must be a language tag.");
  }
  return locale;
}

function requireLocale(
  content: TemplateContent,
  op: Json,
  index: number,
): string {
  const locale = readLocale(op, index);
  if (!content.settings.locales?.includes(locale)) {
    fail(
      "invalid_operation",
      index,
      `Locale "${locale}" isn't in settings.locales.`,
    );
  }
  return locale;
}

function addLocale(content: TemplateContent, op: Json, index: number): void {
  const locale = readLocale(op, index);
  const locales = content.settings.locales ?? [];
  const folded = locale.toLowerCase();
  const position = op.position === undefined ? locales.length : op.position;
  if (
    defaultLocaleOf(content).toLowerCase() === folded ||
    locales.some((tag) => tag.toLowerCase() === folded) ||
    typeof position !== "number" ||
    !Number.isInteger(position) ||
    position < 0 ||
    position > locales.length
  ) {
    fail(
      "invalid_operation",
      index,
      "The locale already exists or its insertion position is invalid.",
    );
  }
  if (!content.settings.locales) content.settings.locales = [];
  content.settings.locales.splice(position, 0, locale);
}

function blocksIn(blocks: readonly unknown[]): Json[] {
  return blocks.flatMap((block) =>
    isRecord(block)
      ? [
          block,
          ...(isSection(block)
            ? columnsOf(block).flatMap(blocksIn)
            : block.type === "wrapper" && Array.isArray(block.children)
              ? blocksIn(block.children)
              : []),
        ]
      : [],
  );
}

function localeLayer(target: Json, locale: string): BlockLocaleLayer {
  const l10n = target.l10n;
  return isRecord(l10n) && isRecord(l10n[locale]) ? l10n[locale] : {};
}

function removeLocale(content: TemplateContent, op: Json, index: number): void {
  const locale = requireLocale(content, op, index);
  const expect = readExpect(op, index);
  if (
    expect &&
    (!isRecord(expect.blocks) ||
      (expect.settings !== undefined && !isRecord(expect.settings)))
  ) {
    fail(
      "invalid_operation",
      index,
      "expect needs a blocks object and an optional settings layer.",
    );
  }
  const settings = content.settings as unknown as Json;
  const blocks = blocksIn(topLevelOf(content));
  const layers = Object.fromEntries(
    blocks.flatMap((target) =>
      isRecord(target.l10n) && Object.hasOwn(target.l10n, locale)
        ? [[String(target.id), target.l10n[locale]]]
        : [],
    ),
  );
  if (
    expect &&
    (!deepEqual(layers, expect.blocks) ||
      !deepEqual(
        isRecord(settings.l10n) ? settings.l10n[locale] : undefined,
        expect.settings,
      ))
  ) {
    fail("precondition_failed", index, `Locale "${locale}" has changed since.`);
  }
  for (const target of [...blocks, settings]) {
    if (!isRecord(target.l10n)) continue;
    delete target.l10n[locale];
    if (Object.keys(target.l10n).length === 0) delete target.l10n;
  }
  content.settings.locales!.splice(
    content.settings.locales!.indexOf(locale),
    1,
  );
  if (content.settings.locales!.length === 0) delete content.settings.locales;
}

interface LocaleChanges {
  text: Record<string, LocalizedText>;
  set: Json;
  unset: string[];
  hidden?: boolean;
  expect: Json | null;
}

function readLocaleChanges(
  op: Json,
  index: number,
  settings: boolean,
): LocaleChanges {
  const validText = (value: unknown): boolean =>
    isRecord(value) &&
    Object.values(value).every(
      (entry) =>
        isRecord(entry) &&
        typeof entry.value === "string" &&
        typeof entry.sourceHash === "string",
    );
  if (
    (op.text !== undefined && !validText(op.text)) ||
    (op.set !== undefined &&
      (!isRecord(op.set) ||
        Object.values(op.set).some((value) => value === undefined))) ||
    (op.unset !== undefined &&
      (!Array.isArray(op.unset) ||
        !op.unset.every(
          (path) => typeof path === "string" && path !== "" && isSafePath(path),
        ))) ||
    (op.hidden !== undefined && (settings || typeof op.hidden !== "boolean")) ||
    !["text", "set", "unset", ...(settings ? [] : ["hidden"])].some(
      (key) => op[key] !== undefined,
    )
  ) {
    fail(
      "invalid_operation",
      index,
      "A locale update needs text, set, unset or a block's boolean hidden.",
    );
  }
  const expect = readExpect(op, index);
  if (
    expect &&
    ((expect.text !== undefined && !isRecord(expect.text)) ||
      (expect.set !== undefined && !isRecord(expect.set)) ||
      (expect.hidden !== undefined &&
        (settings || typeof expect.hidden !== "boolean")))
  ) {
    fail("invalid_operation", index, "The locale layer expect is malformed.");
  }
  return {
    text: (op.text ?? {}) as Record<string, LocalizedText>,
    set: (op.set ?? {}) as Json,
    unset: (op.unset ?? []) as string[],
    hidden: op.hidden as boolean | undefined,
    expect,
  };
}

function assertLocalePaths(
  target: Json,
  changes: LocaleChanges,
  index: number,
  settings: boolean,
): void {
  for (const path of Object.keys(changes.text)) {
    if (
      !isSafePath(path) ||
      !(settings
        ? SETTINGS_TRANSLATABLE_FIELDS.includes(path)
        : isTranslatablePath(String(target.type), path)) ||
      readPath(target, path) === undefined
    ) {
      fail(
        "invalid_operation",
        index,
        `Text path "${path}" isn't translatable or doesn't resolve.`,
      );
    }
  }
  for (const path of Object.keys(changes.set)) {
    const segments = path.split(".");
    const immutable = settings
      ? SETTINGS_LOCALE_IMMUTABLE_KEYS
      : BLOCK_LOCALE_IMMUTABLE_KEYS;
    const parent =
      segments.length === 1
        ? target
        : readPath(
            withImpliedLocaleDefaults(target),
            segments.slice(0, -1).join("."),
          );
    if (
      !isSafePath(path) ||
      immutable.has(segments[0]) ||
      (!settings &&
        isStructuralLocalePath(
          target as unknown as Block,
          path,
          changes.set[path],
        )) ||
      (readPath(target, path) === undefined && !isRecord(parent))
    ) {
      fail(
        "invalid_operation",
        index,
        `Override path "${path}" is immutable or doesn't resolve.`,
      );
    }
  }
}

function assertLocaleExpected(
  layer: BlockLocaleLayer,
  expect: Json | null,
  index: number,
  blockId?: string,
): void {
  if (!expect) return;
  for (const kind of ["text", "set"] as const) {
    for (const [path, expected] of Object.entries(
      (expect[kind] ?? {}) as Json,
    )) {
      if (!deepEqual(layer[kind]?.[path] ?? null, expected)) {
        fail(
          "precondition_failed",
          index,
          `Locale path "${path}" has changed since.`,
          blockId,
        );
      }
    }
  }
  if (
    expect.hidden !== undefined &&
    !deepEqual(layer.hidden === true, expect.hidden)
  ) {
    fail(
      "precondition_failed",
      index,
      "The locale's hidden state has changed since.",
      blockId,
    );
  }
}

function changeLocale(
  target: Json,
  locale: string,
  changes: LocaleChanges,
): void {
  if (!isRecord(target.l10n)) target.l10n = {};
  const l10n = target.l10n as Record<string, BlockLocaleLayer>;
  // An own layer or a fresh one, never an inherited value: read through a
  // prototype key, l10n[locale] would be Object.prototype, and every write
  // below would land on it. readLocale refuses those keys; this keeps the
  // writes safe on their own.
  const own = Object.prototype.hasOwnProperty.call(l10n, locale)
    ? l10n[locale]
    : undefined;
  const layer: BlockLocaleLayer = isRecord(own) ? own : {};
  if (layer !== own) l10n[locale] = layer;
  for (const path of changes.unset) {
    if (layer.text) delete layer.text[path];
    if (layer.set) delete layer.set[path];
  }
  for (const [path, value] of Object.entries(changes.text)) {
    if (!layer.text) layer.text = {};
    layer.text[path] = safeClone(value);
    if (layer.set) delete layer.set[path];
  }
  for (const [path, value] of Object.entries(changes.set)) {
    if (!layer.set) layer.set = {};
    layer.set[path] = safeClone(value);
    if (layer.text) delete layer.text[path];
  }
  if (changes.hidden === true) layer.hidden = true;
  else if (changes.hidden === false) delete layer.hidden;
  if (layer.text && Object.keys(layer.text).length === 0) delete layer.text;
  if (layer.set && Object.keys(layer.set).length === 0) delete layer.set;
  if (Object.keys(layer).length === 0) delete l10n[locale];
  if (Object.keys(l10n).length === 0) delete target.l10n;
}

/** True for a layout's slot block and for any block that contains it. */
function holdsSlot(block: unknown): boolean {
  if (!isRecord(block)) return false;
  if (block.type === "slot") return true;
  return (
    Array.isArray(block.children) &&
    block.children.some((child) =>
      Array.isArray(child) ? child.some(holdsSlot) : holdsSlot(child),
    )
  );
}

/** Whether any language's layer hides `block`. */
function hiddenInALanguage(block: unknown): boolean {
  return (
    isRecord(block) &&
    isRecord(block.l10n) &&
    Object.values(block.l10n).some(
      (layer) => isRecord(layer) && layer.hidden === true,
    )
  );
}

/** True when a language hides the slot inside `block`: it, or a block between them. */
function hidesSlot(block: unknown): boolean {
  if (!isRecord(block) || !holdsSlot(block)) return false;
  if (hiddenInALanguage(block)) return true;
  return (
    Array.isArray(block.children) &&
    block.children.some((child) =>
      Array.isArray(child) ? child.some(hidesSlot) : hidesSlot(child),
    )
  );
}

/**
 * Refuse placing `block` where a language would hide the slot it holds: under
 * any ancestor hidden in a language, or with a hidden block on the way.
 */
function assertSlotPlacement(
  content: TemplateContent,
  block: unknown,
  parent: BlockParent,
  index: number,
  ownLayers: boolean,
): void {
  if (!holdsSlot(block)) return;
  let ancestor = parent;
  let hidden = false;
  while (ancestor !== null) {
    const id =
      "wrapperId" in ancestor ? ancestor.wrapperId : ancestor.sectionId;
    const found = locate(content, id);
    if (!found) break;
    if (hiddenInALanguage(found.block)) hidden = true;
    ancestor = found.parent;
  }
  if (hidden || (ownLayers && hidesSlot(block)))
    fail(
      "invalid_operation",
      index,
      "A layout's slot block can't be placed inside a block that a language hides.",
      isRecord(block) && typeof block.id === "string" ? block.id : undefined,
    );
}

function updateBlockLocale(
  content: TemplateContent,
  op: Json,
  index: number,
  engine: EngineContext,
): void {
  const locale = requireLocale(content, op, index);
  const blockId = readBlockId(op, index);
  const changes = readLocaleChanges(op, index, false);
  const location = locate(content, blockId);
  if (!location)
    fail("block_missing", index, `No block with id "${blockId}".`, blockId);
  const block = location.block;
  assertLocalePaths(block, changes, index, false);
  assertUnlockedLocale(engine, blockId, locale, index);
  assertLocaleExpected(
    localeLayer(block, locale),
    changes.expect,
    index,
    blockId,
  );
  if (
    isSection(block) &&
    location.parent !== null &&
    "wrapperId" in location.parent &&
    changes.set.wrapper
  ) {
    fail("invalid_operation", index, SECTION_WRAPPER_IN_WRAPPER);
  }
  // Without its slot, a layout can't compose that language at all.
  if (changes.hidden === true && holdsSlot(block))
    fail(
      "invalid_operation",
      index,
      "A layout's slot block, and any block that contains it, can't be hidden.",
      blockId,
    );
  changeLocale(block, locale, changes);
}

function updateSettingsLocale(
  content: TemplateContent,
  op: Json,
  index: number,
): void {
  const locale = requireLocale(content, op, index);
  const changes = readLocaleChanges(op, index, true);
  const settings = content.settings as unknown as Json;
  assertLocalePaths(settings, changes, index, true);
  assertLocaleExpected(localeLayer(settings, locale), changes.expect, index);
  changeLocale(settings, locale, changes);
}

function setContent(
  content: TemplateContent,
  op: Json,
  index: number,
  engine: EngineContext,
): void {
  const next = op.content;
  if (
    !isRecord(next) ||
    !Array.isArray(next.blocks) ||
    !isRecord(next.settings)
  ) {
    return fail(
      "invalid_operation",
      index,
      "setContent needs content with a blocks array and a settings object.",
    );
  }
  assertElementIds(next as unknown as TemplateContent, index);
  const schemaVersion = next.schemaVersion;
  if (
    schemaVersion !== undefined &&
    (typeof schemaVersion !== "number" ||
      !Number.isInteger(schemaVersion) ||
      schemaVersion < 0 ||
      schemaVersion > CURRENT_SCHEMA_VERSION)
  ) {
    return fail(
      "invalid_operation",
      index,
      `setContent needs a schemaVersion from 0 to ${CURRENT_SCHEMA_VERSION}.`,
    );
  }
  const held = engine.locks.find((lock) => heldByOthers(engine, lock));
  if (held) {
    fail(
      "locked_by_others",
      index,
      "Other sessions hold locks on this template.",
      held.blockId,
    );
  }
  // A versionless content keeps the document's now-current stamp.
  if (schemaVersion !== undefined) content.schemaVersion = schemaVersion;
  content.blocks = safeClone(next.blocks) as Block[];
  content.settings = safeClone(next.settings) as unknown as TemplateSettings;
}

function setDefaultLocale(
  content: TemplateContent,
  op: Json,
  index: number,
  engine: EngineContext,
): void {
  const locale = readLocale(op, index);
  if (!content.settings.locales?.includes(locale))
    fail(
      "invalid_operation",
      index,
      `"${locale}" is not a language version of this template.`,
    );
  const hidden = localeHiddenBlocks(content, locale);
  if (hidden.length)
    fail(
      "invalid_operation",
      index,
      hidden.length === 1
        ? `1 block is hidden in "${locale}". Show it before making it the default.`
        : `${hidden.length} blocks are hidden in "${locale}". Show them before making it the default.`,
      hidden[0],
    );
  const held = engine.locks.find((lock) => heldByOthers(engine, lock));
  if (held)
    fail(
      "locked_by_others",
      index,
      "Other sessions hold locks on this template.",
      held.blockId,
    );
  const customTextFields = op.customTextFields;
  if (customTextFields !== undefined) {
    const blocks = blocksIn(content.blocks);
    if (
      !isRecord(customTextFields) ||
      Object.getOwnPropertyNames(customTextFields).some((id) => {
        if (FORBIDDEN_CUSTOM_TEXT_FIELDS_KEYS.has(id)) return true;
        const paths = customTextFields[id];
        const block = blocks.find((candidate) => candidate.id === id);
        return (
          block?.type !== "custom" ||
          !Array.isArray(paths) ||
          paths.some(
            (path) =>
              typeof path !== "string" ||
              !isSafePath(path) ||
              !isTranslatablePath("custom", path) ||
              typeof readPath(block, path) !== "string",
          )
        );
      })
    )
      fail("invalid_operation", index, CUSTOM_TEXT_FIELDS_ERROR);
  }
  const next = rebaseDefaultLocale(
    content,
    locale,
    op.customTextFields as Record<string, string[]> | undefined,
  );
  content.blocks = next.blocks;
  content.settings = next.settings;
}
