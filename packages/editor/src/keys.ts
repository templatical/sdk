import {
  inject,
  shallowRef,
  type InjectionKey,
  type ComputedRef,
  type Ref,
  type ShallowRef,
} from "vue";
import type {
  UseHistoryReturn,
  UseBlockActionsReturn,
  UseConditionPreviewReturn,
} from "@templatical/core";
import type { PaletteEntry } from "./utils/resolvePaletteBlocks";
import type {
  BlockDefaults,
  CountdownProvider,
  CustomBlockDefinition,
  DisplayCondition,
  DisplayConditionRequestContext,
  LogicPair,
  LogicTag,
  MergeTag,
  MergeTagRequestContext,
  ResolvePreview,
  SyntaxPreset,
  TemplateContent,
  LocaleCoverage,
  OnRequestMedia,
} from "@templatical/types";
import type { Translations } from "./i18n";
import type { UseSavedBlocksReturn } from "@templatical/core";
import type { BaseEditorReturn } from "./composables/useEditorCore";
import type { ImageUrlResolver } from "./composables/useImageUrlResolver";
import type { UseFontsReturn } from "./composables/useFonts";
import type { UseAiFeatureReturn } from "./composables/useAiFeature";
import type { UseBlockRegistryReturn } from "./composables/useBlockRegistry";
import type { UseKeyboardReorderReturn } from "./composables/useKeyboardReorder";
import type { EditorCapabilities } from "./types/editor-capabilities";

// ---------------------------------------------------------------------------
// Shared keys (provided by useEditorCore, consumed by all components)
// ---------------------------------------------------------------------------

export const TRANSLATIONS_KEY: InjectionKey<Translations> =
  Symbol("translations");

/** The states a block's status popover can explain for a localization finding. */
export type LocaleChipTarget = "missing" | "stale" | "tags-differ";

/** Opens a block's status popover, on a finding's own state when given. */
export const LOCALE_CHIP_OPENERS_KEY: InjectionKey<
  Map<string, (target?: LocaleChipTarget) => void>
> = Symbol("localeChipOpeners");

export const LOCALIZATION_KEY: InjectionKey<
  | {
      locales: string[];
      doNotTranslate?: string[];
      languageNames?: Record<string, string>;
    }
  | undefined
> = Symbol("localization");

/** Languages in which an ancestor section excludes its descendants. */
export const ANCESTOR_HIDDEN_LOCALES_KEY: InjectionKey<
  ComputedRef<ReadonlySet<string>>
> = Symbol("ancestorHiddenLocales");

export const EDITOR_KEY: InjectionKey<BaseEditorReturn> = Symbol("editor");

/** Host image source used by the countdown canvas and palette. */
export const COUNTDOWN_PROVIDER_KEY: InjectionKey<
  CountdownProvider | undefined
> = Symbol("countdownProvider");

/**
 * The AI feature, for chrome deep in the tree (the paragraph toolbar's
 * rewrite menu). Provided by `Editor.vue` only while an `ai` provider is set.
 */
export const AI_FEATURE_KEY: InjectionKey<UseAiFeatureReturn> =
  Symbol("aiFeature");

export const TRANSLATION_FEATURE_KEY: InjectionKey<
  import("./composables/useTranslationFeature").UseTranslationFeatureReturn
> = Symbol("translationFeature");

/**
 * The active language view's coverage, `null` in the default view. One pass
 * per change serves the header trigger, the language bar and its Translate
 * counts. Provided by `Editor.vue`.
 */
export const ACTIVE_LOCALE_COVERAGE_KEY: InjectionKey<
  ComputedRef<LocaleCoverage | null>
> = Symbol("activeLocaleCoverage");

/**
 * The active language's projection of the whole template, one per change for
 * the few readers that need all of it (a "match image" hero's band width).
 * Provided by `Editor.vue`.
 */
