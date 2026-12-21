import { load } from "cheerio";
import type { Cheerio, CheerioAPI } from "cheerio";
import { isComment, isTag, isText } from "domhandler";
import type { AnyNode, Element } from "domhandler";
import {
  canonicalFontStack,
  createMenuBlock,
  createParagraphBlock,
  createTableBlock,
  createTitleBlock,
  generateId,
  RICH_TEXT_SPACING,
  roundHundredths,
} from "@templatical/types";
import {
  toTableCellHtml,
  parseHtmlSpan,
  TITLE_FONT_WEIGHT,
  TITLE_LINE_HEIGHT,
} from "@templatical/types/internal";
import type {
  HeadingLevel,
  MenuItemData,
  TableRowData,
} from "@templatical/types";
import {
  colorOpacity,
  parseAlignment,
  parseColor,
  parsePxValue,
} from "./attribute-parser";
import {
  ownAttr,
  readParagraphGap,
  type Attrs,
  type AttributeCascade,
} from "./attribute-resolver";
import {
  baseFields,
  readBlockPadding,
  spansRows,
  tableCellNotes,
  type ConvertContext,
  type Converted,
} from "./block-base";
import { stripOutlookLineHeight } from "./outlook-line-height";

/**
 * Re-parse an `mj-text`'s inner markup into its own document.
 *
 * The surrounding document already parses void elements correctly (`br`,
 * `img`, … stay void under `converter.ts`'s `xmlMode: false`), so this reparse
 * isn't compensating for a different parser here. It gives each
 * shape-detection helper (title / table / menu) an isolated, freshly
 * queryable document scoped to just this block's own markup — so
 * the outer table can be selected without matching other document blocks, and
 * `$inner("body")` has a real root to enumerate top-level nodes from. A
 * paragraph's markup is reparsed only when an attribute has to be carried
 * into it (`styleParagraphs`); otherwise it passes through verbatim.
 */
function parseInner(html: string) {
  return load(`<body>${html}</body>`);
}

function rendererRichText(attrs: Attrs): boolean {
  return (attrs["css-class"] ?? "").split(/\s+/).includes("tpl-rich-text");
}

function rootElements(html: string): { tag: string; count: number } {
  const $inner = parseInner(html);
  // `.children()` is elements only. A non-whitespace text sibling is content
  // a title or table would drop, so it counts here and the block stays a
  // paragraph. Whitespace around a lone heading or table does not.
  const kids = $inner("body").contents().toArray();
  const elements = kids.filter((node) => isTag(node));
  const strayText = kids.some(
    (node) => isText(node) && node.data.trim() !== "",
  );
  return {
    tag: elements.length > 0 ? elements[0].tagName.toLowerCase() : "",
    count: elements.length + (strayText ? 1 : 0),
  };
}

const HEADING_LEVELS: Record<string, number> = {
  h1: 1,
  h2: 2,
  h3: 3,
  h4: 4,
  h5: 5,
  h6: 6,
};

