import type {
  Block,
  BlockLock,
  BlockParent,
  BlockLocaleLayer,
  CustomBlockDefinition,
  SetDefaultLocaleOperation,
  Template,
  TemplateContent,
  TemplateDefaults,
  TemplatePatch,
  TemplateSaveTrigger,
  TemplateSettings,
  TemplatesProvider,
  TableBlock,
  UiTheme,
  ViewportSize,
  TableSpanChange,
} from "@templatical/types";
import {
  applyOperationsInPlace,
  changeTableSpan as buildTableSpanChange,
  defaultLocaleOf,
  isLocaleTag,
  localizeBlock,
  readPath,
  pruneLocaleOrphans,
  withImpliedLocaleDefaults,
  pruneSettingsLocaleOrphans,
  resolveLocale,
  safeClone,
  sourceHash,
  createDefaultTemplateContent,
  createSetDefaultLocaleOperation as buildSetDefaultLocaleOperation,
  SdkError,
} from "@templatical/types";
import {
  blockIdsOf,
  deepEqual,
  assertNoSlotInContent,
  assertNoWrapperInContent,
  toCurrentTemplate,
  COLOR_FIELDS,
  parseColor,
} from "@templatical/types/internal";
import {
  changedLayer,
  deriveLayer,
  deriveSettingsLayer,
  reconcileStructure,
  applySharedFields,
  redundantImpliedOverrides,
  resetLocalizedFields,
} from "./localized-edit";
import {
  canEditStructure,
  isStructuralMutation,
  registerMutationGuard,
  type StructuralMutationContext,
} from "./mutation-guard";
import { notifyHandler } from "./error-reporting";
import {
  computed,
  reactive,
  readonly,
  ref,
  toRef,
  watch,
  type DeepReadonly,
  type Ref,
} from "@vue/reactivity";

function normalizeColorPath(
  value: unknown,
  parts: string[],
  required: boolean,
  at = 0,
): unknown {
  if (value === null || typeof value !== "object") return value;
  if (parts[at] === "*") {
    if (Array.isArray(value))
      return value.map((item) =>
        normalizeColorPath(item, parts, required, at + 1),
      );
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        normalizeColorPath(item, parts, required, at + 1),
      ]),
    );
  }
  const record = value as Record<string, unknown>;
  const key = parts[at];
  if (!Object.hasOwn(record, key)) return value;
  const copy = { ...record };
  if (at === parts.length - 1) {
    const parsed = parseColor(copy[key]);
    if (parsed.kind === "unset") {
      if (required) copy[key] = "";
      else if (at === 0) copy[key] = undefined;
      else delete copy[key];
    } else if (parsed.kind === "transparent") copy[key] = "transparent";
    else if (parsed.kind === "color") copy[key] = parsed.value;
  } else {
    copy[key] = normalizeColorPath(copy[key], parts, required, at + 1);
  }
  return copy;
}

function normalizeColorPatch<T extends object>(type: string, patch: T): T {
  const fields = [...COLOR_FIELDS["*"], ...(COLOR_FIELDS[type] ?? [])];
  let result: unknown = patch;
  for (const field of fields)
    result = normalizeColorPath(result, field.path.split("."), field.required);
  return result as T;
}

export interface EditorState {
  /**
   * The template currently being edited, as the store last returned it — `null`
   * until `create()` or `load()` resolves, and always `null` without a
   * {@link TemplatesProvider}.
   *
   * Carries identity and name only for practical purposes: its `content` is the
   * store's copy from the last round-trip, whereas `state.content` is what the
   * user is editing.
   */
  template: Template | null;
  content: TemplateContent;
  activeLocale: string | null;
  selectedBlockId: string | null;
  viewport: ViewportSize;
  /** Whether the canvas shows the email inverted for a dark-mode preview. Independent of `uiTheme`. */
  darkPreview: boolean;
  previewMode: boolean;
  isDirty: boolean;
  /** True for the duration of a `save()` call. */
  isSaving: boolean;
  /** True while the latest `create()` or `load()` request is pending. */
  isLoading: boolean;
  uiTheme: UiTheme;
}

export interface UseEditorOptions {
  content: TemplateContent;
  localization?: { locales: string[] };
  onLocaleChange?: (locale: string) => void;
  onStructureChange?: () => void;
  defaultFontFamily?: string;
  templateDefaults?: TemplateDefaults;
  /**
   * Blocks other collaborators hold. A locked block can't be selected, and the
   * editor's own mutators leave it alone.
   */
  lockedBlocks?: Readonly<Ref<ReadonlyMap<string, unknown>>>;
  /** The language view for property edits and selection; absent or `null` is default. */
  lockLocale?: Readonly<Ref<string | null>>;
  /** This editor's session; its own locks never block local edits. */
  lockSessionId?: string;
  /**
   * Storage backend for the template's save/load lifecycle. Omit it and
   * `create()` / `load()` / `save()` reject — the editor keeps working as a
   * purely local editing surface.
   */
  templates?: TemplatesProvider;
  /**
   * Called with any error a provider call rejects with, before the rejection is
   * re-thrown to the caller.
   */
  onError?: (error: Error) => void;
  /**
   * Rewrite loaded content that was just migrated to the current
   * `schemaVersion`, after the migration. Not called for content that was
   * already current. The editor normalizes merge tags here in fields whose
   * meaning a migration changed, such as table cells before 1.0, which can't
   * be read as markup until they are migrated.
   */
  normalizeMigrated?: (content: TemplateContent) => TemplateContent;
}

