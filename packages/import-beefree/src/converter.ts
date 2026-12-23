import { SdkError } from "@templatical/types";
import {
  defaultLocaleOption,
  localeTag,
  registerLocales,
  text,
  warn,
} from "./localization";
import {
  BUILT_IN_FONT_STACKS,
  isGenericFontFamily,
  parseFontFamilies,
  toBorderCss,
} from "@templatical/types/internal";
import {
  canonicalFontStack,
  columnWidthsIssue,
  createSectionBlock,
  createDefaultTemplateContent,
  isImage,
  sectionColumnPercents,
} from "@templatical/types";
import type {
  BackgroundImage,
  Block,
  BlockVisibility,
  BorderStyle,
  BorderValue,
  ColumnLayout,
  CustomFont,
  ImageBlock,
  SectionBlock,
  SectionWrapper,
  SpacingValue,
  TemplateContent,
} from "@templatical/types";
import type {
  BeeFreeTemplate,
  BeeFreeeRow,
  BeeFreeeColumn,
  BeeFreeeModule,
  BeeFreeeWebFont,
  ImportResult,
  ImportReport,
  ImportReportEntry,
} from "./types";
import {
  convertModule,
  EMPTY_MODULE,
  FALLBACK_TEXT_COLOR,
  moduleKind,
  skippedModuleEntry,
  type ModuleContext,
} from "./block-mapper";
import { decodeEntitiesInTokens } from "./merge-tokens";
import {
  parsePxValue,
  parseColor,
  parseBorderTop,
  extractPadding,
  isTransparentColor,
  readBeefreeBackgroundImage,
} from "./style-parser";

export interface ConvertBeeFreeOptions {
  /** Used when the source declares no default language. */
  defaultLocale?: string;
}

const INVALID_TEMPLATE_MESSAGE =
  "Invalid Beefree template: missing page.rows. Ensure you are passing a valid Beefree JSON export.";
const MALFORMED_NODE_MESSAGE =
  "Invalid Beefree template: a row, column, module or item list entry in page.rows is null or not an object. Ensure you are passing a valid Beefree JSON export.";

