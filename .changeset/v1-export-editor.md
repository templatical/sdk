---
"@templatical/editor": minor
---

`@templatical/editor` exports every type its configuration, its instance and the template content use, so an editor-only install can name them without installing `@templatical/types` or `@templatical/quality`. New type exports:

- Provider and config contracts: `CommentsProvider`, `Comment`, `CommentAuthor`, `CommentChange`, `CommentInput`, `CommentPatch`, `CommentsListParams`, `CountdownProvider`, `EditorUser`, `MergeTag`, `MergeTagRequestContext`, `SyntaxPreset`, `SyntaxPresetName`, `TranslationProvider`, `TranslationRequest`, `TranslationResult`, `TranslationField`, `VersionHistoryProvider`, `VersionHistoryListParams`, `VersionHistoryListResult`, `TemplateVersion`, the media provider's `MediaAssetPatch`, `MediaCategory`, `MediaCreateInput`, `MediaFolder`, `MediaFolderInput`, `MediaFoldersProvider`, `MediaListPage`, `MediaListParams`, `MediaResult`, `MediaStorageInfo`, `MediaUsageInfo`, `SavedBlockInput`, `SavedBlockPatch`, the custom block field types (`CustomBlockField` and its members, `SelectOption`, `DataSourceConfig`, `DataSourceFetchContext`), `AiMergeTag`, `AiMergeTagSyntax`, `AiMessageKind`, `AiRewriteHandlers`, `AiRewritePreset` and `OperationErrorCode`.
- Each member of `Operation` (`AddBlockOperation`, `UpdateBlockOperation`, …) and `LocaleLayerExpect`.
- The block model: `Block`, `BaseBlock`, every block type (`ButtonBlock`, `SectionBlock`, …), `TemplateSettings`, their field types (`BorderValue`, `SpacingValue`, `BackgroundImage`, `SocialIcon`, `MobileOverrides`, …) and `BlockDefaultsFor`.
- The lint options inside `init({ lint })`: `LintOptions`, `A11yLintOptions`, `StructureLintOptions`, `LinkLintOptions`, `DeliverabilityLintOptions`, `CompatLintOptions`, `LocalizationLintOptions`, `LintThresholds`, `DeliverabilityThresholds`, `CompatibilityThresholds`, `RuleOverrides` and `Severity`.

These types are the same ones `@templatical/types` and `@templatical/quality` export, so a value typed with either package fits the other.
