import type { AppliedHero } from "@templatical/types/internal";
import type {
  Block,
  HeroVerticalAlign,
  SectionBlock,
} from "@templatical/types";
import {
  columnWidthsIssue,
  isSection,
  sectionColumnPercents,
} from "@templatical/types";
import { resolveHero } from "@templatical/types/internal";
import type { BlockRenderer, RenderContext } from "../render-context";
import { getWidthPixels } from "../columns";
import { columnWidthClass } from "../column-fallback";
import { escapeAttr } from "../escape";
import { heroGeometry } from "../hero-geometry";
import { toPaddingString } from "../padding";
import {
  backgroundImageAttrs,
  bgAttr,
  borderAttr,
  borderRadiusAttr,
  exactHorizontalInset,
  horizontalInset,
} from "../utils";
import { isHiddenOnAll, getCssClassAttr } from "../visibility";
import { wrapWithDisplayCondition } from "../display-condition";

// `BlockRenderer` is defined in `../render-context`, next to the `blockRenderers`
// override map it types. Re-exported here so the package's
// `export type { BlockRenderer } from "./renderers/section"` entry point resolves
// for consumers.
export type { BlockRenderer };

/**
 * Render a section block with columns to MJML markup.
 */
export function renderSection(
  block: SectionBlock,
  context: RenderContext,
  renderBlock: BlockRenderer,
): string {
  if (isHiddenOnAll(block)) {
    return "";
  }

  const hero = resolveHero(block);
  if (hero?.applied) {
    return renderHero(block, hero, context, renderBlock);
  }

  const columnsLayout = block.columns;
  const percents = sectionColumnPercents(block);
  const columnWidths = percents.map((percent) => `${percent}%`);
  // A preset keeps `getWidthPixels`: 33.33% of 600 floors to 199, and a
  // third is 200. A full-width image in that column uses the third.
  const usableOverride =
    block.columnWidths !== undefined && columnWidthsIssue(block) === null;
  const columnWidthsPx = usableOverride
    ? percents.map((percent) => (context.containerWidth * percent) / 100)
    : getWidthPixels(columnsLayout, context.containerWidth);
  // What MJML gives each column's content: the emitted percentage of the room
  // inside the section's padding and border, floored as MJML floors it. From
  // the percentage strings, not `columnWidthsPx`: 33.33% of 600 is 199, a
  // third is 200.
  const sectionBox =
    Math.floor(context.contentWidth) -
    horizontalInset(block.styles.padding, block.border);
  const columnContentWidths = columnWidths.map((width) =>
    Math.floor((sectionBox * parseFloat(width)) / 100),
  );
  // CSS retains fractional side insets, so caps use the browser's available
  // room while content widths keep MJML's whole-pixel arithmetic.
  const capBox = Math.floor(
    context.contentWidth -
      exactHorizontalInset(block.styles.padding, block.border),
  );
  const padding = toPaddingString(block.styles.padding);
  const bgColor = bgAttr(block.styles.backgroundColor, "native");
  const bgImage = backgroundImageAttrs(block.backgroundImage);
  const visibilityAttr = getCssClassAttr(block);
  const borderRadiusAttrStr = borderRadiusAttr(block.borderRadius);
  const borderAttrStr = borderAttr(block.border);
  // MJML's `mj-section`, `mj-group` and `mj-column` each default to
  // `direction="ltr"` and inline it on their own element, so an RTL email
  // needs it on all three — the column's inline style otherwise resets the
  // text inside to LTR under a section that reverses the column order.
  const dirAttr = context.contentDirection === "rtl" ? ' direction="rtl"' : "";

  const children = block.children;
  const columnsContent: string[] = [];
  // Columns that stack on phones also get a width class, so clients that drop
  // `<style>` keep them side by side (see `column-fallback.ts`). An `mj-group`
  // writes its column widths inline already, and one column needs nothing.
  const grouped = block.stackOnMobile === false && children.length > 1;
  const tagsWidths = !grouped && children.length > 1;

  for (let index = 0; index < children.length; index++) {
    const column = children[index];
    const width = columnWidths[index] ?? "100%";
    const columnWidth = Math.floor(
      columnWidthsPx[index] ?? context.containerWidth,
    );

    // Sections cannot be nested inside columns per MJML spec — drop any
    // SectionBlocks that landed inside a column (via tampered JSON or a
    // future API). Keeping them would emit `<mj-section>` inside
    // `<mj-column>`, which mjml@5 rejects with a hard error.
    const filteredColumn = filterHtmlBlocks(
      column,
      context.allowHtmlBlocks,
    ).filter((child) => !isSection(child));
    const columnContext = context.withContainerWidth(
      columnWidth,
      columnContentWidths[index] ?? sectionBox,
    );

    const columnBlocks = filteredColumn
      .map((child) =>
        wrapWithDisplayCondition(child, renderBlock(child, columnContext)),
      )
      .filter((value) => value !== "")
      .join("\n");

    const content =
      columnBlocks === "" ? "<mj-text>&nbsp;</mj-text>" : columnBlocks;

    const columnBox = Math.floor((capBox * parseFloat(width)) / 100);
    const widthClass =
      tagsWidths && columnBox > 0
        ? ` css-class="${columnWidthClass(columnBox)}"`
        : "";
    if (widthClass) context.columnWidths.add(columnBox);
    columnsContent.push(`<mj-column width="${width}"${widthClass}${dirAttr}>
${content}
</mj-column>`);
  }

  const columns = columnsContent.join("\n");

  // Opting out of mobile stacking wraps the columns in an `<mj-group>`, which
  // keeps them side-by-side below 480px instead of stacking (MJML's default).
  // `mj-group` requires percentage column widths. `sectionColumnPercents`
  // already guarantees that. Only meaningful with 2+ columns.
  const body = grouped
    ? `<mj-group${dirAttr}>
${columns}
</mj-group>`
    : columns;

  return `<mj-section${bgColor}${bgImage} padding="${padding}"${borderAttrStr}${borderRadiusAttrStr}${visibilityAttr}${dirAttr}>
${body}
</mj-section>`;
}

