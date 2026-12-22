import { findOpenTagEnd } from "@templatical/types/internal";
import type { HeadingLevel } from "@templatical/types";

export type InferredText =
  | { kind: "title"; level: HeadingLevel; inner: string; clampedFrom?: number }
  | { kind: "paragraph"; html: string };

const BLOCK_ROOT = /^<(p|h[1-6]|ul|ol|blockquote|div|table)\b/i;

/**
 * A heading that is the whole fragment. The first closing tag of its level
 * has to finish the string, so a second block — including another heading of
 * the same level — stays a paragraph. Inline markup inside the heading stays.
 */
function soleHeading(html: string): { source: number; inner: string } | null {
  const open = /^<h([1-6])\b/i.exec(html);
  if (open === null) return null;
  const source = Number(open[1]);
  const tagEnd = findOpenTagEnd(html, open[0].length);
  if (tagEnd < 0) return null;
  const close = findClosingHeading(html, tagEnd + 1, source);
  if (close === null) return null;
  if (html.slice(close.end).trim() !== "") return null;
  return { source, inner: html.slice(tagEnd + 1, close.start).trim() };
}

/**
 * The first `</hN>` of `level` after `from`, found by walking real tags in the
 * original string: an opening tag is skipped with its quoted attributes (so
 * `title="</h1>"` doesn't count), and a comment as a whole. Matching the tag
 * name in place, ASCII case-insensitively, keeps offsets right where
 * lowercasing the string would change its length (`İ`).
 */
function findClosingHeading(
  html: string,
  from: number,
  level: number,
): { start: number; end: number } | null {
  const closing = /<\/h([1-6])\s*>/iy;
  let i = html.indexOf("<", from);
  while (i >= 0) {
    if (html.startsWith("<!--", i)) {
      const end = html.indexOf("-->", i + 4);
      if (end < 0) return null;
      i = html.indexOf("<", end + 3);
      continue;
    }
    closing.lastIndex = i;
    const match = closing.exec(html);
    if (match) {
      if (Number(match[1]) === level) {
        return { start: i, end: i + match[0].length };
      }
      i = html.indexOf("<", i + match[0].length);
      continue;
    }
    if (/[a-z]/i.test(html[i + 1] ?? "")) {
      const end = findOpenTagEnd(html, i + 1);
      if (end < 0) return null;
      i = html.indexOf("<", end + 1);
      continue;
    }
    i = html.indexOf("<", i + 1);
  }
  return null;
}

/**
 * Resolve a Chamaileon `attrs.text` string to a Title or a Paragraph.
 *
 * Chamaileon has no menu or table construct for this arm, so this is a two-way
 * choice — the MJML importer needs four arms because `mj-text` is the output
 * of four different block renderers there. Paragraph is the terminal arm and
 * always reachable, so this function is total.
 */
export function inferTextBlock(content: string | undefined): InferredText {
  const trimmed = (content ?? "").trim();
  if (trimmed === "") return { kind: "paragraph", html: "<p></p>" };

  const heading = soleHeading(trimmed);
  if (heading) {
    const source = heading.source;
    const level = Math.min(source, 4) as HeadingLevel;
    return {
      kind: "title",
      level,
      inner: heading.inner,
      ...(source > 4 ? { clampedFrom: source } : {}),
    };
  }

  return {
    kind: "paragraph",
    html: BLOCK_ROOT.test(trimmed) ? trimmed : `<p>${trimmed}</p>`,
  };
}

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
};

/** Line-break and block tags. One of these is a word boundary; an inline tag is not. */
const BREAK_TAGS = new Set([
  "br",
  "p",
  "div",
  "blockquote",
  "li",
  "ul",
  "ol",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "table",
  "thead",
  "tbody",
  "tr",
  "td",
  "th",
]);

function isNameChar(char: string): boolean {
  const code = char.charCodeAt(0);
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57)
  );
}

function isBreakTag(html: string, open: number, tagEnd: number): boolean {
  let i = open + 1;
  if (html[i] === "/") i += 1;
  const start = i;
  while (i < tagEnd && isNameChar(html.charAt(i))) i += 1;
  return BREAK_TAGS.has(html.slice(start, i).toLowerCase());
}

/**
 * Remove every `<tag>` from `html`, keeping the text between them.
 *
 * A single-pass linear scan rather than `/<[^>]*>/g`: that regex is
 * polynomial over input with many `<` starts and no closing `>`, since
 * `[^>]*` backtracks at every one of them — `"<".repeat(n)` is quadratic in
 * `n`. `findOpenTagEnd` (from `@templatical/types`) resolves each `<` with a
 * bounded, quote-aware forward scan instead, so the walk stays O(n): every
 * character is visited at most once by `indexOf` and once by
 * `findOpenTagEnd`, because the cursor only moves forward and an
 * unterminated tag ends the walk rather than retrying from inside it. On
 * that unterminated case the remainder of the string — the dangling `<`
 * included — is emitted as-is, matching what `/<[^>]*>/g` does with
 * malformed markup: it can never complete a match without a `>`, so the
 * text is left untouched from that point on.
 *
 * A line break or a block tag becomes a space. The caller collapses
 * whitespace afterwards, so `Buy<br>now` and `<p>Buy</p><p>now</p>` stay two
 * words. An inline tag is not a boundary: `Buy<strong>now</strong>` stays
 * one word.
 */
function removeTags(html: string): string {
  let out = "";
  let i = 0;
  while (i < html.length) {
    const open = html.indexOf("<", i);
    if (open === -1) {
      out += html.substring(i);
      break;
    }
    out += html.substring(i, open);
    const tagEnd = findOpenTagEnd(html, open + 1);
    if (tagEnd === -1) {
      out += html.substring(open);
      break;
    }
    if (isBreakTag(html, open, tagEnd)) out += " ";
    i = tagEnd + 1;
  }
  return out;
}

/**
 * The visible text of a markup fragment, for a button label — `ButtonBlock.text`
 * is a plain string, so the markup Chamaileon stores in `attrs.text` cannot
 * travel.
 */
export function stripTags(html: string | undefined): string {
  if (!html) return "";
  const text = removeTags(html);
  const decoded = text.replace(
    /&(?:amp|lt|gt|quot|#39|apos|nbsp);/g,
    (m) => ENTITIES[m] ?? m,
  );
  return decoded.replace(/\s+/g, " ").trim();
}
