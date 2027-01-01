# @templatical/renderer

## 1.1.0

### Patch Changes

- Updated dependencies [7f7dde9]
  - @templatical/types@1.1.0

## 1.0.3

### Patch Changes

- @templatical/types@1.0.3

## 1.0.2

### Patch Changes

- @templatical/types@1.0.2

## 1.0.1

### Patch Changes

- @templatical/types@1.0.1

## 1.0.0

### Major Changes

- 2edc56a: Breaking changes:

  - A table cell's `content` is inline HTML instead of plain text, and `renderToMjml` no longer escapes it. Content that writes cells by hand escapes `&`, `<` and `>` in cell text (`a &amp; b`). Stored templates and saved blocks without a `schemaVersion` are converted on load by schema step 1, which escapes `&`, `<` and `>` in each cell's text and keeps its `data-merge-tag` and `data-logic-merge-tag` spans as the 0.x renderer found them, so they render the same text as before.
  - The Beefree, MJML and Easy Email Pro importers store a cell's inline markup instead of its plain text. A cell's paragraphs, lists or nested table become line breaks, other elements and styling a cell element can't carry are dropped, and unsafe link addresses are removed, reported `approximated`. A `<` inside a `{{ }}`, `{% %}` or `{# #}` token is read as a tag and filtered when a `>` closes it inside the token. Otherwise it stays as written, unless the tag an HTML parser would read from it, which runs to the next `>` past the token or to the end of the cell, is an unknown element or carries an event handler, a URL, a style or a quoted value: then the `<` is escaped. Write comparisons with spaces (`a < b`).

  Table cells hold rich text.

  - In the editor, clicking a cell edits it with the paragraph toolbar's inline controls: bold, italic, underline, strike, sub- and superscript, font, size, colour, highlight, letter spacing, links, merge tags and logic tags. Enter adds a line break, Tab and Shift+Tab move to the next and previous cell, and Escape finishes. A cell has no paragraphs, lists or alignment of its own.
  - Merge tags typed or loaded into a cell become tags, as in a paragraph, in the base rows and in translated cell text. A cell stored before 1.0 becomes a tag on its first load: `useEditor` and `useCollaboration` take `normalizeMigrated(content)`, called on loaded content after migration, and the editor normalizes merge tags there.
  - The link and accessibility linters read links in table cells: `link.*` rules, `a11y.link-vague-text`, `a11y.link-empty`, `a11y.link-href-empty` and `a11y.link-target-blank-no-rel`, whose fix adds `rel="noopener"` in every cell.
  - The importers turn source HTML into what a cell holds with `toTableCellHtml(html)` from `@templatical/types/internal`, which is not covered by semver. It has no public replacement: content you write by hand escapes cell text as described above.

- 2edc56a: Breaking changes:

  - `TemplateContent.schemaVersion` is required. Content objects built by hand in TypeScript add `schemaVersion: CURRENT_SCHEMA_VERSION`, or are passed through `migrateTemplate(content).content`.
  - The template JSON Schema requires `schemaVersion`. A backend that validates stored JSON against it runs `migrateTemplate` (or `templatical migrate <file> --write`) over templates stored before 1.0.
  - `SavedBlock.schemaVersion` and `SavedBlockInput.schemaVersion` are required. A `SavedBlocksProvider` stores `schemaVersion` from `create` and from an `update` patch that carries it, and returns it unchanged from `list`. An entry stored before 1.0 is returned with `schemaVersion: 0`, which migrates on load: `null` is `invalid_schema_version`, and a store that drops the version re-runs the migration on every load, escaping table cells again.
  - `validateTemplate()` (`@templatical/template-tools`) checks a document as written against the 1.0 block definitions, so a template stored before 1.0 with a countdown or hero can fail it. Pass `migrateTemplate(content).content` to it. The CLI's `templatical validate` migrates in memory first and needs no change.

  Templates carry a `schemaVersion`, and every SDK entry point that loads, renders or lints content migrates older stored content in memory, so templates saved before 1.0 keep loading, rendering and linting unchanged. The library's `validateTemplate()` (`@templatical/template-tools`) is the exception: it validates the document as written and reports a newer version as a `schema.schemaVersion` issue. The CLI's `validate`, `render` and `strings` migrate in memory before they read the file.

  - `TemplateContent.schemaVersion` (required) is the version of the stored JSON shape. `createDefaultTemplateContent` and every importer write `CURRENT_SCHEMA_VERSION` (1). Content without the field is read as version 0.
  - `migrateTemplate(input)` returns `{ content, from, migrated }`: the content at the current version (the input itself when already current, otherwise a migrated copy). On `@templatical/types/internal`, which serves Templatical's own packages and isn't covered by semver, `toCurrentTemplate(content)` is the lenient form for values that may not be template content, `migrateBlocks(blocks, schemaVersion)` handles a bare block list, and `readSchemaVersion(value)` reads a stored field.
  - Content a newer SDK wrote is refused with `TemplateSchemaVersionError` (an `SdkError`, codes `schema_version_unsupported`, `invalid_schema_version`, `invalid_template`).
  - The editor (`init({ content, layout })`, `setContent()`, `create({ content })`, `templates.load`, version history), core (`useEditor`, `load()`, `create()`), `renderToMjml`, every `lint*` function, `createEditingSession` and the CLI's `validate`, `render`, `edit` and `strings` migrate on the way in.
  - With collaboration, a session that opens a template stored at an older version sends the migrated document back as one `setContent` batch with no undo step, so the backend stores the current shape without migration code of its own. `useEditor` gains `takeMigratedTemplate(templateId)` for the controller.
  - `setContent` operations may carry `schemaVersion`; the engine writes it when present and keeps the document's own when absent. A value outside 0 to `CURRENT_SCHEMA_VERSION` is `invalid_operation` in a current batch and `schema_version_unsupported` in an older batch.
  - `SavedBlock.schemaVersion` (required) and `SavedBlockInput.schemaVersion`: the editor sends the current version with every create and every content update, and `useSavedBlocks` migrates older entries when the list loads, leaving out (and reporting through `onError`) an entry a newer SDK wrote.
  - New CLI command `templatical migrate <file> [--write]`. `validate` migrates a file stored at an older version in memory before it checks it, so a 0.x countdown or hero passes, and reports the stored version on stderr and as `migratedFrom` in `--json`, valid or not; a file without a `blocks` array, or one a migration step can't read, is checked as written. `render`, `strings` and `live --host` read a file the same way. A newer or malformed `schemaVersion` is checked as written and is a structural error.

- 2edc56a: Breaking changes:

  - `CountdownBlock.backgroundColor` → `CountdownBlock.digitBackgroundColor`: the background the countdown image draws behind the digits. `styles.backgroundColor` stays the block's own cell. `COUNTDOWN_BLOCK_DEFAULTS.digitBackgroundColor` is `"#ffffff"`, and a countdown image endpoint that reads the block's fields (for example from the query string `imageUrl` builds) reads `digitBackgroundColor`.
  - Stored templates and saved blocks migrate automatically: schema step 1 renames the field, language-layer overrides included, in every SDK entry point that loads content. Only code that reads or writes the field itself changes.
  - During a rolling deploy, a 1.0 backend refuses an older batch's patch that names a countdown's `backgroundColor`, and every language path through a wrapper's `children`, with `schema_version_unsupported`. Rebuild a refused patch from current content and resend it with `schemaVersion: CURRENT_SCHEMA_VERSION`. Other countdown patches from a 0.x editor pass the version check and are then validated as usual.

- 2edc56a: Breaking changes:

  - `HeroVerticalAlign` `"middle"` → `"center"`, matching `BackgroundPositionY`: the type is `"top" | "center" | "bottom"`; write `section.hero.verticalAlign: "center"`. `HERO_VERTICAL_ALIGNS` is removed with no public replacement (keep your own list), and `resolveHero` moved to `@templatical/types/internal`, which isn't covered by semver. An unknown stored value renders as `"center"`.
  - During a rolling deploy, a 1.0 backend refuses an older batch's patch that names a section's `hero`, and every language path through a wrapper's `children`, with `schema_version_unsupported`. Rebuild a refused patch from current content and resend it with `schemaVersion: CURRENT_SCHEMA_VERSION`. Other section patches from a 0.x editor pass the version check and are then validated as usual.
  - Stored templates and saved blocks migrate automatically: schema step 1 rewrites `"middle"` to `"center"`, language layers included, in every SDK entry point that loads content. Only code that reads or writes `verticalAlign` itself changes.

  The renderer still writes `vertical-align="middle"` on `mj-hero`, so the email is unchanged. The MJML and Easy Email Pro importers read `vertical-align="middle"` as `"center"`.

- 2edc56a: Breaking changes:

  - `@templatical/renderer` no longer exports `resolveParagraphGap`; it stays in `@templatical/types/internal`, which is not covered by semver.
  - `@templatical/renderer` no longer exports `getWidthPercentages`, which ignored `SectionBlock.columnWidths`. Use `sectionColumnPercents(section)` from `@templatical/types` for a section's percentages, or `COLUMN_LAYOUT_PERCENTS[layout]` for a preset.
  - `@templatical/renderer` no longer exports `getWidthPixels`. No replacement. For a preset, the renderer uses exact fractions of the section's width (the render context's `containerWidth`, before wrapper or section padding): `width / 3` per column for `"3"`, `width / 3` and `2 * width / 3` for `"1-2"` and `"2-1"`; any other preset, `COLUMN_LAYOUT_PERCENTS[layout][i] / 100` × the width. For `columnWidths`, use `sectionColumnPercents(section)[i] / 100` × that width; its percentages are rounded to hundredths, so `"3"` read that way gives 199.98px, not 200px, at a 600px section width.
  - `@templatical/editor` no longer exports the `FontOption` type; no public signature used it. Remove the import, and define an application-owned type if you need one.
  - `@templatical/template-tools/live` no longer exports `processAlive`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
  - `@templatical/template-tools/live` no longer exports `openBrowser`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
  - `@templatical/template-tools/live` no longer exports `deepEqual`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
  - `@templatical/template-tools/live` no longer exports `PID_FILE`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
  - `@templatical/template-tools/live` no longer exports `pidfilePath`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
  - `@templatical/template-tools/live` no longer exports `PidfileInfo`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
  - `@templatical/template-tools/live` no longer exports `readPidfile`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
  - `@templatical/template-tools/live` no longer exports `verifyLiveServer`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
  - `@templatical/template-tools/live` no longer exports `IDENTITY_TIMEOUT_MS`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
  - `@templatical/template-tools/live` no longer exports `LiveServerCheck`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.

  `startBridge`, `startBridgePreferring` and `WORKING_DIR` stay on `@templatical/template-tools/live`.

- 2edc56a: Breaking changes:

  - `RenderOptions.defaultFallbackFont` → `RenderOptions.defaultFallback`, the name `init({ fonts: { defaultFallback } })` and `RenderPayload.fonts.defaultFallback` already use, so a backend passes the payload's value straight through.
  - Internal: the `RenderContext` constructor takes one `RenderContextOptions` object instead of 12 positional arguments. `RenderContext` is exported as a type only, as before, so no consumer constructs one and nothing changes for callers: a `blockRenderers` callback receives its context.
  - `RenderContext.defaultFallbackFont` → `RenderContext.defaultFallback`, read from the context a `blockRenderers` callback receives.

- 2edc56a: Breaking changes:

  - `AppliedHero` moved to `@templatical/types/internal`, not covered by semver.
  - `BACKGROUND_POSITIONS_X` moved to `@templatical/types/internal`, not covered by semver.
  - `BACKGROUND_POSITIONS_Y` moved to `@templatical/types/internal`, not covered by semver.
  - `BACKGROUND_SIZES` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `BORDER_CORNERS` moved to `@templatical/types/internal`, not covered by semver.
  - `BORDER_SIDES` moved to `@templatical/types/internal`, not covered by semver.
  - `BUILT_IN_FONT_STACKS` moved to `@templatical/types/internal`, not covered by semver.
  - `BorderSide` moved to `@templatical/types/internal`, not covered by semver.
  - `COUNTDOWN_ALT_LOCALES` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `CustomBlockFieldType` moved to `@templatical/types/internal`, not covered by semver.
  - `ExportResult` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `FontFamily` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `HEADING_LEVEL_FONT_SIZE` moved to `@templatical/types/internal`, not covered by semver.
  - `HERO_VERTICAL_ALIGNS` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `HeroCandidate` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `HeroNotAppliedReason` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `MOBILE_OVERRIDE_FIELDS` moved to `@templatical/types/internal`, not covered by semver.
  - `MobileOverrideIgnoredReason` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `PARAGRAPH_LINE_HEIGHT` moved to `@templatical/types/internal`, not covered by semver.
  - `RTL_LANGUAGE_PRIMARY_SUBTAGS` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `ResolvedBackgroundImage` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `ResolvedHero` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `ResolvedMobileOverrides` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `SOCIAL_ICON_GLYPHS` moved to `@templatical/types/internal`, not covered by semver.
  - `SOCIAL_ICON_STYLES` moved to `@templatical/types/internal`, not covered by semver.
  - `SOCIAL_ICON_TONES` moved to `@templatical/types/internal`, not covered by semver.
  - `SOCIAL_ICON_TONE_COLORS` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `SocialIconGlyph` moved to `@templatical/types/internal`, not covered by semver.
  - `SyntaxMatch` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `TITLE_FONT_WEIGHT` moved to `@templatical/types/internal`, not covered by semver.
  - `TITLE_LINE_HEIGHT` moved to `@templatical/types/internal`, not covered by semver.
  - `applyMobileOverrides` moved to `@templatical/types/internal`, not covered by semver.
  - `assertNoSlotInContent` moved to `@templatical/types/internal`, not covered by semver.
  - `assertNoWrapperInContent` moved to `@templatical/types/internal`, not covered by semver.
  - `blockIdsOf` moved to `@templatical/types/internal`, not covered by semver.
  - `builtInPresetOf` moved to `@templatical/types/internal`, not covered by semver.
  - `decodeHtmlEntities` moved to `@templatical/types/internal`, not covered by semver.
  - `deepEqual` moved to `@templatical/types/internal`, not covered by semver.
  - `deepMergeDefaults` moved to `@templatical/types/internal`, not covered by semver.
  - `encodeCssUrl` moved to `@templatical/types/internal`, not covered by semver.
  - `fillEmptyParagraphs` moved to `@templatical/types/internal`, not covered by semver.
  - `findOpenTagEnd` moved to `@templatical/types/internal`, not covered by semver.
  - `firstFontFamily` moved to `@templatical/types/internal`, not covered by semver.
  - `formatFontFamilies` moved to `@templatical/types/internal`, not covered by semver.
  - `getMergeTagSample` moved to `@templatical/types/internal`, not covered by semver.
  - `getTagAttrValue` moved to `@templatical/types/internal`, not covered by semver.
  - `hasMergeTagSamples` moved to `@templatical/types/internal`, not covered by semver.
  - `imageAspectRatio` moved to `@templatical/types/internal`, not covered by semver.
  - `isGenericFontFamily` moved to `@templatical/types/internal`, not covered by semver.
  - `isPluralString` moved to `@templatical/types/internal`, not covered by semver.
  - `isRtlLanguageTag` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `isTranslatablePath` moved to `@templatical/types/internal`, not covered by semver.
  - `mobileDesktopField` moved to `@templatical/types/internal`, not covered by semver.
  - `mobileOverrideFields` moved to `@templatical/types/internal`, not covered by semver.
  - `normalizeFontStack` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `parseFontFamilies` moved to `@templatical/types/internal`, not covered by semver.
  - `quoteFontFamily` moved to `@templatical/types/internal`, not covered by semver.
  - `replaceMergeTagSpans` moved to `@templatical/types/internal`, not covered by semver.
  - `resolveBackgroundImage` moved to `@templatical/types/internal`, not covered by semver.
  - `resolveFontStack` moved to `@templatical/types/internal`, not covered by semver.
  - `resolveHero` moved to `@templatical/types/internal`, not covered by semver.
  - `resolveHtmlLogicMergeTagLabels` moved to `@templatical/types/internal`, not covered by semver.
  - `resolveHtmlMergeTagLabels` moved to `@templatical/types/internal`, not covered by semver.
  - `resolveMobileOverrides` moved to `@templatical/types/internal`, not covered by semver.
  - `resolveParagraphGap` moved to `@templatical/types/internal`, not covered by semver.
  - `resolveSyntax` moved to `@templatical/types/internal`, not covered by semver.
  - `scanCombinedSyntaxMatches` moved to `@templatical/types/internal`, not covered by semver.
  - `scanMergeTagSpans` removed from `@templatical/types`. No replacement; callers must provide their own equivalent if they relied on it.
  - `scanSyntaxMatches` moved to `@templatical/types/internal`, not covered by semver.
  - `socialIconAssetDir` moved to `@templatical/types/internal`, not covered by semver.
  - `socialIconColors` moved to `@templatical/types/internal`, not covered by semver.
  - `socialIconGlyphScale` moved to `@templatical/types/internal`, not covered by semver.
  - `socialIconHalo` moved to `@templatical/types/internal`, not covered by semver.
  - `substituteHtmlMergeTagSamples` moved to `@templatical/types/internal`, not covered by semver.
  - `substituteTextMergeTagSamples` moved to `@templatical/types/internal`, not covered by semver.
  - `toBorderCss` moved to `@templatical/types/internal`, not covered by semver.
  - `toBorderDeclarations` moved to `@templatical/types/internal`, not covered by semver.
  - `toBorderRadiusCss` moved to `@templatical/types/internal`, not covered by semver.
  - `uniformBorder` moved to `@templatical/types/internal`, not covered by semver.
  - `unwrapHtmlResolvedMergeTags` moved to `@templatical/types/internal`, not covered by semver.
  - `ACCESSIBILITY_RULES` moved to `@templatical/quality/internal`, not covered by semver.
  - `AnchorInfo` removed from `@templatical/quality`. No replacement; callers must provide their own equivalent if they relied on it.
  - `CANIEMAIL_DATA_DATE` removed from `@templatical/quality`. No replacement; callers must provide their own equivalent if they relied on it.
  - `COMPATIBILITY_RULES` moved to `@templatical/quality/internal`, not covered by semver.
  - `DEFAULT_COMPATIBILITY_THRESHOLDS` removed from `@templatical/quality`. No replacement; callers must provide their own equivalent if they relied on it.
  - `DELIVERABILITY_RULES` moved to `@templatical/quality/internal`, not covered by semver.
  - `DeliverabilityRuleMessageId` removed from `@templatical/quality`. Use `keyof DeliverabilityMessageMap` instead.
  - `LINK_RULES` moved to `@templatical/quality/internal`, not covered by semver.
  - `LOCALIZATION_RULES` moved to `@templatical/quality/internal`, not covered by semver.
  - `LinkRuleMessageId` removed from `@templatical/quality`. Use `keyof LinkMessageMap` instead.
  - `LocalizationRuleMessageId` removed from `@templatical/quality`. Use `keyof LocalizationMessageMap` instead.
  - `ResolvedCompatibilityOptions` moved to `@templatical/quality/internal`, not covered by semver.
  - `ResolvedDeliverabilityOptions` moved to `@templatical/quality/internal`, not covered by semver.
  - `ResolvedLinksOptions` moved to `@templatical/quality/internal`, not covered by semver.
  - `ResolvedOptions` moved to `@templatical/quality/internal`, not covered by semver.
  - `Rule` moved to `@templatical/quality/internal`, not covered by semver.
  - `RuleHit` moved to `@templatical/quality/internal`, not covered by semver.
  - `RuleMessageId` removed from `@templatical/quality`. Use `keyof MessageMap` instead.
  - `RuleMeta` moved to `@templatical/quality/internal`, not covered by semver.
  - `STRUCTURE_RULES` moved to `@templatical/quality/internal`, not covered by semver.
  - `StructureRuleMessageId` removed from `@templatical/quality`. Use `keyof StructureMessageMap` instead.
  - `Visitor` removed from `@templatical/quality`. No replacement; callers must provide their own equivalent if they relied on it.
  - `WalkContext` moved to `@templatical/quality/internal`, not covered by semver.
  - `extractAnchors` removed from `@templatical/quality`. No replacement; callers must provide their own equivalent if they relied on it.
  - `extractText` removed from `@templatical/quality`. No replacement; callers must provide their own equivalent if they relied on it.
  - `formatDeliverabilityMessage` removed. Use `formatIssueMessage(ruleId, params?, locale?)`.
  - `formatLinkMessage` removed. Use `formatIssueMessage(ruleId, params?, locale?)`.
  - `formatLocalizationMessage` removed. Use `formatIssueMessage(ruleId, params?, locale?)`.
  - `formatMessage` removed. Use `formatIssueMessage(ruleId, params?, locale?)`.
  - `formatStructureMessage` removed. Use `formatIssueMessage(ruleId, params?, locale?)`.
  - `getDeliverabilityMessages` removed. Use `getMessages(locale?)`, which returns every category's map merged.
  - `getLinkMessages` removed. Use `getMessages(locale?)`, which returns every category's map merged.
  - `getLocalizationMessages` removed. Use `getMessages(locale?)`, which returns every category's map merged.
  - `getStructureMessages` removed. Use `getMessages(locale?)`, which returns every category's map merged.
  - `hasNestedAnchors` removed from `@templatical/quality`. No replacement; callers must provide their own equivalent if they relied on it.
  - `isOpaqueHex` moved to `@templatical/quality/internal`, not covered by semver.
  - `parseHex` removed from `@templatical/quality`. No replacement; callers must provide their own equivalent if they relied on it.
  - `getMessages(locale?)` now returns every category's messages merged under full rule ids (`<id>.<variant>` when a rule has message variants). `locale` defaults to `en`.
  - `QualityMessages` and the category message-map types are exported from `@templatical/quality` for the public `getMessages()` return type.
  - `RenderContext` is type-only now. Callers receive a context through a `blockRenderers` callback; there is no standalone constructor.
  - `DEFAULT_TEXT_FONT_SIZE` removed from `@templatical/renderer`. No replacement; callers must provide their own equivalent if they relied on it.
  - Top-level `unmount()` removed from `@templatical/editor`. Use `editor.unmount()`.

