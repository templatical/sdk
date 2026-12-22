import { describe, expect, it } from "vitest";
import mjml2html from "mjml";
import {
  createDefaultTemplateContent,
  createHtmlBlock,
  createParagraphBlock,
  createSectionBlock,
  type ColumnLayout,
  type SectionBlock,
  type TemplateContent,
} from "@templatical/types";
import {
  uniformBorder,
} from "@templatical/types/internal";
import { renderToMjml } from "../src";
import {
  COLUMN_RESET_MAX_WIDTH_PX,
  columnWidthRules,
} from "../src/column-fallback";

/**
 * Columns of a stacking section carry `tpl-col-<px>`, inlined as their
 * desktop `max-width`, so a client that drops `<style>` keeps them side by
 * side. MJML's Outlook cells are the reference for each column's desktop
 * width.
 */

function template(...sections: SectionBlock[]): TemplateContent {
  return { ...createDefaultTemplateContent(), blocks: sections };
}

function section(
  columns: ColumnLayout,
  overrides: Partial<SectionBlock> = {},
): SectionBlock {
  const count = columns.split("-").length === 1 ? Number(columns) : 0;
  const size = count || columns.split("-").length;
  return createSectionBlock({
    columns,
    children: Array.from({ length: size }, (_, index) => [
      createParagraphBlock({ content: `<p>COL${index}</p>` }),
    ]),
    ...overrides,
  });
}

async function compile(content: TemplateContent) {
  const mjml = await renderToMjml(content);
  const { html, errors } = await mjml2html(mjml, { validationLevel: "soft" });
  return { mjml, html, errors };
}

/** Inline `max-width` of each multi-column div, in order (full-width columns skipped). */
function columnCaps(html: string): number[] {
  return [
    ...html.matchAll(
      /<div class="mj-column-per-(?!100\b)[^"]*" style="([^"]*)"/g,
    ),
  ].map((match) =>
    Number(/(?:^|;)\s*max-width:\s*(\d+)px/.exec(match[1])?.[1] ?? NaN),
  );
}

/** The pixel widths MJML writes on Outlook's conditional column cells. */
function outlookWidths(html: string): number[] {
  return [
    ...html.matchAll(
      /<td class="[^"]*" style="vertical-align:top;width:([\d.]+)px;"/g,
    ),
  ].map((match) => Number(match[1]));
}