function isNode(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * A present list must be an array of node objects. An absent (or null) list
 * reads as empty unless `required`.
 */
function assertObjectList(value: unknown, required = false): void {
  if (value === undefined || value === null) {
    if (required)
      throw new SdkError(MALFORMED_NODE_MESSAGE, { code: "invalid_source" });
    return;
  }
  if (!Array.isArray(value))
    throw new SdkError(MALFORMED_NODE_MESSAGE, { code: "invalid_source" });
  for (const item of value) {
    if (!isNode(item))
      throw new SdkError(MALFORMED_NODE_MESSAGE, { code: "invalid_source" });
  }
}

/** Validate the structural lists the row and module converters dereference. */
function assertRowLists(rows: BeeFreeeRow[]): void {
  assertObjectList(rows);
  for (const row of rows) {
    // An empty row is skipped before anything reads its columns.
    if (row.empty) continue;
    assertObjectList(row.columns);
    if (!Array.isArray(row.columns)) continue;
    for (const column of row.columns) {
      assertObjectList(column.modules, true);
      for (const module of column.modules) {
        // An empty module is skipped before anything reads its descriptor.
        if (module.type === EMPTY_MODULE) continue;
        const descriptor = module.descriptor;
        if (!isNode(descriptor))
          throw new SdkError(MALFORMED_NODE_MESSAGE, {
            code: "invalid_source",
          });
        const iconsList = descriptor.iconsList;
        if (isNode(iconsList)) assertObjectList(iconsList.icons);
        const menuItemsList = descriptor.menuItemsList;
        if (isNode(menuItemsList)) assertObjectList(menuItemsList.items);
        const table = descriptor.table;
        if (!isNode(table) || !isNode(table.content)) continue;
        for (const tableRows of [table.content.headers, table.content.rows]) {
          assertObjectList(tableRows);
          if (!Array.isArray(tableRows)) continue;
          for (const tableRow of tableRows) {
            assertObjectList(tableRow.cells);
          }
        }
      }
    }
  }
}

/**
 * A column's share of Beefree's 12-column grid. An omitted value counts as 6,
 * half the grid, which is what a 2-column row uses when neither side states one.
 */
function columnUnits(column: BeeFreeeColumn): number {
  const value = column["grid-columns"];
  return typeof value === "number" && Number.isFinite(value) ? value : 6;
}

function gridLabel(columns: BeeFreeeColumn[]): string {
  return columns.map(columnUnits).join("-");
}

function columnsEqual(columns: BeeFreeeColumn[]): boolean {
  const first = columnUnits(columns[0]);
  return columns.every((column) => columnUnits(column) === first);
}

/**
 * Thousandths of the left column's share. 8/12 and 2/3 both land on 667 and
 * 7/12 lands on 583, so an exact layout and a near one stay apart.
 */
function ratioMilli(left: number, total: number): number {
  return Math.round((left / total) * 1000);
}

function isExactLayout(
  layout: Exclude<ColumnLayout, "1" | "3" | "4" | "1-2-1">,
  left: number,
  total: number,
): boolean {
  const milli = ratioMilli(left, total);
  if (layout === "2") return milli === 500;
  if (layout === "2-1") return milli === 667;
  if (layout === "1-2") return milli === 333;
  if (layout === "3-1") return milli === 750;
  return milli === 250;
}

/** Thousandths of each column's share of the row, the same scale as `ratioMilli`. */
function columnMillis(columns: BeeFreeeColumn[]): number[] {
  const units = columns.map(columnUnits);
  const total = units.reduce((sum, share) => sum + share, 0);
  if (total <= 0) return units.map(() => 0);
  return units.map((share) => Math.round((share / total) * 1000));
}

function milliDistance(millis: number[], target: readonly number[]): number {
  return millis.reduce(
    (sum, value, index) => sum + Math.abs(value - (target[index] ?? 0)),
    0,
  );
}

interface ResolvedColumns {
  layout: ColumnLayout;
  columnWidths?: number[];
}

/** `sectionColumnPercents` reads `columns`, and a row stores that on `layout`. */
function widthSection(
  section: ResolvedColumns,
): Pick<SectionBlock, "columns" | "columnWidths"> {
  return {
    columns: section.layout,
    ...(section.columnWidths ? { columnWidths: section.columnWidths } : {}),
  };
}

function evenLayout(count: number): ColumnLayout {
  if (count === 3) return "3";
  if (count === 4) return "4";
  return "2";
}

/**
 * The preset a 2-, 3- or 4-column row matches exactly, or `null`. Equal
 * positive shares are `"2"`, `"3"` or `"4"`. A two-column row also matches
 * `1-2`, `2-1`, `1-3` and `3-1`, and a three-column row matches `1-2-1`.
 */
function exactPreset(columns: BeeFreeeColumn[]): ColumnLayout | null {
  const count = columns.length;
  if (count === 2) {
    const left = columnUnits(columns[0]!);
    const total = left + columnUnits(columns[1]!);
    if (total <= 0) return null;
    const layouts = ["2", "2-1", "1-2", "3-1", "1-3"] as const;
    return layouts.find((layout) => isExactLayout(layout, left, total)) ?? null;
  }
  if (count === 3) {
    if (columnsEqual(columns) && columnUnits(columns[0]!) > 0) return "3";
    const total = columns.reduce((sum, column) => sum + columnUnits(column), 0);
    if (
      total > 0 &&
      milliDistance(columnMillis(columns), [250, 500, 250]) === 0
    ) {
      return "1-2-1";
    }
    return null;
  }
  if (count === 4 && columnsEqual(columns) && columnUnits(columns[0]!) > 0) {
    return "4";
  }
  return null;
}

/**
 * The section layout for a Beefree row. One column needs no section from
 * this function. Five or more columns flatten, with the ratio in the
 * warning. Two, three or four columns keep an exact preset, or the even
 * preset of that count plus `columnWidths` from the grid shares. A share
 * that is not above 0 leaves the even preset without `columnWidths`. When
 * those shares total more than 0, one warning names the ratio. A total of
 * 0 or less stays silent.
 */
function resolveColumns(
  columns: BeeFreeeColumn[],
  warnings: string[],
): ResolvedColumns | null {
  if (columns.length === 1) return null;
  if (columns.length >= 5) {
    warnings.push(
      `Row with ${columns.length} columns (${gridLabel(columns)}) was flattened to a single column. Beefree supports arbitrary columns, but Templatical supports up to four columns.`,
    );
    return null;
  }

  const preset = exactPreset(columns);
  if (preset) return { layout: preset };

  const layout = evenLayout(columns.length);
  const shares = columns.map(columnUnits);
  if (columnWidthsIssue({ columns: layout, columnWidths: shares }) !== null) {
    const total = shares.reduce((sum, share) => sum + share, 0);
    if (total > 0) {
      warnings.push(
        `Row with ${columns.length} columns (${gridLabel(columns)}) was kept as an even split. A share that is not above 0 cannot be stored as column widths.`,
      );
    }
    return { layout };
  }
  return {
    layout,
    columnWidths: sectionColumnPercents({
      columns: layout,
      columnWidths: shares,
    }),
  };
}

/**
 * Column widths in px, floored as the renderer floors the width it hands
 * each column. A preset keeps the renderer's thirds (`bodyWidth / 3`). A
 * `columnWidths` override is `bodyWidth × percent / 100`.
 */
function columnPixels(section: ResolvedColumns, bodyWidth: number): number[] {
  const widths = widthSection(section);
  if (widths.columnWidths !== undefined && columnWidthsIssue(widths) === null) {
    return sectionColumnPercents(widths).map((percent) =>
      Math.floor((bodyWidth * percent) / 100),
    );
  }
  const layout = section.layout;
  switch (layout) {
    case "2":
      return [bodyWidth * 0.5, bodyWidth * 0.5].map(Math.floor);
    case "3":
      return [bodyWidth / 3, bodyWidth / 3, bodyWidth / 3].map(Math.floor);
    case "1-2":
      return [bodyWidth / 3, (bodyWidth * 2) / 3].map(Math.floor);
    case "2-1":
      return [(bodyWidth * 2) / 3, bodyWidth / 3].map(Math.floor);
    case "1-3":
      return [bodyWidth * 0.25, bodyWidth * 0.75].map(Math.floor);
    case "3-1":
      return [bodyWidth * 0.75, bodyWidth * 0.25].map(Math.floor);
    case "1-2-1":
      return [bodyWidth * 0.25, bodyWidth * 0.5, bodyWidth * 0.25].map(
        Math.floor,
      );
    case "4":
      return [
        bodyWidth * 0.25,
        bodyWidth * 0.25,
        bodyWidth * 0.25,
        bodyWidth * 0.25,
      ].map(Math.floor);
    default:
      return [Math.floor(bodyWidth)];
  }
}

/**
 * Converts all modules in a column to Templatical blocks.
 */
function convertColumnModules(
  column: BeeFreeeColumn,
  context: ModuleContext,
  entries: ImportReportEntry[],
  warnings: string[],
  percentageColumnWidth?: number,
): Block[] {
  const blocks: Block[] = [];

  for (const module of column.modules) {
    const skipped = skippedModuleEntry(module);
    if (skipped) {
      entries.push(skipped);
      continue;
    }
    // A percentage is a share of the content box. A px width is the size
    // Beefree already computed, measured against the column share.
    let moduleContext = context;
    if (
      percentageColumnWidth !== undefined &&
      usesPercentageMediaWidth(module)
    ) {
      moduleContext = { ...context, columnWidth: percentageColumnWidth };
    }
    const { block, entry, extras } = convertModule(
      module,
      warnings,
      moduleContext,
    );
    const visibility = visibilityFromHideFlags(module.descriptor.computedStyle);
    if (visibility) {
      block.visibility = { ...visibility };
      for (const extra of extras ?? []) extra.visibility = { ...visibility };
    }
    blocks.push(block);
    if (extras?.length) blocks.push(...extras);
    entries.push(entry);
  }

  return blocks;
}

/**
 * The images a row paints. `content.style` is the content area, so its image
 * stays on the section. `container.style` is the band outside that box, so
 * its image stays on the full-width wrapper and still shows in the margins
 * when the content area paints its own fill. Losses go to `warnings`, since
 * rows have no report entry.
 */
function resolveRowBackgroundImage(
  row: BeeFreeeRow,
  width: number,
  warnings: string[],
): { content?: BackgroundImage; band?: BackgroundImage } {
  const content = readBeefreeBackgroundImage(row.content?.style, "Row", width);
  const band = readBeefreeBackgroundImage(
    row.container?.style,
    "Row container",
    width,
  );
  // A background URL is a copied string and can carry a merge tag.
  if (content) content.image.url = decodeEntitiesInTokens(content.image.url);
  if (band) band.image.url = decodeEntitiesInTokens(band.image.url);

  if (content) warnings.push(...content.notes);
  if (band) warnings.push(...band.notes);
  return {
    ...(content ? { content: content.image } : {}),
    ...(band ? { band: band.image } : {}),
  };
}

function addPadding(base: SpacingValue, extra: SpacingValue): SpacingValue {
  return {
    top: base.top + extra.top,
    right: base.right + extra.right,
    bottom: base.bottom + extra.bottom,
    left: base.left + extra.left,
  };
}

function hasPadding(padding: SpacingValue): boolean {
  return (
    padding.top !== 0 ||
    padding.right !== 0 ||
    padding.bottom !== 0 ||
    padding.left !== 0
  );
}

const BORDER_SIDES = ["top", "right", "bottom", "left"] as const;

function toBorderStyle(value: string | undefined): BorderStyle {
  if (value === "dashed" || value === "dotted" || value === "solid")
    return value;
  return "solid";
}

/**
 * A column background that paints. Fully transparent is unset, the same way
 * a border that paints nothing is.
 */
function columnBackgroundColor(
  style: Record<string, string> | undefined,
): string {
  const raw = style?.["background-color"];
  if (isTransparentColor(raw)) return "";
  return parseColor(raw);
}

/** A side that paints nothing has width 0 and keeps its parsed style and color. */
function borderValue(style: Record<string, string> | undefined): BorderValue {
  const border = {} as BorderValue;
  for (const side of BORDER_SIDES) {
    const raw = style?.[`border-${side}`];
    const parsed = raw ? parseBorderTop(raw) : undefined;
    const paints = parsed !== undefined && parsed.drawn && parsed.width > 0;
    border[side] = {
      width: paints ? parsed.width : 0,
      style: toBorderStyle(parsed?.style),
      color: parsed?.color || "#000000",
    };
  }
  return border;
}

/** A column or row style's border as a section border, if any side draws. */
function columnBorder(
  style: Record<string, string> | undefined,
): BorderValue | undefined {
  if (!style) return undefined;
  const border = borderValue(style);
  return BORDER_SIDES.some((side) => border[side].width > 0)
    ? border
    : undefined;
}

function sameBorderSide(
  a: BorderValue["top"],
  b: BorderValue["top"],
  aRaw: string | undefined,
  bRaw: string | undefined,
): boolean {
  return (
    a.width === b.width &&
    a.style === b.style &&
    a.color === b.color &&
    parseBorderTop(aRaw).style === parseBorderTop(bRaw).style
  );
}

/** Gutterless columns supply a section edge only when every drawn side fits. */
function promotedColumnBorder(
  columns: BeeFreeeColumn[],
  rowBorder: BorderValue | undefined,
): BorderValue | undefined {
  if (columns.some((column) => columnBackgroundColor(column.style) !== "")) {
    return undefined;
  }
  const borders = columns.map((column) => borderValue(column.style));
  if (
    !borders.some((border) =>
      BORDER_SIDES.some((side) => border[side].width > 0),
    )
  ) {
    return undefined;
  }
  if (
    borders.slice(1).some((border) => border.left.width > 0) ||
    borders.slice(0, -1).some((border) => border.right.width > 0)
  ) {
    return undefined;
  }
  for (const side of ["top", "bottom"] as const) {
    if (
      borders.some((border) => border[side].width > 0) &&
      !borders.every((border, index) =>
        sameBorderSide(
          border[side],
          borders[0][side],
          columns[index].style?.[`border-${side}`],
          columns[0].style?.[`border-${side}`],
        ),
      )
    ) {
      return undefined;
    }
  }
  const promoted: BorderValue = {
    top: borders[0].top,
    right: borders[borders.length - 1].right,
    bottom: borders[0].bottom,
    left: borders[0].left,
  };
  if (
    rowBorder &&
    BORDER_SIDES.some(
      (side) => rowBorder[side].width > 0 && promoted[side].width > 0,
    )
  ) {
    return undefined;
  }
  return promoted;
}

function isFlag(value: string | boolean | undefined): boolean {
  return value === true || value === "true";
}

function asFlag(value: unknown): string | boolean | undefined {
  return typeof value === "string" || typeof value === "boolean"
    ? value
    : undefined;
}

/**
 * `visibility` from `hideContentOnMobile` / `hideContentOnDesktop`.
 * `true` or `"true"` hides that side. Both unset or false leaves it unset.
 * `hideContentOnAmp` and `hideContentOnHtml` are ignored.
 */
function visibilityFromHideFlags(
  computed:
    | {
        hideContentOnMobile?: unknown;
        hideContentOnDesktop?: unknown;
      }
    | undefined,
): BlockVisibility | undefined {
  const hideMobile = isFlag(asFlag(computed?.hideContentOnMobile));
  const hideDesktop = isFlag(asFlag(computed?.hideContentOnDesktop));
  if (!hideMobile && !hideDesktop) return undefined;
  return { desktop: !hideDesktop, mobile: !hideMobile };
}

function rowVisibility(row: BeeFreeeRow): BlockVisibility | undefined {
  return visibilityFromHideFlags(row.content?.computedStyle);
}

function rowOptsOutOfStack(row: BeeFreeeRow): boolean {
  const value = row.content?.computedStyle?.rowColStackOnMobile;
  return value === false || value === "false";
}

function sameBorder(a: BorderValue, b: BorderValue): boolean {
  return BORDER_SIDES.every(
    (side) =>
      a[side].width === b[side].width &&
      a[side].style === b[side].style &&
      a[side].color === b[side].color,
  );
}

const ROW_BORDER_DROPPED =
  "Row border was dropped; the column border is kept on the section.";

const ROW_STACK_DROPPED =
  "rowColStackOnMobile false was dropped; Templatical keeps columns side by side only on a multi-column section.";

interface RowFrame {
  visibility?: BlockVisibility;
  stackOnMobile?: false;
  wrapper?: SectionWrapper;
  border?: BorderValue;
}

/**
 * Row chrome the section can hold. The container colour and image are the
 * band outside the content box (`wrapper`, viewport-wide); the section fill
 * stays the content colour the caller already chose. The section fill covers
 * only the content box, so a band the same colour as that fill still paints
 * the margins whenever the page around the section is another colour. A band
 * the colour of both the fill and the page adds nothing and is left off. On a
 * row with a content image, a band matching the fill is left off with a
 * warning: Outlook on Windows paints the wrapper colour over the section's
 * image. A column border already chosen for the section wins over the row
 * border.
 */
function rowFrame(
  row: BeeFreeeRow,
  sectionBackground: string,
  pageBackground: string,
  columnBorderValue: BorderValue | undefined,
  applyStack: boolean,
  warnings: string[],
  bandImage?: BackgroundImage,
  contentImage?: BackgroundImage,
): RowFrame {
  const visibility = rowVisibility(row);
  const band = parseColor(row.container?.style?.["background-color"]);
  const matchesFill = band !== "" && band === sectionBackground;
  let bandColor: string | undefined = band || undefined;
  if (matchesFill && band === pageBackground) {
    bandColor = undefined;
  } else if (matchesFill && contentImage) {
    bandColor = undefined;
    warnings.push(
      `Row band colour ${band} was dropped: Outlook on Windows paints a band colour over the row's background image, so the margins outside the content show the page background.`,
    );
  }
  const wrapper: SectionWrapper | undefined =
    bandColor || bandImage
      ? {
          ...(bandColor ? { backgroundColor: bandColor } : {}),
          ...(bandImage ? { backgroundImage: bandImage } : {}),
          fullWidth: true,
        }
      : undefined;

  let border = columnBorderValue;
  const rowBorder = columnBorder(row.content?.style);
  if (rowBorder) {
    if (!border) border = rowBorder;
    else if (!sameBorder(border, rowBorder)) warnings.push(ROW_BORDER_DROPPED);
  }

  let stackOnMobile: false | undefined;
  if (rowOptsOutOfStack(row)) {
    if (applyStack) stackOnMobile = false;
    else warnings.push(ROW_STACK_DROPPED);
  }

  return {
    ...(visibility ? { visibility } : {}),
    ...(stackOnMobile === false ? { stackOnMobile } : {}),
    ...(wrapper ? { wrapper } : {}),
    ...(border ? { border } : {}),
  };
}

function frameNeedsSection(frame: RowFrame): boolean {
  return (
    frame.visibility !== undefined ||
    frame.wrapper !== undefined ||
    frame.border !== undefined
  );
}

/**
 * `content.style.width` is the content box. A section has no width of its
 * own, so a value other than the email width is reported and left.
 */
function warnIfContentWidthDiffers(
  row: BeeFreeeRow,
  emailWidth: number,
  warnings: string[],
): void {
  const raw = row.content?.style?.width;
  if (typeof raw !== "string" || raw.trim() === "") return;
  const px = parsePxValue(raw);
  if (px > 0 && px === emailWidth) return;
  const shown = px > 0 ? `${px}px` : `"${raw.trim()}"`;
  warnings.push(
    `Row content width ${shown} differs from the email width ${emailWidth}px. A section has no width of its own, so the row keeps the email width.`,
  );
}

const COLUMN_BOX_DROPPED =
  "Column background/border was dropped; a multi-column row has no per-column box.";

function drawnSide(side: BorderValue["left"] | undefined): number {
  return toBorderCss(side) === null ? 0 : Math.trunc(side!.width);
}

/**
 * Whole pixels MJML gives each column's content. `bodyWidth` is the width
 * inside the row's side padding; a row border still shrinks the box.
 * The share is the preset, or `columnWidths` when the row sets one.
 */
function renderedColumnContentWidths(
  section: ResolvedColumns,
  bodyWidth: number,
  border: BorderValue | undefined,
): number[] {
  const sectionBox = sectionContentBox(bodyWidth, border);
  return sectionColumnPercents(widthSection(section)).map((percent) =>
    Math.floor((sectionBox * percent) / 100),
  );
}

/** Whole pixels of the section box after its horizontal border. */
function sectionContentBox(
  bodyWidth: number,
  border: BorderValue | undefined,
): number {
  return (
    Math.floor(bodyWidth) - drawnSide(border?.left) - drawnSide(border?.right)
  );
}

/**
 * The content box a percentage image or video is a share of: the column
 * after the section border, less the column's own side padding. Module
 * padding is still subtracted once, by the mapper.
 */
function percentageMediaColumnWidth(
  columnContentWidth: number,
  padding: SpacingValue,
): number {
  return Math.max(0, columnContentWidth - padding.left - padding.right);
}

/** Same percentage shape the mapper reads (`"50%"`, `".5%"`). */
const PERCENT_MEDIA_WIDTH = /^(?:\d+(?:\.\d+)?|\.\d+)%$/;

function isPercentMediaWidth(value: unknown): boolean {
  return typeof value === "string" && PERCENT_MEDIA_WIDTH.test(value.trim());
}

/**
 * An image or video whose shown width is a percentage of the content box.
 * `fullwidth` is already `"full"`, and a px width stays on the column share.
 */
function usesPercentageMediaWidth(module: BeeFreeeModule): boolean {
  const descriptor = module.descriptor;
  // An image addon goes through the same image converter, so it is sized the same way.
  if (moduleKind(module) === "image") {
    const classes = descriptor.computedStyle?.class;
    if (
      typeof classes === "string" &&
      classes.trim().split(/\s+/).includes("fullwidth")
    ) {
      return false;
    }
    return isPercentMediaWidth(descriptor.computedStyle?.width);
  }
  if (module.type === "mailup-bee-newsletter-modules-video") {
    return isPercentMediaWidth(
      descriptor.computedStyle?.width ?? descriptor.style?.width,
    );
  }
  return false;
}

/**
 * True when the renderer would emit `fluid-on-mobile` on its own: `"full"`,
 * or a pixel width at or above the room inside the image's side padding and
 * border.
 */
function imageFillsColumn(
  block: ImageBlock,
  columnContentWidth: number,
): boolean {
  const padding = block.styles.padding;
  const room =
    Math.floor(columnContentWidth) -
    Math.trunc(padding.left) -
    Math.trunc(padding.right) -
    drawnSide(block.border?.left) -
    drawnSide(block.border?.right);
  return block.width === "full" || block.width >= room;
}

/**
 * Beefree does not widen an image on a phone when the image sits in a column
 * narrower than the email. Pin those that fill their column, which is when
 * the renderer would stretch them. A full-width row stays on the automatic
 * rule.
 */
function keepColumnImagesAtDesktopWidth(
  blocks: Block[],
  columnContentWidth: number,
): void {
  for (const block of blocks) {
    if (!isImage(block) || block.fluidOnMobile !== undefined) continue;
    if (imageFillsColumn(block, columnContentWidth)) {
      block.fluidOnMobile = false;
    }
  }
}

/** One warning per row when a column's background or border has nowhere to go. */
function warnIfColumnBoxDropped(
  columns: BeeFreeeColumn[],
  warnings: string[],
): void {
  const dropped = columns.some((column) => {
    const style = column.style;
    return (
      columnBackgroundColor(style) !== "" || columnBorder(style) !== undefined
    );
  });
  if (dropped) warnings.push(COLUMN_BOX_DROPPED);
}

/**
 * Column padding has no per-column box. Left and right sit on every module,
 * top on the first and bottom on the last, so the stack keeps the column's
 * inset. A block's mobile padding replaces all four sides on phones, so it
 * takes the same inset.
 */
function foldColumnPadding(blocks: Block[], padding: SpacingValue): void {
  if (blocks.length === 0 || !hasPadding(padding)) return;
  const last = blocks.length - 1;
  blocks.forEach((block, index) => {
    for (const own of [block.styles.padding, block.mobile?.padding]) {
      if (!own) continue;
      own.left += padding.left;
      own.right += padding.right;
      if (index === 0) own.top += padding.top;
      if (index === last) own.bottom += padding.bottom;
    }
  });
}

/**
 * Processes a single Beefree row into one or more Templatical blocks.
 */
function processRow(
  row: BeeFreeeRow,
  settings: TemplateContent["settings"],
  entries: ImportReportEntry[],
  warnings: string[],
  bodyFontFamily?: string,
): Block[] {
  const columns = row.columns;
  if (!columns || columns.length === 0) return [];
  const bodyFont = bodyFontFamily ? { bodyFontFamily } : {};

  // Track locked/synced metadata
  if (row.locked) {
    warnings.push(
      "A locked row was imported. Lock metadata was dropped; content is preserved.",
    );
  }
  if (row.synced) {
    warnings.push(
      "A synced row was imported. Sync metadata was dropped; content is preserved.",
    );
  }

  warnIfContentWidthDiffers(row, settings.width, warnings);

  const resolved = resolveColumns(columns, warnings);

  // The content colour is the inner box. The container colour, when it
  // differs, is the band outside that box.
  const rowBg = parseColor(row.content?.style?.["background-color"]);
  const images = resolveRowBackgroundImage(row, settings.width, warnings);
  const backgroundImage = images.content;
  // Row padding sits inside the row's background, around every column.
  const rowPadding = extractPadding(row.content?.style);

  if (resolved === null || resolved.layout === "1") {
    // Single column, or five or more columns flattened onto the body width,
    // inside the row's side padding.
    const context = {
      columnWidth: settings.width - rowPadding.left - rowPadding.right,
      textColor: settings.textColor,
      ...bodyFont,
    };
    if (columns.length === 1) {
      const column = columns[0];
      // The column is the inner box: its padding adds to the row's, and its
      // background replaces the row's where it is set.
      const padding = addPadding(rowPadding, extractPadding(column.style));
      const blocks = convertColumnModules(
        column,
        context,
        entries,
        warnings,
        percentageMediaColumnWidth(
          sectionContentBox(
            settings.width,
            columnBorder(column.style) ?? columnBorder(row.content?.style),
          ),
          padding,
        ),
      );
      const backgroundColor = columnBackgroundColor(column.style) || rowBg;
      const frame = rowFrame(
        row,
        backgroundColor,
        settings.backgroundColor,
        columnBorder(column.style),
        false,
        warnings,
        images.band,
        backgroundImage,
      );
      // A background, a border, padding or row chrome can't survive on bare modules.
      if (
        backgroundColor ||
        backgroundImage ||
        hasPadding(padding) ||
        frameNeedsSection(frame)
      ) {
        return [
          createSectionBlock({
            columns: "1",
            children: [blocks],
            styles: {
              padding,
              ...(backgroundColor ? { backgroundColor } : {}),
            },
            ...(backgroundImage ? { backgroundImage } : {}),
            ...frame,
          }),
        ];
      }
      return blocks;
    }

    const blocks: Block[] = [];
    const flatBox =
      sectionContentBox(settings.width, columnBorder(row.content?.style)) -
      rowPadding.left -
      rowPadding.right;
    for (const column of columns) {
      const columnPadding = extractPadding(column.style);
      const converted = convertColumnModules(
        column,
        context,
        entries,
        warnings,
        percentageMediaColumnWidth(flatBox, columnPadding),
      );
      foldColumnPadding(converted, columnPadding);
      blocks.push(...converted);
    }
    warnIfColumnBoxDropped(columns, warnings);
    const frame = rowFrame(
      row,
      rowBg,
      settings.backgroundColor,
      undefined,
      false,
      warnings,
      images.band,
      backgroundImage,
    );
    if (
      rowBg ||
      backgroundImage ||
      hasPadding(rowPadding) ||
      frameNeedsSection(frame)
    ) {
      return [
        createSectionBlock({
          columns: "1",
          children: [blocks],
          styles: {
            padding: rowPadding,
            ...(rowBg ? { backgroundColor: rowBg } : {}),
          },
          ...(backgroundImage ? { backgroundImage } : {}),
          ...frame,
        }),
      ];
    }
    return blocks;
  }

  // Multi-column — wrap in a SectionBlock. Each column's padding folds into
  // its modules; only continuous outer borders fit the section box.
  // MJML lays the columns out inside the section's side padding.
  const innerWidth = settings.width - rowPadding.left - rowPadding.right;
  const widths = columnPixels(resolved, innerWidth);
  const frame = rowFrame(
    row,
    rowBg,
    settings.backgroundColor,
    undefined,
    true,
    warnings,
    images.band,
    backgroundImage,
  );
  const promoted = promotedColumnBorder(columns, frame.border);
  if (promoted) {
    const border = {} as BorderValue;
    for (const side of BORDER_SIDES) {
      border[side] = frame.border?.[side].width
        ? frame.border[side]
        : promoted[side];
    }
    frame.border = border;
  }
  const contentWidths = renderedColumnContentWidths(
    resolved,
    innerWidth,
    frame.border,
  );
  const children: Block[][] = columns.map((col, index) => {
    const columnPadding = extractPadding(col.style);
    const blocks = convertColumnModules(
      col,
      {
        columnWidth: widths[index],
        textColor: settings.textColor,
        ...bodyFont,
      },
      entries,
      warnings,
      // One content width per resolved column, so every index has one.
      percentageMediaColumnWidth(contentWidths[index]!, columnPadding),
    );
    foldColumnPadding(blocks, columnPadding);
    return blocks;
  });
  if (!promoted) warnIfColumnBoxDropped(columns, warnings);
  children.forEach((column, index) => {
    keepColumnImagesAtDesktopWidth(column, contentWidths[index] ?? 0);
  });

  const section = createSectionBlock({
    columns: resolved.layout,
    ...(resolved.columnWidths ? { columnWidths: resolved.columnWidths } : {}),
    children,
    styles: {
      padding: rowPadding,
      ...(rowBg ? { backgroundColor: rowBg } : {}),
    },
    ...(backgroundImage ? { backgroundImage } : {}),
    ...frame,
  });

  return [section];
}

/**
 * Extracts template-level settings from the Beefree body.
 */
function extractSettings(
  template: BeeFreeTemplate,
): TemplateContent["settings"] {
  const body = template.page.body;
  const contentStyle = body?.content?.style ?? {};
  const computedStyle = body?.content?.computedStyle ?? {};
  const containerStyle = body?.container?.style ?? {};

  // Exports keep the body width in `computedStyle.messageWidth` and usually
  // carry no `style.width`.
  const width =
    parsePxValue(computedStyle.messageWidth) ||
    parsePxValue(contentStyle.width);
  const bgColor =
    parseColor(contentStyle["background-color"]) ||
    parseColor(containerStyle["background-color"]) ||
    "#ffffff";
  const fontFamily = canonicalFontStack(contentStyle["font-family"]) || "Arial";
  const linkColor = parseColor(computedStyle.linkColor);

  return {
    width: width || 600,
    backgroundColor: bgColor,
    textColor: parseColor(contentStyle.color) || FALLBACK_TEXT_COLOR,
    ...(linkColor ? { linkColor } : {}),
    // Beefree underlines per link, in the link's own markup, and has no
    // template-wide switch, so links take the browser default: underlined.
    linkUnderline: true,
    fontFamily,
    locale: "en",
  };
}

function parseBeeFreeTemplate(
  input: BeeFreeTemplate | string,
): BeeFreeTemplate {
  const parsed: unknown = typeof input === "string" ? safeParse(input) : input;
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new SdkError(INVALID_TEMPLATE_MESSAGE, { code: "invalid_source" });
  }
  return parsed as BeeFreeTemplate;
}

