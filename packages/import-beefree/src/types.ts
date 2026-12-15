export type BeeFreeTranslations = Record<string, Record<string, unknown>>;

/**
 * Beefree JSON type definitions.
 * Based on the Beefree export format used by the BEE Plugin / BEE Pro editor.
 */

export interface BeeFreeHead {
  meta?: {
    preheader?: string;
    subject?: string;
    title?: string;
    description?: string;
    lang?: string;
    translations?: BeeFreeTranslations;
  };
}

export interface BeeFreeTemplate {
  /** Read only when `page.head` is absent; Beefree saves the head on the page. */
  head?: BeeFreeHead;
  language?: { label?: string; value: string };
  page: BeeFreeePage;
  comments?: Record<string, unknown>;
}

export interface BeeFreeePage {
  /** Where the Beefree editor's saved JSON keeps the preheader and its translations. */
  head?: BeeFreeHead;
  language?: { label?: string; value: string };
  title?: string;
  description?: string;
  rows: BeeFreeeRow[];
  body?: BeeFreeeBody;
}

export interface BeeFreeeBody {
  language?: { label?: string; value: string };
  type?: string;
  webFonts?: BeeFreeeWebFont[];
  content?: {
    style?: Record<string, string>;
    computedStyle?: Record<string, string>;
  };
  container?: {
    style?: Record<string, string>;
  };
}

export interface BeeFreeeWebFont {
  name: string;
  fontFamily?: string;
  url?: string;
}

export interface BeeFreeeRow {
  uuid?: string;
  type?: string;
  locked?: boolean;
  synced?: boolean;
  empty?: boolean;
  columns: BeeFreeeColumn[];
  container?: {
    style?: Record<string, string>;
  };
  content?: {
    style?: Record<string, string>;
    computedStyle?: Record<string, string | boolean>;
  };
}

export interface BeeFreeeColumn {
  uuid?: string;
  "grid-columns"?: number;
  style?: Record<string, string>;
  modules: BeeFreeeModule[];
}

export interface BeeFreeeModule {
  translations?: BeeFreeTranslations;
  type: string;
  locked?: boolean;
  uuid?: string;
  descriptor: BeeFreeeModuleDescriptor;
}

export interface BeeFreeeModuleDescriptor {
  style?: Record<string, string>;
  /** Phone overrides of `style` (padding, font size, alignment); reported as dropped. */
  mobileStyle?: Record<string, unknown>;
  /**
   * Values Beefree computed for the module. Numbers appear in older exports
   * (`width: 187.5`), and the Icons module nests objects (`iconSpacing`), so
   * every reader checks the type it needs.
   */
  computedStyle?: Record<string, unknown>;
  text?: BeeFreeeTextContent;
  paragraph?: BeeFreeeTextContent;
  heading?: BeeFreeeHeadingContent;
  list?: BeeFreeeTextContent;
  image?: BeeFreeeImageContent;
  button?: BeeFreeeButtonContent;
  divider?: BeeFreeeeDividerContent;
  spacer?: BeeFreeeSpacerContent;
  html?: BeeFreeeHtmlContent;
  /** Social icons for the Social module, icon items for the Icons module. */
  iconsList?: BeeFreeeSocialContent | BeeFreeeIconsContent;
  video?: BeeFreeeVideoContent;
  /** The Menu module's items; its style is `style` and `computedStyle`. */
  menuItemsList?: BeeFreeeMenuItemsList;
  table?: BeeFreeeTableContent;
}

export interface BeeFreeeTextContent {
  translations?: BeeFreeTranslations;
  style?: Record<string, string>;
  computedStyle?: Record<string, string>;
  html: string;
}

export interface BeeFreeeHeadingContent {
  translations?: BeeFreeTranslations;
  title?: string;
  text?: string;
  style?: Record<string, string>;
}

export interface BeeFreeeImageContent {
  translations?: BeeFreeTranslations;
  src: string;
  /** Per-recipient image source; `src` is its editor preview fallback. */
  dynamicSrc?: string;
  href?: string;
  /**
   * Written by the GIPHY addon: the GIF's page on giphy.com, not a link the
   * author set. The importer links an image from `href` only.
   */
  url?: string;
  alt?: string;
  width?: string;
  height?: string;
  prefix?: string;
  style?: Record<string, string>;
}

export interface BeeFreeeButtonContent {
  translations?: BeeFreeTranslations;
  label: string;
  href?: string;
  style?: Record<string, string>;
}

