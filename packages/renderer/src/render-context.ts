import type {
  Block,
  BlockType,
  ContentDirection,
  CustomFont,
} from "@templatical/types";
import { resolveFontStack } from "@templatical/types/internal";
import pkg from "../package.json" with { type: "json" };

/**
 * A function type that renders a single block to MJML markup.
 */
export type BlockRenderer = (block: Block, context: RenderContext) => string;

/**
 * Per-block-type renderer overrides, keyed by `block.type`. An entry replaces the
 * built-in renderer for that type wholesale — including its hidden-on-all-
 * viewports check, which becomes the override's responsibility.
 *
 * Generalises `renderCustomBlock`, which handles one block type. A backend can
 * inject renderers for server-generated countdown GIFs or composited video
 * thumbnails while retaining the built-in output for every other block type.
 */
export type BlockRendererMap = Partial<Record<BlockType, BlockRenderer>>;

/**
 * The template's text defaults, as `<mj-attributes>` applies them to every
 * `mj-text`. Markup that classic Outlook renders in its own table (the menu's
 * Outlook-only cells) declares them again, because Word doesn't carry a
 * parent's font or colour into a table cell.
 */
export interface DocumentTextDefaults {
  /** The resolved font stack of `settings.fontFamily`. */
  fontFamily?: string;
  /** `settings.textColor`, when set. */
  color?: string;
}

/** Link defaults carried into built-in text renderers. */
export interface DocumentLinkDefaults {
  color?: string;
  /** Unset leaves a link's decoration to the host stylesheet, for fragment callers. */
  underline?: boolean;
}

export const DEFAULT_SOCIAL_ICONS_BASE_URL = `https://cdn.jsdelivr.net/npm/@templatical/renderer@${pkg.version}/assets/social`;

/** Fallback stack used when {@link RenderContextOptions.defaultFallback} is unset. */
export const DEFAULT_FALLBACK_FONT = "Arial, sans-serif";

/**
 * Options for `new RenderContext(...)`. Only `containerWidth` is required;
 * every other field defaults to what `renderToMjml` uses when its own option
 * is unset.
 */
export interface RenderContextOptions {
  /**
   * The column's share of the body width, ignoring any padding or border
   * around it. Emitted as the pixel width of a `"full"` image or video, which
   * MJML then caps at the real box (`contentWidth`).
   */
  containerWidth: number;
  /**
   * The whole pixels MJML gives this container's content. Defaults to
   * `containerWidth`, a container with nothing around it.
   */
  contentWidth?: number;
  /** Custom fonts a lone family resolves against. Defaults to `[]`. */
  customFonts?: CustomFont[];
  /**
   * Fallback stack appended after a custom font without its own `fallback`,
   * or after a single family that isn't a built-in. Defaults to
   * `"Arial, sans-serif"`.
   */
  defaultFallback?: string;
  /** Whether HTML blocks render. Defaults to `true`. */
  allowHtmlBlocks?: boolean;
  /**
   * Map of custom block id → pre-rendered HTML, populated by `renderToMjml`
   * before the synchronous render pass. Defaults to an empty map.
   */
  customBlockHtml?: ReadonlyMap<string, string>;
  /**
   * Base URL (no trailing slash) for the social icon PNG assets. Defaults to
   * the version-pinned jsDelivr mirror of this package.
   */
  socialIconsBaseUrl?: string;
  /** Per-block-type renderer overrides. Defaults to none. */
  blockRenderers?: BlockRendererMap;
  /** Writing direction of the email. Defaults to `"ltr"`. */
  contentDirection?: ContentDirection;
  /** See {@link DocumentTextDefaults}. Defaults to `{}`. */
  documentText?: DocumentTextDefaults;
  /**
   * Column cap widths collected during rendering. Defaults to a new set;
   * nested contexts share it.
   */
  columnWidths?: Set<number>;
  /** See {@link DocumentLinkDefaults}. Defaults to `{}`. */
  documentLink?: DocumentLinkDefaults;
}

/**
 * Immutable context passed through the block rendering chain.
 */
