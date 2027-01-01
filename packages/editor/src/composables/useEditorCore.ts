import {
  computed,
  getCurrentScope,
  onScopeDispose,
  provide,
  ref,
  shallowRef,
  watch,
  type Component,
  type ComputedRef,
  type DeepReadonly,
  type Ref,
  type ShallowRef,
} from "vue";
import { useEventListener } from "@vueuse/core";
import { registerEditorInstance } from "../utils/activeEditorTracker";
import { resolveLintOptions } from "../utils/resolveLintOptions";
import {
  useHistory,
  useHistoryInterceptor,
  useBlockActions,
  useAutoSave,
  useConditionPreview,
} from "@templatical/core";
import type {
  UseHistoryReturn,
  UseBlockActionsReturn,
  UseConditionPreviewReturn,
  UseAutoSaveReturn,
  UseEditorReturn,
} from "@templatical/core";
import type {
  Block,
  BlockDefaults,
  CountdownProvider,
  ColorsConfig,
  CustomBlockDefinition,
  DisplayConditionsConfig,
  LogicTagsConfig,
  MergeTag,
  MergeTagsConfig,
  SyntaxPreset,
  TemplateContent,
  TemplateDefaults,
  TemplateSettings,
  TemplateSettingsConfig,
  ThemeOverrides,
  UiTheme,
  ResolvePreview,
  ViewportSize,
  TableSpanChange,
} from "@templatical/types";
import {
  applyLayout,
  resolveLocale,
  getSyntaxTriggerChar,
  resolveContentDirection,
} from "@templatical/types";
import {
  deepMergeDefaults,
  hasMergeTagSamples,
  resolveSyntax,
} from "@templatical/types/internal";
import {
  usePreviewResolution,
  type UsePreviewResolutionReturn,
} from "./usePreviewResolution";
import type { Translations } from "../i18n";
import type { OnRequestMedia } from "@templatical/types";
import type { ChromeOptions } from "../index";
import type { PaletteEntry } from "../utils/resolvePaletteBlocks";
import type { EditorCapabilities } from "../types/editor-capabilities";
import {
  TRANSLATIONS_KEY,
  EDITOR_KEY,
  HISTORY_KEY,
  BLOCK_ACTIONS_KEY,
  APPLIES_CONDITION_FILTER_KEY,
  CONDITION_PREVIEW_KEY,
  FONTS_MANAGER_KEY,
  THEME_STYLES_KEY,
  UI_THEME_KEY,
  UI_LOCALE_KEY,
  BLOCK_DEFAULTS_KEY,
  BLOCK_REGISTRY_KEY,
  CUSTOM_BLOCK_DEFINITIONS_KEY,
  PALETTE_BLOCKS_KEY,
  MOBILE_OVERRIDES_KEY,
  COUNTDOWN_PROVIDER_KEY,
  HTML_BLOCK_PREVIEW_KEY,
  LAYOUT_KEY,
  SECTION_WRAPPER_KEY,
  COLORS_KEY,
  TEMPLATE_SETTINGS_FIELDS_KEY,
  CUSTOM_BLOCK_STYLESHEETS_KEY,
  MERGE_TAGS_KEY,
  MERGE_TAG_SHOW_RAW_VALUE_KEY,
  MERGE_TAG_SYNTAX_KEY,
  MERGE_TAG_AUTOCOMPLETE_KEY,
  MERGE_TAG_PICKER_KEY,
  MERGE_TAG_REQUESTING_KEY,
  MERGE_TAG_SAMPLE_MODE_KEY,
  PREVIEW_RESOLUTION_KEY,
  RESOLVE_PREVIEW_KEY,
  REGISTER_DIALOG_PREVIEW_REFRESH_KEY,
  ON_REQUEST_MERGE_TAG_KEY,
  LOGIC_TAGS_KEY,
  LOGIC_PAIRS_KEY,
  LOGIC_TAG_PICKER_KEY,
  LOGIC_TAG_REQUESTING_KEY,
  ON_REQUEST_LOGIC_TAG_KEY,
  ON_REQUEST_MEDIA_KEY,
  PREFETCH_MEDIA_KEY,
  CAN_DROP_MEDIA_KEY,
  IMAGE_URL_RESOLVER_KEY,
  DISPLAY_CONDITIONS_KEY,
  ALLOW_CUSTOM_CONDITIONS_KEY,
  ON_REQUEST_DISPLAY_CONDITION_KEY,
  CAPABILITIES_KEY,
  KEYBOARD_REORDER_KEY,
  TEMPLATE_LINT_KEY,
  EDITOR_ROOT_KEY,
  POPOVER_ROOT_KEY,
  LOCALE_CHIP_OPENERS_KEY,
} from "../keys";
import {
  createImageUrlResolver,
  type ResolveImageUrl,
} from "./useImageUrlResolver";
import { useMergeTagPicker } from "./useMergeTagPicker";
import { useLogicTagPicker } from "./useLogicTagPicker";
import {
  isLintFullyDisabled,
  useTemplateLint,
  type UseTemplateLintReturn,
} from "./useTemplateLint";
import type { LintOptions } from "@templatical/quality";
import type { UseFontsReturn } from "./useFonts";
import { useI18n, type UseI18nReturn } from "./useI18n";
import {
  useKeyboardReorder,
  type UseKeyboardReorderReturn,
} from "./useKeyboardReorder";
import { useUiTheme } from "./useUiTheme";
import { useThemeStyles } from "./useThemeStyles";
import {
  useBlockRegistry,
  type UseBlockRegistryReturn,
} from "./useBlockRegistry";
import { useCustomBlockStylesheets } from "./useCustomBlockStylesheets";
import { registerBuiltInBlocks } from "../utils/registerBuiltInBlocks";
import { resolveHtmlBlockPreview } from "../utils/resolveHtmlBlockPreview";
import { resolveColorsConfig } from "../utils/resolveColorsConfig";
import {
  ALL_TEMPLATE_SETTINGS_FIELDS,
  resolveTemplateSettingsFields,
} from "../utils/templateSettingsFields";
import { collectOffPaletteDefaults } from "../utils/collectOffPaletteDefaults";
import { localizedBlockDefaults } from "../utils/localizedBlockDefaults";
import { localizedContentDefaults } from "../i18n/contentDefaults";
import { collectColorFieldIssues } from "../utils/collectColorFieldIssues";
import { logger } from "../utils/logger";
import { handleEditorKeydown } from "../utils/keyboardShortcuts";
import {
  pausableHistory,
  type PausableHistory,
} from "../utils/pausableHistory";

