import type { CheerioAPI } from "cheerio";
import { serializeStyleAttribute, splitTopLevel } from "./style-parser";

interface CssRule {
  selectors: string[];
  declarations: Record<string, string>;
  important?: Record<string, true>;
  lineDecoration?: { value: string; important: boolean };
}

/**
 * Strips all CSS comments. Handles nested-looking content safely.
 */
function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/**
 * Strips at-rule blocks (@media, @font-face, @keyframes, @supports, etc.)
 * and their nested content. Leaves top-level rules in place.
 *
 * Email HTML rarely benefits from @media (we render at one viewport),
 * and resolving it onto elements would not be visually faithful anyway.
 */
function stripAtRules(css: string): string {
  const kept: string[] = [];
  let i = 0;
  let start = 0;
  let depth = 0;
  let quote = "";
  let escaped = false;
  let boundary = true;
  while (i < css.length) {
    const char = css[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      i++;
      continue;
    }
    if (char === "\\") {
      boundary = false;
      i += 2;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      boundary = false;
      i++;
      continue;
    }
    // CDO/CDC are ignored at stylesheet level, including at a rule boundary.
    // Remove them without changing boundary, so the next @media is still seen.
    if (depth === 0) {
      const tokenLength = css.startsWith("<!--", i)
        ? 4
        : css.startsWith("-->", i)
          ? 3
          : 0;
      if (tokenLength) {
        kept.push(css.slice(start, i));
        i += tokenLength;
        start = i;
        continue;
      }
    }
    if (depth === 0 && boundary && char === "@") {
      kept.push(css.slice(start, i));
      i = skipAtRule(css, i);
      start = i;
      boundary = true;
      continue;
    }
    if (char === "{") depth++;
    else if (char === "}") {
      depth = Math.max(0, depth - 1);
      if (depth === 0) boundary = true;
    } else if (depth === 0 && char === ";") boundary = true;
    else if (depth === 0 && !/\s/.test(char)) boundary = false;
    i++;
  }
  kept.push(css.slice(start));
  return kept.join("");
}

/** Advance over one top-level at-rule, including its nested block if present. */
function skipAtRule(css: string, start: number): number {
  let quote = "";
  let escaped = false;
  let parens = 0;
  let braces = 0;
  for (let i = start + 1; i < css.length; i++) {
    const char = css[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === "\\") {
      i++;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "(") parens++;
    else if (char === ")") parens = Math.max(0, parens - 1);
    else if (parens === 0 && char === "{") braces++;
    else if (parens === 0 && char === "}") {
      braces--;
      if (braces === 0) return i + 1;
    } else if (parens === 0 && braces === 0 && char === ";") return i + 1;
  }
  return css.length;
}

/**
 * Parses a CSS declarations block (`color: red; font-size: 14px`) into
 * a flat record. `!important` priority is kept separately. A semicolon inside
 * quotes or parentheses — `url(data:image/png;base64,…)` — belongs to its value.
 */
function parseDeclarations(text: string): {
  declarations: Record<string, string>;
  important: Record<string, true>;
  lineDecoration?: { value: string; important: boolean };
} {
  const declarations: Record<string, string> = {};
  const important: Record<string, true> = {};
  let lineDecoration: { value: string; important: boolean } | undefined;
  for (const decl of splitTopLevel(text, ";")) {
    const idx = decl.indexOf(":");
    if (idx === -1) continue;
    const key = decl.slice(0, idx).trim().toLowerCase();
    const raw = decl.slice(idx + 1).trim();
    const isImportant = /!\s*important\s*$/i.test(raw);
    const value = isImportant
      ? raw.replace(/!\s*important\s*$/i, "").trim()
      : raw;
    if (!key || !value || (important[key] && !isImportant)) continue;
    declarations[key] = value;
    if (isImportant) important[key] = true;
    if (
      (key === "text-decoration" || key === "text-decoration-line") &&
      (!lineDecoration?.important || isImportant)
    ) {
      lineDecoration = { value, important: isImportant };
    }
  }
  return { declarations, important, lineDecoration };
}

/**
 * A selector is "supported" by cheerio's matcher if it has no pseudo-classes
 * or pseudo-elements. Resolving e.g. `a:hover` onto an inline style would be
 * wrong (it would always apply), so we skip such rules entirely.
 */
function isSupportedSelector(selector: string): boolean {
  if (!selector) return false;
  if (selector.includes(":")) return false;
  if (selector.includes("@")) return false;
  return true;
}

