import type { Block, SectionBlock, TemplateContent } from "@templatical/types";
import { isSection, isWrapper } from "@templatical/types";
import type { WalkContext } from "./types";
import { isOpaqueHex } from "./contrast";

const DEFAULT_BG = "#ffffff";
const DEFAULT_TEXT = "#1a1a1a";

/**
 * Pure traversal of the block tree. Calls `visit` once per block in
 * document order, providing a context with the resolved background color
 * (nearest opaque ancestor) and structural refs.
 *
 * Sections cannot nest (renderer enforces this), so the walker doesn't
 * descend into a section that lives inside a column. Wrappers are descended
 * so composed layout trees are fully visited. Custom blocks are visited but
 * not descended into.
 */
export function walkBlocks(
  content: TemplateContent,
  visit: (
    block: Block,
    ctx: {
      parent: Block | null;
      section: SectionBlock | null;
      columnIndex: number | null;
      depth: number;
      resolvedBackgroundColor: string;
      resolvedTextColor: string;
    },
  ) => void,
): void {
  const rootBg = isOpaqueHex(content.settings.backgroundColor)
    ? content.settings.backgroundColor.toLowerCase()
    : DEFAULT_BG;
  // Document-level default text color — constant across the tree. Text blocks
  // that don't set their own `color` inherit it, so it's the effective color
  // contrast rules compare against.
  const rootTextColor = isOpaqueHex(content.settings.textColor)
    ? content.settings.textColor.toLowerCase()
    : DEFAULT_TEXT;

  const walk = (block: Block, ctx: WalkContext): void => {
    // A block's own opaque backgroundColor is what's behind its content —
    // visit it with that resolved bg so contrast rules compare against the
    // right surface. Falls back to the inherited section/template bg.
    const ownBg = block.styles?.backgroundColor;
    const effectiveBg = isOpaqueHex(ownBg)
      ? (ownBg as string).toLowerCase()
      : ctx.resolvedBackgroundColor;
    const blockCtx: WalkContext =
      effectiveBg === ctx.resolvedBackgroundColor
        ? ctx
        : { ...ctx, resolvedBackgroundColor: effectiveBg };

    visit(block, blockCtx);

    if (isWrapper(block)) {
      for (const child of block.children) {
        walk(child, {
          parent: block,
          section: ctx.section,
          columnIndex: null,
          depth: ctx.depth + 1,
          resolvedBackgroundColor: effectiveBg,
          resolvedTextColor: ctx.resolvedTextColor,
        });
      }
      return;
    }

    if (!isSection(block)) {
      return;
    }

    block.children.forEach((column, columnIndex) => {
      column.forEach((child) =>
        walk(child, {
          parent: block,
          section: block,
          columnIndex,
          depth: ctx.depth + 1,
          resolvedBackgroundColor: effectiveBg,
          resolvedTextColor: ctx.resolvedTextColor,
        }),
      );
    });
  };

  for (const block of content.blocks) {
    walk(block, {
      parent: null,
      section: null,
      columnIndex: null,
      depth: 0,
      resolvedBackgroundColor: rootBg,
      resolvedTextColor: rootTextColor,
    });
  }
}