export class RenderContext {
  /**
   * The column's share of the body width, ignoring any padding or border
   * around it. Emitted as the pixel width of a `"full"` image or video, which
   * MJML then caps at the real box ({@link contentWidth}).
   */
  public readonly containerWidth: number;
  /**
   * The whole pixels MJML gives this container's content: the body width less
   * the side padding and border of every wrapper and section around it, then
   * the column's own percentage of what is left, floored as MJML floors it.
   * Width-aware decisions read this one, since it is the box MJML caps a block
   * at. Defaults to `containerWidth`.
   */
  public readonly contentWidth: number;
  public readonly customFonts: CustomFont[];
  public readonly defaultFallback: string;
  public readonly allowHtmlBlocks: boolean;
  /**
   * Map of custom block id → pre-rendered HTML, populated by `renderToMjml`
   * before the synchronous render pass. Set when the consumer provides a
   * `renderCustomBlock` option. Empty by default.
   */
  public readonly customBlockHtml: ReadonlyMap<string, string>;
  /**
   * Base URL (no trailing slash) for the social icon PNG assets. Resolved to
   * `${baseUrl}/${style}/${platform}.png`. Outlook desktop has no SVG support
   * and rejects base64 data URIs in `<img src>`, so PNGs must be served over
   * HTTP. Default points at the version-pinned jsDelivr mirror of this
   * package; consumers can override to self-host.
   */
  public readonly socialIconsBaseUrl: string;
  /**
   * Per-block-type renderer overrides from `RenderOptions.blockRenderers`.
   * Consulted before every built-in renderer — see {@link BlockRendererMap}.
   */
  public readonly blockRenderers: BlockRendererMap;
  /**
   * Writing direction of the email, resolved once in `renderToMjml`.
   * Nested columns copy it via `withContainerWidth` — dropping it there
   * would leave a two-column RTL section rendering LTR inside the columns.
   */
  public readonly contentDirection: ContentDirection;
  /** See {@link DocumentTextDefaults}. Nested contexts copy it. */
  public readonly documentText: DocumentTextDefaults;
  /** Column cap widths collected during rendering; nested contexts share this set. */
  public readonly columnWidths: Set<number>;
  public readonly documentLink: DocumentLinkDefaults;

  constructor(options: RenderContextOptions) {
    this.containerWidth = options.containerWidth;
    this.contentWidth = options.contentWidth ?? options.containerWidth;
    this.customFonts = options.customFonts ?? [];
    this.defaultFallback = options.defaultFallback ?? DEFAULT_FALLBACK_FONT;
    this.allowHtmlBlocks = options.allowHtmlBlocks ?? true;
    this.customBlockHtml = options.customBlockHtml ?? new Map();
    this.socialIconsBaseUrl =
      options.socialIconsBaseUrl ?? DEFAULT_SOCIAL_ICONS_BASE_URL;
    this.blockRenderers = options.blockRenderers ?? {};
    this.contentDirection = options.contentDirection ?? "ltr";
    this.documentText = options.documentText ?? {};
    this.columnWidths = options.columnWidths ?? new Set();
    this.documentLink = options.documentLink ?? {};
  }

  /**
   * Create a new context with a different container width. Used when rendering
   * columns, and wrappers, whose content is narrower. `contentWidth` defaults
   * to `width`, a container with nothing around it.
   */
  withContainerWidth(
    width: number,
    contentWidth: number = width,
  ): RenderContext {
    return new RenderContext({
      containerWidth: width,
      contentWidth,
      customFonts: this.customFonts,
      defaultFallback: this.defaultFallback,
      allowHtmlBlocks: this.allowHtmlBlocks,
      customBlockHtml: this.customBlockHtml,
      socialIconsBaseUrl: this.socialIconsBaseUrl,
      blockRenderers: this.blockRenderers,
      contentDirection: this.contentDirection,
      documentText: this.documentText,
      columnWidths: this.columnWidths,
      documentLink: this.documentLink,
    });
  }

  /**
   * The stack to emit for a block's or the template's `fontFamily`. A stack is
   * the author's own fallback chain and is emitted as written, as is anything
   * that doesn't parse as a font. A lone family gets a fallback: a custom
   * font's own `fallback` (or `defaultFallback`), a built-in's fixed stack,
   * or, for any other family, `defaultFallback`, so a client without the
   * face falls back to it rather than to its own default (Times New Roman in
   * Outlook on Windows). A generic family needs nothing appended.
   *
   * The rule is {@link resolveFontStack}, shared with the editor canvas so a
   * font previews with the fallbacks the recipient gets.
   */
  resolveFontFamily(fontFamily: string): string {
    return resolveFontStack(fontFamily, {
      customFonts: this.customFonts,
      defaultFallback: this.defaultFallback,
    });
  }
}
