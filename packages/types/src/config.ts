import type { Block, DisplayCondition } from "./blocks";
import type { SyntaxPreset, SyntaxPresetName } from "./merge-tags";
import type { TemplateSettings } from "./template";

export type { DisplayCondition };

export type ViewportSize = "desktop" | "mobile";

export type UiTheme = "light" | "dark" | "auto";

export interface CustomFont {
  name: string;
  url: string;
  fallback?: string;
}

export interface FontsConfig {
  defaultFallback?: string;
  defaultFont?: string;
  customFonts?: CustomFont[];
  /**
   * Restrict which of the seven built-in fonts the font picker offers.
   *
   * - `true` / omitted — every built-in is offered (the default).
   * - `false` — no built-ins; the picker lists only `customFonts`. Use this to
   *   keep authors on an embedded brand kit's typefaces.
   * - `string[]` — an allowlist of built-in names to keep, matched
   *   case-insensitively (`['Georgia', 'arial']`). A name that isn't a built-in
   *   is logged with a warning and skipped — consistent with how
   *   `paletteBlocks` treats an unknown entry — so a typo narrows the list
   *   rather than silently offering all seven.
   *
   * Independent of `customFonts`: excluding the built-ins never removes a custom
   * font, and a custom font can still be the `defaultFont` when every built-in
   * is excluded. Filtering the picker never affects rendering — content already
   * using an excluded built-in still resolves to its proper fallback stack.
   */
  builtIns?: boolean | string[];
}

export interface ColorsConfig {
  /**
   * Preset colors rendered as a clickable grid inside every color picker
   * popover. Each entry is a hex string (`'#0b5cff'`); clicking one applies it,
   * and the preset matching the current value is marked selected (matched
   * case-insensitively). The grid supplements the wheel and hex input unless
   * `allowCustom` is `false`.
   */
  presets?: string[];
  /**
   * Allow free-form color entry — the wheel and hex input — alongside the
   * presets. Defaults to `true`.
   *
   * Set to `false` together with `presets` to lock authors to the preset
   * palette: the popover then offers only the preset grid, with no wheel or hex
   * field (a white-label / brand-kit constraint). Ignored with a warning when
   * no `presets` are configured — hiding the only inputs would leave the picker
   * with no way to choose a color.
   */
  allowCustom?: boolean;
}

export interface TemplateSettingsConfig {
  /**
   * Which template settings the Settings panel exposes.
   *
   * - `true` / omitted — every setting is editable (the default).
   * - `false` — none; the Settings tab itself stops rendering.
   * - `Array<Exclude<keyof TemplateSettings, "locales" | "l10n">>` — an allowlist of settings to keep
   *   (`['width', 'backgroundColor', 'fontFamily']`). A card renders when at
   *   least one of its settings survives, so hiding `locale` removes the
   *   Language card and hiding `preheaderText` removes the Preheader card. An
   *   empty array means none, the same as `false`.
   *
   * The list narrows, it never reorders — settings sit in fixed cards, so
   * unlike `paletteBlocks` there is no order to express. An entry that isn't a
   * `TemplateSettings` member is a compile error for TypeScript callers, and is
   * logged with a warning and skipped at runtime, so a typo narrows the panel
   * rather than silently restoring every setting.
   *
   * Presentation only. Hiding a setting never changes its value: whatever the
   * loaded content carries keeps rendering and keeps round-tripping through
   * `getContent()`. Set the values you hide from the content you hand the
   * editor — `init({ content })`, or your own `templates.load`.
   */
  fields?: boolean | Array<Exclude<keyof TemplateSettings, "locales" | "l10n">>;
}

export interface ExportResult {
  html: string;
  mjml: string;
}

export interface MergeTag {
  label: string;
  value: string;
  /**
   * Optional grouping label used by the built-in merge tag picker to
   * section the list. When no tag in the configured array carries
   * `group`, the picker renders a plain flat list with no headers.
   * Ignored by the renderer and by typing-autocomplete.
   */
  group?: string;
  /**
   * Optional helper text shown beneath the tag in the built-in merge
   * tag picker. Not rendered anywhere else (toolbar, autocomplete,
   * MJML output) and not stored on the inserted document node.
   */
  description?: string;
  /**
   * Example value shown in place of this tag on preview surfaces — e.g.
   * `"Ada"` for `{{first_name}}` — so a preview reads like a delivered
   * email instead of a list of field names.
   *
   * Display-only, and only in the previews' Sample mode: never written to
   * the template, never sent, never present in MJML output. Setting it is
   * the whole opt-in; there is no accompanying flag. A tag without a
   * sample keeps showing its `label`.
   */
  sample?: string;
}

