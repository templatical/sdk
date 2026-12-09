import { findOpenTagEnd, getTagAttrValue } from "./html-scan";
import { isSafeHtmlUrl } from "./url-policy";

/** Inline elements a table cell keeps, with the attributes each keeps. */
const INLINE_TAGS: Readonly<Record<string, readonly string[]>> = {
  strong: [],
  b: [],
  em: [],
  i: [],
  u: [],
  s: [],
  sub: [],
  sup: [],
  mark: ["style", "data-color"],
  a: ["href", "target", "rel", "title", "style"],
  span: ["style", "data-merge-tag", "data-logic-merge-tag", "data-label"],
};

/** Elements written under another name in a cell. */
const ALIASES: Readonly<Record<string, string>> = {
  strike: "s",
  del: "s",
};

/** Elements whose end is a line in a cell: the cell has no paragraphs. */
const BLOCK_TAGS = new Set([
  "p",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "li",
  "blockquote",
  "pre",
  "tr",
  "td",
  "th",
  "dt",
  "dd",
]);

/** Elements dropped with everything inside them. */
const DROPPED_WITH_CONTENT = new Set([
  "script",
  "style",
  "template",
  "noscript",
  "iframe",
  "object",
  "title",
  "head",
]);

export interface TableCellHtml {
  /** Inline HTML a table cell can hold. */
  html: string;
  /**
   * True when markup a cell can't hold was dropped, styling it can't carry was
   * dropped, or block elements were turned into line breaks. Unwrapping a
   * single unstyled block around the cell is not.
   */
  flattened: boolean;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Delimiters of merge-tag and logic tokens, whose text a `<` can't open a tag in. */
const TOKEN_DELIMITERS: readonly (readonly [string, string])[] = [
  ["{{", "}}"],
  ["{%", "%}"],
  ["{#", "#}"],
];

/**
 * The `[start, end)` spans of closed tokens, in order. A `<` inside one that
 * no `>` closes before the token ends, as in `{% if a<b %}`, is text a
 * send-time engine reads, never a tag. One that a `>` does close inside the
 * token is read as a tag and filtered, even in `{% if a<b and c>d %}`: markup
 * is never let through on a guess. Comparisons written with spaces (`a < b`)
 * stay text.
 */
function tokenSpans(html: string): [number, number][] {
  const spans: [number, number][] = [];
  /** Kinds that can still open a closed token later in the input. */
  const closable = TOKEN_DELIMITERS.map(() => true);
  const next = TOKEN_DELIMITERS.map(() => -2);
  let at = 0;
  while (at < html.length) {
    let best = -1;
    let kind = -1;
    TOKEN_DELIMITERS.forEach(([opener], k) => {
      if (!closable[k]) return;
      if (next[k] < at) next[k] = html.indexOf(opener, at);
      // No opener of this kind is left, so it is never searched again.
      if (next[k] === -1) {
        closable[k] = false;
        return;
      }
      if (best === -1 || next[k] < best) {
        best = next[k];
        kind = k;
      }
    });
    if (kind === -1) break;
    const close = html.indexOf(TOKEN_DELIMITERS[kind][1], best + 2);
    if (close === -1) {
      // No closer after this opener means none after any later one either.
      closable[kind] = false;
      continue;
    }
    spans.push([best, close + 2]);
    at = close + 2;
  }
  return spans;
}

/** Attribute names an HTML parser would act on in a tag read out of a token. */
const RISKY_ATTRIBUTE =
  /^(?:on|href|src|style|action|formaction|background|poster|xlink|data)/;

/** Whether `lower` has a risky attribute name starting at `at`, after a separator. */
function startsRiskyAttribute(lower: string, at: number): number {
  const before = lower[at - 1];
  if (
    before !== " " &&
    before !== "\t" &&
    before !== "\n" &&
    before !== "\r" &&
    before !== "\f" &&
    before !== "/" &&
    before !== '"' &&
    before !== "'"
  ) {
    return 0;
  }
  return RISKY_ATTRIBUTE.test(lower.slice(at, at + 10)) ? 1 : 0;
}

function hasStyle(attrs: string): boolean {
  return (getTagAttrValue(attrs, "style") ?? "").trim() !== "";
}

function tagNameAt(html: string, from: number): { name: string; end: number } {
  let end = from;
  while (end < html.length && /[A-Za-z0-9-]/.test(html[end])) end++;
  return { name: html.slice(from, end).toLowerCase(), end };
}

/**
 * Turn source HTML into what a table cell holds: inline markup only. Bold,
 * italic, underline, strike, sub- and superscript, highlights, links, styled
 * spans and merge-tag spans keep their allowed attributes. Block elements
 * (paragraphs, headings, list items) become line breaks between their text,
 * and any other element is dropped, its text kept; scripts, styles and the
 * like go with their content. Text is kept as written, a `<` that starts no
 * tag included; a tag left open at the end of the input becomes text.
 *
 * For importers, whose source cells carry whatever their editor wrote.
 */
export function toTableCellHtml(html: string): TableCellHtml {
  // ASCII only, so every offset in `lower` is the same offset in `html`.
  const lower = html.replace(/[A-Z]+/g, (run) => run.toLowerCase());
  let out = "";
  let flattened = false;
  const open: string[] = [];
  /** How many of each tag are open, so an unmatched close costs nothing. */
  const openCount = new Map<string, number>();
  const pop = (): string => {
    const tag = open.pop()!;
    openCount.set(tag, openCount.get(tag)! - 1);
    return tag;
  };
  /** A line break is owed before the next text, once some text has been written. */
  let pendingBreak = false;
  /** Whether text or a line break has been written, not only empty markup. */
  let hasContent = false;
  /** A `<` kept as text is last in `out`, and the next write must not open a tag with it. */
  let bareLt = false;
  const tokens = tokenSpans(html);
  /** The index of the next `>` at or after each position, or -1. */
  const nextGt = new Int32Array(html.length + 1).fill(-1);
  for (let at = html.length - 1; at >= 0; at--) {
    nextGt[at] = html[at] === ">" ? at : nextGt[at + 1];
  }
  /** Where `out` holds a `<` kept raw inside a token, checked once `out` is done. */
  const tokenLts: number[] = [];
  let token = 0;
  let i = 0;

  /** `content` is false for an opening tag, which is not text by itself. */
  const write = (part: string, content = true): void => {
    if (bareLt && !(pendingBreak && hasContent) && /^[A-Za-z/!?]/.test(part)) {
      // A dropped element sat between the `<` and this text; together they
      // would read as a tag.
      out = out.slice(0, -1) + "&lt;";
    }
    bareLt = false;
    if (pendingBreak && hasContent) {
      out += "<br>";
      flattened = true;
    }
    pendingBreak = false;
    if (content) hasContent = true;
    out += part;
  };

  while (i < html.length) {
    const lt = html.indexOf("<", i);
    while (token < tokens.length && tokens[token][1] <= lt) token++;
    const tokenEnd =
      lt !== -1 && token < tokens.length && tokens[token][0] < lt
        ? tokens[token][1]
        : -1;
    const text = lt === -1 ? html.slice(i) : html.slice(i, lt);
    if (text !== "") {
      // Whitespace between block elements is source formatting, not content.
      if (!(pendingBreak && text.trim() === "")) write(text);
    }
    if (lt === -1) break;

    if (html.startsWith("<!--", lt)) {
      const close = html.indexOf("-->", lt + 4);
      i = close === -1 ? html.length : close + 3;
      continue;
    }

    const closing = html[lt + 1] === "/";
    const { name, end: nameEnd } = tagNameAt(html, lt + (closing ? 2 : 1));
    // Inside a token, a `<` with no `>` before the token ends is text a
    // send-time engine reads (`{% if a<b %}`). A tag that does end inside the
    // token goes through the same checks as any other.
    if (
      tokenEnd !== -1 &&
      (nextGt[nameEnd] === -1 || nextGt[nameEnd] >= tokenEnd)
    ) {
      // An HTML parser reads a tag up to the next `>`, past the token's end,
      // and in the emitted HTML, not this source: dropped elements take their
      // `>` with them. So a `<` before a letter is checked against `out` once
      // it is complete. A `<` before a non-letter opens no tag, and a closing
      // tag carries nothing live.
      write("<");
      if (/^[a-z]/.test(name) && !closing) tokenLts.push(out.length - 1);
      i = lt + 1;
      continue;
    }
    // A `<` that starts no tag is text, kept as written as in a paragraph:
    // a token such as `{% if a < b %}` must reach a send-time engine intact.
    if (name === "" || !/^[a-z]/.test(name)) {
      write("<");
      bareLt = true;
      i = lt + 1;
      continue;
    }
    const tagEnd = findOpenTagEnd(html, nameEnd);
    if (tagEnd === -1) {
      // No tag closes after this point, so the rest is text.
      write(html.slice(lt).replace(/</g, "&lt;"));
      break;
    }
    i = tagEnd + 1;

    if (DROPPED_WITH_CONTENT.has(name)) {
      flattened = true;
      if (!closing) {
        const closeAt = lower.indexOf(`</${name}`, i);
        const closeEnd =
          closeAt === -1 ? -1 : findOpenTagEnd(html, closeAt + name.length + 2);
        i = closeEnd === -1 ? html.length : closeEnd + 1;
      }
      continue;
    }

    if (name === "br") {
      write("<br>");
      continue;
    }

    // A block's edge is a line between text; one block around the whole
    // cell loses nothing.
    if (BLOCK_TAGS.has(name)) {
      if (!closing && hasStyle(html.slice(nameEnd, tagEnd))) flattened = true;
      pendingBreak = true;
      continue;
    }

    const tag = ALIASES[name] ?? name;
    const allowed = INLINE_TAGS[tag];
    if (!allowed) {
      flattened = true;
      continue;
    }
    if (ALIASES[name]) flattened = true;

    if (closing) {
      if (!openCount.get(tag)) continue;
      // Close what opened inside it too, so the result stays balanced. Each
      // pop is paid for by the open that pushed it.
      let closed: string;
      do {
        closed = pop();
        out += `</${closed}>`;
        // A kept `<` before a closing tag is followed by `<`, which opens nothing.
        bareLt = false;
      } while (closed !== tag);
      continue;
    }

    const attrs = html.slice(nameEnd, tagEnd);
    // Styling a cell element can't carry (a colour on `<b>`) is a loss too.
    if (!allowed.includes("style") && hasStyle(attrs)) flattened = true;
    let kept = "";
    for (const attr of allowed) {
      const value = getTagAttrValue(attrs, attr);
      if (value === null) continue;
      if (attr === "href" && !isSafeHtmlUrl(value, "href")) {
        flattened = true;
        continue;
      }
      kept += ` ${attr}="${escapeAttr(value)}"`;
    }
    if (html[tagEnd - 1] === "/") {
      flattened = true;
      continue;
    }
    write(`<${tag}${kept}>`, false);
    open.push(tag);
    openCount.set(tag, (openCount.get(tag) ?? 0) + 1);
  }

  while (open.length > 0) out += `</${pop()}>`;
  if (tokenLts.length === 0) return { html: out, flattened };
  const checked = escapeRiskyTokenLts(out, tokenLts);
  return {
    html: checked.html,
    flattened: flattened || checked.html !== out,
  };
}

/**
 * Escape each kept token `<` whose tag, as an HTML parser reads `html`, would
 * be live: an element a cell doesn't keep, or one with an event handler, a
 * URL, a style or a quoted value (a quote can move where the tag ends). The
 * tag runs to the next `>`, or to the end, where the renderer's `</td>`
 * closes it. One backward pass, so it stays linear.
 */
function escapeRiskyTokenLts(
  html: string,
  positions: readonly number[],
): { html: string } {
  const lower = html.replace(/[A-Z]+/g, (run) => run.toLowerCase());
  const riskyAhead = new Uint8Array(html.length + 1);
  const quoteAhead = new Uint8Array(html.length + 1);
  for (let at = html.length - 1; at >= 0; at--) {
    const char = html[at];
    riskyAhead[at] =
      char === ">"
        ? 0
        : startsRiskyAttribute(lower, at) || riskyAhead[at + 1]
          ? 1
          : 0;
    quoteAhead[at] =
      char === ">"
        ? 0
        : char === '"' || char === "'" || quoteAhead[at + 1]
          ? 1
          : 0;
  }
  let result = "";
  let from = 0;
  for (const position of positions) {
    const { name, end } = tagNameAt(html, position + 1);
    const harmless =
      (INLINE_TAGS[name] !== undefined || BLOCK_TAGS.has(name)) &&
      !riskyAhead[end] &&
      !quoteAhead[end];
    if (harmless) continue;
    result += html.slice(from, position) + "&lt;";
    from = position + 1;
  }
  return { html: result + html.slice(from) };
}
