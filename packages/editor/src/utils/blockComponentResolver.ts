import type { AppliedHero } from "@templatical/types/internal";
import type {
  BackgroundImage,
  Block,
  BorderValue,
  HeroVerticalAlign,
  SpacingValue,
  SyntaxPreset,
  TemplateSettings,
} from "@templatical/types";
import { RICH_TEXT_SPACING } from "@templatical/types";
import {
  resolveParagraphGap,
  encodeCssUrl,
  resolveBackgroundImage,
  resolveHero,
  toBorderDeclarations,
  toBorderRadiusCss,
} from "@templatical/types/internal";
import type { Component } from "vue";
import type { UseBlockRegistryReturn } from "../composables/useBlockRegistry";
import {
  readCachedBackgroundUrl,
  type ImageUrlResolver,
} from "../composables/useImageUrlResolver";

/**
 * Document-level style the blocks inherit — the canvas equivalent of the
 * exported `<mj-attributes>` defaults and global `a { … }` rule, so what the
 * editor shows matches what gets sent.
 *
 * Belongs on whatever element wraps a set of rendered blocks. Every surface
 * that renders blocks must apply it, not just the main canvas: without it the
 * link rules in `styles/index.css` fall through to their unset defaults
 * (`text-decoration: none`, `color: inherit`) and the font drops to the editor
 * UI's, so the same paragraph renders differently in a preview than on the
 * canvas. Set only what's configured — an unset value must stay unset so it
 * matches the renderer omitting the attribute.
 *
 * `settings.backgroundColor` deliberately does NOT belong here. The canvas
 * applies this to `.tpl-canvas`, which has to stay transparent so the
 * invertible `.tpl-canvas-bg` layer beneath it shows through; a background here
 * would double-paint and defeat the dark-mode preview. Each surface paints the
 * body colour on its own stage instead.
 *
 * `resolveFontFamily` is the fonts manager's, so the template font gets the
 * same fallbacks the renderer gives `<mj-all>`.
 */
export function getDocumentStyle(
  settings: TemplateSettings,
  resolveFontFamily: (fontFamily: string) => string,
): Record<string, string> {
  const style: Record<string, string> = {
    fontFamily: resolveFontFamily(settings.fontFamily),
  };
  // Titles carry their own inline color and override this, same as in export.
  if (settings.textColor) {
    style.color = settings.textColor;
  }
  // Consumed by the `.tpl-text-content a` rules; unset falls back to `inherit`
  // (the surrounding text color), exactly how an unstyled link exports.
  if (settings.linkColor) {
    style["--tpl-doc-link-color"] = settings.linkColor;
  }
  // Only set when true; the CSS fallback (`none`) covers false and the legacy
  // undefined case, matching the export's default.
  if (settings.linkUnderline) {
    style["--tpl-doc-link-underline"] = "underline";
  }
  return style;
}

/**
 * Resolves a block to its Vue component, checking the registry first
 * and falling back to the provided component map.
 */
export function resolveBlockComponent(
  block: Block,
  registry: UseBlockRegistryReturn | null | undefined,
  componentMap: Record<string, Component>,
): Component | null {
  if (registry) {
    const component = registry.getComponent(block);
    if (component) {
      return component;
    }
  }

  return componentMap[block.type] ?? null;
}

/** Display-only inputs to the canvas style helpers. */
export interface CanvasStyleOptions {
  /**
   * URL to paint instead of the stored background image URL — the
   * `config.resolveImageUrl` result. Never enters the content model.
   * `null` paints no image at all: a merge-tag URL isn't displayable (the
   * browser would request the literal token), so the fallback colour shows.
   */
  backgroundImageUrl?: string | null;
  /**
   * The desktop width of a "match image" hero's box (`matchImageBoxWidth`).
   * Its height follows that width on every viewport, as the email's fixed
   * height does; without it the box takes the image's shape at its current
   * width, the same height at the desktop width.
   */
  heroBoxWidth?: number;
}

/**
 * The painted background image as one `background` layer
 * (`url(…) <position> / <size> <repeat>`). The dark-mode canvas preview
 * repaints the photo from it on a counter-inverted `::before` (Canvas.vue), so
 * it stays un-inverted like an `<img>`; light mode paints the inline
 * `background-*` declarations next to it.
 */
const BACKGROUND_LAYER_VAR = "--tpl-block-bg-layer";

/**
 * Email-column width inside a full-width band. The canvas and the preview
 * stage set it to `getEmailFrameWidth`; the band's inner frame reads it.
 */
export const EMAIL_FRAME_WIDTH_VAR = "--tpl-email-frame-width";

/** Marks a surface that paints a background image, for Canvas.vue's dark-preview rules. */
const BACKGROUND_IMAGE_HOST_CLASS = "tpl-has-bg-image";

/**
 * Canvas declarations for a background image — the same size, position and
 * repeat the renderer emits on `mj-section` / `mj-wrapper`
 * (`resolveBackgroundImage` backs both), plus {@link BACKGROUND_LAYER_VAR}.
 * Empty when there is no image, or when `displayUrl` is `null` (see
 * {@link CanvasStyleOptions.backgroundImageUrl}).
 */