export interface MediaResult {
  url: string;
  alt?: string;
  /**
   * The file's own size in px, when the source knows it. An image block stores
   * it as `naturalWidth` / `naturalHeight` for its aspect-ratio lock, and a
   * section's background image for a hero's shape. Both or neither.
   */
  width?: number;
  height?: number;
}

/**
 * Why the merge-tag chooser opened, handed to {@link MergeTagsConfig.onRequest}.
 *
 * `"insert"` is a new tag at the caret. `"edit"` is the user activating a tag
 * that is already in the content, asking to swap it for another one.
 */
export interface MergeTagRequestContext {
  reason: "insert" | "edit";
  /**
   * The tag being replaced. Present only when `reason` is `"edit"` AND the
   * token in the content resolves against `tags` — a token that matches no
   * configured tag still opens the chooser, with nothing to preselect.
   */
  current?: MergeTag;
}

export interface MergeTagsConfig {
  syntax?: SyntaxPresetName | SyntaxPreset;
  tags?: MergeTag[];
  /**
   * Consumer-owned chooser. Called both to insert a tag at the caret and to
   * replace one already in the content — `context.reason` says which. Return
   * the chosen tag, or `null` to cancel.
   *
   * The parameter is optional, so an existing zero-argument implementation
   * keeps working unchanged.
   */
  onRequest?: (context?: MergeTagRequestContext) => Promise<MergeTag | null>;
  /**
   * Whether a tag's tooltip reveals the raw token behind its label. Defaults
   * to `true`, which suits a readable syntax like `{{first_name}}` — the
   * tooltip tells an author which field they are looking at.
   *
   * Set `false` when `value` is an internal identifier (an opaque id resolved
   * by your backend) that an author should never see. Display-only: the token
   * is unchanged in stored content and in the rendered output.
   */
  showRawValue?: boolean;
  /**
   * Enables typing-based autocomplete in rich text blocks and in every
   * merge-tag-enabled input/textarea field (toolbars, template settings,
   * custom-block text fields). When the user types the syntax opener
   * (e.g. `{{`), a popup lists matching `tags`. Both surfaces share the
   * same popup, so behavior is identical.
   *
   * Defaults to `true`. Effective only when `tags` is non-empty AND
   * `syntax` is a built-in preset or a custom syntax with an `opener`
   * (a custom syntax without one has no autocomplete).
   */
  autocomplete?: boolean;
}

/**
 * A standalone logic tag — a control-flow token (e.g. `{% else %}`) inserted
 * at the cursor. Distinct from data merge tags; rendered as a keyword badge.
 */
export interface LogicTag {
  label: string;
  value: string;
  /** Optional grouping label used to section the logic picker. */
  group?: string;
  /** Optional helper text shown beneath the tag in the picker. */
  description?: string;
}

/**
 * A paired logic construct — an opening tag (`before`) and its matching closer
 * (`after`), e.g. `{% if vip %}` … `{% endif %}`. Selecting one inserts both
 * pills at once, wrapping the selection (or with the caret placed between
 * them). Shares its `before`/`after` shape with `DisplayCondition`.
 */
export interface LogicPair {
  label: string;
  /** Opening logic tag, including delimiters (e.g. `{% if vip %}`). */
  before: string;
  /** Closing logic tag, including delimiters (e.g. `{% endif %}`). */
  after: string;
  /** Optional grouping label used to section the logic picker. */
  group?: string;
  /** Optional helper text shown beneath the pair in the picker. */
  description?: string;
}

/**
 * Standalone logic-tag configuration, independent of `mergeTags`. `tags` are
 * single control-flow tokens inserted at the cursor; `pairs` are open/close
 * constructs inserted around the selection. Both appear in the built-in logic
 * picker, grouped together by `group`. Typed/pasted logic highlighting is
 * always on regardless of this.
 */
export interface LogicTagsConfig {
  tags?: LogicTag[];
  pairs?: LogicPair[];
  /**
   * Consumer-owned picker. When set, the "Insert logic" affordance calls this
   * instead of the built-in logic picker — return the chosen tag/pair (or
   * `null` to cancel). Mirrors `MergeTagsConfig.onRequest`; lets consumers use
   * their own UI and custom syntax. Precedence: `onRequest` → built-in picker.
   */
  onRequest?: () => Promise<LogicTag | LogicPair | null>;
}

