import { NAMED_COLORS } from "./named-colors";

/**
 * What {@link parseColor} read. `color` carries the canonical spelling:
 * lowercase `#rrggbb`, or `rgba(r, g, b, a)` for partial alpha. `invalid`
 * carries the input unchanged.
 */
export type ParsedColor =
  | { kind: "color"; value: string }
  | { kind: "transparent" }
  | { kind: "unset" }
  | { kind: "invalid"; value: unknown };

/** Colour paths by block type and settings. `*` is an array element or border side. */
export const COLOR_FIELDS: Readonly<
  Record<string, readonly { path: string; schema: string; required: boolean }[]>
> = {
  "*": [
    {
      path: "styles.backgroundColor",
      schema: "BlockStyles.backgroundColor",
      required: false,
    },
  ],
  section: [
    {
      path: "wrapper.backgroundColor",
      schema: "SectionWrapper.backgroundColor",
      required: false,
    },
    { path: "border.*.color", schema: "BorderSideValue.color", required: true },
  ],
  image: [
    { path: "border.*.color", schema: "BorderSideValue.color", required: true },
  ],
  button: [
    {
      path: "backgroundColor",
      schema: "ButtonBlock.backgroundColor",
      required: true,
    },
    { path: "textColor", schema: "ButtonBlock.textColor", required: true },
    { path: "border.*.color", schema: "BorderSideValue.color", required: true },
  ],
  title: [{ path: "color", schema: "TitleBlock.color", required: false }],
  divider: [{ path: "color", schema: "DividerBlock.color", required: true }],
  menu: [
    { path: "color", schema: "MenuBlock.color", required: false },
    { path: "linkColor", schema: "MenuBlock.linkColor", required: false },
    {
      path: "separatorColor",
      schema: "MenuBlock.separatorColor",
      required: true,
    },
    { path: "items.*.color", schema: "MenuItem.color", required: false },
  ],
  table: [
    {
      path: "headerBackgroundColor",
      schema: "TableBlock.headerBackgroundColor",
      required: false,
    },
    { path: "borderColor", schema: "TableBlock.borderColor", required: true },
    { path: "color", schema: "TableBlock.color", required: false },
  ],
  countdown: [
    { path: "digitColor", schema: "CountdownBlock.digitColor", required: true },
    { path: "labelColor", schema: "CountdownBlock.labelColor", required: true },
    {
      path: "digitBackgroundColor",
      schema: "CountdownBlock.digitBackgroundColor",
      required: true,
    },
  ],
  settings: [
    {
      path: "backgroundColor",
      schema: "TemplateSettings.backgroundColor",
      required: true,
    },
    { path: "textColor", schema: "TemplateSettings.textColor", required: true },
    {
      path: "linkColor",
      schema: "TemplateSettings.linkColor",
      required: false,
    },
  ],
};

const HEX = /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/;
const NUMBER = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;
const CSS_WIDE = new Set(["inherit", "initial", "unset", "revert", "none"]);

function channel(raw: string): number | undefined {
  const percent = raw.endsWith("%");
  const digits = percent ? raw.slice(0, -1) : raw;
  if (!NUMBER.test(digits)) return undefined;
  const n = Number(digits);
  return Math.min(
    255,
    Math.max(0, Math.round((percent ? (n * 255) / 100 : n) + Number.EPSILON)),
  );
}

function opacity(raw: string): number | undefined {
  const percent = raw.endsWith("%");
  const digits = percent ? raw.slice(0, -1) : raw;
  if (!NUMBER.test(digits)) return undefined;
  const n = Number(digits) / (percent ? 100 : 1);
  return Math.max(0, Math.min(1, n));
}

function result(r: number, g: number, b: number, alpha: number): ParsedColor {
  const roundedAlpha = Math.round((alpha + Number.EPSILON) * 1000) / 1000;
  if (roundedAlpha === 0) return { kind: "transparent" };
  if (roundedAlpha < 1)
    return {
      kind: "color",
      value: `rgba(${r}, ${g}, ${b}, ${roundedAlpha})`,
    };
  const hex = (n: number) => n.toString(16).padStart(2, "0");
  return { kind: "color", value: `#${hex(r)}${hex(g)}${hex(b)}` };
}

/**
 * Read a stored colour into the spelling the editor stores, so two colours can
 * be compared whatever syntax each was written in. Reads hex (3, 6 or 8
 * digits), `rgb()` / `rgba()` and CSS named colours. Never throws.
 *
 * - `undefined`, `null`, a blank string, `inherit`, `initial`, `unset`,
 *   `revert` and `none` are `unset`.
 * - `transparent` and any colour with alpha 0 are `transparent`.
 * - Everything else, such as `hsl()` or `currentColor`, is `invalid`.
 */
export function parseColor(input: unknown): ParsedColor {
  if (input === undefined || input === null) return { kind: "unset" };
  if (typeof input !== "string") return { kind: "invalid", value: input };
  const value = input.trim().toLowerCase();
  if (!value || CSS_WIDE.has(value)) return { kind: "unset" };
  if (value === "transparent") return { kind: "transparent" };
  if (HEX.test(value)) {
    const body = value.slice(1);
    if (body.length === 3)
      return {
        kind: "color",
        value: `#${body[0]}${body[0]}${body[1]}${body[1]}${body[2]}${body[2]}`,
      };
    const r = parseInt(body.slice(0, 2), 16);
    const g = parseInt(body.slice(2, 4), 16);
    const b = parseInt(body.slice(4, 6), 16);
    return result(
      r,
      g,
      b,
      body.length === 8 ? parseInt(body.slice(6), 16) / 255 : 1,
    );
  }
  if (Object.hasOwn(NAMED_COLORS, value))
    return { kind: "color", value: NAMED_COLORS[value] };
  if (!value.startsWith("rgb(") && !value.startsWith("rgba("))
    return { kind: "invalid", value: input };
  const open = value.indexOf("(");
  if (!value.endsWith(")")) return { kind: "invalid", value: input };
  const body = value.slice(open + 1, -1).trim();
  const comma = body.includes(",");
  let parts: string[];
  if (comma) {
    parts = body.split(",").map((part) => part.trim());
  } else {
    const slash = body.indexOf("/");
    if (slash !== -1 && body.slice(0, slash).trim().split(/\s+/).length !== 3)
      return { kind: "invalid", value: input };
    parts =
      slash === -1
        ? body.split(/\s+/)
        : [
            ...body.slice(0, slash).trim().split(/\s+/),
            body.slice(slash + 1).trim(),
          ];
  }
  if (parts.length < 3 || parts.length > 4 || parts.some((part) => !part))
    return { kind: "invalid", value: input };
  if (!comma && parts.length === 4 && !body.includes("/"))
    return { kind: "invalid", value: input };
  if (
    comma &&
    parts
      .slice(0, 3)
      .some((part) => part.endsWith("%") !== parts[0].endsWith("%"))
  )
    return { kind: "invalid", value: input };
  const rgb = parts.slice(0, 3).map(channel);
  const alpha = parts.length === 4 ? opacity(parts[3]) : 1;
  if (rgb.some((n) => n === undefined) || alpha === undefined)
    return { kind: "invalid", value: input };
  return result(rgb[0]!, rgb[1]!, rgb[2]!, alpha);
}