function safeParse(source: string): unknown {
  try {
    return JSON.parse(source);
  } catch {
    throw new SdkError(INVALID_TEMPLATE_MESSAGE, { code: "invalid_source" });
  }
}

/**
 * Converts a Beefree template JSON to Templatical TemplateContent.
 *
 * @param template - A Beefree JSON export, as an object or as JSON text
 * @returns An ImportResult with the converted content and a detailed report
 *
 * @example
 * ```ts
 * import { convertBeeFreeTemplate } from '@templatical/import-beefree';
 *
 * const beeFreeJson = JSON.parse(fileContent);
 * const { content, report, customFonts } = convertBeeFreeTemplate(beeFreeJson);
 *
 * // Use the content with the editor
 * const editor = init({ container: '#editor', content, fonts: { customFonts } });
 *
 * // Check the report for any issues
 * console.log(report.summary);
 * console.log(report.warnings);
 * ```
 */
export function convertBeeFreeTemplate(
  template: BeeFreeTemplate | string,
  options: ConvertBeeFreeOptions = {},
): ImportResult {
  return convertParsedBeeFreeTemplate(parseBeeFreeTemplate(template), options);
}

function convertParsedBeeFreeTemplate(
  template: BeeFreeTemplate,
  options: ConvertBeeFreeOptions,
): ImportResult {
  // Validate structure
  if (!Array.isArray(template?.page?.rows)) {
    throw new SdkError(INVALID_TEMPLATE_MESSAGE, { code: "invalid_source" });
  }
  assertRowLists(template.page.rows);

  const entries: ImportReportEntry[] = [];
  const warnings: string[] = [];
  const blocks: Block[] = [];

  // Faces the host has to load. A system stack needs no file, and a face
  // that nothing in the template uses draws no warning.
  const customFonts = collectCustomFonts(template.page.body?.webFonts);
  warnForMissingFontUrls(template, customFonts, warnings);

  // Rows are measured against the width the imported template renders at.
  const settings = extractSettings(template);
  // The wrapper font is this stack, not `settings.fontFamily`: that falls
  // back to Arial when the body sets no font.
  const bodyFontFamily =
    canonicalFontStack(template.page.body?.content?.style?.["font-family"]) ||
    undefined;
  const meta = template.page.head?.meta ?? template.head?.meta;
  const declared =
    template.page.body?.language?.value ??
    template.page.language?.value ??
    template.language?.value ??
    (typeof meta?.lang === "string" && meta.lang.trim()
      ? meta.lang
      : undefined);
  settings.locale =
    (declared ? localeTag(declared, warnings) : null) ??
    defaultLocaleOption(options.defaultLocale, warnings) ??
    "en";
  if (typeof meta?.preheader === "string")
    settings.preheaderText = decodeEntitiesInTokens(meta.preheader);
  for (const key of ["subject", "title", "description"] as const) {
    const value = meta?.[key];
    if (typeof value === "string" && value.trim())
      warn(warnings, `Dropped metadata "${key}": the host owns this field.`);
  }
  for (const [code, values] of Object.entries(meta?.translations ?? {})) {
    const locale = localeTag(code, warnings);
    if (!locale) continue;
    for (const key of Object.keys(values)) {
      if (key === "preheader" && typeof values.preheader === "string") {
        text(
          settings,
          locale,
          "preheaderText",
          settings.preheaderText,
          decodeEntitiesInTokens(values.preheader),
        );
      } else {
        warn(
          warnings,
          `Dropped language "${locale}" metadata "${key}": ${["subject", "title", "description"].includes(key) ? "the host owns this field" : "no language mapping for this format"}.`,
        );
      }
    }
  }

  // Process rows
  for (const row of template.page.rows) {
    if (row.empty) continue;
    blocks.push(
      ...processRow(row, settings, entries, warnings, bodyFontFamily),
    );
  }

  // Build template content
  const content: TemplateContent = {
    ...createDefaultTemplateContent(),
    blocks,
    settings,
  };

  registerLocales(content);

  // Build report summary
  const summary = {
    total: entries.length,
    converted: entries.filter((e) => e.status === "converted").length,
    approximated: entries.filter((e) => e.status === "approximated").length,
    htmlFallback: entries.filter((e) => e.status === "html-fallback").length,
    skipped: entries.filter((e) => e.status === "skipped").length,
  };

  const report: ImportReport = { entries, warnings, summary };

  return { content, report, customFonts };
}

