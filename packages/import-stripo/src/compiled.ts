import { load, type Cheerio, type CheerioAPI } from "cheerio";
import type { AnyNode, Element } from "domhandler";
import { createSectionBlock } from "@templatical/types";
import type { Block, ColumnLayout, SpacingValue } from "@templatical/types";
import { hasAnyToken, hasToken, isHidden } from "./classes";
import { statedLayout, statedPx, unequalWidthNote } from "./column-width";
import type { StatedColumns } from "./column-width";
import {
  colorFromPaint,
  columnRooms,
  emailBodyWidth,
  readBoxPadding,
  resolveSectionImage,
  resolveSectionPaint,
  sectionWrapper,
  withoutBandOverImage,
  type ImageLayer,
  type ReadBackgroundImage,
  type SectionPaint,
} from "./css";
import {
  bandImage,
  blocksFromHtml,
  imageLayer,
  imageOf,
  pushEntry,
  recordImageSpan,
  withBackground,
  type ConvertCtx,
} from "./fragment";
import { buttonFrom, menuFrom, socialFrom, spacerFrom } from "./labelled";

const ZERO: SpacingValue = { top: 0, right: 0, bottom: 0, left: 0 };
const COLUMN_TOKENS = ["es-left", "es-right"] as const;
const STRIPE_TOKENS = ["es-header", "es-content", "es-footer"] as const;
const BODY_SELECTOR =
  "[class~='es-header-body'], [class~='es-content-body'], [class~='es-footer-body']";

const BETWEEN_NOTE = "Content between columns was placed after them.";
const SEAM_NOTE = "This row's padding was split across more than one section.";

type WidgetKind = "menu" | "social" | "button" | "spacer";

type Piece =
  { kind: "flow"; nodes: AnyNode[] } | { kind: "column"; el: Element };

function paintOf($el: Cheerio<Element>): string {
  return colorFromPaint($el.attr("style"), $el.attr("bgcolor"));
}

function stripeToken($el: Cheerio<Element>): string | undefined {
  return STRIPE_TOKENS.find((token) => hasToken($el, token));
}

function topStripes($: CheerioAPI): Cheerio<Element>[] {
  const out: Cheerio<Element>[] = [];
  $("[class]").each((_, node) => {
    const $el = $(node) as Cheerio<Element>;
    if (!stripeToken($el)) return;
    const nested = $el
      .parents()
      .toArray()
      .some((parent) =>
        hasAnyToken($(parent) as Cheerio<Element>, STRIPE_TOKENS),
      );
    if (nested) return;
    out.push($el);
  });
  return out;
}

function directRows(
  $table: Cheerio<Element>,
  $: CheerioAPI,
): Cheerio<Element>[] {
  const $direct = $table.children("tr");
  const $nested = $table.children("tbody, thead, tfoot").children("tr");
  const $rows = $direct.length > 0 ? $direct : $nested;
  return $rows.toArray().map((node) => $(node) as Cheerio<Element>);
}

function directCell($table: Cheerio<Element>): Cheerio<Element> {
  const $direct = $table.children("tr").children("td, th");
  const $nested = $table
    .children("tbody, thead, tfoot")
    .children("tr")
    .children("td, th");
  return ($direct.length > 0 ? $direct : $nested).first() as Cheerio<Element>;
}

/** First content table whose path from a cell stripe is visible. */
function firstVisibleTable(
  $stripe: Cheerio<Element>,
  $: CheerioAPI,
): Cheerio<Element> {
  const pending: AnyNode[] = [];
  const children = $stripe[0].children;
  for (let i = children.length - 1; i >= 0; i--) pending.push(children[i]);
  while (pending.length > 0) {
    const node = pending.pop()!;
    if (node.type !== "tag") continue;
    const $el = $(node) as Cheerio<Element>;
    if (isHidden($el)) continue;
    if (node.name === "table") return $el;
    for (let i = node.children.length - 1; i >= 0; i--)
      pending.push(node.children[i]);
  }
  return $([]) as Cheerio<Element>;
}

