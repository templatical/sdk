// Blocks
export type { PluralString } from "./plural";
export { plural, isPluralString } from "./plural";
export type {
  BaseBlock,
  Block,
  BlockStyles,
  BlockType,
  BlockVisibility,
  BorderCorner,
  BorderRadiusValue,
  BorderSide,
  BorderSideValue,
  BorderStyle,
  BorderValue,
  CornerRadius,
  ButtonBlock,
  ColumnLayout,
  CountdownBlock,
  CustomBlock,
  DividerBlock,
  DividerPercentWidth,
  PercentWidth,
  HtmlBlock,
  ImageBlock,
  MenuBlock,
  MenuItemData,
  MobileOverrides,
  SectionBlock,
  SectionWrapper,
  SlotBlock,
  BuiltInSocialIcon,
  BuiltInSocialPlatform,
  CustomSocialIcon,
  SocialIcon,
  SocialIconTone,
  SocialIconSize,
  SocialIconStyle,
  SocialIconsBlock,
  SocialPlatform,
  SpacerBlock,
  SpacingValue,
  TableBlock,
  TableCellData,
  TableRowData,
  TitleBlock,
  ParagraphBlock,
  HeadingLevel,
  VideoBlock,
  WrapperBlock,
} from "./blocks";
export {
  HEADING_LEVEL_FONT_SIZE,
  MOBILE_BREAKPOINT_PX,
  MOBILE_OVERRIDE_FIELDS,
  mobileOverrideFields,
  BUTTON_LINE_HEIGHT,
  buttonLineHeight,
  TITLE_FONT_WEIGHT,
  TITLE_LINE_HEIGHT,
  PARAGRAPH_LINE_HEIGHT,
  RICH_TEXT_SPACING,
  resolveParagraphGap,
  BORDER_CORNERS,
  BORDER_SIDES,
  toBorderCss,
  toBorderDeclarations,
  toBorderRadiusCss,
  uniformBorder,
} from "./blocks";
export { parsePercentWidth, roundHundredths } from "./percent-width";
export type { VideoUrlInfo } from "./video";
export { getVideoThumbnail, parseVideoUrl } from "./video";
export type { CountdownProvider } from "./countdown";
export {
  COUNTDOWN_ALT_LOCALES,
  countdownAltText,
  countdownTargetTime,
  countdownWallTime,
} from "./countdown";
export {
  COLUMN_LAYOUT_PERCENTS,
  columnWidthsIssue,
  sectionColumnPercents,
} from "./columns";

// Background images (sections and wrapper bands)
export type {
  BackgroundImage,
  BackgroundPositionX,
  BackgroundPositionY,
  BackgroundSize,
  ResolvedBackgroundImage,
} from "./background-image";
export {
  BACKGROUND_POSITIONS_X,
  BACKGROUND_POSITIONS_Y,
  BACKGROUND_SIZES,
  createBackgroundImage,
  encodeCssUrl,
  resolveBackgroundImage,
} from "./background-image";

// Hero mode (a one-column section rendered as mj-hero)
export type {
  AppliedHero,
  HeroCandidate,
  HeroNotAppliedReason,
  HeroVerticalAlign,
  ResolvedHero,
  SectionHero,
} from "./hero";
export { HERO_VERTICAL_ALIGNS, imageAspectRatio, resolveHero } from "./hero";
export type {
  MobileOverrideIgnoredReason,
  ResolvedMobileOverrides,
} from "./mobile";
export {
  applyMobileOverrides,
  mobileDesktopField,
  resolveMobileOverrides,
} from "./mobile";

// Social icon glyphs (shared by the editor's inline SVG + the renderer's PNG rasterizer)
export type { SocialIconGlyph } from "./social";
export {
  SOCIAL_ICON_TONES,
  SOCIAL_ICON_GLYPHS,
  SOCIAL_ICON_STYLES,
  SOCIAL_ICON_TONE_COLORS,
  socialIconAssetDir,
  socialIconColors,
  socialIconGlyphScale,
  socialIconHalo,
} from "./social";

