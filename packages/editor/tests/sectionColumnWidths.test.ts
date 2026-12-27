// @vitest-environment happy-dom
import "./dom-stubs";
import { describe, expect, it } from "vitest";
import { useEditor } from "@templatical/core";
// Keep SectionBlock ahead of the renderer import. With `dom-stubs` loaded
// first, the reverse order resolves `@templatical/renderer` to Vite's
// missing-optional-peer stub in this file and the suite fails to load.
import SectionBlock from "../src/components/blocks/SectionBlock.vue";
import {
  COLUMN_LAYOUT_PERCENTS,
  createDefaultTemplateContent,
  createSectionBlock,
  getColumnCount,
  type ColumnLayout,
} from "@templatical/types";
import { EDITOR_KEY, TRANSLATIONS_KEY } from "../src/keys";
import enTranslations from "../src/i18n/locales/en";
import { mountEditor } from "./helpers/mount";

/** The percentages the renderer writes for a preset layout. */
function getWidthPercentages(layout: ColumnLayout): string[] {
  return COLUMN_LAYOUT_PERCENTS[layout].map((percent) => `${percent}%`);
}

/**
 * The canvas uses exactly the renderer's percentages (preview surfaces render
 * the same SectionBlock), from `sectionColumnPercents`: a preset row, or the scaled
 * `columnWidths` when the section sets one.
 */

const LAYOUTS: ColumnLayout[] = [
  "1",
  "2",
  "3",
  "4",
  "1-2",
  "2-1",
  "1-3",
  "3-1",
  "1-2-1",
];

function canvasWidths(layout: ColumnLayout): string[] {
  if (layout === "3") return ["33.33%", "33.33%", "33.34%"];
  return getWidthPercentages(layout);
}

function readWidths(element: Element): string[] {
  const row = element.firstElementChild as HTMLElement;
  return Array.from(row.children).map(
    (column) => (column as HTMLElement).style.width,
  );
}

describe("section canvas column widths", () => {
  it.each(LAYOUTS)("%s matches the renderer on the canvas", (layout) => {
    const block = createSectionBlock({
      columns: layout,
      children: Array.from({ length: getColumnCount(layout) }, () => []),
    });
    const content = createDefaultTemplateContent();
    content.blocks = [block];
    const canvas = mountEditor(SectionBlock, {
      props: { block, viewport: "desktop" },
      provides: {
        [EDITOR_KEY]: useEditor({ content }),
        [TRANSLATIONS_KEY]: enTranslations,
      },
    });
    const expected = canvasWidths(layout);

    expect(readWidths(canvas.element)).toEqual(expected);
  });

  it("draws columnWidths [25, 25, 50] on the canvas", () => {
    const block = createSectionBlock({
      columns: "3",
      columnWidths: [25, 25, 50],
      children: [[], [], []],
    });
    const content = createDefaultTemplateContent();
    content.blocks = [block];
    const canvas = mountEditor(SectionBlock, {
      props: { block, viewport: "desktop" },
      provides: {
        [EDITOR_KEY]: useEditor({ content }),
        [TRANSLATIONS_KEY]: enTranslations,
      },
    });
    expect(readWidths(canvas.element)).toEqual(["25%", "25%", "50%"]);
  });
});
