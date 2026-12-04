import type { CheerioAPI, Cheerio } from "cheerio";
import { isTag, isText } from "domhandler";
import type { Element, AnyNode } from "domhandler";
import {
  BUTTON_LINE_HEIGHT,
  canonicalFontStack,
  createTitleBlock,
  createParagraphBlock,
  createImageBlock,
  createButtonBlock,
  createDividerBlock,
  createHtmlBlock,
  createSpacerBlock,
  roundHundredths,
} from "@templatical/types";
import type {
  Block,
  DividerBlock,
  ImageBlock,
  HeadingLevel,
  SpacingValue,
} from "@templatical/types";
import type { ImportReportEntry } from "./types";
import {
  CSS_LENGTH_UNITS,
  backgroundShorthandColor,
  boxSideValue,
  isTransparentColor,
  parseAlignment,
  parseBorderSide,
  parseColor,
  parseFontWeight,
  parseImageBorderRadius,
  parsePxValue,
  parseStyleAttribute,
  readPaddingFromStyles,
} from "./style-parser";

const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const TEXT_TAGS = new Set(["p", "span", "div"]);

/**
 * Wrapper tags that carry layout rather than content. One of these is worth
 * descending into when it holds a table somewhere below it.
 */
const CONTAINER_TAGS = new Set(["div", "center", "main"]);

/**
 * Decides whether an element is a layout container worth descending into: a
 * wrapper tag that holds a table somewhere below it.
 *
 * The table test is what keeps the descent from widening into "descend every
 * div". `div` is in `TEXT_TAGS` above, so a container holding only copy must
 * keep that mapping and become one paragraph rather than being split into a
 * block per child.
 *
 * Lives here, with the other predicates both traversal modules consult,
 * because the body walk and the cell walk have to agree on what a container
 * is. A second copy answers the question differently the moment either is
 * edited, and the divergence shows up as a table swallowed into a paragraph
 * on whichever surface was missed.
 */
export function isTableContainer($el: Cheerio<Element>, tag: string): boolean {
  return CONTAINER_TAGS.has(tag) && $el.find("table").length > 0;
}

/**
 * Whether an element is laid out beside its siblings rather than stacked above
 * them: `display: inline-block`.
 *
 * This is the property that *makes* a set of divs a set of columns — an email
 * that wants side-by-side divs has no other way to say so, since a block-level
 * div stacks — so requiring it is the definition of the shape and not a
 * heuristic about it. Two plain divs stack vertically, and reading those as
 * columns would invent a layout the source never stated.
 */
function isSideBySide($el: Cheerio<Element>): boolean {
  return (getStyles($el).display ?? "").trim().toLowerCase() === "inline-block";
}

/**
 * The sibling containers that make up a cell's column set, or `null` when the
 * cell is not one.
 *
 * This is the one column shape with no cell count to read: a single `<td>`
 * holding one inline-block `<div>` per column. Cerberus's hybrid template
 * states four layouts this way and compiled MJML states every one of them —
 * mjml puts a whole section's columns into one cell as sibling
 * `div.mj-column-per-*` — so a row's cell count reports one column for a
 * layout that has two or three. Counting the divs is still *counting*: the
 * number of columns comes from the number of elements, and a width is only
 * ever consulted afterwards to choose between layouts of that same count.
 *
 * Four conditions, each of them a hazard a relaxed version would reintroduce:
 *
 * - Every element child must be a container. A cell mixing a column set with
 *   anything else has no column any other element belongs to.
 * - Every one must be laid out side by side (`isSideBySide`), which is what
 *   distinguishes columns from stacked content.
 * - None may be blank. A multi-column section with an empty slot is worse
 *   than the single column a cell count already gives, and the source's own
 *   spacer chrome is exactly what would fill one.
 * - No text of the cell's own may survive, for the same reason as the first
 *   condition — a bare sentence beside the columns belongs to none of them.
 *
 * Deliberately structural: it reads no width, so a column set with no declared
 * width still becomes one, and a `width:100%` — which every real column div
 * carries — can never make or break the decision.
 */
export function columnDivsOf(
  $cell: Cheerio<Element>,
  $: CheerioAPI,
): Cheerio<Element>[] | null {
  const columns: Cheerio<Element>[] = [];
  let inlineText = "";

  for (const node of $cell.contents().toArray()) {
    if (isInlineContent(node)) {
      inlineText += $(node).text();
      continue;
    }
    // Comments carry no content, and MSO conditional comments sit between
    // every pair of column divs in both real sources — skipping them is what
    // keeps the siblings adjacent.
    if (!isTag(node)) continue;

    const tag = node.tagName.toLowerCase();
    if (!CONTAINER_TAGS.has(tag)) return null;

    const $child = $(node) as unknown as Cheerio<Element>;
    if (!isSideBySide($child)) return null;
    if (isBlankCell($child)) return null;
    columns.push($child);
  }

  if (columns.length < 2) return null;
  if (inlineText.trim() !== "") return null;
  return columns;
}

/**
 * Block-level elements a container may be unwrapped down to. Only a heading:
 * a container wrapping one is the single case where mapping the container
 * gets the block's *type* wrong.
 *
 * A tag qualifies only if unwrapping it loses nothing, and `p` is the one that
 * looks like it belongs and does not. `convertParagraph` reads an element's
 * inner HTML, so unwrapping `<div><p class="lead">…</p></div>` drops the `<p>`
 * and every attribute on it, where mapping the container keeps that markup
 * inside the paragraph's content. Nothing is bought in exchange: a wrapped
 * `<p>` already maps to a paragraph, which is the right type. A heading has no
 * such cost, because `convertHeading` stores the level and the inner HTML —
 * so unwrapping routes it to the same converter a bare `<h3>` already reaches.
 *
 * `img`, `hr` and `table` stay out for the same "nothing to fix" reason: a
 * table belongs to the container descent the two traversals run, and the other
 * two would widen a heading-typing rule into image and divider mapping.
 *
 * The set is also what keeps the styling below correct — `convertHeading` is
 * the only converter reached with a container's styles, so admitting a tag it
 * does not handle would silently drop them.
 */
const UNWRAPPABLE_BLOCK_TAGS: ReadonlySet<string> = HEADING_TAGS;

/**
 * Inline formatting tags, which carry no block of their own. One of these
 * reaching a block position means the parent's text extraction stopped short —
 * it does not mean the element has no mapping, so it must never fall through
 * to the html-fallback arm.
 *
 * The hazard that keeps them listed here: a cell's inline markup and the bare
 * text nodes around it are one run of rich text. Dispatching an inline element
 * on its own emits a block whose entire content is `<br>` AND deletes every
 * text node beside it, because a walk over element children never visits
 * those. That is silent content loss — text visible in the source email never
 * reaches the template.
 *
 * `a` is excluded on purpose: whether an anchor belongs to a run depends on
 * how the source styled it, so the cell walk asks `isProseAnchor` per anchor
 * instead. Reading every `<a>` as inline here would fold a styled call to
 * action into the sentence beside it and lose the button.
 */
const INLINE_FORMATTING_TAGS = new Set([
  "br",
  "em",
  "strong",
  "i",
  "b",
  "u",
  "small",
  "sub",
  "sup",
]);

function emptyPadding(): SpacingValue {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}

function tagOf(el: Element | AnyNode): string {
  if ("tagName" in el && typeof el.tagName === "string")
    return el.tagName.toLowerCase();
  return "";
}

function getStyles($el: Cheerio<Element>): Record<string, string> {
  return parseStyleAttribute($el.attr("style"));
}

/**
 * Whether an element carries anything a reader would see: text, or an element
 * that renders without text of its own.
 *
 * One rule with two readers, which is the point: it decides both whether a
 * text container is worth a block at all and whether a wrapper is worth
 * unwrapping. Two copies would let `<div><h3></h3></div>` be skipped by one
 * and turned into an empty title by the other.
 */
function hasRenderedContent($el: Cheerio<Element>): boolean {
  if (($el.text() ?? "").trim() !== "") return true;
  return $el.find("img, a").length > 0;
}

/**
 * The single element a container's whole content consists of, or `null` when
 * the container holds anything else.
 *
 * Whitespace and comments are incidental — the same reading `extractContentBlocks`
 * gives them — and `trim` counts `&nbsp;` among them, which is how the rest of
 * this module reads it (`normalizeCellText`, and through it `isBlankCell`).
 * Everything else is content: a second element, a bare word, or a rendering
 * `<br>` all mean the container holds more than one thing, and unwrapping it
 * would drop whatever was not unwrapped.
 */
function soleElementChild($el: Cheerio<Element>): Element | null {
  let found: Element | null = null;

  for (const node of $el.contents().toArray()) {
    if (isText(node)) {
      if (node.data.trim() !== "") return null;
      continue;
    }
    if (!isTag(node)) continue;
    if (found) return null;
    found = node;
  }

  return found;
}

/**
 * The styles the innermost element of a wrapper chain renders with: each
 * container's own declarations, overridden by those of the element inside it.
 *
 * The container's styles have to travel, because the wrapper is where
 * table-based email puts the colour, size, font and alignment — a plain
 * `getStyles` on the unwrapped element trades a typing defect for a styling
 * loss.
 *
 * A declaration of `inherit` states nothing of its own, so it must not shadow
 * the container's value. That is load-bearing rather than pedantic: mjml@5
 * puts every visual property on the wrapper div and writes `color: inherit` on
 * the heading inside it, so honouring the keyword literally drops the colour
 * the email actually renders with.
 */
function inheritedStyles(chain: Cheerio<Element>[]): Record<string, string> {
  const merged: Record<string, string> = { ...getStyles(chain[0]) };

  for (const $node of chain.slice(1)) {
    for (const [property, value] of Object.entries(getStyles($node))) {
      if (value.trim().toLowerCase() === "inherit") continue;
      merged[property] = value;
    }
  }

  return merged;
}

