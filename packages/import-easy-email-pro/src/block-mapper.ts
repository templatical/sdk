import { noteValue } from "./note-value";
import {
  BUTTON_BLOCK_DEFAULTS,
  BUTTON_LINE_HEIGHT,
  createButtonBlock,
  createDividerBlock,
  createHtmlBlock,
  createImageBlock,
  createMenuBlock,
  createParagraphBlock,
  createSocialIconsBlock,
  createSpacerBlock,
  createTableBlock,
  createTitleBlock,
  createVideoBlock,
  generateId,
  roundHundredths,
} from "@templatical/types";
import { toTableCellHtml, findOpenTagEnd } from "@templatical/types/internal";
import type {
  Block,
  BlockStyles,
  BlockVisibility,
  ButtonBlock,
  DividerBlock,
  ImageBlock,
  HeadingLevel,
  MenuItemData,
  SocialIcon,
  BuiltInSocialPlatform,
  TableCellData,
  TableRowData,
} from "@templatical/types";
import {
  parseColor,
  parsePercent,
  parsePx,
  readPadding,
} from "./attribute-parser";
import { isUnset, readAttr, type ResolveContext } from "./normalize";
import { serialiseChildren } from "./rich-text";
import type {
  ConversionStatus,
  EasyEmailProNode,
  EasyEmailProTextNode,
  ImportReportEntry,
} from "./types";

export interface MapContext {
  resolve: ResolveContext;
  warnings: string[];
  /**
   * Width in px of the box the current node lays out in: the page, the inside
   * of a wrapper, band or hero, or a column's content box. Absent where the
   * converter cannot tell, and then no width is judged against it.
   */
  contentWidth?: number;
}

export interface Converted {
  blocks: Block[];
  entries: ImportReportEntry[];
}

const LEAF_TYPES = new Set([
  "standard-paragraph",
  "standard-text",
  "standard-h1",
  "standard-h2",
  "standard-h3",
  "standard-h4",
  "standard-button",
  "standard-image",
  "standard-divider",
  "standard-spacer",
  "standard-navbar",
  "standard-social",
  "standard-table2",
  "marketing-countdown",
  "placeholder",
  "common-video",
  "raw",
]);

const SOCIAL_PLATFORMS = [
  "facebook",
  "instagram",
  "twitter",
  "linkedin",
  "youtube",
  "tiktok",
  "pinterest",
  "whatsapp",
  "telegram",
  "github",
] as const satisfies ReadonlyArray<BuiltInSocialPlatform>;

/**
 * Registrable domains whose host (or a subdomain of it) names a platform.
 * Matched on a dot boundary, so `notfacebook.example` and `pages.github.io`
 * are not Facebook or GitHub. The image path is still a substring match.
 */
const SOCIAL_DOMAINS: readonly (readonly [string, BuiltInSocialPlatform])[] = [
  ["youtube-nocookie.com", "youtube"],
  ["facebook.com", "facebook"],
  ["instagram.com", "instagram"],
  ["twitter.com", "twitter"],
  ["linkedin.com", "linkedin"],
  ["youtube.com", "youtube"],
  ["tiktok.com", "tiktok"],
  ["pinterest.com", "pinterest"],
  ["whatsapp.com", "whatsapp"],
  ["telegram.com", "telegram"],
  ["telegram.org", "telegram"],
  ["telegram.me", "telegram"],
  ["github.com", "github"],
];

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
 * Easy Email Pro writes `standard-table2-tr` / `standard-table2-td`; the plain
 * `tr` / `td` / `th` shape is read too.
 */
const TABLE_CELL_TYPES = new Set(["standard-table2-td", "td", "th"]);

const COUNTDOWN_NOTE =
  "marketing-countdown GIF is the timer, kept as an image; a Templatical countdown block needs a countdown image provider";

export function isLeafType(type: string | undefined): boolean {
  if (typeof type !== "string") return false;
  if (LEAF_TYPES.has(type)) return true;
  return headingLevelFromType(type) !== null;
}