/**
 * A block's section column: the one `BlockParent` member authored content
 * uses, because wrappers are layout-only. Top level is no parent.
 */
export type ColumnParent = Extract<BlockParent, { sectionId: string }>;

export interface UseEditorReturn {
  state: DeepReadonly<EditorState>;
  /** Increments when create/load commits, including a reload of the same id. */
  loadVersion: Readonly<Ref<number>>;
  /** Increments when load or create with content replaces the open document. */
  contentReplaced: Readonly<Ref<number>>;
  /**
   * True while `load()` puts its answer on the canvas, and while a `create()`
   * is running, unless a newer load has finished since it started. While a
   * `load()` only waits for its provider this is false: the template that is
   * open stays editable, and edits still belong to it.
   */
  isReplacing: Readonly<Ref<boolean>>;
  content: Ref<TemplateContent>;
  selectedBlock: Ref<Block | null>;
  activeLocale: Ref<string | null>;
  setActiveLocale: (locale: string | null) => void;
  addLocale: (locale: string) => void;
  removeLocale: (locale: string) => void;
  setBlockHidden: (blockId: string, hidden: boolean) => void;
  resetLocaleFields: (blockId: string, paths?: string[]) => void;
  keepTranslations: (blockId: string, paths: string[]) => void;
  /**
   * Merge a table cell with the next one in its row, or split it, in every
   * language at once: the span is shared, and each language keeps its own
   * text. Does nothing when the change can't apply.
   */
  changeTableSpan: (
    blockId: string,
    rowId: string,
    cellId: string,
    change: TableSpanChange,
  ) => void;
  setCustomBlockDefinitions: (defs: readonly CustomBlockDefinition[]) => void;
  /** Captures registered custom text paths for deterministic default-language replay. Pure. */
  createSetDefaultLocaleOperation: (
    locale: string,
  ) => SetDefaultLocaleOperation;
  setContent: (
    content: TemplateContent,
    options?: { markDirty?: boolean },
  ) => void;
  selectBlock: (blockId: string | null) => void;
  setViewport: (viewport: ViewportSize) => void;
  setDarkPreview: (darkPreview: boolean) => void;
  setPreviewMode: (previewMode: boolean) => void;
  setUiTheme: (theme: UiTheme) => void;
  updateBlock: (blockId: string, updates: Partial<Block>) => void;
  updateSettings: (updates: Partial<TemplateSettings>) => void;
  /** Insert `block`; `true` when it landed, `false` when the insert was refused (a locked or missing section, a column out of range or not a whole number). A `slot` or `wrapper` block throws instead. */
  addBlock: (
    block: Block,
    options?: { parent?: ColumnParent; index?: number },
  ) => boolean;
  deleteBlock: (blockId: string) => void;
  moveBlock: (
    blockId: string,
    options: { parent?: ColumnParent; index: number },
  ) => void;
  isBlockLocked: (blockId: string) => boolean;
  markDirty: () => void;
  findBlockLocation: (
    blockId: string,
  ) => { parent: ColumnParent | null; index: number } | null;
  /**
   * Rename the loaded template locally and mark the editor dirty. The new name
   * reaches the store on the next `save()`, in the same patch as the content —
   * a rename is an ordinary unsaved change, not a side channel.
   *
   * This method only stages it. The editor's inline rename field commits by
   * calling `setName()` and then saving immediately, because a rename reads as a
   * discrete action rather than an edit to be batched — so in the editor the
   * "next `save()`" is usually the one it triggers itself. A headless caller
   * decides its own moment.
   *
   * No-op when no template is loaded: there is nothing to name.
   */
  setName: (name: string) => void;
  /**
   * Persist the current content as a new template and attach it, unless a
   * newer `create()` / `load()` has landed first (see `load`). `input.content`,
   * when given, is stored instead and replaces the editor's content once the
   * provider has created the template.
   */
  create: (input?: {
    name?: string;
    content?: TemplateContent;
  }) => Promise<Template>;
  /**
   * Fetch a template; an optional guard can discard a stale response.
   *
   * `create()` and `load()` calls that overlap land in the order they were
   * made: an answer that arrives after a newer call's answer was applied still
   * resolves and reaches `onCreated` / `onLoaded`, but leaves the editor on the
   * newer template. A contentless `create()` is passed over the same way once
   * a load or a create with content has replaced the content it stored. A
   * guarded load that is overtaken ends as one its guard refused: the guard is
   * not called and `onLoaded` does not fire.
   */
  load: (templateId: string, shouldApply?: () => boolean) => Promise<Template>;
  /**
   * Persist the loaded template's name + content as a patch.
   *
   * `trigger` is passed through to `TemplatesOptions.onSaved`. It defaults to
   * `"api"`, which is the honest answer for a direct call — the editor package
   * passes the value matching whichever affordance fired.
   */
  save: (trigger?: TemplateSaveTrigger) => Promise<Template>;
  /** Whether a template has been created or loaded. */
  hasTemplate: () => boolean;
  /**
   * Whether the last `load()` of `templateId` found stored content at an
   * older `schemaVersion`, and forget it. The collaboration controller asks
   * once per session start or same-id load, and sends the migrated content
   * back so the backend stores the current shape.
   */
  takeMigratedTemplate: (templateId: string) => boolean;
}

