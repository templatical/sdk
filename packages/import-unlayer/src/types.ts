/**
 * Unlayer JSON type definitions.
 * Based on the design JSON shape produced by `editor.saveDesign()` in
 * react-email-editor / Unlayer's hosted editor.
 */

export interface UnlayerTemplate {
  counters?: Record<string, number>;
  body: UnlayerBody;
  schemaVersion?: number;
}

export interface UnlayerBody {
  id?: string;
  rows: UnlayerRow[];
  headers?: UnlayerRow[];
  footers?: UnlayerRow[];
  values: UnlayerBodyValues;
}

/**
 * A row or body background image. The vocabulary is Unlayer's own (its CSS →
 * design mapper in `unlayer/elements`).
 */
export interface UnlayerBackgroundImage {
  url?: string;
  /** `true` paints the full-width band behind the row; `false` the content area. */
  fullWidth?: boolean;
  /** `"no-repeat"`, `"repeat"`, `"repeat-x"` or `"repeat-y"`; a boolean in older designs. */
  repeat?: string | boolean;
  /** `"cover"`, `"contain"` or `"custom"`, the image at its own size. */
  size?: string;
  /** `"center"`, `"top-left"` … `"bottom-right"`, or `"custom"` with `customPosition`. */
  position?: string;
  /** `[x, y]` as CSS lengths or percentages; read when `position` is `"custom"`. */
  customPosition?: [string, string];
  /**
   * Older designs only: `true` is `cover`, `false` the image at its own size.
   * Read only when `size` is absent. Assumed from Unlayer's legacy exports,
   * not verified against a real legacy HTML export.
   */
  cover?: boolean;
  /**
   * Older designs only: `true` is centre top, `false` left top. Read only
   * when `position` is absent. Assumed from Unlayer's legacy exports, not
   * verified against a real legacy HTML export.
   */
  center?: boolean;
}

export interface UnlayerFontFamily {
  label?: string;
  value?: string;
}

/**
 * Document-level link styling: colours are strings, flags are booleans.
 * The hover pair has no Templatical field.
 */
export interface UnlayerLinkStyle {
  body?: boolean;
  inherit?: boolean;
  linkColor?: string;
  linkHoverColor?: string;
  linkUnderline?: boolean;
  linkHoverUnderline?: boolean;
}

export interface UnlayerBodyValues {
  backgroundColor?: string;
  backgroundImage?: UnlayerBackgroundImage;
  contentWidth?: string;
  contentAlignment?: string;
  fontFamily?: UnlayerFontFamily | string;
  textColor?: string;
  linkStyle?: UnlayerLinkStyle;
  preheaderText?: string;
  [key: string]: unknown;
}

export interface UnlayerRow {
  id?: string;
  cells: number[];
  columns: UnlayerColumn[];
  values: UnlayerRowValues;
}

export interface UnlayerRowValues {
  backgroundColor?: string;
  backgroundImage?: UnlayerBackgroundImage;
  padding?: string;
  columnsBackgroundColor?: string;
  hideMobile?: boolean;
  hideDesktop?: boolean;
  noStackMobile?: boolean;
  _meta?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface UnlayerColumn {
  id?: string;
  contents: UnlayerContent[];
  values: UnlayerColumnValues;
}

export interface UnlayerColumnValues {
  backgroundColor?: string;
  padding?: string;
  border?: Record<string, string>;
  _meta?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface UnlayerContent {
  type: string;
  values: UnlayerContentValues;
}

export interface UnlayerLinkAction {
  name?: string;
  values?: { href?: string; target?: string };
}

/**
 * `width` and `height` are the uploaded file's own size, not the size the
 * image is shown at. `autoWidth` (Unlayer's default when absent) shows it at
 * that size, capped at the column; `autoWidth: false` shows it at `maxWidth`,
 * a percentage of the column.
 */
export interface UnlayerImageSrc {
  url?: string;
  width?: number;
  height?: number;
  autoWidth?: boolean;
  maxWidth?: string;
}

export interface UnlayerButtonColors {
  color?: string;
  backgroundColor?: string;
  hoverColor?: string;
  hoverBackgroundColor?: string;
}

export interface UnlayerBorder {
  borderTopWidth?: string;
  borderTopStyle?: string;
  borderTopColor?: string;
}

export interface UnlayerMenuItem {
  key?: string;
  text: string;
  link?: UnlayerLinkAction;
}

export interface UnlayerMenu {
  items: UnlayerMenuItem[];
}

export interface UnlayerSocialIcon {
  name?: string;
  url?: string;
  type?: string;
}

export interface UnlayerSocialIcons {
  iconType?: string;
  editor?: { data?: { showTitle?: boolean } };
  icons?: UnlayerSocialIcon[];
}

export interface UnlayerContentValues {
  // shared
  containerPadding?: string;
  textAlign?: string;
  fontFamily?: UnlayerFontFamily | string;
  fontSize?: string;
  fontWeight?: string | number;
  color?: string;
  hideMobile?: boolean;
  hideDesktop?: boolean;
  // text / heading
  text?: string;
  textJson?: unknown;
  headingType?: string;
  // image
  src?: UnlayerImageSrc;
  altText?: string;
  action?: UnlayerLinkAction;
  // image / button
  borderRadius?: string;
  // button
  buttonColors?: UnlayerButtonColors;
  padding?: string;
  /**
   * `autoWidth` (default `true`) fits the label. With `autoWidth: false`,
   * `width` is a percentage of the column, such as `"50%"`.
   */
  size?: { autoWidth?: boolean; width?: string };
  /** The label's line height, such as `"120%"` (Unlayer's default). */
  lineHeight?: string;
  href?: UnlayerLinkAction;
  // divider
  border?: UnlayerBorder;
  width?: string;
  // html
  html?: string;
  // menu
  menu?: UnlayerMenu;
  layout?: "horizontal" | "vertical";
  separator?: string;
  // social
  icons?: UnlayerSocialIcons;
  // video
  videoUrl?: string;
  thumbnailUrl?: string;
  [key: string]: unknown;
}

/**
 * Conversion status for each content node in the import report.
 */
export type ConversionStatus =
  "converted" | "approximated" | "html-fallback" | "skipped";

/**
 * A single entry in the import report.
 */
export interface ImportReportEntry {
  unlayerContentType: string;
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
 * The result of an Unlayer import operation.
 */
export interface ImportResult {
  content: import("@templatical/types").TemplateContent;
  report: ImportReport;
}
