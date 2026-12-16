import type { BlockType } from "@templatical/types";
import { HERO_PALETTE_TYPE } from "./heroShortcut";

/**
 * The block type a palette entry inserts, which its button declares as
 * `data-drag-type`. Entry ids aren't block types: a custom block's is
 * `custom:<type>`, and the Hero shortcut inserts a section.
 */
export function paletteDragType(paletteType: string): BlockType {
  if (paletteType.startsWith("custom:")) return "custom";
  if (paletteType === HERO_PALETTE_TYPE) return "section";
  return paletteType as BlockType;
}

/**
 * Drop-guard for a section column's VueDraggable `put` predicate.
 *
 * MJML forbids `<mj-section>` inside `<mj-column>`, so a section nested in a
 * column is dropped from the exported MJML (#292), and core refuses the move,
 * which snaps the block back (#1527). The column must reject a section up front.
 *
 * Sortable passes the list's own item, never the block inside it, so every
 * item of a `blocks`-group list declares the block type it is or inserts as
 * `data-drag-type` (canvas and column items, palette buttons). An item that
 * declares none is rejected, so a new list that forgets the attribute fails
 * visibly instead of letting a section through.
 */
export function canDropInSectionColumn(el: HTMLElement): boolean {
  const type = el.dataset.dragType;
  return Boolean(type) && type !== "section";
}