/**
 * Families Beefree ships as system stacks, beyond the built-in web-safe set.
 * They show up as the face itself or as a fallback (`Helvetica Neue`,
 * `Lucida Grande`) and have nothing to download.
 */
const WEB_SAFE_FONTS = new Set<string>([
  ...Object.keys(BUILT_IN_FONT_STACKS),
  "helvetica neue",
  "lucida grande",
  "lucida sans unicode",
  "lucida sans",
  "geneva",
  "times",
  "courier",
  "segoe",
  "segoe ui",
  "baskerville",
]);

/** The first real family in a `font-family` value. `""` for inherit or a generic. */
function declaredFontName(value: string | undefined): string {
  if (!value) return "";
  const named = parseFontFamilies(value).find(
    (family) => !isGenericFontFamily(family),
  );
  return named?.name ?? "";
}

function isWebSafeFont(name: string): boolean {
  return WEB_SAFE_FONTS.has(name.toLowerCase());
}

/**
 * `webFonts` entries a host can load. The name is the first family of
 * `fontFamily` (what the template's CSS names), then `name`. A duplicate
 * name keeps the first URL. A system face, `inherit`, or a blank URL is
 * skipped.
 */
function collectCustomFonts(
  webFonts: BeeFreeeWebFont[] | undefined,
): CustomFont[] {
  const fonts: CustomFont[] = [];
  const seen = new Set<string>();
  for (const font of webFonts ?? []) {
    const url = typeof font.url === "string" ? font.url.trim() : "";
    if (!url) continue;
    const name =
      declaredFontName(font.fontFamily) || declaredFontName(font.name);
    if (!name || isWebSafeFont(name)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    fonts.push({ name, url: withGoogleFontStyles(url) });
  }
  return fonts;
}

/** Regular, bold and both italics, in each Google Fonts API's syntax. */
const GOOGLE_FONT_STYLES = {
  "/css": ":400,400i,700,700i",
  "/css2": ":ital,wght@0,400;0,700;1,400;1,700",
} as const;

/**
 * A Google Fonts URL whose family names no styles serves weight 400 alone,
 * and the browser then draws bold and italic text in the regular face: the
 * file is a variable font declared at 400, which is never synthesised. Beefree
 * lists its web fonts that way (`css?family=Montserrat`) and still shows the
 * bold, so each such family asks for regular, bold and both italics. A family
 * that names its styles, and any other URL, is kept as written.
 */
function withGoogleFontStyles(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.hostname !== "fonts.googleapis.com") return url;
  const styles =
    GOOGLE_FONT_STYLES[parsed.pathname as keyof typeof GOOGLE_FONT_STYLES];
  if (styles === undefined) return url;

  const queryStart = url.indexOf("?");
  if (queryStart === -1) return url;
  const hashStart = url.indexOf("#", queryStart);
  const queryEnd = hashStart === -1 ? url.length : hashStart;
  // The query is rewritten as text: URLSearchParams would percent-encode the
  // `|`, `:` and `;` that the API reads.
  const query = url
    .slice(queryStart + 1, queryEnd)
    .split("&")
    .map((part) => {
      if (!part.startsWith("family=")) return part;
      // Families are separated by `|`, or `%7C` when encoded; the capture
      // keeps each separator as written.
      const pieces = part.slice("family=".length).split(/(\||%7c)/i);
      return `family=${pieces
        .map((piece, index) =>
          index % 2 === 1 ||
          piece === "" ||
          piece.includes(":") ||
          /%3a/i.test(piece)
            ? piece
            : `${piece}${styles}`,
        )
        .join("")}`;
    })
    .join("&");
  return `${url.slice(0, queryStart + 1)}${query}${url.slice(queryEnd)}`;
}

