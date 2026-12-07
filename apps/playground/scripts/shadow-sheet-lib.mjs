/**
 * Checks for the stylesheet the playground build inlines as
 * `virtual:editor-css`, the sheet every shadow-mounted editor adopts. The
 * playground compiles the editor from source, so its own CSS can end up in
 * that sheet; `ownedRoots` in `vite.config.ts` keeps it out. These checks fail
 * when it gets back in. Used by `verify-shadow-sheet.mjs`.
 */

import { parseAst } from "vite";

/**
 * Only the inlined editor stylesheet holds this selector, so it marks the
 * chunk carrying it. Kept in the minified form the build emits.
 */
export const EDITOR_CSS_MARKER = ".tpl-text-editable .tiptap p{";

/**
 * Tailwind preflight rules that change what the canvas renders, matched in
 * minified and source form. The `*` rule needs `box-sizing` so Tailwind's
 * `@layer properties` fallbacks, which share its selector, don't match.
 */
const HOST_RULES = [
  {
    name: "preflight heading reset (titles render at 400)",
    pattern:
      /h1\s*,\s*h2\s*,\s*h3\s*,\s*h4\s*,\s*h5\s*,\s*h6\s*\{[^}]*font-weight:\s*inherit/,
  },
  {
    name: "preflight list reset (lists lose their markers)",
    pattern: /ol\s*,\s*ul\s*,\s*menu\s*\{[^}]*list-style:\s*none/,
  },
  {
    name: "preflight box reset (border-box and zero margins everywhere)",
    pattern:
      /\*\s*,\s*::?(?:after|before)\s*,\s*::?(?:after|before)\s*,\s*::backdrop[^{]*\{[^}]*box-sizing:\s*border-box/,
  },
  {
    name: "playground class selector (.pg-*)",
    pattern: /\.pg-[a-z]/,
  },
];

/** The host rules found in `css`, by name; empty when the sheet is clean. */
export function findHostRules(css) {
  return HOST_RULES.filter(({ pattern }) => pattern.test(css)).map(
    ({ name }) => name,
  );
}

/**
 * The string literals in a built chunk that hold the editor stylesheet. The
 * chunk carrying it also holds other code, whose strings (a `.pg-*` selector
 * in a `querySelector`) say nothing about the adopted sheet.
 */
export function stylesheetLiterals(code) {
  const found = [];
  const visit = (node) => {
    if (Array.isArray(node)) {
      for (const child of node) visit(child);
      return;
    }
    if (!node || typeof node !== "object") return;
    if (node.type === "Literal" && typeof node.value === "string") {
      if (node.value.includes(EDITOR_CSS_MARKER)) found.push(node.value);
      return;
    }
    if (node.type === "TemplateElement") {
      const text = node.value.cooked ?? node.value.raw;
      if (text.includes(EDITOR_CSS_MARKER)) found.push(text);
      return;
    }
    for (const key in node) {
      if (key !== "start" && key !== "end") visit(node[key]);
    }
  };
  visit(parseAst(code));
  return found;
}

/** The host rules in the stylesheet a built chunk carries, by name. */
export function findHostRulesInChunk(code) {
  return [...new Set(stylesheetLiterals(code).flatMap(findHostRules))];
}