export interface BeeFreeeeDividerContent {
  style?: Record<string, string>;
}

export interface BeeFreeeSpacerContent {
  style?: Record<string, string>;
}

export interface BeeFreeeHtmlContent {
  html: string;
}

export interface BeeFreeeSocialContent {
  icons: BeeFreeeSocialIcon[];
}

export interface BeeFreeeIconsContent {
  icons: BeeFreeeIconItem[];
}

/** An item of the Icons module (`mailup-bee-newsletter-modules-icons`). */
export interface BeeFreeeIconItem {
  /** The icon's image URL. */
  image?: string;
  alt?: string;
  title?: string;
  href?: string;
  target?: string;
  text?: string;
  textPosition?: string;
  /** The image file's own size, e.g. `"48px"`. */
  width?: string;
  height?: string;
}

export interface BeeFreeeSocialIcon {
  image?: {
    title?: string;
    src?: string;
    href?: string;
    prefix?: string;
    alt?: string;
    target?: string;
    /** The icon file's size. A number of px, or a px length. */
    width?: string | number;
    height?: string | number;
  };
  name?: string;
  text?: string;
  type?: string;
  id?: string;
}

/**
 * The Video module's `video` (`IPluginModuleVideo` in Beefree's `bee.ts`).
 * The width is the module's `style.width` / `computedStyle.width` and the
 * alignment its `computedStyle.class`.
 */
export interface BeeFreeeVideoContent {
  translations?: BeeFreeTranslations;
  src: string;
  /** `thumbnail` carries `thumbSrc`; `embedded` and `custom` play in place. */
  mode?: "thumbnail" | "embedded" | "custom";
  thumbSrc?: string;
  thumbAlt?: string;
  thumbRatio?: string;
  /** The play icon Beefree draws over the thumbnail. */
  iconSrc?: string;
  iconType?: number;
  iconSize?: number;
  iconColor1?: string;
  iconColor2?: string;
  controls?: boolean;
  loop?: boolean;
}

/** The Menu module's `menuItemsList` (`IPluginModuleMenu` in `bee.ts`). */
export interface BeeFreeeMenuItemsList {
  translations?: BeeFreeTranslations;
  items: BeeFreeeMenuItem[];
}

export interface BeeFreeeMenuItem {
  text: string;
  link?: { href?: string; target?: string; title?: string };
}

/** The Table module's `table` (`IPluginModuleTable` in `bee.ts`). */
export interface BeeFreeeTableContent {
  content?: {
    /** Header rows; Beefree writes one, or none when the header is off. */
    headers?: BeeFreeeTableRow[];
    rows?: BeeFreeeTableRow[];
  };
  /** Body text style and the `border-{top,right,bottom,left}` shorthands. */
  style?: Record<string, string>;
  /** `headers{BackgroundColor,Color,FontSize,FontWeight,TextAlign}`, `linkColor`, `alternateRowBackgroundColor`. */
  computedStyle?: Record<string, string>;
}

export interface BeeFreeeTableRow {
  cells: BeeFreeeTableCell[];
}

export interface BeeFreeeTableCell {
  html?: string;
}

/**
 * Conversion status for each module in the import report.
 */
export type ConversionStatus =
  "converted" | "approximated" | "html-fallback" | "skipped";

/**
 * A single entry in the import report.
 */
export interface ImportReportEntry {
  beeFreeModuleType: string;
  templaticalBlockType: string | null;
  status: ConversionStatus;
  note?: string;
}

/**
 * The full import report returned alongside the converted template.
 */
export interface ImportReport {
  entries: ImportReportEntry[];
  warnings: string[];
  summary: {
    total: number;
    converted: number;
    approximated: number;
    htmlFallback: number;
    skipped: number;
  };
}

/**
 * The result of a Beefree import operation.
 */
export interface ImportResult {
  content: import("@templatical/types").TemplateContent;
  report: ImportReport;
  /**
   * Web fonts to load, taken from `page.body.webFonts` entries that carry a
   * URL. A host passes them to the editor's `fonts.customFonts` and to
   * `render`. System stacks and `inherit` are left out. On a
   * `fonts.googleapis.com` `/css` or `/css2` URL, a family that names no
   * styles is requested with regular, bold and both italics; any other URL
   * is kept as written.
   */
  customFonts: import("@templatical/types").CustomFont[];
}
