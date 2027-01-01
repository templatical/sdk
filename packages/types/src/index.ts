// Blocks

export { plural } from "./plural";
export type { PluralString } from "./plural";
export type {
  BaseBlock,
  Block,
  BlockStyles,
  BlockType,
  BlockVisibility,
  BorderCorner,
  BorderRadiusValue,
  BorderSideValue,
  BorderStyle,
  BorderValue,
  CornerRadius,
  ButtonBlock,
  ColumnLayout,
  CountdownBlock,
  CustomBlock,
  DividerBlock,
  PercentWidth,
  HtmlBlock,
  ImageBlock,
  MenuBlock,
  MenuItem,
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
  SocialBlock,
  SocialPlatform,
  SpacerBlock,
  SpacingValue,
  TableBlock,
  TableCell,
  TableRow,
  TitleBlock,
  ParagraphBlock,
  HeadingLevel,
  VideoBlock,
  WrapperBlock,
} from "./blocks";
export {
  MOBILE_BREAKPOINT_PX,
  BUTTON_LINE_HEIGHT,
  buttonLineHeight,
  RICH_TEXT_SPACING,
} from "./blocks";
export { parsePercentWidth, roundHundredths } from "./percent-width";
export type { VideoUrlInfo } from "./video";
export { getVideoThumbnail, parseVideoUrl } from "./video";
export type { CountdownProvider } from "./countdown";
export {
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
} from "./background-image";
export { createBackgroundImage } from "./background-image";

// Hero mode (a one-column section rendered as mj-hero)
export type { HeroVerticalAlign, SectionHero } from "./hero";

// Social icon glyphs (shared by the editor's inline SVG + the renderer's PNG rasterizer)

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
  MediaImportInput,
  MediaListPage,
  MediaListParams,
  MediaOptions,
  MediaProvider,
  MediaRequestContext,
  MediaRequestOptions,
  OnRequestMedia,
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
  UpdateBlockLocaleOperation,
  UpdateBlockOperation,
  UpdateSettingsLocaleOperation,
  UpdateSettingsOperation,
} from "./operations";
export {
  applyOperations,
  createSetDefaultLocaleOperation,
  applyOperationsInPlace,
  getColumnCount,
  OperationError,
} from "./operations";
export { invertOperations } from "./invert-operations";

// Collaboration (the bring-your-own realtime contract)
export type {
  ActorType,
  BatchOrigin,
  BlockLock,
  BlockLockHolder,
  BlockLockTarget,
  CollaborationActor,
  CollaborationConflictCode,
  CollaborationConnectionState,
  CollaborationHandlers,
  CollaborationJoin,
  CollaborationJoinSession,
  CollaborationLocks,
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
  isCustom,
  isDivider,
  isHtml,
  isImage,
  isMenu,
  isSection,
  isSlot,
  isSocial,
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
  LocaleCoverage,
  SettingsLocaleLayer,
} from "./localization";
export {
  TRANSLATABLE_FIELDS,
  SETTINGS_TRANSLATABLE_FIELDS,
  isSafePath,
  isLocaleTag,
  readPath,
  writePath,
  translatableFields,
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

// Import reports (one contract for every @templatical/import-* package)
export type {
  ConversionStatus,
  ImportReport,
  ImportReportEntry,
  ImportResult,
} from "./import-report";

export {
  CURRENT_SCHEMA_VERSION,
  TemplateSchemaVersionError,
  migrateBlocks,
  migrateTemplate,
} from "./schema-version";
export type {
  TemplateMigration,
  TemplateSchemaVersionErrorCode,
} from "./schema-version";
export type { ContentDirection } from "./direction";
export { resolveContentDirection } from "./direction";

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
export type {
  BlockDefaults,
  BlockDefaultsFor,
  TemplateDefaults,
} from "./defaults";
export {
  DEFAULT_BLOCK_DEFAULTS,
  DEFAULT_TEMPLATE_DEFAULTS,
  TITLE_BLOCK_DEFAULTS,
  PARAGRAPH_BLOCK_DEFAULTS,
  IMAGE_BLOCK_DEFAULTS,
  BUTTON_BLOCK_DEFAULTS,
  DIVIDER_BLOCK_DEFAULTS,
  SECTION_BLOCK_DEFAULTS,
  VIDEO_BLOCK_DEFAULTS,
  SOCIAL_BLOCK_DEFAULTS,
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
  createSocialBlock,
  createSpacerBlock,
  createTableBlock,
  createTitleBlock,
  createParagraphBlock,
  createVideoBlock,
  createWrapperBlock,
  generateId,
} from "./factory";

// Layout overlay (pure splice of authored content into a slot)
export { applyLayout, layoutWrapsSlot, validateLayout } from "./layout";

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

export { isBlankRichText } from "./rich-text";

export { tableColumnCount, MAX_TABLE_COL_SPAN, changeTableSpan } from "./table";
export type { TableSpanChange } from "./table";

// Fonts
export type { FontFamily } from "./fonts";
export {
  canonicalFontStack,
  formatFontFamilies,
  isGenericFontFamily,
  parseFontFamilies,
} from "./fonts";

// Colours
export type { ParsedColor } from "./color";
export { parseColor } from "./color";

// Merge tags
export { convertMergeTagsToValues } from "./merge-tag-html";
export type { ConvertMergeTagsOptions } from "./merge-tag-html";
export type { SyntaxPreset, SyntaxPresetName } from "./merge-tags";
export {
  containsMergeTag,
  getLogicMergeTagKeyword,
  getMergeTagLabel,
  getSyntaxClosingChar,
  getSyntaxTriggerChar,
  isLogicMergeTagValue,
  isMergeTagValue,
  SYNTAX_PRESETS,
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
  AiAltTextRequest,
  AiAppliedBatch,
  AiChatAttachment,
  AiChatMessage,
  AiChatRequest,
  AiConversationListParams,
  AiConversationListResult,
  AiConversationProvider,
  AiErrorCode,
  AiFeatureName,
  AiLimitDetails,
  AiFixFinding,
  AiFixRequest,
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