export function getBackgroundImageStyle(
  bg: BackgroundImage | undefined,
  displayUrl?: string | null,
): Record<string, string> {
  if (displayUrl === null) return {};
  const resolved = resolveBackgroundImage(bg);
  if (resolved === null) return {};
  const shown = displayUrl?.trim();
  const url = shown ? encodeCssUrl(shown) : resolved.url;
  return {
    backgroundImage: `url("${url}")`,
    backgroundSize: resolved.size,
    backgroundPosition: resolved.position,
    backgroundRepeat: resolved.repeat,
    [BACKGROUND_LAYER_VAR]: `url("${url}") ${resolved.position} / ${resolved.size} ${resolved.repeat}`,
  };
}

/**
 * The class a surface takes when `style` (from the canvas style helpers here)
 * paints a background image; `undefined` otherwise. Bind it next to that
 * style, on the same element.
 */
export function backgroundImageHostClass(
  style: Record<string, string> | null | undefined,
): string | undefined {
  return style && BACKGROUND_LAYER_VAR in style
    ? BACKGROUND_IMAGE_HOST_CLASS
    : undefined;
}

const HERO_JUSTIFY: Record<HeroVerticalAlign, string> = {
  top: "flex-start",
  center: "center",
  bottom: "flex-end",
};

/**
 * Canvas declarations for a hero's box, the way the renderer sizes its
 * `mj-hero`: a fixed height, padding included — for `height: "image"` the
 * image's own height across the desktop `boxWidth` (`heroGeometry`). It grows
 * with content taller than that, and places the content by `verticalAlign`.
 */
export function getHeroStyle(
  hero: AppliedHero,
  boxWidth?: number,
): Record<string, string> {
  const size: Record<string, string> =
    typeof hero.height === "number"
      ? { minHeight: `${hero.height}px` }
      : boxWidth !== undefined && hero.aspectRatio !== null
        ? { minHeight: `${matchImageHeight(boxWidth, hero.aspectRatio)}px` }
        : { aspectRatio: `1 / ${hero.aspectRatio ?? 1}` };
  return {
    display: "flex",
    flexDirection: "column",
    justifyContent: HERO_JUSTIFY[hero.verticalAlign],
    boxSizing: "border-box",
    ...size,
  };
}

/** The renderer's `heroGeometry` height for a "match image" hero. */
function matchImageHeight(boxWidth: number, aspectRatio: number): number {
  return Math.max(
    1,
    Math.round(Math.max(1, Math.round(boxWidth)) * aspectRatio),
  );
}

/**
 * Computes inline styles for a block wrapper from its styles config.
 */
export function getBlockWrapperStyle(
  block: Block,
  options: CanvasStyleOptions = {},
): Record<string, string> {
  // Layout wrapper bands paint through getWrapperStyle on WrapperBlock's root.
  // Padding/background here would double-apply against that band.
  if (block.type === "wrapper") {
    return {};
  }
  const { padding, backgroundColor } = block.styles;
  const style: Record<string, string> = {
    padding: `${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px`,
    backgroundColor: backgroundColor || "transparent",
  };
  // Consumed by the `.tpl-text-content p` rules, so only rich-text blocks set
  // it — on an image or a divider the gap would mean nothing. Always set for
  // those: `0` is a legitimate gap, so a falsy check would turn a chosen 0
  // into the default, and an absent value still needs a real gap rather than
  // the browser's own paragraph margin. Titles carry no gap of their own and
  // take the default, mirroring the renderer.
  if (block.type === "paragraph" || block.type === "title") {
    const gap =
      block.type === "paragraph"
        ? resolveParagraphGap(block.paragraphSpacing)
        : RICH_TEXT_SPACING.paragraphGap;
    style["--tpl-doc-paragraph-spacing"] = `${gap}px`;
  }
  // borderRadius is section-specific (it lives on SectionBlock, not `styles`).
  // Mirror it into the editor box style so the canvas/preview match the
  // exported MJML, which renders it as `border-radius` on the `mj-section`.
  // Same for the section border, which exports as `border` (or per-side
  // `border-<side>`) on the `mj-section`. The background image follows the
  // same rule, painted with the resolved display URL when the caller has one.
  // A hero box follows mj-hero instead (`getHeroStyle`).
  if (block.type === "section") {
    const radius = toBorderRadiusCss(block.borderRadius);
    if (radius !== null) {
      style.borderRadius = radius;
    }
    const hero = resolveHero(block);
    if (hero?.applied && block.backgroundImage) {
      // mj-hero draws no border and always paints its image cover, unrepeated.
      Object.assign(style, getHeroStyle(hero, options.heroBoxWidth));
      Object.assign(
        style,
        getBackgroundImageStyle(
          { ...block.backgroundImage, size: "cover", repeat: false },
          options.backgroundImageUrl,
        ),
      );
    } else {
      Object.assign(style, getBorderStyle(block.border));
      Object.assign(
        style,
        getBackgroundImageStyle(
          block.backgroundImage,
          options.backgroundImageUrl,
        ),
      );
    }
  }
  return style;
}

