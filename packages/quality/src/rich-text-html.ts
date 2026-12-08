import { isParagraph, isTable, isTitle } from "@templatical/types";
import type { Block } from "@templatical/types";

/**
 * The inline HTML a block's rich text holds: a title's or paragraph's content,
 * or every table cell's, one after another. `null` for any other block.
 *
 * Cells are joined with a line break, so text in neighbouring cells never
 * reads as one word and no anchor spans two cells.
 */
export function richTextHtml(block: Block): string | null {
  if (isParagraph(block) || isTitle(block)) return block.content;
  if (isTable(block)) {
    if (!Array.isArray(block.rows)) return "";
    return block.rows
      .flatMap((row) => (Array.isArray(row?.cells) ? row.cells : []))
      .map((cell) => (typeof cell?.content === "string" ? cell.content : ""))
      .join("\n");
  }
  return null;
}
