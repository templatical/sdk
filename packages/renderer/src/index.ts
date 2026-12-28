import type {
  Block,
  ContentDirection,
  CustomBlock,
  CustomBlockDefinition,
  CustomBlockLiquidModule,
  TemplateContent,
  CustomFont,
  SectionWrapper,
  SpacingValue,
} from "@templatical/types";
import {
  applyLayout,
  defaultLocaleOf,
  createCustomBlockLiquid,
  isCustom,
  isSection,
  isWrapper,
  resolveContentDirection,
  resolveLocale,
} from "@templatical/types";
import {
  assertNoSlotInContent,
  assertNoWrapperInContent,
  toCurrentTemplate,
  resolveFontStack,
} from "@templatical/types/internal";
import {
  RenderContext,
  DEFAULT_FALLBACK_FONT,
  DEFAULT_SOCIAL_ICONS_BASE_URL,
} from "./render-context";
import type { BlockRendererMap } from "./render-context";
import { renderBlock } from "./renderers";
import {
  escapeHtml,
  escapeAttr,
  escapeCssValue,
  escapeFontFamily,
} from "./escape";
import { wrapWithDisplayCondition } from "./display-condition";
import {
  backgroundImageAttrs,
  bgAttr,
  borderRadiusAttr,
  horizontalInset,
} from "./utils";
import {
  richTextStylesheet,
  collectParagraphGaps,
  firstSetColor,
} from "./rich-text";
import { mobileStylesheet } from "./mobile";
import { columnWidthRules } from "./column-fallback";
import { BUTTON_FULL_WIDTH_CSS_CLASS } from "./renderers/button";
import { toPaddingString } from "./padding";
import { DEFAULT_TEXT_FONT_SIZE } from "./outlook-line-height";

export interface RenderOptions {
  /** Template language to render. Defaults to `content.settings.locale`. */
  locale?: string;
  customFonts?: CustomFont[];
  /**
   * Fallback stack added after a custom font without its own `fallback`, or
   * after a single family that isn't a built-in. Defaults to
   * `"Arial, sans-serif"`. Same name as `FontsConfig.defaultFallback` and
   * `RenderPayload.fonts.defaultFallback`.
   */
  defaultFallback?: string;
  allowHtmlBlocks?: boolean;
  /**
   * Headless custom block definitions. The last definition per type wins.
   * Rendering a custom block from a definition needs `liquidjs` as well.
   */
  customBlocks?: CustomBlockDefinition[];
  /**
   * The `liquidjs` module (`import * as liquidjs from "liquidjs"`), which
   * renders `customBlocks` templates. Required when `customBlocks` is set and
   * the content holds a custom block; ignored otherwise.
   *
   * The renderer never imports `liquidjs` itself: a bundler resolves every
   * literal `import()`, so a renderer that imported it would warn in every
   * Webpack build that installs the renderer without `liquidjs`, the editor's
   * `toMjml()` path included.
   */
  liquidjs?: CustomBlockLiquidModule;
  /**
   * Resolves custom blocks to their HTML representation. Called once per
   * custom block in the content tree before MJML rendering. The renderer
   * accepts `customBlocks` for headless rendering; this callback is the
   * editor's integration path.
   *
   * Editor consumers: pass `editor.renderCustomBlock`.
   *
   * With neither this callback nor `customBlocks`, each custom block uses
   * `block.renderedHtml` (if present) and is otherwise omitted.
   */
  renderCustomBlock?: (block: CustomBlock) => Promise<string>;
  /**
   * Per-block-type renderer overrides, keyed by `block.type`. An entry replaces
   * the built-in renderer for that type wholesale — including its
   * hidden-on-all-viewports check, which becomes the override's responsibility.
   *
   * ```ts
   * renderToMjml(content, {
   *   blockRenderers: {
   *     countdown: (block) => `<mj-image src="${countdownGifUrl(block)}" />`,
   *     video: (block, ctx) => renderVideoWithPlayButton(block, ctx),
   *   },
   * });
   * ```
   *
   * This generalises {@link renderCustomBlock}, which is the same idea for a
   * single block type. It exists so a backend whose render output is a *superset*
   * of the browser's — a server-generated countdown GIF, a composited video
   * thumbnail — can inject exactly that delta instead of forking the renderer:
   * parity for every other block type then holds by construction.
   *
   * A block type with neither a built-in renderer nor an override emits an
   * `mj-raw` placeholder comment and warns, rather than vanishing from the
   * output.
   */
  blockRenderers?: BlockRendererMap;
  /**
   * Resolves the definition-level CSS for a custom block type. Called once
   * per unique `customType` present in the content tree (not per instance).
   * The non-empty results are deduped by content and emitted as additional
   * `<mj-style>` blocks inside `<mj-head>` alongside the built-in visibility
   * media queries.
   *
   * Editor consumers: pass a function that reads
   * `blockRegistry.getDefinition(customType)?.stylesheet`.
   *
   * Headless consumers can pass `customBlocks` instead. A listed definition
   * decides its type's CSS; no stylesheet means none is emitted.
   *
   * Without a resolver or matching definition, each type's saved
   * `block.renderedStylesheet` is emitted. A resolver decides every type and
   * ignores saved copies, so a stale one never overrides a live definition.
   */
  getCustomBlockStylesheet?: (customType: string) => string | undefined | null;
  /**
   * Base URL (no trailing slash) for the social icon PNG assets. Resolved to
   * `${baseUrl}/${style}/${platform}.png` per icon. Defaults to the
   * version-pinned jsDelivr mirror of this package. Override to self-host
   * (e.g., behind your own CDN or for air-gapped environments).
   *
   * Why PNGs: Outlook desktop (Word rendering engine) does not support SVG
   * and rejects base64 data URIs in `<img src>`, so social icons must be
   * served as raster images over HTTP for cross-client compatibility.
   */
  socialIconsBaseUrl?: string;
  /**
   * Embedder shell applied at render. Cloned and spliced around `content`
   * via `applyLayout`; `content` is not mutated. Omitted, the document is
   * rendered as authored and must not contain `slot` or `wrapper`.
   */
  layout?: TemplateContent;
}

