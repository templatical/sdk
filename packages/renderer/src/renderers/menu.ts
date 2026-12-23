import type { MenuBlock, MenuItemData } from "@templatical/types";
import type { RenderContext } from "../render-context";
import {
  escapeHtml,
  escapeAttr,
  escapeCssValue,
  escapeFontFamily,
} from "../escape";
import { toPaddingString } from "../padding";
import { firstSetColor, inlineableColor } from "../rich-text";
import { bgAttr } from "../utils";
import { isHiddenOnAll, getCssClassAttr } from "../visibility";
import { PARAGRAPH_LINE_HEIGHT } from "@templatical/types/internal";
import { outlookLineHeightPx } from "../outlook-line-height";

/**
 * Render a menu block to MJML markup.
 * Uses mj-text with inline <a> tags separated by styled <span> separators.
 *
 * The gap around a separator is horizontal padding on its inline span, which
 * classic Outlook for Windows ignores. Conditional comments that only Word
 * reads lay the same items out in a one-row table instead, with the gap as
 * padding on the separator's cell. Every other client sees the inline markup
 * alone, and a build that strips comments falls back to it rather than
 * rendering the menu twice.
 */
export function renderMenu(block: MenuBlock, context: RenderContext): string {
  if (isHiddenOnAll(block)) {
    return "";
  }

  if (block.items.length === 0) {
    return "";
  }

  const padding = toPaddingString(block.styles.padding);
  const bgColor = bgAttr(block.styles.backgroundColor, "container");
  const visibilityAttr = getCssClassAttr(block);
  const fontFamilyAttr = renderFontFamilyAttr(block.fontFamily, context);
  const align = escapeAttr(block.textAlign);
  const fontSize = block.fontSize;
  // The cell keeps the block color and item anchors carry their own color.
  const blockColor = firstSetColor(block.color);
  const colorAttr = blockColor
    ? `\n  color="${escapeCssValue(blockColor)}"`
    : "";

  const content = renderMenuItems(block, context);
  const alt = outlookLineHeightPx(PARAGRAPH_LINE_HEIGHT, fontSize);
  const contentWithOutlook =
    alt === null
      ? content
      : `<div style="mso-line-height-alt:${alt}">${content}</div>`;

  return `<mj-text
  font-size="${escapeAttr(String(fontSize))}px"${colorAttr}
  align="${align}"
  line-height="${PARAGRAPH_LINE_HEIGHT}"
  padding="${padding}"${bgColor}${fontFamilyAttr}${visibilityAttr}
>${contentWithOutlook}</mj-text>`;
}

function renderMenuItems(block: MenuBlock, context: RenderContext): string {
  const items = block.items;
  const separator = escapeHtml(block.separator);
  const separatorColor = escapeCssValue(block.separatorColor);
  const spacing = escapeCssValue(String(block.spacing));
  // Copied onto every item, so an over-long colour is left to the cell.
  const linkColor = inlineableColor(
    firstSetColor(
      block.linkColor,
      context.documentLink.color,
      block.color,
      context.documentText.color,
    ),
  );
  const itemCount = items.length;

  // One item has no gap to lay out, so it keeps the plain inline markup.
  if (itemCount === 1) {
    return renderMenuItem(items[0], linkColor);
  }

  const cell = outlookCellStyle(block, context);
  const parts: string[] = [
    outlookOnly(
      `<table role="presentation" border="0" cellpadding="0" cellspacing="0" align="${escapeAttr(block.textAlign)}" dir="${context.contentDirection}"><tr><td style="${cell}">`,
    ),
  ];

  for (let index = 0; index < itemCount; index++) {
    parts.push(renderMenuItem(items[index], linkColor));

    if (index < itemCount - 1) {
      parts.push(
        outlookOnly(`</td><td style="${cell}padding:0 ${spacing}px;">`),
        `<span style="color: ${separatorColor}; padding: 0 ${spacing}px;">${separator}</span>`,
        outlookOnly(`</td><td style="${cell}">`),
      );
    }
  }

  parts.push(outlookOnly("</td></tr></table>"));

  return parts.join("");
}

/** Markup only classic Outlook for Windows (Word) renders. */
function outlookOnly(html: string): string {
  return `<!--[if mso]>${html}<![endif]-->`;
}

/**
 * Word doesn't carry the `mj-text`'s font or colour into a table cell, so each
 * cell declares what the inline menu inherits: the block's own values, else
 * the template's text defaults. Every value is escaped, which also keeps a
 * `-->` out of the conditional comment.
 */
function outlookCellStyle(block: MenuBlock, context: RenderContext): string {
  const fontFamily = block.fontFamily
    ? context.resolveFontFamily(block.fontFamily)
    : context.documentText.fontFamily;
  const color = firstSetColor(block.color, context.documentText.color);
  const declarations: string[] = [];
  if (fontFamily) {
    declarations.push(`font-family:${escapeCssValue(fontFamily)};`);
  }
  declarations.push(`font-size:${escapeCssValue(String(block.fontSize))}px;`);
  const alt = outlookLineHeightPx(PARAGRAPH_LINE_HEIGHT, block.fontSize);
  if (alt !== null) {
    declarations.push(`mso-line-height-alt:${alt};`);
  }
  if (color) {
    declarations.push(`color:${escapeCssValue(color)};`);
  }
  return declarations.join("");
}

function renderMenuItem(
  item: MenuItemData,
  linkColor: string | undefined,
): string {
  const text = escapeHtml(item.text);
  const url = escapeAttr(item.url);
  // Item color wins over menu and document link defaults.
  const resolvedColor = firstSetColor(item.color, linkColor);
  const target = item.openInNewTab ? ' target="_blank" rel="noopener"' : "";

  const styles: string[] = [
    `text-decoration: ${item.underline ? "underline" : "none"}`,
  ];

  if (resolvedColor) {
    styles.unshift(`color: ${escapeCssValue(resolvedColor)}`);
  }

  if (item.bold) {
    styles.push("font-weight: bold");
  }

  const styleAttr = styles.join("; ");

  return `<a href="${url}" style="${styleAttr}"${target}>${text}</a>`;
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