/** `<style>` blocks of the compiled HTML, joined. */
function styles(html: string): string {
  return [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    .map((match) => match[1])
    .join("\n");
}

describe("column widths without <style>", () => {
  it.each<[string, SectionBlock, number]>([
    ["2", section("2"), 560],
    ["3", section("3"), 560],
    ["1-2", section("1-2"), 560],
    ["2-1", section("2-1"), 560],
    [
      "custom widths",
      section("3", { columnWidths: [33.34, 33.33, 33.33] }),
      560,
    ],
    [
      "padding and border",
      section("2", {
        styles: { padding: { top: 0, right: 17, bottom: 0, left: 9 } },
        border: uniformBorder({ width: 3, style: "solid", color: "#000000" }),
      } as Partial<SectionBlock>),
      600 - 17 - 9 - 3 - 3,
    ],
  ])("caps each %s column at its floored desktop share", async (_, block, box) => {
    const { mjml, html, errors } = await compile(template(block));
    expect(errors).toEqual([]);
    const shares = [...mjml.matchAll(/<mj-column width="([\d.]+)%"/g)].map(
      (match) => Math.floor((box * parseFloat(match[1])) / 100),
    );
    const caps = columnCaps(html);
    expect(caps).toEqual(shares);
    // MJML rounds the same share for Outlook's cells; the cap floors it, so
    // the caps never add up past the box.
    const outlook = outlookWidths(html);
    expect(outlook).toHaveLength(caps.length);
    caps.forEach((cap, index) =>
      expect(Math.abs(outlook[index] - cap)).toBeLessThanOrEqual(1),
    );
    expect(caps.reduce((sum, cap) => sum + cap, 0)).toBeLessThanOrEqual(box);
  });

  it("never caps the columns wider than the section's box", async () => {
    const block = section("3", {
      columnWidths: [33.34, 33.33, 33.33],
      styles: { padding: { top: 0, right: 11, bottom: 0, left: 10 } },
    } as Partial<SectionBlock>);
    const { html } = await compile(template(block));
    const box = 600 - 11 - 10;
    const caps = columnCaps(html);
    expect(caps).toHaveLength(3);
    expect(caps.reduce((sum, cap) => sum + cap, 0)).toBeLessThanOrEqual(box);
  });

  it("caps fractional side padding to the browser's available width", async () => {
    const block = section("2", {
      styles: { padding: { top: 0, right: 0.9, bottom: 0, left: 0.9 } },
    } as Partial<SectionBlock>);
    const { html, errors } = await compile(template(block));
    expect(errors).toEqual([]);
    const caps = columnCaps(html);
    expect(caps).toEqual([299, 299]);
    expect(caps.reduce((sum, cap) => sum + cap, 0)).toBeLessThanOrEqual(598);
  });

  it("lifts the caps only below 480px in the kept style", async () => {
    const { mjml, html } = await compile(
      template(section("2"), section("3")),
    );
    const css = styles(html);
    const resetBlock = css.match(
      /@media only screen and \(max-width:\s*479px\)\s*\{\s*(\.tpl-col-\d+(?:,\s*\.tpl-col-\d+)*)\s*\{\s*max-width:\s*100%\s*!important;?\s*\}\s*\}/,
    );
    expect(resetBlock?.[1].split(/,\s*/).sort()).toEqual(
      [...new Set(columnCaps(html))]
        .map((cap) => `.tpl-col-${cap}`)
        .sort(),
    );
    // The reset is nested in its media query, never a top-level rule.
    const resetRule = resetBlock![0].slice(resetBlock![0].indexOf(resetBlock![1]));
    const before = css.slice(0, css.indexOf(resetRule));
    const opened = (before.match(/\{/g) ?? []).length;
    const closed = (before.match(/\}/g) ?? []).length;
    expect(opened - closed).toBe(1);
    // The pixel cap lives only inline; the kept style has MJML's own widths.
    expect(css).not.toMatch(/\.tpl-col-\d+\s*\{\s*max-width:\s*\d+px/);
    expect(mjml).toContain('<mj-style inline="inline">');
  });

  it("keeps a 300px cap inline on each column of a 600px section", async () => {
    const block = section("2", {
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    } as Partial<SectionBlock>);
    const { html, errors } = await compile(template(block));
    expect(errors).toEqual([]);
    expect(columnCaps(html)).toEqual([300, 300]);
    expect(html).toMatch(
      /<div class="mj-column-per-50[^\"]*" style="[^\"]*max-width:\s*300px/,
    );
  });

  it("leaves one-column and grouped sections as they were", async () => {
    const { mjml, html } = await compile(
      template(section("1"), section("2", { stackOnMobile: false })),
    );
    expect(mjml).not.toContain("tpl-col-");
    expect(styles(html)).not.toContain("tpl-col-");
    expect(styles(html)).not.toContain(
      `@media only screen and (max-width: ${COLUMN_RESET_MAX_WIDTH_PX}px)`,
    );
    expect(columnWidthRules([])).toEqual({ inline: "", reset: "" });
    expect(html).not.toMatch(/max-width:\s*\d+px;[^"]*display:\s*inline-block/);
  });

  it("adds no rule for class text an HTML block contains", async () => {
    const content = {
      ...template(),
      blocks: [
        createHtmlBlock({
          content: '<p>css-class="tpl-col-9" and tpl-col-12</p>',
        }),
        section("2"),
      ],
    };
    const { mjml, html, errors } = await compile(content);
    expect(errors).toEqual([]);
    expect(mjml).toContain('css-class="tpl-col-9" and tpl-col-12');
    expect(styles(html)).not.toMatch(/\.tpl-col-(?:9|12)(?!\d)/);
    expect(styles(html)).toContain(
      "@media only screen and (max-width: 479px) {\n        .tpl-col-280 { max-width: 100% !important; }\n      }",
    );
    expect(columnCaps(html)).toEqual([280, 280]);
  });

  it("sorts and deduplicates collected width rules", () => {
    expect(columnWidthRules([140, 140, 120])).toEqual({
      inline:
        ".tpl-col-120 { max-width: 120px; }\n      .tpl-col-140 { max-width: 140px; }",
      reset:
        "@media only screen and (max-width: 479px) {\n        .tpl-col-120, .tpl-col-140 { max-width: 100% !important; }\n      }",
    });
  });
});
