import type { BackgroundImage } from "./background-image";
import type { SectionHero } from "./hero";
import type { BlockLocaleLayer } from "./localization";

export interface SpacingValue {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BlockStyles {
  padding: SpacingValue;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  backgroundColor?: string;
}

export type BorderStyle = "solid" | "dashed" | "dotted";

export type BorderSide = "top" | "right" | "bottom" | "left";

export const BORDER_SIDES: readonly BorderSide[] = [
  "top",
  "right",
  "bottom",
  "left",
];

/** One side of a border. A width of `0` leaves that side undrawn. */
export interface BorderSideValue {
  /** Width in px. `0` means no border on this side. */
  width: number;
  style: BorderStyle;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  color: string;
}

/**
 * A border described per side, like `SpacingValue`. Only elements MJML can
 * border natively carry one: sections, images and buttons.
 */
export interface BorderValue {
  top: BorderSideValue;
  right: BorderSideValue;
  bottom: BorderSideValue;
  left: BorderSideValue;
}

/** The same side value on all four sides. */
export function uniformBorder(side: BorderSideValue): BorderValue {
  return {
    top: { ...side },
    right: { ...side },
    bottom: { ...side },
    left: { ...side },
  };
}

/**
 * Convert one side of a border to a CSS `border` value like
 * `"1px solid #cccccc"`. Returns `null` when the side is absent or its width is
 * not a positive number, so callers emit nothing rather than a `0px` border.
 */
export function toBorderCss(side: BorderSideValue | undefined): string | null {
  if (
    !side ||
    typeof side.width !== "number" ||
    !Number.isFinite(side.width) ||
    side.width <= 0
  ) {
    return null;
  }

  return `${side.width}px ${side.style} ${side.color ?? ""}`;
}

/**
 * Resolve a border to the CSS declarations that draw it, keyed by kebab-case
 * property: one `border` when all four sides are drawn identically, otherwise
 * one `border-<side>` per drawn side. Empty when there is nothing to draw.
 *
 * The keys double as MJML attribute names (`mj-section`, `mj-image` and
 * `mj-button` accept `border` and every `border-<side>`), so the renderer and
 * the editor canvas both go through this and can't disagree about a border.
 */
export function toBorderDeclarations(
  border: BorderValue | undefined,
): Partial<Record<"border" | `border-${BorderSide}`, string>> {
  if (!border) {
    return {};
  }

  const css = BORDER_SIDES.map((side) => toBorderCss(border[side]));
  if (css[0] !== null && css.every((value) => value === css[0])) {
    return { border: css[0] };
  }

  const declarations: Partial<Record<`border-${BorderSide}`, string>> = {};
  BORDER_SIDES.forEach((side, index) => {
    const value = css[index];
    if (value !== null) {
      declarations[`border-${side}`] = value;
    }
  });
  return declarations;
}

export type BorderCorner =
  "topLeft" | "topRight" | "bottomRight" | "bottomLeft";

/** In CSS shorthand order: top-left, top-right, bottom-right, bottom-left. */
export const BORDER_CORNERS: readonly BorderCorner[] = [
  "topLeft",
  "topRight",
  "bottomRight",
  "bottomLeft",
];

/** A radius per corner, in px. */
export type CornerRadius = Record<BorderCorner, number>;

/**
 * A corner radius in px: one number for all four corners, or a radius per
 * corner.
 */
export type BorderRadiusValue = number | CornerRadius;

function cornerPx(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : 0;
}

/**
 * Convert a corner radius to a CSS `border-radius` value: `"8px"` when all
 * corners match, otherwise the four-value shorthand `"8px 8px 0px 0px"`
 * (top-left, top-right, bottom-right, bottom-left). Returns `null` when every
 * corner is square, so callers emit nothing.
 *
 * A non-finite or negative corner counts as square — hand-authored JSON is the
 * only way to produce one, and the export must not carry it.
 */
export function toBorderRadiusCss(
  radius: BorderRadiusValue | undefined,
): string | null {
  if (radius === undefined || radius === null) {
    return null;
  }

  const corners =
    typeof radius === "number"
      ? BORDER_CORNERS.map(() => cornerPx(radius))
      : BORDER_CORNERS.map((corner) => cornerPx(radius[corner]));

  if (corners.every((value) => value === 0)) {
    return null;
  }
  if (corners.every((value) => value === corners[0])) {
    return `${corners[0]}px`;
  }
  return corners.map((value) => `${value}px`).join(" ");
}

export interface BlockVisibility {
  desktop: boolean;
  mobile: boolean;
}

/**
 * A display condition wraps a block in host-owned before/after markup so the
 * block renders only when the condition holds.
 */
export interface DisplayCondition {
  label: string;
  before: string;
  after: string;
  group?: string;
  description?: string;
  /**
   * Opaque host state. The editor stores it and hands it back as `current`
   * when the host builder reopens, and never reads it. It must survive
   * `JSON.stringify` — content is cloned with `safeClone`, so values that
   * JSON drops (functions, `undefined` keys, a `Date` becoming an ISO string)
   * do not round-trip.
   */
  data?: unknown;
}

export interface BaseBlock {
  /** Per-language layers, keyed by BCP 47 tag; see `resolveLocale`. */
  l10n?: Record<string, BlockLocaleLayer>;
  id: string;
  type: string;
  styles: BlockStyles;
  visibility?: BlockVisibility;
  displayCondition?: DisplayCondition;
  /**
   * Values that replace the block's own on screens up to
   * `MOBILE_BREAKPOINT_PX` wide. Which fields a block type takes is
   * `MOBILE_OVERRIDE_FIELDS`; the renderer ignores the others. Shared by every
   * language: a language layer cannot override it.
   */
  mobile?: MobileOverrides;
}

/**
 * Phone-only replacements for a block's padding, font size and alignment.
 * Absent fields keep the block's own value on phones.
 */
export interface MobileOverrides {
  /** Replaces `styles.padding`. Every block type that renders its padding (not spacer). */
  padding?: SpacingValue;
  /**
   * Font size in px. Title, paragraph, button, menu and table. Applies to
   * every run of text in the block, including text sized inline, except an
   * inline `font-size` marked `!important`.
   * @exclusiveMinimum 0
   */
  fontSize?: number;
  /**
   * Horizontal alignment. Title, paragraph, button, image, menu, social, video
   * and table. Replaces `textAlign` on text blocks and `align` on the others.
   */
  textAlign?: "left" | "center" | "right";
}

/** Viewport width in px at and below which `mobile` overrides apply. */
export const MOBILE_BREAKPOINT_PX = 480;

/** The `MobileOverrides` fields each block type takes. */
export const MOBILE_OVERRIDE_FIELDS: Readonly<
  Record<string, readonly (keyof MobileOverrides)[]>
> = {
  title: ["padding", "fontSize", "textAlign"],
  paragraph: ["padding", "fontSize", "textAlign"],
  button: ["padding", "fontSize", "textAlign"],
  menu: ["padding", "fontSize", "textAlign"],
  table: ["padding", "fontSize", "textAlign"],
  image: ["padding", "textAlign"],
  social: ["padding", "textAlign"],
  video: ["padding", "textAlign"],
  section: ["padding"],
  divider: ["padding"],
  html: ["padding"],
  countdown: ["padding"],
  custom: ["padding"],
};

/** The `mobile` fields this block's type takes, in a fixed order. */
export function mobileOverrideFields(
  type: string,
): readonly (keyof MobileOverrides)[] {
  return Object.hasOwn(MOBILE_OVERRIDE_FIELDS, type)
    ? MOBILE_OVERRIDE_FIELDS[type]
    : [];
}

export type ColumnLayout =
  "1" | "2" | "3" | "4" | "2-1" | "1-2" | "3-1" | "1-3" | "1-2-1";

/**
 * Optional outer frame for a section. When present, the section is rendered
 * inside an `mj-wrapper` — a band (its own background + padding) that frames
 * the section, e.g. a white card sitting on a colored band. The band is as
 * wide as the email body (`settings.width`), not the recipient's viewport,
 * unless `fullWidth` is set.
 */
export interface SectionWrapper {
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  backgroundColor?: string;
  padding?: SpacingValue;
  /**
   * Corner radius in px for the outer frame — one number, or a radius per
   * corner. Omitted/0 = square corners. Ignored while `fullWidth` is on: a
   * viewport-wide band has no visible corners, so the renderer omits
   * `border-radius`.
   */
  borderRadius?: BorderRadiusValue;
  /** Image behind the band; `backgroundColor` is its fallback. */
  backgroundImage?: BackgroundImage;
  /**
   * When true, the band spans the recipient's viewport (`full-width` on
   * `mj-wrapper`) while the section stays at the email width. Absent or
   * false keeps the band at `settings.width`.
   */
  fullWidth?: boolean;
}

export interface SectionBlock extends BaseBlock {
  type: "section";
  columns: ColumnLayout;
  children: Block[][];
  /**
   * Whether columns stack vertically on mobile. Absent or `true` keeps MJML's
   * default responsive behavior (columns stack below 480px). `false` renders
   * the columns inside an `<mj-group>` so they stay side-by-side on mobile,
   * proportionally shrunk to fit.
   */
  stackOnMobile?: boolean;
  /**
   * Corner radius in px — one number, or a radius per corner. Omitted/0 =
   * square corners.
   */
  borderRadius?: BorderRadiusValue;
  /**
   * Border around the section box, per side. Omitted = no border; a side with
   * width 0 is not drawn.
   */
  border?: BorderValue;
  /**
   * Image behind the section's columns, rendered as `background-url` (plus
   * size, position and repeat) on the `mj-section`. `styles.backgroundColor`
   * is its fallback.
   */
  backgroundImage?: BackgroundImage;
  /**
   * Draws a one-column section with a background image as an `mj-hero`: the
   * image fills the box and the content sits on top. Ignored (the section
   * renders as a regular one, and the `structure` linter says why) with more
   * than one column, without an image, or with `height: "image"` and no
   * image size.
   */
  hero?: SectionHero;
  /**
   * Each column's share of the section as a percentage, one number per
   * column of `columns`. Values are scaled so they total 100, so `[1, 1, 2]`
   * means 25 / 25 / 50. It overrides the preset's split, and `columns` still
   * sets the column count. It is ignored (the preset's split renders, and
   * the `structure` linter reports `structure.column-widths-ignored`) when
   * its length differs from the layout's column count, or when a value is
   * not a finite number above 0. Absent keeps the preset's split.
   */
  columnWidths?: number[];
  /** Optional outer frame (rendered as an `mj-wrapper` around the section). */
  wrapper?: SectionWrapper;
}

export type HeadingLevel = 1 | 2 | 3 | 4;

export const HEADING_LEVEL_FONT_SIZE: Record<HeadingLevel, number> = {
  1: 36,
  2: 28,
  3: 22,
  4: 18,
};

/**
 * A title block's line height, as a multiple of its font size.
 *
 * The renderer writes it onto the title's `mj-text`, and the editor sets it on
 * the canvas title in both view and edit mode, so a title is the same height
 * in all three places. A literal in any one of them drifts silently: a
 * multi-line title then reads shorter on the canvas than in the inbox.
 */
export const TITLE_LINE_HEIGHT = 1.3;

/** Paragraph, menu and table line height as a multiple of font size. */
export const PARAGRAPH_LINE_HEIGHT = 1.5;

/**
 * A button label's line box as a ratio of its font size. The renderer emits
 * it and the canvas draws it, matching MJML's `mj-button` default so compiled
 * HTML stays unchanged.
 */
export const BUTTON_LINE_HEIGHT = 1.2;

/**
 * The label line height to draw and render. A stored value that is not a
 * finite number above 0 is `BUTTON_LINE_HEIGHT`, so an omitted field and an
 * unreadable one render the same.
 */
export function buttonLineHeight(
  block: Pick<ButtonBlock, "lineHeight">,
): number {
  const value = block.lineHeight;
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  return BUTTON_LINE_HEIGHT;
}

/**
 * A title block's font weight.
 *
 * The renderer writes it onto the exported heading, and the editor sets it on
 * the canvas title in both view and edit mode. The edit surface is a `<p>`, so
 * without it a title drops from bold to regular as editing starts, and a host
 * or client that resets heading styles would show the email's titles regular.
 */
export const TITLE_FONT_WEIGHT = 700;

/**
 * Spacing (px) for the HTML a rich-text block stores — the `<p>`, `<ul>`,
 * `<ol>` and `<li>` elements TipTap produces.
 *
 * The editor canvas and the exported email must agree on these to the pixel,
 * so this is the one place they are stated. `@templatical/renderer` reads them
 * to build the global rule it emits; the editor's canvas CSS restates them as
 * literals (CSS cannot import a constant) and a parity test holds the two
 * together.
 *
 * Fixed px, never a `rem`- or base-size-derived scale: an email body is a
 * fixed-width document, so content spacing must not move when a consumer
 * scales the editor chrome.
 */
export const RICH_TEXT_SPACING = {
  /** Gap below every `<p>` except the last — the space between paragraphs. */
  paragraphGap: 8,
  /** Vertical margin on `<ul>` / `<ol>`. */
  listMarginY: 8,
  /** Left padding on `<ul>` / `<ol>` — the bullet indent. */
  listPaddingLeft: 24,
  /** Vertical margin on `<li>`. */
  listItemMarginY: 4,
} as const;

/**
 * The paragraph gap to draw and render for a stored `paragraphSpacing`. Any
 * finite number is kept, `0` and fractions included; anything else is
 * `RICH_TEXT_SPACING.paragraphGap`. The canvas and the renderer both call
 * this, so a block's gap on the canvas always equals its exported gap.
 */
export function resolveParagraphGap(spacing: unknown): number {
  return typeof spacing === "number" && Number.isFinite(spacing)
    ? spacing
    : RICH_TEXT_SPACING.paragraphGap;
}

export interface TitleBlock extends BaseBlock {
  type: "title";
  content: string;
  level: HeadingLevel;
  /** Text color. Unset = inherit the document-level `textColor`.
   * Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`.
   */
  color?: string;
  textAlign: "left" | "center" | "right";
  fontFamily?: string;
}

export interface ParagraphBlock extends BaseBlock {
  type: "paragraph";
  content: string;
  /**
   * Gap in px between this block's paragraphs — the space below every `<p>`
   * except the last. Absent means `RICH_TEXT_SPACING.paragraphGap`.
   *
   * Only affects a block holding more than one paragraph; a single `<p>` has no
   * internal gap, and the space around the block is `styles.padding`.
   *
   * `0` is a valid choice (paragraphs butted together) and is distinct from the
   * field being absent, so readers must test for `undefined` rather than
   * falsiness.
   */
  paragraphSpacing?: number;
}

export interface ImageBlock extends BaseBlock {
  type: "image";
  src: string;
  alt: string;
  width: number | "full";
  /**
   * Height in pixels. Absent means the height is derived from the width, so the
   * image keeps its aspect ratio — setting both stretches it, since email
   * clients don't support `object-fit`.
   */
  height?: number;
  /**
   * The image file's own size in px, when known: given by the media library,
   * read by an importer, or measured in the editor during an edit. Both or
   * neither; one without the other reads as unknown. It drives the editor's
   * aspect-ratio lock and is never rendered. Cleared when `src` changes
   * without a new size alongside it.
   */
  naturalWidth?: number;
  naturalHeight?: number;
  align: "left" | "center" | "right";
  /**
   * Corner radius in px. Omitted/0 = square corners. A radius of at least half
   * the rendered size rounds a square image to a circle, which is how avatar
   * and portrait layouts are built. A radius per corner is also accepted.
   */
  borderRadius?: BorderRadiusValue;
  /**
   * Border around the image itself, per side. Omitted = no border; a side with
   * width 0 is not drawn.
   */
  border?: BorderValue;
  linkUrl?: string;
  linkOpenInNewTab?: boolean;
  placeholderUrl?: string;
  decorative?: boolean;
  /**
   * Whether the image fills its column on a phone (`mj-image`
   * `fluid-on-mobile`). Omitted keeps the automatic rule: fluid only when the
   * image fills its column on desktop. `true` always emits the attribute;
   * `false` never does. Video thumbnails have no equivalent and stay on the
   * automatic rule.
   */
  fluidOnMobile?: boolean;
}

export interface ButtonBlock extends BaseBlock {
  type: "button";
  text: string;
  url: string;
  openInNewTab?: boolean;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  backgroundColor: string;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  textColor: string;
  /** Corner radius in px — one number, or a radius per corner. */
  borderRadius: BorderRadiusValue;
  /**
   * Border around the button itself, per side. Omitted = no border; a side
   * with width 0 is not drawn. For an outline ("ghost") button, set
   * `backgroundColor` to the keyword `"transparent"` (the background control
   * stores it) and set `textColor` too — a new button is `#333333` with white
   * text. An empty fill exports as `transparent`, because MJML paints
   * `#414141` when the attribute is omitted.
   */
  border?: BorderValue;
  fontSize: number;
  /**
   * The label's line height as a multiple of its font size, like
   * `BUTTON_LINE_HEIGHT`. Omitted is `BUTTON_LINE_HEIGHT` (1.2), so a
   * stored button renders as it does today. It applies to every line of a
   * wrapped label. A value that is not a finite number above 0 is ignored
   * and renders as omitted.
   *
   * @exclusiveMinimum 0
   */
  lineHeight?: number;
  buttonPadding: SpacingValue;
  fontFamily?: string;
  /**
   * Label weight. `"regular"` is 400, `"medium"` is 500 and `"bold"` is 700.
   * Omitted renders bold, which is what a button with no weight renders.
   */
  fontWeight?: "regular" | "medium" | "bold";
  /**
   * Omitted fits the label. A number is px. `"full"` spans the column. A
   * percentage is a share of the column's content box (the column less the
   * button's side padding), rendered natively by MJML, so the button shrinks
   * with its column on a phone.
   */
  width?: number | "full" | PercentWidth;
  /**
   * Placement of the button within its column. No visible effect when `width`
   * is `"full"`, since the button then spans the column. A percentage width
   * still uses `align`.
   */
  align: "left" | "center" | "right";
}

/**
 * A share of the column, from `"0%"` to `"100%"`.
 * @pattern ^(?:100(?:\.0+)?|\d{1,2}(?:\.\d+)?)%$
 */
export type PercentWidth = `${number}%`;

export interface DividerBlock extends BaseBlock {
  type: "divider";
  lineStyle: "solid" | "dashed" | "dotted";
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  color: string;
  thickness: number;
  /**
   * `"full"` spans the column and a number is pixels. A percentage is a share
   * of the column: MJML renders it natively, and it shrinks with the column on
   * a phone where a pixel width would overflow.
   */
  width: number | "full" | PercentWidth;
}

export interface VideoBlock extends BaseBlock {
  type: "video";
  url: string;
  openInNewTab?: boolean;
  thumbnailUrl: string;
  alt: string;
  width: number | "full";
  /**
   * Height in pixels for the thumbnail. Absent means the height is derived from
   * the width, so the thumbnail keeps its aspect ratio — setting both stretches
   * it, since email clients don't support `object-fit`.
   */
  height?: number;
  align: "left" | "center" | "right";
  placeholderUrl?: string;
}

export type SocialPlatform =
  | "facebook"
  | "twitter"
  | "instagram"
  | "linkedin"
  | "xing"
  | "youtube"
  | "tiktok"
  | "pinterest"
  | "email"
  | "whatsapp"
  | "telegram"
  | "discord"
  | "snapchat"
  | "reddit"
  | "github"
  | "dribbble"
  | "behance"
  | "website"
  | "custom";

/**
 * Every `SocialPlatform` that has a built-in glyph: all of them except
 * `"custom"`, whose icon is its own image (`CustomSocialIcon`).
 */
export type BuiltInSocialPlatform = Exclude<SocialPlatform, "custom">;

/**
 * The icon's shape. `plain` is the glyph alone, with no badge or outline.
 */
export type SocialIconStyle =
  "solid" | "outlined" | "rounded" | "square" | "circle" | "plain";

/**
 * The colors an icon is drawn in: each platform's own brand color, or one
 * tone (dark or light) for every icon.
 */
export type SocialIconTone = "brand" | "dark" | "light";

export type SocialIconSize = "small" | "medium" | "large";

/**
 * An icon drawn with its platform's built-in glyph, in the block's
 * `iconStyle` and `iconTone`.
 */
export interface BuiltInSocialIcon {
  id: string;
  platform: BuiltInSocialPlatform;
  url: string;
}

/**
 * An icon drawn from its own image. The block's `iconSize` sets its width and
 * its height follows the image's proportions. The block's `iconStyle` and
 * `iconTone` don't apply: the image is shown as it is, with no badge, tint or
 * rounded corners.
 */
export interface CustomSocialIcon {
  id: string;
  platform: "custom";
  url: string;
  /** URL of the icon image. A square image lines up with the built-in icons. */
  imageUrl: string;
  /** Text alternative for the image, read out in place of the icon. */
  alt?: string;
}

/** One icon in a social block: a built-in platform glyph, or a custom image when `platform` is `"custom"`. */
export type SocialIcon = BuiltInSocialIcon | CustomSocialIcon;

export interface SocialBlock extends BaseBlock {
  type: "social";
  icons: SocialIcon[];
  iconStyle: SocialIconStyle;
  /** Absent means `"brand"`. */
  iconTone?: SocialIconTone;
  iconSize: SocialIconSize;
  spacing: number;
  align: "left" | "center" | "right";
}

export interface SpacerBlock extends BaseBlock {
  type: "spacer";
  height: number;
}

export interface HtmlBlock extends BaseBlock {
  type: "html";
  content: string;
}

export interface MenuItem {
  id: string;
  text: string;
  url: string;
  openInNewTab: boolean;
  bold: boolean;
  underline: boolean;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  color?: string;
}

export interface MenuBlock extends BaseBlock {
  type: "menu";
  items: MenuItem[];
  fontSize: number;
  fontFamily?: string;
  /** Base text/link color. Unset = inherit the document-level `textColor`.
   * Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`.
   */
  color?: string;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  linkColor?: string;
  textAlign: "left" | "center" | "right";
  separator: string;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  separatorColor: string;
  spacing: number;
}

export interface TableCell {
  id: string;
  /**
   * The cell's inline HTML, as the editor writes it: text with `<strong>`,
   * `<em>`, `<u>`, `<s>`, `<sub>`, `<sup>`, `<mark>`, `<a href>`, styled
   * `<span>`s, merge-tag spans and `<br>` for a line break. No `<p>`, lists or
   * headings. Escape `&`, `<` and `>` in text (`a &amp; b`).
   */
  content: string;
  /**
   * How many columns the cell spans, as HTML `colspan`. Absent means 1. The
   * cells it covers are absent from the row. A row's spans add up to its
   * width; the widest row is the table's column count (`tableColumnCount`),
   * and a narrower row ends before the table's right edge. An integer above 1000 is
   * read as 1000; any other value that is not an integer of at least 2 is read
   * as 1.
   *
   * @asType integer
   * @minimum 2
   * @maximum 1000
   */
  colSpan?: number;
}

export interface TableRow {
  id: string;
  cells: TableCell[];
}

export interface TableBlock extends BaseBlock {
  type: "table";
  rows: TableRow[];
  hasHeaderRow: boolean;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  headerBackgroundColor?: string;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  borderColor: string;
  borderWidth: number;
  cellPadding: number;
  fontSize: number;
  fontFamily?: string;
  /** Text color. Unset = inherit the document-level `textColor`.
   * Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`.
   */
  color?: string;
  textAlign: "left" | "center" | "right";
}

/**
 * A countdown needs an image URL from `init({ countdown: { imageUrl } })`
 * or a headless `blockRenderers.countdown` using `renderCountdownImage`.
 * The SDK ships no GIF server. Without an image URL, rendering emits an
 * unrenderable marker.
 */
export interface CountdownBlock extends BaseBlock {
  type: "countdown";
  /**
   * Wall-clock date and time the countdown runs to, `YYYY-MM-DDTHH:mm`, read
   * in `timezone`. `countdownTargetTime` turns it into an instant.
   */
  targetDate: string;
  /** IANA timezone `targetDate` is read in, such as `"Europe/Berlin"`. */
  timezone: string;
  showDays: boolean;
  showHours: boolean;
  showMinutes: boolean;
  showSeconds: boolean;
  separator: ":" | "-" | " ";
  digitFontSize: number;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  digitColor: string;
  /** Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`. */
  labelColor: string;
  labelFontSize: number;
  /**
   * Background behind the digits, drawn by the countdown image.
   * `styles.backgroundColor` is the block's own cell around it.
   * Store opaque colours as lowercase `#rrggbb`, partial alpha as `rgba(r, g, b, a)`, and `transparent` only to override inheritance. An older `""` reads as unset; optional colours are omitted when unset and required colours are stored as `""`.
   */
  digitBackgroundColor: string;
  fontFamily?: string;
  labelDays: string;
  labelHours: string;
  labelMinutes: string;
  labelSeconds: string;
  expiredMessage: string;
  expiredImageUrl: string;
  hideOnExpiry: boolean;
}

export interface CustomBlock extends BaseBlock {
  type: "custom";
  customType: string;
  fieldValues: Record<string, unknown>;
  renderedHtml?: string;
  /**
   * The definition's `stylesheet`, copied in when `renderedHtml` is written.
   * A render provider's backend has no definition to ask, so
   * `@templatical/renderer` emits this when no
   * `getCustomBlockStylesheet` resolver is passed. A resolver, when passed,
   * decides every type, so a stale copy never overrides a live definition.
   */
  renderedStylesheet?: string;
  dataSourceFetched?: boolean;
}

/**
 * Layout-only hole where authored content is spliced in. Extends BaseBlock so
 * Block walkers stay typed (`styles` unused; spliced out before render).
 */
export interface SlotBlock extends BaseBlock {
  type: "slot";
}

/**
 * Layout-only band rendered as `mj-wrapper`. The block is the band:
 * `styles.backgroundColor` / `styles.padding` / `borderRadius` /
 * `backgroundImage` map to the wrapper. `fullWidth` spans the recipient's
 * viewport; absent or false keeps the band at the email width. A corner
 * radius is ignored while `fullWidth` is on. Legal in layout only.
 */
export interface WrapperBlock extends BaseBlock {
  type: "wrapper";
  children: Block[];
  /**
   * Corner radius in px, one number or one per corner. Ignored while
   * `fullWidth` is on: a viewport-wide band has no visible corners, so the
   * renderer omits `border-radius`.
   */
  borderRadius?: BorderRadiusValue;
  /** Image behind the band; `styles.backgroundColor` is its fallback. */
  backgroundImage?: BackgroundImage;
  /**
   * When true, the band spans the recipient's viewport (`full-width` on
   * `mj-wrapper`) while its children stay at the email width. Absent or
   * false keeps the band at that width.
   */
  fullWidth?: boolean;
}

export type Block =
  | SectionBlock
  | TitleBlock
  | ParagraphBlock
  | ImageBlock
  | ButtonBlock
  | DividerBlock
  | VideoBlock
  | SocialBlock
  | SpacerBlock
  | HtmlBlock
  | MenuBlock
  | TableBlock
  | CountdownBlock
  | CustomBlock
  | SlotBlock
  | WrapperBlock;

export type BlockType = Block["type"];
