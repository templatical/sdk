import { resolveMobileOverrides } from "@templatical/types/internal";
import { type Block, type ViewportSize } from "@templatical/types";

/** Blocks the renderer sizes and aligns through every descendant of the block. */
const TEXT_BLOCKS: ReadonlySet<string> = new Set([
  "title",
  "paragraph",
  "menu",
  "table",
]);

export interface MobileTextPresentation {
  classes: string[];
  style: Record<string, string>;
}

/**
 * The canvas half of the renderer's mobile text rules: in the mobile viewport a
 * mobile font size reaches every run of text in a title, paragraph, menu, table
 * or button, and a mobile alignment every element of a text block, inline-sized
 * or aligned text included. `styles/index.css` holds the two rules; this
 * returns the classes that turn them on and the values they read.
 */
export function mobileTextPresentation(
  block: Block,
  viewport: ViewportSize | undefined,
): MobileTextPresentation {
  const result: MobileTextPresentation = { classes: [], style: {} };
  if (viewport !== "mobile") return result;
  const { applied } = resolveMobileOverrides(block);
  if (
    applied.fontSize !== undefined &&
    (TEXT_BLOCKS.has(block.type) || block.type === "button")
  ) {
    result.classes.push("tpl-mobile-font-size");
    result.style["--tpl-mobile-font-size"] = `${applied.fontSize}px`;
  }
  if (applied.textAlign !== undefined && TEXT_BLOCKS.has(block.type)) {
    result.classes.push("tpl-mobile-text-align");
    result.style["--tpl-mobile-text-align"] = applied.textAlign;
  }
  return result;
}