function convertTitle(
  html: string,
  attrs: Attrs,
  sourceLevel: number,
  cascade: AttributeCascade,
): Converted {
  const $inner = parseInner(html);
  const $heading = $inner("body").children().first();
  const level = Math.min(sourceLevel, 4) as HeadingLevel;
  // Read via ownAttr, not attrs directly: title.ts emits color/font-family
  // only when the block sets its own, so a value that only reached this
  // element through the document-wide `<mj-attributes>` cascade (§7) is not
  // this title's own and must not be read back onto it.
  const localColor = $heading.css("color");
  const localAlign = $heading.css("text-align");
  const localFont = $heading.css("font-family");
  const inherited = (value: string | undefined) =>
    value?.trim().toLowerCase() === "inherit" ? undefined : value;
  const color = parseColor(
    inherited(localColor) || ownAttr(attrs, "color", "mj-text", cascade),
  );
  const fontFamily = canonicalFontStack(
    inherited(localFont) || ownAttr(attrs, "font-family", "mj-text", cascade),
  );
  const textAlign = parseAlignment(
    inherited(localAlign) || attrs.align,
    "left",
  );
  // The renderer writes these fixed declarations on every title. They are
  // already reproduced by the title block, so they do not imply style loss.
  const rendererStyle = (name: string, value: string): boolean => {
    if (name === "margin") return value === "0";
    if (name === "font-size" || name === "line-height") {
      return value === "inherit";
    }
    if (name === "font-weight") return value === String(TITLE_FONT_WEIGHT);
    if (name === "mso-line-height-alt") {
      const size = parsePxValue(attrs["font-size"]);
      return (
        size > 0 && value === `${roundHundredths(size * TITLE_LINE_HEIGHT)}px`
      );
    }
    return false;
  };
  const unsupportedStyles = [...styleDeclarations($heading.attr("style"))]
    .map((match) => ({
      name: match[1].toLowerCase(),
      value: match[2].trim().toLowerCase(),
    }))
    .filter(({ name, value }) => {
      if (rendererStyle(name, value)) return false;
      // A title colour is opaque, so a see-through one can't be kept.
      if (name === "color") {
        return (
          value !== "inherit" && (!parseColor(value) || colorOpacity(value) < 1)
        );
      }
      if (name === "text-align") {
        return (
          value !== "inherit" && !["left", "center", "right"].includes(value)
        );
      }
      if (name === "font-family") {
        return value !== "inherit" && !canonicalFontStack(value);
      }
      return true;
    })
    .map(({ name }) => name);

  const block = createTitleBlock({
    content: stripOutlookLineHeight($heading.html()!, rendererRichText(attrs)),
    level,
    textAlign,
    ...(color ? { color } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    ...baseFields(attrs),
  });

  const notes: string[] = [];
  if (sourceLevel > 4) {
    notes.push(
      `Heading level h${sourceLevel} clamped to 4 — Templatical titles support h1-h4.`,
    );
  }
  if (unsupportedStyles.length > 0) {
    notes.push(
      `Heading styles ${unsupportedStyles.join(", ")} cannot be represented by a title.`,
    );
  }

  return {
    block,
    entry: {
      sourceTag: "mj-text",
      templaticalBlockType: "title",
      status: notes.length > 0 ? "approximated" : "converted",
      ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
    },
  };
}

function convertTable(
  html: string,
  attrs: Attrs,
  cascade: AttributeCascade,
): Converted {
  const $inner = parseInner(html);
  // Only the outer table's own rows: a nested table stays inside its cell's
  // markup. cheerio's default parser puts every row in a thead / tbody /
  // tfoot, and children() keeps them in document order.
  const $table = $inner("body").children("table").first();
  const $rows = $table.children("thead, tbody, tfoot").children("tr");
  const local = readTableStyle($table.attr("style"));

  // A cell holds inline HTML; markup it can't hold is flattened. A column
  // span is kept; a row span is dropped.
  let flattened = false;
  let rowSpanDropped = false;
  const rows: TableRowData[] = $rows.toArray().map((rowEl) => ({
    id: generateId(),
    cells: $inner(rowEl)
      .children()
      .toArray()
      .map((cellEl) => {
        const cell = toTableCellHtml(
          stripOutlookLineHeight($inner(cellEl).html()!),
        );
        if (cell.flattened) flattened = true;
        if (spansRows($inner(cellEl).attr("rowspan"))) {
          rowSpanDropped = true;
        }
        const colSpan = parseHtmlSpan($inner(cellEl).attr("colspan"));
        return {
          id: generateId(),
          content: cell.html,
          ...(colSpan > 1 ? { colSpan } : {}),
        };
      }),
  }));

  const hasHeaderRow =
    $rows.length > 0 && $inner($rows[0]).children("th").length > 0;

  // ownAttr, not attrs directly — same cascade-vs-own distinction as
  // convertTitle above: table.ts also emits color/font-family only when the
  // block sets its own (renderers/table.ts:34,29).
  // The table's own style wins over the mj-text's, as it does in a browser.
  const color = parseColor(
    local.color ?? ownAttr(attrs, "color", "mj-text", cascade),
  );
  const fontSize = parsePxValue(local.fontSize ?? attrs["font-size"]);
  const fontFamily = canonicalFontStack(
    local.fontFamily ?? ownAttr(attrs, "font-family", "mj-text", cascade),
  );

  const block = createTableBlock({
    rows,
    hasHeaderRow,
    textAlign: parseAlignment(local.textAlign ?? attrs.align, "left"),
    ...(color ? { color } : {}),
    ...(fontSize > 0 ? { fontSize } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    ...baseFields(attrs),
  });

  return {
    block,
    entry: {
      sourceTag: "mj-text",
      templaticalBlockType: "table",
      ...tableStyleEntry(local, flattened, rowSpanDropped),
    },
  };
}

/**
 * Whether a table style value is valid CSS for the properties where invalid
 * input is unambiguous. Other properties are taken as written.
 */
function validTableStyle(name: string, value: string): boolean {
  const lower = value.toLowerCase();
  // A value with var() is valid at parse time whatever it resolves to.
  if (GLOBAL_KEYWORD.test(lower) || /(^|[^\w-])var\(/.test(lower)) return true;
  if (name === "text-align") {
    return /^(start|end|left|right|center|justify|justify-all|match-parent)$/.test(
      lower,
    );
  }
  if (name === "font-size") {
    return (
      CSS_LENGTH.test(lower) ||
      /^(xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large|smaller|larger|math)$/.test(
        lower,
      ) ||
      /^(calc|min|max|clamp)\(/.test(lower)
    );
  }
  return true;
}

const GLOBAL_KEYWORD = /^(inherit|initial|unset|revert|revert-layer)$/;

/** A CSS length or percentage; only `0` may omit the unit, as in standards mode. */
const CSS_LENGTH =
  /^(\+?0+(\.0+)?|\+?(\d+(\.\d+)?|\.\d+)(px|cm|mm|q|in|pt|pc|em|rem|ex|rex|ch|rch|cap|rcap|ic|ric|lh|rlh|vw|vh|vi|vb|vmin|vmax|svw|svh|lvw|lvh|dvw|dvh|cqw|cqh|cqi|cqb|cqmin|cqmax|%))$/;

/** The report status for a table's own style: lossless, or what it lost. */
function tableStyleEntry(
  local: { dropped: string[]; notes: string[] },
  flattened: boolean,
  rowSpanDropped: boolean,
) {
  const notes = [...local.notes, ...tableCellNotes(flattened, rowSpanDropped)];
  if (local.dropped.length > 0) {
    notes.push(
      `Table styles ${local.dropped.join(", ")} cannot be represented by a table block.`,
    );
  }
  return notes.length > 0
    ? { status: "approximated" as const, note: notes.join(" ") }
    : { status: "converted" as const };
}

/**
 * A `<table>`'s own style, split into what a table block holds (colour,
 * alignment, font, size) and the declarations it drops. The renderer's own
 * `width: 100%; border-collapse: collapse;` is the block's shape already, so
 * it isn't a loss.
 */
function readTableStyle(style: string | undefined): {
  color?: string;
  textAlign?: string;
  fontFamily?: string;
  fontSize?: string;
  dropped: string[];
  notes: string[];
} {
  const read: ReturnType<typeof readTableStyle> = { dropped: [], notes: [] };
  // The last declaration of a property wins, as in CSS: `color:#f00;
  // color:inherit` inherits.
  // An `!important` declaration beats a later normal one.
  const declarations = new Map<string, { value: string; important: boolean }>();
  for (const match of styleDeclarations(style)) {
    const name = match[1].toLowerCase();
    const important = /!\s*important\s*$/i.test(match[2]);
    const value = match[2].replace(/!\s*important\s*$/i, "").trim();
    // CSS drops an empty or invalid declaration before the cascade, so it
    // can't replace an earlier one, important or not.
    if (!value || !validTableStyle(name, value)) continue;
    if (declarations.get(name)?.important && !important) continue;
    declarations.delete(name);
    declarations.set(name, { value, important });
  }
  for (const [name, { value }] of declarations) {
    const lower = value.toLowerCase();
    if (name === "width" && lower === "100%") continue;
    // `inherit` takes the mj-text's own value, which the table reads anyway.
    if (
      lower === "inherit" &&
      ["color", "text-align", "font-family", "font-size"].includes(name)
    ) {
      continue;
    }
    if (name === "border-collapse" && lower === "collapse") continue;
    if (name === "color" && parseColor(value) && colorOpacity(value) >= 1) {
      read.color = value;
    } else if (
      name === "text-align" &&
      ["left", "center", "right"].includes(lower)
    ) {
      read.textAlign = lower;
    } else if (name === "font-family" && canonicalFontStack(value)) {
      read.fontFamily = value;
    } else if (name === "font-size" && parsePxValue(value) > 0) {
      read.fontSize = value;
      // The block holds whole pixels; a fractional size is rounded.
      if (parsePxValue(value) !== Number.parseFloat(value)) {
        read.notes.push(
          `Table font-size ${value} rounded to ${parsePxValue(value)}px.`,
        );
      }
    } else {
      read.dropped.push(name);
    }
  }
  return read;
}

function menuLabelNode(node: AnyNode): boolean {
  if (isText(node)) return true;
  if (!isTag(node)) return false;
  if (!["b", "strong", "span"].includes(node.tagName.toLowerCase())) {
    return false;
  }
  return (
    Object.keys(node.attribs).length === 0 && node.children.every(menuLabelNode)
  );
}

/**
 * A span separator has to sit between two links. Another span along that
 * same run is still between those links; anything else (prose before the
 * first link, or a span after the last) is not a separator.
 */
function spanBetweenLinks(kids: AnyNode[], index: number): boolean {
  let precededByLink = false;
  for (let cursor = index - 1; cursor >= 0; cursor--) {
    const node = kids[cursor];
    if (isText(node)) {
      // The forward menu scan already rejected significant text before this span.
      continue;
    }
    if (!isTag(node)) continue;
    const tag = node.tagName.toLowerCase();
    if (tag === "span") continue;
    precededByLink = true;
    break;
  }
  if (!precededByLink) return false;

  for (let cursor = index + 1; cursor < kids.length; cursor++) {
    const node = kids[cursor];
    if (isText(node)) {
      if (node.data.trim() === "") continue;
      return false;
    }
    if (!isTag(node)) continue;
    const tag = node.tagName.toLowerCase();
    if (tag === "span") continue;
    return tag === "a";
  }
  return false;
}

/**
 * `renderers/menu.ts` lays a menu out again in Word-only conditional comments
 * (a table, for classic Outlook's gaps): the table opening, a switch to the
 * next cell, and the table closing. They carry nothing the inline markup
 * doesn't, so the rendered-menu check reads past them. A conditional comment
 * holding anything else (an Outlook notice) is content, so the text stays a
 * paragraph.
 */
const OUTLOOK_MENU_FRAGMENT =
  /^\[if mso\]>(?:<table role="presentation"[^<>]*><tr><td style="[^"<>]*">|<\/td><td style="[^"<>]*">|<\/td><\/tr><\/table>)<!\[endif\]$/;

function isOutlookConditional(node: AnyNode): boolean {
  return isComment(node) && OUTLOOK_MENU_FRAGMENT.test(node.data);
}

/**
 * Whether a style attribute's effective `font-weight` is bold: the last
 * declaration of that exact property wins, unless an earlier one is
 * `!important`. An invalid value is dropped first, as CSS drops it before the
 * cascade.
 */
function isBoldStyle(style: string | undefined): boolean {
  let weight: string | undefined;
  let important = false;
  for (const [, name, raw] of styleDeclarations(style)) {
    if (name.trim().toLowerCase() !== "font-weight") continue;
    const isImportant = /!\s*important\s*$/i.test(raw);
    const value = raw.replace(/!\s*important\s*$/i, "").trim();
    if (!isFontWeight(value) || (important && !isImportant)) continue;
    weight = value.toLowerCase();
    important = isImportant;
  }
  if (weight === undefined) return false;
  return /^(?:bold|bolder)$/.test(weight) || Number(weight) >= 600;
}

function isFontWeight(value: string): boolean {
  if (
    /^(?:normal|bold|bolder|lighter|inherit|initial|unset|revert|revert-layer)$/i.test(
      value,
    )
  ) {
    return true;
  }
  // A CSS <number>: an optional sign, digits with an optional fraction (a point needs digits after it), and an
  // optional exponent.
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value))
    return false;
  const n = Number(value);
  return n >= 1 && n <= 1000;
}

/**
 * A menu is top-level anchors with optional `<span>` separators between them —
 * exactly what `renderers/menu.ts` emits, and deliberately not matched when a
 * `<p>` wrapper is present (that is a paragraph containing links).
 *
 * `.children()` is elements only. A non-whitespace text-node sibling must
 * veto: an `mj-text` of prose plus a trailing `<a>` becomes a menu labelled
 * from the links and the prose is discarded. Whitespace-only nodes (newlines
 * between `<a>`/`<span>`) must not. A span that is not between two links is
 * the same kind of prose: `convertMenu` would store it as the separator.
 */
function looksLikeMenu(html: string, requireRenderedSequence = false): boolean {
  const $inner = parseInner(html);
  const kids = $inner("body").contents().toArray();
  if (kids.length === 0) return false;

  let anchors = 0;
  let expectAnchor = true;
  let separatorText: string | undefined;
  let separatorStyle: string | undefined;
  for (let index = 0; index < kids.length; index++) {
    const kid = kids[index];
    if (isText(kid)) {
      if (kid.data.trim() !== "") return false;
      continue;
    }
    if (!isTag(kid)) {
      if (requireRenderedSequence && !isOutlookConditional(kid)) return false;
      continue;
    }
    const tag = kid.tagName.toLowerCase();
    if (tag === "a") {
      if (!$inner(kid).text().trim() || !kid.children.every(menuLabelNode)) {
        return false;
      }
    } else if (tag === "span") {
      if (!spanBetweenLinks(kids, index)) return false;
      const text = $inner(kid).text();
      const style = $inner(kid).attr("style");
      if (
        separatorText !== undefined &&
        (text !== separatorText || style !== separatorStyle)
      ) {
        return false;
      }
      separatorText = text;
      separatorStyle = style;
    }
    if (requireRenderedSequence) {
      if (tag !== (expectAnchor ? "a" : "span")) return false;
      expectAnchor = !expectAnchor;
    }
    if (tag === "a") anchors += 1;
    else if (tag !== "span") return false;
  }

  return anchors > 0 && (!requireRenderedSequence || !expectAnchor);
}

function convertMenu(
  html: string,
  attrs: Attrs,
  cascade: AttributeCascade,
): Converted {
  const $inner = parseInner(html);

  const items: MenuItemData[] = $inner("body")
    .children("a")
    .toArray()
    .map((el) => {
      const $a = $inner(el);
      const itemColor = parseColor(
        $a.attr("style")?.match(/color\s*:\s*([^;]+)/i)?.[1],
      );
      return {
        id: generateId(),
        text: ($a.text() ?? "").trim(),
        url: $a.attr("href") ?? "",
        openInNewTab: ($a.attr("target") ?? "").toLowerCase() === "_blank",
        // menu.ts writes bold as a style; hand-written MJML may use a tag.
        bold: $a.find("strong, b").length > 0 || isBoldStyle($a.attr("style")),
        underline: ($a.attr("style") ?? "").includes("underline"),
        ...(itemColor ? { color: itemColor } : {}),
      };
    });

  const $separator = $inner("body").children("span").first();
  // menu.ts writes the separator as is, so a space (or nothing) is the value,
  // not a missing one.
  const separator = $separator.length > 0 ? $separator.text() : undefined;
  const separatorColor = parseColor(
    $separator.attr("style")?.match(/color\s*:\s*([^;]+)/i)?.[1],
  );
  const spacingPx = $separator
    .attr("style")
    ?.match(/padding\s*:\s*0\s+([\d.]+px)/i)?.[1];
  // A stated 0px is a value; only a missing padding leaves the default.
  const spacing = spacingPx === undefined ? undefined : parsePxValue(spacingPx);

  // ownAttr, not attrs directly — same cascade-vs-own distinction as
  // convertTitle above: menu.ts also emits color/font-family only when the
  // block sets its own (renderers/menu.ts:29,24).
  const color = parseColor(ownAttr(attrs, "color", "mj-text", cascade));
  const fontSize = parsePxValue(attrs["font-size"]);
  const fontFamily = canonicalFontStack(
    ownAttr(attrs, "font-family", "mj-text", cascade),
  );

  const block = createMenuBlock({
    items,
    textAlign: parseAlignment(attrs.align, "center"),
    ...(separator !== undefined ? { separator } : {}),
    ...(separatorColor ? { separatorColor } : {}),
    ...(spacing !== undefined ? { spacing } : {}),
    ...(color ? { color } : {}),
    ...(fontSize > 0 ? { fontSize } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    ...baseFields(attrs),
  });

  return {
    block,
    entry: {
      sourceTag: "mj-text",
      templaticalBlockType: "menu",
      status: "converted",
    },
  };
}

/**
 * The editor's rich-text blocks assume a block-level wrapper, so bare text gets
 * one. Mirrors `ensureParagraphWrapped` in `@templatical/import-html`.
 */
function ensureParagraphWrapped(html: string): string {
  const trimmed = html.trim();
  if (trimmed === "") return "<p></p>";
  if (/^<(p|h[1-6]|ul|ol|blockquote|div)\b/i.test(trimmed)) return trimmed;
  return `<p>${trimmed}</p>`;
}

/**
 * The size the renderer gives every `mj-text` (`<mj-text font-size="14px">` in
 * `packages/renderer/src/index.ts`), so a paragraph at this size needs no span
 * to carry it.
 */
const RENDERER_TEXT_SIZE = 14;

const PARAGRAPH_ALIGNMENTS = new Set(["left", "center", "right", "justify"]);

/** `<li>` children that end a run of the item's text instead of joining it. */
const LIST_ITEM_BLOCK_TAGS = new Set([
  "p",
  "div",
  "ul",
  "ol",
  "blockquote",
  "table",
  "pre",
  "hr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
]);

/**
 * What an `mj-text` states about its paragraphs' alignment, colour and size.
 * `ParagraphBlock` has a field for none of them, so they travel in the markup.
 * An empty string states nothing.
 */
interface ParagraphStyle {
  textAlign: string;
  color: string;
  fontSize: string;
}

function readParagraphStyle(attrs: Attrs, ctx: ConvertContext): ParagraphStyle {
  // The start edge is where a paragraph sits with no alignment of its own, and
  // the renderer states it on every RTL paragraph (`renderers/paragraph.ts`).
  const align = (attrs.align ?? "").trim().toLowerCase();
  const startEdge = ctx.direction === "rtl" ? "right" : "left";

  // The resolved size, not ownAttr: a size set document-wide has no setting to
  // land in, so dropping it as ambient would lose it.
  const size = parsePxValue(attrs["font-size"]);

  return {
    textAlign:
      PARAGRAPH_ALIGNMENTS.has(align) && align !== startEdge ? align : "",
    // A colour set document-wide is `settings.textColor` already.
    color: parseColor(ownAttr(attrs, "color", "mj-text", ctx.cascade)),
    fontSize: size > 0 && size !== RENDERER_TEXT_SIZE ? `${size}px` : "",
  };
}

/**
 * Put each run of an `<li>`'s inline content in a `<p>`, so that the
 * alignment has a paragraph to sit on.
 */
function wrapListItemText($inner: CheerioAPI, li: Element): void {
  let run: AnyNode[] = [];
  const flush = () => {
    // wrapAll, not before() and append(): before() skips a text node, which
    // is what a run usually starts with, and the text would be lost.
    if (run.some((node) => isTag(node) || (isText(node) && node.data.trim()))) {
      $inner(run).wrapAll("<p></p>");
    }
    run = [];
  };

  for (const child of [...li.children]) {
    if (isTag(child) && LIST_ITEM_BLOCK_TAGS.has(child.tagName.toLowerCase())) {
      flush();
    } else {
      run.push(child);
    }
  }
  flush();
}

/**
 * Align one `<p>` and wrap its content in a span carrying colour and size.
 * The `<p>`'s own `text-align` stays, and its own colour and size move into
 * the span, where they win over the attributes as they did on the `<p>`.
 */
function styleParagraph(
  $inner: CheerioAPI,
  $p: Cheerio<Element>,
  style: ParagraphStyle,
): void {
  if (style.textAlign && !$p.css("text-align")) {
    $p.css("text-align", style.textAlign);
  }

  const color = $p.css("color") || style.color;
  const fontSize = $p.css("font-size") || style.fontSize;
  if ((color || fontSize) && $p.contents().length > 0) {
    $p.css({ color: "", "font-size": "" });
    const $span = $inner("<span></span>").css({
      ...(color ? { color } : {}),
      ...(fontSize ? { "font-size": fontSize } : {}),
    });
    $p.wrapInner($span);
  }

  if ($p.attr("style") === "") $p.removeAttr("style");
}

/**
 * Carry an `mj-text`'s alignment, colour and size into its paragraphs'
 * markup: `text-align` on each `<p>`, colour and size on one span inside it.
 * That is the shape the paragraph editor keeps through an edit
 * (`packages/editor/src/components/blocks/ParagraphEditor.vue` aligns
 * paragraphs and styles spans); a wrapper element around the paragraphs would
 * be dropped on the first edit.
 *
 * Markup with nothing to apply is returned as it came, unparsed.
 */
function styleParagraphs(html: string, style: ParagraphStyle): string {
  if (!style.textAlign && !style.color && !style.fontSize) return html;

  const $inner = parseInner(html);
  $inner("li").each((_, li) => wrapListItemText($inner, li));
  $inner("p").each((_, p) => styleParagraph($inner, $inner(p), style));
  return $inner("body").html() ?? html;
}

function convertParagraph(
  html: string,
  attrs: Attrs,
  ctx: ConvertContext,
): Converted {
  // A custom gap round-trips through `css-class` as `tpl-rich-text-<gap>`
  // (`richTextGapClass` in `packages/renderer/src/rich-text.ts`); the default
  // gap round-trips the same way, so it must be excluded here rather than
  // just relying on absence — otherwise every imported paragraph would carry
  // an explicit (if harmless) `paragraphSpacing` equal to the default.
  const gap = readParagraphGap(attrs);
  const paragraphSpacing =
    gap !== null && gap !== RICH_TEXT_SPACING.paragraphGap ? gap : undefined;

  const block = createParagraphBlock({
    content: styleParagraphs(
      ensureParagraphWrapped(
        stripOutlookLineHeight(html, rendererRichText(attrs)),
      ),
      readParagraphStyle(attrs, ctx),
    ),
    ...(paragraphSpacing !== undefined ? { paragraphSpacing } : {}),
    ...baseFields(attrs),
  });

  return {
    block,
    entry: {
      sourceTag: "mj-text",
      templaticalBlockType: "paragraph",
      status: "converted",
    },
  };
}

/**
 * Outer HTML of one root node, encoded the way cheerio serializes the
 * document. A text node's own `data` is decoded, so it would put a raw `&`
 * or `<` into the paragraph markup.
 */
function nodeHtml($inner: CheerioAPI, node: AnyNode): string {
  return $inner.html(node)!;
}

/**
 * Top-level headings and tables that share an `mj-text` with anything else,
 * in source order. `null` when the existing single-shape arms apply: one
 * heading, one table, or neither.
 *
 * The paragraph editor's StarterKit sets `heading: false` and ships no table
 * node (`ParagraphEditor.vue`), so a heading or table left inside paragraph
 * markup is flattened to its text on the first edit. Each one is its own
 * block instead. Whitespace and comments around a lone heading or table stay
 * on the single-shape path.
 */
function mixedHeadingOrTable(html: string): TextPart[] | null {
  const $inner = parseInner(html);
  const kids = $inner("body").contents().toArray();
  const elements = kids.filter((node) => isTag(node));
  const structural = elements.filter((node) => {
    const tag = node.tagName.toLowerCase();
    return tag === "table" || HEADING_LEVELS[tag] !== undefined;
  });
  if (structural.length === 0) return null;

  const strayText = kids.some(
    (node) => isText(node) && node.data.trim() !== "",
  );
  const otherElements = elements.length - structural.length;
  if (structural.length === 1 && !strayText && otherElements === 0) return null;

  const parts: TextPart[] = [];
  let flow: AnyNode[] = [];
  const flush = () => {
    const meaningful = flow.some(
      (node) => isTag(node) || (isText(node) && node.data.trim() !== ""),
    );
    if (meaningful) {
      parts.push({
        kind: "flow",
        html: flow.map((node) => nodeHtml($inner, node)).join(""),
      });
    }
    flow = [];
  };

  for (const kid of kids) {
    if (isTag(kid)) {
      const tag = kid.tagName.toLowerCase();
      const level = HEADING_LEVELS[tag];
      if (level) {
        flush();
        parts.push({ kind: "title", level, html: nodeHtml($inner, kid) });
        continue;
      }
      if (tag === "table") {
        flush();
        const $caption = $inner(kid).children("caption").first();
        if ($caption.length > 0) {
          parts.push(captionPart($inner, $caption));
        }
        parts.push({ kind: "table", html: nodeHtml($inner, kid) });
        continue;
      }
    }
    flow.push(kid);
  }
  flush();
  return parts;
}

type TextPart =
  | { kind: "title"; level: number; html: string }
  | { kind: "table"; html: string }
  | { kind: "flow"; html: string; note?: string };

/**
 * A table caption as the paragraph before its table, in the shape the
 * paragraph editor keeps through an edit: `text-align` on the `<p>`, colour
 * and size on a span inside it. Any other caption style is named in a note.
 */
function captionPart($inner: CheerioAPI, $caption: Cheerio<Element>): TextPart {
  const style: ParagraphStyle = { textAlign: "", color: "", fontSize: "" };
  const dropped: string[] = [];
  for (const match of styleDeclarations($caption.attr("style"))) {
    const name = match[1].toLowerCase();
    const value = match[2].trim();
    if (name === "text-align") style.textAlign = value;
    else if (name === "color") style.color = value;
    else if (name === "font-size") style.fontSize = value;
    else dropped.push(name);
  }
  const $p = $inner("<p></p>").html($caption.html()!);
  styleParagraph($inner, $p as Cheerio<Element>, style);
  return {
    kind: "flow",
    html: $inner.html($p),
    ...(dropped.length > 0
      ? {
          note: `Caption styles ${dropped.join(", ")} cannot be represented by a paragraph.`,
        }
      : {}),
  };
}

/**
 * Resolve an `mj-text` to Title, Table, Menu or Paragraph by the shape of its
 * content — the reverse of the four renderers that all emit `mj-text`.
 *
 * A fifth renderer emits it too: `HtmlBlock` (`renderers/html.ts`), whose
 * content is arbitrary, so it has no shape to match and lands on the Paragraph
 * fallback. That is irreducible — nothing in the output marks a block's type —
 * and narrowing the Title/Table shapes to compensate would break the common
 * case to serve the rare one. See §10 of the design.
 *
 * A heading or table that shares the element with other content is several
 * blocks, in source order (`mixedHeadingOrTable`). Paragraph is the terminal
 * arm for everything else and always reachable, so this is total.
 */
export function convertTextElement(
  $el: Cheerio<Element>,
  attrs: Attrs,
  ctx: ConvertContext,
): Converted[] {
  const html = $el.html() ?? "";
  const mixed = mixedHeadingOrTable(html);
  if (mixed) {
    return mixed.map((part, index) => {
      const partAttrs = attrsForSplitPart(attrs, index, mixed.length);
      if (part.kind === "title") {
        return convertTitle(part.html, partAttrs, part.level, ctx.cascade);
      }
      if (part.kind === "table") {
        return convertTable(part.html, partAttrs, ctx.cascade);
      }
      const paragraph = convertParagraph(part.html, partAttrs, ctx);
      return part.note
        ? {
            ...paragraph,
            entry: {
              ...paragraph.entry,
              status: "approximated",
              note: part.note,
            },
          }
        : paragraph;
    });
  }
  return [inferTextElement(html, attrs, ctx)];
}

/**
 * Padding for one block of a split `mj-text`. The first block keeps the top,
 * the last the bottom, and every block the horizontal padding. Longhands are
 * folded into the shorthand so a later block cannot read the original top or
 * bottom again.
 */
function attrsForSplitPart(attrs: Attrs, index: number, count: number): Attrs {
  const padding = readBlockPadding(attrs);
  const next: Attrs = { ...attrs };
  delete next["padding-top"];
  delete next["padding-right"];
  delete next["padding-bottom"];
  delete next["padding-left"];
  const top = index === 0 ? padding.top : 0;
  const bottom = index === count - 1 ? padding.bottom : 0;
  next.padding = `${top}px ${padding.right}px ${bottom}px ${padding.left}px`;
  return next;
}

function inferTextElement(
  html: string,
  attrs: Attrs,
  ctx: ConvertContext,
): Converted {
  const root = rootElements(html);

  if (root.count === 1 && HEADING_LEVELS[root.tag]) {
    return convertTitle(html, attrs, HEADING_LEVELS[root.tag], ctx.cascade);
  }

  if (root.count === 1 && root.tag === "table") {
    return convertTable(html, attrs, ctx.cascade);
  }

  if (root.count === 1 && root.tag === "div") {
    const $inner = parseInner(html);
    const $body = $inner("body");
    const $div = $body.children("div").first();
    const wrapper = $div.get(0);
    const onlyWrapperContent = $body
      .contents()
      .toArray()
      .every(
        (node) =>
          node === wrapper ||
          (isText(node) ? node.data.trim() === "" : node.type === "comment"),
      );
    if (
      onlyWrapperContent &&
      Object.keys(wrapper!.attribs).length === 1 &&
      /^mso-line-height-alt:[\d.]+px$/i.test(wrapper!.attribs.style)
    ) {
      const menuHtml = $div.html()!;
      if (looksLikeMenu(menuHtml, true)) {
        return convertMenu(menuHtml, attrs, ctx.cascade);
      }
    }
  }

  if (looksLikeMenu(html)) {
    return convertMenu(html, attrs, ctx.cascade);
  }

  return convertParagraph(html, attrs, ctx);
}

/**
 * The declarations of a style attribute as `[name, value]` pairs, in order:
 * split on `;` outside strings and parentheses, with `/* … *\/` comments
 * skipped, so a comment can't supply a declaration and a quoted `;` doesn't
 * end one. One forward pass. Each entry is shaped like a regex match:
 * `[1]` is the name as written, `[2]` the raw value.
 */
function styleDeclarations(
  style: string | undefined,
): Array<[string, string, string]> {
  const text = style ?? "";
  const parts: string[] = [];
  let current = "";
  let quote = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      current += c;
      // A backslash escapes the next character, an escaped quote included.
      if (c === "\\" && i + 1 < text.length) current += text[++i];
      else if (c === quote) quote = "";
      continue;
    }
    if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end === -1) break;
      // A comment still separates tokens: `ri/**/ght` isn't `right`.
      current += " ";
      i = end + 1;
      continue;
    }
    // An escape outside a string is part of an identifier: `ACME\(Sans`
    // opens no function and `O\'Brien` opens no string.
    if (c === "\\" && i + 1 < text.length) {
      current += c + text[++i];
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth++;
    else if (c === ")" && depth > 0) depth--;
    else if (c === ";" && depth === 0) {
      parts.push(current);
      current = "";
      continue;
    }
    current += c;
  }
  parts.push(current);
  const out: Array<[string, string, string]> = [];
  for (const part of parts) {
    const colon = part.indexOf(":");
    if (colon === -1) continue;
    const name = part.slice(0, colon).trim();
    if (!/^[-\w]+$/.test(name)) continue;
    out.push([part, name, part.slice(colon + 1)]);
  }
  return out;
}
