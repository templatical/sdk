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
  DEFAULT_TEMPLATE_DEFAULTS,
  generateId,
  RICH_TEXT_SPACING,
  roundHundredths,
} from "@templatical/types";
import {
  findOpenTagEnd,
  HEADING_LEVEL_FONT_SIZE,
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
import { ownAttr, readParagraphGap, type Attrs } from "./attribute-resolver";
import {
  baseFields,
  readBlockPadding,
  spansRows,
  tableCellNotes,
  type ConvertContext,
  type Converted,
} from "./block-base";
import { readDocumentTextDefaults, readHeadAnchor } from "./head-parser";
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

/**
 * Document text and link defaults the renderer copies onto headings and anchors.
 * Read once per conversion: the head rule does not change between blocks.
 */
interface DocumentTextLink {
  /** Parsed `settings.linkColor`, or "" when the head anchor rule sets none. */
  color: string;
  underline: boolean;
  textColor: string;
  fontFamily: string;
}

// Keyed by the cascade, which every column's cloned context shares, so one
// import resolves the document defaults once.
const documentTextLinkCache = new WeakMap<
  ConvertContext["cascade"],
  DocumentTextLink
>();

/** A px size exactly as written; `parsePxValue` rounds, which hides a 36.4px heading. */
function exactPxValue(value: string): number | null {
  const trimmed = value.trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)px$/i.test(trimmed)) return null;
  return Number(trimmed.slice(0, -2));
}

function documentTextLink(ctx: ConvertContext): DocumentTextLink {
  const cached = documentTextLinkCache.get(ctx.cascade);
  if (cached) return cached;
  const anchor = readHeadAnchor(ctx.$);
  const link: DocumentTextLink = {
    ...readDocumentTextDefaults(ctx.$, ctx.cascade),
    color: anchor.color ?? "",
    underline: anchor.underline ?? DEFAULT_TEMPLATE_DEFAULTS.linkUnderline!,
  };
  documentTextLinkCache.set(ctx.cascade, link);
  return link;
}

/**
 * Attributes written on the source `mj-text`. Each is `undefined` when the
 * element omits it, which is different from a value that equals the cascade.
 */
interface StatedTextAttrs {
  color: string | undefined;
  fontFamily: string | undefined;
}

/**
 * A heading's local colour or font is the title's own when it differs from
 * the imported document setting. An explicit attribute on the
 * `mj-text` is the block's own even when it equals that setting: the renderer
 * writes the attribute only for a value the block sets. The same heading
 * value with no attribute is inherited and stays off the block.
 */
function titleOwn(
  local: string | undefined,
  elementValue: string | undefined,
  ambient: string | undefined,
  normalize: (value: string | undefined) => string,
): string {
  const stated = local?.trim().toLowerCase() === "inherit" ? undefined : local;
  const normalizedLocal = stated ? normalize(stated) : "";
  const normalizedAmbient = normalize(ambient);
  // The heading's own declaration is what shows, so it wins over a wrapper
  // attribute; with no wrapper attribute it only counts when it differs from
  // the document default.
  if (
    normalizedLocal &&
    (normalizedLocal !== normalizedAmbient || elementValue !== undefined)
  ) {
    return normalizedLocal;
  }
  if (elementValue === undefined) return "";
  return normalize(elementValue);
}

/** Elements that never keep a colour frame open for the links inside them. */
const VOID_RICH_TEXT_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

function isHtmlSpace(char: string): boolean {
  return (
    char === " " ||
    char === "\t" ||
    char === "\n" ||
    char === "\r" ||
    char === "\f"
  );
}

function hasAnchorTag(html: string): boolean {
  let open = html.indexOf("<");
  while (open !== -1) {
    const name = html[open + 1];
    if (name === "a" || name === "A") {
      const after = html[open + 2];
      if (
        after === undefined ||
        isHtmlSpace(after) ||
        after === ">" ||
        after === "/"
      ) {
        return true;
      }
    }
    open = html.indexOf("<", open + 1);
  }
  return false;
}