export const LOCALIZED_CONTENT_KEY: InjectionKey<ComputedRef<TemplateContent>> =
  Symbol("localizedContent");

export const LOCALE_ACTIONS_KEY: InjectionKey<
  import("./composables/useLocaleActions").UseLocaleActionsReturn
> = Symbol("localeActions");

export const HISTORY_KEY: InjectionKey<UseHistoryReturn> = Symbol("history");

export const BLOCK_ACTIONS_KEY: InjectionKey<UseBlockActionsReturn> =
  Symbol("blockActions");

export const CONDITION_PREVIEW_KEY: InjectionKey<UseConditionPreviewReturn> =
  Symbol("conditionPreview");

/**
 * Whether the hand-toggled display-condition filter applies on this surface —
 * provided per-surface, exactly like `USE_MERGE_TAG_SAMPLES_KEY`, and for the
 * same reason: the rule folds in both `previewMode` and whether a resolver owns
 * the preview, so a component that re-derived it from `CONDITION_PREVIEW_KEY`
 * plus the editor's `previewMode` could get one half wrong on its own.
 *
 * Absent means "applies" — a surface with no provider filters as it always has.
 */
export const APPLIES_CONDITION_FILTER_KEY: InjectionKey<ComputedRef<boolean>> =
  Symbol("appliesConditionFilter");

export const FONTS_MANAGER_KEY: InjectionKey<UseFontsReturn> =
  Symbol("fontsManager");

export const THEME_STYLES_KEY: InjectionKey<
  ComputedRef<Record<string, string>>
> = Symbol("themeStyles");

export const UI_THEME_KEY: InjectionKey<ComputedRef<string>> =
  Symbol("tplUiTheme");

/**
 * The editor's UI locale, exactly as the consumer passed it to
 * `init({ uiLocale })` — unresolved, so it may be unsupported or malformed.
 *
 * For `Intl` formatting only. Translated *strings* come from
 * `TRANSLATIONS_KEY`, which is already resolved to a supported bundle; this is
 * for the labels `Intl` builds itself (dates), where the browser's own locale
 * would otherwise win and disagree with the surrounding chrome. Always format
 * through `formatAbsoluteDateTime`, which guards the malformed case.
 *
 * Not the template's `settings.locale` — that is the *email's* language and
 * belongs to content, not chrome.
 */
export const UI_LOCALE_KEY: InjectionKey<string | undefined> =
  Symbol("tplUiLocale");

// A ref, not a plain object: the recipient-facing half of these defaults
// (video alt, countdown labels) tracks the template's own `settings.locale`,
// which the author can change while the editor is open. Read it at insert
// time — a value destructured at setup goes stale.
export const BLOCK_DEFAULTS_KEY: InjectionKey<ComputedRef<BlockDefaults>> =
  Symbol("blockDefaults");

export const BLOCK_REGISTRY_KEY: InjectionKey<UseBlockRegistryReturn> =
  Symbol("blockRegistry");

export const CUSTOM_BLOCK_DEFINITIONS_KEY: InjectionKey<
  CustomBlockDefinition[]
> = Symbol("customBlockDefinitions");

/**
 * Consumer-supplied block-palette allowlist + order (`config.paletteBlocks`).
 * `undefined` means the default full palette. Consumed by `Sidebar.vue`.
 */
export const PALETTE_BLOCKS_KEY: InjectionKey<
  readonly PaletteEntry[] | undefined
> = Symbol("paletteBlocks");

/**
 * Whether HTML blocks render a live sandboxed-iframe preview in the canvas
 * (`config.htmlBlockPreview`), normalized to a boolean. `false` (the default)
 * keeps the static placeholder card. Consumed by `HtmlBlock.vue`.
 */
export const HTML_BLOCK_PREVIEW_KEY: InjectionKey<boolean> =
  Symbol("htmlBlockPreview");

