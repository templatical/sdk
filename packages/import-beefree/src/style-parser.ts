import type {
  BackgroundImage,
  BackgroundPositionX,
  BackgroundPositionY,
  BackgroundSize,
  SpacingValue,
} from "@templatical/types";

/**
 * Parses CSS-like style values from Beefree descriptors.
 */

/**
 * The CSS-wide keywords. Each one defers to the cascade instead of naming a
 * value, and a block field that carried one would reach the renderer
 * verbatim, so the parsers read them as unset and the caller's fallback
 * applies.
 */
const CSS_WIDE_KEYWORDS = new Set(["inherit", "initial", "unset", "revert"]);

function isCssWideKeyword(value: string): boolean {
  return CSS_WIDE_KEYWORDS.has(value.trim().toLowerCase());
}

export function parsePxValue(value: string | undefined): number {
  if (!value) return 0;
  const match = value.match(/^(-?\d+(?:\.\d+)?)\s*px/);
  return match ? Math.round(parseFloat(match[1])) : 0;
}

/**
 * An image's corner radius in px, or `undefined` for square corners.
 *
 * Accepts a percentage as well as a px length, because `border-radius: 50%` is
 * the idiomatic way to write a circular avatar and the block stores px only. A
 * percentage resolves against the shorter rendered side, which is what turns a
 * square image into a circle and a wide one into a pill.
 *
 * `width` and `height` must be the dimensions actually read from the source. A
 * percentage with neither known is dropped rather than resolved against the
 * caller's fallback width, which would invent a radius the template never
 * expressed. A non-positive result is dropped for the same reason a px `0` is:
 * both mean square, and only absence keeps it out of the exported JSON.
 */
export function parseImageBorderRadius(
  value: string | undefined,
  width: number | undefined,
  height: number | undefined,
): number | undefined {
  if (!value) return undefined;

  // Deliberately no `-?`: a negative percentage falls through to the px parse,
  // which rejects it too.
  const percent = value.trim().match(/^(\d+(?:\.\d+)?)\s*%$/);
  if (percent) {
    const side = Math.min(width ?? Infinity, height ?? Infinity);
    if (!Number.isFinite(side)) return undefined;
    const radius = Math.round((parseFloat(percent[1]) / 100) * side);
    return radius > 0 ? radius : undefined;
  }

  const px = parsePxValue(value);
  return px > 0 ? px : undefined;
}

const RGB_COLOR =
  /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+%?)\s*)?\)$/;

function rgbToHex(r: number, g: number, b: number): string {
  const hex = (n: number) =>
    Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/**
 * A color as lowercase 6-digit hex where it is hex or an opaque rgb()/rgba(),
 * a partly transparent one as `rgba(r, g, b, a)` with a numeric alpha (a
 * percentage alpha too), otherwise as written.
 *
 * `""` means unset: returned for transparent, `none`, the CSS-wide keywords
 * and an rgba() alpha of 0, so the caller's fallback applies.
 */
export function parseColor(value: string | undefined): string {
  if (!value) return "";

  const trimmed = value.trim();
  const keyword = trimmed.toLowerCase();
  if (
    keyword === "transparent" ||
    keyword === "none" ||
    isCssWideKeyword(keyword)
  )
    return "";

  // Already a valid hex color
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();

  // 3-digit hex → 6-digit
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }

  const rgb = RGB_COLOR.exec(keyword);
  if (rgb) {
    const raw = rgb[4];
    const alpha =
      raw === undefined
        ? 1
        : raw.endsWith("%")
          ? Number(raw.slice(0, -1)) / 100
          : Number(raw);
    if (!Number.isFinite(alpha) || alpha === 0) return "";
    // One spelling per colour, so two writings of it compare equal.
    if (alpha < 1) {
      const [r, g, b] = [rgb[1], rgb[2], rgb[3]].map((c) =>
        Math.min(255, Number(c)),
      );
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return rgbToHex(Number(rgb[1]), Number(rgb[2]), Number(rgb[3]));
  }

  // Return as-is for named colors, hsl(), etc.
  return trimmed;
}

/**
 * Whether a CSS colour paints nothing: `transparent`, or an alpha of 0 in a
 * hex (`#rgba`, `#rrggbbaa`) or functional (`rgba()`, `hsl(… / 0%)`) colour.
 */
export function isTransparentColor(value: string | undefined): boolean {
  if (!value) return false;
  const color = value.trim().toLowerCase();
  if (color === "transparent") return true;

  const hex = color.match(
    /^#(?:[0-9a-f]{3}([0-9a-f])|[0-9a-f]{6}([0-9a-f]{2}))$/,
  );
  if (hex) return /^0+$/.test(hex[1] ?? hex[2]);

  const fn = color.match(/^(?:rgb|hsl)a?\(([\s\S]*)\)$/);
  if (!fn) return false;
  const alpha = fn[1].includes("/") ? fn[1].split("/")[1] : fn[1].split(",")[3];
  if (alpha === undefined) return false;
  const opacity = parseFloat(alpha);
  return Number.isFinite(opacity) && opacity <= 0;
}

const BORDER_STYLES = new Set([
  "none",
  "hidden",
  "dotted",
  "dashed",
  "solid",
  "double",
  "groove",
  "ridge",
  "inset",
  "outset",
]);

const BORDER_WIDTH_KEYWORDS: Record<string, number> = {
  thin: 1,
  medium: 3,
  thick: 5,
};

/** Split on whitespace outside parentheses, so `rgba(0, 0, 0, 0)` is one part. */
function splitShorthand(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of value.trim()) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && /\s/.test(ch)) {
      if (current) parts.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  if (current) parts.push(current);
  return parts;
}