/**
 * Render a section `resolveHero` applies as an `<mj-hero>`. The content is
 * column 0's blocks, filtered as a column's are; mj-hero takes content
 * elements directly, with no `mj-column`.
 *
 * The hero's box is the room its bands leave it, `context.contentWidth`
 * floored as MJML floors every band; Outlook draws the image at exactly that
 * width. Its content renders `"full"` at the box and gets the box less the
 * hero's own side padding as its room, as mj-hero gives it: no border comes
 * off, since a hero draws none.
 *
 * Left out on purpose: `border` (mj-hero has none), `background-size` and
 * `background-repeat` (it always paints `cover`, unrepeated) and `direction`
 * (it inlines none, so its text keeps the body's `dir`). An unset fill is
 * `transparent`, since mj-hero's own default is white.
 */
/** mj-hero names the centre `middle`. */
const MJ_HERO_VERTICAL_ALIGN: Readonly<Record<HeroVerticalAlign, string>> = {
  top: "top",
  center: "middle",
  bottom: "bottom",
};

function renderHero(
  block: SectionBlock,
  hero: AppliedHero,
  context: RenderContext,
  renderBlock: BlockRenderer,
): string {
  const boxWidth = Math.floor(context.contentWidth);
  const geometry = heroGeometry(hero, boxWidth, block.styles.padding);
  const bgColor =
    bgAttr(block.styles.backgroundColor, "native") ||
    ' background-color="transparent"';
  const padding = toPaddingString(block.styles.padding);
  const borderRadiusAttrStr = borderRadiusAttr(block.borderRadius);
  const visibilityAttr = getCssClassAttr(block);
  const contentContext = context.withContainerWidth(
    boxWidth,
    boxWidth - horizontalInset(block.styles.padding),
  );

  const content = filterHtmlBlocks(
    block.children[0] ?? [],
    context.allowHtmlBlocks,
  )
    .filter((child) => !isSection(child))
    .map((child) =>
      wrapWithDisplayCondition(child, renderBlock(child, contentContext)),
    )
    .filter((value) => value !== "")
    .join("\n");

  return `<mj-hero mode="${geometry.mode}" height="${geometry.height}px" background-url="${escapeAttr(hero.image.url)}" background-width="${geometry.backgroundWidth}px" background-height="${geometry.backgroundHeight}px" background-position="${escapeAttr(hero.image.position)}"${bgColor} padding="${padding}" vertical-align="${MJ_HERO_VERTICAL_ALIGN[hero.verticalAlign]}"${borderRadiusAttrStr}${visibilityAttr}>
${content}
</mj-hero>`;
}

/**
 * Filter out HTML blocks if they are not allowed.
 */
function filterHtmlBlocks(blocks: Block[], allowHtmlBlocks: boolean): Block[] {
  if (allowHtmlBlocks) {
    return blocks;
  }

  return blocks.filter((block) => block.type !== "html");
}