/**
 * What {@link DisplayConditionsConfig.onRequest} receives. `current` and
 * `block` are copies; mutating them changes nothing in the editor.
 */
export interface DisplayConditionRequestContext {
  /** The block's current condition, or absent when it has none. A copy. */
  current?: DisplayCondition;
  /** The block the condition is for. A copy; mutating it changes nothing. */
  block: Block;
}

export interface DisplayConditionsConfig {
  /**
   * Preset conditions for the built-in list. Ignored when `onRequest` is set.
   */
  conditions?: DisplayCondition[];
  /** Raw before/after boxes in the built-in list. Ignored when `onRequest` is set. */
  allowCustom?: boolean;
  /**
   * Host-owned condition builder. When set, the block settings call this
   * instead of the built-in condition list — `conditions` and `allowCustom`
   * are ignored. Return the condition to store, or `null` to cancel.
   */
  onRequest?: (
    context: DisplayConditionRequestContext,
  ) => Promise<DisplayCondition | null>;
}

export interface ThemeOverrides {
  bg?: string;
  bgElevated?: string;
  bgHover?: string;
  bgActive?: string;
  border?: string;
  borderLight?: string;
  text?: string;
  textMuted?: string;
  textDim?: string;
  primary?: string;
  primaryHover?: string;
  primaryLight?: string;
  secondary?: string;
  secondaryHover?: string;
  secondaryLight?: string;
  success?: string;
  successLight?: string;
  warning?: string;
  warningLight?: string;
  danger?: string;
  dangerLight?: string;
  canvasBg?: string;
  dark?: Omit<ThemeOverrides, "dark">;
}

/**
 * The `code` any provider sends in a refusal. Codes read by the editor and AI
 * features are named here; collaboration refusal codes flow through
 * `CollaborationConflict`. Provider-defined strings also reach `SdkError.code`.
 */
export type SdkErrorCode =
  | "limit_reached"
  | "feature_unavailable"
  | "not_found"
  | "content_too_large"
  | "rate_limited"
  | "ai_turn_running"
  | "ai_output_invalid"
  | "ai_provider_error"
  | "unknown_locale"
  | "not_ready"
  | "unmounted"
  | "container_not_found"
  | "render_unavailable"
  | "provider_disabled"
  | "invalid_config"
  | "block_missing"
  | "invalid_operation"
  | "translation_running"
  | "invalid_source"
  | "invalid_request"
  | "translation_failed"
  | "schema_version_unsupported"
  | "schema_version_invalid"
  | "invalid_template"
  | "block_exists"
  | "anchor_missing"
  | "precondition_failed"
  | "lock_held"
  | "locked_by_others"
  | "lock_lost"
  | (string & {});

export interface SdkErrorOptions {
  code?: SdkErrorCode;
  statusCode?: number;
  details?: Readonly<Record<string, unknown>>;
  cause?: unknown;
}

export class SdkError extends Error {
  /**
   * The refusal's other fields, when it has any: `{ limit, resetsAt }` on
   * `limit_reached`. Absent otherwise, so `"details" in error` says whether
   * there are some.
   */
  declare readonly details?: Readonly<Record<string, unknown>>;

  readonly statusCode?: number;
  readonly code?: SdkErrorCode;

  constructor(message: string, options: SdkErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = "SdkError";
    this.statusCode = options.statusCode;
    this.code = options.code;
    if (
      options.details !== undefined &&
      Object.keys(options.details).length > 0
    ) {
      this.details = options.details;
    }
  }
}

/**
 * A `429`: too many requests. `retryAfterMs` is how long to wait, from the
 * response's `Retry-After` (seconds or an HTTP date), a second when it is
 * missing. Every BYO provider may reject with one; the editor says to try
 * again in a moment.
 */
export class ThrottledError extends SdkError {
  readonly retryAfterMs: number;

  constructor(
    message: string,
    options: SdkErrorOptions & { retryAfterMs: number },
  ) {
    super(message, {
      ...options,
      statusCode: 429,
      code: options.code ?? "rate_limited",
    });
    this.name = "ThrottledError";
    this.retryAfterMs = options.retryAfterMs;
  }
}
