import type {
  BackgroundImage,
  BackgroundPositionX,
  BackgroundPositionY,
  BackgroundSize,
  BorderRadiusValue,
  BorderSideValue,
  SectionHero,
  SpacingValue,
} from "@templatical/types";

/**
 * Parses a px-like MJML attribute value (`"12px"`, `"12"`, `12`) into a rounded
 * integer. Returns 0 for missing or unparseable input, and for units the block
 * model cannot express (em, rem, %) — a caller that needs to tell "absent" from
 * "0" must check the raw attribute itself.
 */
export function parsePxValue(value: string | number | undefined): number {
  if (value === undefined || value === null || value === "") return 0;
  if (typeof value === "number") return Math.round(value);
  const match = value.trim().match(/^(-?\d+(?:\.\d+)?)\s*(?:px)?$/);
  return match ? Math.round(parseFloat(match[1])) : 0;
}

const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  cyan: "#00ffff",
  magenta: "#ff00ff",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  maroon: "#800000",
  olive: "#808000",
  lime: "#00ff00",
  aqua: "#00ffff",
  teal: "#008080",
  navy: "#000080",
  fuchsia: "#ff00ff",
  purple: "#800080",
  orange: "#ffa500",
  pink: "#ffc0cb",
};

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const hex = (n: number) => clamp(n).toString(16).padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/**
 * Normalizes a colour value to a 6-digit lowercase hex string.
 *
 * Returns `""` for transparent/inherit/none and for anything unrecognised.
 * The empty string is the block model's "unset" — the colour pickers clear to
 * it — so returning it is meaningfully different from returning a default.
 */
export function parseColor(value: string | undefined): string {
  if (!value) return "";
  const trimmed = value.trim().toLowerCase();
  if (trimmed === "transparent" || trimmed === "inherit" || trimmed === "none")
    return "";

  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;

  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }

  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*[\d.]+\s*)?\)$/,
  );
  if (rgbMatch) {
    return rgbToHex(
      parseInt(rgbMatch[1], 10),
      parseInt(rgbMatch[2], 10),
      parseInt(rgbMatch[3], 10),
    );
  }

  if (NAMED_COLORS[trimmed]) return NAMED_COLORS[trimmed];

  return "";
}

/**
 * A CSS colour's opacity from 0 to 1: the alpha of a hex (`#rgba`,
 * `#rrggbbaa`) or functional (`rgba()`, `hsl(… / 50%)`, `hwb(… / 0)`) colour, 0 for
 * `transparent`, and 1 for anything else. `parseColor` drops the alpha, so
 * ask this before it.
 */
export function colorOpacity(value: string | undefined): number {
  if (!value) return 1;
  const color = value.trim().toLowerCase();
  if (color === "transparent") return 0;

  const hex = /^#(?:[0-9a-f]{3}([0-9a-f])|[0-9a-f]{6}([0-9a-f]{2}))$/.exec(
    color,
  );
  if (hex) {
    return hex[1] !== undefined
      ? Number.parseInt(hex[1], 16) / 15
      : Number.parseInt(hex[2]!, 16) / 255;
  }

  const fn = /^(?:rgba?|hsla?|hwb)\((.*)\)$/.exec(color);
  if (!fn) return 1;
  const alpha = alphaComponent(fn[1]);
  if (alpha === undefined) return 1;
  // A missing component (`none`) renders as zero.
  if (alpha === "none") return 0;
  const opacity = Number.parseFloat(alpha);
  if (!Number.isFinite(opacity)) return 1;
  return alpha.endsWith("%") ? opacity / 100 : opacity;
}

/**
 * The alpha component of a colour function's arguments: after a top-level
 * `/`, or the fourth top-level comma-separated value. A `/` or `,` inside
 * `calc()` or another nested function is part of that component.
 */