/** Paint on the stripe table, else on its cell. A `td` stripe is its own paint. */
function bandColor($stripe: Cheerio<Element>): string {
  const own = paintOf($stripe);
  if (own) return own;
  if ($stripe.is("td") || $stripe.is("th")) return "";
  const $cell = directCell($stripe);
  return $cell.length > 0 ? paintOf($cell) : "";
}

/** A column's image: on its `es-left` / `es-right` table, else on that table's cell. */
function columnImage(
  $column: Cheerio<Element>,
  boxWidth: number,
): ReadBackgroundImage | null {
  const own = imageOf($column, "Column", boxWidth);
  if (own) return own;
  const $cell = directCell($column);
  return $cell.length > 0 ? imageOf($cell, "Column", boxWidth) : null;
}

interface StripeImages {
  body: ImageLayer | null;
  band: ImageLayer | null;
  bodyPainted: boolean;
}

function hasPadding(padding: SpacingValue): boolean {
  return (
    padding.top !== 0 ||
    padding.right !== 0 ||
    padding.bottom !== 0 ||
    padding.left !== 0
  );
}

function splitPadding(
  padding: SpacingValue,
  count: number,
  index: number,
): SpacingValue {
  if (count <= 1) return { ...padding };
  return {
    top: index === 0 ? padding.top : 0,
    right: padding.right,
    bottom: index === count - 1 ? padding.bottom : 0,
    left: padding.left,
  };
}

function isColumn($el: Cheerio<Element>): boolean {
  return $el.is("table") && hasAnyToken($el, COLUMN_TOKENS);
}

function containsColumn($el: Cheerio<Element>, $: CheerioAPI): boolean {
  const stop = $el[0];
  let found = false;
  $el.find("table").each((_, node) => {
    if (found) return;
    const $n = $(node) as Cheerio<Element>;
    if (!hasAnyToken($n, COLUMN_TOKENS)) return;
    let $parent = $n.parent();
    while ($parent.length > 0 && $parent[0] !== stop) {
      if (hasAnyToken($parent as Cheerio<Element>, COLUMN_TOKENS)) return;
      $parent = $parent.parent();
    }
    found = true;
  });
  return found;
}

/**
 * Columns in one cell are one section. Flow before them, between them and
 * after them becomes its own one-column section, in that order.
 */
function collectPieces($root: Cheerio<Element>, $: CheerioAPI): Piece[] {
  const pieces: Piece[] = [];
  const walk = ($parent: Cheerio<Element>) => {
    const flow: AnyNode[] = [];
    const flush = () => {
      if (flow.length === 0) return;
      pieces.push({ kind: "flow", nodes: flow.splice(0, flow.length) });
    };
    for (const node of $parent.contents().toArray()) {
      if (node.type === "text") {
        if (node.data.trim()) flow.push(node);
        continue;
      }
      if (node.type !== "tag") continue;
      const $el = $(node) as Cheerio<Element>;
      if (isHidden($el)) continue;
      if (isColumn($el)) {
        flush();
        pieces.push({ kind: "column", el: node });
        continue;
      }
      if (containsColumn($el, $)) {
        flush();
        walk($el);
        continue;
      }
      flow.push(node);
    }
    flush();
  };
  walk($root);
  return pieces;
}

function widgetKind($el: Cheerio<Element>): WidgetKind | null {
  if (hasToken($el, "es-menu")) {
    if (!$el.is("table") && $el.find("table").length > 0) return null;
    return "menu";
  }
  if (hasToken($el, "es-social")) return "social";
  if (hasToken($el, "es-button")) {
    if ($el.is("a") || $el.find("a").length > 0) return "button";
    return null;
  }
  if (hasToken($el, "es-spacer")) return "spacer";
  return null;
}

