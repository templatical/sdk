import type { Cheerio, CheerioAPI } from "cheerio";
import type { Element } from "domhandler";

/**
 * Inline elements, whose text joins its neighbours (`<b>Total</b>:` reads
 * `Total:`). Every other element, known or not, separates words, because a
 * block, a rule or a line break does when rendered. An allowlist of inline
 * tags is finite; a list of block tags never is.
 */
const INLINE_TAGS = new Set([
  "a",
  "abbr",
  "acronym",
  "b",
  "bdi",
  "bdo",
  "big",
  "button",
  "cite",
  "code",
  "data",
  "del",
  "dfn",
  "em",
  "font",
  "i",
  "ins",
  "kbd",
  "label",
  "mark",
  "nobr",
  "output",
  "q",
  "rb",
  "rp",
  "rt",
  "rtc",
  "ruby",
  "s",
  "samp",
  "small",
  "span",
  "strike",
  "strong",
  "sub",
  "sup",
  "time",
  "tt",
  "u",
  "var",
  "wbr",
]);

export const CELL_MARKUP_DROPPED_NOTE =
  "Table cells hold plain text; formatting, links, images and line breaks inside cells were dropped.";

const MERGE_TAG_ATTRIBUTES = ["data-merge-tag", "data-logic-merge-tag"];

/**
 * A table cell's plain text, decoded once. `TableCellData.content` is plain
 * text that the renderer escapes, so storing the cell's markup would print
 * its tags literally and double-escape its references. A merge-tag span
 * becomes its token, which plain text keeps. `markupDropped` is true when the
 * cell held any other element, whose formatting the text loses.
 */
export function tableCellText(
  $: CheerioAPI,
  cell: Element,
): { text: string; markupDropped: boolean } {
  const $cell = $(cell).clone() as Cheerio<Element>;
  // A token stands in as a placeholder while the text around it is
  // normalized, so whitespace inside it (a quoted default) survives.
  const tokenValues: string[] = [];
  for (const attribute of MERGE_TAG_ATTRIBUTES) {
    $cell.find(`[${attribute}]`).each((_, el) => {
      tokenValues.push($(el).attr(attribute) ?? "");
      $(el).text(`\uE000${tokenValues.length - 1}\uE001`);
    });
  }
  const tokens = MERGE_TAG_ATTRIBUTES.map((a) => `[${a}]`).join(",");
  const markupDropped = $cell.find("*").not(tokens).length > 0;
  $cell
    .find("*")
    .filter((_, el) => !INLINE_TAGS.has(el.tagName.toLowerCase()))
    .before(" ")
    .after(" ");
  // ASCII whitespace only: a non-breaking space is content.
  const text = $cell
    .text()
    .replace(/[ \t\r\n]+/g, " ")
    .replace(/^ | $/g, "")
    .replace(/\uE000(\d+)\uE001/g, (match, index: string) =>
      Number(index) < tokenValues.length ? tokenValues[Number(index)] : match,
    );
  return { text, markupDropped };
}