// Built-in block components
import { defineAsyncComponent } from "vue";
import ButtonBlock from "../components/blocks/ButtonBlock.vue";
// Lazy so editors without countdown content do not load it.
const CountdownBlockComponent = defineAsyncComponent(
  () => import("../components/blocks/CountdownBlock.vue"),
);
import CustomBlockComponent from "../components/blocks/CustomBlock.vue";
import DividerBlock from "../components/blocks/DividerBlock.vue";
import HtmlBlock from "../components/blocks/HtmlBlock.vue";
import ImageBlock from "../components/blocks/ImageBlock.vue";
import MenuBlock from "../components/blocks/MenuBlock.vue";
import ParagraphBlock from "../components/blocks/ParagraphBlock.vue";
import SectionBlock from "../components/blocks/SectionBlock.vue";
import SocialBlock from "../components/blocks/SocialBlock.vue";
import SpacerBlock from "../components/blocks/SpacerBlock.vue";
import TableBlock from "../components/blocks/TableBlock.vue";
import TitleBlock from "../components/blocks/TitleBlock.vue";
import VideoBlock from "../components/blocks/VideoBlock.vue";

const BLOCK_COMPONENT_MAP: Record<string, Component> = {
  section: SectionBlock,
  title: TitleBlock,
  paragraph: ParagraphBlock,
  image: ImageBlock,
  button: ButtonBlock,
  divider: DividerBlock,
  video: VideoBlock,
  social: SocialBlock,
  menu: MenuBlock,
  table: TableBlock,
  spacer: SpacerBlock,
  html: HtmlBlock,
  countdown: CountdownBlockComponent,
};

/**
 * The slice of the editor core this composable uses.
 *
 * It was the shared shape of two `UseEditorReturn`s; there is one now, so this
 * is simply "what `useEditorCore` reads" — narrower than the whole editor, in
 * the same spirit as `ConditionPreviewEditor` and `HistoryInterceptorEditor`.
 */
export interface BaseEditorReturn {
  /** Committed create/load version, supplied by core. */
  loadVersion?: Readonly<Ref<number>>;
  contentReplaced?: Readonly<Ref<number>>;
  state: DeepReadonly<{
    content: TemplateContent;
    selectedBlockId: string | null;
    viewport: ViewportSize;
    darkPreview: boolean;
    previewMode: boolean;
    uiTheme: UiTheme;
    isDirty: boolean;
    template?: { id: string } | null;
    isLoading?: boolean;
    isSaving?: boolean;
  }>;
  content: Ref<TemplateContent>;
  /** Supplied by localized editors; null selects the default language. */
  activeLocale?: Ref<string | null>;
  setActiveLocale?: (locale: string | null) => void;
  addLocale?: (locale: string) => void;
  removeLocale?: (locale: string) => void;
  setBlockHidden?: (blockId: string, hidden: boolean) => void;
  resetLocaleFields?: (blockId: string, paths?: string[]) => void;
  keepTranslations?: (blockId: string, paths: string[]) => void;
  changeTableSpan?: (
    blockId: string,
    rowId: string,
    cellId: string,
    change: TableSpanChange,
  ) => void;
  selectedBlock: Ref<Block | null>;
  setContent: UseEditorReturn["setContent"];
  selectBlock: (blockId: string | null) => void;
  setViewport: (viewport: ViewportSize) => void;
  setDarkPreview: (darkPreview: boolean) => void;
  setPreviewMode: (previewMode: boolean) => void;
  setUiTheme: (theme: UiTheme) => void;
  updateBlock: (blockId: string, updates: Partial<Block>) => void;
  updateSettings: (updates: Partial<TemplateSettings>) => void;
  addBlock: UseEditorReturn["addBlock"];
  deleteBlock: (blockId: string) => void;
  moveBlock: UseEditorReturn["moveBlock"];
  isBlockLocked: (blockId: string, structure?: boolean) => boolean;
  markDirty: () => void;
  findBlockLocation: UseEditorReturn["findBlockLocation"];
}

