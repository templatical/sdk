import { localeTag, set, text, warn } from "./localization";
import { lexicalToHtml } from "./lexical";
import {
  BUTTON_LINE_HEIGHT,
  createTitleBlock,
  createParagraphBlock,
  createImageBlock,
  createButtonBlock,
  createDividerBlock,
  createSpacerBlock,
  createHtmlBlock,
  createSocialIconsBlock,
  createMenuBlock,
  createVideoBlock,
  generateId,
  roundHundredths,
} from "@templatical/types";
import { findOpenTagEnd } from "@templatical/types/internal";
import type {
  Block,
  ButtonBlock,
  DividerBlock,
  HeadingLevel,
  ImageBlock,
  BuiltInSocialPlatform,
  SocialIcon,
  MenuItemData,
} from "@templatical/types";
import type {
  UnlayerContent,
  UnlayerContentValues,
  UnlayerImageSrc,
  ImportReportEntry,
} from "./types";
import {
  parseImageBorderRadius,
  parsePxValue,
  parseColor,
  parseFontFamily,
  parsePaddingShorthand,
  parseBorderObject,
  parseDividerWidth,
  isTransparentColor,
} from "./style-parser";

const SOCIAL_PLATFORM_MAP: Record<string, BuiltInSocialPlatform> = {
  facebook: "facebook",
  twitter: "twitter",
  x: "twitter",
  instagram: "instagram",
  linkedin: "linkedin",
  xing: "xing",
  youtube: "youtube",
  tiktok: "tiktok",
  pinterest: "pinterest",
  email: "email",
  mail: "email",
  whatsapp: "whatsapp",
  telegram: "telegram",
  discord: "discord",
  snapchat: "snapchat",
  reddit: "reddit",
  github: "github",
  dribbble: "dribbble",
  behance: "behance",
};

/** The body width when a template's `contentWidth` states no px value. */
export const DEFAULT_BODY_WIDTH = 600;

/** The template text colour when the body sets none. */
export const FALLBACK_TEXT_COLOR = "#1a1a1a";

/**
 * What the caller knows about where a content node lands.
 */
export interface ContentContext {
  /**
   * Width in px of the Templatical column the block renders in. Defaults to
   * `DEFAULT_BODY_WIDTH`.
   */
  columnWidth?: number;
  /**
   * The template's `textColor`, which every text block without a colour of
   * its own inherits. Defaults to `FALLBACK_TEXT_COLOR`.
   */
  textColor?: string;
  /**
   * The design's `schemaVersion`, which decides whether a top-level hide flag
   * still applies. Missing means an old design, where it does.
   */
  schemaVersion?: number;
}

type Align = "left" | "center" | "right";
type LineStyle = "solid" | "dashed" | "dotted";

function toAlign(value: string | undefined, fallback: Align = "left"): Align {
  if (value === "left" || value === "center" || value === "right") return value;
  return fallback;
}

/**
 * Strip every `<…>` from a button label and reject any stray `<` or `>`
 * left behind (e.g. a truncated `<script`). The original
 * `value.replace(/<[^>]*>/g, "")` was both polynomial-ReDoS over
 * `<<<<…` inputs and an incomplete sanitizer — an unterminated `<script`
 * would survive the strip. Downstream HTML-escapes the label at render
 * time, but stripping here keeps the imported JSON clean.
 */
function stripTagsPlain(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === "<") {
      const close = text.indexOf(">", i + 1);
      if (close === -1) {
        // Unterminated tag — discard the rest.
        break;
      }
      i = close + 1;
      continue;
    }
    if (text[i] === ">") {
      i++;
      continue;
    }
    out += text[i];
    i++;
  }
  return out;
}

function toLineStyle(
  value: string | undefined,
  fallback: LineStyle = "solid",
): LineStyle {
  if (value === "solid" || value === "dashed" || value === "dotted")
    return value;
  return fallback;
}

/** The `schemaVersion` from which Unlayer moved each top-level hide flag into `_override`. */
const HIDE_MOBILE_MOVED_AT = 3;
const HIDE_DESKTOP_MOVED_AT = 9;

/** `values._override[device][key]`, when it is a boolean. */
export function deviceOverride(
  values: object,
  device: string,
  key: string,
): boolean | undefined {
  const override = (values as { _override?: unknown })._override;
  if (typeof override !== "object" || override === null) return undefined;
  const settings = (override as Record<string, unknown>)[device];
  if (typeof settings !== "object" || settings === null) return undefined;
  const value = (settings as Record<string, unknown>)[key];
  return typeof value === "boolean" ? value : undefined;
}

/**
 * A device hide flag. Current designs keep it in `_override`; Unlayer's
 * editor only moves a top-level flag there for designs older than the
 * version that introduced it, and a later top-level flag hides nothing.
 */