/**
 * The element that takes a container's place when the container's entire
 * meaningful content is one block-level element, together with the styles that
 * element renders with. Returns the element handed in when there is nothing to
 * unwrap.
 *
 * Generator-produced email wraps each text block in a plain `<div>` holding a
 * single block-level element — compiled MJML puts one `<h3>` inside an
 * `mj-text` body that rendered a heading. That `<div>` holds no table, so it
 * is correctly not a container to descend, and `div` is a text tag here:
 * mapping it emits a paragraph with the heading buried in its content, which
 * loses the heading's semantics, its own styling and any downstream treatment
 * of titles.
 *
 * Three constraints, each a hazard a relaxed version would reintroduce:
 *
 * - The chain must *end* on an `UNWRAPPABLE_BLOCK_TAGS` element. That is what
 *   keeps a `div.mj-column-per-*` out: its sole child is a `<table>`, and
 *   handing that to the dispatch below would html-fallback the whole column.
 *   It also leaves a chain of containers bottoming out in bare text alone, so
 *   `<div><div>copy</div></div>` keeps mapping as it did.
 * - A container holding a table is refused outright, through the same
 *   `isTableContainer` predicate the two traversals use. This decides the one
 *   case the tag test cannot — a sole child that *is* a heading, with the
 *   table below it — and both traversals descend such a container, so the
 *   subtree is theirs rather than this dispatch's.
 * - An empty wrapper is refused, so a container whose sole child renders
 *   nothing stays skipped rather than becoming an empty title.
 *
 * Bounded by DOM depth: each step moves to a child.
 */
function resolveWrappedBlock(
  $el: Cheerio<Element>,
  $: CheerioAPI,
): { $el: Cheerio<Element>; styles: Record<string, string> } {
  const unwrapped = { $el, styles: getStyles($el) };

  const chain: Cheerio<Element>[] = [$el];
  let $current = $el;

  for (;;) {
    const tag = tagOf($current[0]);
    if (!CONTAINER_TAGS.has(tag)) break;
    if (isTableContainer($current, tag)) break;

    const child = soleElementChild($current);
    if (!child) break;

    const childTag = tagOf(child);
    if (!CONTAINER_TAGS.has(childTag) && !UNWRAPPABLE_BLOCK_TAGS.has(childTag))
      break;

    $current = $(child) as unknown as Cheerio<Element>;
    chain.push($current);
  }

  if (chain.length === 1) return unwrapped;

  const $target = chain[chain.length - 1];
  if (!UNWRAPPABLE_BLOCK_TAGS.has(tagOf($target[0]))) return unwrapped;
  if (!hasRenderedContent($target)) return unwrapped;

  return { $el: $target, styles: inheritedStyles(chain) };
}

/**
 * Returns the inner HTML of `$el`.
 */
export function getInnerHtml($el: Cheerio<Element>): string {
  return $el.html() ?? "";
}

function ensureParagraphWrapped(html: string): string {
  if (!html.trim()) return "<p></p>";
  if (/<(p|h[1-6]|ul|ol|blockquote)[\s>]/i.test(html)) return html;
  return `<p>${html}</p>`;
}

const HTML_WHITESPACE = new Set([" ", "\t", "\n", "\f", "\r"]);

function isHtmlWhitespace(char: string | undefined): boolean {
  return char !== undefined && HTML_WHITESPACE.has(char);
}

function isAsciiLetter(char: string): boolean {
  const code = char.charCodeAt(0);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

/**
 * Index of the `>` that ends the tag starting at `start`, or `html.length`
 * when the tag never closes. A quoted `>` is part of an attribute value.
 */
function endOfTag(html: string, start: number): number {
  let quote = "";
  let index = start + 1;
  for (; index < html.length; index++) {
    const char = html[index];
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === ">") break;
  }
  return index;
}

/**
 * `<p` or `</p` at `index`, only when the next character is whitespace, `>`
 * or `/`. `<pre>`, `<param>` and `<picture>` share the two letters and are
 * not paragraphs.
 */
function paragraphTagKind(
  html: string,
  index: number,
): "open" | "close" | null {
  let cursor = index + 1;
  let close = false;
  if (html[cursor] === "/") {
    close = true;
    cursor++;
  }
  const name = html[cursor];
  if (name !== "p" && name !== "P") return null;
  const next = html[cursor + 1];
  if (next !== ">" && next !== "/" && !isHtmlWhitespace(next)) return null;
  return close ? "close" : "open";
}

function isSelfClosingTag(html: string, start: number, gt: number): boolean {
  let cursor = gt - 1;
  while (cursor > start && isHtmlWhitespace(html[cursor])) cursor--;
  return html[cursor] === "/";
}

/** A `<` that begins a tag, as opposed to `a < b`. */
function isMarkupTag(html: string, index: number): boolean {
  const next = html.charAt(index + 1);
  if (next === "/") return isAsciiLetter(html.charAt(index + 2));
  if (next === "!" || next === "?") return true;
  return isAsciiLetter(next);
}

function addCount(counts: Map<number, number>, index: number): void {
  counts.set(index, (counts.get(index) ?? 0) + 1);
}

const RAW_TEXT_TAGS = new Set([
  "script",
  "style",
  "textarea",
  "title",
  "xmp",
  "iframe",
  "noembed",
  "noframes",
  "plaintext",
]);

/**
 * Wrap the contents of every real `<p>` in a span carrying `spanStyle`.
 *
 * One forward pass over the original string. Re-parsing the fragment would
 * rebuild every sibling: the newline a `<pre>` keeps is dropped, and a
 * `<pre>` sitting inside the synthetic `<p>` from `ensureParagraphWrapped`
 * is hoisted out of that `<p>`, leaving two empty styled paragraphs around
 * it. Bytes outside a paragraph stay as written. A merge tag or an entity
 * inside one is copied as written too: the span is inserted around that
 * slice, and the slice is not parsed.
 *
 * An opening `<p` is wrapped only when its `</p>` is found, so a tag that
 * never closes is left alone. A `</p>` inside a comment is not that close.
 * `<p/>` has no contents to wrap.
 */
export function applyFontStylesToParagraphs(
  html: string,
  spanStyle: string,
): string {
  const openSpan = `<span style="${spanStyle}">`;
  const closeSpan = "</span>";
  const opens: number[] = [];
  const openAt = new Map<number, number>();
  const closeAt = new Map<number, number>();
  // ASCII tag names fold case without changing offsets into the original HTML.
  const lowerHtml = html.replace(/[A-Z]/g, (char) => char.toLowerCase());

  let index = 0;
  while (index < html.length) {
    if (html.startsWith("<!--", index)) {
      const end = html.indexOf("-->", index + 4);
      index = end === -1 ? html.length : end + 3;
      continue;
    }

    if (html[index] !== "<") {
      index++;
      continue;
    }

    const kind = paragraphTagKind(html, index);
    if (kind === null && !isMarkupTag(html, index)) {
      index++;
      continue;
    }

    const gt = endOfTag(html, index);
    if (kind === null && html[index + 1] !== "/") {
      const tag = lowerHtml.slice(index + 1, gt).match(/^[a-z]+/)?.[0];
      const afterName = lowerHtml[index + 1 + (tag?.length ?? 0)];
      if (
        tag &&
        RAW_TEXT_TAGS.has(tag) &&
        (afterName === ">" || afterName === "/" || isHtmlWhitespace(afterName))
      ) {
        if (tag === "plaintext") {
          index = html.length;
          continue;
        }
        const close = `</${tag}`;
        let next = lowerHtml.indexOf(close, gt + 1);
        while (
          next !== -1 &&
          lowerHtml[next + close.length] !== ">" &&
          lowerHtml[next + close.length] !== "/" &&
          !isHtmlWhitespace(lowerHtml[next + close.length])
        ) {
          next = lowerHtml.indexOf(close, next + close.length);
        }
        index = next === -1 ? html.length : next;
        continue;
      }
    }
    if (kind === "open" && !isSelfClosingTag(html, index, gt)) {
      opens.push(gt + 1);
    } else if (kind === "close") {
      const contentStart = opens.pop();
      if (contentStart !== undefined) {
        addCount(openAt, contentStart);
        addCount(closeAt, index);
      }
    }
    index = gt + 1;
  }

  if (closeAt.size === 0) return html;

  const points = [...new Set([...openAt.keys(), ...closeAt.keys()])].sort(
    (left, right) => left - right,
  );
  const parts: string[] = [];
  let cursor = 0;
  for (const point of points) {
    parts.push(html.slice(cursor, point));
    const openCount = openAt.get(point) ?? 0;
    if (openCount > 0) parts.push(openSpan.repeat(openCount));
    const closeCount = closeAt.get(point) ?? 0;
    if (closeCount > 0) parts.push(closeSpan.repeat(closeCount));
    cursor = point;
  }
  parts.push(html.slice(cursor));
  return parts.join("");
}

