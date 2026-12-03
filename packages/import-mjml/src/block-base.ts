import type { Cheerio, CheerioAPI } from "cheerio";
import type { AnyNode, Element } from "domhandler";
import { BORDER_SIDES, createHtmlBlock } from "@templatical/types";
import type {
  Block,
  BlockStyles,
  BlockVisibility,
  BorderRadiusValue,
  BorderSide,
  BorderSideValue,
  BorderValue,
  ContentDirection,
} from "@templatical/types";
import {
  parseBorderDeclaration,
  parseBorderRadius,
  parseColor,
  parsePaddingShorthand,
  parsePxValue,
} from "./attribute-parser";
import {
  readForeignCssClasses,
  readVisibility,
  resolveAttributes,
  tagOf,
  type Attrs,
  type AttributeCascade,
} from "./attribute-resolver";
import type { ImportReportEntry } from "./types";

/**
 * Everything a converter needs beyond the element itself.
 *
 * `containerWidth` is the width the element renders at — a section's column
 * width, or `settings.width` at top level. It is what lets an `mj-image` whose
 * px width equals its container restore `width: "full"` (§8.3b), and what an
 * `mj-divider`'s px width is measured against, less `columnPadding` and the
 * divider's own side padding.
 *
 * `contentWidth` is the room the renderer will give the converted element's
 * column: the body width less the side padding and border of the section and
 * wrapper band it lands in, split by the layout's column percentage and
 * floored, as MJML floors it. `containerWidth` keeps the nominal share, which
 * `width: "full"` and the divider and button rules are measured against.
 *
 * `columnPadding` is the side padding (left plus right, px) of the
 * `mj-column` holding the element, 0 at top level. A Templatical column has no
 * padding of its own, so this is read only where it changes what a value
 * means: the width an `mj-divider` line can span.
 *
 * `direction` is the writing direction the imported template resolves to. Its
 * start edge is where a paragraph sits when its markup states no alignment,
 * so an `mj-text` aligned to that edge needs none.
 */
export interface ConvertContext {
  $: CheerioAPI;
  cascade: AttributeCascade;
  containerWidth: number;
  contentWidth: number;
  columnPadding: number;
  direction: ContentDirection;
  warnings: string[];
}

/** A produced block plus its report entry. `block` is null only when skipped. */
export interface Converted {
  block: Block | null;
  entry: ImportReportEntry;
}

/**
 * The `styles` and `visibility` every block shares.
 *
 * `placement` mirrors the renderer's own `BgPlacement` split
 * (`packages/renderer/src/utils.ts`): `mj-section` is the one "native"
 * element, whose own `background-color` attribute *is* `styles.backgroundColor`
 * (`renderers/section.ts:32`). Every other block type emits
 * `container-background-color` for that same field, because a plain
 * `background-color` on those tags already means something else of the
 * element's own — a button's fill (`renderers/button.ts:43`), for one — and
 * reading it back as the block's container background would invent a fill
 * the source never had. Defaulting to `"container"` matches every caller but
 * `buildSection`.
 *
 * `visibility` is spread conditionally so an unset block carries no key — the
 * block model treats absence as "visible everywhere".
 */
export function baseFields(
  attrs: Attrs,
  placement: "container" | "native" = "container",
): {
  styles: BlockStyles;
  visibility?: BlockVisibility;
} {
  const bgKey =
    placement === "native" ? "background-color" : "container-background-color";
  const backgroundColor = parseColor(attrs[bgKey]);
  const visibility = readVisibility(attrs);
  const padding = parsePaddingShorthand(attrs.padding);
  for (const side of ["top", "right", "bottom", "left"] as const) {
    const own = attrs[`padding-${side}`];
    if (own) padding[side] = parsePxValue(own);
  }

  return {
    styles: {
      padding,
      ...(backgroundColor ? { backgroundColor } : {}),
    },
    ...(visibility ? { visibility } : {}),
  };
}

/**
 * The width side padding and side borders take from a box, read from the
 * element's own attributes exactly as MJML reads them when it sizes the box
 * (`getBoxWidths`): `padding-left` / `-right` over the `padding` shorthand and
 * `border-left` / `-right` over `border`, each as a whole pixel (`parseInt`).
 * Read from the source rather than the converted block, whose padding and
 * border widths are rounded, so a room matches MJML's to the pixel.
 */
export function mjmlHorizontalInset(attrs: Attrs): number {
  const border = (side: "left" | "right"): number => {
    const raw = attrs[`border-${side}`] || attrs.border || "0";
    const width = /(?:^| )(\d+)/.exec(raw);
    return width ? parseInt(width[1], 10) : 0;
  };
  return (
    mjmlPaddingSide(attrs, "left") +
    mjmlPaddingSide(attrs, "right") +
    border("left") +
    border("right")
  );
}