/** Style-attribute value span inside one open tag, quotes excluded. */
function styleSpan(
  tag: string,
  wanted = "style",
): { nameStart: number; valueStart: number; valueEnd: number } | null {
  let i = 0;
  while (i < tag.length && !isHtmlSpace(tag[i]) && tag[i] !== ">") i++;
  while (i < tag.length) {
    while (i < tag.length && isHtmlSpace(tag[i])) i++;
    if (tag[i] === ">" || tag[i] === "/") break;
    const nameStart = i;
    while (
      i < tag.length &&
      !isHtmlSpace(tag[i]) &&
      tag[i] !== "=" &&
      tag[i] !== ">"
    ) {
      i++;
    }
    const name = tag.slice(nameStart, i).toLowerCase();
    while (i < tag.length && isHtmlSpace(tag[i])) i++;
    if (tag[i] !== "=") continue;
    i++;
    while (i < tag.length && isHtmlSpace(tag[i])) i++;
    const quote = tag[i];
    if (quote !== '"' && quote !== "'") {
      const valueStart = i;
      while (i < tag.length && !isHtmlSpace(tag[i]) && tag[i] !== ">") i++;
      if (name === wanted && wanted === "color") {
        return { nameStart, valueStart, valueEnd: i };
      }
      continue;
    }
    const valueStart = i + 1;
    const valueEnd = tag.indexOf(quote, valueStart);
    if (name === wanted) return { nameStart, valueStart, valueEnd };
    i = valueEnd + 1;
  }
  return null;
}

/** Semicolon-separated style parts, keeping a quoted or commented `;`. */
function splitStyleParts(style: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let quote = "";
  let depth = 0;
  for (let i = 0; i < style.length; i++) {
    const char = style[i];
    if (quote) {
      if (char === "\\" && i + 1 < style.length) i++;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === "/" && style[i + 1] === "*") {
      const end = style.indexOf("*/", i + 2);
      if (end === -1) break;
      i = end + 1;
      continue;
    }
    if (char === "\\" && i + 1 < style.length) {
      i++;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "(") depth++;
    else if (char === ")" && depth > 0) depth--;
    else if (char === ";" && depth === 0) {
      parts.push(style.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(style.slice(start));
  return parts;
}

function withoutCssComments(value: string): string {
  let out = "";
  let quote = "";
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (!quote && char === "/" && value[i + 1] === "*") {
      const end = value.indexOf("*/", i + 2);
      if (end === -1) break;
      out += " ";
      i = end + 1;
      continue;
    }
    out += char;
    if (char === "\\" && i + 1 < value.length) {
      out += value[++i];
      continue;
    }
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "'") {
      quote = char;
    }
  }
  return out;
}

function declOf(part: string): { name: string; value: string } | null {
  const text = withoutCssComments(part);
  const colon = text.indexOf(":");
  if (colon === -1) return null;
  const name = text.slice(0, colon).trim().toLowerCase();
  if (!/^[-\w]+$/.test(name)) return null;
  return { name, value: text.slice(colon + 1).trim() };
}

/** A trailing `!important`, as the renderer reads a colour. */
function withoutImportant(value: string): string {
  // A suffix check, not a regex: `\s*!` retried over a whitespace run is quadratic.
  const trimmed = value.trimEnd();
  const bang = trimmed.lastIndexOf("!");
  if (bang !== -1 && /^!\s*important$/i.test(trimmed.slice(bang))) {
    return trimmed.slice(0, bang).trim();
  }
  return trimmed.trim();
}

/** What `inlineColor` reads for `inherit`, `unset` or `currentColor`. */
const INHERITED_COLOR = "inherit";

/** An enclosing colour the scan can't read, which no anchor colour matches. */
const UNKNOWN_COLOR = "unknown";

/**
 * The `color` declarations of a style as the renderer reads them, where the
 * last non-empty one, `winner`, wins. `color` is the last readable one,
 * parsed, or `INHERITED_COLOR` for `inherit`, `unset` or `currentColor`; `""`
 * when none is readable. `unreadable` is true when `winner` is a value
 * `parseColor` can't read, valid (`hsl()`) or not, so the colour CSS shows is
 * unknown.
 */
function inlineColor(style: string | undefined): {
  color: string;
  winner: string;
  unreadable: boolean;
} {
  let color = "";
  let winner = "";
  let unreadable = false;
  for (const part of splitStyleParts(style ?? "")) {
    const decl = declOf(part);
    if (!decl || decl.name !== "color") continue;
    const value = withoutImportant(decl.value);
    if (!value) continue;
    const parsed = /^(?:inherit|unset|currentcolor)$/i.test(value)
      ? INHERITED_COLOR
      : parseColor(value);
    winner = value;
    unreadable = !parsed;
    if (parsed) color = parsed;
  }
  return { color, winner, unreadable };
}

/**
 * Drop an anchor's `color` when it is the colour the renderer derives, and
 * `text-decoration` when it is the document underline. A property declared
 * more than once stays as written. `null` means nothing matched, so the
 * style stays as written. `""` means the style is now empty.
 */
function inheritedAnchorStyle(
  style: string,
  derivedColor: string,
  decoration: string,
): string | null {
  const parts = splitStyleParts(style);
  let colorCount = 0;
  let decorationCount = 0;
  let hasDecorationLonghand = false;
  const decls = parts.map((part) => {
    const decl = declOf(part);
    if (decl?.name === "color") colorCount++;
    else if (decl?.name === "text-decoration") decorationCount++;
    else if (
      decl?.name === "text-decoration-line" ||
      decl?.name === "text-decoration-color" ||
      decl?.name === "text-decoration-style"
    )
      hasDecorationLonghand = true;
    return decl;
  });
  let dropped = false;
  const kept: string[] = [];
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    const decl = decls[index];
    const dropColor =
      colorCount === 1 &&
      decl?.name === "color" &&
      derivedColor !== "" &&
      parseColor(withoutImportant(decl.value)) === derivedColor &&
      colorOpacity(withoutImportant(decl.value)) === 1;
    const dropDecoration =
      decorationCount === 1 &&
      !hasDecorationLonghand &&
      decl?.name === "text-decoration" &&
      decl.value.toLowerCase() === decoration;
    if (dropColor || dropDecoration) {
      dropped = true;
      continue;
    }
    if (part.trim() !== "") kept.push(part.trim());
  }
  if (!dropped) return null;
  return kept.join(";");
}