function safeHtmlComment(message: string, raw: string): string {
  const escapedMessage = message
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<!-- ${escapedMessage} -->\n${raw}`;
}

/**
 * Heading element (h1-h6) → Title block.
 *
 * `styles` is the element's own by default and the wrapper chain's when the
 * heading was unwrapped out of a container — see `resolveWrappedBlock`.
 */
function convertHeading(
  $el: Cheerio<Element>,
  styles: Record<string, string> = getStyles($el),
): Block {
  const tag = tagOf($el[0]);
  const levelMatch = tag.match(/^h(\d)$/);
  const rawLevel = levelMatch ? Number(levelMatch[1]) : 2;
  const level: HeadingLevel = (
    rawLevel >= 1 && rawLevel <= 4 ? rawLevel : Math.min(rawLevel, 4)
  ) as HeadingLevel;

  const innerHtml = getInnerHtml($el);
  const content = innerHtml.trim() ? `<p>${innerHtml}</p>` : "<p></p>";

  return createTitleBlock({
    content,
    level,
    color: parseColor(styles.color) || "#1a1a1a",
    textAlign: parseAlignment(styles["text-align"]),
    fontFamily: canonicalFontStack(styles["font-family"]) || undefined,
    styles: {
      padding: readPaddingFromStyles(styles),
    },
  });
}

/**
 * Whether a `style` attribute states an alignment of its own. `inherit` does
 * not: it takes the container's.
 */
function statesOwnAlignment(style: string): boolean {
  const own = parseStyleAttribute(style)["text-align"];
  return own !== undefined && own.trim().toLowerCase() !== "inherit";
}

/**
 * Apply a container-level `text-align` to every `<p>` opening tag in `html`
 * that states no alignment of its own, merging into an existing `style="…"`
 * attribute when present. Any other attribute on the `<p>` (class/id/dir/…)
 * is kept, and does not stop the alignment from applying.
 *
 * A `<p>`'s own `text-align` wins, as it does in a browser, where the
 * container's value only reaches a paragraph by inheritance.
 */
function applyTextAlignToParagraphs(html: string, textAlign: string): string {
  return html.replace(/<p\b([^>]*)>/gi, (match, attrs: string) => {
    const styleMatch = /\sstyle\s*=\s*"([^"]*)"/i.exec(attrs);
    if (styleMatch) {
      if (statesOwnAlignment(styleMatch[1])) return match;
      const existing = styleMatch[1].trim().replace(/;\s*$/, "");
      const merged = existing
        ? `${existing}; text-align: ${textAlign}`
        : `text-align: ${textAlign}`;
      const newAttrs =
        attrs.slice(0, styleMatch.index) +
        ` style="${merged}"` +
        attrs.slice(styleMatch.index + styleMatch[0].length);
      return `<p${newAttrs}>`;
    }
    return `<p${attrs} style="text-align: ${textAlign}">`;
  });
}

/**
 * Builds a Paragraph block from a fragment of inline markup, styled by the
 * element that supplied `styles`.
 *
 * `padding` defaults to that element's own. A caller building from a host's
 * styles passes none: a host insets every block it holds, and the cell walk
 * applies that inset once, to all of them.
 */
function buildParagraph(
  innerHtml: string,
  styles: Record<string, string>,
  padding: SpacingValue = readPaddingFromStyles(styles),
): Block {
  const wrapped = ensureParagraphWrapped(innerHtml);

  // Apply container-level styles to the wrapping <p>.
  const fontParts: string[] = [];
  const fontSize = parsePxValue(styles["font-size"]);
  if (fontSize && fontSize !== 16) fontParts.push(`font-size: ${fontSize}px`);
  const color = parseColor(styles.color);
  if (color && color !== "#1a1a1a") fontParts.push(`color: ${color}`);
  const fontWeight = parseFontWeight(styles["font-weight"]);
  if (fontWeight) fontParts.push(`font-weight: ${fontWeight}`);
  const fontFamily = canonicalFontStack(styles["font-family"]);
  if (fontFamily) fontParts.push(`font-family: ${fontFamily}`);
  const textAlign = styles["text-align"];

  let result = wrapped;
  if (textAlign && textAlign !== "left") {
    result = applyTextAlignToParagraphs(result, textAlign);
  }
  if (fontParts.length > 0) {
    result = applyFontStylesToParagraphs(result, fontParts.join("; "));
  }

  return createParagraphBlock({
    content: result,
    styles: {
      padding,
    },
  });
}

/**
 * Paragraph or block-level text container → Paragraph block.
 */
function convertParagraph($el: Cheerio<Element>): Block {
  return buildParagraph(getInnerHtml($el), getStyles($el));
}

/**
 * Decides whether a child node of a table cell belongs to a run of inline
 * text rather than to a block of its own: a bare text node, or one of the
 * inline formatting tags.
 */
export function isInlineContent(node: AnyNode): boolean {
  if (isText(node)) return true;
  return isTag(node) && INLINE_FORMATTING_TAGS.has(node.tagName.toLowerCase());
}

/**
 * Converts a run of consecutive inline nodes lifted out of a table cell into
 * one Paragraph block, keeping their markup inside the paragraph's content.
 *
 * `$cell` supplies the styling: a bare run has no element of its own to read
 * a colour, size or alignment from, and table-based email puts all three on
 * the cell. Its padding stays out: the cell walk insets every block the cell
 * holds by it, so reading it here too would count it twice.
 *
 * Returns `null` for a run carrying no text — a cell holding nothing but
 * `&nbsp;` and `<br>` has no content, the same reading `convertElement`
 * gives an empty `<p>`.
 */
export function convertInlineRun(
  nodes: AnyNode[],
  $cell: Cheerio<Element>,
  $: CheerioAPI,
): { block: Block; entry: ImportReportEntry } | null {
  const text = nodes.map((node) => $(node).text()).join("");
  if (!text.trim()) return null;

  const html = nodes.map((node) => $.html(node)).join("");

  return {
    block: buildParagraph(html, getStyles($cell), emptyPadding()),
    entry: {
      sourceTag: tagOf($cell[0]),
      templaticalBlockType: "paragraph",
      status: "converted",
    },
  };
}

/**
 * An `<img>`'s shown width as `ImageBlock.width`: the CSS `width`, else the
 * HTML `width` attribute. The style is what a browser shows; the attribute
 * applies only when no CSS width does. An `auto` width needs the image's
 * intrinsic size, which this block cannot store, so its stated attribute
 * width is an approximation. No width or `100%` is `"full"`, as is a px width
 * that reaches `room`, the column less the image's side padding, when the
 * caller knows it. A percentage under 100% becomes px of the containing
 * column and pushes a note, since a px width keeps its size on a phone where
 * a percentage shrinks with the column; with no basis it is `"full"`.
 */
function resolveImageWidth(
  values: (string | undefined)[],
  room: number | undefined,
  notes: string[],
  percentBasis: number | undefined,
): ImageBlock["width"] {
  for (const [index, raw] of values.entries()) {
    const value = (raw ?? "").trim();
    if (!value) continue;
    if (value.toLowerCase() === "auto") {
      const stated = parsePxValue(values[1]);
      const width =
        stated > 0 && (room === undefined || stated < room) ? stated : "full";
      notes.push(
        `Image width auto uses an unavailable intrinsic size; imported as ${width === "full" ? "full width" : `${width}px from the stated width`}.`,
      );
      return width;
    }
    const share = cssPercent(value);
    if (share !== null) {
      // Zero needs no column basis; a minimum can still lift it.
      if (share === 0) return 0;
      // 100% or more fills the column; it loses width only when the image's
      // padding leaves less room than the column. The width is floored, as the
      // room is, so a fractional column isn't a lost pixel.
      if (
        share >= 100 &&
        (percentBasis === undefined ||
          room === undefined ||
          Math.floor((percentBasis * share) / 100) <= room)
      )
        return "full";
      if (percentBasis === undefined) {
        notes.push(
          `Image width ${value} has no known column to resolve against; imported as full width.`,
        );
        return "full";
      }
      const px = Math.round((percentBasis * share) / 100);
      if (room !== undefined && px >= room) {
        notes.push(
          `Image width ${value} exceeds its ${room}px padded room; imported as full width.`,
        );
        return "full";
      }
      notes.push(
        `Image width ${value} imported as ${px}px, which keeps its size on a phone.`,
      );
      return px;
    }
    if (index === 1 && !/^\d+(?:\.\d+)?(?:px)?$/i.test(value)) continue;
    // Round before comparing, as every other width path does, so a width
    // within half a pixel of the room is full and the block holds whole px.
    const parsed = index === 0 ? cssLength(value, room) : parsePxValue(value);
    const px = parsed === null ? null : Math.round(parsed);
    if (px !== null && px >= 0)
      return room !== undefined && px >= room ? "full" : px;
  }
  return "full";
}

/** A CSS percentage's numeric share, or null for a different syntax. */
function cssPercent(value: string): number | null {
  const match = value.match(/^\+?(\d+(?:\.\d+)?|\.\d+)%$/);
  return match ? parseFloat(match[1]) : null;
}

/**
 * A non-negative CSS length in unrounded px: px as is, a percentage as a share
 * of `room`, a zero in any unit as 0. Null when absent, `none`, unreadable,
 * or a percentage with no known room, so a cap that resolves below 1px still
 * counts as a cap.
 */
export function cssLength(
  value: string | undefined,
  room: number | undefined,
): number | null {
  const text = (value ?? "").trim();
  if (isZeroLength(text)) return 0;
  const share = cssPercent(text);
  if (share !== null) {
    return room === undefined ? null : (room * share) / 100;
  }
  const px = text.match(/^\+?(\d+(?:\.\d+)?|\.\d+)px$/i);
  return px ? parseFloat(px[1]) : null;
}

/** CSS minimums that are valid but need a font, viewport, or computed value. */
function unresolvedCssMinimum(value: string): boolean {
  if (cssPercent(value) !== null) return true;
  const unit = value.match(/^\+?(?:\d+(?:\.\d+)?|\.\d+)([a-z]+)$/i)?.[1];
  if (unit) return CSS_LENGTH_UNITS.includes(unit.toLowerCase());
  return /^(?:min-content|max-content|stretch|fit-content(?:\(.+\))?|(?:calc|min|max|clamp|var|env)\(.+\))$/i.test(
    value,
  );
}

/**
 * The width a browser uses for a resolved image width under CSS `max-width`
 * and `min-width`: max(min-width, min(width, max-width)). A percentage is a
 * share of `room` and applies only when `room` is known. `by` names the
 * constraint that changed the width, or is null when neither did.
 */
function constrainImageWidth(
  width: ImageBlock["width"],
  maxWidth: string | undefined,
  minWidth: string | undefined,
  room: number | undefined,
  percentBasis: number | undefined = room,
): {
  width: ImageBlock["width"];
  by: "max-width" | "min-width" | null;
  drawsNothing: boolean;
} {
  // A cap is present whenever it reads as a length, zero or below 1px
  // included: CSS still caps the image there. Its percentage resolves against
  // the containing block (`percentBasis`), not the room left after the
  // image's own padding.
  const cap = cssLength(maxWidth, percentBasis);
  const floor = cssLength(minWidth, percentBasis) ?? 0;
  if (cap === null && !(floor > 0)) {
    return { width, by: null, drawsNothing: false };
  }
  // Padding wider than the column leaves no room, never a negative width.
  const shown = Math.max(0, width === "full" ? (room ?? Infinity) : width);
  const capped = cap === null ? shown : Math.min(shown, cap);
  const used = Math.round(Math.max(floor, capped));
  // An image block can't hold a zero width; the caller keeps the width and
  // reports it.
  // Only a cap that is itself zero draws the image at zero width; a width
  // that is already zero (or no room after padding) stays as it was.
  if (used <= 0) {
    return {
      width,
      by: null,
      drawsNothing: cap !== null && Math.round(Math.max(floor, cap)) <= 0,
    };
  }
  // `used` is rounded, so compare it with the rounded shown width: a
  // fractional column room is not a change.
  if (used === Math.round(shown)) {
    return { width, by: null, drawsNothing: false };
  }
  // The constraint that sets the final width names it: a floor that lifts a
  // capped width decides it, even when the result stays under the stated width.
  const by = floor > capped ? "min-width" : "max-width";
  if (room !== undefined && used >= room) {
    return { width: "full", by, drawsNothing: false };
  }
  return { width: used, by, drawsNothing: false };
}

/** An explicit zero CSS length in any unit: `0`, `0px`, `0em`, `0%`, `0.0rem`. */
function isZeroLength(value: string | undefined): boolean {
  return ZERO_LENGTH.test((value ?? "").trim());
}

/** A zero CSS length: unitless, a percentage, or a length unit (never `0s`, `0fr`). */
const ZERO_LENGTH = new RegExp(
  `^[+-]?(?:0+(?:\\.0+)?|\\.0+)(?:${CSS_LENGTH_UNITS.join("|")}|%)?$`,
  "i",
);

/**
 * The height an image a zero max-width draws at no width still takes: its
 * valid style height, else its height attribute, plus vertical padding,
 * borders and margins.
 * `auto` and no height contribute 0.
 */
function zeroWidthImageHeight($img: Cheerio<Element>): number {
  const styles = getStyles($img);
  const height = imageDeclaredHeight(styles, $img.attr("height"));
  // CSS resolves max(min-height, min(height, max-height)); a px or zero
  // max-height caps the room the image takes.
  const maximum = cssLength(styles["max-height"], undefined);
  const capped = maximum === null ? height : Math.min(height, maximum);
  const content = Math.max(
    capped,
    cssLength(styles["min-height"], undefined) ?? 0,
  );
  // Vertical padding and borders take room too: outside the content box, or
  // inside a border-box height, which can't be smaller than their sum.
  const padding = readPaddingFromStyles(styles);
  const vertical =
    padding.top +
    padding.bottom +
    hrSide(styles, "top").width +
    hrSide(styles, "bottom").width;
  const boxHeight =
    (styles["box-sizing"] ?? "").trim().toLowerCase() === "border-box"
      ? Math.max(content, vertical)
      : content + vertical;
  const margin = verticalMargins(styles);
  return Math.max(0, margin.top + boxHeight + margin.bottom);
}

/** A CSS height overrides the HTML hint when valid, including auto and zero. */
function imageDeclaredHeight(
  styles: Record<string, string>,
  attribute: string | undefined,
): number {
  const style = (styles.height ?? "").trim();
  const resolved = cssLength(style, undefined);
  if (resolved !== null) return Math.max(0, Math.round(resolved));
  if (style.toLowerCase() === "auto" || unresolvedCssMinimum(style)) return 0;
  return Math.max(0, parsePxValue(attribute));
}

/** Whether a zero-width image's top or bottom border paints a visible line. */
function imageHasPaintedBorder(styles: Record<string, string>): boolean {
  return (["top", "bottom"] as const).some((side) => {
    const border = hrSide(styles, side);
    return border.width > 0 && border.drawn;
  });
}

/** A zero-width image that still takes vertical space, as a spacer of that height. */
function zeroWidthImageSpacer(
  height: number,
  sourceTag: string,
  cause: string,
  paintedBorder: boolean,
): { block: Block; entry: ImportReportEntry } {
  return {
    block: createSpacerBlock({
      height,
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    }),
    entry: {
      sourceTag,
      templaticalBlockType: "spacer",
      status: "approximated",
      note: `The image's ${cause} draws it at no width; its ${height}px height imported as a spacer.${paintedBorder ? " The image's painted border was dropped." : ""}`,
    },
  };
}

