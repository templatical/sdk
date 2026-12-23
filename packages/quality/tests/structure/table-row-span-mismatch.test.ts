import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createSectionBlock,
  createTableBlock,
} from "@templatical/types";
import type { TableRowData } from "@templatical/types";
import { lintStructure } from "../../src";

const RULE = "structure.table-row-span-mismatch";

function lint(rows: TableRowData[], nested = false) {
  const content = createDefaultTemplateContent();
  const table = createTableBlock({ id: "tb", rows });
  content.blocks = nested
    ? [createSectionBlock({ columns: "1", children: [[table]] })]
    : [table];
  return lintStructure(content).filter((issue) => issue.ruleId === RULE);
}

const cell = (id: string, colSpan?: number) => ({
  id,
  content: "",
  ...(colSpan ? { colSpan } : {}),
});

describe(RULE, () => {
  it("passes a table whose rows all fill its columns", () => {
    expect(
      lint([
        { id: "a", cells: [cell("1", 2), cell("2")] },
        { id: "b", cells: [cell("3"), cell("4"), cell("5")] },
      ]),
    ).toEqual([]);
  });

  it("warns once per short row, naming it and the columns it fills", () => {
    const issues = lint([
      { id: "a", cells: [cell("1", 3)] },
      { id: "b", cells: [cell("2")] },
      { id: "c", cells: [] },
    ]);
    expect(issues.map((issue) => [issue.severity, issue.blockId])).toEqual([
      ["warning", "tb"],
      ["warning", "tb"],
    ]);
    expect(issues[0].message).toBe(
      "Row 2 ends before the table's edge: its cells span 1, the table 3.",
    );
    expect(issues[1].message).toBe(
      "Row 3 ends before the table's edge: its cells span 0, the table 3.",
    );
    expect(issues[0].suggestion).toBe(
      "Add a cell or widen a cell's span so the row fills every column.",
    );
  });

  it("checks a table inside a section", () => {
    expect(
      lint(
        [
          { id: "a", cells: [cell("1"), cell("2")] },
          { id: "b", cells: [cell("3")] },
        ],
        true,
      ),
    ).toHaveLength(1);
  });

  it("counts a row with no cell array as empty and skips a table with no rows array", () => {
    expect(
      lint([{ id: "a", cells: [cell("1")] }, { id: "b" } as never]).map(
        (issue) => issue.message,
      ),
    ).toEqual([
      "Row 2 ends before the table's edge: its cells span 0, the table 1.",
    ]);
    const content = createDefaultTemplateContent();
    content.blocks = [{ ...createTableBlock(), rows: "x" } as never];
    expect(
      lintStructure(content).filter((issue) => issue.ruleId === RULE),
    ).toEqual([]);
  });

  it("speaks German", () => {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createTableBlock({
        id: "tb",
        rows: [
          { id: "a", cells: [cell("1", 2)] },
          { id: "b", cells: [cell("2")] },
        ],
      }),
    ];
    const [issue] = lintStructure(content, { messageLocale: "de" }).filter(
      (entry) => entry.ruleId === RULE,
    );
    expect(issue.message).toBe(
      "Zeile 2 endet vor dem Rand der Tabelle: ihre Zellen umfassen 1, die Tabelle 2.",
    );
  });
});