export interface UseEditorCoreOptions {
  editor: BaseEditorReturn;

  config: {
    uiTheme?: UiTheme;
    themeOverrides?: ThemeOverrides;
    blockDefaults?: BlockDefaults;
    templateDefaults?: TemplateDefaults;
    customBlocks?: CustomBlockDefinition[];
    paletteBlocks?: readonly PaletteEntry[];
    countdown?: CountdownProvider;
    htmlBlockPreview?: boolean;
    layout?: TemplateContent;
    sectionWrapper?: boolean;
    colors?: ColorsConfig;
    templateSettings?: TemplateSettingsConfig;
    chrome?: ChromeOptions;
    mergeTags?: MergeTagsConfig;
    logicTags?: LogicTagsConfig;
    displayConditions?: DisplayConditionsConfig;
    onRequest?: OnRequestMedia | null;
    canDropMedia?: ComputedRef<boolean> | null;
    prefetchMedia?: (() => void) | null;
    resolvePreview?: ResolvePreview;
    resolveImageUrl?: ResolveImageUrl | null;
    lint?: false | LintOptions;
    uiLocale?: string;
  };

  translations: Translations;
  fontsManager: UseFontsReturn;

  /**
   * The undo/redo history to use instead of the snapshot one. A collaboration
   * provider brings its own, which sends inverse batches; without one the
   * editor keeps content snapshots.
   */
  history?: UseHistoryReturn;

  /** Auto-save configuration. Pass null to skip auto-save. */
  autoSaveOptions?: {
    onChange: () => void | Promise<void>;
    debounce?: number;
    enabled?: () => boolean;
  } | null;

  /** Feature capabilities exposed to editor components. */
  capabilities?: EditorCapabilities;

  /**
   * Effective DOM root — `Document` in light-DOM mode, `ShadowRoot` when
   * mounted with `shadowDom: true`. Provided via `EDITOR_ROOT_KEY` so
   * shadow-DOM-aware composables (focus trap, popover mount targets, etc.)
   * can read it without reaching for the global `document`. Defaults to
   * `document` if omitted — preserves current light-DOM behavior.
   */
  editorRoot?: Document | ShadowRoot;

  /**
   * Ref pointing at this editor's outer `.tpl` container. When two editors
   * mount on the same page, the document-level keydown listener installed
   * by each `useEditorCore` would otherwise fire on every instance. Passing
   * the container ref lets the active-editor tracker route a keystroke to
   * the instance the user most recently interacted with. Omit for
   * single-editor pages — single-instance mode skips the routing check.
   */
  containerEl?: Ref<HTMLElement | null>;
}

export interface UseEditorCoreReturn {
  /** The root `EDITOR_ROOT_KEY` provides, for the component that provides it. */
  editorRoot: Document | ShadowRoot;
  t: Translations;
  format: UseI18nReturn["format"];
  history: PausableHistory;
  blockActions: UseBlockActionsReturn;
  conditionPreview: UseConditionPreviewReturn;
  autoSave: UseAutoSaveReturn | null;
  resolvedTheme: ComputedRef<"light" | "dark">;
  themeStyles: ComputedRef<Record<string, string>>;
  themeOverrides: Ref<ThemeOverrides>;
  registry: UseBlockRegistryReturn;
  keyboardReorder: UseKeyboardReorderReturn;
  templateLint: UseTemplateLintReturn | null;
  /**
   * Ref bound to the `<div class="tpl-popover-root" />` that the editor's
   * top-level template must render. Provided via `POPOVER_ROOT_KEY` so
   * popovers/toolbars/modals teleport inside the editor's effective DOM
   * root (shadow-aware) instead of escaping to `document.body`.
   */
  popoverRoot: Ref<HTMLElement | null>;
  /**
   * Which merge-tag view the previews use: `true` for Sample, `false` for
   * Label. Returned so the editors can bind the toggle they render in preview
   * mode; block components must read `USE_MERGE_TAG_SAMPLES_KEY` instead, which
   * folds in the surface's editing guard.
   */
  mergeTagSampleMode: Ref<boolean>;
  /** The `resolvePreview` seam, shared by every preview surface. */
  previewResolution: UsePreviewResolutionReturn;
  /** Refresh the topmost open preview surface. */
  refreshPreview: () => void;
  /**
   * Whether the hand-toggled display-condition filter applies. False only while
   * previewing with a configured resolver, which owns what the preview shows.
   * The editors gate the restore button on it so it can't outlive the filter.
   */
  appliesConditionFilter: ComputedRef<boolean>;
  registerCustomBlocks: (definitions: CustomBlockDefinition[]) => void;
  /** Replace the configured merge tags at runtime. */
  setMergeTags: (next: MergeTag[]) => void;
  /** The live merge tags (`setMergeTags` replaces them) and their syntax. */
  mergeTags: ShallowRef<MergeTag[]>;
  mergeTagSyntax: SyntaxPreset;
  destroy: () => void;
}