/**
 * Why CSS draws an `<img>` at zero width, as the report names it, or null when
 * it draws: its `width` or `max-width` leaves under half a pixel of content
 * width after border-box sides, and no `min-width` lifts it. A nonzero
 * percentage needs `room`, the column width the caller knows.
 */
function zeroWidthCause(
  styles: Record<string, string>,
  room?: number,
  widthAttr?: string,
): string | null {
  // Percentages resolve against the containing block, as CSS draws them;
  // the image's own padding sits outside its width.
  const imageRoom = room;
  const capText = (styles["max-width"] ?? "").trim();
  // The `width` attribute is a presentational hint for CSS `width`, used when
  // no valid style sets one; a bare number there is pixels.
  const attrText = (widthAttr ?? "").trim();
  const styleText = (styles.width ?? "").trim();
  const widthText =
    (cssLength(styleText, imageRoom) !== null ||
    cssPercent(styleText) !== null ||
    styleText.toLowerCase() === "auto" ||
    unresolvedCssMinimum(styleText)
      ? styleText
      : "") ||
    (/^\+?(\d+(\.\d+)?|\.\d+)$/.test(attrText) ? `${attrText}px` : attrText);
  const cap = cssLength(capText, imageRoom);
  const width = widthText ? cssLength(widthText, imageRoom) : null;
  if (cap === null && width === null) return null;
  const floorText = (styles["min-width"] ?? "").trim();
  const parsedFloor = floorText ? cssLength(floorText, imageRoom) : 0;
  // An unresolved but valid minimum may lift a zero width. Invalid syntax
  // cannot, so the browser ignores that declaration.
  if (parsedFloor === null && unresolvedCssMinimum(floorText)) {
    return null;
  }
  const floor = parsedFloor ?? 0;
  const used = Math.max(
    floor,
    Math.min(
      width ?? Number.POSITIVE_INFINITY,
      cap ?? Number.POSITIVE_INFINITY,
    ),
  );
  const borderBox =
    (styles["box-sizing"] ?? "").trim().toLowerCase() === "border-box";
  const sides = borderBox
    ? readPaddingFromStyles(styles).left +
      readPaddingFromStyles(styles).right +
      hrSide(styles, "left").width +
      hrSide(styles, "right").width
    : 0;
  if (Math.round(used - sides) > 0) return null;
  if (cap !== null && (width === null || cap <= width)) {
    return isZeroLength(capText) ? "max-width of zero" : `max-width ${capText}`;
  }
  return `width ${widthText}`;
}

/** The note for images a mixed link drops, naming what drew each at no width. */
function droppedImagesNote(dropped: number, causes: string[]): string {
  const what = dropped === 1 ? "an image" : `${dropped} images`;
  if (causes.length === 1 && causes[0] === "max-width of zero") {
    return `Dropped ${what} in the link that a max-width of zero draws at no width.`;
  }
  const whose = dropped === 1 ? "its" : "their";
  return `Dropped ${what} in the link that ${whose} ${causes.join(", ")} draws at no width in the column.`;
}

/** Whether CSS draws an `<img>` at zero width (see `zeroWidthCause`). */
function imageDrawsNothing(
  styles: Record<string, string>,
  room?: number,
  widthAttr?: string,
): boolean {
  return zeroWidthCause(styles, room, widthAttr) !== null;
}

/**
 * <img> → Image block. `room` is the width its column leaves a line, when the
 * caller knows it.
 */