/**
 * A `border-top` shorthand, its parts in any order. `width` is the room the
 * border takes, so a `none` or `hidden` border has none. `drawn` is false when
 * the border paints nothing: a stated 0 width, a `none` or `hidden` style, or a
 * transparent colour. A shorthand without a width reads as 0 wide but drawn.
 */
export function parseBorderTop(value: string | undefined): {
  width: number;
  style: string;
  color: string;
  drawn: boolean;
} {
  if (!value)
    return { width: 0, style: "solid", color: "#000000", drawn: true };

  let width: number | undefined;
  let style: string | undefined;
  let colorPart: string | undefined;
  for (const part of splitShorthand(value)) {
    const lower = part.toLowerCase();
    // Each run of digits has one way to match, so a long one fails in linear
    // time; `\d*\.?\d+` could split it anywhere.
    const length = lower.match(/^(\d+(?:\.\d+)?|\.\d+)(px)?$/);
    if (
      width === undefined &&
      length &&
      (length[2] || Number(length[1]) === 0)
    ) {
      width = Number(length[1]);
    } else if (
      width === undefined &&
      Object.hasOwn(BORDER_WIDTH_KEYWORDS, lower)
    ) {
      width = BORDER_WIDTH_KEYWORDS[lower];
    } else if (style === undefined && BORDER_STYLES.has(lower)) {
      style = lower;
    } else {
      colorPart ??= part;
    }
  }

  const hidden = style === "none" || style === "hidden";
  return {
    width: hidden || width === undefined ? 0 : Math.round(width),
    style: style ?? "solid",
    color: parseColor(colorPart) || "#000000",
    drawn: width !== 0 && !hidden && !isTransparentColor(colorPart),
  };
}

export function extractPadding(
  style: Record<string, string> | undefined,
): SpacingValue {
  if (!style) return { top: 0, right: 0, bottom: 0, left: 0 };

  // CSS drops a padding declaration with a negative length: a shorthand with
  // a negative side leaves the longhands, and a negative longhand leaves 0.
  if (style.padding && !hasNegativeLength(style.padding)) {
    return parseShorthandPadding(style.padding);
  }

  return {
    top: paddingLonghand(style["padding-top"]),
    right: paddingLonghand(style["padding-right"]),
    bottom: paddingLonghand(style["padding-bottom"]),
    left: paddingLonghand(style["padding-left"]),
  };
}

/**
 * Button padding falls back to the button factory's 12px/24px only for sides
 * with no readable declaration; an explicit 0 stays 0. A valid longhand wins over the shorthand on its side.
 */
export function readButtonPadding(style: Record<string, string>): SpacingValue {
  const shorthandParts = style.padding?.trim().split(/\s+/) ?? [];
  const shorthandValues = shorthandParts.map(readPxLength);
  const shorthand =
    shorthandParts.length >= 1 &&
    shorthandParts.length <= 4 &&
    shorthandValues.every((value) => value !== undefined)
      ? parseShorthandPadding(
          shorthandParts
            .map((part) => `${Number.parseFloat(part)}px`)
            .join(" "),
        )
      : undefined;

  return {
    top: readPxLength(style["padding-top"]) ?? shorthand?.top ?? 12,
    right: readPxLength(style["padding-right"]) ?? shorthand?.right ?? 24,
    bottom: readPxLength(style["padding-bottom"]) ?? shorthand?.bottom ?? 12,
    left: readPxLength(style["padding-left"]) ?? shorthand?.left ?? 24,
  };
}

/**
 * A non-negative px length (or a unitless 0), rounded; `undefined` when the
 * value is absent, unreadable or negative, so the caller's fallback applies
 * and an explicit 0 stays 0.
 */