/**
 * {@link getBlockWrapperStyle} for a surface that only reads the image
 * resolver's cache and never starts a lookup — block previews, and the children
 * of a layout wrapper (which start their own lookups). A section's background
 * image paints the cached display URL, or the stored one while uncached; a
 * merge-tag URL paints nothing.
 */
export function getCachedBlockWrapperStyle(
  block: Block,
  resolver: ImageUrlResolver | null,
  syntax: SyntaxPreset,
  heroBoxWidth?: number,
): Record<string, string> {
  if (block.type !== "section") return getBlockWrapperStyle(block);
  return getBlockWrapperStyle(block, {
    backgroundImageUrl: readCachedBackgroundUrl(
      resolver,
      block.backgroundImage,
      syntax,
    ),
    heroBoxWidth,
  });
}

/**
 * Canvas style for a block's `border` — the same declarations the renderer
 * emits as MJML attributes (`toBorderDeclarations` backs both), camelCased
 * for a Vue style binding. Empty when there is no border to draw.
 */
export function getBorderStyle(
  border: BorderValue | undefined,
): Record<string, string> {
  const style: Record<string, string> = {};
  for (const [name, value] of Object.entries(toBorderDeclarations(border))) {
    style[name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())] = value;
  }
  return style;
}

/**
 * Bleed a full-width band out to the canvas pane (`100cqw` on
 * `.tpl-canvas-pane`). The email-width column is {@link fullWidthFrameStyle},
 * not this element: padding on the bled box would sit outside the body width.
 */
const FULL_WIDTH_BLEED: Record<string, string> = {
  width: "100cqw",
  maxWidth: "none",
  marginInline: "calc(50% - 50cqw)",
  boxSizing: "border-box",
};

function paddingCss(padding: SpacingValue): string {
  return `${padding.top}px ${padding.right}px ${padding.bottom}px ${padding.left}px`;
}

/**
 * Email-width column inside a full-width band. Carries the wrapper padding
 * (MJML's padding is inside the body-width box) and stays at
 * {@link EMAIL_FRAME_WIDTH_VAR}, which the canvas sets to `getEmailFrameWidth`.
 */
export function fullWidthFrameStyle(
  padding: SpacingValue | undefined,
): Record<string, string> {
  const style: Record<string, string> = {
    width: "var(--tpl-email-frame-width)",
    maxWidth: "100%",
    marginInline: "auto",
    boxSizing: "border-box",
  };
  if (padding) style.padding = paddingCss(padding);
  return style;
}

/**
 * Outer-frame style for a section's `wrapper` — the canvas equivalent of the
 * exported `mj-wrapper` (a band with its own background + padding + radius that
 * frames the section's box). Returns `null` for non-sections and for sections
 * without a wrapper, so callers can skip the extra element entirely.
 *
 * `fullWidth` bleeds the band to the pane and omits padding and corner radius:
 * a viewport-wide band has no visible corners, and the padding moves to
 * {@link fullWidthFrameStyle}.
 */
export function getSectionWrapperStyle(
  block: Block,
  options: CanvasStyleOptions = {},
): Record<string, string> | null {
  if (block.type !== "section" || !block.wrapper) return null;
  const w = block.wrapper;
  const style: Record<string, string> = {};
  if (w.backgroundColor) style.backgroundColor = w.backgroundColor;
  if (w.padding && !w.fullWidth) {
    style.padding = paddingCss(w.padding);
  }
  if (!w.fullWidth) {
    const radius = toBorderRadiusCss(w.borderRadius);
    if (radius !== null) {
      style.borderRadius = radius;
    }
  }
  Object.assign(
    style,
    getBackgroundImageStyle(w.backgroundImage, options.backgroundImageUrl),
  );
  if (w.fullWidth) Object.assign(style, FULL_WIDTH_BLEED);
  return style;
}

/**
 * Band style for a layout `wrapper` block — the same shape as
 * {@link getSectionWrapperStyle} (background + padding + radius), but the
 * block *is* the band: values come from `styles` / `borderRadius`, not
 * `section.wrapper`. `fullWidth` bleeds to the pane and drops padding and
 * corner radius, the same way a section wrapper does.
 */
export function getWrapperStyle(
  block: Block,
  options: CanvasStyleOptions = {},
): Record<string, string> | null {
  if (block.type !== "wrapper") return null;
  const style: Record<string, string> = {};
  if (block.styles.backgroundColor) {
    style.backgroundColor = block.styles.backgroundColor;
  }
  if (block.styles.padding && !block.fullWidth) {
    style.padding = paddingCss(block.styles.padding);
  }
  const radius = block.fullWidth ? null : toBorderRadiusCss(block.borderRadius);
  if (radius !== null) style.borderRadius = radius;
  Object.assign(
    style,
    getBackgroundImageStyle(block.backgroundImage, options.backgroundImageUrl),
  );
  if (block.fullWidth) Object.assign(style, FULL_WIDTH_BLEED);
  return style;
}
