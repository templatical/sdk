import { load, type Cheerio, type CheerioAPI } from "cheerio";
import type { AnyNode, Element } from "domhandler";
import { createHtmlBlock, createSectionBlock } from "@templatical/types";
import type { Block, SpacingValue } from "@templatical/types";
import {
  hasAnyToken,
  isHidden,
  tokenStartingWith,
  topLevelWithToken,
} from "./classes";
import { statedLayout, statedPx } from "./column-width";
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
import {
  buttonFrom,
  labelledInnerBlocks,
  menuFrom,
  socialFrom,
  spacerFrom,
} from "./labelled";

const ZERO: SpacingValue = { top: 0, right: 0, bottom: 0, left: 0 };
const BODY_SELECTOR =
  "[class~='es-header-body'], [class~='es-content-body'], [class~='es-footer-body']";
const COLUMN_TOKENS = ["es-left", "es-right"] as const;

function columnLayout(
  count: number,
  ctx: ConvertCtx,
): { layout: "1" | "2" | "3" | "4"; flattenNote?: string } {
  if (count <= 1) return { layout: "1" };
  if (count === 2) return { layout: "2" };
  if (count === 3) return { layout: "3" };
  if (count === 4) return { layout: "4" };
  const flattenNote = `Row with ${count} columns was flattened to a single column. Templatical supports up to four columns per section.`;
  ctx.warnings.push(flattenNote);
  return { layout: "1", flattenNote };
}

/** The frame's `es-left` / `es-right` table, stopping at the structure. */
function columnTable(
  $frame: Cheerio<Element>,
  $structure: Cheerio<Element>,
): Cheerio<Element> | null {
  const stop = $structure[0];
  let $parent = $frame.parent();
  while ($parent.length > 0 && $parent[0] !== stop) {
    if (
      $parent.is("table") &&
      hasAnyToken($parent as Cheerio<Element>, COLUMN_TOKENS)
    ) {
      return $parent as Cheerio<Element>;
    }
    $parent = $parent.parent();
  }
  return null;
}

/** Column-table width, else the frame's. A non-px width is unread. */
function frameWidth(
  $frame: Cheerio<Element>,
  $structure: Cheerio<Element>,
): number | undefined {
  const $table = columnTable($frame, $structure);
  if ($table) {
    const fromTable = statedPx($table.attr("width"), $table.attr("style"));
    if (fromTable !== undefined) return fromTable;
  }
  return statedPx($frame.attr("width"), $frame.attr("style"));
}

function esdBlockKind($el: Cheerio<Element>): string | undefined {
  const token = tokenStartingWith($el, "esd-block-");
  return token ? token.slice("esd-block-".length) : undefined;
}

function convertEsdBlock(
  $el: Cheerio<Element>,
  $: CheerioAPI,
  ctx: ConvertCtx,
  room?: number,
): Block[] {
  const kind = esdBlockKind($el);
  if (!kind) return labelledInnerBlocks($el, $, ctx);
  if (kind === "button") return [buttonFrom($el, "esd-block-button", ctx)];
  if (kind === "spacer")
    return [spacerFrom($el, "esd-block-spacer", ctx, $, room)];
  if (kind === "social") return [socialFrom($el, $, "esd-block-social", ctx)];
  if (kind === "menu") {
    const menu = menuFrom($el, $, "esd-block-menu", ctx);
    if (menu) return [menu];
    return labelledInnerBlocks($el, $, ctx);
  }
  if (kind === "html") {
    pushEntry(
      ctx,
      "esd-block-html",
      "html",
      "html-fallback",
      "HTML block preserved as HTML.",
    );
    return [createHtmlBlock({ content: ($el.html() ?? "").trim() })];
  }
  // image / text / anything else: generic HTML mapping of the inner markup
  pushEntry(
    ctx,
    `esd-block-${kind}`,
    kind === "image" ? "image" : "paragraph",
    "converted",
  );
  return labelledInnerBlocks($el, $, ctx);
}

