import type { Cheerio, CheerioAPI } from "cheerio";
import type { Element } from "domhandler";

/**
 * Elements whose edges separate words: a line break, a block, or a nested
 * table's parts. Inline markup (`<b>`, `<a>`, `<span>`) joins its text.
 */
const BOUNDARY_TAGS =
  "br, p, div, li, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, table, tr, td, th";

export const CELL_MARKUP_DROPPED_NOTE =
  "Table cells hold plain text; formatting, links and line breaks inside cells were dropped.";

/**
 * A table cell's plain text, decoded once. `TableCellData.content` is plain
 * text that the renderer escapes, so storing the cell's markup would print
 * its tags literally and double-escape its references. `markupDropped` is
 * true when the cell held any element, whose formatting the text loses.
 */
export function tableCellText(
  $: CheerioAPI,
  cell: Element,
): { text: string; markupDropped: boolean } {
  const $cell = $(cell).clone() as Cheerio<Element>;
  const markupDropped = $cell.find("*").length > 0;
  $cell.find(BOUNDARY_TAGS).before(" ").after(" ");
  const text = $cell
    .text()
    .replace(/[ \t\r\n]+/g, " ")
    .trim();
  return { text, markupDropped };
}