function alphaComponent(args: string): string | undefined {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  let slashAt = -1;
  for (const char of args) {
    if (char === "(") depth++;
    else if (char === ")") depth--;
    if (depth === 0 && (char === "," || char === "/")) {
      if (char === "/") slashAt = parts.length + 1;
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  parts.push(current.trim());
  if (slashAt !== -1) return parts[slashAt];
  return parts[3];
}

/** Whether a CSS colour paints nothing: an opacity of 0 or below. */
export function isTransparentColor(value: string | undefined): boolean {
  return colorOpacity(value) <= 0;
}

/**
 * Parses an MJML `padding` shorthand (1-4 values, CSS order) into a
 * SpacingValue.
 */
export function parsePaddingShorthand(value: string | undefined): SpacingValue {
  if (!value) return { top: 0, right: 0, bottom: 0, left: 0 };

  const values = value
    .trim()
    .split(/\s+/)
    .map((p) => parsePxValue(p));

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
 * Parses an alignment to one of the three the block model accepts.
 */
export function parseAlignment(
  value: string | undefined,
  fallback: "left" | "center" | "right" = "left",
): "left" | "center" | "right" {
  const v = (value ?? "").trim().toLowerCase();
  if (v === "left" || v === "center" || v === "right") return v;
  return fallback;
}

/**
 * Reads a percentage value, or `null` when the value is not a percentage.
 *
 * `null` rather than a number, because column-width matching (§8.1) has to tell
 * "no percentage given" from "0%" — the former distributes widths equally, the
 * latter is a real (if degenerate) width.
 */
export function parsePercent(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d+(?:\.\d+)?)\s*%$/);
  return match ? parseFloat(match[1]) : null;
}

/**
 * Reads a definite px length, or `null` when the value is not one.
 *
 * Unlike `parsePxValue`, which returns `0` for anything unparseable, this
 * tells "no length given" apart from "0px" — column-width recovery (§8.1)
 * needs that distinction for a px `mj-column` width the same way it needs
 * `parsePercent`'s `null` for a percentage one, so the two compose into a
 * single known-or-absent value the matcher can fill around.
 */
export function parseDefinitePx(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(-?\d+(?:\.\d+)?)\s*(?:px)?$/);
  return match ? parseFloat(match[1]) : null;
}

const PX_LENGTH = /^(\d+(?:\.\d+)?)(?:px)?$/i;

/**
 * Reads a `border-radius` value: one px length, or the two- to four-value
 * shorthand (top-left, top-right, bottom-right, bottom-left), expanded the way
 * CSS expands it. Four matching corners come back as one number, the form the
 * renderer writes them in. `null` when any part is not a non-negative px
 * length (`50%`, `1em`, an elliptical `8px / 4px`), which CSS either reads
 * against the box or discards.
 */
export function parseBorderRadius(value: string): BorderRadiusValue | null {
  const parts = value.trim().split(/\s+/);
  if (parts.length > 4) return null;

  const px: number[] = [];
  for (const part of parts) {
    const match = PX_LENGTH.exec(part);
    if (!match) return null;
    px.push(Math.round(parseFloat(match[1])));
  }

  const [
    topLeft,
    topRight = topLeft,
    bottomRight = topLeft,
    bottomLeft = topRight,
  ] = px;
  if (
    topRight === topLeft &&
    bottomRight === topLeft &&
    bottomLeft === topLeft
  ) {
    return topLeft;
  }
  return { topLeft, topRight, bottomRight, bottomLeft };
}

const DRAWN_STYLES = new Set(["solid", "dashed", "dotted"]);
const NARROWED_STYLES = new Set([
  "double",
  "groove",
  "ridge",
  "inset",
  "outset",
]);
const UNDRAWN_STYLES = new Set(["none", "hidden"]);

/**
 * Splits a CSS value on whitespace outside parentheses, so `rgb(0, 0, 0)` stays
 * one token. A linear scan rather than a regex, which would backtrack on a long
 * run of spaces.
 */
function splitCssTokens(value: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let depth = 0;
  for (const ch of value) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && /\s/.test(ch)) {
      if (current) tokens.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  if (current) tokens.push(current);
  return tokens;
}

/**
 * Reads one CSS `border` declaration, its width, style and colour in any
 * order, as a `BorderSideValue`.
 *
 * `side` is `null` when CSS draws nothing: style `none` or `hidden`, no style
 * at all (CSS's initial style is `none`), or a `0` width. A style the block
 * model lacks narrows to solid and is named in `narrowedFrom`. A missing or
 * unknown colour is `""`, which the renderer writes back as no colour, so CSS
 * draws `currentColor` both times.
 *
 * Returns `null` for a drawn border it cannot hold: a width that is not px
 * (`2em`, `thin`), no width at all (CSS draws `medium`), or a value with two
 * of any part.
 */