// Saved blocks (reusable user-authored block groups + the storage contract)
export type {
  SavedBlock,
  SavedBlockInput,
  SavedBlockInsertMeta,
  SavedBlockPatch,
  SavedBlocksListParams,
  SavedBlocksOptions,
  SavedBlocksProvider,
} from "./saved-blocks";

// Test email (the bring-your-own sending contract)
export type {
  TestEmailOptions,
  TestEmailPayload,
  TestEmailProvider,
} from "./test-email";

// Media (the bring-your-own DAM / gallery contract)
export type {
  MediaAsset,
  MediaAssetPatch,
  MediaCategory,
  MediaCreateInput,
  MediaFolder,
  MediaFolderInput,
  MediaFoldersProvider,
  MediaListPage,
  MediaListParams,
  MediaOptions,
  MediaProvider,
  MediaRequestContext,
  MediaStorageInfo,
  MediaUsageInfo,
} from "./media";

// Templates (the bring-your-own save/load contract)
export type {
  Template,
  TemplatePatch,
  TemplatesOptions,
  TemplateSaveTrigger,
  TemplatesProvider,
} from "./templates";

// Render (the bring-your-own MJML/HTML contract)
export type { RenderPayload, RenderProvider } from "./render";

// Version history (the bring-your-own version contract)
export type {
  TemplateVersion,
  VersionHistoryListParams,
  VersionHistoryListResult,
  VersionHistoryOptions,
  VersionHistoryProvider,
} from "./version-history";

// Comments (the bring-your-own review contract)
export type {
  Comment,
  CommentAuthor,
  CommentChange,
  CommentEventMeta,
  CommentInput,
  CommentPatch,
  CommentsListParams,
  CommentsOptions,
  CommentsProvider,
} from "./comments";

// Who is editing — a top-level config key, read by comments and by
// collaboration presence.
export type { EditorUser } from "./user";

// Operations (vocabulary v2) and the engine that applies them
export type {
  AddBlockOperation,
  AddLocaleOperation,
  BlockParent,
  DeleteBlockOperation,
  LocaleLayerExpect,
  MoveBlockOperation,
  Operation,
  OperationContext,
  OperationErrorCode,
  OperationLock,
  RemoveLocaleOperation,
  SetContentOperation,
  SetDefaultLocaleOperation,
  UpdateBlockOperation,
  UpdateBlockLocaleOperation,
  UpdateSettingsOperation,
  UpdateSettingsLocaleOperation,
} from "./operations";
export {
  blockIdsOf,
  applyOperations,
  createSetDefaultLocaleOperation,
  applyOperationsInPlace,
  getColumnCount,
  OperationError,
} from "./operations";
export { invertOperations } from "./invert-operations";
export { deepEqual } from "./deep-equal";

// Collaboration (the bring-your-own realtime contract)
export type {
  BlockLock,
  BlockLockHolder,
  CollaborationActor,
  CollaborationConflictCode,
  CollaborationConnectionState,
  CollaborationHandlers,
  CollaborationJoin,
  CollaborationJoinSession,
  CollaborationMember,
  CollaborationProvider,
  CollaborationRemoteChange,
  OperationBatch,
  OperationsAfterResult,
  RevisionedBatch,
} from "./collaboration";
export { CollaborationConflict } from "./collaboration";

// Type guards
export {
  isButton,
  isCountdown,
  isCustomBlock,
  isDivider,
  isHtml,
  isImage,
  isMenu,
  isSection,
  isSlot,
  isSocialIcons,
  isSpacer,
  isTable,
  isTitle,
  isParagraph,
  isVideo,
  isWrapper,
} from "./guards";

// Template
export type { TemplateContent, TemplateSettings } from "./template";

