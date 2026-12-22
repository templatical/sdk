import {
  BUTTON_BLOCK_DEFAULTS,
  BUTTON_LINE_HEIGHT,
  canonicalFontStack,
  createButtonBlock,
  createDividerBlock,
  createHtmlBlock,
  createImageBlock,
  createParagraphBlock,
  createSpacerBlock,
  createTitleBlock,
  roundHundredths,
} from "@templatical/types";
import { findOpenTagEnd, getTagAttrValue } from "@templatical/types/internal";
import type { Block, BlockStyles } from "@templatical/types";
import {
  attr,
  isZeroAlphaRgba,
  numAttr,
  parseAlignment,
  parseBorderStyle,
  parseColor,
  parsePadding,
  parsePxValue,
} from "./attribute-parser";
import { inferTextBlock, stripTags } from "./content-inference";
import { selectorDefault, tagDefault, type GlobalStyle } from "./global-style";
import type { ImportReportEntry, TopolNode } from "./types";

export interface MapContext {
  uidMap?: Map<string, { node: TopolNode; block: Block | null }>;
  style: GlobalStyle;
  /** The rendered width of the column holding this node, for `width: "full"`. */
  columnWidth: number;
}

export interface Converted {
  block: Block | null;
  entry: ImportReportEntry;
}

/**
 * Read a node's own attribute, falling back to the design's per-tag then
 * per-selector default. Returns undefined when nothing sets it, so the caller
 * can omit the field and let the block factory's default stand.
 */
function resolved(
  node: TopolNode,
  key: string,
  ctx: MapContext,
  selector?: string,
): string | undefined {
  return (
    attr(node, key) ??
    tagDefault(ctx.style, node.tagName, key) ??
    (selector === undefined
      ? undefined
      : selectorDefault(ctx.style, selector, key))
  );
}

/**
 * The `styles` every leaf block shares.
 *
 * The block background is the row behind the element, which MJML reads from
 * `container-background-color` on every leaf and which the renderer writes
 * `styles.backgroundColor` back out as. A leaf's `background-color` must not
 * feed it: on `mj-button` it is the button face (`backgroundColor`, read in
 * `convertButton`), on `mj-text` MJML never paints it, and on image, spacer,
 * divider and social it is invalid and dropped. Reading it here paints a
 * button's whole row in its fill colour. `buildSection` reads
 * `background-color` itself, since on `mj-section` it is the section's fill.
 */
export function baseStyles(
  node: TopolNode,
  ctx: MapContext,
): { styles: BlockStyles } {
  const backgroundColor = parseColor(attr(node, "container-background-color"));
  const localPadding = attr(node, "padding");
  const side = (name: string) =>
    attr(node, name) ?? tagDefault(ctx.style, node.tagName, name);
  const padding = parsePadding({
    tagName: node.tagName,
    attributes: {
      padding: localPadding ?? tagDefault(ctx.style, node.tagName, "padding"),
      "padding-top": side("padding-top"),
      "padding-right": side("padding-right"),
      "padding-bottom": side("padding-bottom"),
      "padding-left": side("padding-left"),
    },
  });
  return {
    styles: {
      padding,
      ...(backgroundColor ? { backgroundColor } : {}),
    },
  };
}

type TextAlignment = "left" | "center" | "right" | "justify";

function readTextAlignment(node: TopolNode): {
  value: TextAlignment | undefined;
  note?: string;
} {
  const raw = attr(node, "align");
  if (raw === undefined) return { value: undefined };
  const value = raw.trim().toLowerCase();
  if (
    value === "left" ||
    value === "center" ||
    value === "right" ||
    value === "justify"
  )
    return { value };
  return {
    value: "left",
    note: `Text alignment "${raw}" imported as left.`,
  };
}