export function useEditor(options: UseEditorOptions): UseEditorReturn {
  const seedContent =
    (options.content && toCurrentTemplate(options.content)) ??
    createDefaultTemplateContent(
      options.defaultFontFamily,
      options.templateDefaults,
    );
  // Layout-only; authored content must not contain slot or wrapper.
  assertNoSlotInContent(seedContent);
  assertNoWrapperInContent(seedContent);

  // Templates whose stored content `load()` migrated, until collaboration
  // has sent the migrated content back.
  const migratedTemplateIds = new Set<string>();

  const state = reactive<EditorState>({
    template: null,
    content: seedContent,
    activeLocale: null,
    selectedBlockId: null,
    viewport: "desktop",
    darkPreview: false,
    previewMode: false,
    isDirty: false,
    isSaving: false,
    isLoading: false,
    uiTheme: "auto",
  });
  const activeLocale = toRef(state, "activeLocale");
  let definitions: readonly CustomBlockDefinition[] = [];

  function setActiveLocale(locale: string | null): void {
    const fallback = defaultLocaleOf(state.content);
    if (locale === fallback) locale = null;
    if (locale !== null && !state.content.settings.locales?.includes(locale)) {
      throw new SdkError(`This template has no "${locale}" version.`, {
        code: "unknown_locale",
      });
    }
    activeLocale.value = locale;
  }

  // The one place that reports the language shown: a view change, a fallback,
  // and a default that changes under the view (Make default, its undo and
  // redo, a remote setDefaultLocale) alike. Promoting the version on screen
  // changes nothing here, so it reports nothing.
  watch(
    () => activeLocale.value ?? defaultLocaleOf(state.content),
    (locale) =>
      notifyHandler(options.onError, () => options.onLocaleChange?.(locale)),
  );

  // Also covers remote content replacement and snapshot history navigation.
  watch(
    () => state.content.settings.locales?.includes(activeLocale.value ?? ""),
    () => {
      if (
        activeLocale.value &&
        !state.content.settings.locales?.includes(activeLocale.value)
      )
        setActiveLocale(null);
    },
  );

  function canEditLocale(): boolean {
    return (
      activeLocale.value === null ||
      options.localization === undefined ||
      options.localization.locales.includes(activeLocale.value)
    );
  }

  function setCustomBlockDefinitions(
    defs: readonly CustomBlockDefinition[],
  ): void {
    definitions = defs;
  }

  function createSetDefaultLocaleOperation(
    locale: string,
  ): SetDefaultLocaleOperation {
    return buildSetDefaultLocaleOperation(state.content, locale, definitions);
  }

  function localeListDraft(
    method: "addLocale" | "removeLocale",
    locale: string,
  ): TemplateContent | null {
    if (!canEditLocale()) return null;
    if (
      method === "addLocale" &&
      (!isLocaleTag(locale) ||
        (options.localization &&
          !options.localization.locales.includes(locale)))
    ) {
      throw new SdkError(`Locale "${locale}" is not enabled.`, {
        code: "unknown_locale",
      });
    }
    const draft = safeClone(state.content);
    applyOperationsInPlace(draft, [{ op: method, locale }]);
    return deepEqual(draft, state.content) ? null : draft;
  }

  function changeLocaleList(
    method: "addLocale" | "removeLocale",
    locale: string,
  ): void {
    const draft = localeListDraft(method, locale);
    if (!draft) return;
    state.content = draft;
    touch();
  }

  function addLocale(locale: string): void {
    changeLocaleList("addLocale", locale);
  }

  function removeLocale(locale: string): void {
    changeLocaleList("removeLocale", locale);
  }

  function writeLayer(block: Block, layer: BlockLocaleLayer): void {
    const locale = activeLocale.value!;
    if (Object.keys(layer).length) {
      block.l10n = { ...block.l10n, [locale]: layer };
    } else if (block.l10n) {
      delete block.l10n[locale];
      if (!Object.keys(block.l10n).length) delete block.l10n;
    }
  }

  type LayerMutation =
    "setBlockHidden" | "resetLocaleFields" | "keepTranslations";

  function prepareLayerEdit(
    method: LayerMutation,
    args: unknown[],
  ): { block: Block; layer: BlockLocaleLayer } | null {
    const [blockId, value] = args as [string, boolean | string[] | undefined];
    if (!activeLocale.value || !canEditLocale() || isBlockLocked(blockId))
      return null;
    const block = findBlockById(state.content.blocks, blockId);
    if (!block) return null;
    const previous = block.l10n?.[activeLocale.value];
    // Absent implied fields compare as their defaults, so leaves stay leaves.
    const base = withImpliedLocaleDefaults(block);
    const view = withImpliedLocaleDefaults(
      localizeBlock(block, activeLocale.value, defaultLocaleOf(state.content)),
      block,
    );
    const before = deriveLayer(base, view, previous, definitions);
    const restoredAncestors =
      method === "resetLocaleFields" && Array.isArray(value)
        ? resetLocalizedFields(base, view, value)
        : undefined;
    const layer =
      method === "resetLocaleFields"
        ? changedLayer(
            previous,
            before,
            deriveLayer(base, view, previous, definitions, restoredAncestors),
            base,
            view,
            Array.isArray(value) ? value : [],
          )
        : safeClone(previous ?? {});
    if (method === "setBlockHidden") {
      if (value) layer.hidden = true;
      else delete layer.hidden;
    } else if (method === "resetLocaleFields") {
      if (!value) {
        delete layer.text;
        delete layer.set;
        delete layer.hidden;
      }
    } else
      for (const path of value as string[]) {
        const text = layer.text?.[path];
        if (text)
          text.sourceHash = sourceHash(String(readPath(block, path) ?? ""));
      }
    if (layer.text && !Object.keys(layer.text).length) delete layer.text;
    if (layer.set && !Object.keys(layer.set).length) delete layer.set;
    return deepEqual(previous ?? {}, layer) ? null : { block, layer };
  }

  function editLayer(method: LayerMutation, args: unknown[]): void {
    const prepared = prepareLayerEdit(method, args);
    if (!prepared) return;
    writeLayer(prepared.block, prepared.layer);
    touch();
  }

  function setBlockHidden(blockId: string, hidden: boolean): void {
    editLayer("setBlockHidden", [blockId, hidden]);
  }

  function resetLocaleFields(blockId: string, paths?: string[]): void {
    editLayer("resetLocaleFields", [blockId, paths]);
  }

  function keepTranslations(blockId: string, paths: string[]): void {
    editLayer("keepTranslations", [blockId, paths]);
  }

  /** The table with the span change applied, or `null` when it can't apply. */
  function prepareTableSpan(args: unknown[]): {
    block: Block;
    next: TableBlock;
  } | null {
    const [blockId, rowId, cellId, change] = args as [
      string,
      string,
      string,
      TableSpanChange,
    ];
    if (!canEditLocale() || isBlockLocked(blockId, true)) return null;
    const block = findBlockById(state.content.blocks, blockId);
    if (block?.type !== "table") return null;
    const next = buildTableSpanChange(
      block,
      rowId,
      cellId,
      change,
      defaultLocaleOf(state.content),
    );
    return next ? { block, next } : null;
  }

  function changeTableSpan(
    blockId: string,
    rowId: string,
    cellId: string,
    change: TableSpanChange,
  ): void {
    const prepared = prepareTableSpan([blockId, rowId, cellId, change]);
    if (!prepared) return;
    delete prepared.block.l10n;
    Object.assign(prepared.block, prepared.next);
    if (activeLocale.value) options.onStructureChange?.();
    touch();
  }

  const loadVersion = ref(0);
  const contentReplaced = ref(0);
  const pendingCreates = ref<number[]>([]);
  const applyingLoad = ref(false);
  let loadingRequest = 0;
  /**
   * The newest `create()`/`load()` request whose answer reached the editor.
   * Answers can arrive out of order; one older than this was overtaken, and
   * applying it would put a template behind the one the user last asked for —
   * or pair one template's id with another's content, so the next save writes
   * into the wrong template.
   */
  const appliedRequest = ref(0);

  // A `create()` that a newer answer overtook can still be waiting, but it
  // won't touch the canvas any more, so it doesn't count. A load that lands
  // counts always: an older one can land after a newer one failed.
  const isReplacing = computed(
    () =>
      applyingLoad.value ||
      (state.isLoading &&
        pendingCreates.value.some(
          (request) => request >= appliedRequest.value,
        )),
  );

  /** Claim the editor for `request`'s answer, unless a newer one has it. */
  function claim(request: number): boolean {
    if (request < appliedRequest.value) return false;
    appliedRequest.value = request;
    return true;
  }

  /**
   * Bumped by every content mutation. `save()` captures it before awaiting the
   * provider and only clears `isDirty` if it is unchanged afterwards, so an edit
   * made while a save is in flight is not reported as persisted — which would
   * also make autosave skip it, since that decides dirtiness at debounce time.
   */
  let revision = 0;

  function touch(): void {
    state.isDirty = true;
    revision++;
  }

  const content = computed({
    get: () => state.content,
    set: (value: TemplateContent) => {
      state.content = value;
      touch();
    },
  });

  const selectedBlock = computed(() => {
    if (!state.selectedBlockId) return null;
    return findBlockById(state.content.blocks, state.selectedBlockId);
  });

  function findBlockById(blocks: Block[], id: string): Block | null {
    for (const block of blocks) {
      if (block.id === id) return block;
      if (block.type === "section") {
        for (const column of block.children) {
          const found = findBlockById(column, id);
          if (found) return found;
        }
      }
    }
    return null;
  }

  function findBlockParent(
    blocks: Block[],
    id: string,
    parent: {
      blocks: Block[];
      sectionId?: string;
      columnIndex?: number;
    } = { blocks },
  ): { blocks: Block[]; sectionId?: string; columnIndex?: number } | null {
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      if (block.id === id) return parent;
      if (block.type === "section") {
        for (let colIdx = 0; colIdx < block.children.length; colIdx++) {
          const result = findBlockParent(block.children[colIdx], id, {
            blocks: block.children[colIdx],
            sectionId: block.id,
            columnIndex: colIdx,
          });
          if (result) return result;
        }
      }
    }
    return null;
  }

  function isBlockLocked(blockId: string, structure = false): boolean {
    const locale = activeLocale.value ?? options.lockLocale?.value ?? null;
    for (const [key, value] of options.lockedBlocks?.value ?? []) {
      const lock = value as Partial<BlockLock> | null;
      if (lock?.blockId === undefined) {
        if (key === blockId) return true;
        continue;
      }
      if (
        lock.blockId !== blockId ||
        lock.holder?.sessionId === options.lockSessionId
      )
        continue;
      if (
        structure ||
        locale === null ||
        lock.locale == null ||
        lock.locale === locale
      )
        return true;
    }
    return false;
  }

  function findBlockLocation(
    blockId: string,
  ): { parent: ColumnParent | null; index: number } | null {
    const parent = findBlockParent(state.content.blocks, blockId);
    if (!parent) return null;
    const index = parent.blocks.findIndex((b) => b.id === blockId);
    if (index === -1) return null;
    return {
      parent: parent.sectionId
        ? { sectionId: parent.sectionId, column: parent.columnIndex! }
        : null,
      index,
    };
  }

  function setContent(
    newContent: TemplateContent,
    options: { markDirty?: boolean } = {},
  ): void {
    assertNoSlotInContent(newContent);
    assertNoWrapperInContent(newContent);
    state.content = newContent;
    if (options.markDirty ?? true) {
      touch();
    }
  }

  function selectBlock(blockId: string | null): void {
    if (blockId && isBlockLocked(blockId)) {
      return;
    }
    state.selectedBlockId = blockId;
  }

  function setViewport(viewport: ViewportSize): void {
    state.viewport = viewport;
  }

  function setDarkPreview(darkPreview: boolean): void {
    state.darkPreview = darkPreview;
  }

  function setUiTheme(theme: UiTheme): void {
    state.uiTheme = theme;
  }

  function setPreviewMode(previewMode: boolean): void {
    state.previewMode = previewMode;
    if (previewMode) {
      state.selectedBlockId = null;
    }
  }

  function canUpdateBlock(blockId: string, updates: Partial<Block>): boolean {
    if (!canEditLocale()) return false;
    const block = findBlockById(state.content.blocks, blockId);
    if (!block) return false;
    // `mobile` is shared by every language, so a lock in any language holds it.
    // Checked here so a refused edit never reaches history.
    if ("mobile" in updates && isBlockLocked(blockId, true)) return false;
    if ("l10n" in updates)
      throw new SdkError("l10n is immutable in updateBlock.", {
        code: "invalid_operation",
      });
    const next = { ...block, ...updates } as Block;
    const reconciled = safeClone(block);
    const structural = reconcileStructure(reconciled, next, (id) =>
      findBlockById(state.content.blocks, id),
    );
    const rewritesChildren = "children" in updates;
    const affectsDescendants =
      structural || rewritesChildren || next.type !== block.type;
    if (
      rewritesChildren &&
      next.type === "section" &&
      Array.isArray(next.children)
    ) {
      const currentDescendantIds = new Set(blockIdsOf(block).slice(1));
      const seenChildIds = new Set<string>();
      for (const column of next.children)
        for (const child of column)
          for (const id of blockIdsOf(child)) {
            if (
              seenChildIds.has(id) ||
              isBlockLocked(id, true) ||
              (findBlockById(state.content.blocks, id) !== null &&
                !currentDescendantIds.has(id))
            )
              return false;
            seenChildIds.add(id);
          }
      if (activeLocale.value) {
        const reconciledIds = blockIdsOf(reconciled);
        if (new Set(reconciledIds).size !== reconciledIds.length) return false;
      }
    }
    return (
      !isBlockLocked(blockId, affectsDescendants || "columns" in updates) &&
      (!affectsDescendants ||
        !blockIdsOf(block).some(
          (id) => id !== blockId && isBlockLocked(id, true),
        ))
    );
  }

  function updateBlock(blockId: string, updates: Partial<Block>): void {
    const block = findBlockById(state.content.blocks, blockId);
    if (!block) return;
    updates = normalizeColorPatch(updates.type ?? block.type, updates);
    if (!canUpdateBlock(blockId, updates)) return;
    const locale = activeLocale.value;
    if (!locale) {
      if (isBlockLocked(blockId, "children" in updates || "columns" in updates))
        return;
      const pruned = pruneLocaleOrphans({ ...block, ...updates } as Block);
      delete block.l10n;
      Object.assign(block, pruned);
      // Pruning clones through JSON, which drops a key the update cleared, and
      // Object.assign never removes one: clear it here.
      for (const [key, value] of Object.entries(updates))
        if (value === undefined)
          delete (block as unknown as Record<string, unknown>)[key];
    } else {
      const view = localizeBlock(block, locale, defaultLocaleOf(state.content));
      const next = { ...view, ...updates } as Block;
      const base = safeClone(block);
      const structural = reconcileStructure(base, next, (id) =>
        findBlockById(state.content.blocks, id),
      );
      if (isBlockLocked(blockId, structural)) return;
      if (structural) options.onStructureChange?.();
      const pruned = pruneLocaleOrphans(base);
      delete block.l10n;
      Object.assign(block, pruned);
      // After the merge: Object.assign never removes a key the view cleared.
      applySharedFields(block, next);
      const previous = block.l10n?.[locale];
      const resolvedBase = withImpliedLocaleDefaults(block);
      const resolvedNext = withImpliedLocaleDefaults(next, block);
      writeLayer(
        block,
        changedLayer(
          previous,
          deriveLayer(
            resolvedBase,
            withImpliedLocaleDefaults(view, block),
            previous,
            definitions,
          ),
          deriveLayer(resolvedBase, resolvedNext, previous, definitions),
          resolvedBase,
          resolvedNext,
          redundantImpliedOverrides(
            previous,
            view,
            next,
            resolvedBase,
            resolvedNext,
          ),
        ),
      );
    }
    touch();
  }

  function validateSettingsUpdate(updates: Partial<TemplateSettings>): void {
    if ("locales" in updates || "l10n" in updates)
      throw new SdkError("locales and l10n are immutable in updateSettings.", {
        code: "invalid_operation",
      });
    if (
      "locale" in updates &&
      updates.locale !== defaultLocaleOf(state.content) &&
      state.content.settings.locales?.length
    ) {
      throw new SdkError(
        "The default locale can't change while language versions exist.",
        { code: "invalid_operation" },
      );
    }
  }

  function updateSettings(updates: Partial<TemplateSettings>): void {
    if (!canEditLocale()) return;
    updates = normalizeColorPatch("settings", updates);
    validateSettingsUpdate(updates);
    const locale = activeLocale.value;
    if (!locale) {
      state.content.settings = pruneSettingsLocaleOrphans({
        ...state.content.settings,
        ...updates,
      });
      for (const [key, value] of Object.entries(updates))
        if (value === undefined)
          delete (state.content.settings as unknown as Record<string, unknown>)[
            key
          ];
    } else {
      const settings = state.content.settings;
      const view = resolveLocale(state.content, locale).settings;
      const next = { ...view, locale: settings.locale, ...updates };
      const previous = settings.l10n?.[locale];
      const layer = changedLayer(
        previous,
        deriveSettingsLayer(settings, view, previous),
        deriveSettingsLayer(settings, next, previous),
        settings,
        next,
      );
      if (Object.keys(layer).length)
        settings.l10n = { ...settings.l10n, [locale]: layer };
      else if (settings.l10n) {
        delete settings.l10n[locale];
        if (!Object.keys(settings.l10n).length) delete settings.l10n;
      }
    }
    touch();
  }

  const structuralContext: StructuralMutationContext = {
    canEdit: canEditLocale,
    content: () => state.content,
    findBlock: (id) => findBlockById(state.content.blocks, id),
    findBlockLocation,
    isBlockLocked,
  };

  function addBlock(
    block: Block,
    placement: { parent?: ColumnParent; index?: number } = {},
  ): boolean {
    // Read the caller's placement once: the guard and the write use these same values.
    const { parent, index } = placement;
    const targetSectionId = parent?.sectionId;
    const columnIndex = parent?.column ?? 0;
    if (targetSectionId && (!Number.isInteger(columnIndex) || columnIndex < 0))
      return false;
    const destination: { parent?: ColumnParent; index?: number } = {};
    if (parent)
      destination.parent = { sectionId: targetSectionId!, column: columnIndex };
    if (index !== undefined) destination.index = index;
    if (!canEditStructure(structuralContext, "addBlock", [block, destination]))
      return false;
    if (targetSectionId) {
      const section = findBlockById(state.content.blocks, targetSectionId);
      if (!section || section.type !== "section") return false;
      // A section stored with fewer child arrays than its layout gets the missing
      // columns filled in, so no lookup walks a hole before the new block.
      for (let column = 0; column <= columnIndex; column++)
        section.children[column] ??= [];
      const targetArray = section.children[columnIndex];
      if (index !== undefined && index < targetArray.length) {
        targetArray.splice(index, 0, block);
      } else {
        targetArray.push(block);
      }
    } else {
      if (index !== undefined && index < state.content.blocks.length) {
        state.content.blocks.splice(index, 0, block);
      } else {
        state.content.blocks.push(block);
      }
    }
    if (activeLocale.value) options.onStructureChange?.();
    touch();
    return true;
  }

  function deleteBlock(blockId: string): void {
    if (!canEditStructure(structuralContext, "deleteBlock", [blockId])) return;
    const parent = findBlockParent(state.content.blocks, blockId);
    if (parent) {
      const index = parent.blocks.findIndex((b) => b.id === blockId);
      if (index !== -1) {
        const [removed] = parent.blocks.splice(index, 1);
        if (state.selectedBlockId) {
          const removedIds = new Set(blockIdsOf(removed));
          if (removedIds.has(state.selectedBlockId)) {
            state.selectedBlockId = null;
          }
        }
        if (activeLocale.value) options.onStructureChange?.();
        touch();
      }
    }
  }

  function moveBlock(
    blockId: string,
    placement: { parent?: ColumnParent; index: number },
  ): void {
    const { parent: destination, index: newIndex } = placement;
    const targetSectionId = destination?.sectionId;
    const columnIndex = destination?.column ?? 0;
    if (!canEditStructure(structuralContext, "moveBlock", [blockId, placement]))
      return;
    const parent = findBlockParent(state.content.blocks, blockId)!;
    const oldIndex = parent.blocks.findIndex((block) => block.id === blockId);
    let targetArray: Block[];
    if (targetSectionId) {
      const section = findBlockById(
        state.content.blocks,
        targetSectionId,
      ) as Extract<Block, { type: "section" }>;
      section.children[columnIndex] = section.children[columnIndex] || [];
      targetArray = section.children[columnIndex];
    } else {
      targetArray = state.content.blocks;
    }

    const [block] = parent.blocks.splice(oldIndex, 1);
    targetArray.splice(newIndex, 0, block);

    if (activeLocale.value) options.onStructureChange?.();
    touch();
  }

  function markDirty(): void {
    touch();
  }

  // -------------------------------------------------------------------------
  // Template lifecycle (over an optional TemplatesProvider)
  // -------------------------------------------------------------------------

  /**
   * A refused call throws rather than resolving, because a resolved promise
   * would read as "saved" to whoever awaited it.
   *
   * The message names the provider key the consumer set, not an internal
   * capability flag: neither `EditorCapabilities` nor its injection key is
   * exported, so neither a core nor an editor consumer can read one. Note the
   * editor hides its own save controls when `save` is withheld but has no
   * create affordance to hide at all, so `create()` is reachable by definition.
   */
  function refuse(action: string, reason: string): never {
    const code = reason.includes("disabled by the provider")
      ? "provider_disabled"
      : "not_ready";
    throw new SdkError(`[Templatical] Templates: ${action} ${reason}`, {
      code,
    });
  }

  /**
   * Run a consumer's event handler without letting it fail the operation.
   *
   * A handler that throws must not turn a completed write into a rejected one —
   * the UI would report a failure for something that landed.
   */
  function notify(run: () => void): void {
    notifyHandler(options.onError, run);
  }

  function requireProvider(action: string): TemplatesProvider {
    const { templates } = options;
    if (!templates) {
      refuse(
        action,
        "needs a templates provider. Pass one as `init({ templates })` to enable saving and loading.",
      );
    }
    return templates;
  }

  function setName(name: string): void {
    if (!state.template) return;
    state.template = { ...state.template, name };
    touch();
  }

  async function create(input?: {
    name?: string;
    content?: TemplateContent;
  }): Promise<Template> {
    const provider = requireProvider("create()");
    const { create: providerCreate } = provider;
    if (typeof providerCreate !== "function") {
      refuse(
        "create()",
        "is disabled by the provider — its `create` is `false`.",
      );
    }

    // Read once, cloned and migrated: the caller may change its object while
    // the request runs, and the editor has to end up with what the provider was
    // given. Before the request number moves, so content that cannot be cloned
    // or is from a newer schema leaves a load that is still running alone.
    let supplied: TemplateContent | undefined;
    try {
      supplied =
        input?.content !== undefined
          ? toCurrentTemplate(safeClone(input.content))
          : undefined;
    } catch (error) {
      options.onError?.(error as Error);
      throw error;
    }
    const content = supplied ?? state.content;

    let created: Template;
    const request = ++loadingRequest;
    state.isLoading = true;
    pendingCreates.value.push(request);
    try {
      // Omit `name` entirely when unset rather than sending `undefined` — a
      // provider serialising the input to JSON would otherwise receive a key it
      // never asked for.
      const revisionAtRequest = revision;
      const replacementAtRequest = contentReplaced.value;
      created = await providerCreate(
        input?.name !== undefined ? { name: input.name, content } : { content },
      );
      // A contentless create stored the content open when it started. If a
      // load or another create has replaced that content since, attaching the
      // new id would pair it with a document it never stored.
      const storedWhatIsOpen =
        supplied !== undefined ||
        contentReplaced.value === replacementAtRequest;
      if (storedWhatIsOpen && claim(request)) {
        state.template = created;
        if (supplied !== undefined) {
          // Only now, as in `load()`: until the provider answers, the previous
          // template is still the open one, and a save, an autosave or a
          // collaboration batch would write this content into it.
          state.content = supplied;
          contentReplaced.value++;
          state.isDirty = false;
        } else if (revision === revisionAtRequest) {
          state.isDirty = false;
        }
        loadVersion.value++;
      }
    } catch (error) {
      options.onError?.(error as Error);
      throw error;
    } finally {
      pendingCreates.value = pendingCreates.value.filter(
        (pending) => pending !== request,
      );
      if (loadingRequest === request) state.isLoading = false;
    }
    // Release this request's loading flag before notifying the consumer. A
    // newer request, if any, retains ownership. Unreachable on failure.
    notify(() => provider.onCreated?.(created));
    return created;
  }

  async function load(
    templateId: string,
    shouldApply?: () => boolean,
  ): Promise<Template> {
    const provider = requireProvider("load()");

    let loaded: Template;
    const request = ++loadingRequest;
    state.isLoading = true;
    try {
      const stored = await provider.load(templateId);
      // The template keeps holding the content the editor edits, migrated or not.
      const current = toCurrentTemplate(stored.content);
      const content =
        current !== stored.content && options.normalizeMigrated
          ? options.normalizeMigrated(current)
          : current;
      loaded =
        content === stored.content ? stored : { ...stored, content: content };
      assertNoSlotInContent(content);
      assertNoWrapperInContent(content);
      // The overtaken check comes first: the guard may act on being asked, as
      // if this answer were about to land. A guarded load that was overtaken
      // ends as a refused one, without `onLoaded`: the guard marks an internal
      // reload the consumer never asked for.
      if (request < appliedRequest.value) {
        if (shouldApply) return loaded;
      } else {
        if (shouldApply && !shouldApply()) return loaded;
        claim(request);
        // Only a load that commits says whether the editor's content was migrated.
        if (loaded !== stored) migratedTemplateIds.add(stored.id);
        else migratedTemplateIds.delete(stored.id);
        // Collaboration sends what is still unsent as this turns true, so it
        // has to come before anything here changes.
        applyingLoad.value = true;
        try {
          state.template = loaded;
          state.content = content;
          contentReplaced.value++;
          state.isDirty = false;
          loadVersion.value++;
        } finally {
          applyingLoad.value = false;
        }
      }
    } catch (error) {
      options.onError?.(error as Error);
      throw error;
    } finally {
      if (loadingRequest === request) state.isLoading = false;
    }
    // Release this request's loading flag before notifying the consumer. A
    // newer request, if any, retains ownership. Unreachable on failure.
    notify(() => provider.onLoaded?.(loaded));
    return loaded;
  }

  async function save(trigger: TemplateSaveTrigger = "api"): Promise<Template> {
    const provider = requireProvider("save()");
    const { save: providerSave } = provider;
    if (typeof providerSave !== "function") {
      refuse("save()", "is disabled by the provider — its `save` is `false`.");
    }
    const current = state.template;
    if (!current) {
      refuse(
        "save()",
        "has no template loaded. Call create() or load() first.",
      );
    }

    // The name rides the same patch as the content: a rename is an ordinary
    // unsaved change, so one round-trip persists both.
    const patch: TemplatePatch =
      current.name !== undefined
        ? { name: current.name, content: state.content }
        : { content: state.content };

    let saved: Template;
    state.isSaving = true;
    try {
      const revisionAtRequest = revision;
      saved = await providerSave(current.id, patch);
      // Adopt the response only while it still describes what is open. A
      // `load()` that landed mid-flight has already replaced the template, so
      // the response is stale.
      if (state.template?.id === current.id) {
        // The patch was built before the await, so a rename that landed during
        // it is absent from the response. Taking the response's name verbatim
        // reverts what the user typed — and because the next save reads the
        // name back off `state.template`, it would then persist the stale one,
        // losing the rename outright rather than merely on screen.
        const localName = state.template.name;
        state.template =
          localName !== current.name ? { ...saved, name: localName } : saved;
      }
      // Deliberately conditional. An edit landing while the request was in
      // flight is not persisted by it, and clearing the flag would both claim it
      // was and make autosave — which checks dirtiness at debounce time — skip
      // the follow-up save.
      if (revision === revisionAtRequest) {
        state.isDirty = false;
      }
    } catch (error) {
      options.onError?.(error as Error);
      throw error;
    } finally {
      state.isSaving = false;
    }
    // Below the `finally` on purpose: `isSaving` is cleared there, and a handler
    // that navigates must observe a settled editor or the consumer's own dirty
    // guard blocks their navigation. Unreachable on failure — the catch rethrows.
    notify(() => provider.onSaved?.(saved, { trigger }));
    return saved;
  }

  function hasTemplate(): boolean {
    return state.template?.id !== undefined;
  }

  const editor: UseEditorReturn = {
    state: readonly(state),
    loadVersion: readonly(loadVersion),
    contentReplaced: readonly(contentReplaced),
    isReplacing,
    content,
    selectedBlock,
    activeLocale,
    setActiveLocale,
    addLocale,
    removeLocale,
    setBlockHidden,
    resetLocaleFields,
    keepTranslations,
    changeTableSpan,
    setCustomBlockDefinitions,
    createSetDefaultLocaleOperation,
    isBlockLocked,
    setContent,
    selectBlock,
    setViewport,
    setDarkPreview,
    setUiTheme,
    setPreviewMode,
    updateBlock,
    updateSettings,
    addBlock,
    deleteBlock,
    moveBlock,
    markDirty,
    findBlockLocation,
    setName,
    create,
    load,
    save,
    hasTemplate,
    takeMigratedTemplate: (templateId: string) =>
      migratedTemplateIds.delete(templateId),
  };
  registerMutationGuard(editor, (method, args) => {
    if (isStructuralMutation(method))
      return canEditStructure(structuralContext, method, args);
    if (!canEditLocale()) return false;
    if (method === "updateBlock")
      return canUpdateBlock(args[0] as string, args[1] as Partial<Block>);
    if (method === "updateSettings")
      validateSettingsUpdate(args[0] as Partial<TemplateSettings>);
    if (method === "addLocale" || method === "removeLocale")
      return localeListDraft(method, args[0] as string) !== null;
    if (
      method === "setBlockHidden" ||
      method === "resetLocaleFields" ||
      method === "keepTranslations"
    )
      return prepareLayerEdit(method, args) !== null;
    if (method === "changeTableSpan") return prepareTableSpan(args) !== null;
    return true;
  });
  return editor;
}