export function readPxLength(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const raw = value.trim();
  if (/^-?0+(?:\.0+)?$/.test(raw)) return 0;
  const match = /^(-?(?:\d+(?:\.\d+)?|\.\d+))\s*px$/i.exec(raw);
  if (!match) return undefined;
  const numeric = Number(match[1]);
  return numeric >= 0 ? Math.round(numeric) : undefined;
}

function paddingLonghand(value: string | undefined): number {
  return Math.max(0, parsePxValue(value));
}

/**
 * Whether a padding value holds a negative length, read before rounding:
 * `-0.4px` rounds to `-0`, which would pass as valid. A literal `-0` is 0.
 */
function hasNegativeLength(value: string): boolean {
  return value
    .trim()
    .split(/\s+/)
    .some((part) => parseFloat(part) < 0);
}

function parseShorthandPadding(value: string): SpacingValue {
  const parts = value.trim().split(/\s+/);
  const values = parts.map((p) => parsePxValue(p));

  switch (values.length) {
    case 1:
      return {
        top: values[0],
        right: values[0],
        bottom: values[0],
        left: values[0],
      };
    case 2:
      return {
        top: values[0],
        right: values[1],
        bottom: values[0],
        left: values[1],
      };
    case 3:
      return {
        top: values[0],
        right: values[1],
        bottom: values[2],
        left: values[1],
      };
    default:
      return {
        top: values[0],
        right: values[1],
        bottom: values[2],
        left: values[3],
      };
  }
}

/**
 * A divider's `width` as a number and its unit, or `undefined` when it is
 * neither a px nor a % length (`auto`, a keyword, anything unreadable).
 */
export function parseDividerWidth(
  value: string,
): { value: number; unit: "px" | "%" } | undefined {
  const match = value.trim().match(/^(-?\d+(?:\.\d+)?)\s*(%|px)$/);
  if (!match) return undefined;
  return { value: parseFloat(match[1]), unit: match[2] === "%" ? "%" : "px" };
}

/** A background image read from the source, with a note for each value that had no exact keyword. */
export interface ReadBackgroundImage {
  image: BackgroundImage;
  notes: string[];
}

const X_GRID = ["left", "center", "right"] as const;
const Y_GRID = ["top", "center", "bottom"] as const;
const PERCENT = /^(-?(?:\d+(?:\.\d+)?|\.\d+))%$/;
const LENGTH = /^-?(?:\d+(?:\.\d+)?|\.\d+)[a-z]*$/;

/**
 * `background-size` as a keyword. A size with a side at 100%, or a px width
 * spanning the box, fills it as `cover` does; any other length or percentage
 * draws the image at a size of its own, which `auto` is closest to.
 */
function backgroundSizeKeyword(
  raw: string,
  boxWidth: number | undefined,
): { size: BackgroundSize; exact: boolean } {
  const parts = raw.toLowerCase().split(/\s+/);
  const [first] = parts;
  if (parts.length === 1 && (first === "cover" || first === "contain")) {
    return { size: first, exact: true };
  }
  if (parts.every((part) => part === "auto")) {
    return { size: "auto", exact: true };
  }
  const px = /^(\d+(?:\.\d+)?|\.\d+)px$/.exec(first);
  const fills =
    parts.includes("100%") ||
    (px !== null && boxWidth !== undefined && Number(px[1]) >= boxWidth);
  return { size: fills ? "cover" : "auto", exact: false };
}

/**
 * `background-position` split into x and y the way MJML and CSS read it: a
 * lone `top` / `bottom` names y and centres x, any other lone value is x
 * with y centred, and a pair is x then y unless it leads with `top` /
 * `bottom` (or with `center` before `left` / `right`). Three- and four-value
 * edge offsets keep their edge keywords only.
 */
function splitBackgroundPosition(raw: string): {
  x: string;
  y: string;
  exact: boolean;
} {
  const parts = raw.toLowerCase().split(/\s+/);
  if (parts.length === 1) {
    const [only] = parts;
    return only === "top" || only === "bottom"
      ? { x: "center", y: only, exact: true }
      : { x: only, y: "center", exact: true };
  }
  if (parts.length === 2) {
    const [a, b] = parts;
    const yFirst =
      a === "top" ||
      a === "bottom" ||
      (a === "center" && (b === "left" || b === "right"));
    return yFirst ? { x: b, y: a, exact: true } : { x: a, y: b, exact: true };
  }
  return {
    x: parts.find((part) => part === "left" || part === "right") ?? "center",
    y: parts.find((part) => part === "top" || part === "bottom") ?? "center",
    exact: false,
  };
}

/**
 * One axis as a grid point: its keyword; the point nearest a percentage,
 * ties going to the centre; or the start edge for a length, which is an
 * offset from it. `null` when the token is unreadable.
 */
