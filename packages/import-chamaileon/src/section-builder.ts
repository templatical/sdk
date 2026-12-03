import { createSectionBlock } from "@templatical/types";
import type { Block, BlockVisibility, SpacingValue } from "@templatical/types";
import { noteValue } from "./note-value";
import {
  parseColor,
  parsePadding,
  parsePx,
  readChamaileonBackgroundImage,
} from "./attribute-parser";
import {
  convertLeaf,
  isLoopType,
  markLoopApproximated,
  readLoopExpression,
  skippedLoopEntry,
  type MapContext,
} from "./block-mapper";
import { COLUMN_COUNT, columnPixels, matchColumnLayout } from "./column-layout";
import { readAttrs, readStyle, styleValue } from "./normalize";
import type { ChamaileonNode, ImportReportEntry } from "./types";

/**
 * Build a `SectionBlock` from a Chamaileon `fullwidth`. Returns an array so
 * an empty fullwidth produces nothing.
 *
 * Boxes flatten into the parent. A nested `multicolumn` flattens into the
 * parent column — never a nested `type: "section"`.
 */
export function buildFullwidth(
  node: ChamaileonNode,
  ctx: MapContext,
  entries: ImportReportEntry[],
): Block[] {
  const style = readStyle(node, ctx.variables, ctx.stats);
  const attrs = readAttrs(node, ctx.variables, ctx.stats);
  const contentFill = parseColor(styleValue(style, "contentBackgroundColor"));
  const outerFill = parseColor(styleValue(style, "backgroundColor"));
  const content = readChamaileonBackgroundImage(
    style,
    "contentBackground",
    "Section",
    ctx.bodyWidth,
  );
  const band = readChamaileonBackgroundImage(
    style,
    "background",
    "fullwidth",
    ctx.bodyWidth,
  );

  const original = node.children ?? [];
  const sole =
    original.length === 1 && original[0].type === "box"
      ? original[0]
      : undefined;
  const soleStyle = sole ? readStyle(sole, ctx.variables, ctx.stats) : {};
  // Only a real fill is copied. Padding, radius and a dropped image are still
  // losses, so they must not take this path.
  const copySoleFill =
    sole !== undefined &&
    parseColor(styleValue(soleStyle, "backgroundColor")) !== undefined &&
    contentFill === undefined;
  const soleImage =
    sole !== undefined && !content
      ? readChamaileonBackgroundImage(
          soleStyle,
          "background",
          "Box",
          ctx.bodyWidth,
        )
      : null;
  // Paint is copied only onto a section we actually emit. A box with no
  // visible descendant flattens to nothing, so its image and fill are losses.
  const keepsSolePaint = sole !== undefined && hasVisibleDescendant(sole);
  const imageKept = soleImage && keepsSolePaint ? sole : undefined;
  const fillCopied = copySoleFill && keepsSolePaint ? sole : undefined;
  // `isPaintedBox` reads the style again, and each read counts a variable.
  // A lone box whose copied fill (and a kept image) is its only paint has
  // nothing to report; skipping that read keeps the pinned count at two.
  const skipReport =
    sole !== undefined &&
    !losesPaint(soleStyle, imageKept !== undefined, fillCopied !== undefined)
      ? sole
      : undefined;

  const flattened = flattenBoxes(
    original,
    ctx,
    entries,
    skipReport,
    imageKept,
    fillCopied,
  );
  if (flattened.length === 0) return [];

  const mcIndex = flattened.findIndex((child) => child.type === "multicolumn");
  const reasons: string[] = [];

  const section = createSectionBlock();
  // The content padding insets the columns, so each column's room is its
  // share of the body less that padding.
  const padding = contentPadding(style);
  const innerWidth = Math.max(0, ctx.bodyWidth - padding.left - padding.right);

  if (mcIndex === -1) {
    section.columns = "1";
    section.children = [
      convertColumnChildren(
        flattened,
        withColumnWidth(ctx, innerWidth),
        entries,
      ),
    ];
  } else {
    const driving = flattened[mcIndex];
    const before = flattened.slice(0, mcIndex);
    const after = flattened.slice(mcIndex + 1);
    if (before.length > 0 || after.length > 0) {
      reasons.push(
        "fullwidth mixes a multicolumn with sibling leaves; siblings were placed in column 0.",
      );
    }

    const columns = (driving.children ?? []).filter(
      (child) => child.type === "column",
    );
    const widthsPx = columns.map((column) =>
      parsePx(styleValue(readStyle(column, ctx.variables, ctx.stats), "width")),
    );
    const { layout, exact, columnWidths } = matchColumnLayout(widthsPx);
    if (!exact) {
      reasons.push(
        `Column widths ${formatWidths(widthsPx)} have no exact Templatical layout; resolved to "${layout}".${columns.length > 4 ? " Templatical supports up to four columns." : ""}`,
      );
    }

    const stacking = asString(
      readAttrs(driving, ctx.variables, ctx.stats).stacking,
    );
    if (stacking === "none") {
      section.stackOnMobile = false;
    } else if (stacking !== undefined && stacking !== "left-on-top") {
      reasons.push(`unknown stacking "${noteValue(stacking)}" omitted`);
    }

    const slots = COLUMN_COUNT[layout];
    const pixels = columnPixels(layout, innerWidth, columnWidths);
    const children: Block[][] = Array.from({ length: slots }, () => []);
    const slotCtx = (slot: number): MapContext =>
      withColumnWidth(ctx, Math.round(pixels[slot]!));

    children[0].push(...convertColumnChildren(before, slotCtx(0), entries));
    columns.forEach((column, index) => {
      const slot = Math.min(index, slots - 1);
      children[slot].push(
        ...convertColumnChildren(column.children ?? [], slotCtx(slot), entries),
      );
    });
    children[0].push(...convertColumnChildren(after, slotCtx(0), entries));

    section.columns = layout;
    if (columnWidths) section.columnWidths = columnWidths;
    section.children = children;
  }

  const soleFill = copySoleFill
    ? parseColor(
        styleValue(
          readStyle(sole, ctx.variables, ctx.stats),
          "backgroundColor",
        ),
      )
    : undefined;
  const fill = contentFill ?? soleFill;

  section.styles.padding = padding;
  if (fill) section.styles.backgroundColor = fill;

  const own = content ?? soleImage;
  if (own) reasons.push(...own.notes);
  if (band) reasons.push(...band.notes);
  if (own?.image) section.backgroundImage = own.image;

  // The outer colour and image are the viewport band. A section image keeps
  // the band colour off the wrapper: Outlook desktop paints a wrapper colour
  // over that image. The band image still sits on the wrapper.
  const wrapperColor = outerFill && !own?.image ? outerFill : undefined;
  if (outerFill && own?.image) {
    reasons.push(
      `fullwidth background colour ${outerFill} was dropped: Outlook desktop paints a wrapper colour over the section's background image.`,
    );
  }
  if (wrapperColor || band?.image) {
    const image = band?.image;
    section.wrapper = {
      ...(wrapperColor ? { backgroundColor: wrapperColor } : {}),
      ...(image
        ? { backgroundImage: { ...image, position: { ...image.position } } }
        : {}),
      fullWidth: true,
    };
  }

  const visibility = readVisibility(attrs);
  if (visibility) section.visibility = visibility;

  entries.push({
    sourceTag: "fullwidth",
    templaticalBlockType: "section",
    status: reasons.length > 0 ? "approximated" : "converted",
    ...(reasons.length > 0 ? { note: reasons.join(" ") } : {}),
  });

  return [section];
}