function hidesOn(
  values: Record<string, unknown>,
  device: "mobile" | "desktop",
  schemaVersion: number | undefined,
): boolean {
  const key = device === "mobile" ? "hideMobile" : "hideDesktop";
  const override = deviceOverride(values, device, key);
  if (override !== undefined) return override;
  const movedAt =
    device === "mobile" ? HIDE_MOBILE_MOVED_AT : HIDE_DESKTOP_MOVED_AT;
  return (
    values[key] === true &&
    (typeof schemaVersion !== "number" || !(schemaVersion >= movedAt))
  );
}

/**
 * Unlayer's device hide flags, as `Block.visibility`. Visible on both leaves
 * it unset, which shows the block on desktop and mobile. Tablet hiding has no
 * equivalent; the converter warns about it.
 */
export function visibilityFrom(
  values: Record<string, unknown>,
  schemaVersion?: number,
): Block["visibility"] | undefined {
  const hideMobile = hidesOn(values, "mobile", schemaVersion);
  const hideDesktop = hidesOn(values, "desktop", schemaVersion);
  if (!hideMobile && !hideDesktop) return undefined;
  return { desktop: !hideDesktop, mobile: !hideMobile };
}

function withVisibility(
  block: Block,
  values: UnlayerContentValues,
  schemaVersion?: number,
): Block {
  const visibility = visibilityFrom(values, schemaVersion);
  if (visibility) block.visibility = visibility;
  return block;
}

/**
 * A CSS value placed in a double-quoted `style` attribute. `&`, `<`, `>` and
 * `"` stay inside that attribute.
 */
function encodeStyleAttr(value: string): string {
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

/** `center`, `right` and `justify` only. Anything else, including `left`, is unset. */
function paragraphAlign(value: string | undefined): string {
  if (value === "center" || value === "right" || value === "justify") {
    return `text-align: ${value}`;
  }
  return "";
}

/**
 * A weight the paragraph span may declare. `400` and `normal` are the
 * inherited weight, so they are unset. Anything else is dropped rather than
 * written into the style attribute.
 */
function fontWeightCss(
  value: string | number | null | undefined,
): string | undefined {
  if (typeof value === "number") value = String(value);
  if (typeof value !== "string") return undefined;
  if (value === "normal" || value === "400") return undefined;
  if (/^(bold|bolder|lighter|[1-9]00)$/.test(value)) return value;
  return undefined;
}

function makeStyles(values: UnlayerContentValues): Block["styles"] {
  const padding = parsePaddingShorthand(values.containerPadding);
  return {
    padding,
  };
}

/**
 * Apply Unlayer text-level styles as TipTap-compatible inline markup.
 * Mirrors the Beefree importer's helper but reads from Unlayer's flat
 * values shape rather than a CSS style record.
 */
function inlineStylesToHtml(
  html: string,
  values: UnlayerContentValues,
  textColor: string,
): string {
  const spanParts: string[] = [];
  const fontSize = parsePxValue(values.fontSize);
  if (fontSize && fontSize !== 16) spanParts.push(`font-size: ${fontSize}px`);
  const color = parseColor(values.color);
  if (color && color !== textColor) spanParts.push(`color: ${color}`);
  const fontWeight = fontWeightCss(values.fontWeight);
  if (fontWeight) spanParts.push(`font-weight: ${fontWeight}`);
  const fontFamily = parseFontFamily(values.fontFamily);
  if (fontFamily) spanParts.push(`font-family: ${fontFamily}`);

  const pStyle = paragraphAlign(values.textAlign);

  if (!pStyle && spanParts.length === 0) return html;

  const spanStyle = encodeStyleAttr(spanParts.join("; "));
  let result = html;

  if (pStyle) {
    const encodedAlign = encodeStyleAttr(pStyle);
    result = result
      .replace(
        /<p style="([^"]*)">/g,
        (_match, existing: string) =>
          `<p style="${existing}; ${encodedAlign}">`,
      )
      .replaceAll("<p>", `<p style="${encodedAlign}">`);
  }

  if (spanStyle) {
    result = wrapParagraphInner(result, spanStyle);
  }

  return result;
}

/**
 * Wrap the inner content of every `<p …>…</p>` with `<span style="…">…</span>`.
 *
 * Hand-rolled linear scanner instead of `/<p([^>]*)>([\s\S]*?)<\/p>/g` because
 * the regex is polynomial-ReDoS: the engine retries `[\s\S]*?<\/p>` at every
 * `<p` start, so inputs like `<p>a<p>a<p>a…` (no `</p>` ever) cost O(n²).
 * The scanner advances `i` monotonically via `indexOf`, keeping the work
 * strictly O(n). The open tag ends at `findOpenTagEnd`, so a `>` inside a
 * quoted attribute does not end it, and that scan only moves forward too.
 */
