import {
  MOBILE_BREAKPOINT_PX,
  isSection,
  isWrapper,
  type Block,
  type MobileOverrides,
} from "@templatical/types";
import { resolveMobileOverrides } from "@templatical/types/internal";
import { toPaddingString } from "./padding";

type Align = NonNullable<MobileOverrides["textAlign"]>;

/** Blocks MJML renders as `mj-text`: their text sits in descendants of the class's cell. */
const TEXT_BLOCKS = new Set(["title", "paragraph", "menu", "table"]);
/** Blocks MJML renders as a table inside the class's cell, placed by the cell's `align`. */
const BOXED_BLOCKS = new Set(["button", "image", "video"]);

/** The `mobile` fields this block renders; see `resolveMobileOverrides`. */
export function renderedMobileOverrides(block: Block): MobileOverrides {
  return resolveMobileOverrides(block).applied;
}

/**
 * The id written so a class can carry it: letters, digits and `-` stay, and
 * every other character (including `_`) becomes `_<hex code point>_`. Distinct
 * ids give distinct classes, and a UUID id stays readable.
 */
function encodeId(id: string): string {
  let out = "";
  for (const char of id) {
    out += /[A-Za-z0-9-]/.test(char)
      ? char
      : `_${char.codePointAt(0)!.toString(16)}_`;
  }
  return out;
}

/**
 * The class that carries this block's mobile rules, or `""` when it renders
 * none. Derived from the block id, so blocks sharing an id (already a
 * `structure.duplicate-block-id` warning) share their rules and distinct ids
 * never do.
 */
export function mobileClass(block: Block): string {
  if (typeof block.id !== "string") return "";
  return Object.keys(renderedMobileOverrides(block)).length > 0
    ? `tpl-m-${encodeId(block.id)}`
    : "";
}

function marginsFor(align: Align): [string, string] {
  if (align === "center") return ["auto", "auto"];
  return align === "left" ? ["0", "auto"] : ["auto", "0"];
}

function rulesFor(block: Block, overrides: MobileOverrides): string[] {
  const cls = `.${mobileClass(block)}`;
  const rules: string[] = [];
  if (overrides.padding) {
    const padding = toPaddingString(overrides.padding);
    // A section's class sits on MJML's outer `div`; its padding is on the
    // first cell, one `div` deeper when the section has a background image.
    const target = isSection(block)
      ? `${cls} > table > tbody > tr > td, ${cls} > div > table > tbody > tr > td`
      : cls;
    rules.push(`${target} { padding: ${padding} !important; }`);
  }
  // Every rule below targets descendants: MJML sets `font-size: 0px` on the
  // class's own cell to collapse whitespace between its children.
  if (overrides.fontSize !== undefined) {
    rules.push(`${cls} * { font-size: ${overrides.fontSize}px !important; }`);
  }
  if (overrides.textAlign) {
    const align = overrides.textAlign;
    if (TEXT_BLOCKS.has(block.type)) {
      rules.push(`${cls} * { text-align: ${align} !important; }`);
    } else {
      rules.push(`${cls} { text-align: ${align} !important; }`);
      if (BOXED_BLOCKS.has(block.type)) {
        // The cell's `align` attribute places this table; `text-align` from
        // CSS does not move a block table, its margins do.
        const [left, right] = marginsFor(align);
        rules.push(
          `${cls} > table { margin-left: ${left} !important; margin-right: ${right} !important; }`,
        );
      }
    }
  }
  return rules;
}

/**
 * The `@media` block that applies every block's `mobile` overrides, or `""`
 * when no block has one, so templates without them render unchanged.
 */
export function mobileStylesheet(blocks: readonly Block[]): string {
  const rules: string[] = [];
  const seen = new Set<string>();
  const visit = (block: Block): void => {
    const overrides = renderedMobileOverrides(block);
    if (Object.keys(overrides).length > 0) {
      for (const rule of rulesFor(block, overrides)) {
        if (!seen.has(rule)) {
          seen.add(rule);
          rules.push(rule);
        }
      }
    }
    if (isSection(block)) {
      for (const column of block.children) column.forEach(visit);
    } else if (isWrapper(block)) {
      block.children.forEach(visit);
    }
  };
  blocks.forEach(visit);
  if (rules.length === 0) return "";
  return `@media only screen and (max-width: ${MOBILE_BREAKPOINT_PX}px) {
        ${rules.join("\n        ")}
      }`;
}
