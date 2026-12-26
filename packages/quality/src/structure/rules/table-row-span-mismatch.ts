import type { TemplateContent } from "@templatical/types";
import { isTable, tableColumnCount } from "@templatical/types";
import { rowSpanTotal } from "@templatical/types/internal";
import type { Rule, RuleHit, RuleMeta } from "../../types";
import { walkBlocks } from "../../walk";

export const meta: RuleMeta = {
  id: "structure.table-row-span-mismatch",
  reference:
    "https://docs.templatical.com/quality/structure/rule-catalog#tables",
  severity: "warning",
};

/**
 * A row whose cells, counting each cell's `colSpan`, fill fewer columns than
 * the table's widest row. It renders as written, ending short of the table's
 * right edge, so it is a warning.
 */
export const tableRowSpanMismatch: Rule = {
  meta,
  template(content: TemplateContent): RuleHit[] {
    const hits: RuleHit[] = [];
    walkBlocks(content, (block) => {
      if (!isTable(block) || !Array.isArray(block.rows)) return;
      const columns = tableColumnCount(block);
      block.rows.forEach((row, index) => {
        const cells = (row as { cells?: unknown } | null)?.cells;
        const filled = Array.isArray(cells) ? rowSpanTotal(cells) : 0;
        if (filled < columns) {
          hits.push({
            blockId: block.id,
            params: { row: index + 1, filled, columns },
          });
        }
      });
    });
    return hits;
  },
};