- 2edc56a: Breaking changes:

  - Merge-tag and logic-tag values in a table cell that contain `<` or `>` are escaped, as in 0.x: a cell's `{% if a < b %}` reaches the HTML as `{% if a &lt; b %}`. Any other value, such as `{{ email }}` or `{{ x|default('y') }}`, is written as stored. Before this, a value the cell sanitizer kept entity-encoded in its attribute was decoded into live markup. Titles and paragraphs are unchanged. There is no opt-out for table cells: keep markup out of merge-tag values used in a table cell, or put that content in a paragraph or title.

  `convertMergeTagsToValues(html, options?)` takes `{ escapeUnsafeValues?: boolean }`, typed as the new `ConvertMergeTagsOptions` exported from `@templatical/types`; the renderer turns it on for table cells.

### Minor Changes

- 2edc56a: Table cells can span columns. `TableCell.colSpan` (an integer from 2 to 1000; absent means 1) renders as `colspan` on the cell's `<td>` or `<th>`, and the cells it covers are left out of the row, as in HTML. `@templatical/types` adds `tableColumnCount(block)` (the widest row, counting spans) and `MAX_TABLE_COL_SPAN`; the first-party helpers `cellColSpan(cell)`, `rowSpanTotal(cells)` and `parseHtmlSpan(value)` are on `@templatical/types/internal`, which isn't covered by semver.

  `changeTableSpan(block, rowId, cellId, change, defaultLocale)` merges or splits a cell in every language at once, and `canMergeTableCell` and `canSplitTableCell` (on `@templatical/types/internal`) check whether it can: a cell's `colSpan` is shared structure that a language layer can't override, and merging joins each language's own text. `@templatical/core`'s `useEditor` adds `changeTableSpan(blockId, rowId, cellId, change)`, one undo step, which works from any language view enabled for authoring; a non-default version absent from `localization.locales` is read-only and refuses it. A merge is refused past 1000 columns, and the merged translation is out of date when either cell's was out of date. Otherwise, when either cell showed its untranslated, non-blank default, it is out of date if it differs from the merged default and untranslated if it equals it.

  In the editor, the cell toolbar has **Merge with next cell** and **Split cell**, and the properties panel's column count and its add and remove buttons count spans: removing the last column narrows a cell that spans into it.

  A new structure rule, `structure.table-row-span-mismatch` (warning), reports a row whose cells span fewer columns than the table's widest row. The MJML importer keeps a cell's `colspan` and drops a `rowspan` other than 1, marking the table `approximated`. The template schema (`template-tools` and `ai-kit` copies) gains `colSpan`.

### Patch Changes

- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
  - @templatical/types@1.0.0

## 0.67.10

### Patch Changes

- Updated dependencies [b8a2401]
  - @templatical/types@0.67.10

## 0.67.9

### Patch Changes

- @templatical/types@0.67.9

## 0.67.8

### Patch Changes

- 436ed59: Links take the enclosing colour the cascade picks: a later `color: inherit` or `unset` takes the parent colour and an empty `color:` is ignored. A title whose paragraph font can't be copied onto the heading keeps its paragraph, so the font is no longer lost. The MJML importer reads colours back the same way, and a menu link's unreadable later colour no longer replaces a valid one.
- @templatical/types@0.67.8

## 0.67.7

### Patch Changes

- 853f010: A cleared title, menu or menu-item colour falls back to the next colour, keeping headings and links coloured inline.
- 088a721: Reading inline `font-family` and `font` declarations on paragraphs and titles no longer slows down quadratically on a long whitespace run inside the value. Output is unchanged.
- 7095e3a: Reading a `font` shorthand on paragraphs and titles no longer slows down quadratically on a long run of digits in its size or line-height. Output is unchanged.
- 76e6406: Title headings and links keep their designed size and colour in clients that drop `inherit` or the `<head>` stylesheet, such as Microsoft 365 Outlook on the web and Gmail (#1608).

  - `renderToMjml` writes a title's `font-size` in px, its `color` (the block's, else `settings.textColor`), `line-height` and `font-family` on the `<h1>`–`<h4>` itself, where it wrote `inherit` before.
  - Every link in title, paragraph and menu output carries `color` and `text-decoration` inline. The colour is `settings.linkColor`, else the nearest enclosing text colour, else the block's colour, else `settings.textColor`; the decoration follows `settings.linkUnderline` (a menu item's own `underline`). A colour or decoration the link sets itself is kept. The `<head>` `a { … }` rule stays as a fallback.
  - `convertMjmlTemplate` reads this output back without storing those derived values: a heading or link value equal to the document cascade stays inherited, and an explicit `mj-text` attribute stays the block's own.
  - `convertMjmlTemplate` sets `settings.textColor` from an `mj-all` colour when the `mj-text` default sets none, as MJML applies it.

  Exported HTML for every template with titles or links changes; stored templates are unchanged.

- @templatical/types@0.67.7

## 0.67.6

### Patch Changes

- @templatical/types@0.67.6

## 0.67.5

### Patch Changes