function containsWidget($el: Cheerio<Element>, $: CheerioAPI): boolean {
  let found = false;
  $el.find("[class]").each((_, node) => {
    if (found) return;
    if (widgetKind($(node) as Cheerio<Element>)) found = true;
  });
  return found;
}

function widgetBlocks(
  $el: Cheerio<Element>,
  kind: WidgetKind,
  $: CheerioAPI,
  ctx: ConvertCtx,
  room: number | undefined,
): Block[] {
  if (kind === "button") return [buttonFrom($el, "es-button", ctx)];
  if (kind === "spacer") return [spacerFrom($el, "es-spacer", ctx, $, room)];
  if (kind === "social") return [socialFrom($el, $, "es-social", ctx)];
  const menu = menuFrom($el, $, "es-menu", ctx);
  if (menu) return [menu];
  return blocksFromHtml($.html($el) ?? "", ctx);
}

/** Widgets stay where they sit. A run of everything else goes through HTML import. */
function convertRegion(
  nodes: AnyNode[],
  $: CheerioAPI,
  ctx: ConvertCtx,
  room?: number,
): Block[] {
  const out: Block[] = [];
  let pending = "";
  const flush = () => {
    if (!pending.trim()) {
      pending = "";
      return;
    }
    out.push(...blocksFromHtml(pending, ctx));
    pending = "";
  };
  const visit = (node: AnyNode) => {
    if (node.type === "text") {
      if (node.data.trim()) pending += node.data;
      return;
    }
    if (node.type !== "tag") return;
    const $el = $(node) as Cheerio<Element>;
    if ($el.is("head, style, script")) return;
    if (isHidden($el)) return;
    const kind = widgetKind($el);
    if (kind) {
      flush();
      out.push(...widgetBlocks($el, kind, $, ctx, room));
      return;
    }
    if (containsWidget($el, $)) {
      for (const child of $el.contents().toArray()) visit(child);
      return;
    }
    pending += $.html(node) ?? "";
  };
  for (const node of nodes) visit(node);
  flush();
  return out;
}

function regionFromElement(
  $el: Cheerio<Element>,
  $: CheerioAPI,
  ctx: ConvertCtx,
  room?: number,
): Block[] {
  return convertRegion($el.contents().toArray(), $, ctx, room);
}

function hasBlocks(children: Block[][]): boolean {
  return children.some((column) => column.length > 0);
}

/** The column table's px width, else its cell's. A non-px length is unread. */
function declaredColumnPx($col: Cheerio<Element>): number | undefined {
  const fromTable = statedPx($col.attr("width"), $col.attr("style"));
  if (fromTable !== undefined) return fromTable;
  const $cell = directCell($col);
  return statedPx($cell.attr("width"), $cell.attr("style"));
}

function columnChildren(
  cols: Element[],
  $: CheerioAPI,
  ctx: ConvertCtx,
  bodyWidth: number,
  padding: SpacingValue,
): {
  children: Block[][];
  layout: ColumnLayout;
  columnWidths?: number[];
  flattenNote?: string;
  widthNote?: string;
} | null {
  const count = cols.length;
  const counted: "1" | "2" | "3" | "4" =
    count >= 4 ? "4" : count === 3 ? "3" : count === 2 ? "2" : "1";
  const fold = count >= 5;
  const used = fold ? 4 : counted === "1" ? 1 : count;
  // Folded columns share the fourth slot, so their widths set no ratio.
  const widths = cols.map((el) => declaredColumnPx($(el) as Cheerio<Element>));
  const stated: StatedColumns =
    counted === "1"
      ? { layout: "1" }
      : fold
        ? { layout: "4", note: unequalWidthNote(widths, "4") }
        : statedLayout(widths, counted);
  const { layout, columnWidths } = stated;
  const rooms = columnRooms(bodyWidth, layout, padding, used, columnWidths);
  let children: Block[][];
  if (fold) {
    const rest: Block[] = [];
    for (const el of cols.slice(3)) {
      rest.push(
        ...regionFromElement($(el) as Cheerio<Element>, $, ctx, rooms[3]),
      );
    }
    children = [
      regionFromElement($(cols[0]) as Cheerio<Element>, $, ctx, rooms[0]),
      regionFromElement($(cols[1]) as Cheerio<Element>, $, ctx, rooms[1]),
      regionFromElement($(cols[2]) as Cheerio<Element>, $, ctx, rooms[2]),
      rest,
    ];
  } else {
    children = cols.map((el, index) =>
      regionFromElement($(el) as Cheerio<Element>, $, ctx, rooms[index]),
    );
  }
  if (!hasBlocks(children)) return null;
  const widthNote = stated.note;
  if (!fold) return { children, layout, columnWidths, widthNote };
  const flattenNote = `Row with ${count} columns was flattened; extra columns merged into the fourth slot. Templatical supports up to four columns per section.`;
  ctx.warnings.push(flattenNote);
  return { children, layout, flattenNote, widthNote };
}