// Localization
export type {
  LocalizedText,
  BlockLocaleLayer,
  SettingsLocaleLayer,
  LocaleCoverage,
} from "./localization";
export {
  TRANSLATABLE_FIELDS,
  SETTINGS_TRANSLATABLE_FIELDS,
  isSafePath,
  isLocaleTag,
  readPath,
  writePath,
  translatableFields,
  isTranslatablePath,
  isStructuralLocalePath,
  sourceHash,
  localizeBlock,
  pruneLocaleOrphans,
  pruneSettingsLocaleOrphans,
  IMPLIED_LOCALE_DEFAULTS,
  withImpliedLocaleDefaults,
  defaultLocaleOf,
  resolveLocale,
  localeCoverage,
  localeHiddenBlocks,
  defaultLocaleGaps,
} from "./localization";
export { createDefaultTemplateContent } from "./template";
export type {
  TemplateMigration,
  TemplateSchemaVersionErrorCode,
} from "./schema-version";
export {
  CURRENT_SCHEMA_VERSION,
  TemplateSchemaVersionError,
  migrateBlocks,
  migrateTemplate,
  readSchemaVersion,
  toCurrentTemplate,
} from "./schema-version";
export type { ContentDirection } from "./direction";
export {
  RTL_LANGUAGE_PRIMARY_SUBTAGS,
  isRtlLanguageTag,
  resolveContentDirection,
} from "./direction";

// Translation
export type {
  TranslationProvider,
  TranslationRequest,
  TranslationField,
  TranslationResult,
  TranslationErrorCode,
} from "./translation";
export { TRANSLATION_MAX_FIELDS, TRANSLATION_MAX_CHARS } from "./translation";
export type { LocaleString } from "./locale-strings";
export {
  TRANSLATABLE_HTML_FIELDS,
  maskTags,
  unmaskTags,
  localeStrings,
  applyLocaleStrings,
} from "./locale-strings";

// Defaults
export type { BlockDefaults, TemplateDefaults } from "./defaults";
export {
  deepMergeDefaults,
  DEFAULT_BLOCK_DEFAULTS,
  DEFAULT_TEMPLATE_DEFAULTS,
  TITLE_BLOCK_DEFAULTS,
  PARAGRAPH_BLOCK_DEFAULTS,
  IMAGE_BLOCK_DEFAULTS,
  BUTTON_BLOCK_DEFAULTS,
  DIVIDER_BLOCK_DEFAULTS,
  SECTION_BLOCK_DEFAULTS,
  VIDEO_BLOCK_DEFAULTS,
  SOCIAL_ICONS_BLOCK_DEFAULTS,
  SPACER_BLOCK_DEFAULTS,
  HTML_BLOCK_DEFAULTS,
  MENU_BLOCK_DEFAULTS,
  TABLE_BLOCK_DEFAULTS,
  COUNTDOWN_BLOCK_DEFAULTS,
} from "./defaults";

// Custom blocks
export type {
  CustomBlockBooleanField,
  CustomBlockColorField,
  CustomBlockDefinition,
  CustomBlockField,
  CustomBlockFieldBase,
  CustomBlockFieldType,
  CustomBlockImageField,
  CustomBlockNumberField,
  CustomBlockRepeatableField,
  CustomBlockSelectField,
  CustomBlockTextField,
  CustomBlockTextareaField,
  DataSourceConfig,
  DataSourceFetchContext,
  SelectOption,
} from "./custom-blocks";
export {
  createCustomBlockLiquid,
  CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT,
  CUSTOM_BLOCK_LIQUID_RENDER_LIMIT,
} from "./custom-block-liquid";
export type { CustomBlockLiquidModule } from "./custom-block-liquid";

// Block factory
export {
  cloneBlock,
  createBlock,
  createButtonBlock,
  createCountdownBlock,
  createCustomBlock,
  createDividerBlock,
  createHtmlBlock,
  createImageBlock,
  createMenuBlock,
  createSectionBlock,
  createSlotBlock,
  createSocialIconsBlock,
  createSpacerBlock,
  createTableBlock,
  createTitleBlock,
  createParagraphBlock,
  createVideoBlock,
  createWrapperBlock,
  generateId,
} from "./factory";

// Layout overlay (pure splice of authored content into a slot)
export {
  applyLayout,
  assertNoSlotInContent,
  assertNoWrapperInContent,
  layoutWrapsSlot,
  validateLayout,
} from "./layout";

// Event emitter
export { EventEmitter } from "./events";