function convertImage(
  $el: Cheerio<Element>,
  room: number | undefined,
  link?: { url: string; openInNewTab: boolean },
): { block: Block; notes: string[] } {
  const styles = getStyles($el);
  const src = $el.attr("src") ?? "";
  const alt = $el.attr("alt") ?? "";
  const padding = readPaddingFromStyles(styles);
  const borderBox =
    (styles["box-sizing"] ?? "").trim().toLowerCase() === "border-box";
  const sideBorder = borderBox
    ? hrSide(styles, "left").width + hrSide(styles, "right").width
    : 0;
  const sides = padding.left + padding.right + sideBorder;
  const imageRoom = room === undefined ? undefined : room - sides;
  const declaredRoom = borderBox ? room : imageRoom;
  const notes: string[] = [];
  const resolved = resolveImageWidth(
    [styles.width, $el.attr("width")],
    declaredRoom,
    notes,
    room,
  );
  const widthNoteIndex = notes.length > 0 ? notes.length - 1 : null;
  const constrained = constrainImageWidth(
    resolved,
    styles["max-width"],
    styles["min-width"],
    declaredRoom,
    room,
  );
  if (imageRoom !== undefined && imageRoom <= 0) {
    // An image block can't hold side padding as wide as its column.
    notes.push(
      `Image side padding ${padding.left + padding.right}px leaves no room in its ${room}px column; the image can't show at its source width.`,
    );
  }
  const width =
    borderBox && constrained.width !== "full"
      ? Math.max(0, constrained.width - sides)
      : constrained.width;
  if (width === "full" && sideBorder > 0 && imageRoom !== undefined) {
    // An image block draws no border, so a full-width border-box image grows
    // into the room its border took. Full width still follows a phone column,
    // which a px width short of the room would not.
    notes.push(
      `Image side border ${sideBorder}px is not carried; the full-width image draws ${imageRoom + sideBorder}px wide where the source drew ${imageRoom}px.`,
    );
  }
  // Only a px width keeps its size on a phone; full width follows the column.
  const outcome = (value: ImageBlock["width"]) =>
    value === "full"
      ? "imported as full width."
      : `imported as ${value}px, which keeps its size on a phone.`;
  const statedWidth = Boolean(
    ($el.attr("width") ?? "").trim() || (styles.width ?? "").trim(),
  );
  if (constrained.drawsNothing) {
    // Reached only where the skip pre-check can't see the image: inside a
    // link, or a percentage cap or min-width with no column known there.
    notes.push(
      `Image max-width ${styles["max-width"]!.trim()} draws it at zero width; imported as ${width === "full" ? "full width" : `${width}px`}.`,
    );
  } else if (constrained.by && constrained.width !== resolved) {
    const value = styles[constrained.by]!.trim();
    if (widthNoteIndex !== null) {
      // The note's outcome was written for the unconstrained width, so the
      // whole outcome is rewritten: its size and its explanation both change.
      const verb = constrained.by === "min-width" ? "raised" : "capped";
      const last = notes[widthNoteIndex];
      const cause = last.slice(0, last.indexOf("imported as "));
      const phone = last.endsWith("keeps its size on a phone.");
      notes[widthNoteIndex] =
        `${cause}${verb} by ${constrained.by} ${value}; ` +
        (phone || width === "full"
          ? outcome(width)
          : `imported as ${width}px.`);
    } else if (resolved === 0) {
      notes.push(
        `Image width ${(styles.width ?? $el.attr("width")!).trim()} raised by min-width ${value}; ${outcome(width)}`,
      );
    } else if (value.endsWith("%")) {
      // A percentage stored as px no longer follows the column on a phone.
      notes.push(`Image ${constrained.by} ${value} ${outcome(width)}`);
    } else if (!statedWidth) {
      // With no stated width the shown size is unknown, so the cap is a guess.
      notes.push(
        `Image has no stated width; ${constrained.by} ${value} ${outcome(width)}`,
      );
    }
  }
  // The style wins over the attribute, as it does in a browser: a responsive
  // `<img height="300" style="height: auto">` is shown at its aspect ratio, so
  // no height is pinned. A zero height cannot be stored and is reported; an
  // invalid CSS height leaves the attribute in effect.
  const declaredHeight = imageDeclaredHeight(styles, $el.attr("height"));
  const height = declaredHeight || undefined;
  if (isZeroLength(styles.height)) {
    notes.push(
      "Image height 0 cannot be stored; imported at its aspect ratio.",
    );
  }
  const href = (link?.url ?? "").trim();
  // A percentage radius resolves against the shown width, and only when the
  // template stated one.
  const stated = statedWidth;
  const shownWidth = width === "full" ? imageRoom : width;

  return {
    block: createImageBlock({
      src,
      alt,
      width,
      height,
      borderRadius: parseImageBorderRadius(
        styles["border-radius"],
        stated ? shownWidth : undefined,
        height,
      ),
      align: parseAlignment(styles["text-align"], "center"),
      styles: { padding },
      ...(href ? { linkUrl: href } : {}),
      ...(href && link?.openInNewTab ? { linkOpenInNewTab: true } : {}),
    }),
    notes,
  };
}

/**
 * The report entry for an image `convertImage` produced from `sourceTag`.
 */
function imageEntry(sourceTag: string, notes: string[]): ImportReportEntry {
  return {
    sourceTag,
    templaticalBlockType: "image",
    status: notes.length > 0 ? "approximated" : "converted",
    ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
  };
}

/**
 * Whether an `<a>` wraps an image. An anchor wrapping only an image carries
 * no text, so a button built from it is labelled by the factory default and
 * discards the image entirely. Asked before both button paths — `convertElement`
 * and `isButtonCell` — and before a mixed image-plus-text anchor can fold
 * into a prose run.
 */
export function isImageAnchor($el: Cheerio<Element>): boolean {
  return $el.find("img").length > 0;
}

function isImageOnlyAnchor($el: Cheerio<Element>): boolean {
  return isImageAnchor($el) && ($el.text() ?? "").trim() === "";
}

function convertLinkedImage(
  $anchor: Cheerio<Element>,
  $img: Cheerio<Element>,
  room: number | undefined,
): { block: Block; entry: ImportReportEntry } {
  const height = zeroWidthImageHeight($img);
  const cause = zeroWidthCause(getStyles($img), room, $img.attr("width"));
  if (cause !== null && height > 0) {
    return zeroWidthImageSpacer(
      height,
      "a",
      cause,
      imageHasPaintedBorder(getStyles($img)),
    );
  }
  const { block, notes } = convertImage($img, room, {
    url: $anchor.attr("href") ?? "",
    openInNewTab: $anchor.attr("target") === "_blank",
  });
  return { block, entry: imageEntry("a", notes) };
}

/**
 * An `<a>` that wraps both an image and text cannot become one block without
 * dropping one of them: `convertElement` returns a single block. The walker
 * emits the image with `linkUrl` and a sibling paragraph that keeps the
 * remaining `<a>`, so neither is lost.
 */
function splitMixedImageAnchor(
  $anchor: Cheerio<Element>,
  $host: Cheerio<Element>,
  $: CheerioAPI,
  room: number | undefined,
): { block: Block; entry: ImportReportEntry }[] {
  const results: { block: Block; entry: ImportReportEntry }[] = [];
  let dropped = 0;
  // Why each dropped image draws nothing, as the note names it.
  const causes = new Set<string>();

  for (const img of $anchor.find("img").toArray()) {
    // An image a zero max-width draws at no width imports nothing; the text
    // beside it still carries the link.
    const $img = $(img) as unknown as Cheerio<Element>;
    const cause = zeroWidthCause(getStyles($img), room, $img.attr("width"));
    if (cause !== null && zeroWidthImageHeight($img) === 0) {
      dropped++;
      causes.add(cause);
      continue;
    }
    results.push(
      convertLinkedImage($anchor, $(img) as unknown as Cheerio<Element>, room),
    );
  }

  const $clone = $anchor.clone();
  $clone.find("img").remove();
  if (($clone.text() ?? "").trim() === "") return results;

  results.push({
    block: buildParagraph(
      $.html($clone) ?? "",
      getStyles($host),
      emptyPadding(),
    ),
    entry:
      dropped > 0
        ? {
            sourceTag: tagOf($host[0]),
            templaticalBlockType: "paragraph",
            status: "approximated",
            note: droppedImagesNote(dropped, [...causes]),
          }
        : {
            sourceTag: tagOf($host[0]),
            templaticalBlockType: "paragraph",
            status: "converted",
          },
  });
  return results;
}

/**
 * <a> styled as a button → Button block.
 *
 * Heuristic: a single `<a>` with a non-transparent background-color OR padding
 * OR border-radius OR display: inline-block / block is treated as a button.
 */
export function looksLikeButton(styles: Record<string, string>): boolean {
  if (parseColor(styles["background-color"]) || parseColor(styles.background))
    return true;
  if (
    styles.padding ||
    styles["padding-top"] ||
    styles["padding-bottom"] ||
    styles["padding-left"] ||
    styles["padding-right"]
  )
    return true;
  if (parsePxValue(styles["border-radius"])) return true;
  const display = (styles.display ?? "").toLowerCase();
  if (display === "inline-block" || display === "block") return true;
  return false;
}

/**
 * Decides whether an `<a>` belongs to the run of prose around it rather than
 * to a block of its own: a link the source did not style as a button, whose
 * own text is what the reader sees.
 *
 * A link inside a sentence is prose, so folding it keeps the sentence in one
 * editable block — and keeps the anchor's markup, `href` included, which the
 * per-element path drops (`convertParagraph` reads inner HTML, so the element
 * itself never reaches the block).
 *
 * Three constraints, each a hazard a relaxed version would reintroduce:
 *
 * - `looksLikeButton` is the same predicate `convertElement` and
 *   `isButtonCell` use to tell a call to action from a link, so a styled
 *   anchor is never absorbed into a sentence and keeps becoming a button.
 * - The anchor must carry text. `convertInlineRun` reads a run with no text
 *   as empty and emits nothing, so an anchor whose content is an image has to
 *   keep the block it already gets; folding it would delete the image.
 * - The anchor must not wrap an image. An image-plus-text `<a>` folded into
 *   the run would keep the image as raw markup; it is a first-class image
 *   with `linkUrl` and a sibling paragraph instead.
 */
export function isProseAnchor($el: Cheerio<Element>): boolean {
  if (looksLikeButton(getStyles($el))) return false;
  if (isImageAnchor($el)) return false;
  return ($el.text() ?? "").trim() !== "";
}