function flowNodes(pieces: Piece[]): AnyNode[] {
  return pieces.flatMap((piece) => (piece.kind === "flow" ? piece.nodes : []));
}

function groupsFromPieces(
  pieces: Piece[],
): Array<{ mode: "flow" | "columns"; pieces: Piece[]; extra?: string }> {
  const columns = pieces.filter((piece) => piece.kind === "column");
  if (columns.length === 0) {
    return pieces.length > 0 ? [{ mode: "flow", pieces }] : [];
  }
  let first = -1;
  let last = -1;
  pieces.forEach((piece, index) => {
    if (piece.kind !== "column") return;
    if (first === -1) first = index;
    last = index;
  });
  const groups: Array<{
    mode: "flow" | "columns";
    pieces: Piece[];
    extra?: string;
  }> = [];
  const leading = pieces.slice(0, first);
  if (leading.length > 0) groups.push({ mode: "flow", pieces: leading });
  groups.push({ mode: "columns", pieces: columns });
  const between = pieces
    .slice(first + 1, last)
    .filter((piece) => piece.kind === "flow");
  if (between.length > 0) {
    groups.push({ mode: "flow", pieces: between, extra: BETWEEN_NOTE });
  }
  const trailing = pieces.slice(last + 1);
  if (trailing.length > 0) groups.push({ mode: "flow", pieces: trailing });
  return groups;
}