function blocksInContainer(
  $frame: Cheerio<Element>,
  $: CheerioAPI,
  ctx: ConvertCtx,
  room?: number,
): Block[] {
  const out: Block[] = [];
  // Ancestors of a labelled block are unwrapped so the block can stand
  // alone. An element that only holds hidden parts keeps its own markup
  // (paragraph boundaries included) and drops just those parts.
  const split = new Set<Element>();
  let hasHidden = false;
  $frame.find("[class]").each((_, node) => {
    const $el = $(node) as Cheerio<Element>;
    if (isHidden($el)) {
      hasHidden = true;
      return;
    }
    if (!tokenStartingWith($el, "esd-block-")) return;
    // A label inside a hidden part is dropped with that part, so it splits
    // nothing: its visible ancestors keep their own markup.
    const ancestors: Element[] = [];
    let parent = node.parent as Element;
    while (parent !== $frame[0]) {
      if (isHidden($(parent) as Cheerio<Element>)) return;
      ancestors.push(parent);
      parent = parent.parent as Element;
    }
    for (const ancestor of ancestors) split.add(ancestor);
    split.add(node);
  });
  if (split.size === 0 && !hasHidden) {
    return labelledInnerBlocks($frame, $, ctx);
  }
  let pending = "";
  const flush = () => {
    if (pending.trim()) out.push(...blocksFromHtml(pending, ctx, room));
    pending = "";
  };
  const visit = (node: AnyNode) => {
    if (node.type !== "tag") {
      // Serialized, not raw: decoded text such as `&lt;img&gt;` stays text.
      if (node.type === "text") pending += $.html(node);
      return;
    }
    const $el = $(node) as Cheerio<Element>;
    if (isHidden($el)) return;
    if (tokenStartingWith($el, "esd-block-")) {
      flush();
      out.push(...convertEsdBlock($el, $, ctx, room));
      return;
    }
    if (split.has(node)) {
      for (const child of $el.contents().toArray()) visit(child);
      return;
    }
    pending += visibleHtml($el, $);
  };
  for (const node of $frame.contents().toArray()) visit(node);
  flush();
  return out;
}

/** Elements that render without text of their own. */
const RENDERED_WITHOUT_TEXT = "img, a, hr, video, iframe";

/**
 * An element's markup without its hidden (`esd-hidden`) descendants. An
 * element that held only hidden parts gives nothing, so an emptied layout
 * table doesn't import as a block.
 */
function visibleHtml($el: Cheerio<Element>, $: CheerioAPI): string {
  const $copy = $el.clone();
  let pruned = false;
  $copy.find("[class]").each((_, node) => {
    const $node = $(node) as Cheerio<Element>;
    if (isHidden($node)) {
      $node.remove();
      pruned = true;
    }
  });
  if (
    pruned &&
    $copy.text().trim() === "" &&
    !$copy.is(RENDERED_WITHOUT_TEXT) &&
    $copy.find(RENDERED_WITHOUT_TEXT).length === 0
  ) {
    return "";
  }
  return $.html($copy);
}

function enclosing(
  $el: Cheerio<Element>,
  selector: string,
): Cheerio<Element> | null {
  if ($el.is(selector)) return $el;
  const $parent = $el.parents(selector).first();
  return $parent.length > 0 ? ($parent as Cheerio<Element>) : null;
}

/** A table stripe's first cell, which Stripo paints instead of the table. */
function bandCell($stripe: Cheerio<Element>): Cheerio<Element> {
  const $direct = $stripe.children("tr").children("td, th");
  const $nested = $stripe
    .children("tbody, thead")
    .children("tr")
    .children("td, th");
  return ($direct.length > 0 ? $direct : $nested).first() as Cheerio<Element>;
}

function bandColor($stripe: Cheerio<Element>): string {
  const own = colorFromPaint($stripe.attr("style"), $stripe.attr("bgcolor"));
  if (own) return own;
  if ($stripe.is("td") || $stripe.is("th")) return "";
  const $cell = bandCell($stripe);
  return $cell.length > 0
    ? colorFromPaint($cell.attr("style"), $cell.attr("bgcolor"))
    : "";
}

function paintFor(
  $el: Cheerio<Element>,
  ctx: ConvertCtx,
  bleed = false,
): SectionPaint {
  const $stripe = enclosing($el, "[class~='esd-stripe']");
  const $body = enclosing($el, BODY_SELECTOR);
  return resolveSectionPaint(
    ctx.pageBackground ?? "#ffffff",
    $stripe ? bandColor($stripe) : "",
    $body ? colorFromPaint($body.attr("style"), $body.attr("bgcolor")) : "",
    bleed,
  );
}