export function convertLeaf(
  node: EasyEmailProNode,
  map: MapContext,
): Converted {
  const type = node.type;
  if (type === "placeholder") return empty();
  if (type === "standard-paragraph" || type === "standard-text") {
    return convertParagraph(node, map);
  }

  const heading = typeof type === "string" ? headingLevelFromType(type) : null;
  if (heading) return convertHeading(node, map, heading);

  switch (type) {
    case "standard-button":
      return convertButton(node, map);
    case "standard-image":
      return convertImage(node, map);
    case "standard-divider":
      return convertDivider(node, map);
    case "standard-spacer":
      return convertSpacer(node, map);
    case "standard-navbar":
      return convertNavbar(node, map);
    case "standard-social":
      return convertSocial(node, map);
    case "standard-table2":
      return convertTable(node, map);
    case "marketing-countdown":
      return convertCountdown(node, map);
    case "common-video":
      return convertVideo(node, map);
    case "raw":
      return convertRaw(node, map);
    default:
      return convertUnknown(node, map);
  }
}

/**
 * `standard-text` (the default text block) and `standard-paragraph` share one
 * shape and one MJML renderer, so both land here.
 */
function convertParagraph(node: EasyEmailProNode, map: MapContext): Converted {
  return finish(
    createParagraphBlock({
      content: paragraphHtml(node, map),
      ...leafStyles(node, map),
    }),
    node,
    report(node.type ?? "standard-paragraph", "paragraph", "converted"),
  );
}

/**
 * ParagraphBlock has no color / fontSize / textAlign. Bake the cascaded
 * values into a wrapping `<p style>` (single wrapper, Unlayer/Beefree class).
 */
function paragraphHtml(node: EasyEmailProNode, map: MapContext): string {
  const html = serialiseChildren(node.children);
  const parts: string[] = [];
  const color = parseColor(readAttr(node, "color", map.resolve));
  if (color) parts.push(`color: ${escapeAttr(color)}`);
  const fontSize = setString(readAttr(node, "font-size", map.resolve));
  if (fontSize) parts.push(`font-size: ${escapeAttr(fontSize)}`);
  const align = parseAlign(readAttr(node, "align", map.resolve));
  if (align) parts.push(`text-align: ${align}`);
  if (parts.length === 0) return html;
  // A `<p>` may only hold phrasing content. An html-block-node such as a
  // `div` makes the parser close the `<p>` first, so the block loses this
  // alignment. A `div` accepts that child and still carries the styles.
  const tag = hasHtmlBlockNode(node) ? "div" : "p";
  return `<${tag} style="${parts.join("; ")}">${html}</${tag}>`;
}

function hasHtmlBlockNode(node: EasyEmailProNode): boolean {
  const children = node.children;
  if (!children) return false;
  for (const child of children) {
    if (child.type === "html-block-node") return true;
  }
  return false;
}

function escapeAttr(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === "&") out += "&amp;";
    else if (ch === "<") out += "&lt;";
    else if (ch === ">") out += "&gt;";
    else if (ch === '"') out += "&quot;";
    else out += ch;
  }
  return out;
}