const BOX_IMAGE_DROPPED = "box background image dropped";

/**
 * True when flattening this box yields a block. Placeholders and empty
 * nested boxes do not, so the fullwidth that holds only those emits nothing.
 */
function hasVisibleDescendant(node: ChamaileonNode): boolean {
  for (const child of node.children ?? []) {
    if (child.type === "placeholder") continue;
    if (child.type === "box") {
      if (hasVisibleDescendant(child)) return true;
      continue;
    }
    return true;
  }
  return false;
}

function hasBoxImage(style: Record<string, unknown>): boolean {
  return (
    readChamaileonBackgroundImage(style, "background", "Box", undefined) !==
    null
  );
}

function flattenBoxes(
  nodes: ChamaileonNode[],
  ctx: MapContext,
  entries: ImportReportEntry[],
  skipReport?: ChamaileonNode,
  imageKept?: ChamaileonNode,
  fillCopied?: ChamaileonNode,
): ChamaileonNode[] {
  const out: ChamaileonNode[] = [];
  for (const child of nodes) {
    if (child.type === "placeholder") continue;
    if (child.type !== "box") {
      out.push(child);
      continue;
    }
    if (child !== skipReport) {
      const keepsImage = child === imageKept;
      const copiedFill = child === fillCopied;
      if (isPaintedBox(child, ctx, keepsImage, copiedFill)) {
        reportPaintedBox(child, ctx, entries, keepsImage, copiedFill);
      }
    }
    out.push(...flattenBoxes(child.children ?? [], ctx, entries));
  }
  return out;
}