- 05d11c3: Columns of multi-column sections stay side by side on desktop in clients that read `<style>` but skip media queries, such as Outlook on the web (#1572). The rule lifting the inline column width cap now applies only below 480px.
- @templatical/types@0.67.5

## 0.67.4

### Patch Changes

- Updated dependencies [df11f89]
  - @templatical/types@0.67.4

## 0.67.3

### Patch Changes

- @templatical/types@0.67.3

## 0.67.2

### Patch Changes

- @templatical/types@0.67.2

## 0.67.1

### Patch Changes

- a8ec75d: Columns of a section that stacks on phones (`stackOnMobile` omitted or `true`, two or more columns) now carry `css-class="tpl-col-<px>"`, the column's desktop width floored to whole pixels, inlined as the column's `max-width`. Without `<style>`, the columns sit side by side on a wide screen and stack at those desktop widths on a narrow one. Before, those clients showed every such section stacked, on desktop too: Gmail with a non-Google account (iOS and Android apps), Gmail's mobile webmail, GMX and WEB.DE webmail, SFR, and LaPoste. A plain rule in the kept `<style>`, `.tpl-col-<px>, … { max-width: 100% !important; }`, lifts the cap at every width, so a client that reads `<style>` never sees the cap and lays the columns out exactly as MJML does. Outlook on Windows uses MJML's conditional tables and is unaffected. A one-column section and a section with `stackOnMobile: false` (an `mj-group`, whose columns already carry inline widths) get no class. Widths are floored, so the caps never exceed the section (#1499).

  The MJML importer does not report the new `tpl-col-*` class as a dropped CSS class when re-importing rendered MJML.

- @templatical/types@0.67.1

## 0.67.0

### Minor Changes

- 3a409bd: Breaking changes:

  - An `updateBlockLocale` operation whose `set` writes `mobile` or a path under it now fails with `invalid_operation`, and `template-tools validate` reports such a layer: `mobile` is shared by every language. Write it with an `updateBlock` operation (`set: { mobile: { … } }`) instead.

  Add mobile overrides: `block.mobile` (`MobileOverrides`) replaces a block's padding, font size or alignment on screens up to `MOBILE_BREAKPOINT_PX` (480px). `MOBILE_OVERRIDE_FIELDS` lists which block types take which field; `resolveMobileOverrides`, `applyMobileOverrides` and `mobileDesktopField` are exported from `@templatical/types`. A font size covers every run of text in the block, inline-sized text included, except a run whose inline `font-size` is marked `!important`. `mobile` is shared by every language: a language layer cannot override it (operations engine and `template-tools validate`).

  The renderer writes each block's overrides as `!important` rules under one `@media (max-width: 480px)` block, on a `tpl-m-*` class added to the block's `css-class`. Templates without `mobile` render unchanged.

  In the editor, a Mobile section in the properties panel edits `mobile`: padding, font size and alignment, whichever the block type takes. Each set field shows a Mobile marker and a reset; the rest of the panel edits the block's own values in either viewport. The canvas shows the mobile values in the Mobile viewport, and the test-email preview once its viewport switch is on Mobile. Core's `updateBlock` refuses a `mobile` change while any language holds a lock on the block.

  New lint rule `structure.mobile-override-ignored` (warning) reports a `mobile` field phones never see: one the block type doesn't take, an unusable value, or a hero section's padding.

  The BeeFree importer now maps a module's `descriptor.mobileStyle` padding, font size and alignment to `mobile` instead of dropping them; anything else it can't carry is named in a "Mobile styles dropped" note and makes the module `approximated` (an HTML fallback keeps its `html-fallback` status).

### Patch Changes

- Updated dependencies [3a409bd]
  - @templatical/types@0.67.0

## 0.66.4

### Patch Changes

- @templatical/types@0.66.4

## 0.66.3

### Patch Changes

- @templatical/types@0.66.3

## 0.66.2

### Patch Changes

- f6b06a6: Keep the gap around a menu's separator in classic Outlook for Windows (#1515). Outlook ignores horizontal padding on the separator's inline `<span>`, so the items and the separator ran together. A menu with two or more items now also renders, inside `<!--[if mso]>` conditional comments, as a one-row table whose separator cell carries `spacing` as padding; every cell declares the menu's font family, size, line height and colour, falling back to the template's `fontFamily` and `textColor`. Other clients get the same inline markup as before, and a build that strips comments falls back to it.

  `RenderContext` takes an optional `documentText` (`DocumentTextDefaults`: `fontFamily`, `color`) after `contentWidth`; `renderToMjml` fills it from the template settings. The MJML importer reads a rendered menu with these comments back as a menu.

  The MJML importer also keeps a rendered menu's bold items (written as `font-weight: bold`), a space or empty separator, and a spacing of 0, which it used to import as not bold, `|` and 10.

- @templatical/types@0.66.2

## 0.66.1

### Patch Changes

- @templatical/types@0.66.1

## 0.66.0

### Patch Changes

- @templatical/types@0.66.0

## 0.65.3

### Patch Changes

- @templatical/types@0.65.3

## 0.65.2

### Patch Changes

- cb6c212: A YouTube or Vimeo URL with an upper-case scheme or host, such as `HTTPS://WWW.YOUTUBE.COM/watch?v=…` pasted from the address bar, now renders in the email. The canvas already showed its thumbnail, but the renderer matched hosts case-sensitively and left the video out of the sent email. The editor and the renderer now share one parser, `parseVideoUrl` and `getVideoThumbnail` in `@templatical/types`, so the canvas, previews and email agree on which videos appear. The parser now also checks the actual host: a look-alike such as `https://notyoutube.com/watch?v=…` no longer gets a YouTube thumbnail, and a subdomain (`m.youtube.com`, `player.vimeo.com`), a `youtube-nocookie.com` embed or a `watch` link with `v` after another parameter now does.
- Updated dependencies [cb6c212]
  - @templatical/types@0.65.2

## 0.65.1

### Patch Changes

- @templatical/types@0.65.1

## 0.65.0

### Patch Changes

- Updated dependencies [d59a757]
- Updated dependencies [c43b9f9]
  - @templatical/types@0.65.0

## 0.64.2

### Patch Changes

- @templatical/types@0.64.2

## 0.64.1

### Patch Changes

- a9a0166: Fix five renderer defects found in a full-package review:

  - A paragraph's `paragraphSpacing` that isn't a finite number now renders with the built-in gap. A string value used to be written into `<mj-style>` unescaped, which could close it and add markup even with `allowHtmlBlocks: false`.
  - A fractional `paragraphSpacing` (for example `4.5`, which the editor's spacing field accepts) now renders at its exact value under the class `tpl-rich-text-4_5`. The old class `tpl-rich-text-4.5` was an invalid selector, so no rule ever matched it and the gap fell back to MJML's 13px paragraph margin. It was never a working contract, so this is a fix, not a breaking change: integer gaps keep their classes (`tpl-rich-text-8`), and a custom paragraph renderer that calls `richTextGapClass` gets the new form automatically. `@templatical/import-mjml` reads both `tpl-rich-text-4_5` and the older `tpl-rich-text-4.5` back as a gap of 4.5.
  - `resolveParagraphGap` moves to `@templatical/types`; `@templatical/renderer` still exports it. The editor canvas now uses it too, so a stored gap that isn't a finite number draws the built-in gap on the canvas, as it renders in the email.
  - A menu block's `color` goes through `escapeCssValue`, like every other CSS-valued attribute, so a `;` in it can no longer add a CSS declaration.
  - A decorative image no longer emits `role="presentation"` on `mj-image`. MJML accepts no `role` there: soft validation dropped it, and `validationLevel: "strict"` threw. The empty `alt` still marks the image decorative.
  - A custom-block stylesheet keeps a `<` that opens no tag, so range media queries such as `@media (width < 600px)` match. A `<` that could open a tag is still rewritten: before a letter, the letter becomes its CSS escape (`(400px<width)` → `(400px<\77 idth)`, still the same query), and before `/`, `!` or `?` the `<` becomes `\3c `. A stylesheet still can't close its `<mj-style>`.

- Updated dependencies [a9a0166]
- Updated dependencies [7f72b89]
  - @templatical/types@0.64.1

## 0.64.0

### Patch Changes

- Updated dependencies [c81a556]
- Updated dependencies [842268a]
  - @templatical/types@0.64.0

## 0.63.5

### Patch Changes

- eb57dad: Inline font choices in paragraph and title rich text use their fallback stack in the email and editor canvas. Encoded declaration separators and quoted CSS font escapes preserve the intended styles, and a single title paragraph keeps its font on the heading. Title headings retain font priority and respect later `font` shorthands; unknown escaped apostrophe names keep their decoded family and fallback. The edit surface applies the same stack without changing stored rich text. Existing inline stacks keep their specified fallbacks.
- a0d6940: Classic Outlook for Windows now shows the intended line spacing in paragraphs, titles, menus, tables and buttons through `mso-line-height-alt` pixel declarations. Browsers keep their existing line-height values.
- Updated dependencies [eb57dad]
- Updated dependencies [a0d6940]
  - @templatical/types@0.63.5

## 0.63.4

### Patch Changes

- @templatical/types@0.63.4

## 0.63.3

### Patch Changes

- @templatical/types@0.63.3

## 0.63.2

### Patch Changes

- Updated dependencies [f658642]
  - @templatical/types@0.63.2

## 0.63.1

### Patch Changes

- Updated dependencies [5bc6b4a]
  - @templatical/types@0.63.1

## 0.63.0

### Minor Changes

- 08a36b4: Countdown blocks work with `init({ countdown: { imageUrl } })`: the provider makes the block insertable, previews its image on the canvas, and supplies the image URL for local MJML and HTML exports. Headless callers can use `renderCountdownImage` to render the same localized image markup.

### Patch Changes

- Updated dependencies [08a36b4]
  - @templatical/types@0.63.0

## 0.62.2

### Patch Changes

- @templatical/types@0.62.2

## 0.62.1

### Patch Changes

- @templatical/types@0.62.1

## 0.62.0

### Patch Changes

- Updated dependencies [451aa06]
  - @templatical/types@0.62.0

## 0.61.0

### Patch Changes

- @templatical/types@0.61.0

## 0.60.4

### Patch Changes

- 75949cd: A string field stored as `null` or left out renders as an empty string instead of throwing. Templates saved by a backend that turns every `""` into `null` failed with `Cannot read properties of null (reading 'replace')` on, for example, an image without alt text. This covers image and video `alt`, `src`, `url` and `align`, button `text`, `url` and colours, title, paragraph, HTML and table cell content, divider, menu, social and table fields, and the template's `backgroundColor` and `fontFamily`. An image whose `src` is `null`, and a paragraph or HTML block whose content is `null`, renders nothing, as with `""`. `escapeHtml`, `escapeAttr`, `escapeCssValue` and `escapeFontFamily` accept `null` and `undefined` and return `""`. Output for every other value is unchanged.
- @templatical/types@0.60.4

## 0.60.3

### Patch Changes

- f2e84fe: Quoted merge-tag arguments survive in rendered output. In an attribute, `'` stays raw and `"` is still `&quot;`. In element text, both quotes stay raw. `{{ x|default('y') }}` reaches Twig or Liquid intact in links, image sources, button labels, menu items, table cells and the preheader. A `linkColor` that contains `'` or `"` renders as `inherit`, so links follow the text colour instead of the client default the dropped declaration left them with. Rendered HTML otherwise changes byte-wise, with no visual change.

  For direct callers of the exported `escapeHtml` and `escapeAttr`:

  - `escapeHtml` now escapes only `&`, `<` and `>`, so it is for element text only. It no longer makes a value safe inside any attribute.
  - An attribute value must use `escapeAttr` and stay in double quotes. `escapeAttr` escapes `&`, `<`, `>` and `"`, and leaves `'` raw, so it no longer makes a value safe inside single quotes.
  - A caller that wrote `escapeHtml` output into an attribute, or `escapeAttr` output into a single-quoted attribute, must switch to `escapeAttr` in a double-quoted attribute.

- @templatical/types@0.60.3

## 0.60.2

### Patch Changes

- @templatical/types@0.60.2

## 0.60.1

### Patch Changes

- 314646d: Fix the custom social icon regression (#1214): a social icon can be your own image, `platform: "custom"` with an `imageUrl`, in the same row as the built-in icons, so an imported custom icon no longer has to lose either its image or its place in the row.

  `SocialIcon` is now `BuiltInSocialIcon | CustomSocialIcon`. A `CustomSocialIcon` is `{ id, platform: "custom", url, imageUrl, alt? }`: `imageUrl` is the icon image and `alt` the text a screen reader reads in its place. The renderer writes it as an `mj-social-element` with `src`, `alt` and `href`, at the block's icon size, with no network name, so none of MJML's network colors apply, with square corners, and with the class `tpl-social-custom`, which marks it as a custom icon for the MJML importer. The block's `iconStyle` and `iconTone` don't change a custom image: it is shown as it is, as wide as `iconSize` and in its own proportions. A custom icon with an empty `imageUrl` is left out of the email. Stored templates without a custom icon render exactly as before.

  In the editor, an icon's platform list ends with **Custom icon**, which shows an image field, an alt text field and the link. The image field has the image block's Browse button and drag-and-drop upload, through the same `onRequestMedia` handler, so a host that handles images there needs no change. The canvas draws the image as the email does: as wide as the icon size, in its own proportions.

  `@templatical/quality` adds two rules: `structure.social-icon-missing-image` (structure, error) for a custom icon with no image, and `a11y.social-icon-missing-alt` (accessibility, warning) for one with no alt text. The compatibility image checks also read a custom icon's `imageUrl`. In a localized template, a custom icon's `alt` is translatable (`TRANSLATABLE_FIELDS.social` is `["icons.*.alt"]`). The JSON schemas in `@templatical/template-tools` and `@templatical/ai-kit` describe the new icon.

  The TypeScript changes to `SocialIcon`, `SocialPlatform`, `SOCIAL_ICON_GLYPHS` and `socialIconColors()` are listed in their own entry.

- Updated dependencies [314646d]
- Updated dependencies [314646d]
  - @templatical/types@0.60.1

## 0.60.0

### Minor Changes

- 6f5fbb7: A button label can set its line height, and a wrapped label keeps it on every line.

  `ButtonBlock.lineHeight` is the label's line height as a multiple of its font size. Omit it and the button renders at `BUTTON_LINE_HEIGHT` (1.2), as a stored button does today. `buttonLineHeight(block)` is that value, or 1.2 when the stored number is not finite and above 0. The renderer writes it on `mj-button` as a percentage (`2` is `line-height="200%"`), and the canvas uses the same number, so each wrapped line gets it. The toolbar's Line height control offers the same stops as a paragraph; choosing 1.2 clears the field.

  The BeeFree importer and the MJML importer read `line-height` into `lineHeight`: a percentage is that number over 100, a unitless number is itself, and a px length is that many pixels divided by the font size, rounded to two decimals. A value that rounds to 1.2, or that is missing, unreadable or not above 0, leaves the field unset. BeeFree no longer imitates a taller line box by adding padding; `buttonPadding` is the source padding as read.

- 6f5fbb7: A button can take a percentage of its column.

  `ButtonBlock.width` accepts a percentage such as `"40%"`. The renderer writes that string on `mj-button` as `width="40%"` and adds the `tpl-button-full` class, so the link fills the button. In the editor, Custom width has a px | % control. The BeeFree importer and the MJML importer store a percentage between 0 and 100 as that string; `100%` stays `"full"`. `parsePercentWidth` reads a stored percentage, and `roundHundredths` rounds a share to two decimals.

- 6f5fbb7: A section can set each column's share of the row. The section settings show one percentage field per column, and the canvas draws that split.

  `SectionBlock.columnWidths` is one number per column. The numbers are scaled to 100, so `[1, 1, 2]` is 25% / 25% / 50%, and the last column absorbs the rounding so the row totals 100. It overrides the layout preset. `columns` still sets how many columns there are. A length that doesn't match, or a value that isn't a finite number above 0, is ignored: the preset's split renders, and `structure.column-widths-ignored` names the reason. The BeeFree importer and the MJML importer store a 2–4 column ratio that isn't a preset as the even layout plus these widths. Five or more columns still flatten.

### Patch Changes

- Updated dependencies [6f5fbb7]
- Updated dependencies [6f5fbb7]
- Updated dependencies [6f5fbb7]
  - @templatical/types@0.60.0

## 0.59.2

### Patch Changes

- Updated dependencies [0a6f8eb]
  - @templatical/types@0.59.2

## 0.59.1

### Patch Changes

- Updated dependencies [f1ef192]
  - @templatical/types@0.59.1

## 0.59.0

### Patch Changes

- Updated dependencies [4c545b1]
  - @templatical/types@0.59.0

## 0.58.0

### Minor Changes

- 3929e22: Breaking changes:

  - `renderToMjml` no longer imports `liquidjs` for `customBlocks`. Pass the module as the new `liquidjs` option: `import * as liquidjs from "liquidjs"`, then `renderToMjml(content, { customBlocks: definitions, liquidjs })`. Without it, a custom block rendered from a definition throws `TypeError: [Templatical] customBlocks requires the liquidjs option`. Content without custom blocks, `renderCustomBlock` and saved `renderedHtml` need nothing.
  - `liquidjs` is no longer an optional peer of `@templatical/renderer`. Keep it installed in the project that passes `customBlocks`.

  The renderer's dynamic `import("liquidjs")` made Webpack print `Module not found: Error: Can't resolve 'liquidjs'` in every build that installed the renderer without `liquidjs`, including editor apps that call `editor.toMjml()` and never render custom blocks from definitions (#1167).

### Patch Changes

- @templatical/types@0.58.0

## 0.57.2

### Patch Changes

- Updated dependencies [27eb4be]
  - @templatical/types@0.57.2

## 0.57.1

### Patch Changes

- c05e2a8: Custom-block Liquid renders now have budgets: `createCustomBlockLiquid` sets `memoryLimit` to `CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT` (`1e7`) and `renderLimit` to `CUSTOM_BLOCK_LIQUID_RENDER_LIMIT` (2000 ms), both exported from `@templatical/types`, so a template such as a loop over `(1..1000000000)` fails with a Liquid limit error in the editor, `renderToMjml` and `custom-block validate` instead of exhausting memory. Data-source preview recipes render with the same limits.

  `template-tools custom-block validate` rejects a repeatable `minItems` or `maxItems` above 100 (`field.items-limit`), and specimen lists never hold more than 100 items. A `dataSourcePreview` response larger than 1 MiB of decoded data is cancelled and the fetch fails.

  `templatical live reload` and `live stop` act only after the server on the pidfile's port answers `GET /identity` with this directory and the pidfile's pid, and `live stop` exits it with `POST /shutdown` and sends no signal: when that request fails, it exits 2 naming the pid and keeps the pidfile. A live server started by an earlier version has no `/identity`, so the new `live reload` and `live stop` refuse its pidfile: stop that server with Ctrl-C (or the earlier version's `live stop`) before upgrading, then run `live` again. A pidfile with a non-positive pid or an out-of-range port is ignored, and `live` refuses to start over a pidfile whose process is running but doesn't answer as this workspace's server, naming the pidfile to delete if that process isn't a live server. A live preview page that stops reading receives only the latest pending update, and `openBrowser` opens only `http:` and `https:` URLs, through `rundll32.exe` on Windows rather than `cmd`.

- Updated dependencies [36bc74f]
- Updated dependencies [c05e2a8]
  - @templatical/types@0.57.1

## 0.57.0

### Patch Changes

- ad58b8e: The canvas draws a button at the same height as the export (#1144). The renderer now writes `line-height="120%"` explicitly; compiled HTML is unchanged.
- 59a17bc: The Unlayer, BeeFree and Topol importers check for a repeated warning in constant time, so a design with thousands of languages no longer slows the import quadratically. The Chamaileon importer looks up variable references in a table built once per document. The renderer escapes control characters in a block's type and id before it logs the missing-renderer warning. `templatical live` answers 400 to a request target it can't parse, where it used to exit.
- 0511bb6: `resolveLocale` copies each block once, so resolving a deeply nested template takes time in proportion to its size. Masking merge tags with a custom syntax runs each regex once per match instead of again on every tag.

  The renderer writes every `<` in a custom-block stylesheet as the CSS escape `\3c `, so a stylesheet from `renderedStylesheet` or `getCustomBlockStylesheet` can't close its `<mj-style>` or add MJML elements. A stylesheet without `<` renders unchanged.

- Updated dependencies [ad58b8e]
- Updated dependencies [0bdfeac]
- Updated dependencies [0511bb6]
- Updated dependencies [a2f3ed8]
  - @templatical/types@0.57.0

## 0.56.1

### Patch Changes

- @templatical/types@0.56.1

## 0.56.0

### Minor Changes

- f9de817: A section wrapper or a layout wrapper can span the recipient's window. Set `fullWidth: true` on `section.wrapper` or on a layout `wrapper` block and the renderer emits MJML's `full-width="full-width"` on that `mj-wrapper`: the band's background color and background image run edge to edge, and the section or the wrapper's children stay at `settings.width`. Omit `fullWidth`, or set it `false`, and the band stays the email width, exactly as before. A corner radius is not rendered while full width is on; the stored radius remains and comes back when full width is off.

  In the editor, **Full-width background** in a section's Background panel sets this. With no wrapper yet, turning it on moves the section's own background color and image onto a new wrapper and clears them on the section. While the switch is on, that panel's color and image edit the band, and **Content background** sets the section fill. Turning it off clears the flag; a wrapper that holds only that band is removed and its color and image return to the section, unless the section already has a content fill, which keeps the wrapper so neither color is discarded. The Wrapper panel shows the same switch and the same band color and image. A layout wrapper block has the same switch on its Background panel. On the canvas, and in preview, the band reaches the edges of the pane while the content stays at the email width.

  This is the band people migrating from Topol have been asking for (sdk#1105). Importers set `fullWidth` when the source states that band.

- 2466654: Breaking changes:

  - `ColumnLayout` gains `"4"`, `"1-3"`, `"3-1"` and `"1-2-1"`. Code that switches over every layout value, or validates `section.columns` against the previous five, must handle these four values. There is no replacement value: a section may now have four columns.

  Section columns accept four more layouts: `"4"` (four equal columns, 25% each), `"1-3"` (25/75), `"3-1"` (75/25), and `"1-2-1"` (25/50/25). A four-column section stacks to one column on mobile, the same as the two- and three-column layouts. `stackOnMobile: false` keeps any of these layouts side by side.

### Patch Changes

- Updated dependencies [5744da5]
- Updated dependencies [f9de817]
- Updated dependencies [2466654]
- Updated dependencies [be84dd0]
  - @templatical/types@0.56.0

## 0.55.0

### Minor Changes

- 200ab00: Two optional block fields. Leaving either out renders exactly as before.

  - **Button `fontWeight`:** `"regular"` (400), `"medium"` (500) or `"bold"` (700), rendered as `mj-button font-weight`. Without it the label stays bold. The editor's button settings offer Regular, Medium and Bold (choosing Bold clears the field), with labels in all eight locales.
  - **Image `fluidOnMobile`:** `true` always emits MJML `fluid-on-mobile="true"` and `false` never does. Without it an image still goes full width on a phone only when it fills its column on desktop; video thumbnails are unchanged. The editor's image settings offer Automatic, Always and Never, with labels in all eight locales.

  The JSON schema, the `template-tools` validator and the agent skill's block guide include both fields.

- e784e63: `SocialPlatform` includes `xing`. Social icon blocks can use a XING icon, drawn from the same glyph as the other platforms, in the editor and in every rendered style and tone.

  BeeFree, MJML, Stripo, Unlayer, Topol and Chamaileon imports map a Xing icon onto `xing`. A BeeFree icon is recognized from its id, name, alt, title or a `xing.com` link, instead of being kept as an image.

### Patch Changes

- Updated dependencies [200ab00]
- Updated dependencies [9151730]
- Updated dependencies [e784e63]
  - @templatical/types@0.55.0

## 0.54.2

### Patch Changes

- 90aebe1: Template values in MJML attributes are escaped before rendering. Body background colours containing markup use a transparent fallback so the compiled HTML does not carry that markup. CSS-valued attributes (background colours, border radius, background size, position and repeat) also drop `;`, `{`, `}` and line breaks, so a value stays one CSS declaration.
- a72fbd8: Title blocks now unwrap paragraphs with quoted attributes correctly in the editor and rendered email. The editor sanitizes title HTML after unwrapping to close a script-injection path in the canvas. `findOpenTagEnd` now treats a quote inside an unquoted attribute value as an ordinary character, as HTML does.
- Updated dependencies [a72fbd8]
  - @templatical/types@0.54.2

## 0.54.1

### Patch Changes

- @templatical/types@0.54.1

## 0.54.0

### Patch Changes

- 60710c1: Compiling `renderToMjml()` output with mjml no longer throws `TypeError: Cannot read properties of undefined (reading 'indexOf')` when a paragraph or title holds a character reference in a `style` attribute.

  MJML inlines the renderer's rich-text stylesheet with juice, which splits the style attribute of each `<p>`, `<ul>`, `<ol>` and `<li>` on `;` before decoding references, so the `;` ending `&apos;`, `&quot;`, `&#39;` or `&nbsp;` broke the compile. Imported content carries these: BeeFree's text HTML (`font-family: Monda, &apos;Courier New&apos;`) and import-mjml's output for a single-quoted font. The paragraph and title renderers now write those references as the characters they stand for inside `style` attributes, a quote as the one the attribute isn't delimited with (CSS reads either). `&amp;`, `&lt;` and `&gt;` stay encoded. Check with `template-tools render --html` on an imported template.

- @templatical/types@0.54.0

## 0.53.0

### Minor Changes

- cef9348: Rendering a language version

  `renderToMjml(content, { locale })` renders a language version's text, property overrides, hidden blocks and settings, and sets MJML `lang` and `dir`. A `layout` passed alongside follows the same language and falls back to its own default. Localized custom blocks render through `renderCustomBlock` instead of the cached default-language HTML.

  Additive and opt-in: existing templates need no migration. Keep every `@templatical/*` package on the same version. See [Rendering a language](https://docs.templatical.com/guide/localized-templates#rendering-a-language).

### Patch Changes

- Updated dependencies [cef9348]
  - @templatical/types@0.53.0

## 0.52.1

### Patch Changes

- 2da7d6a: Custom-block `{% cycle %}` output is HTML-escaped once with liquidjs 10.30.1

  liquidjs 10.30.1 applies `outputEscape` to `{% echo %}` and `{% cycle %}` itself. `createCustomBlockLiquid` also registered its own escaping `cycle` tag, so with 10.30.1 every `{% cycle %}` value in a custom-block template was escaped twice (`<b>` rendered as `&amp;lt;b&amp;gt;`) by `renderToMjml(content, { customBlocks })` and by `templatical custom-block`. Their `^10.30.0` range admits 10.30.1, so fresh installs already resolved it. The editor bundles its own liquidjs and was not affected.

  `createCustomBlockLiquid` now registers no tags of its own and relies on liquidjs's `outputEscape` for `{{ }}`, `{% echo %}`, `{% liquid %}` echo and `{% cycle %}`.

  - The optional `liquidjs` peer range of `@templatical/types` and `@templatical/renderer` is now `^10.30.1`. With 10.30.0, `{% echo %}` and `{% cycle %}` print their values unescaped, so upgrade `liquidjs` to `^10.30.1` in the project that renders custom blocks.
  - A final `| raw` on a cycle candidate (`{% cycle body | raw, other %}`) opts that value out of escaping.
  - Falsy cycle candidates print as stock liquidjs prints them: `{% cycle 0, 1 %}` renders `0`, then `1`.
  - `CustomBlockLiquidModule` requires only `Liquid`; passing the whole `liquidjs` module works as before.

- Updated dependencies [2da7d6a]
  - @templatical/types@0.52.1

## 0.52.0

### Minor Changes

- 9881028: Custom block fields are HTML-escaped in templates

  `{{ }}`, `{% echo %}`, `{% liquid %}` echo and `{% cycle %}` output in a custom block's template is now HTML-escaped: `&`, `<`, `>`, `"` and `'` become `&amp;`, `&lt;`, `&gt;`, `&#34;` and `&#39;`. To keep HTML from a field, write `{{ field | raw }}`. Remove explicit `| escape` from ordinary output; print captured output with `{{ name | raw }}`; and use `{{ field | escape | newline_to_br | raw }}` for HTML-producing filters. The editor canvas also sanitizes each rendered custom block. `@templatical/types` now exports `createCustomBlockLiquid(liquidjs)` so headless resolvers use the editor's engine. Recipe URLs percent-encode field values and JSON bodies remain unescaped; use `{{ key | json }}` to quote a JSON value.

  `@templatical/renderer` now accepts `customBlocks: CustomBlockDefinition[]` so headless callers render saved blocks with definitions directly. `@templatical/template-tools` uses this option for specimen MJML rendering.

### Patch Changes

- Updated dependencies [9881028]
- Updated dependencies [72d142d]
  - @templatical/types@0.52.0

## 0.51.1

### Patch Changes

- @templatical/types@0.51.1

## 0.51.0

### Patch Changes

- @templatical/types@0.51.0

## 0.50.0

### Patch Changes

- Updated dependencies [61518b7]
- Updated dependencies [3af9072]
  - @templatical/types@0.50.0

## 0.49.0

### Patch Changes

- Updated dependencies [588b367]
  - @templatical/types@0.49.0

## 0.48.0

### Minor Changes

- f1c1955: An image set narrower than its column keeps its width on phones (#861). The renderer set `fluid-on-mobile` on every `mj-image` through `<mj-attributes>`, so a 120px logo grew to the whole column on a phone while the editor's mobile preview showed it at 120px, and an image with a set height was stretched out of shape (120×40 became 355×40 on a 375px phone). The attribute is now set per image, only on one that fills its column on desktop: `width: "full"`, or a pixel width at or above the room MJML gives it, which is the column less the side padding and border of the wrapper band, the section and the image. Images wider than the phone still shrink to fit, and video thumbnails follow the same rule.

  `RenderContext` gains `contentWidth`, the whole pixels MJML gives a column's content. `containerWidth` keeps its value, the column's share of the body width. The rule is exported as `fluidOnMobileAttr(block, context)`.

  A `blockRenderers` entry that emits its own `mj-image` no longer inherits `fluid-on-mobile`. Add `${fluidOnMobileAttr(block, ctx)}` to it, or `fluid-on-mobile="true"`, if the image should fill its column on phones.

  `convertMjmlTemplate` reports an `mj-image` as `approximated` when it asks for `fluid-on-mobile` but is narrower than its column, since Templatical keeps such an image at its width on phones. That includes the attribute set for every image through `<mj-attributes>`, as MJML exported from earlier versions of the renderer has it.

- d329c13: Sections can render as heroes

  A one-column section with a background image can render as an MJML `mj-hero`: the image fills the box and the content sits on top. Set `section.hero`:

  - `height: "image"` makes the box as tall as the image drawn across its desktop width; a phone keeps that height and crops the image's sides. It needs the image file's size, which `backgroundImage` carries as optional `naturalWidth` / `naturalHeight`, as an image block does. A media pick that knows the size stores it with the URL; otherwise the editor measures the image when the author sets it.
  - A number is a fixed height in px, padding included.
  - Either way the email carries a fixed height, which classic Outlook on Windows keeps; it ignores MJML's fluid height and would show only the top of the image.
  - `verticalAlign` places the content: `"top"`, `"middle"` or `"bottom"`.

  In the editor, a section's Background panel gains **Height** (Fit content, Match image, Fixed) and **Content position**, and the palette gains a **Hero** shortcut that inserts a hero-mode section with a title, a paragraph and a button. A hero has no border and always paints its image `cover`, unrepeated, so those controls hide while it applies and keep their values. `paletteBlocks` accepts `"hero"`.

  With more than one column, no image, or `"image"` without the size, the section renders as a regular one, and the new `structure.hero-not-applied` warning says which. `@templatical/types` exports `resolveHero`, which the renderer, the linter and the editor share. The template JSON schema in `@templatical/template-tools` gains `section.hero` and the background image's size.

  The MJML importer reads `mj-hero` as a hero section instead of an HTML block, and reads Templatical's own exported **Match image** heroes back as `height: "image"`. Easy Email Pro's `standard-hero` keeps its image behind the content instead of stacking it as a leading image block.

### Patch Changes

- d6641bc: Titles stay bold while you edit them. A title showed at weight 700 on the canvas and in the email, but its edit surface showed it at 400, so the text turned lighter, and could rewrap, the moment editing started. The canvas, the edit surface and the exported heading now all use 700, which `@templatical/types` exports as `TITLE_FONT_WEIGHT`. The renderer writes it onto the heading as `font-weight:700`, so emails look as before in clients that already bold headings, and a page that resets heading styles (Tailwind's preflight, for one) no longer shows the email's titles at regular weight. With `shadowDom: false` on such a page, the canvas title was regular too; it is now bold.
- 636b863: Fractional padding and borders no longer shift which images fill their column on phones

  MJML reads each side's padding and border width as a whole pixel when it sizes a box, so 20.5px of padding takes 20px. The renderer took the full 20.5, which made the room it worked out a pixel smaller than MJML's. In a section, wrapper band or image with fractional side padding or borders, an image one pixel narrower than its column was still stretched to the phone column (`fluid-on-mobile`). The renderer, the MJML importer's "fills its column" check and the editor's aspect-lock limit now read each side the way MJML does.

- Updated dependencies [10ca348]
- Updated dependencies [d329c13]
- Updated dependencies [d6641bc]
  - @templatical/types@0.48.0

## 0.47.0

### Minor Changes

- f8018d8: Custom-block stylesheets now reach a render backend. The editor copies each definition's `stylesheet` onto its blocks as `renderedStylesheet` when it pre-renders `renderedHtml`, for a `render` provider's payload and before Cloud saves. `renderToMjml` emits those copies when no `getCustomBlockStylesheet` is passed, so `renderToMjml(payload.content)` keeps a custom block's media queries and hover rules with no extra wiring. A resolver, when passed, still decides every type.
- 2797f5e: Sections and wrapper bands take a background image

  There was no way to put an image behind content — a hero banner or a textured band needed an HTML block, and HTML blocks render inside `mj-text`, where a background can't reach the section.

  `SectionBlock`, `SectionWrapper` and the layout `WrapperBlock` gain an optional `backgroundImage: BackgroundImage` — `{ url, size, position: { x, y }, repeat }`, with `size` one of `"cover"`, `"contain"` or `"auto"` and `position` a 9-point grid. It renders as MJML's `background-url`, `background-size`, `background-position` and `background-repeat` on the `mj-section` / `mj-wrapper`, which includes MJML's VML fallback for Outlook on Windows. The element's `backgroundColor` stays its fallback colour. Templates without an image render exactly as before.

  The editor's Background panel gets an image control for sections, and the section wrapper settings get one for the band: a URL (merge tags, the media browser and drag-and-drop upload all work, as for image blocks), then Fill / Fit / Original, a position grid and a repeat toggle. The canvas paints the image through `resolveImageUrl` like image blocks do, and the dark-mode preview leaves it un-inverted, as it does images.

  `createBackgroundImage()`, `resolveBackgroundImage()` and `encodeCssUrl()` are exported from `@templatical/types`, so the canvas and the renderer resolve images identically. `encodeCssUrl` percent-encodes the characters that could end a quoted CSS `url()`, because MJML pastes the URL verbatim into inline CSS.

  `lintStructure` gains two warnings for Outlook on Windows: `structure.wrapper-color-over-background-image` (a wrapper colour paints over the section's image there) and `structure.nested-background-image` (an image on both the wrapper and its section breaks the layout there).

  Outlook on Windows tiles an image at its original size (`auto`) from the top center, whatever the position and repeat settings.

### Patch Changes

- fb6c024: The editor canvas shows a font with the same fallbacks as the email. A title, button, menu, table or countdown in a font the browser doesn't have, or a template font such as `Helvetica Neue`, used to preview in the browser's default serif while the email fell back to `defaultFallback` (`Arial, sans-serif` unless configured). The canvas, preview mode and the block previews now apply the renderer's own rule: a single unknown font previews as `'Helvetica Neue', Arial, sans-serif`, a built-in font as its stack, and a custom font with its fallback. `@templatical/types` exports the rule as `resolveFontStack`.

  A custom font whose name contains an apostrophe, such as `Ma'am Sans`, now gets a valid `font-family` that reaches its fallback. It used to be emitted as `font-family: Ma'am Sans`, which mail clients drop.

- 7afcadf: A blank line typed in a title or paragraph is kept on the canvas and in the email. TipTap stores it as an empty `<p></p>`, which showed a line tall only while editing: on the canvas and in mail clients an empty paragraph has no height. The renderer and the canvas now fill each empty paragraph with `&nbsp;`, so the blank line is one line tall everywhere. Templates that already contain blank lines get taller in sent emails, matching what the author saw while editing. The stored content is unchanged, and a paragraph with no text at all still renders nothing. `@templatical/types` exports the rule as `fillEmptyParagraphs`, with `isBlankRichText` for the empty check.
- 4d0870d: Titles and paragraphs enter editing in place. The edit surface used to add a dashed border and 8px of padding around the text, which made the text column 18px narrower and could move its line breaks; its dashed ring is now an outline drawn 4px outside the text, so nothing moves. Titles also kept a different line height in each place: 1.5 while editing, 1.25 on the canvas and 1.3 in the email. All three now use 1.3, which `@templatical/types` exports as `TITLE_LINE_HEIGHT`, so sent emails are unchanged and a canvas title is about 1px taller per line.
- Updated dependencies [fb6c024]
- Updated dependencies [f8018d8]
- Updated dependencies [2797f5e]
- Updated dependencies [7afcadf]
- Updated dependencies [4d0870d]
  - @templatical/types@0.47.0

## 0.46.0

### Patch Changes

- f24888a: Imported templates keep their font fallbacks. Every importer used to cut a `font-family` stack down to its first family, so `Montserrat, Trebuchet MS, sans-serif` became `Montserrat`, and a mail client without Montserrat fell back to its own default (Times New Roman in Outlook on Windows). This included paragraph text, which the importers style with an inline span. The whole stack is now kept, with double-quoted names re-quoted in single quotes. A stack that is exactly a built-in font's own, such as `Arial, sans-serif`, is still stored as the bare name, since the renderer expands it back the same way. Easy Email Pro's page font used to be kept as written, so a value such as `inherit` became the template font; a value a browser would ignore now falls back to the default font.

  The renderer now adds `defaultFallbackFont` after a single font it doesn't know, such as `Helvetica Neue` or `Inter` without a matching custom font, in the template font and in title, button, menu and table blocks: `'Helvetica Neue', Arial, sans-serif` instead of a bare `Helvetica Neue`. A full stack is emitted as written, and built-in and custom fonts are unchanged.

  `@templatical/types` exports the font-stack helpers the renderer, editor and importers now share: `parseFontFamilies`, `normalizeFontStack`, `canonicalFontStack`, `firstFontFamily`, `quoteFontFamily`, `formatFontFamilies`, `isGenericFontFamily` and `BUILT_IN_FONT_STACKS`. The editor's font selects use them, so a quoted family containing a comma is labelled by its full name, and an invalid value such as `inherit, Arial` shows as no font.

- 192c8ab: A font stack that quotes a family with double quotes, such as `"Helvetica Neue", Arial, sans-serif`, no longer drops the font from the email. The renderer wrote `font-family` into its MJML attribute unescaped, so the first `"` ended the attribute. MJML then reported invalid attributes and compiled the font as `font-family:;`. For the template font, that meant every text block fell back to the mail client's default. These values come from imported templates (Easy Email Pro keeps the page's stack as written) and from hand-written or generated JSON. The template font and the title, button, menu and table fonts now escape `&`, `<`, `>` and `"`. Single quotes are left as they are, so stacks like `'Times New Roman', serif` and custom fonts render byte-for-byte as before.
- Updated dependencies [9d97f4d]
- Updated dependencies [c395ecf]
- Updated dependencies [f24888a]
  - @templatical/types@0.46.0

## 0.45.0

### Minor Changes

- 347c2b0: Social icons take a tone, separate from their shape

  `SocialIconsBlock` gains an optional `iconTone`: `"brand"` (each platform's own color, the default and what an absent value means), `"dark"` or `"light"`. `iconStyle` stays the shape and gains `"plain"`, the glyph alone with no badge or outline. A filled shape draws the glyph white on the tone, or near-black on `"light"`; `outlined` and `plain` draw in the tone. The editor offers both as separate selects, Style and Color.

  The renderer ships a PNG set for every style and tone: 6 × 3 sets of 17 platforms, rendered at 144×144, 3× the largest icon size, instead of 192×192, and compressed losslessly with oxipng. The packed package is 360 KB, against 411 KB before (573 KB unpacked, against 545 KB). A brand-colored icon keeps its URL, `{style}/{platform}.png`; a tone lives at `{style}-{tone}/{platform}.png`. If you self-host the icons through `socialIconsBaseUrl`, copy the new folders before using a tone or `plain`. A dark `plain` or `outlined` icon carries a faint white halo, barely visible on light backgrounds, so it stays visible as an outline when a dark-mode client darkens the background but not the image.

  `@templatical/types` exports `SocialIconTone`, `SOCIAL_ICON_STYLES`, `SOCIAL_ICON_TONES`, `SOCIAL_ICON_TONE_COLORS`, `socialIconColors()`, `socialIconAssetDir()`, `socialIconGlyphScale()` and `socialIconHalo()`, the rules the editor, the renderer and the PNG build share.

  The MJML importer reads the style and tone back from a tone's folder, and the Topol importer maps its black-and-white `outlinedbw` set to `outlined` in `"dark"`.

### Patch Changes

- 40c00b5: A full-width button is now clickable across its whole fill in the compiled email, not only on its label. MJML gives a button's `<a>` a width only for a px `width`, so for `width: "full"` it widened the button's table and left the `<a>` at `display:inline-block`, the size of its label. A full-width button's `mj-button` now carries the class `tpl-button-full`, and every template's `<mj-style inline="inline">` block ends with `.tpl-button-full a { display: block !important; }`: `mjml` inlines it onto the link, and MRML's default build keeps it as a `<style>` rule. That one line is new in every template's MJML. With `mjml`, juice drops the rule when nothing matches, so the compiled HTML of a template without a full-width button is unchanged. Outlook on Windows ignores `display:block`, so there the link stays the size of its label, as it does for every MJML button. `BUTTON_FULL_WIDTH_CSS_CLASS` is exported for `blockRenderers` overrides of the button. The MJML importer treats `tpl-button-full` as the renderer's own class, so importing a rendered template doesn't report it as dropped consumer CSS. Fixes #868.
- Updated dependencies [347c2b0]
  - @templatical/types@0.45.0

## 0.44.3

### Patch Changes

- @templatical/types@0.44.3

## 0.44.2

### Patch Changes

- efbe495: Text in a right-to-left email now runs right-to-left in the compiled HTML, not only in the editor. The renderer put `direction="rtl"` on `mj-section` and `mj-group`, but MJML gives every `mj-column` and `mj-wrapper` a default `direction="ltr"` and inlines it on the element. That inline style overrode `<html dir="rtl">`, so paragraphs were right-aligned but laid out left-to-right, and numbers and punctuation landed on the wrong side. RTL templates now also emit `direction="rtl"` on `mj-column` and `mj-wrapper`. LTR output is unchanged. Fixes #872.
- @templatical/types@0.44.2

## 0.44.1

### Patch Changes

- @templatical/types@0.44.1

## 0.44.0

### Patch Changes

- Updated dependencies [841cb38]
  - @templatical/types@0.44.0

## 0.43.3

### Patch Changes

- @templatical/types@0.43.3

## 0.43.2

### Patch Changes

- @templatical/types@0.43.2

## 0.43.1

### Patch Changes

- @templatical/types@0.43.1

## 0.43.0

### Minor Changes

- be4ac17: Dividers can be a percentage of their column

  `DividerBlock.width` takes `"full"`, a pixel number, or a percentage from `"0%"` to `"100%"` (the new `DividerPercentWidth` type). The renderer writes a percentage straight into `mj-divider`, which MJML renders as a share of the column, so the line shrinks with the column on a phone where a pixel width would overflow. The canvas draws it the same way, and `templatical validate` accepts it. A custom `blockRenderers.divider` must handle the percentage string.

### Patch Changes

- Updated dependencies [be4ac17]
  - @templatical/types@0.43.0

## 0.42.1

### Patch Changes

- @templatical/types@0.42.1

## 0.42.0

### Minor Changes

- cb82f7e: Sections, images and buttons take a border, and corners can be rounded one at a time

  There was no way to draw a border around a block — an outlined card section, a framed product shot, or an outline ("ghost") button all needed an HTML block.

  `SectionBlock`, `ImageBlock` and `ButtonBlock` gain an optional `border: BorderValue`. Like `SpacingValue`, it is described per side — `{ top, right, bottom, left }`, each a `{ width, style, color }` with `style` one of `"solid"`, `"dashed"` or `"dotted"`. A side with width `0` is not drawn, so a top rule, an underline or a thick accent on one side are all expressible. It renders as MJML's native `border` attribute when all four sides match, and as `border-top` / `-right` / `-bottom` / `-left` otherwise, on `mj-section`, `mj-image` and `mj-button`. Leave it out for no border, which is what every existing template already renders.

  `borderRadius` on sections, section wrappers, images and buttons now also accepts a radius per corner — `{ topLeft, topRight, bottomRight, bottomLeft }` — rendered as the four-value `border-radius` shorthand (e.g. rounded top corners on a card that sits flush on the one below). A plain number still works and renders exactly as before.

  **Type change:** `borderRadius` widens from `number` to `BorderRadiusValue` (`number | CornerRadius`). Code that only writes a number is unaffected; code that reads `borderRadius` and does arithmetic on it needs to handle the per-corner form (or use `toBorderRadiusCss()`).

  The editor's section, image and button settings get a border control and a radius control, both working like the spacing control: linked, one set of values edits every side (or corner); unlinked, each side's width, style and color (or each corner's radius) is edited separately. Entering a width starts a solid black border; a width of `0` removes it.

  `toBorderCss()`, `toBorderDeclarations()`, `toBorderRadiusCss()` and `uniformBorder()` are exported from `@templatical/types`, so the editor canvas and the renderer draw borders and radii identically.

  For an outline button, set `backgroundColor` to the keyword `"transparent"` and set `textColor` too.

  Other block types (text, menu, social, video) have no native MJML border and are not covered. Outlook on Windows ignores `border-radius` (including the per-corner form) and often paints dashed or dotted borders solid; image borders sit on the `<img>`, which Outlook often drops, while section and button borders sit on the `<td>`.

### Patch Changes

- 5758c24: Background fills can be transparent

  The color picker on a button face, a block background, and a section wrapper can store the keyword `transparent`, shown as a checker. Clear still means unset. A button with no fill exports `background-color="transparent"`, because MJML paints `#414141` when that attribute is left off. An `rgba()` with a real alpha is kept; an opaque `rgb()` still becomes hex.

- Updated dependencies [5758c24]
- Updated dependencies [cb82f7e]
  - @templatical/types@0.42.0

## 0.41.0

### Patch Changes

- @templatical/types@0.41.0

## 0.40.0

### Minor Changes

- b7ff7d9: Add an embedder `layout` overlay: a Templatical JSON shell with one `slot` (top-level or inside a layout `wrapper` card), applied at preview and `toMjml` / `toHtml`, never written into `getContent()`.

### Patch Changes

- Updated dependencies [b7ff7d9]
  - @templatical/types@0.40.0

## 0.39.4

### Patch Changes

- @templatical/types@0.39.4

## 0.39.3

### Patch Changes

- @templatical/types@0.39.3

## 0.39.2

### Patch Changes

- @templatical/types@0.39.2

## 0.39.1

### Patch Changes

- @templatical/types@0.39.1

## 0.39.0

### Patch Changes

- Updated dependencies [a2b4cde]
  - @templatical/types@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [67cd83d]
  - @templatical/types@0.38.0

## 0.37.0

### Patch Changes

- @templatical/types@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [d8e38e4]
  - @templatical/types@0.36.0

## 0.35.0

### Minor Changes

- 703193a: Add first-class email content direction (`settings.direction`: `"ltr"` | `"rtl"`). The canvas, previews, and `<mjml dir>` follow it independently of the editor chrome; when unset, RTL content languages (`ar`, `he`, `fa`, `ur`, …) resolve as RTL. New title and table blocks start at the start edge. The all-caps accessibility rule skips caseless scripts so Arabic and Hebrew copy is not flagged as shouting.

### Patch Changes

- Updated dependencies [703193a]
  - @templatical/types@0.35.0

## 0.34.3

### Patch Changes

- @templatical/types@0.34.3

## 0.34.2

### Patch Changes

- @templatical/types@0.34.2

## 0.34.1

### Patch Changes

- @templatical/types@0.34.1

## 0.34.0

### Patch Changes

- @templatical/types@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [d76c343]
  - @templatical/types@0.33.0

## 0.32.0

### Patch Changes

- @templatical/types@0.32.0

## 0.31.0

### Patch Changes

- @templatical/types@0.31.0

## 0.30.0

### Minor Changes

- 39c7c1e: Match exported rich-text spacing to the editor canvas, and make the paragraph gap settable per block

  MJML's core skeleton gives every `<p>` a 13px vertical margin, and resets
  nothing at all for `ul` / `ol` / `li` — those fell through to each mail
  client's own stylesheet. The canvas used different values for both, so a
  three-paragraph block measured 99px in the editor and 135px in the delivered
  email: 13px of unwanted space above the first paragraph, 13px below the last,
  and 13px rather than 8px between each. Lists were off by 6px vertically and
  16px of bullet indent, and being client-dependent could not be matched from the
  editor side at all.

  The renderer now emits scoped rules for the elements a rich-text block stores,
  via `<mj-style inline="inline">` — so the declarations arrive as real inline
  styles that hold up in clients which strip `<style>` from the head. The scope
  (`tpl-rich-text`, on paragraph and title blocks only) deliberately leaves an
  `html` block's own markup untouched.

  Both sides read one set of values, `RICH_TEXT_SPACING` in `@templatical/types`,
  and a parity test fails if the canvas CSS drifts from it.

  Also fixed on the editor side: canvas content spacing was expressed on the
  `--tpl-base-size` scale, which consumers override to scale the editor chrome —
  so scaling the UI silently moved the spacing the email could not follow. Email
  content spacing is now fixed px.

  ## Per-block paragraph spacing

  New optional `ParagraphBlock.paragraphSpacing`, edited from a field in the
  block's settings panel: the px gap between the paragraphs of a block holding
  more than one `<p>`. Omit it and the block uses the built-in 8px it already
  had, so no existing template changes appearance. `0` is valid and butts the
  paragraphs together.

  The renderer emits one rule per _distinct_ gap in the document and the canvas
  reads the same number from a CSS variable on the block wrapper, so the two
  cannot disagree.

  Scoped to the space _between_ paragraphs inside one block. Space around a block
  is `styles.padding`, as before, and a block with a single paragraph has no
  internal gap to set. List spacing stays fixed, for the reason above: those
  values exist to pin down mail-client defaults rather than to be designed with.
  Titles take the default gap and cannot set their own — their content is normally
  one paragraph the renderer unwraps into the heading.

- e2790cc: Image blocks take a corner radius

  Sections, section wrappers and buttons can round their corners. Images could not, so there was no way to build a round avatar or portrait. The usual workaround — a rounded section behind the image — rounds the section and leaves the image's square corners sitting on top of it.

  `ImageBlock.borderRadius` is a new optional number of pixels. Leave it out (or set `0`) for square corners, which is what every existing block already renders, so nothing changes for templates that don't ask for a radius.

  For a circle, use a square image and a radius of at least half its width. `999` is the usual shorthand.

  The three importers now read an image's `border-radius`, so a rounded avatar survives the trip across. Because the block stores pixels only, a percentage — `50%`, the idiomatic way to write a circle — resolves against the dimensions the source template stated, taking the shorter side so a wide image becomes a pill rather than gaining a radius larger than its own height. A percentage on an image whose width the template never stated is dropped rather than resolved against the importer's fallback width.

  One caveat: Outlook on Windows ignores `border-radius` and shows square corners. Treat it as a nice-to-have rather than something a layout depends on.

### Patch Changes

- Updated dependencies [39c7c1e]
- Updated dependencies [e2790cc]
  - @templatical/types@0.30.0

## 0.29.1

### Patch Changes

- @templatical/types@0.29.1

## 0.29.0

### Patch Changes

- Updated dependencies [09f6136]
  - @templatical/types@0.29.0

## 0.28.1

### Patch Changes

- @templatical/types@0.28.1

## 0.28.0

### Minor Changes

- 2cacdbc: Image and video blocks take an explicit height

  Reported on #594: the editor had no height input for images. It wasn't a missing control — `ImageBlock` had nowhere to put a height, so neither the toolbar, the canvas, nor the renderer could carry one.

  `ImageBlock.height` and `VideoBlock.height` are new optional pixel numbers. Absent means the height is derived from the width, which is the existing behaviour and stays the default for every template: no migration, and a new block still keeps its aspect ratio.

  The toolbar control has two modes — Auto and Custom — rather than a bare number field, because `Number("")` is `0` and a stored `0` has to stay distinguishable from "no opinion". Custom seeds 200px; switching back to Auto clears the field. Empty, zero and negative input keep the last valid height instead of committing, the same guard the custom width input carries (#259).

  The renderer emits `height="Npx"` on `mj-image`, and omits the attribute entirely when unset so MJML applies its own `auto`. The px suffix is load-bearing: `height` is a Unit attribute accepting only `px` or `auto`, so a bare number is a validation error and MJML drops it silently. Compiled through MJML, the value lands in both the `<img>` inline style (webmail) and its `height` attribute (Outlook) — locked by `mjml-image-height-roundtrip.test.ts`.

  All three importers now carry a source height across instead of dropping it: `import-html` from the `<img>`'s `height` attribute or its `height` style, `import-unlayer` from `src.height`, `import-beefree` from `image.height` — plus the BeeFree video thumbnail's `style.height`. `auto` and any non-positive value are read as "no height", which is what a responsive source template means by them. Nothing gains a default: an imported template with no stated height still derives it from the width, exactly as before.

  Width and height together **stretch** the image; they never crop. `object-fit` is unsupported in Outlook and most email clients, so the editor canvas stretches identically rather than previewing a crop the inbox won't deliver.

### Patch Changes

- Updated dependencies [2cacdbc]
  - @templatical/types@0.28.0

## 0.27.6

### Patch Changes

- @templatical/types@0.27.6

## 0.27.5

### Patch Changes

- @templatical/types@0.27.5

## 0.27.4

### Patch Changes

- @templatical/types@0.27.4

## 0.27.3

### Patch Changes

- @templatical/types@0.27.3

## 0.27.2

### Patch Changes

- 99de7a2: Fix: the unrenderable-block marker could emit a stray `--` inside its HTML comment.

  `renderUnrenderableBlock` wraps a block's `type` and `id` in an HTML comment, and `commentSafe` scrubs both first. It collapsed hyphen runs _before_ stripping `<` / `>`:

  ```ts
  value.replace(/-{2,}/g, "-").replace(/[<>]/g, "");
  ```

  Removing a bracket can bring two hyphens together that the collapse pass has already walked past, so the sanitizer reintroduced the sequence it exists to remove — `-<-` came out as `--`, and `-<-<-` as `---`. The two passes now run the other way round.

  **Not a vulnerability, and the marker was never escapable.** Closing a comment needs `>` (`-->` or `--!>`) and every `>` is stripped, so no input could terminate the comment early — verified against inputs including `a--><script>x</script>`. What a stray `--` produced was a non-conforming comment, which email clients are free to treat as they like.

  Both marker tests now count terminators as `--!?>` rather than `-->`. `--!>` closes a comment too — the HTML parser's "comment end bang state" — so an assertion that counted only `-->` could not see a leak through the other spelling.

  This is also what a CodeQL `js/incomplete-html-attribute-sanitization` alert on this line was gesturing at, though not what it reported — it read the comment's `type="…"` text as an HTML attribute and warned about unescaped double quotes. A `"` is inert inside a comment; the real flaw was the ordering above.

- @templatical/types@0.27.2

## 0.27.1

### Patch Changes

- Updated dependencies [18f6b38]
  - @templatical/types@0.27.1

## 0.27.0

### Minor Changes

- d256b41: Rendering becomes a bring-your-own provider, and the editor grows `toHtml()`.

  `init()` takes a new `render?: RenderProvider` key. Every method is independently optional, and each is resolved on its own:

  | Call              | Order                                                                 |
  | ----------------- | --------------------------------------------------------------------- |
  | `editor.toMjml()` | `render.toMjml` → the bundled `@templatical/renderer` → reject        |
  | `editor.toHtml()` | `render.toHtml` → `toMjml()`'s result + `render.compileMjml` → reject |

  **`compileMjml` is the cheap tier and the point of the whole shape.** MJML compilation is a commodity — a hosted service, a container, a CLI shell-out — whereas rendering Templatical's block model is not. Wire up that one function and `toHtml()` works while the SDK keeps rendering the MJML itself, so a non-Node backend never has to stand up a Node sidecar. There is deliberately **no local HTML path**: with neither `toHtml` nor `compileMjml`, `toHtml()` rejects with an error naming the method to add.

  Provider methods receive a **render-complete** payload — custom blocks already resolved into `renderedHtml`, plus the editor's effective fonts. Both are things a backend cannot reconstruct from the template JSON, and the custom-block case failed silently before (a renderer given one with neither a resolver nor `renderedHtml` omits it from the output).

  **The Cloud editor now exposes `toMjml()` and `toHtml()`**, which it never did — Cloud consumers had to fish HTML out of the save result.

  ### Breaking — `SaveResult` is removed

  `SaveResult` is deleted from `@templatical/types` (and its re-export from `@templatical/editor`). The Cloud editor's `save()` resolved to `{ templateId, html, mjml, content }`; it now resolves to the stored `Template`.

  ```ts
  // Before
  const { html, mjml } = await editor.save();

  // After
  const template = await editor.save();
  const html = await editor.toHtml();
  const mjml = await editor.toMjml();
  ```

  It only ever existed because Cloud's save stitched `editor.save()` and its export endpoint together. Saving and rendering run at different frequencies — autosave was compiling MJML server-side on every debounce tick — and fail in different ways, so they are separate calls now.

  ### Breaking — `onSave` is removed from both entry points

  `init({ onSave })` and `initCloud({ onSave })` are gone. The provider _is_ the save.

  - **OSS** — `onSave` meant "the user hit Cmd+S, you persist it". With a `templates` provider, Cmd+S now calls `save()`. Without one, Cmd+S flushes the `onChange` debounce immediately, so a consumer persisting from `onChange` still receives the keystroke:

    ```ts
    // Before
    init({ container, onChange: persist, onSave: persist });

    // After
    init({ container, onChange: persist });
    ```

  - **Cloud** — `onSave` meant "a save completed", and carried the `SaveResult`. Use the resolved value of `await editor.save()`; `onCreate` and `onLoad` are unchanged.

  ### Breaking — `@templatical/renderer` marks unrenderable blocks instead of dropping them

  A block type with no built-in renderer **and** no `blockRenderers` override now emits an `mj-raw` placeholder comment plus a `console.warn`, where it previously returned an empty string:

  ```html
  <mj-raw
    ><!-- templatical:unrenderable-block type="countdown" id="0192…" --></mj-raw
  >
  ```

  `countdown` is the only built-in block that lands here (Cloud renders it server-side as an animated GIF). Not a throw, because the renderer runs inside send pipelines and killing an entire render over one block is worse than shipping a marked gap; not silence either, because a countdown vanishing from a marketing email reaches recipients as a missing section with nothing anywhere explaining why. The marker survives an `mjml2html` compile under strict validation, and a block hidden on every viewport still renders nothing and warns about nothing.

  Two new exports go with it, so a send pipeline never hardcodes the marker text:

  ```ts
  import {
    UNRENDERABLE_MARKER_PREFIX,
    renderUnrenderableBlock,
  } from "@templatical/renderer";

  if (mjml.includes(UNRENDERABLE_MARKER_PREFIX)) {
    throw new Error(
      "Refusing to send: a block in this template rendered as a gap.",
    );
  }
  ```

  `UNRENDERABLE_MARKER_PREFIX` is the marker's stable leading text — scan for it before shipping. `renderUnrenderableBlock(block)` emits one and logs the warning, so a `blockRenderers` override can degrade the same way for a variant it decides it cannot handle, rather than returning `""` and reintroducing the silent drop.

  ### New — `blockRenderers` on `renderToMjml()`

  A per-block-type override map that generalises `renderCustomBlock`:

  ```ts
  renderToMjml(content, {
    blockRenderers: {
      countdown: (block) => `<mj-image src="${countdownGifUrl(block)}" />`,
      video: (block, ctx) => renderVideoWithPlayButton(block, ctx),
    },
  });
  ```

  An entry replaces the built-in renderer for that type wholesale, including its hidden-on-all-viewports check. It exists so a backend whose output is a _superset_ of the browser's can inject exactly that delta instead of forking the renderer — which is how Cloud now runs the published renderer rather than a copy of it.

  `BlockRenderer` moved to `render-context.ts` next to the new `BlockRendererMap` and is re-exported from its previous path, so consumer imports are unaffected.

  ### Breaking — Cloud internals (`@templatical/core/cloud`)

  Consumers using `initCloud()` are unaffected; these matter only if you import the cloud subpath directly.

  - `useEditor({ templates })` is now required — Cloud persists through `createCloudTemplatesProvider(authManager)` rather than hardcoded `ApiClient` calls.
  - `ApiClient.updateTemplate(id, patch)` takes a `TemplatePatch` instead of bare content; `createTemplate(content, name?)` gained an optional name.
  - `useExport`'s methods take an explicit fonts payload and its options are now just `{ authManager }` — the `canUseCustomFonts` entitlement gate moved into `createCloudRenderProvider`, where plan gating belongs. New `resolveExportFonts()` helper.
  - New exports: `createCloudTemplatesProvider`, `createCloudRenderProvider`.

  `editor.toMjml()` / `toHtml()` also now pass the editor's resolved fonts to the bundled renderer. A template using a custom font family previously exported with no `<mj-font>` declaration and no fallback stack, so mail clients silently substituted.

  `initCloud()` deliberately does **not** take this key. Cloud renders server-side for delivery as well — test email, scheduled sends and API exports — so a consumer-supplied renderer would have changed `toMjml()` / `toHtml()` and nothing else, leaving what you preview and export out of step with what Cloud sends. One passed from JavaScript is ignored with a console warning. For your own MJML on Cloud, call `renderToMjml(editor.getContent())` directly.

### Patch Changes

- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
  - @templatical/types@0.27.0

## 0.26.3

### Patch Changes

- @templatical/types@0.26.3

## 0.26.2

### Patch Changes

- 4b976a8: Decode entity-encoded merge-tag attribute values

  Rich text is serialized with the tag value entity-encoded in the attribute, so
  stored content reads `data-merge-tag="&lt;% $email %&gt;"` for a tag configured
  as `<% $email %>`. Every resolver compared that raw string against the
  configured token, missed, and fell back to echoing the escaped token — which
  overwrote the correct label the moment the block left edit mode.

  Only tag values containing characters a serializer escapes (`<`, `>`, `&`) were
  affected, so it showed up on custom `mergeTags.syntax` configs and not on the
  built-in presets.

  Three fixes, one cause:

  - **Label mode** rendered the raw token over the label instead of `E-Mail`.
  - **Sample mode** double-escaped it (`&amp;lt;% $email %&amp;gt;`), rendering
    the entity text on screen rather than the configured sample.
  - **Export** emitted `&lt;% $email %&gt;` into the MJML, so the send engine
    received an escaped string instead of a token it recognises.

  `getTagAttrValue` now decodes character references — the named set a serializer
  emits plus decimal and hex numeric ones — which is what the attribute means.
  Decoding is single-pass, so `&amp;lt;` yields the literal text `&lt;` and an
  unknown reference is left alone.

- Updated dependencies [4b976a8]
  - @templatical/types@0.26.2

## 0.26.1

### Patch Changes

- a95274c: Fix merge tags whose values contain `<` or `>` (custom `mergeTags.syntax`)

  A consumer-configured syntax such as Smarty's `<% $email %>` reaches the stored
  markup as literal `<` / `>` — HTML attribute serialization escapes only `&`, `"`
  and nbsp — and both merge-tag span scanners stopped at the first `>` regardless
  of quoting, so the attribute they parsed was truncated and no tag resolved.

  Two symptoms, one cause:

  - **Previews.** Sample mode showed the label instead of the configured `sample`,
    and Label mode left whatever text the span already carried.
  - **Export (worse).** `renderToMjml` left the entire
    `<span data-merge-tag="…">Label</span>` in the output, so the ESP never
    received the token and the recipient saw the label text. Silent — visible only
    in a delivered email.

  Tag boundaries and attribute values are now read by two quote-aware primitives
  shared by both packages, `findOpenTagEnd` and `getTagAttrValue` (newly exported
  from `@templatical/types`). Both are forward-only character scans, so the
  linear-time guarantee the previous regexes were written for still holds. Values
  in single-quoted and unquoted attributes now resolve too.

- Updated dependencies [a95274c]
  - @templatical/types@0.26.1

## 0.26.0

### Minor Changes

- 753262e: Add an alignment option to the button block (#536).

  `ButtonBlock` gains `align: "left" | "center" | "right"`, surfaced in the button toolbar as the same sliding control image, video, social, title, menu and table already use. The renderer passes it through to `mj-button`'s native `align` attribute, and the editor canvas — which previously hardcoded centering — now mirrors it, so the preview, saved-block previews and the test-email dialog all agree with what gets sent.

  **Breaking (types):** `align` is required, matching `ImageBlock` / `VideoBlock` / `SocialIconsBlock`. Code that constructs a `ButtonBlock` literal without going through `createButtonBlock()` must add the field. Nothing else changes: the factory defaults to `"center"`, and both the renderer and the editor fall back to `"center"` for templates stored before the field existed, so existing content renders byte-for-byte as it did.

  Note `align` has no visible effect when `width` is `"full"` — the button spans the column either way. The control stays visible in that state rather than appearing and disappearing with the width mode, matching the image toolbar.

  The three importers now carry button alignment across instead of dropping it: BeeFree and Unlayer read the button's own `text-align`, and the HTML importer reads the wrapping cell's `text-align` or its legacy `align` attribute (an anchor is sized to its content, so its own `text-align` says nothing about placement).

### Patch Changes

- Updated dependencies [753262e]
  - @templatical/types@0.26.0

## 0.25.2

### Patch Changes

- @templatical/types@0.25.2

## 0.25.1

### Patch Changes

- @templatical/types@0.25.1

## 0.25.0

### Patch Changes

- Updated dependencies [7c24a7c]
  - @templatical/types@0.25.0

## 0.24.1

### Patch Changes

- @templatical/types@0.24.1

## 0.24.0

### Patch Changes

- Updated dependencies [c9b9eea]
  - @templatical/types@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [7d51750]
  - @templatical/types@0.23.0

## 0.22.0

### Patch Changes

- @templatical/types@0.22.0

## 0.21.2

### Patch Changes

- Updated dependencies [635eb7e]
  - @templatical/types@0.21.2

## 0.21.1

### Patch Changes

- @templatical/types@0.21.1

## 0.21.0

### Patch Changes

- Updated dependencies [fc545c2]
  - @templatical/types@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [90f088e]
  - @templatical/types@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [ef6deec]
- Updated dependencies [b8fbca0]
  - @templatical/types@0.19.0

## 0.18.0

### Patch Changes

- @templatical/types@0.18.0

## 0.17.1

### Patch Changes

- 956664e: Escape table cell content when rendering, and strip HTML from imported BeeFree table cells.

  `@templatical/renderer` now HTML-escapes table cell content in `renderCell`, matching the menu and button renderers and the editor, which treats cells as a plain-text field. Previously a cell like `<b>x</b>` was emitted raw — it showed as literal characters in the editor but rendered as bold HTML in the sent email, and arbitrary user HTML was injected into the output. Merge tags are still resolved before escaping, so `{{tag}}` placeholders survive intact.

  `@templatical/import-beefree` now reduces HTML inside imported table cells to plain text (via the same `stripTagsPlain` used for button labels), since Templatical table cells are plain text. When a strip actually removes markup — for example a cell link, whose URL is lost — the module is reported as `approximated` with a warning, so the lossy conversion surfaces in the import report instead of happening silently. Plain-text tables are unaffected and still report as `converted`.
  - @templatical/types@0.17.1

## 0.17.0

### Patch Changes

- @templatical/types@0.17.0

## 0.16.5

### Patch Changes

- @templatical/types@0.16.5

## 0.16.4

### Patch Changes

- 1801876: Add a per-section "Stack on mobile" control and make the mobile preview stack columns

  - **Fix (#395):** the editor's canvas mobile preview now stacks multi-column sections (each column full-width) on the mobile viewport, matching the exported email. Previously columns stayed side-by-side in the preview while the sent email stacked them.
  - **Feature (#396):** new optional `SectionBlock.stackOnMobile`. A "Stack on mobile" toggle in the section settings (shown for multi-column sections, on by default) lets you opt out of stacking — the columns then render inside an `<mj-group>` and stay side-by-side on mobile, reflected in both the canvas preview and the MJML output. Existing templates are unaffected: an absent value keeps MJML's default stacking behavior.

- Updated dependencies [1801876]
  - @templatical/types@0.16.4

## 0.16.3

### Patch Changes

- @templatical/types@0.16.3

## 0.16.2

### Patch Changes

- 3cefbc0: Point the default `socialIconsBaseUrl` at jsDelivr instead of unpkg (`https://cdn.jsdelivr.net/npm/@templatical/renderer@<version>/assets/social`). jsDelivr's multi-CDN backbone with automatic failover is a better fit for the social-icon PNGs embedded in archived emails, which recipients may open years after delivery. The URL stays version-pinned, so already-sent emails keep their existing unpkg URLs (still resolvable) and only new renders use jsDelivr. Consumers overriding `socialIconsBaseUrl` are unaffected.
  - @templatical/types@0.16.2

## 0.16.1

### Patch Changes

- @templatical/types@0.16.1

## 0.16.0

### Minor Changes

- e5156a5: Add document-level link color and underline controls

  `TemplateSettings` gains an optional `linkColor` and a required `linkUnderline` (default `true`). The renderer emits them as a single global `a { color; text-decoration }` rule. `linkColor` cascades to every link — rich-text and menu alike; unset keeps `color: inherit` (links follow the surrounding text color). `linkUnderline` underlines body (rich-text) links; buttons and menu items carry their own inline `text-decoration` and are unaffected. An inline per-link/per-item color (a Menu item's `color`, `MenuBlock.linkColor`) still overrides the color.

  Both are exposed in the editor's Appearance settings — a link-color picker and an underline toggle next to the text color — and reflected live on the canvas, fixing the previous preview/export mismatch (the canvas hardcoded a blue underlined link that never shipped).

  Newly created content (via `createDefaultTemplateContent()` / `init()` defaults) now underlines body links by default — the common, more accessible email default. Set `linkUnderline: false` for no underline.

  **Breaking (types):** `TemplateSettings.linkUnderline` is now required — add it when hand-constructing settings, or use `createDefaultTemplateContent()` / `init({ templateDefaults })`, which supply it. `linkColor` is optional; omit it to keep links inheriting the text color.

  Runtime stays backward-compatible for stored content: content lacking `linkUnderline` still renders without an underline (the renderer treats an absent value as off), so already-saved templates are unchanged. (#352)

- d35d36e: Add a document-level default text color with a full per-block cascade

  `TemplateSettings` gains a required `textColor` (default `#1a1a1a`, customizable via `templateDefaults`). Every text block — Title, Paragraph, Menu, Table — inherits it unless it sets its own color, so a document text color now flows through the whole template. To enable that, the per-block `color` on Title, Menu and Table is now optional: unset means "inherit the document color", and new blocks default to unset. An explicit per-block color (or an inline text-color mark) still overrides, and links inherit via `color: inherit`.

  It's exposed as a color picker in the editor's Appearance settings (next to Background color) and reflected live on the canvas; each text block's own color picker gains an unset/inherit state.

  **Breaking (types):** `TemplateSettings.textColor` is now required — add it when hand-constructing settings (including content passed to `init()`), or use `createDefaultTemplateContent()` / `init({ templateDefaults: { textColor } })`, which supply it. `TitleBlock`, `MenuBlock`, and `TableBlock` now have an optional `color` (`string | undefined`) — handle the unset case if you read it (unset means the block inherits the document color).

  Runtime stays backward-compatible: content lacking `textColor` still renders (falling back to the previous default), and existing templates with explicit block colors are byte-for-byte unchanged. Only newly created content shifts — paragraph body text resolves to `#1a1a1a` instead of MJML's default `#000000`, a negligible and more consistent shade. (#355)

### Patch Changes

- Updated dependencies [e5156a5]
- Updated dependencies [d35d36e]
  - @templatical/types@0.16.0

## 0.15.1

### Patch Changes

- @templatical/types@0.15.1

## 0.15.0

### Patch Changes

- Updated dependencies [7afeacb]
  - @templatical/types@0.15.0

## 0.14.0

### Minor Changes

- 718d781: Add an optional outer frame to section blocks (`section.wrapper`) — a full-width band with its own background, padding, and corner radius that frames the section, rendered as an `mj-wrapper` around the section's `mj-section`. This makes the common "white card on a colored band" layout possible without nesting sections (which MJML forbids). Enable it from the section toolbar's Wrapper panel, or set `createSectionBlock({ wrapper: { backgroundColor, padding, borderRadius } })`; omit it and existing templates are unchanged. (#312)

### Patch Changes

- 710c9be: Add an optional `borderRadius` (px) to section blocks. Set it from the section toolbar or via `createSectionBlock({ borderRadius })`; the renderer emits it as `border-radius` on the `mj-section`, so a section with a background color reads as a rounded card on a contrasting background. Omitted or `0` keeps square corners, so existing templates are unchanged. First step toward the framed "card on colored background" pattern. (#312)
- Updated dependencies [710c9be]
- Updated dependencies [718d781]
  - @templatical/types@0.14.0

## 0.13.0

### Patch Changes

- @templatical/types@0.13.0

## 0.12.1

### Patch Changes

- @templatical/types@0.12.1

## 0.12.0

### Minor Changes

- 7b76e46: Add a `width` option to button blocks: buttons can be set to a fixed pixel width or stretched to full width (`'full'`), independently of their label, instead of always shrinking to fit their content. Omitting `width` keeps the previous content-sized behavior, so existing templates are unaffected (#260).

### Patch Changes

- 67f44fb: Centralize social-icon glyph data (SVG path + brand color) into a single `SOCIAL_ICON_GLYPHS` map in `@templatical/types`, shared by the editor's inline-SVG renderer and the renderer's PNG rasterizer (which previously each kept their own copy). Adding a platform to the `SocialPlatform` union is now a compile error until its glyph exists, so the editor and renderer can no longer drift out of sync. Social platform dropdown labels now resolve through i18n (`social.platforms`) instead of a hardcoded English name.
- Updated dependencies [7b76e46]
- Updated dependencies [67f44fb]
- Updated dependencies [a209073]
  - @templatical/types@0.12.0

## 0.11.1

### Patch Changes

- @templatical/types@0.11.1

## 0.11.0

### Patch Changes

- @templatical/types@0.11.0

## 0.10.4

### Patch Changes

- @templatical/types@0.10.4

## 0.10.3

### Patch Changes

- @templatical/types@0.10.3

## 0.10.2

### Patch Changes

- Updated dependencies [5676cb3]
  - @templatical/types@0.10.2

## 0.10.1

### Patch Changes

- c7eb7ae: Fix a batch of correctness and data-loss bugs found during an audit

  Each fix ships with a regression test that fails without the change.
  - **`@templatical/editor` — rich-text URL sanitizer XSS bypass.** `isSafeUrl`
    only `.trim()`-ed the value before scheme matching, so payloads with embedded
    tab/newline/CR or leading control characters (e.g. `java\tscript:…`,
    `\x01javascript:…`) matched no scheme and were treated as safe, yet re-formed a
    live `javascript:` URL once rendered. The value is now normalized the way the
    WHATWG URL parser does (strip ASCII tab/LF/CR anywhere, strip leading
    C0-control/space) before the scheme check.
  - **`@templatical/core` (cloud) — `moveBlock` data loss.** The cloud editor
    spliced a block out of its parent before resolving the destination, so an
    invalid/stale `targetSectionId`, a non-section target, or an out-of-range
    `columnIndex` (all reachable via remote MCP/collaboration `move_block`
    payloads) dropped the block irrecoverably. It now resolves and validates the
    target before mutating the source, mirroring the OSS editor.
  - **`@templatical/core` (cloud) — collaboration broadcast positioning.** The
    `addBlock` broadcast wrapper dropped the 4th `index` argument, so duplicating a
    block or inserting a saved module at a position appended it to the end and
    desynced collaborators. The wrapper now forwards `index` and includes it in the
    broadcast payload.
  - **`@templatical/editor` — table cell edits clobbered in shadow DOM.** The
    `v-cell-content` guard compared `el.ownerDocument.activeElement`, which returns
    the shadow host (never the inner `<td>`) in the default shadow-DOM mount, so a
    concurrent external `update_block` overwrote in-progress keystrokes. It now
    resolves the focused element via `el.getRootNode().activeElement`.
  - **`@templatical/renderer` — display conditions dropped on nested blocks.**
    Blocks inside a section column never received their `{% if %}`/`{% endif %}`
    display-condition guards, so conditional content in a multi-column layout
    rendered unconditionally for every recipient. Display-condition wrapping is now
    applied to nested blocks too.
  - **`@templatical/editor` — snapshot restore failure left wrong content.** When a
    snapshot restore failed, the editor was left showing the previewed snapshot as
    the live document with the banner gone and the backup discarded. The content is
    now rolled back to the pre-preview state on failure, and the restore is no
    longer an unhandled promise rejection.
  - **`@templatical/media-library` — crop resize aspect-ratio distortion.**
    `resizeCanvas` injected a spurious factor when `maxWidth` was set but only
    `maxHeight` clamped, squishing the image horizontally and disagreeing with the
    on-screen preview. It now scales width by `maxHeight / targetHeight`.
  - **`@templatical/import-html` — wrapper-div content reordering.** Loose content
    appearing before a table inside a wrapping `<div>`/`<center>`/`<main>` was
    emitted after the table-derived sections, reordering the document. Pending loose
    content is now flushed before each nested table.
  - **`@templatical/import-html` — paragraph alignment dropped.** A container's
    `text-align` was lost when the inner `<p>` carried a non-style attribute
    (`class`/`id`/`dir`/…). Alignment is now applied with an attribute-tolerant
    matcher that merges into any existing `style`.
  - **`@templatical/import-beefree` — single-column row background dropped.** A
    single-column row's background color was discarded because only multi-column
    rows were wrapped in a section. Single-column rows with a non-transparent
    background are now wrapped in a one-column section carrying the background.

- 2ed1b80: Migrate the framework-agnostic packages from tsup to tsdown (Rolldown + Oxc)

  The six framework-agnostic library packages — `types`, `core`, `renderer`,
  `import-beefree`, `import-unlayer`, `import-html` — now build with
  [`tsdown`](https://tsdown.dev) instead of tsup. This drops `rollup` /
  `rollup-plugin-dts` from the build path and aligns these packages with Rolldown
  (which Vite already uses). Published output is functionally equivalent: same ESM
  exports, same externals, equivalent `.d.ts`.

  The Vue/CSS packages (`editor`, `media-library`) and `quality` deliberately
  remain on Vite + `vue-tsc`/`tsc` + `@microsoft/api-extractor` — `rolldown-plugin-dts`
  inlines the editor's bundled-but-type-external third-party surface (~950 kB vs
  ~11 kB), and Vite's batteries-included handling (env replacement, CSS/Tailwind,
  glob, dts externalization) isn't worth reconstructing manually there.

- Updated dependencies [2ed1b80]
  - @templatical/types@0.10.1

## 0.10.0

### Minor Changes

- 2d9779b: Custom blocks can now declare default block styles in their definition, and the renderer honors `block.styles.padding` on custom and HTML blocks.

  **New `defaultStyles` on `CustomBlockDefinition`.** Custom block authors can now declare default `padding` and `backgroundColor` alongside `template` and `fields`. The value is a `Partial<BlockStyles>` deep-merged over the base defaults — specify only the fields you want to override. Controls both the editor canvas wrapper and the rendered MJML/email output.

  ```ts
  customBlocks: [
    {
      type: 'pricing-table',
      template: '<table>…</table>',
      fields: [...],
      defaultStyles: {
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
      },
    },
  ]
  ```

  **`renderCustom` and `renderHtml` now honor `block.styles.padding`.** Previously the renderer emitted `<mj-text>` without an explicit `padding` attribute for custom and HTML blocks, so MJML's built-in `10px 25px` default applied regardless of `block.styles.padding`. Both renderers now pass `padding="..."` from the block's styles, matching how every other built-in renderer (paragraph, title, menu, table) already worked.

  **Behavior change for existing custom and HTML blocks.** Previously, rendered email output used MJML's `mj-text` default of `10px 25px`. Now it uses `block.styles.padding`, which defaults to `10px` all around from `createDefaultStyles()`. To restore the old visual, set `defaultStyles: { padding: { top: 10, right: 25, bottom: 10, left: 25 } }` on the custom block definition, or override `padding` on the individual block instance via the editor.

- ac9eab8: Add `CustomBlockDefinition.stylesheet` — definition-level CSS that emits once into `<mj-head><mj-style>` in the rendered MJML and is mirrored in the editor canvas.

  Custom blocks render as raw HTML inside an `mj-text` cell, which means MJML's automatic responsive behavior (column stacking, fluid images) only applies to the _outer_ layout — not to the internals of a custom block. Previously a developer had no clean place to put per-definition media queries, hover states, or block-specific font declarations; ad-hoc `<style>` blocks inside the `template` ended up in the email body rather than `<mj-head>`, with no dedupe across instances.

  The new `stylesheet?: string` field on `CustomBlockDefinition` solves this:
  - The renderer collects every definition's `stylesheet` from the content tree, dedupes by `customType` _and_ by trimmed content, and emits each unique stylesheet once as an additional `<mj-style>` block alongside the built-in visibility media queries.
  - The editor canvas mirrors the same CSS via a reactive `<style>` element rendered inside the editor root — in shadow-DOM mode it scopes to the shadow root; in light-DOM mode it shares the global stylesheet surface already established by `dist/style.css`.
  - The renderer adds an optional `getCustomBlockStylesheet?: (customType: string) => string | undefined | null` resolver to `RenderOptions`. The editor wires this from its block registry automatically; headless callers provide their own resolver from whatever definitions map they manage.
  - `TemplaticalEditor` (the OSS init return) gains `getCustomBlockStylesheet(customType)` for parity with `renderCustomBlock`.

  Class names in `stylesheet` are **not** scoped by the SDK — namespace them per definition (e.g. `.tplc-<type>-<element>`) to avoid collisions. Email-client caveats apply (Outlook desktop ignores `@media` queries, matching every other media-query-based feature in the SDK such as block visibility).

  Fully backward compatible: existing definitions and renderer callers that omit the new field/option produce the same MJML and editor behavior as before.

  Addresses #155 (raised as the follow-up to #146).

- 4309923: Collapse the responsive model to Desktop + Mobile, dropping the `tablet` tier.

  `ViewportSize` is now `"desktop" | "mobile"` and `BlockVisibility` drops its `tablet` field. The editor's viewport toggle no longer offers a Tablet preview, and the renderer emits a single 480px breakpoint (`tpl-hide-mobile` ≤480px, `tpl-hide-desktop` ≥481px) instead of three bands. A "tablet" breakpoint isn't a meaningful concept for email (bodies are ~600px wide; a tablet viewport renders at full desktop width), and the useful responsive split is binary — mobile vs. not-mobile, matching MJML's model.

  **Migration:** saved templates carrying `visibility.tablet` keep parsing — the extra key is ignored at runtime. A block previously hidden only on tablet (`tablet: false` with `desktop`/`mobile` true) will now show on 481–768px devices, because there's no longer a `tpl-hide-tablet` class. No data migration is required; re-saving a block normalizes its visibility object to the new shape.

### Patch Changes

- Updated dependencies [2d9779b]
- Updated dependencies [ac9eab8]
- Updated dependencies [5d961a3]
- Updated dependencies [4309923]
- Updated dependencies [af913bb]
- Updated dependencies [72e1e58]
  - @templatical/types@0.10.0

## 0.9.1

### Patch Changes

- @templatical/types@0.9.1

## 0.9.0

### Patch Changes

- Updated dependencies [4dfe37e]
  - @templatical/types@0.9.0

## 0.8.5

### Patch Changes

- 674571b: Harden HTML/regex hot paths against polynomial-ReDoS and incomplete-sanitization classes flagged by GitHub code scanning. All changes preserve existing public APIs.
  - `@templatical/types`: rewrite `resolveHtmlMergeTagLabels` / `resolveHtmlLogicMergeTagLabels` from a `<span[^>]*…[^>]*>` regex to a single-pass linear scanner. Adversarial inputs that used to take O(n²) now complete in O(n).
  - `@templatical/renderer`: same linear-scanner rewrite for `convertMergeTagsToValues`. Paragraph stripper changed `[^>]*` → `[^<>]*` so it fails fast on `<p<p<p…`-style inputs.
  - `@templatical/quality`: linear-time HTML-comment stripper in `hasNestedAnchors`. An unterminated `<!--` now drops the rest of the input rather than leaving the literal `<!--` behind (closes the incomplete-sanitization gap). The `link.javascript-protocol` rule now also flags `data:` and `vbscript:` URLs — both can encode executable script and were previously only flagged as the lower-severity `link.unsupported-protocol`. Rule ID unchanged; message gained a `{protocol}` placeholder. Severity overrides set against `link.javascript-protocol` continue to apply.
  - `@templatical/import-unlayer` / `@templatical/import-beefree`: replace `<p[^>]*>([\s\S]*?)</p>` paragraph-wrap regex with a linear scanner. Button-label sanitizer now drops unterminated `<script` fragments instead of leaving them in the imported JSON. `parsePxValue` collapses two whitespace quantifiers around an optional `px` so trailing whitespace can't trigger backtracking.
  - CI: every job in `.github/workflows/ci.yml` now runs under a least-privilege `permissions: contents: read` token. Closes the missing-workflow-permissions alerts.
  - Playground Cloudflare Worker: `generateId` switched from `bytes[i] % 62` (biased — indices 0..7 were ~25% more likely than 8..61) to rejection sampling for a uniform distribution over the alphabet.

  Regression coverage added: 13 new tests assert linear-time behavior on 10k–50k-char adversarial inputs (bounded at 500ms), plus correctness tests for the new dangerous-protocol coverage, nested-span rewriting, and button-label sanitization edge cases.

- Updated dependencies [674571b]
  - @templatical/types@0.8.5

## 0.8.4

### Patch Changes

- @templatical/types@0.8.4

## 0.8.3

### Patch Changes

- @templatical/types@0.8.3

## 0.8.2

### Patch Changes

- @templatical/types@0.8.2

## 0.8.1

### Patch Changes

- @templatical/types@0.8.1

## 0.8.0

### Patch Changes

- @templatical/types@0.8.0

## 0.7.3

### Patch Changes

- @templatical/types@0.7.3

## 0.7.2

### Patch Changes

- @templatical/types@0.7.2

## 0.7.1

### Patch Changes

- 254a204: Render social icons as hosted PNGs instead of inline SVG data URIs so they display in Outlook desktop (the Word rendering engine has no SVG support and rejects base64 in `<img src>`). PNGs are shipped with the npm package and served via the version-pinned unpkg URL by default; override via the new `RenderOptions.socialIconsBaseUrl` to self-host. Replace the Style segmented control in the social icons sidebar with a native dropdown so the 5-option list no longer overflows the sidebar.
  - @templatical/types@0.7.1

## 0.7.0

### Patch Changes

- @templatical/types@0.7.0

## 0.6.7

### Patch Changes

- @templatical/types@0.6.7

## 0.6.6

### Patch Changes

- @templatical/types@0.6.6

## 0.6.5

### Patch Changes

- @templatical/types@0.6.5

## 0.6.4

### Patch Changes

- @templatical/types@0.6.4

## 0.6.3

### Patch Changes

- @templatical/types@0.6.3

## 0.6.2

### Patch Changes

- de4b0a3: Polish and general bug fixes
  - @templatical/types@0.6.2

## 0.6.1

### Patch Changes

- @templatical/types@0.6.1

## 0.6.0

### Minor Changes

- 55002de: Introduce `@templatical/quality` — an MIT-licensed accessibility linter for Templatical email templates — and wire it into the editor.

  **New package: `@templatical/quality`**
  - `lintAccessibility(content, options?)` — synchronous, pure, no DOM. Walks the JSON `TemplateContent` tree and runs every enabled rule, returning `A11yIssue[]` with `severity`, `message`, `blockId`, and an optional `fix` patch.
  - 19 deterministic rules across images, headings, links, text, buttons, and structure (missing alt, filename-style alt, low contrast, vague CTAs, heading-skip, multiple H1, target=\_blank without rel=noopener, all-caps, undersized touch targets, missing preheader, …). Three rules ship one-click auto-fixes.
  - Public utilities: `walkBlocks`, `getContrastRatio` (WCAG sRGB), `parseHex`, `isOpaqueHex`, `extractAnchors`, `extractText`, `getDictionary`, `formatMessage`, `getMessages`. Plus `Rule`, `RuleHit`, `RuleMeta`, `A11yIssue`, `A11yOptions`, etc.
  - Per-rule severity overrides (`'error' | 'warning' | 'info' | 'off'`) and configurable thresholds (`altMaxLength`, `minFontSize`, `allCapsMinLength`, `minTouchTargetPx`).
  - Locale-aware: rule messages and vague-text dictionaries auto-discover via `import.meta.glob` (drop a `messages/<lang>.ts` or `dictionaries/<lang>.ts` and it's bundled). The dictionary is a cross-locale union — a German-locale email with an English "Click here" button still flags. Ships `en` + `de` today.

  **Type changes (`@templatical/types`)**
  - `TemplateSettings.locale` (optional, defaults to `'en'`) — drives rendered `<mjml lang="…">`.
  - `ImageBlock.decorative` (optional boolean) — when true, the renderer forces `alt=""` and adds `role="presentation"`.
  - `PlanConfig.accessibility.blockOnError` (cloud) — server-side policy hook.

  **Renderer changes (`@templatical/renderer`)**
  - Emits `<mjml lang="…">` from `settings.locale`.
  - Honors `ImageBlock.decorative` (empty alt + role="presentation").

  **Editor integration (`@templatical/editor`)**
  - New `accessibility` option on `init()` / `initCloud()` — full `A11yOptions` shape. Optional peer; the dynamic import is gated and tree-shakeable, so the linter chunk never downloads when not used.
  - New `useAccessibilityLint` composable — debounced 500ms re-lint on content changes, applies auto-fixes through the editor's existing `updateBlock` / `updateSettings` (history-tracked, undoable per fix).
  - New right-sidebar "Accessibility" tab (lazy-loaded). Errors / Warnings / Info groups with localized messages, "Jump to block" and "Fix" buttons, count badge.
  - New inline canvas badge inside `BlockWrapper` — `CircleAlert` for errors, `TriangleAlert` for warnings.
  - New "Decorative image" toggle on `ImageToolbar` bound to `block.decorative`.
  - Editor mode forces the linter `locale` to match `init({ locale })` — `accessibility.locale` is overwritten on the way through. Headless callers keep full control.
  - Cloud save-gate: when `planConfig.accessibility.blockOnError === true` and the linter reports any errors, the save flow surfaces a confirmation modal. Both the toolbar Save button and the `Cmd/Ctrl+S` keyboard shortcut route through the gate.
  - New i18n keys (`accessibility.*` in `en` / `de` OSS chunks; `saveGate.*` in cloud chunks).
  - CDN bundle ships `@templatical/quality` and `@templatical/renderer` as separate code-split chunks, so CDN consumers don't install the optional peer manually.

### Patch Changes

- Updated dependencies [55002de]
  - @templatical/types@1.0.0

## 0.5.1

### Patch Changes

- @templatical/types@0.5.1

## 0.5.0

### Patch Changes

- @templatical/types@1.0.0

## 0.4.0

### Minor Changes

- f5a94ab: Add new `@templatical/import-unlayer` package that converts Unlayer design JSON (the output of `editor.saveDesign(...)`) into Templatical's `TemplateContent` shape. Mirrors `@templatical/import-beefree`: maps `text`, `heading`, `image`, `button`, `divider`, `html`, `menu`, `social`, `video`; reports `timer` as html-fallback and `form` as skipped; flattens 4+ column rows; surfaces a per-content conversion report. MIT-licensed.

  The Unlayer migration guide (`/guide/migration-from-unlayer` and `/de/guide/migration-from-unlayer`) is rewritten around the importer. The playground replaces the BeeFree-only chooser button with a single "Import existing template" modal that exposes BeeFree and Unlayer as tabs. README, license FAQ, security policy, and contributing guide reflect the new package; cloud headless API reference adds the matching `templates/import/from-unlayer` route row.

### Patch Changes

- Updated dependencies [f5a94ab]
  - @templatical/types@1.0.0

## 0.3.2

### Patch Changes

- b29848a: Fix a batch of bugs uncovered by a targeted audit:
  - **`@templatical/editor` `useFocusTrap`**: the focus-restore `requestAnimationFrame` is now cancelled when the trap deactivates before the frame fires, so it no longer touches stale DOM. A second activation (e.g. container ref swapped while still active) now tears down the previous keydown listener before binding a new one, preventing duplicate listeners.
  - **`@templatical/editor` `useMergeTagField.insertMergeTag`**: a rejection from `requestMergeTag()` no longer leaves `insertingMergeTag` stuck at `true` and locking out `stopEditing()`. The flag is now reset in a `finally`.
  - **`@templatical/editor` bundle-stats Vite plugin**: a failure inside the stats-generation `closeBundle` hook (missing dist file, unexpected layout) no longer crashes the editor build. The plugin warns and skips instead.
  - **`@templatical/editor` `useRichTextLinkDialog`**: `mailto:`, `tel:`, `ftp:`, and `#anchor` URLs are no longer mangled by an unconditional `https://` prefix. Only bare hostnames/paths get the scheme prepended.
  - **`@templatical/editor` `useKeyboardReorder`**: pressing Escape after a lifted block was moved across containers (e.g. concurrent drag) now correctly restores it. The cancel logic compares the full original location, not just the index.
  - **`@templatical/editor` `formatRelativeTime`**: an invalid date string now returns `null` instead of `"NaN days ago"`.
  - **`@templatical/editor` `SlidingPillSelect`**: the sliding pill is now hidden when `modelValue` matches no option, instead of silently parking on the first one and producing an `aria-checked` mismatch.
  - **`@templatical/editor` `useCloudMediaLibrary.handleRequestMedia`**: a second call while the built-in media library is open no longer leaves the first call's promise hanging forever. The pending promise is now resolved with `null` before opening a new picker.
  - **`@templatical/renderer` table & menu colors**: `borderColor`, `headerBackgroundColor`, `separatorColor`, and menu `item.color` are now run through a CSS-value escaper that strips `;`, `{`, `}`, and newlines. Tampered or AI-generated color values can no longer break out of the inline `style="color: …"` attribute to inject extra properties (e.g. `background: url(…)` for open-tracking).
  - **`@templatical/renderer` title block**: title content stored as TipTap's `<p>...</p>` no longer produces invalid `<h2><p>...</p></h2>` markup. A single outer `<p>` wrapper is stripped before the `<h${level}>` tag is emitted.
  - **`@templatical/renderer` columns**: the three-column layout widths now sum to exactly 100% (the last column rounds to 33.34% instead of 33.33%, eliminating a 0.01% gap that some clients distributed unpredictably).
  - **`@templatical/renderer` image/video/button/menu links**: `target="_blank"` links now also emit `rel="noopener"`, closing a `window.opener` leak when emails are opened in webmail clients.
  - **`@templatical/renderer` custom block background**: `CustomBlock.styles.backgroundColor` now reaches the compiled HTML — the renderer was emitting `<mj-text>` without `container-background-color`, so MJML silently dropped the bg (same class as #26).
  - **`@templatical/renderer` image with empty `src`**: the renderer no longer emits `<mj-image src="">` (which compiles to a broken-image `<img src="">`). Empty-src images are now skipped, mirroring the `video` block's existing behavior.
  - **`@templatical/renderer` title heading levels**: out-of-range `level` values no longer interpolate `font-size="undefinedpx"` and break MJML compilation. Both `font-size` and the heading tag are clamped to a defined entry.
  - **`@templatical/renderer` nested sections**: a `SectionBlock` placed inside a column (via tampered JSON or programmatic API) is now filtered out instead of emitting `<mj-section>` inside `<mj-column>`, which mjml@5 rejects with a hard error.
  - **`@templatical/renderer` button**: `backgroundColor` and `textColor` are now `escapeAttr`'d like every other user-supplied attribute. A `"` in either value can no longer break the surrounding MJML attribute.
  - **`@templatical/renderer` button with empty `url`**: an empty button URL no longer compiles to a clickable `<a href="">` (which navigates to the current page on click). The `href` attribute is omitted entirely when the URL is empty.
  - **`@templatical/renderer` spacer**: spacers now occupy exactly `height` pixels in the exported HTML, matching the editor canvas. `block.styles.padding` no longer inflates a 30px spacer to 50px.
  - **`@templatical/renderer` empty paragraph**: a paragraph with no content (or only `<p></p>` / whitespace) now renders to an empty string instead of a styled `<td>` cell that silently consumes vertical and horizontal whitespace.
  - **`@templatical/renderer` paragraph default font-size**: paragraphs without an explicit font-size now render at 14px to match the editor canvas (Tailwind `text-sm`), not mjml@5's intrinsic 13px default. Per-section TipTap inline `style="font-size: …"` overrides still apply.
  - @templatical/types@0.3.2

## 0.3.1

### Patch Changes

- @templatical/types@0.3.1

## 0.3.0

### Minor Changes

- d65bb0f: Merge tag autocomplete in rich text editors. Typing the syntax opener (e.g. `{{` for Liquid/Handlebars, `*|` for Mailchimp, `%%=` for AMPscript) inside a paragraph or title block surfaces a popup of matching merge tags. Selecting an item (mouse click, `Enter`, or `Tab`) inserts the tag as a styled node — same form as the toolbar picker.

  **`@templatical/types`**
  - New `getSyntaxTriggerChar(syntax)` helper that maps a `SyntaxPreset` to its trigger string (`"{{"`, `"*|"`, `"%%="`) or `null` for custom regex syntaxes.
  - `MergeTagsConfig` gains optional `autocomplete?: boolean` (default `true`). Set to `false` to disable the popup while keeping the toolbar picker available.

  **`@templatical/editor`**
  - New `MergeTagSuggestion` TipTap extension built on `@tiptap/suggestion`. Filters tags case-insensitively against `label` and `value`, capped at 10 results.
  - New `MergeTagSuggestionList.vue` popup component — keyboard navigable (`↑`/`↓`/`Enter`/`Tab`/`Esc`), ARIA combobox-compliant (`role="combobox"` + `aria-haspopup`/`aria-expanded`/`aria-controls`/`aria-activedescendant` on the contenteditable; `role="listbox"` + `role="option"` + stable per-option ids on the popup).
  - Wired into `ParagraphEditor.vue` and `TitleEditor.vue`. Autocomplete activates only when `tags` is non-empty AND `syntax` matches a built-in preset.
  - Popup mounts at the theme root (outside the Canvas's `filter`-induced containing block) so dark-mode positioning stays correct. Viewport-flip logic places the popup above the caret when there's not enough room below; constrained to `max-h: 50vh` with internal scrolling.
  - New i18n key `mergeTag.suggestionEmpty` (en + de).

  **Behavior**
  - Trigger fires regardless of preceding character (no whitespace requirement) — `.{{` opens the popup just like ` {{`.
  - Custom-regex syntaxes silently disable autocomplete since the trigger string can't be inferred.

  **Cloud editor**
  - Inherited transitively — `CloudEditor.vue` uses the same `ParagraphBlock`/`TitleBlock` components, so autocomplete works there as well with no extra wiring.

### Patch Changes

- Updated dependencies [d65bb0f]
  - @templatical/types@1.0.0

## 0.2.1

### Patch Changes

- Updated dependencies [e526711]
  - @templatical/types@0.2.1

## 0.2.0

### Minor Changes

- 058dfff: This release bundles three changes: an OSS/Cloud locale split, a fix for missing custom blocks in MJML/JSON exports, and a fix for incorrect background-color attributes on inner MJML elements.

  ## OSS/Cloud locale split

  Split `@templatical/editor` translations into OSS and cloud chunks so external locale contributions only need to cover the open-source surface.

  **Editor i18n changes**
  - Added `packages/editor/src/i18n/locales/cloud/{en,de}.ts` containing strings used only by `initCloud()` features: AI chat / rewrite / menu, comments, collaboration, scoring, snapshots, plan limits (`header.*`), test email, saved modules, design reference, cloud loading/error overlays. These groups were removed from the OSS `locales/{en,de}.ts`.
  - New exports from `@templatical/editor`: `loadCloudTranslations(locale)`, `getSupportedCloudLocales()`, `isCloudLocaleSupported(locale)`, type `CloudTranslations`.
  - New injection key `CLOUD_TRANSLATIONS_KEY` and composables `useCloudI18n()` (returns `CloudTranslations | null` for shared components that conditionally render cloud UI) / `useCloudI18nStrict()` (throws if not provided, for cloud-only components).
  - `initCloud()` now loads OSS + cloud translation chunks in parallel and provides both. `init()` (OSS) loads only the OSS chunk — the cloud strings are tree-shaken from the OSS bundle.
  - Supported-locale lists are auto-derived via `import.meta.glob`. OSS and cloud locales are tracked separately, so an OSS-only contributor adding `locales/fr.ts` without `locales/cloud/fr.ts` ships a French OSS UI while the cloud chunk gracefully falls back to English at runtime.

  **Locale parity enforcement**
  - Type-driven: every non-`en` locale file is now annotated `: typeof en` so missing/extra/mistyped keys fail `pnpm run typecheck`.
  - Runtime: `tests/i18n.test.ts` discovers locale files via `import.meta.glob` and asserts nested-key parity plus per-key `{placeholder}` parity. OSS parity is hard-required; cloud parity is skip-if-absent (only enforced for cloud locales that exist on disk). Same pattern applied to `@templatical/media-library`.

  **Migration notes for embedders**
  - No public API removals. `Translations`, `useI18n()`, `loadTranslations()`, `getSupportedLocales()`, `isLocaleSupported()`, `TRANSLATIONS_KEY` keep their previous names and behavior — they just refer to the OSS surface now.
  - If you imported cloud-only string paths through `Translations` (e.g. `t.aiChat.title`), switch to `useCloudI18n()` / `useCloudI18nStrict()`. Within `initCloud()` the cloud strings are still available; they are no longer present on the OSS `Translations` type.
  - Existing locale overrides passed to `init()` / `initCloud()` continue to work. Cloud overrides are not yet a supported public input — only locale strings are.

  ## Custom blocks now appear in MJML/JSON exports

  Custom blocks were missing from MJML/JSON exports because their rendered HTML was never persisted from the editor's UI ref into the export pipeline. The fix moves custom-block resolution into the renderer itself as an explicit contract.

  **Renderer**
  - `renderToMjml(content, options?)` is now **async** (`Promise<string>`). Custom blocks may need async resolution.
  - New `RenderOptions.renderCustomBlock?: (block: CustomBlock) => Promise<string>` option. The renderer walks the tree, awaits all custom-block resolutions in parallel, then runs the existing sync render pass.
  - If no callback is provided, the renderer falls back to `block.renderedHtml` (if present) and otherwise omits the custom block from output.

  **Editor**
  - `editor.toMjml()` is now `Promise<string>` (was sync), always present (was optional). Wires the editor's internal block registry into the renderer's `renderCustomBlock` callback automatically.
  - If `@templatical/renderer` is not installed, `toMjml()` throws a clear error — the renderer remains an optional peer dependency.
  - New method `editor.renderCustomBlock(block): Promise<string>` for headless callers that want to drive the renderer directly while reusing the editor's registry.
  - The Cloud editor does **not** expose `toMjml()` — the cloud backend handles MJML conversion server-side with additional processing (signed image URLs, asset rewriting). Use the OSS `init()` if you want client-side export.

  **Migration**
  - Add `await` everywhere you call `editor.toMjml()` or `renderToMjml(content)`.
  - Drop any optional-chain (`editor.toMjml?.()`) — the method is always defined now.
  - Headless / Node.js consumers calling `renderToMjml` directly with custom blocks should pass a `renderCustomBlock` resolver (e.g. a Liquid engine running against `block.fieldValues`) — see the renderer README for the full pattern.

  ## MJML inner-element background colors now render correctly

  Inner MJML elements (`mj-text`, `mj-image`, `mj-table`, `mj-navbar`, `mj-video`) only support `container-background-color` per the MJML spec; passing `background-color` was silently dropped by MJML compilers, leaving the rendered email's `<td>` wrapper without a background. The renderer now emits the correct attribute. `mj-section` and `mj-button` continue to use the native `background-color` attribute they natively support.

  The rule is centralized in a new `bgAttr(color, "container" | "native")` helper so future renderers can't regress, and round-trip MJML→HTML compile tests (`tests/mjml-bg-roundtrip.test.ts`) catch the silent-drop class of bug.

### Patch Changes

- Updated dependencies [058dfff]
  - @templatical/types@0.2.0

## 0.1.2

### Patch Changes

- @templatical/types@0.1.2

## 0.1.1

### Patch Changes

- @templatical/types@0.1.1

## 0.1.0

### Patch Changes

- @templatical/types@0.1.0

## 0.0.6

### Patch Changes

- @templatical/types@0.0.6

## 0.0.5

### Patch Changes

- @templatical/types@0.0.5

## 0.0.4

### Patch Changes

- @templatical/types@0.0.4

## 0.0.3

### Patch Changes

- @templatical/types@0.0.3

## 0.0.2

### Patch Changes

- c1de323: Countdown block for cloud editor
  - @templatical/types@0.0.2
