import { describe, expect, it } from "vitest";
import mjml2html from "mjml";
import { createTableBlock } from "@templatical/types";
import type { TableRow } from "@templatical/types";
import { renderBlock } from "../src";
import { RenderContext } from "../src/render-context";

const ctx = new RenderContext({
  containerWidth: 600,
  customFonts: [],
  defaultFallback: "Arial, sans-serif",
  allowHtmlBlocks: true,
});

const rows: TableRow[] = [
  {
    id: "r0",
    cells: [
      { id: "h0", content: "Plan", colSpan: 2 },
      { id: "h1", content: "Price" },
    ],
  },
  {
    id: "r1",
    cells: [
      { id: "a", content: "Basic" },
      { id: "b", content: "Monthly" },
      { id: "c", content: "9" },
    ],
  },
];

describe("table colspan", () => {
  it("writes colspan on a spanning header and body cell, none on the rest", () => {
    const body = [
      ...rows,
      { id: "r2", cells: [{ id: "t", content: "Total", colSpan: 3 }] },
    ];
    const mjml = renderBlock(
      createTableBlock({ rows: body, hasHeaderRow: true }),
      ctx,
    );
    expect(mjml).toContain('<th colspan="2" style=');
    expect(mjml).toContain('<td colspan="3" style=');
    expect(mjml.match(/colspan=/g)).toHaveLength(2);
  });

  it("writes no colspan for a span the model reads as 1", () => {
    const mjml = renderBlock(
      createTableBlock({
        hasHeaderRow: false,
        rows: [
          {
            id: "r",
            cells: [
              { id: "a", content: "x", colSpan: 1 },
              { id: "b", content: "y", colSpan: 2.5 },
              { id: "c", content: "z", colSpan: '2" onclick="x' as never },
            ],
          },
        ],
      }),
      ctx,
    );
    expect(mjml).not.toContain("colspan");
  });

  it("caps a span at 1000", () => {
    const mjml = renderBlock(
      createTableBlock({
        hasHeaderRow: false,
        rows: [{ id: "r", cells: [{ id: "a", content: "x", colSpan: 5000 }] }],
      }),
      ctx,
    );
    expect(mjml).toContain('colspan="1000"');
  });

  it("keeps colspan through the mjml@5 compile", async () => {
    const mjml = renderBlock(
      createTableBlock({ rows, hasHeaderRow: true }),
      ctx,
    );
    const result = await mjml2html(
      `<mjml><mj-body><mj-section><mj-column>${mjml}</mj-column></mj-section></mj-body></mjml>`,
      { validationLevel: "strict" },
    );
    expect(result.errors).toEqual([]);
    expect(result.html).toMatch(/<th colspan="2" style="[^"]*">Plan<\/th>/);
    expect(result.html.match(/colspan=/g)).toHaveLength(1);
  });
});