function wrapParagraphInner(html: string, spanStyle: string): string {
  let out = "";
  let i = 0;
  while (i < html.length) {
    const open = html.indexOf("<p", i);
    if (open === -1) {
      out += html.substring(i);
      break;
    }
    const afterTagName = html[open + 2];
    if (
      afterTagName !== ">" &&
      afterTagName !== " " &&
      afterTagName !== "\t" &&
      afterTagName !== "\n" &&
      afterTagName !== "\r" &&
      afterTagName !== "/"
    ) {
      out += html.substring(i, open + 2);
      i = open + 2;
      continue;
    }
    const openEnd = findOpenTagEnd(html, open + 2);
    if (openEnd === -1) {
      out += html.substring(i);
      break;
    }
    const closeStart = html.indexOf("</p>", openEnd + 1);
    if (closeStart === -1) {
      out += html.substring(i);
      break;
    }
    const inner = html.substring(openEnd + 1, closeStart);
    out += html.substring(i, openEnd + 1);
    out += `<span style="${spanStyle}">${inner}</span></p>`;
    i = closeStart + 4;
  }
  return out;
}

function ensureParagraphWrapped(html: string): string {
  if (!html) return "<p></p>";
  if (/<p[\s>]/i.test(html)) return html;
  return `<p>${html}</p>`;
}

function convertText(
  values: UnlayerContentValues,
  textColor: string,
  droppedUrls: string[],
): Block {
  const html =
    lexicalToHtml(values.textJson, (url) => droppedUrls.push(url)) ??
    ensureParagraphWrapped(values.text ?? "");

  return createParagraphBlock({
    content: inlineStylesToHtml(html, values, textColor),
    styles: makeStyles(values),
  });
}

function parseHeadingLevel(tag: string | undefined): HeadingLevel {
  if (!tag) return 2;
  const match = tag.match(/^h(\d)$/i);
  if (match) {
    const num = Number(match[1]);
    if (num >= 1 && num <= 4) return num as HeadingLevel;
  }
  return 2;
}

function convertHeading(values: UnlayerContentValues): Block {
  const text = values.text ?? "";
  const stripped = text.replace(/^<h\d[^>]*>|<\/h\d>$/gi, "");
  const content = stripped ? `<p>${stripped}</p>` : "<p></p>";

  return createTitleBlock({
    content,
    level: parseHeadingLevel(values.headingType),
    color: parseColor(values.color) || undefined,
    textAlign: toAlign(values.textAlign),
    fontFamily: parseFontFamily(values.fontFamily) || undefined,
    styles: makeStyles(values),
  });
}

/**
 * The width Unlayer shows an image at, as `ImageBlock.width`. `src.width` is
 * the file's own size: with `autoWidth` (the default) the image is shown at
 * that size capped at the column, without it at `maxWidth`, a percentage of
 * the column. `room` is the column less the image's side padding. No width, or
 * one that reaches `room`, is `"full"`.
 *
 * A percentage under 100% becomes px of `room`, which keeps its size on a
 * phone where a percentage would shrink with the column, so it pushes a note.
 */
function resolveImageWidth(
  src: UnlayerImageSrc | undefined,
  room: number,
  notes: string[],
): ImageBlock["width"] {
  if (src?.autoWidth === false) {
    const raw = (src.maxWidth ?? "").trim();
    const parsed = raw ? parseDividerWidth(raw) : undefined;
    if (!parsed || parsed.value <= 0) {
      if (raw) {
        notes.push(
          `Image maxWidth "${raw}" could not be read; imported as full width.`,
        );
      }
      return "full";
    }
    let px = Math.round(
      parsed.unit === "%" ? (room * parsed.value) / 100 : parsed.value,
    );
    // A positive width can round to 0. 0 is not a width the image can draw.
    const floored = room > 0 && px < 1;
    if (floored) px = 1;
    if (px >= room) {
      if (floored || (room > 0 && parsed.unit === "%" && parsed.value < 100)) {
        notes.push(
          parsed.unit === "%"
            ? `Unlayer shows this image at ${raw} of its column; imported as full width.`
            : `Unlayer shows this image at ${raw}; imported as full width after rounding up to the smallest drawable width.`,
        );
      }
      return "full";
    }
    if (parsed.unit === "%") {
      notes.push(
        `Unlayer shows this image at ${raw} of its column; imported as ${px}px, which keeps its size on a phone.`,
      );
    } else if (floored) {
      notes.push(
        `Unlayer shows this image at ${raw}; imported as ${px}px, the smallest drawable width.`,
      );
    }
    return px;
  }

  const natural = src?.width ? Math.round(src.width) : 0;
  return natural <= 0 || natural >= room ? "full" : natural;
}