// Utilities
export { safeClone } from "./clone";
export {
  SAFE_LINK_SCHEMES,
  DANGEROUS_SCRIPT_SCHEMES,
  DATA_IMAGE_SRC_PATTERN,
  HTML_URL_ATTRIBUTES,
  HTML_FORBIDDEN_ATTRIBUTES,
  normalizeUrlForSchemeCheck,
  extractUrlScheme,
  isSafeHtmlUrl,
  isSafeUrlAttribute,
} from "./url-policy";
export {
  decodeHtmlEntities,
  findOpenTagEnd,
  getTagAttrValue,
} from "./html-scan";
export { fillEmptyParagraphs, isBlankRichText } from "./rich-text";
export { toTableCellHtml } from "./table-cell-html";
export {
  cellColSpan,
  rowSpanTotal,
  tableColumnCount,
  MAX_TABLE_COL_SPAN,
  parseHtmlSpan,
  canMergeTableCell,
  canSplitTableCell,
  changeTableSpan,
} from "./table";
export type { TableSpanChange } from "./table";
export type { TableCellHtml } from "./table-cell-html";
export type { FontFamily } from "./fonts";
export {
  BUILT_IN_FONT_STACKS,
  canonicalFontStack,
  firstFontFamily,
  formatFontFamilies,
  isGenericFontFamily,
  normalizeFontStack,
  parseFontFamilies,
  quoteFontFamily,
  resolveFontStack,
} from "./fonts";

// Merge tags
export {
  convertMergeTagsToValues,
  replaceMergeTagSpans,
  scanMergeTagSpans,
} from "./merge-tag-html";
export type { SyntaxMatch, SyntaxPreset, SyntaxPresetName } from "./merge-tags";
export {
  builtInPresetOf,
  containsMergeTag,
  getLogicMergeTagKeyword,
  getMergeTagLabel,
  getMergeTagSample,
  hasMergeTagSamples,
  getSyntaxClosingChar,
  getSyntaxTriggerChar,
  isLogicMergeTagValue,
  isMergeTagValue,
  resolveHtmlLogicMergeTagLabels,
  resolveHtmlMergeTagLabels,
  resolveSyntax,
  scanCombinedSyntaxMatches,
  scanSyntaxMatches,
  substituteHtmlMergeTagSamples,
  substituteTextMergeTagSamples,
  SYNTAX_PRESETS,
  unwrapHtmlResolvedMergeTags,
} from "./merge-tags";

// Preview resolution
export type {
  PreviewResolveContext,
  PreviewResolveTrigger,
  PreviewSurface,
  ResolvePreview,
} from "./preview-resolution";
export { isRenderableTemplateContent } from "./preview-resolution";

// Config
export type {
  ColorsConfig,
  CustomFont,
  DisplayCondition,
  DisplayConditionRequestContext,
  DisplayConditionsConfig,
  ExportResult,
  FontsConfig,
  LogicTagsConfig,
  LogicPair,
  LogicTag,
  MediaResult,
  MergeTag,
  MergeTagRequestContext,
  MergeTagsConfig,
  TemplateSettingsConfig,
  ThemeOverrides,
  UiTheme,
  ViewportSize,
} from "./config";
export { SdkError } from "./config";
export { ThrottledError } from "./config";
export type { SdkErrorCode, SdkErrorOptions } from "./config";

// AI (the bring-your-own AI contract)
export type {
  AiAppliedBatch,
  AiChatMessage,
  AiChatRequest,
  AiAltTextRequest,
  AiConversationProvider,
  AiChatAttachment,
  AiErrorCode,
  AiFeatureName,
  AiFixFinding,
  AiFixRequest,
  AiLimitDetails,
  AiMergeTag,
  AiMergeTags,
  AiMergeTagSyntax,
  AiMessageBatch,
  AiMessageKind,
  AiOperationsResult,
  AiProvider,
  AiReplay,
  AiReplayContext,
  AiReplayOutcome,
  AiRequestBase,
  AiRewriteHandlers,
  AiRewritePreset,
  AiRewriteRequest,
  AiTurnHandlers,
  AiTurnResult,
} from "./ai";

export { elementIdIssues } from "./element-ids";