/**
 * Makes a full-width button's whole fill clickable. MJML sizes a button's `<a>`
 * only for a px width, so without this rule the link of a `100%` button stays
 * the size of its label.
 *
 * It sits in the inline `<mj-style>` so `mjml`'s juice pass writes it onto the
 * `<a>`; MRML's default build emits that block as a plain `<style>` instead.
 * `!important` lets it beat MJML's inline `display:inline-block` either way.
 * Every template carries it, so nothing has to walk the tree for full-width
 * buttons: juice drops a rule that matches nothing, so with `mjml` it costs
 * nothing in the compiled HTML.
 */
const BUTTON_FULL_WIDTH_RULE = `.${BUTTON_FULL_WIDTH_CSS_CLASS} a { display: block !important; }`;

/**
 * Render template content to an MJML string.
 *
 * With `customBlocks`, pass the `liquidjs` module as `liquidjs` too; it is
 * needed only when the content holds a custom block. The editor uses
 * `renderCustomBlock` via `toMjml()`; headless callers can pass definitions
 * directly. The function always returns a Promise.
 */
export async function renderToMjml(
  content: TemplateContent,
  options?: RenderOptions,
): Promise<string> {
  if (
    options?.customBlocks !== undefined &&
    options.renderCustomBlock !== undefined
  ) {
    throw new TypeError(
      "[Templatical] customBlocks cannot be combined with renderCustomBlock",
    );
  }
  if (
    options?.customBlocks !== undefined &&
    options.getCustomBlockStylesheet !== undefined
  ) {
    throw new TypeError(
      "[Templatical] customBlocks cannot be combined with getCustomBlockStylesheet",
    );
  }

  content = toCurrentTemplate(content);
  const layout = options?.layout && toCurrentTemplate(options.layout);
  const locale = options?.locale ?? defaultLocaleOf(content);
  const localized = resolveLocale(content, locale);
  const toRender = layout
    ? applyLayout(
        resolveLocale(layout, locale, { missing: "default" }),
        localized,
      )
    : (assertNoSlotInContent(localized),
      assertNoWrapperInContent(localized),
      localized);

  const customFonts = options?.customFonts ?? [];
  const defaultFallback = options?.defaultFallback ?? DEFAULT_FALLBACK_FONT;
  const allowHtmlBlocks = options?.allowHtmlBlocks ?? true;
  const socialIconsBaseUrl = stripTrailingSlash(
    options?.socialIconsBaseUrl ?? DEFAULT_SOCIAL_ICONS_BASE_URL,
  );

  const customBlockHtml =
    options?.customBlocks !== undefined
      ? await resolveCustomBlockDefinitions(
          toRender,
          options.customBlocks,
          options.liquidjs,
        )
      : await resolveCustomBlocks(toRender, options?.renderCustomBlock);

  const customBlockStylesheets = collectCustomBlockStylesheets(
    toRender,
    options?.getCustomBlockStylesheet,
    options?.customBlocks === undefined
      ? undefined
      : new Map(
          options.customBlocks.map((definition) => [
            definition.type,
            definition,
          ]),
        ),
  );

  const contentDirection = resolveContentDirection(toRender.settings);
  const fontFamily = resolveFontStack(toRender.settings.fontFamily, {
    customFonts,
    defaultFallback,
  });

  // `""` and whitespace are unset, the same read as `firstSetColor`. A quote
  // in a link colour would open a CSS string in the raw head rule below.
  const documentTextColor = firstSetColor(toRender.settings.textColor);
  const trimmedLinkColor = firstSetColor(toRender.settings.linkColor);
  const documentLinkColor =
    trimmedLinkColor && !/['"]/.test(trimmedLinkColor)
      ? trimmedLinkColor
      : undefined;

  const renderContext = new RenderContext({
    containerWidth: toRender.settings.width,
    customFonts,
    defaultFallback,
    allowHtmlBlocks,
    customBlockHtml,
    socialIconsBaseUrl,
    blockRenderers: options?.blockRenderers ?? {},
    contentDirection,
    documentText: {
      fontFamily,
      ...(documentTextColor ? { color: documentTextColor } : {}),
    },
    documentLink: {
      color: documentLinkColor,
      underline: toRender.settings.linkUnderline,
    },
  });

  const blocks = filterHtmlBlocks(toRender.blocks, allowHtmlBlocks);
  const mobileRules = mobileStylesheet(blocks);
  // MJML copies the body colour into compiled HTML styles. Markup in a colour
  // has no valid CSS meaning and must not survive into that output.
  const backgroundColor = /[<>]/.test(toRender.settings.backgroundColor)
    ? "transparent"
    : toRender.settings.backgroundColor;
  // Document-level default text color → the `<mj-text>` default below. Blocks
  // that set their own color (e.g. Title) or carry inline text-color marks
  // override it. Omitted when unset so existing templates render identically.
  const textColorAttr = documentTextColor
    ? ` color="${escapeAttr(documentTextColor)}"`
    : "";
  // The head rule gives clients that retain `<style>` a link fallback. Built-in
  // rich-text and menu anchors also carry their resolved styles inline.
  // The rule is raw text in `<style>`. A CSS colour never contains `'` or
  // `"`. A quote opens a string that runs to the end of the line and nests
  // the following `@media` rules under `a`.
  const linkColor = documentLinkColor
    ? escapeCssValue(documentLinkColor)
    : "inherit";
  const linkDecoration = toRender.settings.linkUnderline ? "underline" : "none";

  const bodyContent = blocks
    .map((block) => renderTopLevelBlock(block, renderContext))
    .filter((value) => value !== "")
    .join("\n");
  const columnRules = columnWidthRules(renderContext.columnWidths);

  const fontDeclarations = generateFontDeclarations(customFonts);
  const previewTag = generatePreviewTag(toRender.settings.preheaderText);

  const lang = escapeAttr(toRender.settings.locale);
  const dir = escapeAttr(contentDirection);

  return `<mjml lang="${lang}" dir="${dir}">
  <mj-head>${previewTag}
    <mj-attributes>
      <mj-all font-family="${escapeFontFamily(fontFamily)}" />
      <mj-text font-size="${DEFAULT_TEXT_FONT_SIZE}px"${textColorAttr} />
      <mj-section padding="0" />
      <mj-column padding="0" />
    </mj-attributes>${fontDeclarations}
    <mj-style inline="inline">
      ${richTextStylesheet(collectParagraphGaps(blocks), contentDirection)}
      ${BUTTON_FULL_WIDTH_RULE}${columnRules.inline ? `\n      ${columnRules.inline}` : ""}
    </mj-style>
    <mj-style>
      a { color: ${linkColor}; text-decoration: ${linkDecoration}; }
      @media only screen and (max-width: 480px) {
        .tpl-hide-mobile { display: none !important; mso-hide: all !important; }
      }
      @media only screen and (min-width: 481px) {
        .tpl-hide-desktop { display: none !important; mso-hide: all !important; }
      }${columnRules.reset ? `\n      ${columnRules.reset}` : ""}${mobileRules ? `\n      ${mobileRules}` : ""}
    </mj-style>${renderCustomBlockStylesheets(customBlockStylesheets)}
  </mj-head>
  <mj-body width="${escapeAttr(String(renderContext.containerWidth))}px" background-color="${escapeCssValue(backgroundColor)}">
${bodyContent}
  </mj-body>
</mjml>`;
}

/**
 * Render a top-level block. Wrappers emit `mj-wrapper` around their children.
 * Sections are rendered directly; other blocks are wrapped in a default
 * section/column.
 */
function renderTopLevelBlock(block: Block, context: RenderContext): string {
  if (isWrapper(block)) {
    const innerContext = insideWrapper(context, block.styles.padding);
    const inner = filterHtmlBlocks(block.children, context.allowHtmlBlocks)
      .map((child) => renderTopLevelBlock(child, innerContext))
      .filter((value) => value !== "")
      .join("\n");
    const framed = renderMjWrapper(
      inner,
      {
        backgroundColor: block.styles.backgroundColor,
        padding: block.styles.padding,
        borderRadius: block.borderRadius,
        backgroundImage: block.backgroundImage,
        fullWidth: block.fullWidth,
      },
      context.contentDirection,
    );
    return wrapWithDisplayCondition(block, framed);
  }

  if (isSection(block)) {
    const rendered = renderBlock(
      block,
      block.wrapper ? insideWrapper(context, block.wrapper.padding) : context,
    );
    // An empty render (hidden section) stays empty — never emit a bare wrapper.
    const framed =
      block.wrapper && rendered !== ""
        ? renderMjWrapper(rendered, block.wrapper, context.contentDirection)
        : rendered;
    return wrapWithDisplayCondition(block, framed);
  }

  const content = renderBlock(block, context);
  const wrapped = wrapInSection(content, context.contentDirection);
  return wrapWithDisplayCondition(block, wrapped);
}

/**
 * The context for what an `mj-wrapper` holds: MJML narrows its children by the
 * wrapper's side padding. `containerWidth` stays the nominal share of the body.
 */
function insideWrapper(
  context: RenderContext,
  padding: SpacingValue | undefined,
): RenderContext {
  return context.withContainerWidth(
    context.containerWidth,
    Math.floor(context.contentWidth) - horizontalInset(padding),
  );
}

/**
 * `mj-wrapper` attributes shared by a layout `wrapper` block and
 * `section.wrapper`. Padding is always explicit: MJML's wrapper default is
 * `20px 0`, ours is 0. Direction is explicit for the same reason: MJML's
 * default `ltr` would otherwise be inlined on the band of an RTL email.
 * `fullWidth` is MJML's `full-width="full-width"`: the band spans the
 * viewport and the children stay at the body width. A viewport-wide band has
 * no visible corners, so `border-radius` is omitted while it is on. Background
 * image attributes stay the ones `mj-wrapper` already takes; MJML places them
 * on the full-width table and its Outlook VML fill.
 */
function renderMjWrapper(
  inner: string,
  wrapper: SectionWrapper,
  direction: ContentDirection,
): string {
  const bg = bgAttr(wrapper.backgroundColor, "native");
  const bgImage = backgroundImageAttrs(wrapper.backgroundImage);
  const padding = ` padding="${
    wrapper.padding ? toPaddingString(wrapper.padding) : "0"
  }"`;
  const radius = wrapper.fullWidth
    ? ""
    : borderRadiusAttr(wrapper.borderRadius);
  const fullWidth = wrapper.fullWidth ? ' full-width="full-width"' : "";
  const dirAttr = direction === "rtl" ? ' direction="rtl"' : "";
  return `<mj-wrapper${bg}${bgImage}${padding}${radius}${fullWidth}${dirAttr}>
${inner}
</mj-wrapper>`;
}

/**
 * Wrap block content in a default mj-section/mj-column for non-section blocks.
 */
function wrapInSection(content: string, direction: ContentDirection): string {
  if (content === "") {
    return "";
  }

  const dirAttr = direction === "rtl" ? ' direction="rtl"' : "";
  return `<mj-section${dirAttr}>
  <mj-column${dirAttr}>
${content}
  </mj-column>
</mj-section>`;
}

function stripTrailingSlash(url: string): string {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}

function generatePreviewTag(preheaderText?: string): string {
  if (!preheaderText) {
    return "";
  }

  const trimmed = preheaderText.trim();

  if (trimmed === "") {
    return "";
  }

  const escaped = escapeHtml(trimmed);

  return `\n    <mj-preview>${escaped}</mj-preview>`;
}

function generateFontDeclarations(customFonts: CustomFont[]): string {
  if (customFonts.length === 0) {
    return "";
  }

  return customFonts
    .map(
      (font) =>
        `\n    <mj-font name="${escapeAttr(font.name)}" href="${escapeAttr(font.url)}" />`,
    )
    .join("");
}

/**
 * Filter out HTML blocks if they are not allowed.
 */
function filterHtmlBlocks(blocks: Block[], allowHtmlBlocks: boolean): Block[] {
  if (allowHtmlBlocks) {
    return blocks;
  }

  return blocks.filter((block) => block.type !== "html");
}

/**
 * Walk the content tree, collect every custom block, then resolve each in
 * parallel via the supplied callback. Returns a map keyed by block id that
 * the synchronous render pass reads from. If no callback is provided, returns
 * an empty map and the sync pass falls back to `block.renderedHtml`.
 *
 * Per-block failures bubble up — the caller decides whether to swallow or
 * rethrow. We don't replace failures with placeholders here because that's
 * a policy decision (the editor swallows; a strict CLI may want to fail).
 */
async function resolveCustomBlocks(
  content: TemplateContent,
  renderCustomBlock: RenderOptions["renderCustomBlock"],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();

  if (!renderCustomBlock) {
    return result;
  }

  const customBlocks: CustomBlock[] = [];
  collectCustomBlocks(content.blocks, customBlocks);

  if (customBlocks.length === 0) {
    return result;
  }

  const rendered = await Promise.all(
    customBlocks.map((block) => renderCustomBlock(block)),
  );

  for (let index = 0; index < customBlocks.length; index++) {
    result.set(customBlocks[index].id, rendered[index]);
  }

  return result;
}

/** One Liquid engine serves every definition in this render call. Template
 * errors propagate as callback rejections do. */
async function resolveCustomBlockDefinitions(
  content: TemplateContent,
  definitions: CustomBlockDefinition[],
  liquidjs: CustomBlockLiquidModule | undefined,
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const blocks: CustomBlock[] = [];
  collectCustomBlocks(content.blocks, blocks);
  if (blocks.length === 0) return result;

  if (typeof liquidjs?.Liquid !== "function") {
    throw new TypeError(
      '[Templatical] customBlocks requires the liquidjs option: import * as liquidjs from "liquidjs" and pass { customBlocks, liquidjs }.',
    );
  }
  const liquid = createCustomBlockLiquid(liquidjs);
  const byType = new Map(
    definitions.map((definition) => [definition.type, definition]),
  );
  const rendered = await Promise.all(
    blocks.map(async (block) => {
      const definition = byType.get(block.customType);
      return definition
        ? String(
            await liquid.parseAndRender(definition.template, block.fieldValues),
          )
        : undefined;
    }),
  );
  for (let index = 0; index < blocks.length; index++) {
    const html = rendered[index];
    if (html !== undefined) result.set(blocks[index].id, html);
  }
  return result;
}

function collectCustomBlocks(blocks: Block[], out: CustomBlock[]): void {
  for (const block of blocks) {
    if (isCustom(block)) {
      out.push(block);
      continue;
    }

    if (isSection(block)) {
      for (const column of block.children) {
        collectCustomBlocks(column, out);
      }
    } else if (isWrapper(block)) {
      collectCustomBlocks(block.children, out);
    }
  }
}

/**
 * Walk the content tree, find every unique `customType`, ask the consumer's
 * resolver for that definition's stylesheet (or, with no resolver, take the
 * first `renderedStylesheet` a block of that type carries), and return the
 * non-empty, content-deduped set in insertion order.
 *
 * Content-level dedupe (not just by customType) means two definitions that
 * happen to ship the same stylesheet string emit it only once — cheap and
 * matches the "one rule, emitted once" mental model. Whitespace-only and
 * empty stylesheets are skipped.
 */
function collectCustomBlockStylesheets(
  content: TemplateContent,
  resolver: RenderOptions["getCustomBlockStylesheet"],
  definitions?: Map<string, CustomBlockDefinition>,
): string[] {
  const customBlocks: CustomBlock[] = [];
  collectCustomBlocks(content.blocks, customBlocks);

  if (customBlocks.length === 0) {
    return [];
  }

  // Without a resolver, the first copy each type carries stands in for it.
  const copies = new Map<string, string>();
  if (!resolver) {
    for (const block of customBlocks) {
      if (block.renderedStylesheet && !copies.has(block.customType)) {
        copies.set(block.customType, block.renderedStylesheet);
      }
    }
  }

  const seenTypes = new Set<string>();
  const seenContent = new Set<string>();
  const stylesheets: string[] = [];

  for (const block of customBlocks) {
    if (seenTypes.has(block.customType)) {
      continue;
    }
    seenTypes.add(block.customType);

    const definition = definitions?.get(block.customType);
    const css = resolver
      ? resolver(block.customType)
      : definition
        ? definition.stylesheet
        : copies.get(block.customType);
    if (!css) {
      continue;
    }

    const trimmed = css.trim();
    if (trimmed === "" || seenContent.has(trimmed)) {
      continue;
    }
    seenContent.add(trimmed);
    stylesheets.push(trimmed);
  }

  return stylesheets;
}

/**
 * MJML parses tags inside `<mj-style>`, so a stored stylesheet could close it
 * or open an element of its own. A `<` opens a tag only before a letter, `/`,
 * `!` or `?`, so only those are rewritten, and each rewrite means the same CSS:
 *
 * - Before a letter, the letter becomes its CSS escape (`<width` →
 *   `<\77 idth`). It is still the same identifier, and the `<` stays a
 *   comparison, so `@media (400px<width)` keeps matching. Escaping the `<`
 *   instead turns the comparison into an identifier and the query never
 *   matches.
 * - Before `/`, `!` or `?`, the `<` becomes `\3c `, CSS's escape for `<`.
 *   Nothing in CSS syntax puts those after a comparison.
 *
 * CSS decodes escapes inside strings and `url()` too, so content values keep
 * their text. A `<` before anything else stays as it is.
 */
function escapeStyleTags(css: string): string {
  return css.replace(/<([A-Za-z/!?])/g, (_match, next: string) =>
    /[A-Za-z]/.test(next)
      ? `<\\${next.charCodeAt(0).toString(16)} `
      : `\\3c ${next}`,
  );
}

function renderCustomBlockStylesheets(stylesheets: string[]): string {
  if (stylesheets.length === 0) {
    return "";
  }

  // One `<mj-style>` per unique stylesheet so per-definition CSS can be
  // independently inspected in the rendered MJML, and authors can grep their
  // contribution without disentangling a merged blob.
  return stylesheets
    .map((css) => `\n    <mj-style>\n${escapeStyleTags(css)}\n    </mj-style>`)
    .join("");
}

// Re-export utilities for consumers. The class is constructed inside this
// package; callers receive it as a type on render options and block renderers.
export type { RenderContext } from "./render-context";
export { escapeHtml, escapeAttr, convertMergeTagsToValues } from "./escape";
export { isHiddenOnAll, getCssClassAttr, getCssClasses } from "./visibility";
// Exported for `blockRenderers` consumers replacing the paragraph or title
// renderer: without both classes on their `mj-text`, their block silently
// loses the spacing rules and drifts back to MJML's 13px.
export { RICH_TEXT_CSS_CLASS, richTextGapClass } from "./rich-text";
// Exported for `blockRenderers` consumers replacing the button renderer: a
// full-width button whose `mj-button` lacks this class is clickable only on
// its label.
export { BUTTON_FULL_WIDTH_CSS_CLASS } from "./renderers/button";
// Exported for `blockRenderers` consumers that emit their own `mj-image` (a
// video thumbnail, a countdown GIF): `fluid-on-mobile` is set per image, so an
// `mj-image` without it keeps its desktop width on a phone.
export { fluidOnMobileAttr } from "./utils";
export { toPaddingString } from "./padding";
export { DEFAULT_SOCIAL_ICONS_BASE_URL } from "./render-context";
export { renderBlock } from "./renderers";
export { renderCountdownImage } from "./renderers/countdown";
export {
  renderUnrenderableBlock,
  UNRENDERABLE_MARKER_PREFIX,
} from "./unrenderable";
export type {
  BlockRenderer,
  BlockRendererMap,
  DocumentLinkDefaults,
  DocumentTextDefaults,
  RenderContextOptions,
} from "./render-context";
