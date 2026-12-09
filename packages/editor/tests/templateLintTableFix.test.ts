import "./dom-stubs";
import { describe, expect, it } from "vitest";
import { nextTick, ref } from "vue";
import {
  createDefaultTemplateContent,
  createTableBlock,
  type TableBlock,
  type TemplateContent,
} from "@templatical/types";
import { useTemplateLint } from "../src/composables/useTemplateLint";

/**
 * The real a11y target=_blank fix on a table rewrites every cell from the
 * content it was linted against. Applied after a cell changed, it must not
 * write that cell's old text back.
 */

function tableContent(): TemplateContent {
  const content = createDefaultTemplateContent();
  content.settings.preheaderText = "x";
  content.blocks = [
    createTableBlock({
      id: "table",
      hasHeaderRow: false,
      rows: [
        {
          id: "r1",
          cells: [
            { id: "a", content: '<a href="https://e.com" target="_blank">A</a>' },
            { id: "b", content: "old" },
          ],
        },
      ],
    }),
  ];
  return content;
}

async function open() {
  const content = ref(tableContent());
  const lint = useTemplateLint({
    content,
    options: {},
    updateBlock: (id, patch) => {
      const index = content.value.blocks.findIndex((block) => block.id === id);
      content.value.blocks[index] = {
        ...content.value.blocks[index],
        ...patch,
      } as never;
    },
    updateSettings: () => {},
    removeBlock: () => {},
    debounce: 0,
  });
  await waitReady(lint.ready);
  const issue = lint.issues.value.find(
    (candidate) => candidate.ruleId === "a11y.link-target-blank-no-rel",
  )!;
  return { content, lint, issue };
}

async function waitReady(ready: { value: boolean }): Promise<void> {
  for (let i = 0; i < 200 && !ready.value; i++) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  expect(ready.value).toBe(true);
}

function editCellB(content: { value: TemplateContent }): void {
  const table = content.value.blocks[0] as TableBlock;
  content.value.blocks[0] = {
    ...table,
    rows: [
      {
        ...table.rows[0],
        cells: [table.rows[0].cells[0], { id: "b", content: "new" }],
      },
    ],
  } as never;
}

function cells(content: { value: TemplateContent }): string[] {
  return (content.value.blocks[0] as TableBlock).rows[0].cells.map(
    (cell) => cell.content,
  );
}

describe("the table link fix after a cell edit", () => {
  it("keeps an edit made in the same task as the fix", async () => {
    const { content, lint, issue } = await open();
    editCellB(content);
    lint.applyFix(issue);

    expect(cells(content)).toEqual([
      '<a href="https://e.com" target="_blank" rel="noopener">A</a>',
      "new",
    ]);
    lint.destroy();
  });

  it("keeps an edit when a later lint ran before an older issue is applied", async () => {
    const { content, lint, issue } = await open();
    editCellB(content);
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 20));

    lint.applyFix(issue);

    expect(cells(content)).toEqual([
      '<a href="https://e.com" target="_blank" rel="noopener">A</a>',
      "new",
    ]);
    lint.destroy();
  });
});
