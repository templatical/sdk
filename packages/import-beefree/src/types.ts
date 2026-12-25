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
  page: BeeFreePage;
  comments?: Record<string, unknown>;
}

export interface BeeFreePage {
  /** Where the Beefree editor's saved JSON keeps the preheader and its translations. */
  head?: BeeFreeHead;
  language?: { label?: string; value: string };
  title?: string;
  description?: string;
  rows: BeeFreeRow[];
  body?: BeeFreeBody;
}

export interface BeeFreeBody {
  language?: { label?: string; value: string };
  type?: string;
  webFonts?: BeeFreeWebFont[];
  content?: {
    style?: Record<string, string>;
    computedStyle?: Record<string, string>;
  };
  container?: {
    style?: Record<string, string>;
  };
}

export interface BeeFreeWebFont {
  name: string;
  fontFamily?: string;
  url?: string;
}

export interface BeeFreeRow {
  uuid?: string;
  type?: string;
  locked?: boolean;
  synced?: boolean;
  empty?: boolean;
  columns: BeeFreeColumn[];
  container?: {
    style?: Record<string, string>;
  };
  content?: {
    style?: Record<string, string>;
    computedStyle?: Record<string, string | boolean>;
  };
}

export interface BeeFreeColumn {
  uuid?: string;
  "grid-columns"?: number;
  style?: Record<string, string>;
  modules: BeeFreeModule[];
}

export interface BeeFreeModule {
  translations?: BeeFreeTranslations;
  type: string;
  locked?: boolean;
  uuid?: string;
  descriptor: BeeFreeModuleDescriptor;
}

export interface BeeFreeModuleDescriptor {
  style?: Record<string, string>;
  /** Phone overrides of `style` (padding, font size, alignment); reported as dropped. */
  mobileStyle?: Record<string, unknown>;
  /**
   * Values Beefree computed for the module. Numbers appear in older exports
   * (`width: 187.5`), and the Icons module nests objects (`iconSpacing`), so
   * every reader checks the type it needs.
   */
  computedStyle?: Record<string, unknown>;
  text?: BeeFreeTextContent;
  paragraph?: BeeFreeTextContent;
  heading?: BeeFreeHeadingContent;
  list?: BeeFreeTextContent;
  image?: BeeFreeImageContent;
  button?: BeeFreeButtonContent;
  divider?: BeeFreeDividerContent;
  spacer?: BeeFreeSpacerContent;
  html?: BeeFreeHtmlContent;
  /** Social icons for the Social module, icon items for the Icons module. */
  iconsList?: BeeFreeSocialContent | BeeFreeIconsContent;
  video?: BeeFreeVideoContent;
  /** The Menu module's items; its style is `style` and `computedStyle`. */
  menuItemsList?: BeeFreeMenuItemsList;
  table?: BeeFreeTableContent;
}

export interface BeeFreeTextContent {
  translations?: BeeFreeTranslations;
  style?: Record<string, string>;
  computedStyle?: Record<string, string>;
  html: string;
}

export interface BeeFreeHeadingContent {
  translations?: BeeFreeTranslations;
  title?: string;
  text?: string;
  style?: Record<string, string>;
}

export interface BeeFreeImageContent {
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

export interface BeeFreeButtonContent {
  translations?: BeeFreeTranslations;
  label: string;
  href?: string;
  style?: Record<string, string>;
}

export interface BeeFreeDividerContent {
  style?: Record<string, string>;
}

export interface BeeFreeSpacerContent {
  style?: Record<string, string>;
}

export interface BeeFreeHtmlContent {
  html: string;
}

export interface BeeFreeSocialContent {
  icons: BeeFreeSocialIcon[];
}

export interface BeeFreeIconsContent {
  icons: BeeFreeIconItem[];
}

/** An item of the Icons module (`mailup-bee-newsletter-modules-icons`). */
export interface BeeFreeIconItem {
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

export interface BeeFreeSocialIcon {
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
export interface BeeFreeVideoContent {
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
export interface BeeFreeMenuItemsList {
  translations?: BeeFreeTranslations;
  items: BeeFreeMenuItem[];
}

export interface BeeFreeMenuItem {
  text: string;
  link?: { href?: string; target?: string; title?: string };
}

/** The Table module's `table` (`IPluginModuleTable` in `bee.ts`). */
export interface BeeFreeTableContent {
  content?: {
    /** Header rows; Beefree writes one, or none when the header is off. */
    headers?: BeeFreeTableRow[];
    rows?: BeeFreeTableRow[];
  };
  /** Body text style and the `border-{top,right,bottom,left}` shorthands. */
  style?: Record<string, string>;
  /** `headers{BackgroundColor,Color,FontSize,FontWeight,TextAlign}`, `linkColor`, `alternateRowBackgroundColor`. */
  computedStyle?: Record<string, string>;
}

export interface BeeFreeTableRow {
  cells: BeeFreeTableCell[];
}

export interface BeeFreeTableCell {
  html?: string;
}

/**
 * The report types are the shared contract in `@templatical/types`,
 * re-exported here for callers and for this package's own imports.
 * `customFonts` lists web fonts from `page.body.webFonts` that carry a URL.
 */
export type {
  ConversionStatus,
  ImportReport,
  ImportReportEntry,
  ImportResult,
} from "@templatical/types";
