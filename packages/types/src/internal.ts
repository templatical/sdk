/**
 * Types and helpers Templatical's own packages share.
 * This entry is not covered by semver.
 */

export { isPluralString } from "./plural";
export { parseColor, COLOR_FIELDS } from "./color";
export type { ParsedColor } from "./color";

export type { BorderSide } from "./blocks";

export {
  HEADING_LEVEL_FONT_SIZE,
  MOBILE_OVERRIDE_FIELDS,
  mobileOverrideFields,
  TITLE_FONT_WEIGHT,
  TITLE_LINE_HEIGHT,
  PARAGRAPH_LINE_HEIGHT,
  resolveParagraphGap,
  BORDER_CORNERS,
  BORDER_SIDES,
  toBorderCss,
  toBorderDeclarations,
  toBorderRadiusCss,
  uniformBorder,
} from "./blocks";

export {
  BACKGROUND_POSITIONS_X,
  BACKGROUND_POSITIONS_Y,
  encodeCssUrl,
  resolveBackgroundImage,
} from "./background-image";

export type { AppliedHero } from "./hero";

export { imageAspectRatio, resolveHero } from "./hero";

export {
  applyMobileOverrides,
  mobileDesktopField,
  resolveMobileOverrides,
} from "./mobile";

export type { SocialIconGlyph } from "./social";

export {
  SOCIAL_ICON_TONES,
  SOCIAL_ICON_GLYPHS,
  SOCIAL_ICON_STYLES,
  socialIconAssetDir,
  socialIconColors,
  socialIconGlyphScale,
  socialIconHalo,
} from "./social";

export { blockIdsOf } from "./operations";

export { deepEqual } from "./deep-equal";

export { assertCollaborationLocks } from "./collaboration";

export { isTranslatablePath } from "./localization";

export { isTranslatableHtmlPath } from "./locale-strings";

export {
  migrateBlocks,
  readSchemaVersion,
  toCurrentTemplate,
} from "./schema-version";

export { deepMergeDefaults } from "./defaults";

export type { CustomBlockFieldType } from "./custom-blocks";

export { assertNoSlotInContent, assertNoWrapperInContent } from "./layout";

export {
  decodeHtmlEntities,
  findOpenTagEnd,
  getTagAttrValue,
} from "./html-scan";

export {
  THEME_MODE_INDEPENDENT_TOKENS,
  THEME_OVERRIDE_TOKENS,
} from "./theme-tokens";

export { fillEmptyParagraphs } from "./rich-text";

export { toTableCellHtml } from "./table-cell-html";

export {
  cellColSpan,
  rowSpanTotal,
  parseHtmlSpan,
  canMergeTableCell,
  canSplitTableCell,
} from "./table";

export {
  BUILT_IN_FONT_STACKS,
  firstFontFamily,
  formatFontFamilies,
  isGenericFontFamily,
  parseFontFamilies,
  quoteFontFamily,
  resolveFontStack,
} from "./fonts";

export { replaceMergeTagSpans } from "./merge-tag-html";

export {
  builtInPresetOf,
  getMergeTagSample,
  hasMergeTagSamples,
  resolveHtmlLogicMergeTagLabels,
  resolveHtmlMergeTagLabels,
  resolveSyntax,
  scanCombinedSyntaxMatches,
  scanSyntaxMatches,
  substituteHtmlMergeTagSamples,
  substituteTextMergeTagSamples,
  unwrapHtmlResolvedMergeTags,
} from "./merge-tags";