/**
 * Embedder layout overlay (`config.layout`). Provided by `useEditorCore`.
 * `undefined` when the host configured none. Consumed by preview surfaces
 * and the section toolbar; never written into editor content.
 */
export const LAYOUT_KEY: InjectionKey<TemplateContent | undefined> =
  Symbol("layout");

/**
 * Whether the section toolbar offers Add wrapper (`config.sectionWrapper`).
 * Provided by `useEditorCore`. `undefined` when the host configured none,
 * which is on (`!== false`). Consumed by `SectionToolbar`. Own key — not
 * folded into `LAYOUT_KEY`.
 */
export const SECTION_WRAPPER_KEY: InjectionKey<boolean | undefined> =
  Symbol("sectionWrapper");

/**
 * Consumer-supplied color-picker palette (`config.colors`), normalized to
 * `{ presets, allowCustom, allowCustomIgnored }` by `resolveColorsConfig`.
 * Provided by `useEditorCore`, consumed by every `ColorPicker`. The inject
 * default (`DEFAULT_RESOLVED_COLORS` = `{ presets: [], allowCustom: true,
 * allowCustomIgnored: false }`) makes an unconfigured picker render exactly
 * as before.
 */
export const COLORS_KEY: InjectionKey<
  import("./utils/resolveColorsConfig").ResolvedColors
> = Symbol("colors");

/**
 * The template settings the panel may render (`config.templateSettings.fields`),
 * resolved to a set of `TemplateSettings` member names by
 * `resolveTemplateSettingsFields`. Provided by `useEditorCore`, consumed by
 * `TemplateSettings.vue` for its cards and by `RightSidebar.vue` for the
 * Settings tab.
 *
 * Consumers inject with `ALL_TEMPLATE_SETTINGS_FIELDS` as the default, never an
 * empty set: the key is absent for anyone who configured nothing, and this
 * config only ever narrows.
 */
export const TEMPLATE_SETTINGS_FIELDS_KEY: InjectionKey<
  ReadonlySet<import("./utils/templateSettingsFields").TemplateSettingsField>
> = Symbol("templateSettingsFields");

/** Whether the block properties panel shows the Mobile section. */
export const MOBILE_OVERRIDES_KEY: InjectionKey<boolean> =
  Symbol("mobileOverrides");

export const CUSTOM_BLOCK_STYLESHEETS_KEY: InjectionKey<ComputedRef<string[]>> =
  Symbol("customBlockStylesheets");

/**
 * The configured merge tags, as a ref so `editor.setMergeTags()` repaints
 * everything that renders one. `useEditorCore` is the only writer.
 *
 * `shallowRef`, not `ref`: the list is replaced wholesale, and a deep proxy
 * would make an in-place `push` by a consumer holding the original array
 * behave differently from the same push today. Consumers must go through
 * `setMergeTags`.
 */
export const MERGE_TAGS_KEY: InjectionKey<ShallowRef<MergeTag[]>> =
  Symbol("mergeTags");

/**
 * Inject default for {@link MERGE_TAGS_KEY} — headless callers and tests mount
 * components with no editor above them. Shared rather than allocated per call,
 * and never written: an editor always provides its own ref.
 */
export const NO_MERGE_TAGS: ShallowRef<MergeTag[]> = shallowRef([]);

export const MERGE_TAG_SYNTAX_KEY: InjectionKey<SyntaxPreset> =
  Symbol("mergeTagSyntax");

export const ON_REQUEST_MERGE_TAG_KEY: InjectionKey<
  ((context?: MergeTagRequestContext) => Promise<MergeTag | null>) | null
> = Symbol("onRequestMergeTag");

export const MERGE_TAG_AUTOCOMPLETE_KEY: InjectionKey<boolean> = Symbol(
  "mergeTagAutocomplete",
);

/**
 * Whether a merge tag's tooltip reveals the raw token behind its label.
 * Resolved once from `mergeTags.showRawValue` and read by every surface that
 * renders a tag, so a chip in a sidebar field and a chip on the canvas cannot
 * disagree about whether the token is visible.
 */