interface ColorFrame {
  name: string;
  color: string;
}

/**
 * Remove renderer-derived anchor colour and underline from rich text.
 *
 * `fallbackColor` is the colour an anchor with no enclosing inline colour
 * takes: the title's own colour, else the document text colour. Markup with
 * nothing to remove is returned as it came.
 */
export function stripInheritedAnchorStyles(
  html: string,
  fallbackColor: string,
  link: Pick<DocumentTextLink, "color" | "underline">,
): string {
  if (!hasAnchorTag(html)) return html;
  const decoration = link.underline ? "underline" : "none";
  const stack: ColorFrame[] = [];
  const openings = new Map<string, number[]>();
  const popThrough = (name: string): void => {
    const index = openings.get(name)?.at(-1);
    if (index === undefined) return;
    while (stack.length > index) {
      const frame = stack.pop();
      if (frame) openings.get(frame.name)?.pop();
    }
  };

  let output = "";
  let copied = 0;
  let open = html.indexOf("<");
  while (open !== -1) {
    if (html.startsWith("<!--", open)) {
      const end = html.indexOf("-->", open + 4);
      if (end === -1) break;
      open = html.indexOf("<", end + 3);
      continue;
    }
    const closing = html[open + 1] === "/";
    const nameStart = open + (closing ? 2 : 1);
    if (!/[a-z]/i.test(html[nameStart] ?? "")) {
      open = html.indexOf("<", open + 1);
      continue;
    }
    let nameEnd = nameStart;
    while (/[a-z\d:-]/i.test(html[nameEnd] ?? "")) nameEnd++;
    const name = html.slice(nameStart, nameEnd).toLowerCase();
    const end = findOpenTagEnd(html, nameEnd);
    if (end === -1) break;
    if (closing) {
      popThrough(name);
      open = html.indexOf("<", end + 1);
      continue;
    }

    if (name === "p") popThrough("p");
    const tag = html.slice(open, end + 1);
    const span = styleSpan(tag);
    const style = span ? tag.slice(span.valueStart, span.valueEnd) : "";
    const parentColor =
      stack.length > 0 ? stack[stack.length - 1].color : fallbackColor;
    if (name === "a" && span) {
      const derived = link.color || parentColor;
      const next = inheritedAnchorStyle(
        style,
        derived === UNKNOWN_COLOR ? "" : derived,
        decoration,
      );
      if (next !== null) {
        const rebuilt =
          next === ""
            ? tag.slice(0, span.nameStart).replace(/[ \t\n\f\r]+$/, "") +
              tag.slice(span.valueEnd + 1)
            : tag.slice(0, span.valueStart) + next + tag.slice(span.valueEnd);
        output += html.slice(copied, open) + rebuilt;
        copied = end + 1;
      }
    }
    if (!tag.endsWith("/>") && !VOID_RICH_TEXT_TAGS.has(name)) {
      const indexes = openings.get(name) ?? [];
      indexes.push(stack.length);
      openings.set(name, indexes);
      // A style colour beats a font colour; `inherit` takes the parent's. An
      // unreadable or translucent winner leaves the colour unknown, so no
      // anchor below it is stripped: a translucent parent blends with
      // whatever sits behind it, which the scan can't see.
      const own = inlineColor(style);
      const ownColor =
        own.unreadable || colorOpacity(own.winner) < 1
          ? UNKNOWN_COLOR
          : own.color;
      const fontSpan =
        name === "font" && !ownColor ? styleSpan(tag, "color") : null;
      const fontValue = fontSpan
        ? tag.slice(fontSpan.valueStart, fontSpan.valueEnd).trim()
        : "";
      // The same holds for a font colour the scan can't read exactly.
      const fontColor =
        fontValue && (!parseColor(fontValue) || colorOpacity(fontValue) < 1)
          ? UNKNOWN_COLOR
          : parseColor(fontValue);
      stack.push({
        name,
        color:
          ownColor === INHERITED_COLOR
            ? parentColor
            : ownColor || fontColor || parentColor,
      });
    }
    open = html.indexOf("<", end + 1);
  }
  if (copied === 0) return html;
  return output + html.slice(copied);
}