/**
 * Walks an element's child *nodes*, grouping consecutive inline content into
 * runs and handing every other element to the caller.
 *
 * A bare text node between two elements is content, and a walk over
 * `children()` never visits it — so `Hello<br>World` loses both words while
 * emitting a block holding nothing but `<br>`. Consecutive inline nodes
 * therefore accumulate into one run and become a single paragraph, which is
 * what makes a bare line agree with the same line wrapped in a `<p>`.
 *
 * One walker for all three content traversals — the body walk, the layout
 * container walk and the cell walk — because a bare text node is content
 * wherever it sits and the three have to read it identically. A second copy
 * of this classification is the hazard: fixing it on one surface leaves the
 * others silently dropping copy the source email displays, and nothing fails
 * to say so. What differs between the three is only what a *block-level*
 * element becomes, which is why that half is the caller's.
 *
 * `$host` is what a run reads its styling and source tag from: a bare run has
 * no element of its own, and the nearest enclosing element is the one carrying
 * the colour, size and alignment it renders with.
 *
 * A run never reaches across `$host`'s own children into a descendant's:
 * `onElement` is called with the run already flushed, so a caller that
 * recurses keeps the text before a block-level child ahead of it.
 */
export function walkContentNodes(
  $host: Cheerio<Element>,
  $: CheerioAPI,
  onRun: (converted: { block: Block; entry: ImportReportEntry }) => void,
  onElement: ($child: Cheerio<Element>, tag: string) => void,
  room?: number,
): void {
  let inlineRun: AnyNode[] = [];

  const flushInlineRun = () => {
    if (inlineRun.length === 0) return;
    const run = inlineRun;
    inlineRun = [];
    const converted = convertInlineRun(run, $host, $);
    if (converted) onRun(converted);
  };

  for (const node of $host.contents().toArray()) {
    if (isInlineContent(node)) {
      inlineRun.push(node);
      continue;
    }
    // Comments and processing instructions carry no content, and must not end
    // the run either: a merge-tag comment sitting mid-sentence would otherwise
    // split one line into two paragraphs.
    if (!isTag(node)) continue;

    const $child = $(node) as unknown as Cheerio<Element>;
    const tag = node.tagName.toLowerCase();

    // A link inside a sentence is part of that sentence, so it joins the run
    // rather than ending it: one rich-text block carries the whole line, with
    // the anchor's own markup inside it. The per-element path builds its
    // paragraph from inner HTML, so the `<a>` never reaches the block and the
    // `href` is lost.
    //
    // Asked before the run is flushed and before the caller sees the element,
    // which is what keeps a call to action out of a sentence — a styled anchor
    // is not a prose anchor, so it reaches `onElement` and becomes its button.
    //
    // An image-plus-text `<a>` is not one block: `convertElement` would drop
    // either the image or the text. Split it here so every walk — cell, body,
    // container — keeps both.
    //
    // Several images and no text miss that split: the text is empty, so
    // `convertElement`'s image-only arm would keep the first image and report
    // a successful conversion. Hand the caller one anchor per image, in
    // source order. That caller already passes the column's room into
    // `convertElement`, and the one-image arm is what sizes a linked image
    // by it: a width that reaches the room becomes `"full"`, a percentage
    // under 100% becomes px of the room. Cheerio's `.clone()` copies every
    // descendant, so the emptied shell is cloned once and each image is
    // appended onto a copy of that shell. The source tree stays as it was.
    // One image is not intercepted, so it reaches that same arm on the
    // caller's own call.
    if (tag === "a" && isImageOnlyAnchor($child)) {
      const images = $child.find("img").toArray();
      if (images.length > 1) {
        flushInlineRun();
        const $empty = $child.clone().empty();
        for (const img of images) {
          const $one = $empty.clone();
          $one.append($(img).clone());
          onElement($one, "a");
        }
        continue;
      }
    }

    if (tag === "a" && isImageAnchor($child) && ($child.text() ?? "").trim()) {
      flushInlineRun();
      for (const converted of splitMixedImageAnchor($child, $host, $, room)) {
        onRun(converted);
      }
      continue;
    }

    if (tag === "a" && isProseAnchor($child)) {
      inlineRun.push(node);
      continue;
    }

    flushInlineRun();
    onElement($child, tag);
  }

  flushInlineRun();
}

/**
 * Reads a button's placement from the cell that wraps it. An anchor styled as
 * a button is sized to its own content, so its `text-align` says nothing about
 * where it sits — table-based email puts that on the containing `<td>`, as
 * either a `text-align` style or the legacy `align` attribute. Only the
 * immediate parent is consulted; walking further up would start reporting the
 * alignment of the surrounding layout rather than of the button.
 */
function readButtonAlign($el: Cheerio<Element>): "left" | "center" | "right" {
  const parent = $el.parent();
  if (parent.length === 0) return "center";

  const fromStyle = parseStyleAttribute(parent.attr("style"))["text-align"];
  if (fromStyle) return parseAlignment(fromStyle, "center");

  return parseAlignment(parent.attr("align"), "center");
}

/**
 * A button's line height as `ButtonBlock.lineHeight`, a multiple of
 * `fontSize`. A percentage is that number over 100, a unitless number is
 * itself, a px length is that many pixels over `fontSize`, and an `em`
 * length is the number itself. A leading dot (`.5`) is read. Rounded to two
 * decimals. A missing value, `normal`, and a value that rounds to 1.2 stay
 * unset, so the label keeps `BUTTON_LINE_HEIGHT`. Any other value that
 * cannot be kept stays unset and pushes a note.
 */
export function readButtonLineHeight(
  value: unknown,
  fontSize: number,
  notes: string[],
): number | undefined {
  const trimmed = String(value ?? "").trim();
  if (trimmed === "" || /^normal$/i.test(trimmed)) return undefined;

  const percent = /^((?:\d+(?:\.\d+)?|\.\d+))\s*%$/.exec(trimmed);
  const unitless = /^((?:\d+(?:\.\d+)?|\.\d+))$/.exec(trimmed);
  const px = /^((?:\d+(?:\.\d+)?|\.\d+))\s*px$/i.exec(trimmed);
  const em = /^((?:\d+(?:\.\d+)?|\.\d+))\s*em$/i.exec(trimmed);
  let ratio = Number.NaN;
  if (percent) ratio = Number(percent[1]) / 100;
  else if (unitless) ratio = Number(unitless[1]);
  else if (px) ratio = Number(px[1]) / fontSize;
  else if (em) ratio = Number(em[1]);

  const rounded = roundHundredths(ratio);
  if (!Number.isFinite(rounded) || !(rounded > 0)) {
    notes.push(
      `Button line-height "${trimmed}" could not be read; imported at 1.2.`,
    );
    return undefined;
  }
  return rounded === BUTTON_LINE_HEIGHT ? undefined : rounded;
}

function convertButton(
  $el: Cheerio<Element>,
  $: CheerioAPI,
  room: number | undefined,
): {
  block: Block;
  notes: string[];
} {
  const styles = getStyles($el);
  const text = ($el.text() ?? "Button").trim() || "Button";
  const url = $el.attr("href") ?? "#";
  const target = $el.attr("target");
  const fontSize = parsePxValue(styles["font-size"]) || 16;
  const notes: string[] = [];
  const lineHeight = readButtonLineHeight(
    styles["line-height"],
    fontSize,
    notes,
  );
  notes.push(...droppedButtonContentNotes($el, $, room));

  const block = createButtonBlock({
    text,
    url,
    openInNewTab: target === "_blank" || undefined,
    backgroundColor:
      parseColor(styles["background-color"]) ||
      parseColor(styles.background) ||
      "#4f46e5",
    textColor: parseColor(styles.color) || "#ffffff",
    borderRadius: parsePxValue(styles["border-radius"]),
    fontSize,
    ...(lineHeight !== undefined ? { lineHeight } : {}),
    fontFamily: canonicalFontStack(styles["font-family"]) || undefined,
    align: readButtonAlign($el),
    buttonPadding: readPaddingFromStyles(styles),
    styles: {
      padding: emptyPadding(),
    },
  });
  return { block, notes };
}

/** A width as a number and an optional unit; a unitless value is px. */
const DIVIDER_WIDTH = /^(-?\d+(?:\.\d+)?)\s*(%|px)?$/i;

/**
 * The width an `<hr>` spans, from its `width` style, then its `width`
 * attribute, with a note in `notes` for whatever the result does not keep.
 *
 * No width, `auto` and `100%` are the whole column, which is how a
 * block-level `<hr>` renders. Any other percentage stays a share of the
 * column, clamped to 0–100% and rounded to two decimals, which keeps it inside
 * `DividerPercentWidth`'s pattern. A px width stays px until it reaches
 * `room` less the divider's own side padding, which is the width `mj-divider`
 * draws 100% across; past that it is the whole column, and it keeps narrowing
 * with the column on a phone. An unknown `room` keeps every px width.
 */
function readDividerWidth(
  $el: Cheerio<Element>,
  room: number | undefined,
  notes: string[],
): DividerBlock["width"] {
  const styles = getStyles($el);
  const raw = (styles.width ?? $el.attr("width") ?? "").trim();
  if (raw === "" || raw.toLowerCase() === "auto") return "full";

  const match = raw.match(DIVIDER_WIDTH);
  if (!match) {
    notes.push(
      `Divider width "${raw}" could not be read; imported as full width.`,
    );
    return "full";
  }

  const value = parseFloat(match[1]);
  if (match[2] === "%") {
    const percent = Math.min(100, Math.max(0, value));
    if (percent !== value) {
      notes.push(`Divider width ${raw} was clamped to ${percent}%.`);
    }
    const share = Math.round(percent * 100) / 100;
    return share === 100 ? "full" : `${share}%`;
  }

  const px = Math.max(0, Math.round(value));
  if (value < 0) notes.push(`Divider width ${raw} was clamped to 0px.`);
  if (room === undefined) return px;

  const own = readPaddingFromStyles(styles);
  return px >= room - own.left - own.right ? "full" : px;
}