export function parseBorderDeclaration(
  value: string,
): { side: BorderSideValue | null; narrowedFrom?: string } | null {
  let width: number | undefined;
  let style: string | undefined;
  let color: string | undefined;

  for (const token of splitCssTokens(value.trim())) {
    const lower = token.toLowerCase();
    const px = PX_LENGTH.exec(lower);
    const isStyle =
      DRAWN_STYLES.has(lower) ||
      NARROWED_STYLES.has(lower) ||
      UNDRAWN_STYLES.has(lower);

    if (px) {
      if (width !== undefined) return null;
      width = Math.round(parseFloat(px[1]));
    } else if (isStyle) {
      if (style !== undefined) return null;
      style = lower;
    } else if (/^[-+.\d]/.test(lower) || /^(thin|medium|thick)$/.test(lower)) {
      return null;
    } else {
      if (color !== undefined) return null;
      color = token;
    }
  }

  if (style === undefined || UNDRAWN_STYLES.has(style) || width === 0) {
    return { side: null };
  }
  if (width === undefined) return null;

  const side: BorderSideValue = {
    width,
    style: NARROWED_STYLES.has(style)
      ? "solid"
      : (style as BorderSideValue["style"]),
    color: parseColor(color),
  };
  return NARROWED_STYLES.has(style) ? { side, narrowedFrom: style } : { side };
}

/**
 * Narrows a border style to the three `DividerBlock.lineStyle` accepts.
 */