function convertImage(
  values: UnlayerContentValues,
  columnWidth: number,
): { block: Block; notes: string[] } {
  const src = values.src;
  const action = values.action?.values;
  const styles = makeStyles(values);
  const notes: string[] = [];
  const room = columnWidth - styles.padding.left - styles.padding.right;
  const width = resolveImageWidth(src, room, notes);

  // `src.width` and `src.height` are the file's size, so the height is never
  // carried over: the image keeps its aspect ratio at the width it is shown
  // at. A percentage radius resolves against that shown size, and only when
  // Unlayer stated the file's width.
  const shownWidth = width === "full" ? room : width;
  const shownHeight =
    src?.width && src.height
      ? Math.round((src.height * shownWidth) / src.width)
      : undefined;

  const fileWidth = src?.width ? Math.round(src.width) : 0;
  const fileHeight = src?.height ? Math.round(src.height) : 0;

  return {
    block: createImageBlock({
      src: src?.url || "",
      alt: values.altText || "",
      width,
      // The file's size feeds the editor's aspect-ratio lock; never rendered.
      ...(fileWidth > 0 && fileHeight > 0
        ? { naturalWidth: fileWidth, naturalHeight: fileHeight }
        : {}),
      borderRadius: parseImageBorderRadius(
        values.borderRadius,
        src?.width ? shownWidth : undefined,
        shownHeight,
      ),
      align: toAlign(values.textAlign, "center"),
      linkUrl: action?.href || undefined,
      linkOpenInNewTab: action?.target === "_blank" || undefined,
      styles,
    }),
    notes,
  };
}

/**
 * A button's width from Unlayer's `size`. With `autoWidth` unset or `true`
 * (Unlayer's default) the button fits its label, whatever `width` holds.
 * With `autoWidth: false`, `width` is a share of the column less the
 * button's `containerPadding`, the box `ButtonBlock.width` measures a
 * percentage against. The 0 and 100 boundaries are that share rounded to
 * two decimals: 100 is `"full"`, above 100 is `"full"` with a clamp note,
 * and 0 fits the label with a note. A width that is not a percentage fits
 * the label with a note.
 */