function convertColumnChildren(
  nodes: ChamaileonNode[],
  ctx: MapContext,
  entries: ImportReportEntry[],
): Block[] {
  const blocks: Block[] = [];
  for (const child of nodes) {
    if (child.type === "placeholder") continue;
    if (child.type === "box") {
      if (isPaintedBox(child, ctx)) reportPaintedBox(child, ctx, entries);
      blocks.push(...convertColumnChildren(child.children ?? [], ctx, entries));
      continue;
    }
    if (child.type === "multicolumn") {
      const innerColumns = (child.children ?? []).filter(
        (column) => column.type === "column",
      );
      entries.push({
        sourceTag: "multicolumn",
        templaticalBlockType: null,
        status: "approximated",
        note: `nested multicolumn flattened (${innerColumns.length} columns)`,
      });
      for (const column of innerColumns) {
        blocks.push(
          ...convertColumnChildren(column.children ?? [], ctx, entries),
        );
      }
      continue;
    }
    if (child.type === "column") {
      blocks.push(...convertColumnChildren(child.children ?? [], ctx, entries));
      continue;
    }
    if (isLoopType(child.type)) {
      const type = child.type ?? "loop";
      const expression = readLoopExpression(child, ctx);
      const kids = child.children ?? [];
      if (kids.length === 0) {
        entries.push(skippedLoopEntry(type, expression));
        continue;
      }
      const from = entries.length;
      blocks.push(...convertColumnChildren(kids, ctx, entries));
      markLoopApproximated(entries, from, type, expression);
      continue;
    }
    const converted = convertLeaf(child, ctx);
    entries.push(converted.entry);
    if (converted.block) blocks.push(converted.block);
  }
  return blocks;
}

/**
 * Whether flattening the box loses paint the section does not keep.
 * `fillCopied` is a fill moved onto the section; `imageKept` is a background
 * image moved the same way. Padding and a radius never move.
 */
function isPaintedBox(
  node: ChamaileonNode,
  ctx: MapContext,
  imageKept = false,
  fillCopied = false,
): boolean {
  return losesPaint(
    readStyle(node, ctx.variables, ctx.stats),
    imageKept,
    fillCopied,
  );
}

function losesPaint(
  style: Record<string, unknown>,
  imageKept = false,
  fillCopied = false,
): boolean {
  if (!fillCopied && parseColor(styleValue(style, "backgroundColor"))) {
    return true;
  }
  if (!imageKept && hasBoxImage(style)) return true;
  const padding = parsePadding(style);
  if (
    padding.top !== 0 ||
    padding.right !== 0 ||
    padding.bottom !== 0 ||
    padding.left !== 0
  ) {
    return true;
  }
  const radius = parsePx(styleValue(style, "borderRadius"));
  return radius !== undefined && radius > 0;
}

function reportPaintedBox(
  node: ChamaileonNode,
  ctx: MapContext,
  entries: ImportReportEntry[],
  imageKept = false,
  fillCopied = false,
): void {
  const style = readStyle(node, ctx.variables, ctx.stats);
  const fill = fillCopied
    ? undefined
    : parseColor(styleValue(style, "backgroundColor"));
  const image = !imageKept && hasBoxImage(style);
  const lost = [
    fill ? `box fill ${fill} dropped` : "",
    image ? BOX_IMAGE_DROPPED : "",
  ].filter(Boolean);
  entries.push({
    sourceTag: "box",
    templaticalBlockType: null,
    status: "approximated",
    note: lost.length > 0 ? lost.join("; ") : "box padding/radius dropped",
  });
}

function contentPadding(style: Record<string, unknown>): SpacingValue {
  return {
    top: parsePx(styleValue(style, "contentPaddingTop")) ?? 0,
    right: parsePx(styleValue(style, "contentPaddingRight")) ?? 0,
    bottom: parsePx(styleValue(style, "contentPaddingBottom")) ?? 0,
    left: parsePx(styleValue(style, "contentPaddingLeft")) ?? 0,
  };
}

function withColumnWidth(ctx: MapContext, columnWidth: number): MapContext {
  return { ...ctx, columnWidth };
}

function formatWidths(widthsPx: Array<number | undefined>): string {
  return widthsPx
    .map((width) => (width === undefined ? "auto" : `${width}px`))
    .join(", ");
}

function readVisibility(
  attrs: Record<string, unknown>,
): BlockVisibility | undefined {
  const hideOnMobile = attrs.hideOnMobile === true;
  const hideOnDesktop = attrs.hideOnDesktop === true;
  if (!hideOnMobile && !hideOnDesktop) return undefined;
  return { desktop: !hideOnDesktop, mobile: !hideOnMobile };
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}