function backgroundAxisPoint<T extends string>(
  token: string,
  grid: readonly [T, T, T],
): { point: T; exact: boolean } | null {
  const keyword = grid.find((point) => point === token);
  if (keyword) return { point: keyword, exact: true };
  const percent = PERCENT.exec(token);
  if (percent) {
    const n = Number(percent[1]);
    return {
      point: n < 25 ? grid[0] : n > 75 ? grid[2] : grid[1],
      exact: n === 0 || n === 50 || n === 100,
    };
  }
  if (LENGTH.test(token)) {
    return { point: grid[0], exact: parseFloat(token) === 0 };
  }
  return null;
}

/**
 * `background-repeat`: unrepeated only when every axis is `no-repeat`.
 * Anything but plain `repeat` tiles too, inexactly.
 */
function backgroundRepeatFlag(raw: string): {
  repeat: boolean;
  exact: boolean;
} {
  const parts = raw.toLowerCase().split(/\s+/);
  if (parts.every((part) => part === "no-repeat")) {
    return { repeat: false, exact: true };
  }
  return { repeat: true, exact: parts.every((part) => part === "repeat") };
}

/** CSS's initial values: what a browser paints for a longhand Beefree leaves out. */
const CSS_BACKGROUND_DEFAULTS = {
  size: "auto",
  x: "left",
  y: "top",
  repeat: true,
} as const;

/**
 * The URL inside the first CSS `url(…)`, unquoted and trimmed; "" when there
 * is none or it is malformed. A forward scan rather than a regex, so a long
 * run of unclosed `url(` can't make it backtrack.
 */
function cssUrl(value: string | undefined): string {
  const text = value ?? "";
  const start = text.search(/url\(/i);
  if (start === -1) return "";
  let i = start + 4;
  while (i < text.length && /\s/.test(text[i])) i++;
  const quote = text[i];
  if (quote === '"' || quote === "'") {
    const close = text.indexOf(quote, i + 1);
    if (close === -1) return "";
    let j = close + 1;
    while (j < text.length && /\s/.test(text[j])) j++;
    return text[j] === ")" ? text.slice(i + 1, close).trim() : "";
  }
  const close = text.indexOf(")", i);
  if (close === -1) return "";
  const inner = text.slice(i, close);
  return /["']/.test(inner) ? "" : inner.trim();
}

/**
 * A row's background image from a Beefree style map (`content.style` or
 * `container.style`), `null` when `background-image` holds no `url()`.
 * Unset longhands take CSS's initial values; a value with no exact keyword
 * takes the nearest one and adds a note naming it. `label` names the element
 * in each note, and a px `background-size` is measured against `boxWidth`.
 */
export function readBeefreeBackgroundImage(
  style: Record<string, string> | undefined,
  label: string,
  boxWidth: number | undefined,
): ReadBackgroundImage | null {
  const url = cssUrl(style?.["background-image"]);
  if (!url) return null;

  const notes: string[] = [];
  const lossy = (name: string, raw: string, shown: string): void => {
    notes.push(
      `${label} ${name} "${raw}" has no exact Templatical equivalent; imported as "${shown}".`,
    );
  };

  let size: BackgroundSize = CSS_BACKGROUND_DEFAULTS.size;
  const rawSize = style?.["background-size"]?.trim();
  if (rawSize) {
    const parsed = backgroundSizeKeyword(rawSize, boxWidth);
    size = parsed.size;
    if (!parsed.exact) lossy("background-size", rawSize, size);
  }

  let x: BackgroundPositionX = CSS_BACKGROUND_DEFAULTS.x;
  let y: BackgroundPositionY = CSS_BACKGROUND_DEFAULTS.y;
  const rawPosition = style?.["background-position"]?.trim();
  if (rawPosition) {
    const split = splitBackgroundPosition(rawPosition);
    const readX = backgroundAxisPoint(split.x, X_GRID);
    const readY = backgroundAxisPoint(split.y, Y_GRID);
    x = readX?.point ?? x;
    y = readY?.point ?? y;
    if (!split.exact || !readX?.exact || !readY?.exact) {
      lossy("background-position", rawPosition, `${x} ${y}`);
    }
  }

  let repeat: boolean = CSS_BACKGROUND_DEFAULTS.repeat;
  const rawRepeat = style?.["background-repeat"]?.trim();
  if (rawRepeat) {
    const parsed = backgroundRepeatFlag(rawRepeat);
    repeat = parsed.repeat;
    if (!parsed.exact) {
      lossy("background-repeat", rawRepeat, repeat ? "repeat" : "no-repeat");
    }
  }

  return { image: { url, size, position: { x, y }, repeat }, notes };
}