/** `font-family` values on the body and in modules, not the `webFonts` list. */
function collectUsedFontValues(template: BeeFreeTemplate): string[] {
  const found: string[] = [];
  const take = (value: unknown): void => {
    if (typeof value === "string") {
      // Stop at the attribute's closing quote. A family name may itself be quoted.
      for (const match of value.matchAll(
        /font-family\s*:\s*((?:[^;}"]|"[^"]*")+)/gi,
      )) {
        found.push(match[1].trim());
      }
      return;
    }
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) take(item);
      return;
    }
    for (const [key, child] of Object.entries(value)) {
      if (key === "webFonts") continue;
      if (key === "font-family" && typeof child === "string") found.push(child);
      else take(child);
    }
  };
  take(template.page.body?.content);
  take(template.page.rows);
  return found;
}

function warnForMissingFontUrls(
  template: BeeFreeTemplate,
  customFonts: readonly CustomFont[],
  warnings: string[],
): void {
  const loaded = new Set(customFonts.map((font) => font.name.toLowerCase()));
  for (const value of collectUsedFontValues(template)) {
    const name = declaredFontName(value);
    if (!name || isWebSafeFont(name)) continue;
    const key = name.toLowerCase();
    if (loaded.has(key)) continue;
    loaded.add(key);
    warn(
      warnings,
      `Font "${name}" is used but Beefree provides no URL for it.`,
    );
  }
}