/**
 * Where an `<hr>` sits in its column. Each side margin starts at the
 * browser's `auto`, the legacy `align` attribute sets them next, and CSS
 * margins override both, side by side. Auto on both sides centres the line;
 * auto on the left alone pushes it right; anything else leaves it at the
 * start of the column.
 */
function dividerAlign($el: Cheerio<Element>): "left" | "center" | "right" {
  let left = "auto";
  let right = "auto";

  const align = ($el.attr("align") ?? "").trim().toLowerCase();
  if (align === "left") left = "0";
  if (align === "right") right = "0";

  const styles = getStyles($el);
  const margin = (styles.margin ?? "").trim().split(/\s+/).filter(Boolean);
  if (margin.length > 0) {
    right = margin[1] ?? margin[0];
    left = margin.length === 4 ? margin[3] : right;
  }
  left = styles["margin-left"] ?? left;
  right = styles["margin-right"] ?? right;

  const isAuto = (value: string) => value.trim().toLowerCase() === "auto";
  if (isAuto(left) && isAuto(right)) return "center";
  return isAuto(left) ? "right" : "left";
}

/**
 * One side of an element's border: `border-<side>`, else the `border`
 * shorthand, with `border-<side>-width/-style/-color` and the
 * `border-width/-style/-color` box values applied over it. `declared` is false
 * when nothing sets that side.
 */
function hrSide(
  styles: Record<string, string>,
  side: "top" | "right" | "bottom" | "left",
) {
  const shorthand = styles[`border-${side}`] ?? styles.border;
  const longhands = {
    width:
      styles[`border-${side}-width`] ??
      boxSideValue(styles["border-width"], side),
    style:
      styles[`border-${side}-style`] ??
      boxSideValue(styles["border-style"], side),
    color:
      styles[`border-${side}-color`] ??
      boxSideValue(styles["border-color"], side),
  };
  const declared =
    shorthand !== undefined ||
    Object.values(longhands).some((value) => value !== undefined);
  return { ...parseBorderSide(shorthand, longhands), declared };
}

/**
 * The border that draws an `<hr>`'s line: the top border when it draws, else
 * a drawn bottom border, the common `border: 0; border-bottom: 1px solid #ccc`
 * email `<hr>`. With neither declared, the top reads as the browser's default
 * line.
 */
function hrBorder(styles: Record<string, string>) {
  const top = hrSide(styles, "top");
  if (top.declared && top.drawn) return top;
  const bottom = hrSide(styles, "bottom");
  return bottom.declared && bottom.drawn ? bottom : top;
}

/**
 * The line an `<hr>`'s background draws, the usual email `<hr>`
 * (`border: 0; height: 1px; background: #ccc`): its colour and `height`.
 * `undefined` when the background is unset or transparent, or the height is 0.
 */
function hrBackgroundLine(
  styles: Record<string, string>,
): { color: string; thickness: number } | undefined {
  const raw =
    styles["background-color"] ?? backgroundShorthandColor(styles.background);
  if (!raw || isTransparentColor(raw)) return undefined;
  const color = parseColor(raw);
  const thickness = parsePxValue(styles.height);
  return color && thickness > 0 ? { color, thickness } : undefined;
}

/** An element's top and bottom margins in px, from the shorthand and longhands. */
function verticalMargins(styles: Record<string, string>): {
  top: number;
  bottom: number;
} {
  const parts = (styles.margin ?? "").trim().split(/\s+/).filter(Boolean);
  const top = parts[0] ?? "";
  const bottom = parts.length >= 3 ? parts[2] : top;
  return {
    top: parsePxValue(styles["margin-top"] ?? top),
    bottom: parsePxValue(styles["margin-bottom"] ?? bottom),
  };
}

/**
 * The room an `<hr>` that draws nothing takes: its vertical margins and
 * padding, its `height` and the widths of transparent top and bottom borders,
 * never below 0 (negative margins pull content up; a spacer can't). CSS drops
 * a negative padding or height, so neither counts. `undefined` when a border
 * or its background draws a line. An `<hr>` with no border styles draws the
 * browser's default line.
 */
function undrawnHrHeight($el: Cheerio<Element>): number | undefined {
  const styles = getStyles($el);
  if (hrBorder(styles).drawn || hrBackgroundLine(styles)) return undefined;
  const margin = verticalMargins(styles);
  const padding = readPaddingFromStyles(styles);
  return Math.max(
    0,
    margin.top +
      padding.top +
      hrSide(styles, "top").width +
      Math.max(0, parsePxValue(styles.height)) +
      hrSide(styles, "bottom").width +
      padding.bottom +
      margin.bottom,
  );
}

/**
 * The report entry for an element that imports no block, or `undefined` when
 * it converts: an `<hr>` that draws nothing and takes no space, or an `<img>`
 * that CSS caps at zero width.
 */
export function skippedElementEntry(
  $el: Cheerio<Element>,
  $: CheerioAPI,
  room?: number,
): ImportReportEntry | undefined {
  const { $el: $target } = resolveWrappedBlock($el, $);
  // A link whose one image draws nothing imports nothing either: the walker
  // hands each image of a several-image link over as its own anchor.
  const $image =
    tagOf($target[0]) === "a" && isImageOnlyAnchor($target)
      ? $target.find("img")
      : $target;
  if (
    $image.length === 1 &&
    tagOf($image[0]) === "img" &&
    imageDrawsNothing(
      getStyles($image as Cheerio<Element>),
      room,
      $image.attr("width"),
    ) &&
    zeroWidthImageHeight($image as Cheerio<Element>) === 0
  ) {
    const cause = zeroWidthCause(
      getStyles($image as Cheerio<Element>),
      room,
      $image.attr("width"),
    )!;
    return {
      sourceTag: "img",
      templaticalBlockType: null,
      status: "skipped",
      note:
        cause === "max-width of zero"
          ? "The image's max-width of zero draws nothing."
          : `The image's ${cause} draws nothing in its column.`,
    };
  }
  if (tagOf($target[0]) !== "hr" || undrawnHrHeight($target) !== 0) {
    return undefined;
  }
  return {
    sourceTag: "hr",
    templaticalBlockType: null,
    status: "skipped",
    note: "The divider draws no line and takes no space.",
  };
}

/**
 * <hr> → Divider block, with a note for each thing the block does not keep.
 * The line is the top border, or the background when the border draws nothing.
 *
 * Templatical centres every divider, so a partial one the source places at
 * either side is reported. A full-width line has no placement to lose.
 */
function convertDivider(
  $el: Cheerio<Element>,
  room: number | undefined,
): { block: Block; notes: string[] } {
  const styles = getStyles($el);
  const border = hrBorder(styles);
  const background = border.drawn ? undefined : hrBackgroundLine(styles);
  const lineStyle =
    !background && (border.style === "dashed" || border.style === "dotted")
      ? border.style
      : "solid";

  const notes: string[] = [];
  const width = readDividerWidth($el, room, notes);
  const align = dividerAlign($el);
  if (width !== "full" && align !== "center") {
    notes.push(
      `The source aligns this divider ${align}; Templatical centres every divider.`,
    );
  }

  return {
    block: createDividerBlock({
      lineStyle: lineStyle as "solid" | "dashed" | "dotted",
      color: background?.color ?? (border.color || "#e5e7eb"),
      thickness: background?.thickness ?? (border.width || 1),
      width,
      styles: {
        padding: readPaddingFromStyles(styles),
      },
    }),
    notes,
  };
}

/**
 * Wraps the element's outerHTML in an HTML block (the lossless fallback).
 */
export function convertHtmlFallback(
  $el: Cheerio<Element>,
  $: CheerioAPI,
  note?: string,
): Block {
  const outer = $.html($el) ?? "";
  const content = note ? safeHtmlComment(note, outer) : outer;
  const styles = getStyles($el);

  return createHtmlBlock({
    content,
    styles: {
      padding: readPaddingFromStyles(styles),
    },
  });
}

/**
 * Decides whether a `<td>` / `<th>` carries nothing a reader would see: no
 * text once source whitespace and `&nbsp;` are collapsed, and no element that
 * renders on its own.
 *
 * Text alone is not the test. An image or a link carries no text and is
 * content all the same, so a cell holding one is never blank — reading it as
 * blank would make a picture-only column disappear.
 *
 * Lives here, with the other predicates both traversal modules consult,
 * because a spacer cell and a row's gutter cells are one fact read for two
 * purposes: `isSpacerCell` adds a stated height to it, and the section
 * builder reads a row's blank cells as chrome rather than as columns. A
 * second copy would let one cell be a spacer in one traversal and a column
 * in the other.
 */
export function isBlankCell($el: Cheerio<Element>): boolean {
  if (normalizeCellText($el.text() ?? "") !== "") return false;
  return $el.find("img, a, hr").length === 0;
}

/**
 * Decides whether a `<td>` looks like a vertical spacer: blank, and carrying
 * an explicit height.
 */
export function isSpacerCell($el: Cheerio<Element>): boolean {
  if (!isBlankCell($el)) return false;

  const styles = getStyles($el);
  const hasHeight =
    parsePxValue($el.attr("height")) > 0 ||
    parsePxValue(styles.height) > 0 ||
    parsePxValue(styles["line-height"]) > 0;
  return hasHeight;
}

/**
 * Collapses every run of whitespace — `&nbsp;` included — to one space and
 * trims. Source indentation and nested tags introduce whitespace that never
 * renders, so a text comparison has to normalise both sides.
 */
function normalizeCellText(value: string): string {
  return value.replace(/[\s\u00a0]+/g, " ").trim();
}

/**
 * Elements that paint without contributing text. A logo is one: the cell's
 * text equals the link's, and a text-only comparison then reads the link as
 * the whole cell. Wrappers (`div`, `p`, `span`, `table`, …) are absent, so
 * a sole CTA inside an otherwise empty wrapper still is the cell.
 */
