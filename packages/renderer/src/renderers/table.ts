import type { TableBlock, TableRow, TableCell } from "@templatical/types";
import type { RenderContext } from "../render-context";
import {
  escapeAttr,
  escapeCssValue,
  escapeFontFamily,
  convertMergeTagsToValues,
} from "../escape";
import {
  decodeStyleReferences,
  firstSetColor,
  inlineLinkStyles,
  resolveInlineFontFamilies,
} from "../rich-text";
import { toPaddingString } from "../padding";
import { bgAttr } from "../utils";
import { isHiddenOnAll, getCssClassAttr } from "../visibility";
import {
  cellColSpan,
  PARAGRAPH_LINE_HEIGHT,
} from "@templatical/types/internal";
import { outlookLineHeightPx } from "../outlook-line-height";

/**
 * Render a table block to MJML markup.
 * Uses mj-text wrapping an HTML <table> with styled <tr>/<td> elements.
 */
export function renderTable(block: TableBlock, context: RenderContext): string {
  if (isHiddenOnAll(block)) {
    return "";
  }

  if (block.rows.length === 0) {
    return "";
  }

  const padding = toPaddingString(block.styles.padding);
  const bgColor = bgAttr(block.styles.backgroundColor, "container");
  const visibilityAttr = getCssClassAttr(block);
  const fontFamilyAttr = renderFontFamilyAttr(block.fontFamily, context);
  const fontSize = block.fontSize;
  // `""` and whitespace are unset, so the cell inherits the document text colour.
  const blockColor = firstSetColor(block.color);
  const colorAttr = blockColor ? `\n  color="${escapeAttr(blockColor)}"` : "";
  const align = escapeAttr(block.textAlign);

  const tableHtml = renderTableElement(block, context);

  return `<mj-text
  font-size="${escapeAttr(String(fontSize))}px"${colorAttr}
  align="${align}"
  line-height="${PARAGRAPH_LINE_HEIGHT}"
  padding="${padding}"${bgColor}${fontFamilyAttr}${visibilityAttr}
>${tableHtml}</mj-text>`;
}

function renderTableElement(block: TableBlock, context: RenderContext): string {
  const borderColor = escapeCssValue(block.borderColor);
  const borderWidth = block.borderWidth;

  const tableStyle = "width: 100%; border-collapse: collapse;";

  let rowsHtml = "";

  for (let index = 0; index < block.rows.length; index++) {
    const row = block.rows[index];
    const isHeader = block.hasHeaderRow && index === 0;
    rowsHtml += renderRow(
      row,
      block,
      isHeader,
      borderColor,
      borderWidth,
      context,
    );
  }

  return `<table style="${tableStyle}">${rowsHtml}</table>`;
}

function renderRow(
  row: TableRow,
  block: TableBlock,
  isHeader: boolean,
  borderColor: string,
  borderWidth: number,
  context: RenderContext,
): string {
  let cellsHtml = "";

  for (const cell of row.cells) {
    cellsHtml += renderCell(
      cell,
      block,
      isHeader,
      borderColor,
      borderWidth,
      context,
    );
  }

  return `<tr>${cellsHtml}</tr>`;
}

function renderCell(
  cell: TableCell,
  block: TableBlock,
  isHeader: boolean,
  borderColor: string,
  borderWidth: number,
  context: RenderContext,
): string {
  const cellPadding = block.cellPadding;

  const styles: string[] = [
    `border: ${escapeCssValue(String(borderWidth))}px solid ${borderColor}`,
    `padding: ${escapeCssValue(String(cellPadding))}px`,
  ];

  if (isHeader) {
    styles.push("font-weight: bold");

    const headerBackground = firstSetColor(block.headerBackgroundColor);
    if (headerBackground) {
      styles.push(`background-color: ${escapeCssValue(headerBackground)}`);
    }
  }

  const alt = outlookLineHeightPx(PARAGRAPH_LINE_HEIGHT, block.fontSize);
  if (alt !== null) styles.push(`mso-line-height-alt:${alt}`);

  const styleAttr = styles.join("; ");
  // A cell holds inline HTML, written like a paragraph's. Style attributes
  // lose their `;`-ending references before MJML's inliner reads them (#1075).
  // Cell HTML is rich text. Links take the same inline colour as a paragraph:
  // the anchor, then the document link colour, then the nearest inline colour,
  // then this block, then the document text colour.
  const content = inlineLinkStyles(
    decodeStyleReferences(
      resolveInlineFontFamilies(
        // The cell sanitizer keeps a merge-tag value entity-encoded in its
        // attribute; decoding it must not turn `&lt;img&gt;` into markup.
        convertMergeTagsToValues(cell.content ?? "", {
          escapeUnsafeValues: true,
        }),
        (family) => context.resolveFontFamily(family),
      ),
    ),
    context.documentLink,
    firstSetColor(block.color, context.documentText.color),
  );

  const tag = isHeader ? "th" : "td";
  const span = cellColSpan(cell);
  const colspanAttr = span > 1 ? ` colspan="${span}"` : "";

  return `<${tag}${colspanAttr} style="${styleAttr}">${content}</${tag}>`;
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