function sectionsFromRow(
  $row: Cheerio<Element>,
  $: CheerioAPI,
  ctx: ConvertCtx,
  token: string,
  paint: SectionPaint,
  images: StripeImages,
  bodyWidth: number,
): Block[] {
  if (isHidden($row)) return [];
  const pieces: Piece[] = [];
  let padding = { ...ZERO };
  let sawCell = false;
  let $structure: Cheerio<Element> | null = null;
  $row.children("td, th").each((_, cell) => {
    const $cell = $(cell) as Cheerio<Element>;
    if (isHidden($cell)) return;
    if (!sawCell) {
      padding = readBoxPadding($cell.attr("class"), $cell.attr("style"));
      sawCell = true;
      $structure = $cell;
    }
    pieces.push(...collectPieces($cell, $));
  });
  if (!sawCell || pieces.length === 0) return [];

  const rendered: Array<{
    children: Block[][];
    layout: ColumnLayout;
    columnWidths?: number[];
    extra?: string;
    widthNote?: string;
    columnImages: Array<ReadBackgroundImage | null>;
  }> = [];
  for (const group of groupsFromPieces(pieces)) {
    if (group.mode === "columns") {
      const cols = group.pieces.flatMap((piece) =>
        piece.kind === "column" ? [piece.el] : [],
      );
      const built = columnChildren(cols, $, ctx, bodyWidth, padding);
      if (!built) continue;
      rendered.push({
        children: built.children,
        layout: built.layout,
        columnWidths: built.columnWidths,
        extra: built.flattenNote,
        widthNote: built.widthNote,
        columnImages: cols.map((el) =>
          columnImage($(el) as Cheerio<Element>, bodyWidth),
        ),
      });
      continue;
    }
    const blocks = convertRegion(
      flowNodes(group.pieces),
      $,
      ctx,
      columnRooms(bodyWidth, "1", padding, 1)[0],
    );
    if (blocks.length === 0) continue;
    rendered.push({
      children: [blocks],
      layout: "1",
      extra: group.extra,
      columnImages: [],
    });
  }
  if (rendered.length === 0) return [];

  const seam =
    rendered.length > 1 && hasPadding(padding) ? SEAM_NOTE : undefined;
  const structure = imageLayer($structure, "Section", bodyWidth);
  return rendered.map((group, index) => {
    const image = resolveSectionImage({
      structure,
      body: images.body,
      band: images.band,
      columns: group.columnImages,
      bodyPainted: images.bodyPainted,
    });
    const groupPaint = withoutBandOverImage(paint, image.image !== undefined);
    const notes = [
      ...groupPaint.notes,
      group.extra,
      group.widthNote,
      ...image.notes,
      seam,
    ].filter((note): note is string => Boolean(note));
    const entry = pushEntry(
      ctx,
      token,
      "section",
      notes.length > 0 ? "approximated" : "converted",
      notes.length > 0 ? notes.join(" ") : undefined,
    );
    recordImageSpan(ctx, image.source, entry);
    recordImageSpan(ctx, image.bandSource, entry);
    const wrapper = sectionWrapper(groupPaint, image.band);
    const section = createSectionBlock({
      columns: group.layout,
      ...(group.columnWidths ? { columnWidths: group.columnWidths } : {}),
      children: group.children,
      styles: { padding: splitPadding(padding, rendered.length, index) },
      ...(wrapper ? { wrapper } : {}),
      ...(image.image ? { backgroundImage: image.image } : {}),
    });
    return withBackground(section, groupPaint.backgroundColor);
  });
}

function sectionsFromStripe(
  $stripe: Cheerio<Element>,
  $: CheerioAPI,
  ctx: ConvertCtx,
): Block[] {
  if (isHidden($stripe)) return [];
  const token = stripeToken($stripe) ?? "es-content";
  const $body = $stripe.find(BODY_SELECTOR).first() as Cheerio<Element>;
  const $rowTable =
    $stripe.is("td, th") && $body.length === 0
      ? firstVisibleTable($stripe, $)
      : $stripe;
  const rows =
    $body.length > 0 ? directRows($body, $) : directRows($rowTable, $);
  const $width = $body.length > 0 ? $body : $stripe;
  const bodyWidth = emailBodyWidth($width.attr("width"), $width.attr("style"));
  const paint = resolveSectionPaint(
    ctx.pageBackground ?? "#ffffff",
    bandColor($stripe),
    $body.length > 0 ? paintOf($body) : "",
    $body.length > 0,
  );
  const images: StripeImages = {
    body: imageLayer($body, "Section", bodyWidth),
    band: bandImage($stripe, directCell($stripe), bodyWidth),
    bodyPainted: $body.length > 0 && paintOf($body) !== "",
  };
  const out: Block[] = [];
  for (const $row of rows) {
    out.push(...sectionsFromRow($row, $, ctx, token, paint, images, bodyWidth));
  }
  return out;
}

export function convertCompiled(html: string, ctx: ConvertCtx): Block[] {
  const $ = load(html);
  const stripes = topStripes($);
  if (stripes.length === 0) {
    return convertRegion($.root().contents().toArray(), $, ctx);
  }
  const out: Block[] = [];
  for (const $stripe of stripes)
    out.push(...sectionsFromStripe($stripe, $, ctx));
  return out;
}