function convertHeading(
  node: EasyEmailProNode,
  map: MapContext,
  heading: { level: HeadingLevel; source: number },
): Converted {
  const color = parseColor(readAttr(node, "color", map.resolve));
  const align = parseAlign(readAttr(node, "align", map.resolve));
  const clamped = heading.source > 4;
  return finish(
    createTitleBlock({
      content: serialiseChildren(node.children),
      level: heading.level,
      ...(color ? { color } : {}),
      ...(align ? { textAlign: align } : {}),
      ...leafStyles(node, map),
    }),
    node,
    clamped
      ? report(
          node.type ?? "standard-h4",
          "title",
          "approximated",
          `Heading level h${heading.source} clamped to 4 — Templatical titles support h1-h4.`,
        )
      : report(node.type ?? "standard-h1", "title", "converted"),
  );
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

/**
 * A decimal px length or bare number. `Number` alone would also read `0x20`
 * or `1e1`, which no stylesheet treats as a font size.
 */
const DECIMAL_SIZE = /^(?:\d+(?:\.\d+)?|\.\d+)\s*(?:px)?$/i;

/**
 * The size a button label renders at: a px or unitless `font-size` rounded to
 * whole pixels. Undefined when the attribute is unset, not a decimal px
 * length, not finite, or rounds to 0, and the block then keeps the factory
 * size.
 */
function labelFontSize(value: unknown): number | undefined {
  const text = String(value ?? "").trim();
  if (!DECIMAL_SIZE.test(text)) return undefined;
  const size = Math.round(Number.parseFloat(text));
  return Number.isFinite(size) && size > 0 ? size : undefined;
}

function convertButton(node: EasyEmailProNode, map: MapContext): Converted {
  const fill = parseColor(readAttr(node, "background-color", map.resolve));
  const textColor = parseColor(readAttr(node, "color", map.resolve));
  const href = readAttr(node, "href", map.resolve);
  const notes: string[] = [];
  const width = buttonWidth(readAttr(node, "width", map.resolve), notes);
  // A stated font size that can't be read leaves the factory size with a
  // note. A px line height is measured against the size the label renders
  // at, and a `%` or `em` one keeps its ratio to it.
  const factorySize = Number(BUTTON_BLOCK_DEFAULTS.fontSize);
  const rawFontSize = readAttr(node, "font-size", map.resolve);
  const fontSize = labelFontSize(rawFontSize);
  if (!isUnset(rawFontSize) && fontSize === undefined) {
    notes.push(
      `Button font-size "${noteValue(String(rawFontSize).trim())}" could not be read; imported at ${factorySize}px.`,
    );
  }
  const rawLineHeight = readAttr(node, "line-height", map.resolve);
  const lineHeight = readButtonLineHeight(
    isUnset(rawLineHeight) ? undefined : rawLineHeight,
    fontSize ?? factorySize,
    notes,
  );
  const align = parseAlign(readAttr(node, "align", map.resolve));
  const outlined =
    isBorderEnabled(readAttr(node, "border-enabled", map.resolve)) &&
    isUnset(readAttr(node, "background-color", map.resolve));

  const block: ButtonBlock = createButtonBlock({
    text: stripTags(serialiseChildren(node.children)),
    url: setString(href) ?? "",
    ...(fill ? { backgroundColor: fill } : {}),
    ...(textColor ? { textColor } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(fontSize !== undefined ? { fontSize } : {}),
    ...(lineHeight !== undefined ? { lineHeight } : {}),
    ...(align ? { align } : {}),
    ...leafStyles(node, map),
  });
  // createButtonBlock defaults fill to #333333; an unset Pro fill with
  // border-enabled is an outlined button, which has no Templatical equivalent.
  if (outlined) {
    block.backgroundColor = "#ffffff";
    notes.unshift("outlined button has no Templatical equivalent");
  }

  return finish(
    block,
    node,
    notes.length > 0
      ? report("standard-button", "button", "approximated", joinNotes(notes))
      : report("standard-button", "button", "converted"),
  );
}

/**
 * One note from several. A lone note is kept as written. Joined, each ends
 * with a full stop: the outline note has none of its own.
 */
function joinNotes(notes: string[]): string {
  if (notes.length === 1) return notes[0]!;
  return notes
    .map((note) => (note.endsWith(".") ? note : `${note}.`))
    .join(" ");
}

function convertImage(node: EasyEmailProNode, map: MapContext): Converted {
  const src = setString(readAttr(node, "src", map.resolve)) ?? "";
  const alt = setString(readAttr(node, "alt", map.resolve)) ?? "";
  const href = readAttr(node, "href", map.resolve);
  const linkUrl = setString(href);
  const radius = parsePx(readAttr(node, "border-radius", map.resolve));
  const align = parseAlign(readAttr(node, "align", map.resolve));
  const target = setString(readAttr(node, "target", map.resolve));
  const styles = leafStyles(node, map);
  const { left, right } = styles.styles.padding;
  const room =
    map.contentWidth === undefined
      ? undefined
      : map.contentWidth - left - right;
  const notes: string[] = [];
  const width = imageWidth(readAttr(node, "width", map.resolve), room, notes);

  return finish(
    createImageBlock({
      src,
      alt,
      width,
      ...(align ? { align } : {}),
      ...(radius !== undefined && radius > 0 ? { borderRadius: radius } : {}),
      ...(linkUrl ? { linkUrl } : {}),
      ...(linkUrl && target === "_blank" ? { linkOpenInNewTab: true } : {}),
      ...styles,
    }),
    node,
    notes.length > 0
      ? report("standard-image", "image", "approximated", notes.join(" "))
      : report("standard-image", "image", "converted"),
  );
}

/**
 * An image's `width` as `ImageBlock.width`. A missing, unreadable or `100%`
 * width is `"full"`, MJML's default. A px width stays px until it fills `room`,
 * the column less the image's own side padding, and then it is `"full"`. A
 * percentage under 100% becomes px of `room` and pushes a note, since a px
 * width keeps its size on a phone where a percentage shrinks with the column.
 */
function imageWidth(
  value: unknown,
  room: number | undefined,
  notes: string[],
): ImageBlock["width"] {
  if (isUnset(value)) return "full";
  if (typeof value === "string" && value.trim().endsWith("%")) {
    const percent = parsePercent(value);
    if (percent === null || percent <= 0 || percent >= 100) return "full";
    if (room === undefined) {
      notes.push(
        `Image width ${noteValue(value.trim())} has no known column to resolve against; imported as full width.`,
      );
      return "full";
    }
    const px = Math.round((room * percent) / 100);
    // A positive box cannot hold a 0px image. Sub-pixel percentages round
    // up to 1px. A zero-size box stays on the `px >= room` path below.
    if (room > 0 && px <= 0) {
      notes.push(
        `Image width ${noteValue(value.trim())} imported as 1px, which keeps its size on a phone.`,
      );
      return 1;
    }
    if (px >= room) return "full";
    notes.push(
      `Image width ${noteValue(value.trim())} imported as ${px}px, which keeps its size on a phone.`,
    );
    return px;
  }
  const px = parsePx(value);
  if (px === undefined || px <= 0) return "full";
  return room !== undefined && px >= room ? "full" : px;
}

function convertDivider(node: EasyEmailProNode, map: MapContext): Converted {
  const color = parseColor(readAttr(node, "border-color", map.resolve));
  const thickness = parsePx(readAttr(node, "border-width", map.resolve));
  const lineStyle = asLineStyle(readAttr(node, "border-style", map.resolve));
  const styles = leafStyles(node, map);
  const rawStyle = readAttr(node, "border-style", map.resolve);
  const undrawn =
    color === "transparent" ||
    thickness === 0 ||
    rawStyle === "none" ||
    rawStyle === "hidden";
  if (undrawn) {
    const { top, bottom } = styles.styles.padding;
    const height =
      Math.max(0, top) +
      Math.max(0, bottom) +
      (color === "transparent" && rawStyle !== "none" && rawStyle !== "hidden"
        ? Math.max(0, thickness ?? 1)
        : 0);
    const entry = report(
      "standard-divider",
      height > 0 ? "spacer" : null,
      height > 0 ? "converted" : "skipped",
      height > 0
        ? `Undrawn divider imported as a ${height}px spacer.`
        : undefined,
    );
    return height > 0
      ? finish(createSpacerBlock({ height }), node, entry)
      : { blocks: [], entries: [entry] };
  }
  const { left, right } = styles.styles.padding;
  const room =
    map.contentWidth === undefined
      ? undefined
      : map.contentWidth - left - right;
  const notes: string[] = [];
  const width = dividerWidth(readAttr(node, "width", map.resolve), room, notes);
  return finish(
    createDividerBlock({
      ...(color ? { color } : {}),
      ...(thickness !== undefined ? { thickness } : {}),
      ...(lineStyle ? { lineStyle } : {}),
      width,
      ...styles,
    }),
    node,
    notes.length > 0
      ? report("standard-divider", "divider", "approximated", notes.join(" "))
      : report("standard-divider", "divider", "converted"),
  );
}

/**
 * A missing or `100%` width is `"full"`. Any other percentage stays a share of
 * the column, clamped to 0-100 and rounded to two decimals so it stays a
 * `DividerPercentWidth`. A px width stays px until it fills `room`, the space
 * the column leaves the line once the divider's own padding is off, and then
 * it is `"full"`. An unreadable width falls back to `"full"`, MJML's default.
 */
function dividerWidth(
  value: unknown,
  room: number | undefined,
  notes: string[],
): DividerBlock["width"] {
  if (isUnset(value)) return "full";
  if (typeof value === "string" && value.trim().endsWith("%")) {
    const percent = parsePercent(value);
    if (percent === null) {
      notes.push(
        `Divider width "${noteValue(value)}" is unreadable; imported as full width.`,
      );
      return "full";
    }
    const clamped = Math.min(100, Math.max(0, percent));
    const rounded = Math.round(clamped * 100) / 100;
    if (clamped !== percent) {
      notes.push(
        `Divider width "${noteValue(value)}" was clamped to ${rounded}%.`,
      );
    }
    return rounded >= 100 ? "full" : `${rounded}%`;
  }
  const px = parsePx(value);
  if (px === undefined) {
    notes.push(
      `Divider width "${noteValue(value)}" is unreadable; imported as full width.`,
    );
    return "full";
  }
  return room !== undefined && px >= room ? "full" : px;
}

function convertSpacer(node: EasyEmailProNode, map: MapContext): Converted {
  const height = parsePx(readAttr(node, "height", map.resolve));
  return finish(
    createSpacerBlock({
      ...(height !== undefined ? { height } : {}),
      ...leafStyles(node, map),
    }),
    node,
    report("standard-spacer", "spacer", "converted"),
  );
}

function convertNavbar(node: EasyEmailProNode, map: MapContext): Converted {
  const items: MenuItemData[] = [];
  for (const child of node.children ?? []) {
    if (!isElement(child) || child.type !== "standard-navbar-link") continue;
    const href = readAttr(child, "href", map.resolve);
    const target = setString(readAttr(child, "target", map.resolve));
    const color = parseColor(readAttr(child, "color", map.resolve));
    const weight = setString(readAttr(child, "font-weight", map.resolve));
    const deco = setString(readAttr(child, "text-decoration", map.resolve));
    items.push({
      id: generateId(),
      text: stripTags(serialiseChildren(child.children)),
      url: setString(href) ?? "",
      openInNewTab: target === "_blank",
      bold: weight === "bold" || weight === "700",
      underline: deco !== undefined && deco.includes("underline"),
      ...(color ? { color } : {}),
    });
  }
  if (items.length === 0) return empty();

  const align = parseAlign(readAttr(node, "align", map.resolve));
  return finish(
    createMenuBlock({
      items,
      ...(align ? { textAlign: align } : {}),
      ...leafStyles(node, map),
    }),
    node,
    report("standard-navbar", "menu", "converted"),
  );
}

const CUSTOM_SRC_NOTE =
  "A recognised platform's own image was not used; it keeps the built-in icon.";
const WEBSITE_ICON_NOTE = 'Unrecognised social icon mapped to "website".';

function convertSocial(node: EasyEmailProNode, map: MapContext): Converted {
  const icons: SocialIcon[] = [];
  let recognisedCustomSrc = false;
  let websiteFallback = false;
  for (const child of node.children ?? []) {
    if (!isElement(child) || child.type !== "standard-social-element") continue;
    const href = readAttr(child, "href", map.resolve);
    const src = readAttr(child, "src", map.resolve);
    const platform = inferPlatform(href, src);
    const imageUrl = typeof src === "string" ? src.trim() : "";
    const srcSet = imageUrl !== "" && !isUnset(src);
    const altRaw = readAttr(child, "alt", map.resolve);
    const alt = typeof altRaw === "string" ? altRaw.trim() : "";
    const url = setString(href) ?? "";
    // An unrecognised icon with its own image stays a custom icon. A
    // recognised platform keeps that platform; its image is not the glyph.
    if (platform === undefined && srcSet) {
      icons.push({
        id: generateId(),
        platform: "custom",
        imageUrl,
        url,
        ...(alt ? { alt } : {}),
      });
      continue;
    }
    if (platform !== undefined && srcSet) recognisedCustomSrc = true;
    if (platform === undefined) websiteFallback = true;
    icons.push({
      id: generateId(),
      platform: platform ?? "website",
      url,
    });
  }
  if (icons.length === 0) return empty();

  const notes: string[] = [];
  if (recognisedCustomSrc) notes.push(CUSTOM_SRC_NOTE);
  if (websiteFallback) notes.push(WEBSITE_ICON_NOTE);

  const align = parseAlign(readAttr(node, "align", map.resolve));
  return finish(
    createSocialIconsBlock({
      icons,
      ...(align ? { align } : {}),
      ...leafStyles(node, map),
    }),
    node,
    notes.length > 0
      ? report("standard-social", "social", "approximated", notes.join(" "))
      : report("standard-social", "social", "converted"),
  );
}

function convertTable(node: EasyEmailProNode, map: MapContext): Converted {
  const rows: TableRowData[] = [];
  // A cell holds inline HTML; markup it can't hold is flattened.
  let flattened = false;
  let hasHeaderRow = false;
  let first = true;
  for (const row of collectRows(node)) {
    const cells: TableCellData[] = [];
    let rowHasTh = false;
    for (const cell of row.children ?? []) {
      if (!isElement(cell) || !TABLE_CELL_TYPES.has(cell.type ?? "")) continue;
      if (cell.type === "th") rowHasTh = true;
      const html = toTableCellHtml(serialiseChildren(cell.children));
      if (html.flattened) flattened = true;
      cells.push({ id: generateId(), content: html.html });
    }
    if (cells.length === 0) continue;
    if (first) {
      hasHeaderRow = rowHasTh;
      first = false;
    }
    rows.push({ id: generateId(), cells });
  }
  if (rows.length === 0) return empty();

  const align = parseAlign(readAttr(node, "align", map.resolve));
  const color = parseColor(readAttr(node, "color", map.resolve));
  return finish(
    createTableBlock({
      rows,
      hasHeaderRow,
      ...(align ? { textAlign: align } : {}),
      ...(color ? { color } : {}),
      ...leafStyles(node, map),
    }),
    node,
    flattened
      ? report(
          "standard-table2",
          "table",
          "approximated",
          "Markup a table cell can't hold was flattened in one or more cells: paragraphs and list items became line breaks, and images and other elements were dropped.",
        )
      : report("standard-table2", "table", "converted"),
  );
}

function convertCountdown(node: EasyEmailProNode, map: MapContext): Converted {
  const blocks: Block[] = [];
  const entries: ImportReportEntry[] = [];
  const countdownVisibility = readVisibility(node);

  for (const child of node.children ?? []) {
    if (!isElement(child)) continue;
    const remapped = remapOverlay(child);
    if (!remapped) continue;
    const inner = convertLeaf(remapped, map);
    for (const block of inner.blocks) {
      // Hidden on a device when either the countdown or the overlay is.
      const visibility = intersectVisibility(
        countdownVisibility,
        block.visibility,
      );
      if (visibility) block.visibility = visibility;
      blocks.push(block);
    }
    for (const entry of inner.entries) {
      entries.push({
        sourceTag: "marketing-countdown",
        templaticalBlockType: entry.templaticalBlockType,
        status: "approximated",
        note: entry.note ? `${entry.note} marketing-countdown` : COUNTDOWN_NOTE,
      });
    }
  }

  const src = readAttr(node, "src", map.resolve);
  if (typeof src === "string" && !isUnset(src)) {
    const image = createImageBlock({
      src,
      ...leafStyles(node, map),
    });
    const visibility = readVisibility(node);
    if (visibility) image.visibility = visibility;
    blocks.push(image);
    entries.push({
      sourceTag: "marketing-countdown",
      templaticalBlockType: "image",
      status: "approximated",
      note: COUNTDOWN_NOTE,
    });
  }

  // Nothing disappears unreported: a timer with no GIF and no overlay still
  // gets an entry.
  if (entries.length === 0) {
    entries.push({
      sourceTag: "marketing-countdown",
      templaticalBlockType: null,
      status: "skipped",
      note: "marketing-countdown has no GIF src and no overlay text; nothing to import.",
    });
  }

  return { blocks, entries };
}

function convertVideo(node: EasyEmailProNode, map: MapContext): Converted {
  const url = firstUrl(node, map);
  if (!url) return convertUnknown(node, map);
  return finish(
    createVideoBlock({
      url,
      ...leafStyles(node, map),
    }),
    node,
    report("common-video", "video", "converted"),
  );
}

/** `raw` is `<mj-raw>{data.content}</mj-raw>`: the markup moves across as is. */
function convertRaw(node: EasyEmailProNode, map: MapContext): Converted {
  const content = node.data?.["content"];
  if (typeof content !== "string") return convertUnknown(node, map);
  return finish(
    createHtmlBlock({
      content,
      ...leafStyles(node, map),
    }),
    node,
    report("raw", "html", "converted"),
  );
}

function convertUnknown(node: EasyEmailProNode, map: MapContext): Converted {
  const sourceTag = node.type ?? "unknown";
  return finish(
    createHtmlBlock({
      content: JSON.stringify(node),
      ...leafStyles(node, map),
    }),
    node,
    report(
      sourceTag,
      "html",
      "html-fallback",
      `Unknown Easy Email Pro type "${noteValue(sourceTag)}"; preserved as HTML.`,
    ),
  );
}

function remapOverlay(child: EasyEmailProNode): EasyEmailProNode | null {
  if (child.type === "text") {
    return { ...child, type: "standard-paragraph" };
  }
  if (child.type === "standard-paragraph" || child.type === "standard-text") {
    return child;
  }
  if (typeof child.type === "string" && headingLevelFromType(child.type)) {
    return child;
  }
  return null;
}

function collectRows(node: EasyEmailProNode): EasyEmailProNode[] {
  const rows: EasyEmailProNode[] = [];
  for (const child of node.children ?? []) {
    if (!isElement(child)) continue;
    if (isTableRow(child)) {
      rows.push(child);
      continue;
    }
    for (const inner of child.children ?? []) {
      if (isElement(inner) && isTableRow(inner)) rows.push(inner);
    }
  }
  return rows;
}

function isTableRow(node: EasyEmailProNode): boolean {
  return node.type === "standard-table2-tr" || node.type === "tr";
}

function firstUrl(node: EasyEmailProNode, map: MapContext): string | undefined {
  for (const key of ["src", "href", "url"] as const) {
    const value = readAttr(node, key, map.resolve);
    if (typeof value === "string" && !isUnset(value)) return value;
  }
  return undefined;
}

/**
 * The platform named by the link host, then the image path. Undefined when
 * neither names one, so a missing image can stay `website` and a present
 * image can stay a custom icon.
 */
function inferPlatform(
  href: unknown,
  src: unknown,
): BuiltInSocialPlatform | undefined {
  const host = hostname(typeof href === "string" ? href : "");
  const fromHost = platformFromHost(host);
  if (fromHost) return fromHost;
  const path = pathOf(typeof src === "string" ? src : "");
  for (const platform of SOCIAL_PLATFORMS) {
    if (path.includes(platform)) return platform;
  }
  return undefined;
}

/** `domain` itself or a subdomain (`www.domain`, `m.domain`). */
function platformFromHost(host: string): BuiltInSocialPlatform | undefined {
  for (const [domain, platform] of SOCIAL_DOMAINS) {
    if (host === domain || host.endsWith(`.${domain}`)) return platform;
  }
  return undefined;
}

/**
 * An overlay is hidden wherever the countdown or the overlay itself is
 * hidden. No visibility on either side leaves the block unrestricted.
 */
function intersectVisibility(
  outer: BlockVisibility | undefined,
  inner: BlockVisibility | undefined,
): BlockVisibility | undefined {
  if (!outer) return inner;
  if (!inner) return outer;
  return {
    desktop: outer.desktop && inner.desktop,
    mobile: outer.mobile && inner.mobile,
  };
}

function hostname(href: string): string {
  const lower = href.toLowerCase();
  const scheme = lower.indexOf("://");
  const rest = scheme === -1 ? lower : lower.slice(scheme + 3);
  const end = rest.search(/[/?#]/);
  const hostport = end === -1 ? rest : rest.slice(0, end);
  const colon = hostport.indexOf(":");
  return colon === -1 ? hostport : hostport.slice(0, colon);
}

function pathOf(src: string): string {
  const lower = src.toLowerCase();
  const scheme = lower.indexOf("://");
  const rest = scheme === -1 ? lower : lower.slice(scheme + 3);
  const slash = rest.indexOf("/");
  return slash === -1 ? rest : rest.slice(slash);
}

function headingLevelFromType(
  type: string,
): { level: HeadingLevel; source: number } | null {
  if (!type.startsWith("standard-h")) return null;
  const raw = type.slice("standard-h".length);
  if (raw.length === 0) return null;
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code < 48 || code > 57) return null;
  }
  const source = Number(raw);
  if (!Number.isFinite(source) || source < 1) return null;
  const level = (source > 4 ? 4 : source) as HeadingLevel;
  return { level, source };
}

function leafStyles(
  node: EasyEmailProNode,
  map: MapContext,
): { styles: BlockStyles } {
  return {
    styles: {
      padding: readPadding((key) => readAttr(node, key, map.resolve)),
    },
  };
}

function finish(
  block: Block,
  node: EasyEmailProNode,
  entry: ImportReportEntry,
): Converted {
  const visibility = readVisibility(node);
  if (visibility) block.visibility = visibility;
  return { blocks: [block], entries: [entry] };
}

function readVisibility(node: EasyEmailProNode): BlockVisibility | undefined {
  if (node.visible === "desktop") return { desktop: true, mobile: false };
  if (node.visible === "mobile") return { desktop: false, mobile: true };
  return undefined;
}

function report(
  sourceTag: string,
  templaticalBlockType: string | null,
  status: ConversionStatus,
  note?: string,
): ImportReportEntry {
  return {
    sourceTag,
    templaticalBlockType,
    status,
    ...(note ? { note } : {}),
  };
}

function empty(): Converted {
  return { blocks: [], entries: [] };
}

function isElement(
  node: EasyEmailProNode | EasyEmailProTextNode,
): node is EasyEmailProNode {
  return typeof node.type === "string" && node.type !== "";
}

function isBorderEnabled(value: unknown): boolean {
  return value === true || value === "true";
}

/**
 * A button's `width` as `ButtonBlock.width`. A percentage is a share of the
 * column less the button's side padding, the box MJML sizes it against. The
 * 0 and 100 boundaries are that share rounded to two decimals: 100 is
 * `"full"`, above 100 is `"full"` with a clamp note, and 0 or below fits
 * the label with a note. A px width stays px. Anything else fits the label.
 */
function buttonWidth(value: unknown, notes: string[]): ButtonBlock["width"] {
  if (isUnset(value)) return undefined;
  const raw = String(value).trim();
  if (raw.endsWith("%")) {
    const parsed = parsePercent(raw);
    if (parsed === null) {
      notes.push(
        `Button width ${noteValue(raw)} could not be read; imported as fit to content.`,
      );
      return undefined;
    }
    const share = roundHundredths(parsed);
    if (share > 100) {
      notes.push(`Button width ${noteValue(raw)} was clamped to 100%.`);
      return "full";
    }
    if (share === 100) return "full";
    if (share <= 0) {
      notes.push(
        `Button width ${noteValue(raw)} has no usable size; imported as fit to content.`,
      );
      return undefined;
    }
    return `${share}%`;
  }
  return parsePx(value);
}

function parseAlign(value: unknown): "left" | "center" | "right" | undefined {
  if (typeof value !== "string") return undefined;
  const align = value.trim().toLowerCase();
  if (align === "left" || align === "center" || align === "right") return align;
  return undefined;
}

function asLineStyle(
  value: unknown,
): "solid" | "dashed" | "dotted" | undefined {
  if (typeof value !== "string") return undefined;
  const style = value.trim().toLowerCase();
  if (style === "solid" || style === "dashed" || style === "dotted") {
    return style;
  }
  return undefined;
}

function setString(value: unknown): string | undefined {
  if (typeof value !== "string" || isUnset(value)) return undefined;
  return value;
}

/** Button labels are plain text — strip tags the serialiser may have emitted. */
function stripTags(html: string): string {
  if (html === "") return "";
  return decodeEntities(removeTags(html)).trim();
}

function removeTags(html: string): string {
  let out = "";
  let i = 0;
  while (i < html.length) {
    const open = html.indexOf("<", i);
    if (open === -1) {
      out += html.slice(i);
      break;
    }
    out += html.slice(i, open);
    const tagEnd = findOpenTagEnd(html, open + 1);
    if (tagEnd === -1) {
      out += html.slice(open);
      break;
    }
    i = tagEnd + 1;
  }
  return out;
}

export function decodeEntities(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === "&") {
      let semi = i + 1;
      while (semi < text.length && semi - i <= 6 && text[semi] !== ";") {
        semi++;
      }
      if (semi < text.length && semi - i <= 6) {
        const mapped = ENTITIES[text.slice(i, semi + 1)];
        if (mapped !== undefined) {
          out += mapped;
          i = semi + 1;
          continue;
        }
      }
    }
    out += text[i];
    i++;
  }
  return out;
}