export function parseBorderStyle(
  value: string | undefined,
): "solid" | "dashed" | "dotted" {
  const v = (value ?? "").trim().toLowerCase();
  if (v === "dashed" || v === "dotted") return v;
  return "solid";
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

/** What MJML paints for a `background-*` attribute an `mj-section` / `mj-wrapper` leaves out. */
const MJML_BACKGROUND_DEFAULTS = {
  size: "auto",
  x: "center",
  y: "top",
  repeat: true,
} as const;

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

/**
 * An `mj-section` / `mj-wrapper` background image, `null` when
 * `background-url` is absent or blank. `read` returns an attribute's
 * resolved value. Unset attributes take MJML's own defaults, so the import
 * paints what MJML painted; a value with no exact keyword takes the nearest
 * one and adds a note naming it. `label` names the element in each note, and
 * a px `background-size` is measured against `boxWidth`.
 */
export function readMjmlBackgroundImage(
  read: (name: string) => string | undefined,
  label: string,
  boxWidth: number | undefined,
): ReadBackgroundImage | null {
  const url = (read("background-url") ?? "").trim();
  if (!url) return null;

  const notes: string[] = [];
  const lossy = (name: string, raw: string, shown: string): void => {
    notes.push(
      `${label} ${name} "${raw}" has no exact Templatical equivalent; imported as "${shown}".`,
    );
  };

  let size: BackgroundSize = MJML_BACKGROUND_DEFAULTS.size;
  const rawSize = read("background-size")?.trim();
  if (rawSize) {
    const parsed = backgroundSizeKeyword(rawSize, boxWidth);
    size = parsed.size;
    if (!parsed.exact) lossy("background-size", rawSize, size);
  }

  let x: BackgroundPositionX = MJML_BACKGROUND_DEFAULTS.x;
  let y: BackgroundPositionY = MJML_BACKGROUND_DEFAULTS.y;
  let lossyX = false;
  let lossyY = false;
  const rawPosition = read("background-position")?.trim();
  if (rawPosition) {
    const split = splitBackgroundPosition(rawPosition);
    const readX = backgroundAxisPoint(split.x, X_GRID);
    const readY = backgroundAxisPoint(split.y, Y_GRID);
    x = readX?.point ?? x;
    y = readY?.point ?? y;
    lossyX = !split.exact || !readX?.exact;
    lossyY = !split.exact || !readY?.exact;
  }
  // A readable `-x` / `-y` replaces its axis, and with it whatever the
  // position lost there; the position's note then names what was imported.
  const rawX = read("background-position-x")?.trim();
  const overrideX = rawX
    ? backgroundAxisPoint(rawX.toLowerCase(), X_GRID)
    : null;
  if (overrideX) {
    x = overrideX.point;
    lossyX = false;
  }
  const rawY = read("background-position-y")?.trim();
  const overrideY = rawY
    ? backgroundAxisPoint(rawY.toLowerCase(), Y_GRID)
    : null;
  if (overrideY) {
    y = overrideY.point;
    lossyY = false;
  }
  if (rawPosition && (lossyX || lossyY)) {
    lossy("background-position", rawPosition, `${x} ${y}`);
  }
  if (rawX && !overrideX?.exact) lossy("background-position-x", rawX, x);
  if (rawY && !overrideY?.exact) lossy("background-position-y", rawY, y);

  let repeat: boolean = MJML_BACKGROUND_DEFAULTS.repeat;
  const rawRepeat = read("background-repeat")?.trim();
  if (rawRepeat) {
    const parsed = backgroundRepeatFlag(rawRepeat);
    repeat = parsed.repeat;
    if (!parsed.exact) {
      lossy("background-repeat", rawRepeat, repeat ? "repeat" : "no-repeat");
    }
  }

  return { image: { url, size, position: { x, y }, repeat }, notes };
}

/** A section hero read from an `mj-hero`, with a note for each value it couldn't carry. */
export interface ReadHero {
  /** `null` for a content-height hero, which a regular section paints exactly. */
  hero: SectionHero | null;
  image: BackgroundImage | null;
  notes: string[];
}

const HERO_ALIGNS = ["top", "middle", "bottom"] as const;

const HERO_DROPPED_ATTRIBUTES = [
  "inner-padding",
  "inner-padding-top",
  "inner-padding-right",
  "inner-padding-bottom",
  "inner-padding-left",
  "inner-background-color",
];

/**
 * An `mj-hero`'s mode, height and background, taking MJML's defaults for what
 * it leaves out (`fixed-height`, `0px`, `center center`, `vertical-align:
 * top`). mj-hero always paints its image `cover` and unrepeated and has no
 * position longhands, so those are fixed rather than read.
 * `background-width` / `background-height` are stored as the image's
 * `naturalWidth` / `naturalHeight`, though they are often the hero box's size
 * (Templatical's renderer writes them so) rather than the file's: only their
 * ratio is used. A `fixed-height` hero without a positive `height` is as
 * tall as its content — exactly what a regular section with the same
 * background paints — so it comes back without `hero`.
 *
 * Templatical's renderer writes "match image" as `fixed-height`: the image
 * drawn across the hero box (`background-width` = `boxWidth`) and the box at
 * the image's own height, or at the hero's `verticalPadding` where the image
 * is shorter. That exact shape comes back as `height: "image"`, which
 * re-renders identically.
 */
export function readMjmlHero(
  read: (name: string) => string | undefined,
  label: string,
  boxWidth: number,
  verticalPadding: number,
): ReadHero {
  const notes: string[] = [];

  const background = readMjmlBackgroundImage(
    (name) => {
      if (name === "background-size") return "cover";
      if (name === "background-repeat") return "no-repeat";
      if (name === "background-position") {
        return read(name) ?? "center center";
      }
      if (
        name === "background-position-x" ||
        name === "background-position-y"
      ) {
        return undefined;
      }
      return read(name);
    },
    label,
    boxWidth,
  );
  if (background) notes.push(...background.notes);

  const width = parseDefinitePx(read("background-width"));
  const height = parseDefinitePx(read("background-height"));
  const sized = width !== null && height !== null && width > 0 && height > 0;
  const image = background
    ? {
        ...background.image,
        ...(sized ? { naturalWidth: width, naturalHeight: height } : {}),
      }
    : null;

  const rawAlign = read("vertical-align")?.trim();
  const verticalAlign =
    HERO_ALIGNS.find((align) => align === rawAlign?.toLowerCase()) ?? "top";
  if (rawAlign && verticalAlign !== rawAlign.toLowerCase()) {
    notes.push(
      `${label} vertical-align "${rawAlign}" has no Templatical equivalent; imported as "top".`,
    );
  }

  const rawMode = read("mode")?.trim();
  const mode = rawMode ? rawMode.toLowerCase() : "fixed-height";
  let hero: SectionHero | null = null;
  if (mode === "fluid-height") {
    hero = { height: "image", verticalAlign };
    if (!sized) {
      notes.push(
        `${label} fluid-height has no background-width / background-height, so its image size is unknown; it renders as a regular section until it has a size or a fixed height.`,
      );
    }
  } else {
    if (mode !== "fixed-height") {
      notes.push(
        `${label} mode "${rawMode}" has no Templatical equivalent; imported as "fixed-height".`,
      );
    }
    const fixed = parseDefinitePx(read("height"));
    if (fixed !== null && fixed > 0) {
      const matchesImage =
        sized &&
        width === boxWidth &&
        fixed === Math.max(height, verticalPadding);
      hero = {
        height: matchesImage ? "image" : Math.round(fixed),
        verticalAlign,
      };
    }
  }

  if (hero && !image) {
    notes.push(
      `${label} has no background-url, so it renders as a regular section until it has a background image.`,
    );
  }

  for (const name of HERO_DROPPED_ATTRIBUTES) {
    const raw = read(name);
    if (raw === undefined) continue;
    notes.push(
      `${label} ${name} "${raw.trim()}" has no Templatical equivalent; dropped.`,
    );
  }

  return { hero, image, notes };
}