/**
 * Undo navigation and a version preview both pause autosave. A plain boolean
 * let whichever resumed first release the other's pause, so undo settling
 * during a preview autosaved the previewed version. Each pauser holds the
 * pause until it resumes, and autosave runs again only when all have.
 */
function withCountedPause(autoSave: UseAutoSaveReturn): UseAutoSaveReturn {
  let holds = 0;
  return {
    ...autoSave,
    pause() {
      holds++;
      autoSave.pause();
    },
    resume() {
      if (holds === 0) return;
      holds--;
      if (holds === 0) autoSave.resume();
    },
  };
}

export function useEditorCore(
  options: UseEditorCoreOptions,
): UseEditorCoreReturn {
  const { editor, config, translations, fontsManager } = options;

  // --- i18n ---
  const { t, format } = useI18n(translations);

  // The text a newly inserted block starts with, from three layers, each
  // beating the one before it:
  //
  //   1. author-facing prompts (title / paragraph / button) in the editor UI
  //      locale — they exist to be overwritten, so the chrome's language is
  //      right;
  //   2. recipient-facing text (video alt, countdown labels + expired message)
  //      in the TEMPLATE's `settings.locale` — this ships in the delivered
  //      email, so it follows the email's declared language, which is a
  //      different thing from the editing UI's;
  //   3. the consumer's own `config.blockDefaults`.
  //
  // Deep, not shallow: overriding `button.backgroundColor` must not revert
  // `button.text`. Layers 1 and 2 share no keys, so their order is immaterial;
  // layer 3 must be last.
  //
  // A computed because layer 2's source is editable in Template Settings while
  // the editor is open. Both readers must go through it — the palette injects
  // it, `useBlockActions` gets it as a getter — since a surface left on
  // `config.blockDefaults` silently keeps shipping English.
  const resolvedBlockDefaults = computed<BlockDefaults>(() =>
    deepMergeDefaults(
      deepMergeDefaults(
        deepMergeDefaults(
          localizedBlockDefaults(translations),
          localizedContentDefaults(editor.content.value.settings?.locale),
        ),
        resolveContentDirection(editor.content.value.settings) === "rtl"
          ? { title: { textAlign: "right" }, table: { textAlign: "right" } }
          : {},
      ),
      config.blockDefaults ?? {},
    ),
  );

  // --- UI Theme ---
  editor.setUiTheme(config.uiTheme ?? "auto");
  const uiThemeRef = computed(() => editor.state.uiTheme);
  const { resolvedTheme } = useUiTheme(uiThemeRef);

  // --- Theme styles ---
  const themeOverrides = ref<ThemeOverrides>(config.themeOverrides ?? {});
  const { themeStyles } = useThemeStyles({
    themeOverrides,
    resolvedTheme,
    // The drag ghost's "Drop here" badge reads this, on both entry points.
    // Without it the badge falls through to the CSS literal and renders English
    // whatever the locale is.
    extraStyles: () => ({
      "--tpl-drop-text": `"${translations.canvas.dropHere}"`,
    }),
  });

  // --- History ---
  // Snapshots unless collaboration supplies its own. Its `record` does
  // nothing, so the interceptor that calls it is left out with it.
  const history = pausableHistory(
    options.history ??
      useHistory({
        content: editor.content,
        setContent: (
          content: TemplateContent,
          options?: { markDirty?: boolean },
        ) => editor.setContent(content, options),
        markDirty: () => editor.markDirty(),
      }),
  );
  if (options.history) {
    if (editor.contentReplaced)
      watch(editor.contentReplaced, () => history.clear(), { flush: "sync" });
  } else useHistoryInterceptor(editor, history);

  // --- Block actions ---
  const blockActions = useBlockActions({
    addBlock: editor.addBlock,
    deleteBlock: editor.deleteBlock,
    updateBlock: editor.updateBlock,
    selectBlock: editor.selectBlock,
    findBlockLocation: editor.findBlockLocation,
    blockDefaults: () => resolvedBlockDefaults.value,
  });

  // --- Condition preview ---
  const conditionPreview = useConditionPreview(editor);

  // --- Auto-save ---
  const autoSave =
    options.autoSaveOptions !== null && options.autoSaveOptions !== undefined
      ? withCountedPause(
          useAutoSave({
            content: editor.content,
            isDirty: () => editor.state.isDirty,
            ...options.autoSaveOptions,
          }),
        )
      : null;

  // Pause/resume auto-save during history navigation (undo/redo)
  let stopNavigatingWatch: (() => void) | null = null;
  if (autoSave) {
    stopNavigatingWatch = watch(history.isNavigating, (navigating) => {
      if (navigating) {
        autoSave.pause();
      } else {
        autoSave.resume();
      }
    });
  }

  // --- Keyboard reorder (GitHub-style lift/move/drop via keyboard) ---
  const keyboardReorder = useKeyboardReorder(
    editor,
    { t, format },
    config.customBlocks ?? [],
  );

  // --- Color palette ---
  // Editor-wide color-picker palette. Resolved here, ahead of the block
  // registry, because custom-block color fields are audited against it at
  // definition-registration time (below); it is provided to the component tree
  // further down. Custom-block color fields layer their own presets over this.
  // The resolver is pure, so the warning for a nonsensical config
  // (`allowCustom: false` with no presets) is emitted here — once, at the
  // config surface that owns it.
  const resolvedColors = resolveColorsConfig(config.colors);
  if (resolvedColors.allowCustomIgnored) {
    logger.warn(
      "config.colors.allowCustom: false is ignored without presets — " +
        "keeping the color wheel and hex input so a color can still be chosen.",
    );
  }
  if (resolvedColors.invalidPresets.length > 0) {
    logger.warn(
      "config.colors.presets skipped invalid entries: " +
        `${resolvedColors.invalidPresets.join(", ")} — presets must be hex ` +
        "colors (#rgb or #rrggbb).",
    );
  }
  // Off-palette default-colour audit. Only meaningful when custom colours are
  // locked (`allowCustom: false`): a block/template default outside the palette
  // then paints new blocks a colour no picker can reselect. Warn — do NOT
  // auto-seed the defaults from the palette; the maintainer flagged that as a
  // separate discussion. Pure util, consumer-owned warning — same split as the
  // resolver above.
  if (resolvedColors.allowCustom === false) {
    const offPaletteDefaults = collectOffPaletteDefaults(
      resolvedColors.presets,
      config.blockDefaults,
      config.templateDefaults,
    );
    if (offPaletteDefaults.length > 0) {
      logger.warn(
        "config.colors locks custom colours, but these block/template " +
          "default colours fall outside colors.presets: " +
          `${offPaletteDefaults.join(", ")}. New blocks start on a colour the ` +
          "palette can't reselect — set blockDefaults / templateDefaults from " +
          "the same palette.",
      );
    }
  }

  // --- Template settings panel ---
  // Which settings the panel exposes. Resolved once here, at the config
  // surface that owns it, so the warning for a bad entry is emitted once per
  // editor rather than on every panel render — the same split as the colours
  // above. `TemplateSettings.vue` and `RightSidebar.vue` both read the result.
  const resolvedSettingsFields = resolveTemplateSettingsFields(
    config.templateSettings,
  );
  for (const entry of resolvedSettingsFields.unknown) {
    logger.warn(
      `config.templateSettings.fields: "${entry}" is not a template setting ` +
        `(expected one of ${ALL_TEMPLATE_SETTINGS_FIELDS.join(", ")}) — ` +
        "skipping it.",
    );
  }

  // --- Block registry ---
  const registry = useBlockRegistry();
  registerBuiltInBlocks(registry, BLOCK_COMPONENT_MAP);

  // Per-field color configs are audited ONCE per definition, here at
  // registration — not in `ColorField.vue`, which remounts on every block
  // selection and renders once per repeater item. Keyed by
  // `<block type>:<field path>:<kind>` so re-registering a definition
  // cannot repeat a message — the same
  // once-guard `Sidebar.vue` uses for unknown `paletteBlocks` entries.
  const warnedColorFieldIssues = new Set<string>();

  function registerCustomBlocks(definitions: CustomBlockDefinition[]): void {
    for (const definition of definitions) {
      registry.registerCustom(definition, CustomBlockComponent);
      for (const issue of collectColorFieldIssues(definition, resolvedColors)) {
        if (warnedColorFieldIssues.has(issue.id)) continue;
        warnedColorFieldIssues.add(issue.id);
        logger.warn(issue.message);
      }
    }
  }

  // Register custom blocks provided at init time.
  if (config.customBlocks?.length) {
    registerCustomBlocks(config.customBlocks);
  }

  // --- Keyboard shortcuts ---
  // Register this editor with the page-wide active-instance tracker. On
  // single-editor pages `isActive()` is always true. With two editors
  // mounted, `claim()` runs on pointerdown inside this editor's
  // container, and `handleKeyboard` only forwards when this is the
  // active instance — otherwise a single Cmd+Z would fire both editors'
  // undo handlers.
  const instanceHandle = registerEditorInstance();
  if (getCurrentScope()) {
    onScopeDispose(instanceHandle.dispose);
  }

  if (options.containerEl) {
    const containerEl = options.containerEl;
    useEventListener(
      document,
      "pointerdown",
      (e: PointerEvent) => {
        const target = containerEl.value;
        if (!target) return;
        const path = e.composedPath?.() ?? [];
        if (path.includes(target)) instanceHandle.claim();
      },
      { capture: true },
    );
  }

  // Cmd+S means "persist now". A templates capability owns the shortcut,
  // including any save guard it applies. Without one, flush the auto-save
  // debounce so a consumer persisting from `onChange` receives the latest edit.
  // Read off the capability rather than a new option, the same way the pick
  // session is.
  function handleSaveShortcut(): void {
    const templates = options.capabilities?.templates;
    if (templates) {
      templates.save();
      return;
    }
    autoSave?.flush();
  }

  function handleKeyboard(e: KeyboardEvent): void {
    if (!instanceHandle.isActive()) return;
    handleEditorKeydown(e, {
      history,
      selectBlock: (id) => editor.selectBlock(id),
      getSelectedBlockId: () => editor.state.selectedBlockId,
      deleteBlock: (id) => editor.deleteBlock(id),
      onSave: handleSaveShortcut,
      // Read off the capability rather than a new option, so neither editor has
      // to know about the pick session to get Escape/Enter working.
      isPicking: () =>
        options.capabilities?.savedBlocks?.isPicking.value === true,
      onConfirmPick: () => options.capabilities?.savedBlocks?.confirmPicking(),
      onCancelPick: () => options.capabilities?.savedBlocks?.cancelPicking(),
    });
  }

  // Attach the global keydown listener at the `document` level even in
  // shadow mode. Non-focusable elements (most blocks are bare `<div>`)
  // don't capture focus on click, so after a user clicks a block their
  // active element stays on `document.body` — a subsequent keystroke
  // never reaches the shadow root, only `document`. Listening at
  // `document` keeps Escape / Cmd+Z / Delete shortcuts working in both
  // modes; multi-editor disambiguation is handled inside the listener
  // via `activeEditorTracker`.
  useEventListener(document, "keydown", handleKeyboard);

  // --- Popover mount ---
  // Ref bound by the editor template to `<div class="tpl-popover-root" />`.
  // Null until the template mounts; consumers guard with `v-if="popoverRoot"`.
  const popoverRoot = ref<HTMLElement | null>(null);

  // --- Provides (19 shared keys) ---
  const editorRoot = options.editorRoot ?? document;
  provide(EDITOR_ROOT_KEY, editorRoot);
  provide(POPOVER_ROOT_KEY, popoverRoot);
  provide(LOCALE_CHIP_OPENERS_KEY, new Map());
  provide(TRANSLATIONS_KEY, translations);
  provide(EDITOR_KEY, editor);
  provide(HISTORY_KEY, history);
  provide(BLOCK_ACTIONS_KEY, blockActions);
  provide(CONDITION_PREVIEW_KEY, conditionPreview);
  provide(FONTS_MANAGER_KEY, fontsManager);
  provide(THEME_STYLES_KEY, themeStyles);
  provide(UI_THEME_KEY, resolvedTheme);
  provide(BLOCK_DEFAULTS_KEY, resolvedBlockDefaults);
  provide(UI_LOCALE_KEY, config.uiLocale);
  provide(BLOCK_REGISTRY_KEY, registry);
  provide(CUSTOM_BLOCK_DEFINITIONS_KEY, config.customBlocks ?? []);
  provide(PALETTE_BLOCKS_KEY, config.paletteBlocks);
  provide(COUNTDOWN_PROVIDER_KEY, config.countdown);
  provide(
    HTML_BLOCK_PREVIEW_KEY,
    resolveHtmlBlockPreview(config.htmlBlockPreview),
  );
  provide(LAYOUT_KEY, config.layout);
  provide(SECTION_WRAPPER_KEY, config.sectionWrapper);
  // Editor-wide color-picker palette (resolved + audited above, ahead of the
  // block registry).
  provide(COLORS_KEY, resolvedColors);
  // Which template settings the Settings panel exposes (resolved + warned
  // above). Read by `TemplateSettings.vue` for its cards and by
  // `RightSidebar.vue` for the tab that opens them.
  provide(TEMPLATE_SETTINGS_FIELDS_KEY, resolvedSettingsFields.fields);
  provide(MOBILE_OVERRIDES_KEY, config.chrome?.mobileOverrides !== false);
  // Reactive deduped list of custom-block stylesheets currently in use. The
  // `<CustomBlockStylesheets>` component reads this and renders `<style>` tags
  // into the editor root so authored CSS previews live in the canvas. The
  // renderer's `getCustomBlockStylesheet` resolver covers the export path.
  provide(
    CUSTOM_BLOCK_STYLESHEETS_KEY,
    useCustomBlockStylesheets(editor.content, registry),
  );

  const mergeTagSyntax = resolveSyntax(config.mergeTags?.syntax);

  // `@templatical/types` treats a blank delimiter as unset; the warning for it
  // is emitted here, once, at the config surface (the colours' split above).
  for (const key of ["opener", "closer"] as const) {
    const delimiter = mergeTagSyntax[key];
    if (typeof delimiter === "string" && delimiter.trim() === "") {
      logger.warn(`config.mergeTags.syntax.${key} is blank — ignoring it.`);
    }
  }
  // A blank opener has its own warning above, so this one covers a missing one.
  if (
    typeof mergeTagSyntax.opener !== "string" &&
    typeof mergeTagSyntax.closer === "string" &&
    mergeTagSyntax.closer.trim() !== "" &&
    getSyntaxTriggerChar(mergeTagSyntax) === null
  ) {
    logger.warn(
      "config.mergeTags.syntax.closer has no effect without an opener — " +
        "set opener to turn on autocomplete for this syntax.",
    );
  }

  // Seeded from config and replaced wholesale by `editor.setMergeTags()`.
  // Everything that renders a tag reads this, so a replacement repaints the
  // canvas, the sidebar fields and the built-in picker together.
  const mergeTags = shallowRef<MergeTag[]>(config.mergeTags?.tags ?? []);

  /**
   * Replace the configured merge tags at runtime.
   *
   * A non-array is ignored with a warning rather than throwing: this is
   * reachable from plain JavaScript, and taking the editor down over a bad
   * argument is worse than leaving the previous list in place.
   */
  function setMergeTags(next: MergeTag[]): void {
    if (!Array.isArray(next)) {
      logger.warn(
        `setMergeTags() expects an array of merge tags, received ${typeof next} — ignoring.`,
      );
      return;
    }
    mergeTags.value = next;
  }

  provide(MERGE_TAGS_KEY, mergeTags);
  provide(MERGE_TAG_SYNTAX_KEY, mergeTagSyntax);
  provide(ON_REQUEST_MERGE_TAG_KEY, config.mergeTags?.onRequest ?? null);
  provide(MERGE_TAG_AUTOCOMPLETE_KEY, config.mergeTags?.autocomplete !== false);
  provide(
    MERGE_TAG_SHOW_RAW_VALUE_KEY,
    config.mergeTags?.showRawValue !== false,
  );

  // Which merge-tag view the previews use. Session state only — deliberately
  // not persisted and not a config option: it is a per-look choice.
  //
  // Defaults to Sample **only when a sample exists to show**. With none
  // configured the two views would render identically, so defaulting to Sample
  // would mean an inert toggle and — worse — labels shown without their usual
  // highlight. Every consumer who never sets `sample` therefore sees exactly
  // the previous behaviour, and no toggle at all.
  //
  // Only preview surfaces act on it; `Canvas.vue` gates it behind its own
  // `previewMode`, so editing never sees substituted values. See
  // USE_MERGE_TAG_SAMPLES_KEY.
  const mergeTagSampleMode = ref(
    hasMergeTagSamples(config.mergeTags?.tags ?? []),
  );
  provide(MERGE_TAG_SAMPLE_MODE_KEY, mergeTagSampleMode);

  // The `resolvePreview` seam. Instantiated unconditionally so the injection is
  // always present, but it never calls the hook unless one is configured *and* a
  // preview is showing — `isActive` is the editor's own preview mode.
  //
  // The test-email dialog has its own recipient, so it re-runs resolution
  // through its own instance rather than this one; see `TestEmailModal`.
  //
  // Preview `getContent` composes the embedder shell while previewing. The
  // public instance `getContent()` stays unshelled.
  const previewResolution = usePreviewResolution({
    resolvePreview: config.resolvePreview,
    surface: "preview",
    getContent: () => {
      const raw = editor.content.value;
      if (!editor.state.previewMode) return raw;
      const locale = editor.activeLocale?.value ?? raw.settings.locale ?? "en";
      const localized = resolveLocale(raw, locale);
      return config.layout
        ? applyLayout(
            resolveLocale(config.layout, locale, { missing: "default" }),
            localized,
          )
        : localized;
    },
    isActive: () => editor.state.previewMode,
    getLocale: () =>
      editor.activeLocale?.value ?? editor.content.value.settings.locale,
  });
  provide(PREVIEW_RESOLUTION_KEY, previewResolution);
  provide(RESOLVE_PREVIEW_KEY, config.resolvePreview);
  let dialogPreviewRefresh: (() => void) | null = null;
  provide(REGISTER_DIALOG_PREVIEW_REFRESH_KEY, (refresh) => {
    dialogPreviewRefresh = refresh;
    return () => {
      if (dialogPreviewRefresh === refresh) dialogPreviewRefresh = null;
    };
  });
  const refreshPreview = () =>
    (dialogPreviewRefresh ?? previewResolution.refresh)();

  // Whether the hand-toggled display-condition filter applies. It always does
  // while editing — that is the feature — and while previewing *without* a
  // resolver, which is the simulate-then-preview flow.
  //
  // A configured resolver owns the preview, exactly as it does for merge-tag
  // samples: it has evaluated every condition against real data, so a manual
  // hide layered on top would veto the answer that was asked for, silently and
  // with the restore button still sitting there claiming blocks are hidden.
  //
  // Suppressed rather than `reset()` so the simulation survives leaving the
  // preview: clicking a view toggle must not discard work, least of all when
  // the resolve then fails and the *unresolved* template is what renders.
  //
  // Gated on `isConfigured` rather than a landed result, for the same reason
  // `supersedesSamples` is — keying off `resolved !== null` would flicker the
  // filter and the restore button back on for the duration of every resolve.
  const appliesConditionFilter = computed(
    () => !(editor.state.previewMode && previewResolution.isConfigured),
  );
  provide(APPLIES_CONDITION_FILTER_KEY, appliesConditionFilter);

  // Built-in merge tag picker singleton. Always instantiated so
  // `useMergeTag.requestMergeTag()` can fall through to it whenever
  // static `tags` are configured without an `onRequest` callback. Cost
  // is a ref + ref + closure per editor — negligible.
  const mergeTagPicker = useMergeTagPicker();
  provide(MERGE_TAG_PICKER_KEY, mergeTagPicker);

  // One in-flight flag per editor, shared by every `useMergeTag()` /
  // `useLogicTag()` call in the tree. The rich-text click-outside guard reads
  // it to know a picker is open no matter which host opened it.
  provide(MERGE_TAG_REQUESTING_KEY, ref(false));
  provide(LOGIC_TAG_REQUESTING_KEY, ref(false));

  // Standalone logic tags — separate from merge tags. Native highlighting
  // (LogicMergeTagNode) is always on; these power the dedicated logic picker.
  provide(LOGIC_TAGS_KEY, config.logicTags?.tags ?? []);
  provide(LOGIC_PAIRS_KEY, config.logicTags?.pairs ?? []);
  provide(ON_REQUEST_LOGIC_TAG_KEY, config.logicTags?.onRequest ?? null);
  provide(LOGIC_TAG_PICKER_KEY, useLogicTagPicker());

  provide(ON_REQUEST_MEDIA_KEY, config.onRequest ?? null);
  provide(CAN_DROP_MEDIA_KEY, config.canDropMedia ?? null);
  provide(PREFETCH_MEDIA_KEY, config.prefetchMedia ?? null);

  // Display-only image src resolver (#415). Created once per editor so the
  // per-src cache spans all image-displaying blocks of the instance.
  provide(
    IMAGE_URL_RESOLVER_KEY,
    config.resolveImageUrl
      ? createImageUrlResolver(config.resolveImageUrl)
      : null,
  );

  // `onRequest` replaces the built-in list. The conditions array stays as
  // configured so a host can read it; the settings panel ignores it.
  if (
    config.displayConditions?.onRequest &&
    (config.displayConditions.conditions !== undefined ||
      config.displayConditions.allowCustom !== undefined)
  ) {
    logger.warn(
      "config.displayConditions.onRequest replaces the built-in condition list — conditions and allowCustom are ignored.",
    );
  }
  provide(DISPLAY_CONDITIONS_KEY, config.displayConditions?.conditions ?? []);
  provide(
    ALLOW_CUSTOM_CONDITIONS_KEY,
    config.displayConditions?.allowCustom ?? false,
  );
  provide(
    ON_REQUEST_DISPLAY_CONDITION_KEY,
    config.displayConditions?.onRequest ?? null,
  );

  // Start with empty capabilities, then add configured feature capabilities
  // to this object. Injecting components hold this reference, so a replacement
  // would never reach them.
  provide(CAPABILITIES_KEY, options.capabilities ?? {});

  provide(KEYBOARD_REORDER_KEY, keyboardReorder);

  // --- Template lint (accessibility + structure) ---
  // editor.updateBlock / updateSettings / deleteBlock are wrapped by
  // useHistoryInterceptor, so each fix patch lands as its own undo entry.
  const templateLint: UseTemplateLintReturn | null = isLintFullyDisabled(
    config.lint,
  )
    ? null
    : useTemplateLint({
        content: editor.content,
        get options() {
          return resolveLintOptions({
            ...config,
            content: editor.content.value,
            contentLocale: editor.activeLocale?.value ?? undefined,
          });
        },
        customBlocks: config.customBlocks,
        mergeTagSyntax,
        updateBlock: editor.updateBlock,
        updateSettings: editor.updateSettings,
        deleteBlock: editor.deleteBlock,
      });
  provide(TEMPLATE_LINT_KEY, templateLint);

  // --- Cleanup ---
  function destroy(): void {
    stopNavigatingWatch?.();
    templateLint?.destroy();
    autoSave?.destroy();
    history.destroy();
  }

  return {
    t,
    format,
    editorRoot,
    history,
    blockActions,
    conditionPreview,
    autoSave,
    resolvedTheme,
    themeStyles,
    themeOverrides,
    registry,
    keyboardReorder,
    templateLint,
    popoverRoot,
    mergeTagSampleMode,
    previewResolution,
    refreshPreview,
    appliesConditionFilter,
    registerCustomBlocks,
    setMergeTags,
    mergeTags,
    mergeTagSyntax,
    destroy,
  };
}