export const MERGE_TAG_SHOW_RAW_VALUE_KEY: InjectionKey<boolean> = Symbol(
  "mergeTagShowRawValue",
);

/**
 * The user's choice between the previews' two merge-tag views: `true` for
 * Sample (tags replaced by their `MergeTag.sample`, rendered as ordinary text)
 * and `false` for Label (tags shown as their label with the usual cue).
 *
 * Session state owned by `useEditorCore` and driven by a toggle that exists
 * only on preview surfaces. Defaults to Sample.
 */
export const MERGE_TAG_SAMPLE_MODE_KEY: InjectionKey<Ref<boolean>> =
  Symbol("mergeTagSampleMode");

/**
 * Whether **the current render surface** substitutes samples.
 *
 * Provided per surface rather than globally, and that is the whole point:
 * substitution must never happen while editing, so `Canvas.vue` folds in its
 * `previewMode` flag and provides `false` whenever the canvas is editable, no
 * matter what the mode ref says. Preview surfaces provide the mode directly.
 *
 * Block components inject **this** key. They must never read
 * `MERGE_TAG_SAMPLE_MODE_KEY`, which would bypass the editing guard.
 */
export const USE_MERGE_TAG_SAMPLES_KEY: InjectionKey<ComputedRef<boolean>> =
  Symbol("useMergeTagSamples");

/**
 * Whether **the current render surface** is showing content a `resolvePreview`
 * hook returned, rather than the template itself.
 *
 * Provided per surface, like `USE_MERGE_TAG_SAMPLES_KEY`: `Canvas.vue` folds in
 * its `previewMode`, and `BlockPreviewCanvas` takes it as a prop because the
 * test-email dialog owns a separate resolution instance. Rich text reads it to
 * render the tags a host resolved in place as plain text
 * (`unwrapHtmlResolvedMergeTags`). Absent means `false`.
 */
export const SHOWS_RESOLVED_PREVIEW_KEY: InjectionKey<ComputedRef<boolean>> =
  Symbol("showsResolvedPreview");

/** Whether this block-rendering surface permits edits to the live template. */
export const READ_ONLY_SURFACE_KEY: InjectionKey<ComputedRef<boolean>> =
  Symbol("readOnlySurface");

/**
 * The `resolvePreview` seam — resolved content plus its loading and failure
 * state. Provided by `useEditorCore` so every preview surface shares one
 * lifecycle; `null` when the consumer configured no hook.
 *
 * Surfaces read `content` from here instead of `editor.content`, and gate the
 * Sample/Label toggle on `supersedesSamples`.
 */
/**
 * The raw `config.resolvePreview` hook.
 *
 * Provided alongside PREVIEW_RESOLUTION_KEY because the test-email dialog needs
 * its **own** resolution instance — it resolves for the selected recipient,
 * which the editor's canvas has no notion of — and so cannot reuse the shared
 * one. `undefined` when the consumer configured no hook.
 */
export const RESOLVE_PREVIEW_KEY: InjectionKey<ResolvePreview | undefined> =
  Symbol("resolvePreview");

/** Registers the dialog's resolver as the topmost preview while it is open. */
export const REGISTER_DIALOG_PREVIEW_REFRESH_KEY: InjectionKey<
  (refresh: () => void) => () => void
> = Symbol("registerDialogPreviewRefresh");

export const PREVIEW_RESOLUTION_KEY: InjectionKey<
  import("./composables/usePreviewResolution").UsePreviewResolutionReturn | null
> = Symbol("previewResolution");

/**
 * Singleton state for the built-in merge tag picker modal. Provided by
 * `useEditorCore`, consumed by `useMergeTag.requestMergeTag()` (to open
 * the modal as a fall-through when only `mergeTags.tags` is configured)
 * and by `MergeTagPickerModal.vue` (to render and resolve).
 */
