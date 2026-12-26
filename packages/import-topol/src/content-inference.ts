import { findOpenTagEnd } from "@templatical/types/internal";
import type { HeadingLevel } from "@templatical/types";

export type InferredText =
  | { kind: "title"; level: HeadingLevel; inner: string; clampedFrom?: number }
  | { kind: "paragraph"; html: string };

/**
 * A single heading element wrapping the whole content, captured with its level
 * and inner markup. Anchored at both ends, so a fragment that ends on a
 * different tag does not match. The inner group is greedy, so two headings of
 * the same level still match and the first close sits inside that group. The
 * match is a title only when the inner HTML has no earlier real close of this
 * level: one heading with inline markup stays a title, and a sibling heading
 * stays a paragraph.
 */
const SOLE_HEADING = /^<h([1-6])(?:\s[^>]*)?>([\s\S]*)<\/h\1\s*>$/i;

const BLOCK_ROOT = /^<(p|h[1-6]|ul|ol|blockquote|div|table)\b/i;
const HEADING_CLOSE = /^<\/h([1-6])\s*>$/i;

/** Ignore comments and quoted attribute values while finding an earlier heading close. */
function hasEarlierHeadingClose(html: string, level: string): boolean {
  let cursor = 0;
  while (cursor < html.length) {
    const open = html.indexOf("<", cursor);
    if (open === -1) return false;
    if (html.startsWith("<!--", open)) {
      const end = html.indexOf("-->", open + 4);
      if (end === -1) return false;
      cursor = end + 3;
      continue;
    }
    const next = html.charCodeAt(open + 1);
    if (
      next !== 47 && // /
      next !== 33 && // !
      !(next >= 65 && next <= 90) &&
      !(next >= 97 && next <= 122)
    ) {
      cursor = open + 1;
      continue;
    }
    const end = findOpenTagEnd(html, open + 1);
    if (end === -1) return false;
    const close = HEADING_CLOSE.exec(html.slice(open, end + 1));
    if (close?.[1] === level) return true;
    cursor = end + 1;
  }
  return false;
}

/**
 * Resolve a Topol `content` string to a Title or a Paragraph.
 *
 * Topol has no menu or table construct, so this is a two-way choice — the MJML
 * importer needs four arms because `mj-text` is the output of four different
 * block renderers there. Paragraph is the terminal arm and always reachable,
 * so this function is total.
 */
export function inferTextBlock(content: string | undefined): InferredText {
  const trimmed = (content ?? "").trim();
  if (trimmed === "") return { kind: "paragraph", html: "<p></p>" };

  const heading = trimmed.match(SOLE_HEADING);
  // Same-level siblings end on the same tag, so the greedy match above
  // swallows both. The first close has to end the fragment.
  if (heading?.[1] && !hasEarlierHeadingClose(heading[2], heading[1])) {
    const source = Number(heading[1]);
    const level = Math.min(source, 4) as HeadingLevel;
    return {
      kind: "title",
      level,
      inner: heading[2].trim(),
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

/**
 * Named references Topol emits, plus a decimal (`&#38;`) or hex (`&#x26;`,
 * `&#X26;`) numeric reference. A code point that is not a Unicode scalar —
 * zero, a surrogate, or past U+10FFFF — stays literal text, because
 * `String.fromCodePoint` throws on those and would abort the import. One
 * pass, and only the names above: `&#38;lt;` becomes the text `&lt;`, and
 * `&copy;` is left as written.
 */
const TEXT_ENTITY =
  /&(?:amp|lt|gt|quot|#39|apos|nbsp|#[0-9]+|#[xX][0-9a-fA-F]+);/g;

function decodeTextEntity(match: string): string {
  const named = ENTITIES[match];
  if (named !== undefined) return named;
  const body = match.slice(1, -1);
  const hex = body[1] === "x" || body[1] === "X";
  const code = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
  if (code < 1 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff))
    return match;
  return String.fromCodePoint(code);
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
    i = tagEnd + 1;
  }
  return out;
}

/**
 * The visible text of a markup fragment, for a button label — `ButtonBlock.text`
 * is a plain string, so the markup Topol stores in `content` cannot travel.
 */
export function stripTags(html: string | undefined): string {
  if (!html) return "";
  const text = removeTags(html);
  const decoded = text.replace(TEXT_ENTITY, decodeTextEntity);
  return decoded.replace(/\s+/g, " ").trim();
}
