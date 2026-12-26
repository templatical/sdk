import type { ButtonBlock } from "@templatical/types";
import type { RenderContext } from "../render-context";
import { escapeAttr, escapeFontFamily, escapeHtml } from "../escape";
import { toPaddingString } from "../padding";
import type { BorderRadiusValue } from "@templatical/types";
import {
  buttonLineHeight,
  parsePercentWidth,
  roundHundredths,
} from "@templatical/types";
import { toBorderRadiusCss } from "@templatical/types/internal";
import { bgAttr, borderAttr } from "../utils";
import { isHiddenOnAll, getCssClassAttr } from "../visibility";
import { outlookLineHeightPx } from "../outlook-line-height";

/**
 * Marks the `mj-button` of a button whose `<a>` MJML leaves at
 * `display:inline-block`: `width: "full"` and a percentage `width`. MJML
 * gives the `<a>` a width only for a px `width`, so only the label would be
 * clickable. `renderToMjml` scopes the head rule that makes the `<a>` fill
 * the button to this class.
 */
export const BUTTON_FULL_WIDTH_CSS_CLASS = "tpl-button-full";

/**
 * Render a button block to MJML markup.
 */
export function renderButton(
  block: ButtonBlock,
  context: RenderContext,
): string {
  if (isHiddenOnAll(block)) {
    return "";
  }

  const padding = toPaddingString(block.styles.padding);
  const bgColor = bgAttr(block.styles.backgroundColor, "container");
  const buttonPadding = toPaddingString(block.buttonPadding);

  // Omit href entirely when no URL is set so we don't emit a clickable
  // `<a href="">` that navigates to whatever URL the email is opened from.
  const href = block.url === "" ? "" : escapeAttr(block.url);
  const hrefAttr = href === "" ? "" : ` href="${href}"`;
  const backgroundColor = buttonBackgroundAttr(block.backgroundColor);
  const textColor = escapeAttr(block.textColor);
  const fontSize = block.fontSize;
  const fontWeight = renderFontWeight(block.fontWeight);
  const borderRadius = escapeAttr(renderButtonRadius(block.borderRadius));
  const text = escapeHtml(block.text);
  const alt = outlookLineHeightPx(buttonLineHeight(block), fontSize);
  const altStyle = alt === null ? "" : ` style="mso-line-height-alt:${alt}"`;
  const targetAttr = block.openInNewTab
    ? ' target="_blank" rel="noopener"'
    : "";
  const fontFamilyAttr = renderFontFamilyAttr(block.fontFamily, context);
  const widthAttr = renderWidthAttr(block.width);
  const cssClassAttr = getCssClassAttr(
    block,
    block.width === "full" ||
      (typeof block.width === "string" &&
        parsePercentWidth(block.width) !== null)
      ? [BUTTON_FULL_WIDTH_CSS_CLASS]
      : [],
  );
  const borderAttrStr = borderAttr(block.border);
  // Templates stored before `align` existed have no value for it. Fall back to
  // MJML's own default so they keep rendering exactly as they did.
  const align = escapeAttr(block.align ?? "center");

  return `<mj-button${hrefAttr}${targetAttr}
  background-color="${backgroundColor}"
  color="${textColor}"
  font-size="${escapeAttr(String(fontSize))}px"
  line-height="${roundHundredths(buttonLineHeight(block) * 100)}%"
  font-weight="${fontWeight}"
  border-radius="${borderRadius}"${borderAttrStr}
  inner-padding="${buttonPadding}"
  align="${align}"
  padding="${padding}"${bgColor}${fontFamilyAttr}${widthAttr}${cssClassAttr}
><span${altStyle}>${text}</span></mj-button>`;
}

/**
 * MJML paints `#414141` when `background-color` is omitted, and `""` is not a
 * color it accepts. An unset button fill is the keyword `transparent`.
 */
function buttonBackgroundAttr(color: string | null | undefined): string {
  if ((color ?? "").trim() === "") return "transparent";
  return escapeAttr(color);
}

/**
 * Omitted weight stays `bold`, the attribute a button has always rendered
 * with. A stored weight is that step's CSS number.
 */
function renderFontWeight(weight: ButtonBlock["fontWeight"]): string {
  if (weight === "regular") return "400";
  if (weight === "medium") return "500";
  if (weight === "bold") return "700";
  return "bold";
}

function renderFontFamilyAttr(
  fontFamily: string | undefined,
  context: RenderContext,
): string {
  if (!fontFamily) {
    return "";
  }

  const resolved = context.resolveFontFamily(fontFamily);

  return ` font-family="${escapeFontFamily(resolved)}"`;
}

/**
 * The button has always emitted its radius, `0px` included, so a plain number
 * keeps rendering exactly as it did. Per-corner radii go through the shared
 * formatter, with all-square corners as `0px`.
 */
function renderButtonRadius(radius: BorderRadiusValue): string {
  if (typeof radius === "number") {
    return `${radius}px`;
  }

  return toBorderRadiusCss(radius) ?? "0px";
}

function renderWidthAttr(width: ButtonBlock["width"]): string {
  if (width === undefined) {
    return "";
  }
  if (width === "full" || typeof width === "number") {
    const value = width === "full" ? "100%" : `${width}px`;
    return ` width="${escapeAttr(value)}"`;
  }

  if (parsePercentWidth(width) === null) return "";
  return ` width="${escapeAttr(width)}"`;
}
