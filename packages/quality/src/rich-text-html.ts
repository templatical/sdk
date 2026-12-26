import { isParagraph, isTable, isTitle } from "@templatical/types";
import type { Block } from "@templatical/types";

/**
 * The inline HTML fragments a block's rich text holds: a title's or
 * paragraph's content, or each table cell's on its own. `null` for any other
 * block.
 *
 * Cells stay separate fragments, so an anchor left open in one cell never
 * takes another cell's text as its own.
 */
export function richTextFragments(block: Block): string[] | null {
  if (isParagraph(block) || isTitle(block)) return [block.content];
  if (isTable(block)) {
    if (!Array.isArray(block.rows)) return [];
    return block.rows
      .flatMap((row) => (Array.isArray(row?.cells) ? row.cells : []))
      .flatMap((cell) =>
        typeof cell?.content === "string" ? [cell.content] : [],
      );
  }
  return null;
}