/** A uniform inline size also sets the heading size in the renderer. */
function uniformHeadingSpanSize(heading: Element): number | null {
  const pending: { node: AnyNode; size: number | null }[] =
    heading.children.map((node) => ({ node, size: null }));
  let uniform: number | null = null;
  let sawText = false;
  while (pending.length > 0) {
    const { node, size } = pending.pop()!;
    if (isText(node)) {
      if (!node.data.trim()) continue;
      if (size === null || (sawText && uniform !== size)) return null;
      uniform = size;
      sawText = true;
    } else if (isTag(node)) {
      const ownSize = [...styleDeclarations(node.attribs.style)]
        .filter((match) => match[1].toLowerCase() === "font-size")
        .map((match) => exactPxValue(match[2]))
        .at(-1);
      // As in the renderer, tracking starts at a sized span; inside one,
      // any element's own size applies.
      const next =
        size === null
          ? node.name === "span" && ownSize
            ? ownSize
            : null
          : ownSize || size;
      for (const child of node.children) {
        pending.push({ node: child, size: next });
      }
    }
  }
  return sawText ? uniform : null;
}

function convertTitle(
  html: string,
  attrs: Attrs,
  sourceLevel: number,
  ctx: ConvertContext,
  elementAttrs: StatedTextAttrs,
): Converted {
  const doc = documentTextLink(ctx);
  const $inner = parseInner(html);
  const $heading = $inner("body").children().first();
  const level = Math.min(sourceLevel, 4) as HeadingLevel;
  const inlineHeadingSize = uniformHeadingSpanSize($heading[0]!);
  const renderedHeadingSize =
    inlineHeadingSize ?? HEADING_LEVEL_FONT_SIZE[level];
  // The heading's colour and font are the renderer's copy of the document
  // default unless they differ from the imported settings. An attribute on
  // this mj-text is the block's own value even when it repeats a setting.
  const localColor = $heading.css("color");
  const localAlign = $heading.css("text-align");
  const localFont = $heading.css("font-family");
  const inherited = (value: string | undefined) =>
    value?.trim().toLowerCase() === "inherit" ? undefined : value;
  const color = titleOwn(
    localColor,
    elementAttrs.color,
    doc.textColor,
    parseColor,
  );
  const fontFamily = titleOwn(
    localFont,
    elementAttrs.fontFamily,
    doc.fontFamily,
    (value) => canonicalFontStack(value),
  );
  const textAlign = parseAlignment(
    inherited(localAlign) || attrs.align,
    "left",
  );
  // The renderer writes these declarations on every title. They are already
  // reproduced by the title block, so they do not imply style loss. `inherit`
  // is the same declaration and still imports with no style-loss note.
  const rendererStyle = (name: string, value: string): boolean => {
    if (name === "margin") return value === "0";
    if (name === "font-size") {
      if (value === "inherit") return true;
      return exactPxValue(value) === renderedHeadingSize;
    }
    if (name === "line-height") {
      return value === "inherit" || Number(value) === TITLE_LINE_HEIGHT;
    }
    if (name === "font-weight") return value === String(TITLE_FONT_WEIGHT);
    if (name === "mso-line-height-alt") {
      return (
        value ===
        `${roundHundredths(renderedHeadingSize * TITLE_LINE_HEIGHT)}px`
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

  const headingContent = stripInheritedAnchorStyles(
    stripOutlookLineHeight($heading.html()!, rendererRichText(attrs)),
    color || doc.textColor,
    doc,
  );
  const block = createTitleBlock({
    // Keep the paragraph that lets the renderer recover a uniform span size.
    content:
      inlineHeadingSize !== null &&
      inlineHeadingSize !== HEADING_LEVEL_FONT_SIZE[level]
        ? `<p>${headingContent}</p>`
        : headingContent,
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
      sourceType: "mj-text",
      blockType: "title",
      status: notes.length > 0 ? "approximated" : "converted",
      ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
    },
  };
}

function convertTable(
  html: string,
  attrs: Attrs,
  ctx: ConvertContext,
): Converted {
  const cascade = ctx.cascade;
  const doc = documentTextLink(ctx);
  const $inner = parseInner(html);
  // Only the outer table's own rows: a nested table stays inside its cell's
  // markup. cheerio's default parser puts every row in a thead / tbody /
  // tfoot, and children() keeps them in document order.
  const $table = $inner("body").children("table").first();
  const $rows = $table.children("thead, tbody, tfoot").children("tr");
  const local = readTableStyle($table.attr("style"));
  // The same colour `renderers/table.ts` passes `inlineLinkStyles` as the
  // cell's fallback: the table's own colour, else the document text colour.
  // `settings.linkColor` and any enclosing inline colour are applied inside
  // `stripInheritedAnchorStyles`, ahead of this fallback.
  const color = parseColor(
    local.color ?? ownAttr(attrs, "color", "mj-text", cascade),
  );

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
        // Strip after normalizing: only an ancestor the cell keeps (a `<span>`
        // colour, not a `<b>` one) is a colour the rendered anchor inherits.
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
          content: stripInheritedAnchorStyles(
            cell.html,
            color || doc.textColor,
            doc,
          ),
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
  // `color` is already parsed above, where the cell strip reads it too.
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
      sourceType: "mj-text",
      blockType: "table",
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
  ctx: ConvertContext,
): Converted {
  const cascade = ctx.cascade;
  const doc = documentTextLink(ctx);
  const $inner = parseInner(html);
  // ownAttr, not attrs directly — menu.ts emits color only when the block
  // sets its own. An item colour is stored only when it differs from the
  // colour the renderer derives for an item that sets none: the document link
  // colour, else this menu's colour, else the document text colour.
  const color = parseColor(ownAttr(attrs, "color", "mj-text", cascade));
  const derivedItemColor = doc.color || color || doc.textColor;
  let unreadableColor = false;

  const items: MenuItemData[] = $inner("body")
    .children("a")
    .toArray()
    .map((el) => {
      const $a = $inner(el);
      // An unreadable later colour can't be stored; the last readable stands
      // and the conversion is reported as approximated.
      const declared = inlineColor($a.attr("style"));
      if (declared.unreadable) unreadableColor = true;
      const itemColor =
        declared.color === INHERITED_COLOR ? "" : declared.color;
      const ownItemColor =
        itemColor && itemColor !== derivedItemColor ? itemColor : "";
      return {
        id: generateId(),
        text: ($a.text() ?? "").trim(),
        url: $a.attr("href") ?? "",
        openInNewTab: ($a.attr("target") ?? "").toLowerCase() === "_blank",
        // menu.ts writes bold as a style; hand-written MJML may use a tag.
        bold: $a.find("strong, b").length > 0 || isBoldStyle($a.attr("style")),
        underline: ($a.attr("style") ?? "").includes("underline"),
        ...(ownItemColor ? { color: ownItemColor } : {}),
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
      sourceType: "mj-text",
      blockType: "menu",
      // v1's colour contract stores partial alpha as rgba(), so a translucent
      // item colour is kept exactly; only an unreadable one is approximated.
      ...(unreadableColor
        ? {
            status: "approximated" as const,
            note: "A menu link colour could not be read; the last readable colour was kept.",
          }
        : { status: "converted" as const }),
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

  const doc = documentTextLink(ctx);
  const block = createParagraphBlock({
    content: stripInheritedAnchorStyles(
      styleParagraphs(
        ensureParagraphWrapped(
          stripOutlookLineHeight(html, rendererRichText(attrs)),
        ),
        readParagraphStyle(attrs, ctx),
      ),
      doc.textColor,
      doc,
    ),
    ...(paragraphSpacing !== undefined ? { paragraphSpacing } : {}),
    ...baseFields(attrs),
  });

  return {
    block,
    entry: {
      sourceType: "mj-text",
      blockType: "paragraph",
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
  const documentText = documentTextLink(ctx);
  const classNames = ($el.attr("mj-class") ?? "").trim().split(/\s+/);
  const classValue = (key: "color" | "font-family") =>
    classNames.some((name) => ctx.cascade.byClass[name]?.[key] !== undefined)
      ? attrs[key]
      : undefined;
  // Named classes can supply block typography, while document defaults do not.
  const elementAttrs: StatedTextAttrs = {
    color:
      $el.attr("color") ??
      (parseColor(classValue("color")) !== documentText.textColor
        ? classValue("color")
        : undefined),
    fontFamily:
      $el.attr("font-family") ??
      (canonicalFontStack(classValue("font-family")) !==
      canonicalFontStack(documentText.fontFamily)
        ? classValue("font-family")
        : undefined),
  };
  const mixed = mixedHeadingOrTable(html);
  if (mixed) {
    return mixed.map((part, index) => {
      const partAttrs = attrsForSplitPart(attrs, index, mixed.length);
      if (part.kind === "title") {
        return convertTitle(
          part.html,
          partAttrs,
          part.level,
          ctx,
          elementAttrs,
        );
      }
      if (part.kind === "table") {
        return convertTable(part.html, partAttrs, ctx);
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
  return [inferTextElement(html, attrs, ctx, elementAttrs)];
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
  elementAttrs: StatedTextAttrs,
): Converted {
  const root = rootElements(html);

  if (root.count === 1 && HEADING_LEVELS[root.tag]) {
    return convertTitle(
      html,
      attrs,
      HEADING_LEVELS[root.tag],
      ctx,
      elementAttrs,
    );
  }

  if (root.count === 1 && root.tag === "table") {
    return convertTable(html, attrs, ctx);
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
        return convertMenu(menuHtml, attrs, ctx);
      }
    }
  }

  if (looksLikeMenu(html)) {
    return convertMenu(html, attrs, ctx);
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