function buttonWidth(
  size: UnlayerContentValues["size"],
  notes: string[],
): ButtonBlock["width"] {
  if (size?.autoWidth !== false) return undefined;
  const raw = String(size.width ?? "").trim();
  const percent = /^(\d+(?:\.\d+)?)\s*%$/.exec(raw);
  if (!percent) {
    notes.push(
      raw
        ? `Button width "${raw}" is not a percentage; imported as fit to content.`
        : "Button width is not set; imported as fit to content.",
    );
    return undefined;
  }
  const share = roundHundredths(Number(percent[1]));
  if (share > 100) {
    notes.push(`Button width ${raw} was clamped to 100%.`);
    return "full";
  }
  if (share === 100) return "full";
  if (share === 0) {
    notes.push(
      `Button width ${raw} has no usable size; imported as fit to content.`,
    );
    return undefined;
  }
  return `${share}%`;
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
 * A note for a colour that paints nothing. It imports unset, so the block's
 * default shows where the source drew nothing.
 */
function hiddenColorNote(
  value: string | undefined,
  what: string,
  fallback: string,
): string | undefined {
  return value !== undefined &&
    isTransparentColor(value) &&
    parseColor(value) === ""
    ? `The ${what} "${value}" draws nothing; it imports as ${fallback}.`
    : undefined;
}

function headingEntry(
  type: string,
  values: UnlayerContentValues,
): ImportReportEntry {
  const hidden = hiddenColorNote(
    values.color,
    "text colour",
    "the default title colour",
  );
  return {
    unlayerContentType: type,
    templaticalBlockType: "title",
    status: hidden ? "approximated" : "converted",
    ...(hidden ? { note: hidden } : {}),
  };
}

function convertButton(values: UnlayerContentValues): {
  block: Block;
  notes: string[];
} {
  const colors = values.buttonColors ?? {};
  const padding = values.padding
    ? parsePaddingShorthand(values.padding)
    : { top: 12, right: 24, bottom: 12, left: 24 };
  const label = stripTagsPlain(values.text ?? "Button");
  const linkValues = values.href?.values;
  const notes: string[] = [];
  const width = buttonWidth(values.size, notes);
  const fontSize = parsePxValue(values.fontSize) || 16;
  const lineHeight = readButtonLineHeight(values.lineHeight, fontSize, notes);
  for (const note of [
    hiddenColorNote(colors.color, "label colour", "white text"),
    hiddenColorNote(
      colors.backgroundColor,
      "button fill",
      "the default fill #4f46e5",
    ),
  ]) {
    if (note) notes.push(note);
  }

  const block = createButtonBlock({
    text: label,
    url: linkValues?.href || "#",
    openInNewTab: linkValues?.target === "_blank" || undefined,
    backgroundColor: parseColor(colors.backgroundColor) || "#4f46e5",
    textColor: parseColor(colors.color) || "#ffffff",
    borderRadius: parsePxValue(values.borderRadius),
    fontSize,
    ...(lineHeight !== undefined ? { lineHeight } : {}),
    fontFamily: parseFontFamily(values.fontFamily) || undefined,
    align: toAlign(values.textAlign, "center"),
    buttonPadding: padding,
    ...(width !== undefined ? { width } : {}),
    styles: makeStyles(values),
  });
  return { block, notes };
}

/**
 * `"full"` when the divider spans its column: no width, `100%`, or a px width
 * that reaches `room`, the span the column leaves the line. Any other
 * percentage stays a percentage, clamped to 0–100%.
 */
function resolveDividerWidth(
  value: string | number | undefined,
  room: number,
  notes: string[],
): DividerBlock["width"] {
  const raw = String(value ?? "").trim();
  if (!raw) return "full";

  const parsed = parseDividerWidth(typeof value === "number" ? value : raw);
  if (!parsed) {
    notes.push(
      `Divider width "${raw}" could not be read; imported as full width.`,
    );
    return "full";
  }

  if (parsed.unit === "%") {
    const percent = Math.min(100, Math.max(0, parsed.value));
    if (percent !== parsed.value) {
      notes.push(`Divider width ${raw} was clamped to ${percent}%.`);
    }
    // Two decimals keep the value inside `DividerPercentWidth`'s pattern,
    // which a float printed in exponent form would leave.
    const share = Math.round(percent * 100) / 100;
    return share === 100 ? "full" : `${share}%`;
  }

  const px = Math.max(0, Math.round(parsed.value));
  if (px !== Math.round(parsed.value)) {
    notes.push(`Divider width ${raw} was clamped to 0px.`);
  }
  return px >= room ? "full" : px;
}

/**
 * Unlayer places a partial divider by `textAlign`, centred by default.
 * Templatical centres every divider, so a left- or right-aligned partial one
 * comes back with a note.
 */
function convertDivider(
  values: UnlayerContentValues,
  columnWidth: number,
): { block: Block; notes: string[] } {
  const border = parseBorderObject(values.border);
  const styles = makeStyles(values);
  const notes: string[] = [];
  // `mj-divider` draws 100% across the column less the divider's own side
  // padding, so a px width that reaches that span renders as "full" does.
  const room = columnWidth - styles.padding.left - styles.padding.right;
  const width = resolveDividerWidth(values.width, room, notes);

  const align = values.textAlign;
  if (width !== "full" && (align === "left" || align === "right")) {
    notes.push(
      `Unlayer aligns this divider ${align}; Templatical centres every divider.`,
    );
  }

  return {
    block: createDividerBlock({
      lineStyle: toLineStyle(border.style),
      color: border.color,
      thickness: border.width || 1,
      width,
      styles,
    }),
    notes,
  };
}

/**
 * The room a divider that draws no line takes: its top and bottom padding plus
 * the width of a transparent border. `undefined` when the line is drawn.
 */
function undrawnDividerHeight(
  values: UnlayerContentValues,
): number | undefined {
  const border = parseBorderObject(values.border);
  if (border.drawn) return undefined;
  const padding = parsePaddingShorthand(values.containerPadding);
  return padding.top + border.width + padding.bottom;
}

/**
 * A divider that draws no line, as a spacer of the same height. A spacer
 * renders no padding, so the divider's padding goes into the height.
 */
function convertUndrawnDivider(height: number): Block {
  return createSpacerBlock({
    height,
    styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
  });
}

function convertSpacer(values: UnlayerContentValues): Block {
  const padding = parsePaddingShorthand(values.containerPadding);
  const height =
    parsePxValue((values as { height?: string | number }).height) ||
    padding.top + padding.bottom ||
    24;

  return createSpacerBlock({
    height,
    styles: makeStyles(values),
  });
}

function convertHtml(values: UnlayerContentValues): Block {
  return createHtmlBlock({
    content: values.html ?? "",
    styles: makeStyles(values),
  });
}

function convertSocial(
  values: UnlayerContentValues,
  warnings: string[],
): Block {
  const iconList = values.icons?.icons ?? [];
  const icons: SocialIcon[] = [];

  for (const unlayerIcon of iconList) {
    const id = (unlayerIcon.name ?? "").toLowerCase();
    // Own properties only. `constructor` and the other Object.prototype names
    // are not platforms.
    const platform = Object.hasOwn(SOCIAL_PLATFORM_MAP, id)
      ? SOCIAL_PLATFORM_MAP[id]
      : undefined;

    if (!platform) {
      warnings.push(
        `Unrecognized social icon "${unlayerIcon.name || id}" was skipped.`,
      );
      continue;
    }

    icons.push({
      id: generateId(),
      platform,
      url: unlayerIcon.url || "#",
    });
  }

  return createSocialIconsBlock({
    icons,
    align: toAlign(values.textAlign, "center"),
    styles: makeStyles(values),
  });
}

function convertVideo(values: UnlayerContentValues): Block {
  return createVideoBlock({
    url: values.videoUrl || "",
    thumbnailUrl: values.thumbnailUrl || "",
    alt: values.altText || "",
    width: 600,
    align: toAlign(values.textAlign, "center"),
    styles: makeStyles(values),
  });
}

function convertMenu(values: UnlayerContentValues): Block {
  const menu = values.menu;
  const items: MenuItemData[] = (menu?.items ?? []).map((item) => ({
    id: generateId(),
    text: item.text || "",
    url: item.link?.values?.href || "#",
    openInNewTab: item.link?.values?.target === "_blank",
    bold: false,
    underline: false,
  }));

  return createMenuBlock({
    items,
    separator: values.separator || "|",
    separatorColor: "#999999",
    fontSize: parsePxValue(values.fontSize) || 14,
    color: parseColor(values.color) || undefined,
    fontFamily: parseFontFamily(values.fontFamily) || undefined,
    textAlign: toAlign(values.textAlign, "center"),
    styles: makeStyles(values),
  });
}

function convertHtmlFallback(content: UnlayerContent, comment: string): Block {
  const safe = comment.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return createHtmlBlock({
    content: `<div style="padding:12px;border:1px dashed #d1d5db;border-radius:6px;background:#fafafa;color:#6b7280;font-family:sans-serif;font-size:13px;">${safe}</div>`,
    // A fallback node may carry no values at all, like any other node here.
    styles: makeStyles(content.values ?? ({} as UnlayerContentValues)),
  });
}

/** Record each removed href and mark the paragraph's loss of link fidelity. */
function reportDroppedLexicalLinks(
  urls: string[],
  warnings: string[],
  entry: ImportReportEntry,
  locale?: string,
): void {
  if (urls.length === 0) return;
  const location = locale ? ` in language "${locale}"` : "";
  for (const url of urls)
    warnings.push(
      `Dropped unsafe Lexical link URL ${JSON.stringify(url)}${location}; kept link text.`,
    );
  entry.status = "approximated";
  const note = "An unsafe Lexical link URL was dropped; its text was kept.";
  entry.note = entry.note ? `${entry.note} ${note}` : note;
}

/**
 * Converts a single Unlayer content node to a Templatical block.
 * Returns the block and a report entry.
 */
function convertContentBase(
  content: UnlayerContent,
  warnings: string[],
  context: ContentContext = {},
): { block: Block; entry: ImportReportEntry } {
  const type = content.type;
  const values = content.values ?? ({} as UnlayerContentValues);
  const columnWidth = context.columnWidth ?? DEFAULT_BODY_WIDTH;
  const textColor = context.textColor ?? FALLBACK_TEXT_COLOR;

  switch (type) {
    case "text":
    case "paragraph": {
      const droppedUrls: string[] = [];
      const block = withVisibility(
        convertText(values, textColor, droppedUrls),
        values,
        context.schemaVersion,
      );
      const hidden = hiddenColorNote(
        values.color,
        "text colour",
        "the template's text colour",
      );
      const entry: ImportReportEntry = {
        unlayerContentType: type,
        templaticalBlockType: "paragraph",
        status: hidden ? "approximated" : "converted",
        ...(hidden ? { note: hidden } : {}),
      };
      reportDroppedLexicalLinks(droppedUrls, warnings, entry);
      return {
        block,
        entry,
      };
    }
    case "heading":
      return {
        block: withVisibility(
          convertHeading(values),
          values,
          context.schemaVersion,
        ),
        entry: headingEntry(type, values),
      };
    case "image": {
      const { block, notes } = convertImage(values, columnWidth);
      return {
        block: withVisibility(block, values, context.schemaVersion),
        entry: {
          unlayerContentType: type,
          templaticalBlockType: "image",
          status: notes.length > 0 ? "approximated" : "converted",
          ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
        },
      };
    }
    case "button": {
      const { block, notes } = convertButton(values);
      return {
        block: withVisibility(block, values, context.schemaVersion),
        entry: {
          unlayerContentType: type,
          templaticalBlockType: "button",
          status: notes.length > 0 ? "approximated" : "converted",
          ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
        },
      };
    }
    case "divider": {
      const height = undrawnDividerHeight(values);
      if (height !== undefined) {
        return {
          block: withVisibility(
            convertUndrawnDivider(height),
            values,
            context.schemaVersion,
          ),
          entry: {
            unlayerContentType: type,
            templaticalBlockType: "spacer",
            status: "converted",
            note: `The divider draws no line; imported as a ${height}px spacer.`,
          },
        };
      }
      const { block, notes } = convertDivider(values, columnWidth);
      return {
        block: withVisibility(block, values, context.schemaVersion),
        entry: {
          unlayerContentType: type,
          templaticalBlockType: "divider",
          status: notes.length > 0 ? "approximated" : "converted",
          ...(notes.length > 0 ? { note: notes.join(" ") } : {}),
        },
      };
    }
    case "spacer":
      return {
        block: withVisibility(
          convertSpacer(values),
          values,
          context.schemaVersion,
        ),
        entry: {
          unlayerContentType: type,
          templaticalBlockType: "spacer",
          status: "converted",
        },
      };
    case "html":
      return {
        block: withVisibility(
          convertHtml(values),
          values,
          context.schemaVersion,
        ),
        entry: {
          unlayerContentType: type,
          templaticalBlockType: "html",
          status: "converted",
        },
      };
    case "menu":
      return {
        block: withVisibility(
          convertMenu(values),
          values,
          context.schemaVersion,
        ),
        entry: {
          unlayerContentType: type,
          templaticalBlockType: "menu",
          status: "approximated",
          note: "Menu styles map approximately; review spacing and separator color.",
        },
      };
    case "social":
      return {
        block: withVisibility(
          convertSocial(values, warnings),
          values,
          context.schemaVersion,
        ),
        entry: {
          unlayerContentType: type,
          templaticalBlockType: "social",
          status: "converted",
        },
      };
    case "video":
      return {
        block: withVisibility(
          convertVideo(values),
          values,
          context.schemaVersion,
        ),
        entry: {
          unlayerContentType: type,
          templaticalBlockType: "video",
          status: "converted",
        },
      };
    case "timer":
      return {
        block: withVisibility(
          convertHtmlFallback(
            content,
            "Unlayer timer block: rebuild manually in Templatical",
          ),
          values,
          context.schemaVersion,
        ),
        entry: {
          unlayerContentType: type,
          templaticalBlockType: "html",
          status: "html-fallback",
          note: "Timer modules have no direct Templatical equivalent; placeholder HTML inserted.",
        },
      };
    default:
      return {
        block: withVisibility(
          convertHtmlFallback(
            content,
            `Unsupported Unlayer content type: ${type}`,
          ),
          values,
          context.schemaVersion,
        ),
        entry: {
          unlayerContentType: type,
          templaticalBlockType: "html",
          status: "html-fallback",
          note: `Unknown content type "${type}" converted to HTML block.`,
        },
      };
  }
}

/**
 * The report entry for an item the assembler drops before conversion, or
 * `undefined` when conversion decides. A divider that draws no line and takes
 * no space is skipped here. A form is skipped by `convertContent`, which
 * returns no block.
 */
export function skippedContentEntry(
  content: UnlayerContent,
): ImportReportEntry | undefined {
  if (content.type !== "divider") return undefined;
  if (undrawnDividerHeight(content.values ?? {}) !== 0) return undefined;
  return {
    unlayerContentType: content.type,
    templaticalBlockType: null,
    status: "skipped",
    note: "The divider draws no line and takes no space.",
  };
}

/** Fields a translation may override. Every other key stays on the base block. */
function supportedLanguageKeys(type: Block["type"]): readonly string[] {
  if (type === "paragraph" || type === "title") return ["text", "textJson"];
  if (type === "button") return ["text"];
  if (type === "image") return ["altText", "src"];
  if (type === "menu") return ["menu"];
  return [];
}

function isLanguageValues(value: unknown): value is UnlayerContentValues {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Item keys, in order, when every item has its own non-empty key.
 * A missing, blank or repeated key cannot identify an item, so the caller
 * keeps the positional mapping keyless exports use.
 */
function menuKeys(items: readonly { key?: string }[]): string[] | undefined {
  if (items.length === 0) return undefined;
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const key = item.key;
    if (typeof key !== "string" || key === "" || seen.has(key))
      return undefined;
    seen.add(key);
    keys.push(key);
  }
  return keys;
}

function warnUnmappedMenuItemFields(
  warnings: string[],
  locale: string,
  item: object,
  matchedByKey: boolean,
): void {
  for (const field of Object.keys(item)) {
    if (field === "text" || (matchedByKey && field === "key")) continue;
    warn(
      warnings,
      `Dropped language "${locale}" key "${field}": no language mapping for this format.`,
    );
  }
}

function writeMenuItemText(
  block: Extract<Block, { type: "menu" }>,
  locale: string,
  index: number,
  item: { text?: unknown },
  warnings: string[],
  matchedByKey: boolean,
): void {
  warnUnmappedMenuItemFields(warnings, locale, item, matchedByKey);
  if (typeof item.text !== "string") return;
  const source = block.items[index];
  text(block, locale, `items.${source.id}.text`, source.text, item.text);
}

export function convertContent(
  content: UnlayerContent,
  warnings: string[],
  context: ContentContext = {},
): { block?: Block; entry: ImportReportEntry } {
  // A form has no Templatical block. Callers record this entry and emit nothing.
  if (content.type === "form") {
    return {
      entry: {
        unlayerContentType: content.type,
        templaticalBlockType: null,
        status: "skipped",
        note: "Unlayer forms have no Templatical equivalent and are skipped. Most email clients block form submission anyway.",
      },
    };
  }
  const result = convertContentBase(content, warnings, context);
  const { block } = result;
  // Templatical has no tablet view, so a block hidden on tablets shows there.
  if (deviceOverride(content.values ?? {}, "tablet", "hideTablet") === true) {
    if (result.entry.status === "converted")
      result.entry.status = "approximated";
    const note = "Tablet hiding was dropped; the block shows on tablets.";
    result.entry.note = result.entry.note
      ? `${result.entry.note} ${note}`
      : note;
  }
  const languages = content.values?._languages as
    Record<string, unknown> | undefined;
  for (const [code, raw] of Object.entries(languages ?? {})) {
    const locale = localeTag(code, warnings);
    if (!locale) continue;
    if (!isLanguageValues(raw)) {
      warn(
        warnings,
        `Dropped language "${locale}" on "${content.type}": the translation is not an object.`,
      );
      continue;
    }
    const values = raw;
    if (block.type === "html") {
      warn(
        warnings,
        `Dropped language "${locale}" on "${content.type}": target converted to HTML fallback.`,
      );
      continue;
    }
    // A translation overrides only the fields this importer maps. Other keys
    // stay on the base block and are reported below, so a translated colour
    // cannot restyle text the warning says was dropped.
    const merged: UnlayerContentValues = { ...content.values };
    for (const key of supportedLanguageKeys(block.type)) {
      if (Object.hasOwn(values, key)) merged[key] = values[key];
    }
    const hasTranslatedContent =
      (block.type === "paragraph" || block.type === "title") &&
      (values.text !== undefined || values.textJson !== undefined);
    const droppedTranslatedUrls: string[] = [];
    const translatedContent = hasTranslatedContent
      ? ((block.type === "paragraph"
          ? lexicalToHtml(values.textJson, (url) =>
              droppedTranslatedUrls.push(url),
            )
          : null) ?? (typeof values.text === "string" ? values.text : null))
      : null;
    if (hasTranslatedContent) {
      reportDroppedLexicalLinks(
        droppedTranslatedUrls,
        warnings,
        result.entry,
        locale,
      );
      // Text fallback belongs to this language, never to the default's values.
      merged.text = typeof values.text === "string" ? values.text : undefined;
      merged.textJson = values.textJson;
      if (translatedContent === null)
        warn(
          warnings,
          `Dropped language "${locale}" on "${content.type}": unreadable translated text.`,
        );
    }
    const translated = convertContentBase(
      { ...content, values: merged },
      [],
      context,
    ).block;
    if (
      (block.type === "paragraph" || block.type === "title") &&
      (translated.type === "paragraph" || translated.type === "title") &&
      translatedContent !== null
    )
      text(block, locale, "content", block.content, translated.content);
    if (
      block.type === "button" &&
      translated.type === "button" &&
      values.text !== undefined
    )
      text(block, locale, "text", block.text, translated.text);
    if (block.type === "image" && translated.type === "image") {
      if (values.altText !== undefined)
        text(block, locale, "alt", block.alt, translated.alt);
      if (values.src?.url !== undefined)
        set(block, locale, "src", translated.src);
    }
    if (block.type === "menu" && values.menu?.items) {
      const translatedItems = values.menu.items;
      const baseKeys = menuKeys(content.values.menu?.items ?? []);
      const translatedKeys = menuKeys(translatedItems);
      // Both lists identify every item with its own key, so a translation
      // follows that key. Keyless exports stay positional below.
      if (baseKeys && translatedKeys) {
        const baseIndex = new Map(baseKeys.map((key, index) => [key, index]));
        translatedItems.forEach((item, index) => {
          const key = translatedKeys[index];
          const sourceIndex = baseIndex.get(key);
          if (sourceIndex === undefined) {
            warnUnmappedMenuItemFields(warnings, locale, item, true);
            warn(
              warnings,
              `Dropped language "${locale}" menu item "${key}": no matching source item.`,
            );
            return;
          }
          writeMenuItemText(block, locale, sourceIndex, item, warnings, true);
        });
      } else if (translatedItems.length !== block.items.length) {
        warn(
          warnings,
          `Dropped language "${locale}" menu translation: item count differs from the source.`,
        );
      } else {
        translatedItems.forEach((item, index) => {
          writeMenuItemText(block, locale, index, item, warnings, false);
        });
      }
    }
    const known = supportedLanguageKeys(block.type);
    for (const key of Object.keys(values).filter((key) => !known.includes(key)))
      warn(
        warnings,
        `Dropped language "${locale}" key "${key}": no language mapping for this format.`,
      );
  }
  return result;
}