/**
 * Top plus bottom padding, read from the element's own attributes exactly as
 * MJML reads them when it sizes a fixed-height hero's cell: `padding-top` /
 * `-bottom` over the `padding` shorthand, each as a whole pixel.
 */
export function mjmlVerticalPadding(attrs: Attrs): number {
  return mjmlPaddingSide(attrs, "top") + mjmlPaddingSide(attrs, "bottom");
}

type Side = "top" | "right" | "bottom" | "left";

/** One side's padding as MJML's `getShorthandAttrValue` reads it. */
function mjmlPaddingSide(attrs: Attrs, side: Side): number {
  const own = attrs[`padding-${side}`];
  if (own) return parseInt(own, 10) || 0;
  return attrs.padding ? shorthandSide(attrs.padding, side) : 0;
}

/** Which value of a 2-, 3- or 4-value shorthand each side takes. */
const SHORTHAND_INDEX: Record<number, Record<Side, number>> = {
  2: { top: 0, right: 1, bottom: 0, left: 1 },
  3: { top: 0, right: 1, bottom: 2, left: 1 },
  4: { top: 0, right: 1, bottom: 2, left: 3 },
};

/** One side of a CSS padding shorthand, as MJML's `shorthandParser` reads it. */
function shorthandSide(value: string, side: Side): number {
  const parts = value.trim().replace(/\s+/g, " ").split(" ", 4);
  const index = SHORTHAND_INDEX[parts.length]?.[side];
  return parseInt(index === undefined ? value : parts[index], 10) || 0;
}

/**
 * `border-radius` as a `BorderRadiusValue`, `undefined` when the attribute is
 * absent. A value with no px reading is square corners, `0`, and pushes a
 * note: `label` names the element in it.
 */
export function readBorderRadius(
  attrs: Attrs,
  label: string,
  notes: string[],
): BorderRadiusValue | undefined {
  const raw = attrs["border-radius"];
  if (raw === undefined) return undefined;

  const radius = parseBorderRadius(raw);
  if (radius === null) {
    notes.push(
      `${label} border-radius "${raw.trim()}" could not be read; imported as square corners.`,
    );
    return 0;
  }
  return radius;
}

/**
 * What the editor's border control holds for a side with no width
 * (`BorderControl.vue`), so a border drawn on some sides reads back the way
 * the editor would have stored it.
 */
const UNDRAWN_SIDE: BorderSideValue = {
  width: 0,
  style: "solid",
  color: "#000000",
};

/**
 * `border` and `border-<side>` as a `BorderValue`, `undefined` when no side is
 * drawn. A side takes its own `border-<side>` over `border`, since MJML writes
 * the side after the shorthand. A declaration that a side actually uses pushes
 * a note when its style narrows to solid or it cannot be read, in which case
 * that side is left undrawn.
 */
export function readBorder(
  attrs: Attrs,
  label: string,
  notes: string[],
): BorderValue | undefined {
  const read = new Map<string, BorderSideValue | null>();
  const sides = {} as Record<BorderSide, BorderSideValue | null>;

  for (const side of BORDER_SIDES) {
    const name =
      attrs[`border-${side}`] !== undefined
        ? `border-${side}`
        : attrs.border !== undefined
          ? "border"
          : null;
    if (name === null) {
      sides[side] = null;
      continue;
    }

    if (!read.has(name)) {
      const raw = attrs[name]!.trim();
      const parsed = parseBorderDeclaration(raw);
      if (parsed === null) {
        notes.push(
          `${label} ${name} "${raw}" could not be read; imported without it.`,
        );
      } else if (parsed.narrowedFrom) {
        notes.push(
          `${label} ${name} "${raw}" uses style ${parsed.narrowedFrom}; imported as solid.`,
        );
      }
      read.set(name, parsed?.side ?? null);
    }
    const parsed = read.get(name)!;
    sides[side] = parsed && { ...parsed };
  }

  if (BORDER_SIDES.every((side) => sides[side] === null)) return undefined;

  return {
    top: sides.top ?? { ...UNDRAWN_SIDE },
    right: sides.right ?? { ...UNDRAWN_SIDE },
    bottom: sides.bottom ?? { ...UNDRAWN_SIDE },
    left: sides.left ?? { ...UNDRAWN_SIDE },
  };
}

export function warnForeignClasses(
  attrs: Attrs,
  tag: string,
  ctx: ConvertContext,
): void {
  for (const name of readForeignCssClasses(attrs)) {
    ctx.warnings.push(
      `Dropped CSS class "${name}" on <${tag}> — consumer CSS has no Templatical equivalent.`,
    );
  }
}

