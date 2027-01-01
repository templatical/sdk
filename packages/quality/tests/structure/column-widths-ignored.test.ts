import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createSectionBlock,
  type Block,
} from "@templatical/types";
import { lintStructure } from "../../src";
import type { LintOptions } from "../../src";

const RULE = "structure.column-widths-ignored";

function hits(blocks: Block[], options: LintOptions = {}) {
  const content = createDefaultTemplateContent();
  content.blocks = blocks;
  return lintStructure(content, options).filter(
    (issue) => issue.ruleId === RULE,
  );
}

describe(RULE, () => {
  it("does not fire without columnWidths", () => {
    expect(
      hits([createSectionBlock({ columns: "3", children: [[], [], []] })]),
    ).toEqual([]);
  });

  it("does not fire for a usable override", () => {
    expect(
      hits([
        createSectionBlock({
          columns: "3",
          children: [[], [], []],
          columnWidths: [1, 1, 2],
        }),
      ]),
    ).toEqual([]);
  });

  it("explains a length that differs from the column count", () => {
    const section = createSectionBlock({
      columns: "3",
      children: [[], [], []],
      columnWidths: [50, 50],
    });
    const issues = hits([section]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      blockId: section.id,
      severity: "warning",
    });
    expect(issues[0].message).toBe(
      "There are too many or too few column widths, so the standard widths apply.",
    );
    expect(issues[0].suggestion).toBe(
      "Enter one width per column.",
    );
  });

  it("explains a value that is not a finite number above 0", () => {
    const section = createSectionBlock({
      columns: "2",
      children: [[], []],
      columnWidths: [0, 1],
    });
    const issues = hits([section]);
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toBe(
      "One of the column widths isn't a number above 0, so the standard widths apply.",
    );
    expect(issues[0].suggestion).toBe(
      "Enter a number above 0 for each column.",
    );
  });

  it("explains the count in German", () => {
    const issues = hits(
      [
        createSectionBlock({
          columns: "3",
          children: [[], [], []],
          columnWidths: [50, 50],
        }),
      ],
      { messageLocale: "de" },
    );
    expect(issues[0].message).toBe(
      "Es sind zu viele oder zu wenige Spaltenbreiten angegeben, deshalb gelten die normalen Breiten.",
    );
    expect(issues[0].suggestion).toBe(
      "Gib für jede Spalte eine Breite ein.",
    );
  });
});