/**
 * Parses the full content of one or more `<style>` tags into a list of rules.
 * Skips at-rules and selectors with pseudo-classes.
 */
export function parseStyleSheet(css: string): CssRule[] {
  const rules: CssRule[] = [];
  const cleaned = stripAtRules(stripComments(css));

  // Walk brace-delimited blocks once, including malformed fragments.
  let cursor = 0;
  while (cursor < cleaned.length) {
    while (
      cursor < cleaned.length &&
      (cleaned[cursor] === "{" || cleaned[cursor] === "}")
    )
      cursor++;
    const selectorStart = cursor;
    while (
      cursor < cleaned.length &&
      cleaned[cursor] !== "{" &&
      cleaned[cursor] !== "}"
    )
      cursor++;
    if (cursor === cleaned.length) break;
    if (cleaned[cursor] !== "{") continue;
    let selectorPart = cleaned.slice(selectorStart, cursor).trim();
    let declarationStart = ++cursor;
    while (cursor < cleaned.length) {
      while (
        cursor < cleaned.length &&
        cleaned[cursor] !== "{" &&
        cleaned[cursor] !== "}"
      )
        cursor++;
      if (cleaned[cursor] !== "{") break;
      selectorPart = cleaned.slice(declarationStart, cursor).trim();
      declarationStart = ++cursor;
    }
    if (cursor === cleaned.length) break;
    const declarationPart = cleaned.slice(declarationStart, cursor++);
    if (!selectorPart) continue;

    const selectors = selectorPart
      .split(",")
      .map((s) => s.trim())
      .filter(isSupportedSelector);
    if (selectors.length === 0) continue;

    const { declarations, important, lineDecoration } =
      parseDeclarations(declarationPart);
    if (Object.keys(declarations).length === 0) continue;

    rules.push(
      Object.keys(important).length
        ? {
            selectors,
            declarations,
            important,
            ...(lineDecoration ? { lineDecoration } : {}),
          }
        : {
            selectors,
            declarations,
            ...(lineDecoration ? { lineDecoration } : {}),
          },
    );
  }

  return rules;
}

/**
 * Whether the document underlines its links, from a `<style>` rule whose
 * selector is a bare `a`, or `undefined` when no such rule sets
 * `text-decoration`.
 *
 * Only a rule that reaches every link states the document's default: a
 * pseudo-class, a scoped selector and an `@media` rule each cover some links
 * some of the time. A later rule wins, as in the cascade. Read it before
 * `resolveCssStyles`, which removes the `<style>` tags.
 */
export function readLinkUnderline($: CheerioAPI): boolean | undefined {
  let underline: boolean | undefined;
  let important = false;
  $("style").each((_, el) => {
    for (const rule of parseStyleSheet($(el).text())) {
      if (!rule.selectors.some((selector) => selector.toLowerCase() === "a"))
        continue;
      const decoration = rule.lineDecoration;
      if (!decoration) continue;
      const priority = decoration.important;
      if (important && !priority) continue;
      underline = /\bunderline\b/i.test(decoration.value);
      important = priority;
    }
  });
  return underline;
}

/**
 * Reads all `<style>` tags from the document, parses them into rules,
 * applies each rule's declarations to matching elements (merging with
 * existing inline `style=""` attributes by cascade priority), and removes
 * the `<style>` tags from the document.
 *
 * Stylesheet declarations compare importance, selector specificity, then
 * source order. Inline declarations beat stylesheet ones at equal importance.
 */
type Specificity = [number, number, number];

function isCssIdentChar(char: string): boolean {
  return /[\w-]/.test(char);
}

function isHexDigit(char: string): boolean {
  return /[0-9a-fA-F]/.test(char);
}

function isCssWhitespace(char: string): boolean {
  return (
    char === " " ||
    char === "\t" ||
    char === "\n" ||
    char === "\r" ||
    char === "\f"
  );
}

/**
 * Advance past one CSS identifier escape at `index`, which is a backslash.
 * A hex escape consumes one to six digits and its optional whitespace
 * terminator, including a CRLF pair as one terminator. Any other escape
 * consumes the next character except a newline, which stays in place.
 */