const ALIGNABLE_TAGS = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "li",
  "ul",
  "ol",
  "div",
  "blockquote",
  "table",
  "td",
  "th",
]);
const VOID_TAGS = new Set([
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
const COLOR_DECLARATION = /(?:^|;)\s*color\s*:/i;
const ALIGN_DECLARATION = /(?:^|;)\s*text-align\s*:/i;

/** Merge tags are text even when their expressions contain markup-like `<`. */
function nextMarkupOpen(html: string, from: number): number {
  let at = from;
  while (at < html.length) {
    if (html[at] === "{") {
      const marker = html[at + 1];
      const close =
        marker === "{"
          ? "}}"
          : marker === "%"
            ? "%}"
            : marker === "#"
              ? "#}"
              : null;
      if (close !== null) {
        const end = html.indexOf(close, at + 2);
        if (end === -1) return -1;
        at = end + 2;
        continue;
      }
    }
    if (html[at] !== "<") {
      at++;
      continue;
    }
    const next = html[at + 1];
    const code = html.charCodeAt(at + 1);
    if (
      next === "/" ||
      next === "!" ||
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122)
    )
      return at;
    at++;
  }
  return -1;
}

/** Locate the first real style value, skipping quoted values of other attributes. */
function styleValueEnd(tag: string, from: number): number | null {
  const limit = tag.length - 1;
  let i = from;
  while (i < limit) {
    while (i < limit && /[\s/]/.test(tag[i])) i++;
    const nameStart = i;
    while (i < limit && !/[\s=/>]/.test(tag[i])) i++;
    const name = tag.slice(nameStart, i).toLowerCase();
    while (i < limit && /\s/.test(tag[i])) i++;
    if (tag[i] !== "=") continue;
    i++;
    while (i < limit && /\s/.test(tag[i])) i++;
    const quote = tag[i];
    if (quote === '"' || quote === "'") {
      // findOpenTagEnd already established that this quoted value closes.
      const end = tag.indexOf(quote, i + 1);
      if (name === "style") return end;
      i = end + 1;
    } else {
      while (i < limit && !/[\s>]/.test(tag[i])) i++;
      if (name === "style") return i;
    }
  }
  return null;
}

/**
 * Whether an opening tag's attributes include `href`, with or without a value
 * (`<a href>` counts). Attribute names are read with their values skipped,
 * quoted or not, so `title="href"` and `title= href` don't match. One pass.
 */
function hasHrefAttribute(attrs: string): boolean {
  let i = 0;
  const isSpace = (c: string) =>
    c === " " || c === "\t" || c === "\n" || c === "\r" || c === "\f";
  while (i < attrs.length) {
    while (i < attrs.length && (isSpace(attrs[i]) || attrs[i] === "/")) i++;
    const nameStart = i;
    while (
      i < attrs.length &&
      !isSpace(attrs[i]) &&
      attrs[i] !== "=" &&
      attrs[i] !== "/"
    )
      i++;
    if (attrs.slice(nameStart, i).toLowerCase() === "href") return true;
    while (i < attrs.length && isSpace(attrs[i])) i++;
    if (attrs[i] !== "=") continue;
    i++;
    while (i < attrs.length && isSpace(attrs[i])) i++;
    const quote = attrs[i];
    if (quote === '"' || quote === "'") {
      i++;
      while (i < attrs.length && attrs[i] !== quote) i++;
      i++;
    } else {
      while (i < attrs.length && !isSpace(attrs[i])) i++;
    }
  }
  return false;
}

/** Preserve existing inline declarations while writing Topol's text defaults onto editable nodes. */
function paragraphHtmlStyles(
  html: string,
  color: string,
  align: TextAlignment | undefined,
  lossyAlignmentTags: Set<string>,
): string {
  if (!color && align === undefined) return html;
  const parts: string[] = [];
  const stack: Array<{ name: string; colored: boolean; aligned: boolean }> = [];
  let cursor = 0;
  let colored = false;
  let aligned = false;
  while (cursor < html.length) {
    const open = nextMarkupOpen(html, cursor);
    const textEnd = open === -1 ? html.length : open;
    const run = html.slice(cursor, textEnd);
    parts.push(
      color && !colored && run.trim()
        ? `<span style="color:${color}">${run}</span>`
        : run,
    );
    if (open === -1) break;
    const terminator = html.startsWith("<!--", open)
      ? "-->"
      : html.startsWith("<![CDATA[", open)
        ? "]]>"
        : null;
    if (terminator !== null) {
      const markerEnd = html.indexOf(
        terminator,
        open + (terminator === "-->" ? 4 : 9),
      );
      if (markerEnd === -1) {
        parts.push(html.slice(open));
        break;
      }
      parts.push(html.slice(open, markerEnd + 3));
      cursor = markerEnd + 3;
      continue;
    }
    const end = findOpenTagEnd(html, open + 1);
    if (end === -1) {
      parts.push(html.slice(open));
      break;
    }
    const tag = html.slice(open, end + 1);
    const close = /^<\/([a-z][a-z0-9-]*)\s*>$/i.exec(tag);
    if (close) {
      parts.push(tag);
      if (stack.at(-1)?.name === close[1].toLowerCase()) stack.pop();
      colored = stack.at(-1)?.colored ?? false;
      aligned = stack.at(-1)?.aligned ?? false;
    } else {
      const start = /^<([a-z][a-z0-9-]*)\b/i.exec(tag);
      if (start) {
        const name = start[1].toLowerCase();
        const declarations =
          getTagAttrValue(tag.slice(start[0].length, -1), "style") ?? "";
        if (
          align !== undefined &&
          ALIGNABLE_TAGS.has(name) &&
          !aligned &&
          !ALIGN_DECLARATION.test(declarations)
        ) {
          const insertion = `${declarations && !declarations.endsWith(";") ? ";" : ""}text-align:${align}`;
          const at = styleValueEnd(tag, start[0].length);
          if (at !== null) {
            parts.push(tag.slice(0, at), insertion, tag.slice(at));
          } else {
            parts.push(tag.slice(0, -1), ` style="${insertion}">`);
          }
          if (name !== "p" && !/^h[1-6]$/.test(name))
            lossyAlignmentTags.add(name);
        } else {
          parts.push(tag);
        }
        if (!VOID_TAGS.has(name) && !/\/\s*>$/.test(tag)) {
          // A hyperlink (an `<a>` with an `href`, empty included) keeps the
          // link colour; an anchor without one is ordinary text.
          const hyperlink =
            name === "a" && hasHrefAttribute(tag.slice(start[0].length, -1));
          colored =
            colored || hyperlink || COLOR_DECLARATION.test(declarations);
          // Only source declarations block the node default on descendants.
          aligned = aligned || ALIGN_DECLARATION.test(declarations);
          stack.push({ name, colored, aligned });
        }
      } else {
        parts.push(tag);
      }
    }
    cursor = end + 1;
  }
  return parts.join("");
}

function convertText(node: TopolNode, ctx: MapContext): Converted {
  const inferred = inferTextBlock(node.content);
  const alignment = readTextAlignment(node);

  if (inferred.kind === "paragraph") {
    const color = parseColor(resolved(node, "color", ctx));
    const lossyAlignmentTags = new Set<string>();
    const content = paragraphHtmlStyles(
      inferred.html,
      color,
      alignment.value,
      lossyAlignmentTags,
    );
    const lossyAlignmentNote = lossyAlignmentTags.size
      ? `Node alignment on ${[...lossyAlignmentTags].map((tag) => `<${tag}>`).join(", ")} is lost after the first editor edit; the paragraph editor keeps alignment only on paragraphs.`
      : undefined;
    const notes = [alignment.note, lossyAlignmentNote].filter(
      (note): note is string => note !== undefined,
    );
    return {
      block: createParagraphBlock({
        content,
        ...baseStyles(node, ctx),
      }),
      entry: {
        sourceTag: "mj-text",
        templaticalBlockType: "paragraph",
        status: notes.length ? "approximated" : "converted",
        ...(notes.length ? { note: notes.join(" ") } : {}),
      },
    };
  }

  const selector = `h${inferred.level}`;
  const color = parseColor(resolved(node, "color", ctx, selector));
  const fontFamily = canonicalFontStack(
    resolved(node, "font-family", ctx, selector),
  );

  const titleAlignment =
    alignment.value === "justify" ? "left" : (alignment.value ?? "left");
  const titleAlignmentNote =
    alignment.value === "justify"
      ? 'Title alignment "justify" imported as left — titles support left, center and right.'
      : alignment.note;
  const notes = [
    ...(inferred.clampedFrom
      ? [
          `Heading level h${inferred.clampedFrom} clamped to 4 — Templatical titles support h1-h4.`,
        ]
      : []),
    ...(titleAlignmentNote ? [titleAlignmentNote] : []),
  ];
  const block = createTitleBlock({
    content: inferred.inner,
    level: inferred.level,
    textAlign: titleAlignment,
    ...(color ? { color } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    ...baseStyles(node, ctx),
  });

  return {
    block,
    entry: {
      sourceTag: "mj-text",
      templaticalBlockType: "title",
      status: notes.length ? "approximated" : "converted",
      ...(notes.length ? { note: notes.join(" ") } : {}),
    },
  };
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
function readButtonLineHeight(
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

function convertButton(node: TopolNode, ctx: MapContext): Converted | null {
  const text = stripTags(node.content);
  if (!text) return null;

  const rawBackground = resolved(node, "background-color", ctx, "button");
  const backgroundColor = parseColor(rawBackground);
  // The button factory has an opaque default, so an explicitly transparent
  // source fill must be written as the block model's transparent keyword.
  const transparentFill =
    rawBackground?.trim().toLowerCase() === "transparent" ||
    isZeroAlphaRgba(rawBackground);
  const textColor = parseColor(resolved(node, "color", ctx, "button"));
  const fontFamily = canonicalFontStack(
    resolved(node, "font-family", ctx, "button"),
  );
  // A stated font size that is not px, not finite, or not above 0, leaves the
  // factory size with a note, and a px line height is measured against the
  // size the label renders at.
  const factorySize = Number(BUTTON_BLOCK_DEFAULTS.fontSize);
  const statedFontSize = String(resolved(node, "font-size", ctx) ?? "").trim();
  const parsedFontSize = parsePxValue(statedFontSize);
  const fontSize =
    Number.isFinite(parsedFontSize) && parsedFontSize > 0
      ? parsedFontSize
      : undefined;
  const radiusRaw = resolved(node, "border-radius", ctx);
  const notes: string[] = [];
  if (statedFontSize !== "" && fontSize === undefined) {
    notes.push(
      `Button font-size "${statedFontSize}" could not be read; imported at ${factorySize}px.`,
    );
  }
  const lineHeight = readButtonLineHeight(
    resolved(node, "line-height", ctx, "button"),
    fontSize ?? factorySize,
    notes,
  );

  return {
    block: createButtonBlock({
      text,
      url: attr(node, "href") ?? "",
      ...(transparentFill
        ? { backgroundColor: "transparent" }
        : backgroundColor
          ? { backgroundColor }
          : {}),
      ...(textColor ? { textColor } : {}),
      ...(fontFamily ? { fontFamily } : {}),
      ...(fontSize !== undefined ? { fontSize } : {}),
      ...(lineHeight !== undefined ? { lineHeight } : {}),
      ...(radiusRaw === undefined
        ? {}
        : { borderRadius: parsePxValue(radiusRaw) }),
      align: parseAlignment(attr(node, "align"), "center"),
      ...baseStyles(node, ctx),
    }),
    entry: {
      sourceTag: node.tagName,
      templaticalBlockType: "button",
      status: notes.length > 0 ? "approximated" : "converted",
      ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
    },
  };
}

function convertImage(
  node: TopolNode,
  ctx: MapContext,
  sourceTag: string,
): Converted | null {
  const src = attr(node, "src");
  if (!src) return null;

  const widthPercent = numAttr(node, "widthPercent");
  const pxWidth = numAttr(node, "width");
  const href = attr(node, "href");
  const base = baseStyles(node, ctx);
  // MJML caps an image at its column less its own side padding, so a px width
  // that reaches that renders as "full" does.
  const room =
    ctx.columnWidth - base.styles.padding.left - base.styles.padding.right;

  const width =
    widthPercent === 100 || pxWidth === undefined || pxWidth >= room
      ? ("full" as const)
      : Math.round(pxWidth);

  const isGif = sourceTag === "mj-gif";

  return {
    block: createImageBlock({
      src,
      alt: attr(node, "alt") ?? "",
      width,
      align: parseAlignment(attr(node, "align"), "center"),
      ...(href ? { linkUrl: href } : {}),
      ...base,
    }),
    entry: {
      sourceTag,
      templaticalBlockType: "image",
      status: isGif ? "approximated" : "converted",
      ...(isGif
        ? {
            note: "<mj-gif> imported as an image block; Templatical has no dedicated GIF block.",
          }
        : {}),
    },
  };
}

function convertSpacer(node: TopolNode, ctx: MapContext): Converted {
  const height = attr(node, "height");
  return {
    block: createSpacerBlock({
      ...(height === undefined ? {} : { height: parsePxValue(height) }),
      ...baseStyles(node, ctx),
    }),
    entry: {
      sourceTag: "mj-spacer",
      templaticalBlockType: "spacer",
      status: "converted",
    },
  };
}

function convertDivider(node: TopolNode, ctx: MapContext): Converted {
  const rawColor = attr(node, "border-color");
  const transparent =
    rawColor?.trim().toLowerCase() === "transparent" ||
    isZeroAlphaRgba(rawColor);
  const color = parseColor(rawColor);
  const thickness = attr(node, "border-width");
  const borderStyle = attr(node, "border-style")?.trim().toLowerCase();
  const thicknessPx = thickness === undefined ? 1 : parsePxValue(thickness);
  const styles = baseStyles(node, ctx);
  if (
    transparent ||
    (thickness !== undefined && thicknessPx === 0) ||
    borderStyle === "none" ||
    borderStyle === "hidden"
  ) {
    const { top, bottom } = styles.styles.padding;
    const height =
      Math.max(0, top) +
      Math.max(0, bottom) +
      (transparent && borderStyle !== "none" && borderStyle !== "hidden"
        ? Math.max(0, thicknessPx)
        : 0);
    return {
      block:
        height > 0
          ? createSpacerBlock({
              height,
              styles: {
                ...styles.styles,
                padding: { top: 0, right: 0, bottom: 0, left: 0 },
              },
            })
          : null,
      entry: {
        sourceTag: "mj-divider",
        templaticalBlockType: height > 0 ? "spacer" : null,
        status: height > 0 ? "converted" : "skipped",
        ...(height > 0
          ? { note: `Undrawn divider imported as a ${height}px spacer.` }
          : {}),
      },
    };
  }
  return {
    block: createDividerBlock({
      lineStyle: parseBorderStyle(attr(node, "border-style")),
      ...(color ? { color } : {}),
      ...(thickness === undefined
        ? {}
        : { thickness: parsePxValue(thickness) }),
      ...styles,
    }),
    entry: {
      sourceTag: "mj-divider",
      templaticalBlockType: "divider",
      status: "converted",
    },
  };
}

/**
 * Convert one leaf node to a block.
 *
 * Returns `null` for a node that produces nothing *and* warrants no report
 * entry — an image with no `src`, a button with no label. `mj-social` is not
 * handled here; the converter routes it to `convertSocial`.
 */
export function convertLeaf(
  node: TopolNode,
  ctx: MapContext,
): Converted | null {
  switch (node.tagName) {
    case "mj-text":
      return convertText(node, ctx);
    case "mj-button":
      return convertButton(node, ctx);
    case "mj-image":
      return convertImage(node, ctx, "mj-image");
    case "mj-gif":
      return convertImage(node, ctx, "mj-gif");
    case "mj-spacer":
      return convertSpacer(node, ctx);
    case "mj-divider":
      return convertDivider(node, ctx);
    default:
      return {
        block: createHtmlBlock({
          content: JSON.stringify(node),
          ...baseStyles(node, ctx),
        }),
        entry: {
          sourceTag: node.tagName,
          templaticalBlockType: "html",
          status: "html-fallback",
          note: `<${node.tagName}> has no Templatical block equivalent; the original node is preserved as JSON.`,
        },
      };
  }
}