export const MERGE_TAG_PICKER_KEY: InjectionKey<
  import("./composables/useMergeTagPicker").UseMergeTagPickerReturn
> = Symbol("mergeTagPicker");

/**
 * One "a merge tag request is in flight" flag per editor, provided by
 * `useEditorCore` and injected by every `useMergeTag()` call.
 *
 * Shared, not per-call: `useRichTextEditor.handleClickOutside` suppresses
 * editor teardown while this is set, because the picker modal mounts in the
 * popover root — outside `.tpl-text-editor-wrapper`. A ref private to one
 * `useMergeTag()` instance leaves that guard blind to a picker opened from
 * any other host (the link dialog's URL field), so the click on a picker row
 * tears the block out of edit mode and the pending insert then no-ops on its
 * own disposal guard. Falls back to a private ref for headless callers.
 */
export const MERGE_TAG_REQUESTING_KEY: InjectionKey<Ref<boolean>> =
  Symbol("mergeTagRequesting");

/** Logic-tag counterpart of {@link MERGE_TAG_REQUESTING_KEY}. */
export const LOGIC_TAG_REQUESTING_KEY: InjectionKey<Ref<boolean>> =
  Symbol("logicTagRequesting");

// ---------------------------------------------------------------------------
// Logic tags — a standalone feature, separate from merge tags. Native
// highlighting (LogicMergeTagNode) is always on; these drive the dedicated
// logic picker + insertion.
// ---------------------------------------------------------------------------

export const LOGIC_TAGS_KEY: InjectionKey<LogicTag[]> = Symbol("logicTags");

export const LOGIC_PAIRS_KEY: InjectionKey<LogicPair[]> = Symbol("logicPairs");

/**
 * Singleton state for the built-in logic picker modal. Provided by
 * `useEditorCore`, consumed by `useLogicTag.requestLogicTag()` (to open the modal)
 * and by `LogicTagPickerModal.vue` (to render and resolve).
 */
export const LOGIC_TAG_PICKER_KEY: InjectionKey<
  import("./composables/useLogicTagPicker").UseLogicTagPickerReturn
> = Symbol("logicPicker");

export const ON_REQUEST_LOGIC_TAG_KEY: InjectionKey<
  (() => Promise<LogicTag | LogicPair | null>) | null
> = Symbol("onRequestLogic");

export const ON_REQUEST_MEDIA_KEY: InjectionKey<OnRequestMedia | null> =
  Symbol("media.onRequest");

/**
 * Whether a dropped image file may be uploaded. Distinct from Browse: a
 * read-only provider (`create: false`) still opens the library, but the
 * drop zone must not highlight. True when a host `media.onRequest` is set
 * (the callback receives `files`) or when `provider.create` is a function.
 *
 * `null` when neither a provider nor a callback is configured — image
 * fields stay URL-only and drop is off. Injected as a computed; consumed
 * by `useMediaDropField` with a `null` default.
 */
export const CAN_DROP_MEDIA_KEY: InjectionKey<ComputedRef<boolean> | null> =
  Symbol("canDropMedia");

/**
 * Starts downloading the built-in media library before Browse opens it, for a
 * Browse button's hover and focus. `null` when Browse does not open the
 * built-in library (no provider, or a host `media.onRequest` that wins).
 */
export const PREFETCH_MEDIA_KEY: InjectionKey<(() => void) | null> =
  Symbol("prefetchMedia");

/**
 * Per-editor display-only image URL resolver (`config.resolveImageUrl`),
 * wrapped with a per-src cache by `createImageUrlResolver`. `null` when the
 * host doesn't resolve — the canvas then displays canonical src values
 * verbatim. Consumed via `useResolvedImageSrc` in image-displaying blocks.
 */
export const IMAGE_URL_RESOLVER_KEY: InjectionKey<ImageUrlResolver | null> =
  Symbol("imageUrlResolver");