const VISIBLE_REPLACED_SELECTOR =
  "img, hr, svg, picture, video, canvas, iframe, object, embed, audio, input, button";

const BUTTON_DROPPED_LABELS: Record<string, string> = {
  img: "An image",
  hr: "A divider",
  svg: "An SVG",
  picture: "A picture",
  video: "A video",
  canvas: "A canvas",
  iframe: "An iframe",
  object: "An object",
  embed: "An embed",
  audio: "An audio",
  input: "An input",
  button: "A button",
};

/** Name each kind of visible non-text content discarded from a button label. */
export function droppedButtonContentNotes(
  $anchor: Cheerio<Element>,
  $: CheerioAPI,
  room?: number,
): string[] {
  const kinds = new Set<string>();
  const stack = $anchor[0].children
    .map((node) => ({ node, hidden: false }))
    .reverse();
  while (stack.length > 0) {
    const { node, hidden } = stack.pop()!;
    if (!isTag(node)) continue;
    const $node = $(node) as unknown as Cheerio<Element>;
    const styles = getStyles($node);
    if (
      styles.display?.trim().toLowerCase() === "none" ||
      $node.attr("hidden") !== undefined
    )
      continue;
    const visibility = styles.visibility?.trim().toLowerCase();
    const invisible =
      visibility === "visible" ? false : visibility === "hidden" || hidden;
    if (
      !invisible &&
      Object.hasOwn(BUTTON_DROPPED_LABELS, node.name) &&
      !(
        node.name === "input" && $node.attr("type")?.toLowerCase() === "hidden"
      ) &&
      !(
        (node.name === "img" || node.name === "hr") &&
        skippedElementEntry($node, $, room)
      )
    )
      kinds.add(node.name);
    for (let index = node.children.length - 1; index >= 0; index--) {
      stack.push({ node: node.children[index]!, hidden: invisible });
    }
  }
  return [...kinds].map(
    (kind) => `${BUTTON_DROPPED_LABELS[kind]} inside the link is not carried.`,
  );
}

/** Whether `node` is `ancestor` or sits inside it. */
function containedBy(node: AnyNode, ancestor: AnyNode): boolean {
  let current: AnyNode | null = node;
  while (current) {
    if (current === ancestor) return true;
    current = current.parent ?? null;
  }
  return false;
}

/**
 * Whether the anchor *is* the cell rather than sitting inside its content.
 *
 * The hazard this guards: `buildCellButton` labels the button with the
 * anchor's text and drops every other node in the cell, so classifying a
 * sentence that merely contains a link as a button deletes the sentence. The
 * constraint is that a cell only reads as a button when the link is its
 * entire content — and `find("a")` matches at any depth, so an outer callout
 * cell wrapping a real CTA reaches the same test.
 *
 * Text is not the whole test. An `<img>` adds no text, so a logo beside a
 * styled link compares equal and the cell walk would keep only the button.
 * A replaced element outside the anchor is content; an empty wrapper is not.
 * An `<hr>` or `<img>` that the walk skips is not content, so it must not
 * block a whole-cell button.
 */
function isWholeCellAnchor(
  $el: Cheerio<Element>,
  $anchor: Cheerio<Element>,
  $: CheerioAPI,
  room?: number,
): boolean {
  if (normalizeCellText($el.text()) !== normalizeCellText($anchor.text())) {
    return false;
  }

  const anchor = $anchor[0];
  for (const node of $el.find(VISIBLE_REPLACED_SELECTOR).toArray()) {
    if (
      tagOf(node) === "hr" &&
      undrawnHrHeight($(node) as unknown as Cheerio<Element>) === 0
    ) {
      continue;
    }
    if (
      tagOf(node) === "img" &&
      skippedElementEntry($(node) as unknown as Cheerio<Element>, $, room) !==
        undefined
    ) {
      continue;
    }
    if (!containedBy(node, anchor)) return false;
  }
  return true;
}

/**
 * Decides whether a `<td>` is a button container — i.e. its entire content is
 * one `<a>`, styled as a button either on the anchor or on the cell.
 *
 * Both arms require the anchor to be the cell's whole content. The anchor's
 * own styling is the stronger signal that a link is *a button*, but it says
 * nothing about whether the link is *the cell*, and `find("a")` matches at
 * any depth — so a callout cell holding a paragraph plus a self-styled CTA
 * satisfies the anchor arm exactly as it does the cell arm.
 */
export function isButtonCell(
  $el: Cheerio<Element>,
  $: CheerioAPI,
  room?: number,
): { match: boolean; anchor?: Cheerio<Element> } {
  const anchors = $el.find("a");
  if (anchors.length !== 1) return { match: false };
  const anchor = $(anchors[0]);
  // An image-only `<a>` is `"" === ""` on the whole-cell text test, and a
  // button labelled from that empty text is the factory default — the image
  // is discarded. Mixed image-plus-text is the same loss of the image.
  if (isImageAnchor(anchor)) return { match: false };
  if (!isWholeCellAnchor($el, anchor, $, room)) return { match: false };

  if (looksLikeButton(getStyles(anchor))) return { match: true, anchor };
  // Cell-level styling (bg, padding) wrapping a plain anchor reads as a
  // button only when the anchor actually has an href. Without one, the
  // anchor is a decorative styled span and should fall through to the
  // text-conversion path; otherwise convertButton defaults href to "#"
  // and the import becomes a clickable button to nowhere.
  if (looksLikeButton(getStyles($el))) {
    const href = (anchor.attr("href") ?? "").trim();
    if (href !== "") {
      return { match: true, anchor };
    }
  }
  return { match: false };
}

/**
 * Converts a single content-bearing element (heading / paragraph / image /
 * anchor-as-button / divider) to a Templatical block.
 *
 * A container whose entire meaningful content is one block-level element is
 * unwrapped first, so the element inside is what gets mapped and named in the
 * report — see `resolveWrappedBlock`. Only a heading can come back from that,
 * which is why the heading branch is the only one taking the resolved styles:
 * for every other branch the resolved element is the one handed in, so its own
 * styles are what `styles` already holds.
 *
 * `room` is the width, in px, that a line in the element's column can span
 * before the element's own padding, when the caller knows it. A divider and an
 * image read it.
 *
 * Returns `null` for elements that do not contain any meaningful content
 * (the caller should skip them).
 */
export function convertElement(
  $el: Cheerio<Element>,
  $: CheerioAPI,
  room?: number,
): { block: Block; entry: ImportReportEntry } | null {
  const { $el: $target, styles } = resolveWrappedBlock($el, $);
  const tag = tagOf($target[0]);
  if (!tag) return null;

  if (HEADING_TAGS.has(tag)) {
    return {
      block: convertHeading($target, styles),
      entry: {
        sourceTag: tag,
        templaticalBlockType: "title",
        status: "converted",
      },
    };
  }

  if (tag === "img") {
    const height = zeroWidthImageHeight($target);
    const cause = zeroWidthCause(styles, room, $target.attr("width"));
    if (cause !== null && height > 0) {
      return zeroWidthImageSpacer(
        height,
        tag,
        cause,
        imageHasPaintedBorder(styles),
      );
    }
    const { block, notes } = convertImage($target, room);
    return { block, entry: imageEntry(tag, notes) };
  }

  if (tag === "a") {
    // Image-only is decided before looksLikeButton: an image-only anchor
    // carries no text, so a button built from it is labelled by the factory
    // default and discards the image entirely. This arm is one image.
    // `walkContentNodes` hands the caller one such anchor per image when the
    // source wraps several, so the room on this call sizes every one of
    // them. Called on the original anchor, only the first image comes back:
    // one block cannot keep the rest.
    if (isImageOnlyAnchor($target)) {
      return convertLinkedImage(
        $target,
        $($target.find("img")[0]) as unknown as Cheerio<Element>,
        room,
      );
    }
    if (looksLikeButton(styles)) {
      const { block, notes } = convertButton($target, $, room);
      return {
        block,
        entry: {
          sourceTag: tag,
          templaticalBlockType: "button",
          status: notes.length > 0 ? "approximated" : "converted",
          ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
        },
      };
    }
    // Plain anchor — wrap as paragraph.
    return {
      block: convertParagraph($target),
      entry: {
        sourceTag: tag,
        templaticalBlockType: "paragraph",
        status: "approximated",
        note: "Inline anchor wrapped in a paragraph block.",
      },
    };
  }

  if (tag === "hr") {
    const height = undrawnHrHeight($target);
    if (height !== undefined) {
      // A spacer renders no padding, so the <hr>'s spacing is all height.
      return {
        block: createSpacerBlock({
          height,
          styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
        }),
        entry: {
          sourceTag: tag,
          templaticalBlockType: "spacer",
          status: "converted",
          note: `The divider draws no line; imported as a ${height}px spacer.`,
        },
      };
    }
    const { block, notes } = convertDivider($target, room);
    return {
      block,
      entry: {
        sourceTag: tag,
        templaticalBlockType: "divider",
        status: notes.length > 0 ? "approximated" : "converted",
        ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
      },
    };
  }

  if (TEXT_TAGS.has(tag)) {
    if (!hasRenderedContent($target)) return null;
    return {
      block: convertParagraph($target),
      entry: {
        sourceTag: tag,
        templaticalBlockType: "paragraph",
        status: "converted",
      },
    };
  }

  // Unknown element — preserve as HTML.
  return {
    block: convertHtmlFallback(
      $target,
      $,
      `Unsupported element <${tag}>: preserved as raw HTML`,
    ),
    entry: {
      sourceTag: tag,
      templaticalBlockType: "html",
      status: "html-fallback",
      note: `Unknown element "${tag}" preserved as HTML block.`,
    },
  };
}
