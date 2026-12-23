import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createTableBlock,
  type Block,
  type TableRowData,
} from "@templatical/types";
import { lintAccessibility, lintLinks, walkUrls } from "../src";
import { richTextFragments } from "../src/rich-text-html";

/** Table cells hold inline HTML, so their links are linted like a paragraph's. */

function tableWith(cells: string[][]) {
  const rows: TableRowData[] = cells.map((row, r) => ({
    id: `r${r}`,
    cells: row.map((content, c) => ({ id: `c${r}${c}`, content })),
  }));
  const block = createTableBlock({ id: "table", rows, hasHeaderRow: false });
  const content = createDefaultTemplateContent();
  content.settings.preheaderText = "x";
  content.blocks = [block];
  return { block, content };
}

describe("richTextFragments", () => {
  it("returns each cell on its own, skipping empty and malformed ones", () => {
    const { block } = tableWith([
      ["<b>a</b>", "b"],
      ["", "c"],
    ]);
    expect(richTextFragments(block)).toEqual(["<b>a</b>", "b", "", "c"]);
    const malformed = {
      ...tableWith([]).block,
      rows: [null, { id: "r", cells: [null, { id: "c", content: 7 }] }],
    } as unknown as Block;
    expect(richTextFragments(malformed)).toEqual([]);
    expect(
      richTextFragments({
        ...tableWith([]).block,
        rows: "x",
      } as unknown as Block),
    ).toEqual([]);
  });

  it("returns null for a block without rich text", () => {
    expect(
      richTextFragments({ id: "s", type: "spacer" } as unknown as Block),
    ).toBeNull();
  });
});

describe("walkUrls in table cells", () => {
  it("visits every anchor in every cell", () => {
    const { content } = tableWith([
      ['<a href="https://example.com/a">A</a>', "plain"],
      ['x <a href="https://example.com/b">B</a>'],
    ]);
    expect(walkUrls(content)).toEqual([
      {
        url: "https://example.com/a",
        blockId: "table",
        source: "anchor",
        label: "A",
      },
      {
        url: "https://example.com/b",
        blockId: "table",
        source: "anchor",
        label: "B",
      },
    ]);
  });

  it("reports a javascript: link in a cell", () => {
    const { content } = tableWith([['<a href="javascript:alert(1)">x</a>']]);
    expect(
      lintLinks(content).map((issue) => [issue.ruleId, issue.blockId]),
    ).toContainEqual(["link.javascript-protocol", "table"]);
  });
});

describe("accessibility link rules in table cells", () => {
  const ids = (content: ReturnType<typeof tableWith>["content"]) =>
    lintAccessibility(content).map((issue) => issue.ruleId);

  it("flags vague, empty and href-less links in a cell", () => {
    expect(ids(tableWith([['<a href="/x">Click here</a>']]).content)).toContain(
      "a11y.link-vague-text",
    );
    expect(ids(tableWith([['<a href="/x"></a>']]).content)).toContain(
      "a11y.link-empty",
    );
    expect(ids(tableWith([['<a href="#">Pricing</a>']]).content)).toContain(
      "a11y.link-href-empty",
    );
  });

  it("reads an anchor left open in one cell without the next cell's text", () => {
    expect(ids(tableWith([['<a href="/x">', "Pricing"]]).content)).toContain(
      "a11y.link-empty",
    );
  });

  it("does not flag a descriptive link in a cell", () => {
    const found = ids(
      tableWith([['<a href="https://example.com">Spring pricing</a>']]).content,
    );
    expect(found).not.toContain("a11y.link-vague-text");
    expect(found).not.toContain("a11y.link-empty");
    expect(found).not.toContain("a11y.link-href-empty");
  });

  it("fixes the valid cells and keeps malformed rows and cells as they are", () => {
    const { content, block } = tableWith([
      ['<a href="/a" target="_blank">A</a>'],
    ]);
    const rows = [
      null,
      { id: "r1", cells: [null, { id: "c1", content: 7 }] },
      ...block.rows,
    ] as unknown as typeof block.rows;
    block.rows = rows;
    const issue = lintAccessibility(content).find(
      (i) => i.ruleId === "a11y.link-target-blank-no-rel",
    )!;
    let patched: { rows: unknown[] } | null = null;
    issue.fix!.apply({
      updateBlock: (_id, patch) => {
        patched = patch as { rows: unknown[] };
      },
      getBlock: (id) => (block.id === id ? block : undefined),
      updateSettings: () => {},
    });
    expect(patched!.rows).toEqual([
      null,
      { id: "r1", cells: [null, { id: "c1", content: 7 }] },
      {
        id: "r0",
        cells: [
          {
            id: "c00",
            content: '<a href="/a" target="_blank" rel="noopener">A</a>',
          },
        ],
      },
    ]);
  });

  it("fixes target=_blank without rel in every cell, and nothing else", () => {
    const { content, block } = tableWith([
      [
        '<a href="/a" target="_blank">A</a>',
        '<a href="/b" target="_blank" rel="external">B</a>',
      ],
      ["plain"],
    ]);
    const issue = lintAccessibility(content).find(
      (i) => i.ruleId === "a11y.link-target-blank-no-rel",
    )!;
    let patched: Partial<Block> | null = null;
    issue.fix!.apply({
      updateBlock: (id, patch) => {
        if (id === block.id) patched = patch;
      },
      getBlock: (id) => (block.id === id ? block : undefined),
      updateSettings: () => {},
    });

    expect(patched).toEqual({
      rows: [
        {
          id: "r0",
          cells: [
            {
              id: "c00",
              content: '<a href="/a" target="_blank" rel="noopener">A</a>',
            },
            {
              id: "c01",
              content:
                '<a href="/b" target="_blank" rel="external noopener">B</a>',
            },
          ],
        },
        { id: "r1", cells: [{ id: "c10", content: "plain" }] },
      ],
    });
  });
});