export const DISPLAY_CONDITIONS_KEY: InjectionKey<DisplayCondition[]> =
  Symbol("displayConditions");

export const ALLOW_CUSTOM_CONDITIONS_KEY: InjectionKey<boolean> = Symbol(
  "allowCustomConditions",
);

export const ON_REQUEST_DISPLAY_CONDITION_KEY: InjectionKey<
  | ((
      context: DisplayConditionRequestContext,
    ) => Promise<DisplayCondition | null>)
  | null
> = Symbol("onRequestDisplayCondition");

export const CAPABILITIES_KEY: InjectionKey<EditorCapabilities> =
  Symbol("capabilities");

export const KEYBOARD_REORDER_KEY: InjectionKey<UseKeyboardReorderReturn> =
  Symbol("keyboardReorder");

export const TEMPLATE_LINT_KEY: InjectionKey<
  import("./composables/useTemplateLint").UseTemplateLintReturn | null
> = Symbol("templateLint");

/** Absent in a bare mount, where the panel links to each issue's own `reference`. */
export const LINT_REFERENCE_KEY: InjectionKey<
  import("./utils/createLintReferenceResolver").LintReferenceResolver
> = Symbol("lintReference");

export interface SizeCheckContext {
  renderHtml: () => Promise<string>;
  canRenderHtml: () => boolean;
  options: import("@templatical/quality").LintOptions;
}

export const SIZE_CHECK_KEY: InjectionKey<SizeCheckContext> =
  Symbol("sizeCheck");

/**
 * The editor's effective DOM root — `Document` in light-DOM mode, `ShadowRoot`
 * when `shadowDom: true`. Composables that read `document.activeElement`,
 * popup mount targets, etc. should inject this and use the root-aware API
 * (both `Document` and `ShadowRoot` expose `activeElement` etc.).
 */
export const EDITOR_ROOT_KEY: InjectionKey<Document | ShadowRoot> =
  Symbol("editorRoot");

/**
 * Mount target for popovers, toolbars, and modal dialogs — never
 * `document.body`. Provided by `useEditorCore` as a ref bound
 * to a `<div class="tpl-popover-root" />` rendered at the top level of the
 * editor template. Teleports use `:to="popoverRoot"` so popups land inside
 * the editor's effective root — `document` in light-DOM mode, `ShadowRoot`
 * when `shadowDom: true` — instead of escaping the shadow boundary.
 *
 * Null until the editor's template mounts; consumers must guard with
 * `v-if="popoverRoot"` before passing to `<Teleport>`.
 */
export const POPOVER_ROOT_KEY: InjectionKey<Ref<HTMLElement | null>> =
  Symbol("popoverRoot");

/**
 * Reactive saved-blocks state, provided by `useSavedBlocksFeature` when a
 * `SavedBlocksProvider` is configured. Storage lives behind the provider.
 */
export const SAVED_BLOCKS_KEY: InjectionKey<UseSavedBlocksReturn> =
  Symbol("savedBlocks");

/**
 * True when a lazily loaded dialog replaces the loading shell that was already
 * on screen. `TplModal` then skips the panel's scale-in, so the swap reads as
 * the content arriving rather than a second dialog opening. Provided by the
 * wrapper that owns the shell; absent everywhere else.
 */
export const MODAL_SETTLED_KEY: InjectionKey<Readonly<Ref<boolean>>> =
  Symbol("modalSettled");

// ---------------------------------------------------------------------------
// Helper for required injections with explicit null default + throw
// ---------------------------------------------------------------------------

export function requireInject<T>(
  key: InjectionKey<T>,
  componentName: string,
): T {
  const value = inject(key, null) as T | null;
  if (value === null || value === undefined) {
    throw new Error(
      `${componentName} requires a provider for ${key.description ?? "unknown key"}. Ensure it renders inside the editor, below Editor.vue.`,
    );
  }
  return value;
}