function consumeIdentEscape(selector: string, index: number): number {
  let i = index + 1;
  if (i >= selector.length) return i;
  const hexStart = i;
  while (i - hexStart < 6 && i < selector.length && isHexDigit(selector[i])) {
    i += 1;
  }
  if (i > hexStart) {
    if (selector.startsWith("\r\n", i)) return i + 2;
    if (i < selector.length && isCssWhitespace(selector[i])) return i + 1;
    return i;
  }
  const next = selector[i];
  if (next === "\n" || next === "\r" || next === "\f") return i;
  return i + 1;
}

function consumeIdent(selector: string, index: number): number {
  let i = index;
  while (i < selector.length) {
    if (selector[i] === "\\") {
      i = consumeIdentEscape(selector, i);
      continue;
    }
    if (isCssIdentChar(selector[i])) {
      i += 1;
      continue;
    }
    break;
  }
  return i;
}

/** Count ID, class/attribute and type selectors in a supported selector. */
function selectorSpecificity(selector: string): Specificity {
  const score: Specificity = [0, 0, 0];
  let typePosition = true;
  for (let i = 0; i < selector.length;) {
    const char = selector[i];
    if (/\s|[>+~]/.test(char)) {
      typePosition = true;
      i++;
      continue;
    }
    if (char === "[") {
      score[1]++;
      i++;
      let quote = "";
      while (i < selector.length) {
        const inner = selector[i++];
        if (inner === "\\") i++;
        else if (quote && inner === quote) quote = "";
        else if (!quote && (inner === '"' || inner === "'")) quote = inner;
        else if (!quote && inner === "]") break;
      }
      typePosition = false;
      continue;
    }
    if (char === "#" || char === ".") {
      score[char === "#" ? 0 : 1]++;
      typePosition = false;
      i++;
    } else if (char === "*") {
      typePosition = false;
      i++;
    } else {
      if (typePosition) score[2]++;
      typePosition = false;
      if (char !== "\\" && !isCssIdentChar(char)) i++;
    }
    i = consumeIdent(selector, i);
  }
  return score;
}

function compareSpecificity(a: Specificity, b: Specificity): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

interface ResolvedDeclaration {
  value: string;
  important: boolean;
  specificity: Specificity;
}

export function resolveCssStyles($: CheerioAPI): void {
  const styleTags = $("style");
  if (styleTags.length === 0) return;

  const allRules: CssRule[] = [];
  styleTags.each((_, el) => {
    const css = $(el).text();
    if (css) allRules.push(...parseStyleSheet(css));
  });

  // First pass: capture each element's original inline styles, so we can
  // distinguish "author wrote this inline" from "we just resolved a rule into it".
  const inlineByEl = new WeakMap<
    object,
    ReturnType<typeof parseDeclarations>
  >();
  $("[style]").each((_, el) => {
    inlineByEl.set(el as object, parseDeclarations($(el).attr("style")!));
  });

  // Second pass: later declarations win only at equal priority and specificity.
  const resolvedByEl = new WeakMap<
    object,
    Record<string, ResolvedDeclaration>
  >();

  for (const rule of allRules) {
    for (const selector of rule.selectors) {
      const specificity = selectorSpecificity(selector);
      let matched: ReturnType<CheerioAPI>;
      try {
        matched = $(selector);
      } catch {
        // cheerio threw on an exotic selector — skip the rule.
        continue;
      }
      matched.each((_, el) => {
        const key = el as object;
        const current = resolvedByEl.get(key) ?? {};
        for (const [k, v] of Object.entries(rule.declarations)) {
          const important = Boolean(rule.important?.[k]);
          const previous = current[k];
          if (
            previous &&
            ((previous.important && !important) ||
              (previous.important === important &&
                compareSpecificity(previous.specificity, specificity) > 0))
          )
            continue;
          current[k] = { value: v, important, specificity };
        }
        resolvedByEl.set(key, current);
      });
    }
  }

  // Third pass: inline wins at equal priority; serialize values without markers.
  $("*").each((_, el) => {
    const key = el as object;
    const resolved = resolvedByEl.get(key);
    if (!resolved) return;
    const inline = inlineByEl.get(key);
    const merged: Record<string, string> = {};
    for (const [k, declaration] of Object.entries(resolved)) {
      merged[k] = declaration.value;
    }
    for (const [k, v] of Object.entries(inline?.declarations ?? {})) {
      if (resolved[k]?.important && !inline?.important[k]) continue;
      merged[k] = v;
    }
    $(el).attr("style", serializeStyleAttribute(merged));
  });

  styleTags.remove();
}