function sectionFromStructure(
  $structure: Cheerio<Element>,
  $: CheerioAPI,
  ctx: ConvertCtx,
): Block {
  const frames = $structure
    .find("[class~='esd-container-frame']")
    .toArray()
    .map((n) => $(n) as Cheerio<Element>)
    .filter(($el) => {
      if (isHidden($el)) {
        pushEntry(
          ctx,
          "esd-container-frame",
          null,
          "skipped",
          "Hidden frame omitted.",
        );
        return false;
      }
      return (
        $el.parents("[class~='esd-container-frame']").filter((_, p) => {
          return $(p).closest($structure).length > 0;
        }).length === 0
      );
    });

  const frameCount = frames.length;
  const { layout: counted, flattenNote } = columnLayout(
    frameCount === 0 ? 1 : frameCount,
    ctx,
  );
  const stated: StatedColumns =
    counted === "1"
      ? { layout: counted }
      : statedLayout(
          frames.map(($frame) => frameWidth($frame, $structure)),
          counted,
        );
  const { layout, columnWidths } = stated;
  const padding = readBoxPadding(
    $structure.attr("class"),
    $structure.attr("style"),
  );
  const $body = enclosing($structure, BODY_SELECTOR);
  const bodyWidth = emailBodyWidth($body?.attr("width"), $body?.attr("style"));
  const rooms = columnRooms(
    bodyWidth,
    layout,
    padding,
    counted === "1" ? 1 : frameCount,
    columnWidths,
  );
  let children: Block[][];
  if (counted === "1") {
    const merged: Block[] = [];
    const room = rooms[0];
    if (frames.length === 0) {
      merged.push(...blocksInContainer($structure, $, ctx, room));
    } else {
      for (const $f of frames)
        merged.push(...blocksInContainer($f, $, ctx, room));
    }
    children = [merged];
  } else {
    children = frames.map(($f, index) =>
      blocksInContainer($f, $, ctx, rooms[index]),
    );
  }
  const $stripe = enclosing($structure, "[class~='esd-stripe']");
  const image = resolveSectionImage({
    structure: imageLayer($structure, "Section", bodyWidth),
    body: imageLayer($body, "Section", bodyWidth),
    band: $stripe ? bandImage($stripe, bandCell($stripe), bodyWidth) : null,
    columns: frames.map(($f) => imageOf($f, "Column", bodyWidth)),
    bodyPainted: $body
      ? colorFromPaint($body.attr("style"), $body.attr("bgcolor")) !== ""
      : false,
  });
  // A stripe with no inner body keeps its colour on the section.
  const paint = withoutBandOverImage(
    paintFor($structure, ctx, $stripe !== null && $body !== null),
    image.image !== undefined,
  );
  const widthNote = stated.note;
  const notes = [...paint.notes, flattenNote, widthNote, ...image.notes].filter(
    (note): note is string => Boolean(note),
  );
  const entry = pushEntry(
    ctx,
    "esd-structure",
    "section",
    notes.length > 0 ? "approximated" : "converted",
    notes.length > 0 ? notes.join(" ") : undefined,
  );
  recordImageSpan(ctx, image.source, entry);
  recordImageSpan(ctx, image.bandSource, entry);
  const wrapper = sectionWrapper(paint, image.band);
  const section = createSectionBlock({
    columns: layout,
    ...(columnWidths ? { columnWidths } : {}),
    children,
    styles: { padding },
    ...(wrapper ? { wrapper } : {}),
    ...(image.image ? { backgroundImage: image.image } : {}),
  });
  return withBackground(section, paint.backgroundColor);
}

export function convertEditor(html: string, ctx: ConvertCtx): Block[] {
  const $ = load(html);
  const out: Block[] = [];
  let sawRegion = false;
  $("[class~='esd-stripe'], [class~='esd-structure']").each((_, node) => {
    const $region = $(node) as Cheerio<Element>;
    if (
      $region.parents("[class~='esd-stripe'], [class~='esd-structure']")
        .length > 0
    )
      return;
    sawRegion = true;
    if ($region.is("[class~='esd-structure']")) {
      out.push(sectionFromStructure($region, $, ctx));
      return;
    }
    const $stripe = $region;
    const structures = topLevelWithToken($, "esd-structure", $stripe);
    if (structures.length > 0) {
      for (const $structure of structures)
        out.push(sectionFromStructure($structure, $, ctx));
      return;
    }
    // Structureless stripes never enter sectionFromStructure's frame filter.
    $stripe.find("[class~='esd-container-frame']").each((_, frame) => {
      if (isHidden($(frame) as Cheerio<Element>))
        pushEntry(
          ctx,
          "esd-container-frame",
          null,
          "skipped",
          "Hidden frame omitted.",
        );
    });
    const image = resolveSectionImage({
      structure: null,
      body: null,
      band: bandImage($stripe, bandCell($stripe), 600),
      columns: [],
      bodyPainted: false,
    });
    const paint = withoutBandOverImage(
      paintFor($stripe, ctx),
      image.image !== undefined,
    );
    const notes = [...paint.notes, ...image.notes].filter(
      (note): note is string => Boolean(note),
    );
    const entry = pushEntry(
      ctx,
      "esd-stripe",
      "section",
      notes.length > 0 ? "approximated" : "converted",
      notes.length > 0 ? notes.join(" ") : undefined,
    );
    recordImageSpan(ctx, image.source, entry);
    recordImageSpan(ctx, image.bandSource, entry);
    const wrapper = sectionWrapper(paint, image.band);
    const section = createSectionBlock({
      columns: "1",
      children: [
        blocksInContainer($stripe, $, ctx, columnRooms(600, "1", ZERO, 1)[0]),
      ],
      styles: { padding: { ...ZERO } },
      ...(wrapper ? { wrapper } : {}),
      ...(image.image ? { backgroundImage: image.image } : {}),
    });
    out.push(withBackground(section, paint.backgroundColor));
  });
  return sawRegion
    ? out
    : labelledInnerBlocks($.root() as unknown as Cheerio<Element>, $, ctx);
}