export function isNewTab(attrs: Attrs): boolean {
  return (attrs.target ?? "").trim().toLowerCase() === "_blank";
}

/** Serialize a linked HTML fragment with Cheerio escaping the link attributes. */
export function linkedHtml(
  markup: string,
  href: string | undefined,
  target: string | undefined,
  ctx: ConvertContext,
): string {
  if (!href?.trim()) return markup;
  const $link = ctx.$("<a></a>");
  $link.attr("href", href.trim());
  if (target) $link.attr("target", target);
  $link.html(markup);
  return ctx.$.html($link);
}

/** An MJML image's visible HTML, shared by carousel and generic fallbacks. */
export function imageHtml(attrs: Attrs, ctx: ConvertContext): string {
  const src = attrs.src?.trim();
  if (!src) return "";
  const $img = ctx.$("<img>");
  $img.attr("src", src);
  $img.attr("alt", attrs.alt ?? "");
  return linkedHtml(ctx.$.html($img), attrs.href, attrs.target, ctx);
}

/**
 * mj-navbar-link's base-url concatenation, including absolute and empty hrefs.
 * A link with no href stays without one: MJML would write the base followed
 * by the text "undefined".
 */
export function navbarHref(
  href: string | undefined,
  baseUrl: string | undefined,
): string | undefined {
  return baseUrl && href !== undefined ? `${baseUrl}${href}` : href;
}

/** The MJML tags a fallback flattens, in first-seen order for its report note. */
export function fallbackTagList($el: Cheerio<Element>): string {
  const seen = new Set<string>();
  for (const node of [$el[0], ...$el.find("*").toArray()]) {
    const tag = tagOf(node);
    if (tag.startsWith("mj-")) seen.add(`<${tag}>`);
  }
  return [...seen].join(", ");
}

/** Flatten MJML in a cloned subtree so HTML blocks contain renderable HTML. */
function fallbackHtml($el: Cheerio<Element>, ctx: ConvertContext): string {
  const $host = ctx.$("<div></div>");
  $host.append($el.clone());

  const flatten = (node: AnyNode): void => {
    const $node = ctx.$(node);
    for (const child of $node.contents().toArray()) flatten(child);

    const tag = tagOf(node);
    if (!tag.startsWith("mj-")) return;
    const attrs = resolveAttributes($node as Cheerio<Element>, ctx.cascade);

    if (tag === "mj-image" || tag === "mj-carousel-image") {
      $node.replaceWith(imageHtml(attrs, ctx));
    } else if (tag === "mj-button") {
      $node.replaceWith(
        linkedHtml($node.html()!, attrs.href, attrs.target, ctx),
      );
    } else if (tag === "mj-table") {
      const $table = ctx.$("<table></table>");
      if (attrs.role !== undefined) $table.attr("role", attrs.role);
      $table.append($node.contents());
      $node.replaceWith($table);
    } else if (tag === "mj-navbar-link") {
      const $navbar = $node.parent("mj-navbar") as Cheerio<Element>;
      const baseUrl = resolveAttributes($navbar, ctx.cascade)["base-url"];
      $node.replaceWith(
        linkedHtml(
          $node.html()!,
          navbarHref(attrs.href, baseUrl),
          attrs.target,
          ctx,
        ),
      );
    } else if (tag === "mj-social-element") {
      // The icon goes inside the element's own link, so it carries none.
      const { href: _href, ...iconAttrs } = attrs;
      const icon = imageHtml(iconAttrs, ctx);
      // MJML has named default icons; without an imported src, its own text
      // or its own image markup, keep the link visible with the name.
      const content =
        !icon && !$node.text().trim() && $node.find("img").length === 0
          ? ctx
              .$("<span>")
              .text(attrs.name?.trim() || "social")
              .html()!
          : icon + $node.html()!;
      $node.replaceWith(linkedHtml(content, attrs.href, attrs.target, ctx));
    } else if (tag === "mj-divider") {
      $node.replaceWith("<hr>");
    } else if (tag === "mj-spacer") {
      $node.remove();
    } else {
      // Text, raw and accordion text expose their inner HTML; other MJML
      // wrappers expose the children that their unknown tag would hide.
      $node.replaceWith($node.contents());
    }
  };

  for (const child of $host.contents().toArray()) flatten(child);
  return $host.html()!;
}

/** Preserve visible fallback content as HTML inside the renderer's mj-text. */
export function convertHtmlFallback(
  $el: Cheerio<Element>,
  ctx: ConvertContext,
  attrs: Attrs,
): Block {
  return createHtmlBlock({
    content: fallbackHtml($el, ctx),
    ...baseFields(attrs),
  });
}
