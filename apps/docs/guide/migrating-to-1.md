---
title: Migrating from 0.x
description: To move from 0.x to 1.0, install every @templatical/* package at the same 1.x version, apply the old-to-new renames for each surface, and deploy the editors, the backend's operations engine and storage together while no one edits in a 0.x editor, because a 1.0 save rewrites table cells as HTML that 0.x misreads.
---

# Migrating from 0.x

To move from 0.x to 1.0, install every `@templatical/*` package at the same 1.x version, apply the old → new renames on this page for each surface your code touches, and roll out in the [upgrade order](#upgrade-order) below, because the first save by 1.0 code rewrites a stored template in a shape a 0.x stack misreads.

The 0.x docs stay online, frozen at 0.67.10, at [v0.docs.templatical.com](https://v0.docs.templatical.com/) for code that hasn't moved yet.

Every entry here comes from a `Breaking changes:` note in the 1.0.0 [changelog](/changelog). From 1.0, only a major release breaks the public API; see the [versioning policy](/guide/versioning) for what that covers.

## Upgrading with the Agent Skill

The recommended way to upgrade is the [Agent Skill](/guide/agent-skill). It reads this page and every changelog entry from your installed version to 1.0, searches your code for each name they change, proposes the edits with the replacement each entry names, and changes nothing until you agree. Install it, or update it if you already have it, because a copy from before 1.0 doesn't know these changes:

```bash
npx skills add templatical/sdk
```

```bash
npx skills update templatical
```

If the terminal shows a security prompt, see [Install](/guide/agent-skill#install).

Then ask your coding agent to "upgrade Templatical to 1.0". It checks the result with your own typecheck and build, `templatical validate` on one of your stored templates, and your dev server. The skill changes your code; the [upgrade order](#upgrade-order) below is yours to carry out (backing up stored templates, deploying the editors, the backend's operations engine and storage together while no one edits in a 0.x editor, and the AI routes with the editor), and the skill's proposal names it. The rest of this page lists every change, for review or for upgrading by hand.

## Upgrade order

1. **Back up stored templates and saved blocks** before any 1.0 code writes one. The first save by a 1.0 editor or backend migrates the whole template to `schemaVersion` 1: [table cells](#rich-table-cells) become inline HTML, which a 0.x editor, renderer or CLI shows as escaped markup. With collaboration, a 1.0 editor that opens an older template sends that migration as a `setContent` batch on its own, without a user edit, once your provider's `join` has settled.
2. **With collaboration, deploy the backend's operations engine and storage together with the editors,** at a time when no one edits in a 0.x editor. Either order on its own loses edits:
   - **Editors first:** a 0.x engine applies a 1.0 editor's migration `setContent` and drops its `schemaVersion`, so the template is stored with escaped cells but no version, and the next 1.0 load escapes the cells a second time.
   - **Backend first:** a 1.0 backend reads a 0.x editor's batch as version 0 and refuses, with `schema_version_unsupported`, its patch to a table, to a section's `hero` or to a countdown's `backgroundColor`, and any language path through a wrapper's `children` ([the full list](#collaboration-and-the-operations-wire)). The editor drops that edit.
3. **Deploy the backend with the rolling-deploy window** described in [Collaboration and the operations wire](#collaboration-and-the-operations-wire): read a batch without `schemaVersion` as `0` and without `origin` as `"edit"`. Passing the missing field on doesn't do that: `applyOperations` reads an absent or `undefined` `schemaVersion` as the current version and applies a 0.x editor's patch as if a 1.0 editor wrote it.
4. **Deploy the AI routes and the editor together.** The [AI wire](#ai-wire) has no compatibility window for the old header, route or `done` shape.
5. **Migrate stored templates only if something reads them without the SDK,** such as a backend that validates stored JSON against the 1.0 schema, which requires `schemaVersion`. Otherwise leave them as stored: the SDK migrates them in memory, and a rollback stays possible. A validating backend either migrates on read, passing the row through `migrateTemplate(json).content` before it validates, or enables the validator only after a stored-data migration has finished from a backup. A backend not written in JavaScript exports each template to a file, runs `npx -y @templatical/template-tools@1 migrate <file>` (the CLI takes files, not a database), validates the result and writes it back; [saved blocks](/backend/saved-blocks#migrate-stored-entries) are wrapped as `{ "schemaVersion": <stored version>, "blocks": [ … ] }` first, with `0` only when the row stores no version. Write a row back only while no editor saves it, or only if it is unchanged since the export (compare its `updatedAt` or revision), storing the content and its version in one write: an editor save in between is otherwise overwritten.
6. **Close the window** once every editor runs 1.0: refuse batches that miss `schemaVersion` or `origin`.

Every place that reads stored templates (the editor, your backend, the CLI, server-side rendering) moves to 1.0 in the same rollout: a 0.x reader can't read what 1.0 writes.

## Packages and peers

Install every `@templatical/*` package you use at the same 1.x version:

::: code-group

```bash [npm]
npm install @templatical/editor@1
```

```bash [pnpm]
pnpm add @templatical/editor@1
```

```bash [yarn]
yarn add @templatical/editor@1
```

```bash [bun]
bun add @templatical/editor@1
```

:::

Add every other `@templatical/*` package you list in `package.json` to the same command, at `@1`, so all of them resolve to the same 1.x version.

| Package | 0.x | 1.0 |
|---|---|---|
| `@templatical/core` | `@vue/reactivity` came as a dependency | `@vue/reactivity@^3.5.0` is a required peer: install it next to `@templatical/core`. In a Vue app, install the version your `vue` uses, so Vue and core share one reactivity instance. |
| `@templatical/editor` | | Needs nothing extra. |

## Editor `init()` options

| 0.x | 1.0 |
|---|---|
| `init({ locale: "de" })` | `init({ uiLocale: "de" })`. `getLocale()` and `setLocale()` stay the template's content language. |
| `init({ theme: { primary: "…" } })` | `init({ themeOverrides: { primary: "…" } })`. `uiTheme` is unchanged. |
| `init({ onRequestMedia })` | `init({ media: { onRequest } })`. `{ onRequest }` alone never mounts the media library; a provider is an object whose `list` is a function, and `onRequest` wins when both are set. |
| `init({ onRemoteChange })` | `init({ collaboration: { …provider, onRemoteChange } })`, on the `CollaborationProvider` |
| `init({ branding: false, smallScreenNotice: false, mobileOverrides: false })` | `init({ chrome: { branding: false, smallScreenNotice: false, mobileOverrides: false } })`. Each stays on unless `false`; `header` stays a top-level key. |
| `init({ socialIconsBaseUrl })` | `init({ render: { …provider, socialIconsBaseUrl } })`, on the `RenderProvider` |
| `init({ htmlBlockPreview: { enabled: true } })` | `init({ htmlBlockPreview: true })`. The `HtmlBlockPreviewConfig` type is removed; annotate with `boolean`. |
| `init({ paletteBlocks: [] })` showed the full palette | `paletteBlocks: []` shows no palette entries; omit the key for the full palette. The type is `PaletteEntry[]` (a block type, `"hero"` or `` `custom:${string}` ``) instead of `string[]`. |
| `init({ header: { darkModeToggle: false } })` | `init({ header: { darkPreviewToggle: false } })`. The toggle controls the canvas dark preview; `uiTheme` is unchanged. |
| `init({ versionHistory: { get } })` | `init({ versionHistory: { getContent } })`, the same `(templateId, versionId) => Promise<TemplateContent>`. Rename the method on your `VersionHistoryProvider`. |
| `init({ lint: { disabled: true } })` | `init({ lint: false })`. Type the rest with `EditorLintOptions`, which omits what the editor sets itself: `messageLocale` (from `uiLocale`), `contentLocale` (the active template language), `customBlocks` and `mergeTagSyntax`. The [lint option renames](#quality-lint-options) apply inside `lint` too. |

## Editor instance methods

| 0.x | 1.0 |
|---|---|
| `editor.setTheme("dark")` | `editor.setUiTheme("dark")` |
| `import { unmount } from "@templatical/editor"`; `unmount()` | `editor.unmount()` on the instance `init()` returned |
| `editor.setContent(content)` | Unchanged |
| Mount and lifecycle refusals threw a plain `Error` | They throw `SdkError` with `code` `container_not_found`, `invalid_operation`, `not_ready` or `unmounted`. See [Errors](#errors). |
| After `unmount()`, `getContent()` returned content built from the config, `insertBlock()` returned `null`, and `setUiTheme()`, `setMergeTags()` and `refreshPreview()` did nothing | Every method but `unmount()` throws `SdkError` `unmounted`, or rejects with it when it returns a promise. This also applies to a handle a later `init()` on the same container replaced or overtook before it mounted. Drop your reference to the instance when you unmount it; `unmount()` itself stays safe to call again. |

## Theme tokens

Every `*-light` token family is renamed `*-subtle`. The colour is unchanged.

| 0.x | 1.0 |
|---|---|
| `--tpl-primary-light`, `--tpl-chrome-primary-light`, `--tpl-user-primary-light`, `--tpl-user-dark-primary-light` | `--tpl-primary-subtle`, `--tpl-chrome-primary-subtle`, `--tpl-user-primary-subtle`, `--tpl-user-dark-primary-subtle` |
| `--tpl-secondary-light`, `--tpl-user-secondary-light`, `--tpl-user-dark-secondary-light` | `--tpl-secondary-subtle`, `--tpl-user-secondary-subtle`, `--tpl-user-dark-secondary-subtle` |
| `--tpl-success-light`, `--tpl-user-success-light`, `--tpl-user-dark-success-light` | `--tpl-success-subtle`, `--tpl-user-success-subtle`, `--tpl-user-dark-success-subtle` |
| `--tpl-warning-light`, `--tpl-user-warning-light`, `--tpl-user-dark-warning-light` | `--tpl-warning-subtle`, `--tpl-user-warning-subtle`, `--tpl-user-dark-warning-subtle` |
| `--tpl-danger-light`, `--tpl-user-danger-light`, `--tpl-user-dark-danger-light` | `--tpl-danger-subtle`, `--tpl-user-danger-subtle`, `--tpl-user-dark-danger-subtle` |
| `--tpl-border-light`, `--tpl-chrome-border-light`, `--tpl-user-border-light`, `--tpl-user-dark-border-light` | `--tpl-border-subtle`, `--tpl-chrome-border-subtle`, `--tpl-user-border-subtle`, `--tpl-user-dark-border-subtle` |
| `ThemeOverrides` keys `primaryLight`, `secondaryLight`, `successLight`, `warningLight`, `dangerLight`, `borderLight` | `primarySubtle`, `secondarySubtle`, `successSubtle`, `warningSubtle`, `dangerSubtle`, `borderSubtle` |
| `--tpl-user-on-primary` also painted dark mode | Dark mode reads `--tpl-user-dark-on-primary`, falling back to `var(--tpl-bg)`. Set both to keep a custom on-primary colour in both modes. |

`ThemeOverrides` also accepts `baseSize`, `fontFamily`, `onPrimary`, `overlay`, `panelTransition`, `radius`, `radiusLg`, `radiusSm`, `ring`, `shadow`, `shadowLg`, `shadowMd`, `shadowSm`, `shadowXl` and `transition` now. See [Theming](/guide/theming).

## `@templatical/types` names

Renamed exports. `@templatical/editor` also exports the types among them: `SocialBlock`, `MenuItem`, `TableRow`, `TableCell` and `PercentWidth`.

| 0.x | 1.0 |
|---|---|
| `SocialIconsBlock` | `SocialBlock` |
| `isSocialIcons` | `isSocial` |
| `createSocialIconsBlock` | `createSocialBlock` |
| `SOCIAL_ICONS_BLOCK_DEFAULTS` | `SOCIAL_BLOCK_DEFAULTS` |
| `isCustomBlock` | `isCustom` |
| `MenuItemData` | `MenuItem` |
| `TableRowData` | `TableRow` |
| `TableCellData` | `TableCell` |
| `DividerPercentWidth` | `PercentWidth` |
| `ConversionStatus`, `ImportReportEntry`, `ImportReport`, `ImportResult` from an importer | The same names from `@templatical/types`. Every importer still re-exports them. |

These moved to `@templatical/types/internal`, which serves Templatical's own packages and is not covered by semver: `AppliedHero`, `BACKGROUND_POSITIONS_X`, `BACKGROUND_POSITIONS_Y`, `BORDER_CORNERS`, `BORDER_SIDES`, `BUILT_IN_FONT_STACKS`, `BorderSide`, `CustomBlockFieldType`, `HEADING_LEVEL_FONT_SIZE`, `MOBILE_OVERRIDE_FIELDS`, `PARAGRAPH_LINE_HEIGHT`, `SOCIAL_ICON_GLYPHS`, `SOCIAL_ICON_STYLES`, `SOCIAL_ICON_TONES`, `SocialIconGlyph`, `TITLE_FONT_WEIGHT`, `TITLE_LINE_HEIGHT`, `applyMobileOverrides`, `assertNoSlotInContent`, `assertNoWrapperInContent`, `blockIdsOf`, `builtInPresetOf`, `decodeHtmlEntities`, `deepEqual`, `deepMergeDefaults`, `encodeCssUrl`, `fillEmptyParagraphs`, `findOpenTagEnd`, `firstFontFamily`, `formatFontFamilies`, `getMergeTagSample`, `getTagAttrValue`, `hasMergeTagSamples`, `imageAspectRatio`, `isGenericFontFamily`, `isPluralString`, `isTranslatablePath`, `mobileDesktopField`, `mobileOverrideFields`, `parseFontFamilies`, `quoteFontFamily`, `replaceMergeTagSpans`, `resolveBackgroundImage`, `resolveFontStack`, `resolveHero`, `resolveHtmlLogicMergeTagLabels`, `resolveHtmlMergeTagLabels`, `resolveMobileOverrides`, `resolveParagraphGap`, `resolveSyntax`, `scanCombinedSyntaxMatches`, `scanSyntaxMatches`, `socialIconAssetDir`, `socialIconColors`, `socialIconGlyphScale`, `socialIconHalo`, `substituteHtmlMergeTagSamples`, `substituteTextMergeTagSamples`, `toBorderCss`, `toBorderDeclarations`, `toBorderRadiusCss`, `uniformBorder`, `unwrapHtmlResolvedMergeTags`.

These are removed from `@templatical/types` with no public replacement: `BACKGROUND_SIZES`, `COUNTDOWN_ALT_LOCALES`, `ExportResult`, `FontFamily`, `HERO_VERTICAL_ALIGNS`, `HeroCandidate`, `HeroNotAppliedReason`, `MobileOverrideIgnoredReason`, `RTL_LANGUAGE_PRIMARY_SUBTAGS`, `ResolvedBackgroundImage`, `ResolvedHero`, `ResolvedMobileOverrides`, `SOCIAL_ICON_TONE_COLORS`, `SyntaxMatch`, `isRtlLanguageTag`, `normalizeFontStack`, `scanMergeTagSpans`. Keep your own copy if you relied on one.

Since 1.1, `FontFamily`, `formatFontFamilies`, `isGenericFontFamily` and `parseFontFamilies` are exported from `@templatical/types` again, together with [`parseColor`](/api/types#colours) and [`migrateBlocks`](/backend/saved-blocks#migrate-stored-entries).

`@templatical/renderer` removes `DEFAULT_TEXT_FONT_SIZE` with no replacement, and `RenderContext` is type-only: you receive a context in a `blockRenderers` callback.

### Constants typed `string`

The value is unchanged; code that assigned one to a literal type annotates `string`.

| Export | 0.x type | 1.0 type |
|---|---|---|
| `EDITOR_VERSION` (`@templatical/template-tools/live`) | The version as a literal | `string` |
| `editingInstructions`, `rewriteInstructions` (`@templatical/ai-kit/server`), `AI_TEMPLATE_CHANGED_MESSAGE` (`@templatical/ai-kit/client`) | Their text as a literal | `string` |
| `FIX_RULE_GUIDANCE` values | Their text as a literal | `string` (keys stay rule ids) |
| `AI_FIXABLE_RULES`, `AI_ALT_TEXT_RULES` | Readonly string-literal tuples | `readonly string[]` |

## Errors

| 0.x | 1.0 |
|---|---|
| `new SdkError(message, statusCode?, code?, details?)` | `new SdkError(message, { statusCode, code, details, cause })` |
| `new ThrottledError(message, retryAfterMs, code?, details?)` | `new ThrottledError(message, { retryAfterMs, code, details, cause })` |
| `error.isNotFound` | `error.statusCode === 404` |
| `error.isUnauthorized` | `error.statusCode === 401` |
| `error.isServerError` | `(error.statusCode ?? 0) >= 500` |
| A missing render method or renderer package threw `Error` | `SdkError` with `code: "render_unavailable"` |
| An invalid importer source threw `Error` | `SdkError` with `code: "invalid_source"` |
| Provider gates and invalid configuration threw `Error` | `SdkError` with `code` `provider_disabled`, `not_ready` or `invalid_config` |
| Invalid AI request input in process | `SdkError` with `code: "invalid_request"`. The 422 wire response stays `{ message }`. A codeless AI error response leaves `code` undefined, except 429, which is `rate_limited`. |
| `OperationError` extended `Error` | It extends `SdkError`: `error instanceof SdkError` also catches engine refusals. `code` stays `OperationErrorCode`; `opIndex` and `blockId` are unchanged. |
| `new CollaborationConflict(message, { code, status })` | `new CollaborationConflict(message, { code, statusCode })`, matching `SdkError.statusCode` |
| Code `ai_output_invalid` | `invalid_ai_output` (`SdkErrorCode`, `AiErrorCode`, `AI_ERROR_STATUS`, `AI_ERROR_MESSAGES`). Compare against the new string. |

Import `SdkError` as a value and `SdkErrorOptions` as a type from `@templatical/editor`. Branch on `error.code`, typed `SdkErrorCode`.

## Core

| 0.x | 1.0 |
|---|---|
| `addBlock(block, sectionId, column, index)` | `addBlock(block, { parent: { sectionId, column }, index })`. Omit `parent` for the top level and `index` to append. |
| `useEditor().addBlock(…)` returned `void` | It returns `boolean`: `true` when the block landed, `false` when the insert was refused (a locked or missing section, a column out of range or not a whole number); a `slot` or `wrapper` block throws instead. Callers that ignore the result need no change. |
| `useBlockActions({ addBlock })` took a callback returning `void` | The callback must return `boolean` (`true` when the block landed). Pass core's `editor.addBlock`, or return its result from your wrapper: `createAndAddBlock` and `duplicateBlock` select the new block only on `true`. |
| `moveBlock(blockId, index, sectionId, column)` | `moveBlock(blockId, { parent: { sectionId, column }, index })`. Omit `parent` for the top level. |
| `findBlockLocation(blockId)` → `{ targetSectionId?, columnIndex?, index }` | `findBlockLocation(blockId)` → `{ parent: ColumnParent \| null, index }`, where `ColumnParent` is `{ sectionId: string; column: number }` |
| `BlockParent` exported from `@templatical/core` as `{ sectionId, column }` | `ColumnParent` from `@templatical/core`, which is `Extract<BlockParent, { sectionId: string }>`. `BlockParent` is the operations type from `@templatical/types`: `null`, a section column or `{ wrapperId }`. |
| `useBlockActions().createAndAddBlock(type, sectionId, column)` | `createAndAddBlock(type, { parent: { sectionId, column }, index })`. Omit `parent` for the top level and `index` to append. The object is the exported `BlockPlacement`. |
| `useBlockActions().duplicateBlock(block, sectionId, column)` | `duplicateBlock(block, { parent: { sectionId, column }, index })`. With no placement the copy still lands right after the source; `{ index }` alone places it at the top level. |
| `setContent(content, markDirty?)` | `setContent(content, { markDirty })`. Omitting it still marks the editor dirty. |
| `useEditor().removeBlock(blockId)` | `deleteBlock(blockId)`. The same rename applies to the `removeBlock` option of `useBlockActions` and to `HistoryInterceptorEditor`. |
| `useComments().remove(commentId)`, `useSavedBlocks().remove(id)` | `delete(commentId)`, `delete(id)`. `delete` is a reserved word, so destructure it under another name: `const { delete: deleteComment } = useComments(options)`. |
| `state.darkMode`, `setDarkMode(value)` | `state.darkPreview`, `setDarkPreview(value)`. It is the canvas dark preview; `uiTheme` is unchanged. |
| `@vue/reactivity` installed with core | A required peer. See [Packages and peers](#packages-and-peers). |

`useEditor` and `useCollaboration` accept `normalizeMigrated(content)`, called on loaded content after migration; `useEditor` returns `takeMigratedTemplate(templateId)` for a collaboration controller.

## Media providers and the media library

| 0.x | 1.0 |
|---|---|
| `MediaProvider.importFromUrl(url, folderId?, templateId?)` | `importFromUrl({ url, folderId?, templateId? })`, typed `MediaImportInput` like `create`'s `MediaCreateInput`. `false` still hides import. |
| `MediaFoldersProvider.move(ids, folderId)` | `MediaFoldersProvider.moveAssets(ids, folderId)`. `folders: false` still drops it. |
| `init({ locale })` from `@templatical/media-library` | `init({ uiLocale })` |
| `init({ theme: { primaryColor, borderRadius } })` | `init({ themeOverrides: { primary, radius } })`, typed `MediaThemeOverrides`. `radius` is a CSS length string (`"8px"`), not a number. |
| `instance.setTheme(theme)` | `instance.setThemeOverrides(overrides)`. It replaces the overrides; a key left out goes back to the stock value. |
| `MediaLibraryModal` prop `locale` | `uiLocale` |
| `MediaLibraryModal` prop `uiTheme: string` | `uiTheme: "light" \| "dark"`. Resolve an `"auto"` setting before passing it. |

## Renderer

| 0.x | 1.0 |
|---|---|
| `RenderOptions.defaultFallbackFont` | `RenderOptions.defaultFallback`, the name `init({ fonts })` and `RenderPayload.fonts` use. Pass `payload.fonts.defaultFallback` straight through. |
| `new RenderContext(…)` from `@templatical/renderer`, and its `defaultFallbackFont` field | `RenderContext` is exported as a type only, so it can't be constructed from the public entry: a `blockRenderers` callback receives its context. The context's `defaultFallbackFont` field is `defaultFallback`. `RenderContextOptions` is exported only because the class type names it. |
| `getWidthPercentages(layout)` | `sectionColumnPercents(section)` from `@templatical/types`, which also reads `columnWidths`, or `COLUMN_LAYOUT_PERCENTS[layout]` for a preset |
| `getWidthPixels(layout, width)` | No replacement. For a preset, the renderer uses exact fractions of the section's width (the render context's `containerWidth`, before wrapper or section padding): `width / 3` per column for `"3"`, `width / 3` and `2 * width / 3` for `"1-2"` and `"2-1"`; any other preset, `COLUMN_LAYOUT_PERCENTS[layout][i] / 100` × the width. For `columnWidths`, use `sectionColumnPercents(section)[i] / 100` × that width; its percentages are rounded to hundredths, so `"3"` read that way gives 199.98px, not 200px, at a 600px section width. |
| `resolveParagraphGap` re-exported by the renderer | Removed from the renderer; it stays in `@templatical/types/internal`, not covered by semver |

## Other exports

| 0.x | 1.0 |
|---|---|
| `FontOption` from `@templatical/editor` | Removed; no public signature used it. Remove the import, and define an application-owned type if you need one. |
| `processAlive`, `openBrowser`, `deepEqual`, `PID_FILE`, `pidfilePath`, `PidfileInfo`, `readPidfile`, `verifyLiveServer`, `IDENTITY_TIMEOUT_MS`, `LiveServerCheck` from `@templatical/template-tools/live` | Removed with no replacement: they were internals of the `live` CLI command. Drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`. `startBridge`, `startBridgePreferring` and `WORKING_DIR` stay. |

## Quality lint options

| 0.x | 1.0 |
|---|---|
| `LintOptions.accessibility`, `AccessibilityLintOptions` | `LintOptions.a11y`, `A11yLintOptions` |
| `LintOptions.links`, `LinksLintOptions` | `LintOptions.link`, `LinkLintOptions` |
| `LintOptions.compatibility`, `CompatibilityLintOptions` | `LintOptions.compat`, `CompatLintOptions` |
| `<category>.rules` per category | One top-level `LintOptions.rules`, keyed by the exported `RuleId` union. `runQualityLint` in `@templatical/template-tools` takes the same shape. |
| `LintOptions.locale` | `LintOptions.messageLocale`. `contentLocale` still selects the content language. |
| `lintHtmlFragment` options `compatibility`, `locale` | `compat`, `messageLocale`, and severity overrides in its `rules` map |
| `LintIssue` without a category | `LintIssue.category: LintCategory`, the union of the six rule prefixes |
| `LintPatchContext.removeBlock` | `LintPatchContext.deleteBlock` |
| `walkBlocks` visitor context `columnIndex` | `column`, the same name as `BlockParent.column`. It is `null` outside a section column. |
| `LintPatchContext` without `getBlock` | `getBlock(blockId)` is required. Return the block from your current content in the linted language: `resolveLocale(content, contentLocale)` when `lintTemplate` ran with a `contentLocale`. |
| `localization.merge-tags-differ` at `warning` | `error`, so `templatical validate` exits `1` on it |
| `formatMessage`, `formatStructureMessage`, `formatLinkMessage`, `formatLocalizationMessage`, `formatDeliverabilityMessage` | `formatIssueMessage(ruleId, params?, locale?)` |
| `getStructureMessages`, `getLinkMessages`, `getLocalizationMessages`, `getDeliverabilityMessages` | `getMessages(locale?)`, every category's messages merged under full rule ids |
| `RuleMessageId`, `StructureRuleMessageId`, `LinkRuleMessageId`, `LocalizationRuleMessageId`, `DeliverabilityRuleMessageId` | `keyof MessageMap`, `keyof StructureMessageMap`, `keyof LinkMessageMap`, `keyof LocalizationMessageMap`, `keyof DeliverabilityMessageMap` |

New colour rules run by default: `structure.color-invalid` (`warning`), `structure.color-non-canonical` (`info`, fixable) and `structure.color-alpha` (`info`). Contrast checks read `rgb()` and named colours too.

These moved to `@templatical/quality/internal`, not covered by semver: `ACCESSIBILITY_RULES`, `COMPATIBILITY_RULES`, `DELIVERABILITY_RULES`, `LINK_RULES`, `LOCALIZATION_RULES`, `STRUCTURE_RULES`, `ResolvedCompatibilityOptions`, `ResolvedDeliverabilityOptions`, `ResolvedLinksOptions`, `ResolvedOptions`, `Rule`, `RuleHit`, `RuleMeta`, `WalkContext`, `isOpaqueHex`.

These are removed with no public replacement: `AnchorInfo`, `CANIEMAIL_DATA_DATE`, `DEFAULT_COMPATIBILITY_THRESHOLDS`, `Visitor`, `extractAnchors`, `extractText`, `hasNestedAnchors`, `parseHex`. See [Options](/quality/options).

## Importers

| 0.x | 1.0 |
|---|---|
| `ImportReportEntry.beeFreeModuleType`, `.unlayerContentType`, `.sourceTag` | `ImportReportEntry.sourceType` |
| `ImportReportEntry.templaticalBlockType` | `ImportReportEntry.blockType` |
| `ImportResult.customFonts` optional | Required: `[]` when the source names no font |
| `convertBeeFreeTemplate`, `convertUnlayerTemplate` took an object | They also take a JSON string; text that isn't JSON throws `SdkError` `invalid_source` |
| Beefree, MJML and Easy Email Pro stored a table cell's plain text | They store its inline markup. Paragraphs, lists and nested tables in a cell become line breaks; unsafe link addresses are removed and reported `approximated`. |
| Colours kept their source spelling | Canonical form: `red` → `#ff0000`, uppercase hex → lowercase, partial alpha → `rgba(r, g, b, a)` |
| An undrawn divider imported as a `DividerBlock` | A `SpacerBlock`, reported `converted`, whose height is its vertical padding plus any transparent border width; at 0px no block, reported `skipped`. Stripo's `es-spacer` keeps its 24px default when nothing is readable. |
| Easy Email Pro alpha-zero button fill or divider colour took a factory colour | `"transparent"` |

## CLI `--json` envelope and exit codes

| 0.x | 1.0 |
|---|---|
| `--json` printed the command's result | `{ ok, version: 1, data?, error? }`. Read `data` for the old result. `ok` is `true` exactly when the exit code is `0`. |
| Failures printed ad hoc | `error: { code, message }`, never beside `data`, with `code` `usage` (exit 2), `missing_dependency` (exit 3), `invalid_input` (exit 1) or `internal` (exit 2) |
| `validate --json` → `{ valid, errors, issues }` | `data: { valid, issues }`, structural and lint issues in one list, each `{ ruleId, severity, message, path?, blockId? }` |
| `import --json` printed counts | `data.report` (the full `ImportReport`: `entries`, `warnings`, `summary`), `data.format`, `data.file`, `data.customFonts` |
| `import --out name` | `import --out .templatical/name.json`. `--out` is a path, relative to `--cwd` or absolute, for every command. |
| `--out=` or `--out ""` | A usage error (exit 2, `error.code` `usage`), for every flag that takes a value |
| Custom-block ajv issues `ruleId: "schema"` | `schema.<keyword>` (`schema.type`, `schema.required`, …). Hand-written `dataSource` issues stay `schema`. |
| `validateTemplate(content, definitions)` | `validateTemplate(content, { definitions })` |
| `ValidationResult.errors: string[]` | `ValidationResult.issues: ValidationIssue[]`; `valid` is false when any issue has severity `error` |

Exit codes: `0` success, `1` invalid structure or an `error`-severity lint issue, `2` misuse or a broken tool, `3` a missing optional dependency. `validate --json` reports `data.valid: true` exactly when it exits `0`; a command-level failure carries `error` and no `data.valid`. The library's `validateTemplate` checks structure only, so its `valid: true` says nothing about lint. See [Template Tools](/api/template-tools#exit-codes).

## AI wire

The server kit mounts no routes, sets no CORS headers and builds no `done` events, so every backend makes these changes, with or without the kit. There is no fallback for the old shape.

| 0.x | 1.0 |
|---|---|
| `X-Templatical-Session` header | `Templatical-Session`. `createHttpAiProvider` sends it and `readAiRequest` reads it, so rename it in your CORS allow-list and in code that reads it. An `AiProvider` you wrote yourself keeps whatever header it sends. |
| `POST /templates/{template}/translate` | `POST /templates/{template}/ai/translate`, with the same template authorization |
| `{ type: "done", messageId }` | `{ type: "done", kind: "turn", messageId }` |
| `{ type: "done", html }` | `{ type: "done", kind: "rewrite", html }` |
| `{ type: "done", alt }` | `{ type: "done", kind: "alt", alt }` |
| `AI_ERROR_STATUS: Readonly<Record<string, number>>` | Keyed by `AiWireErrorCode`. Guard a plain string with `Object.hasOwn(AI_ERROR_STATUS, code)` and keep a fallback status for your own codes. |
| `AiErrorEvent.code: string` | `AiWireErrorCode \| (string & {})` |
| `POST /templates/{template}/ai/generate`, route name `generate` | `POST /templates/{template}/ai/chat`, route name `chat` |
| `POST /templates/{template}/ai/rewrite-text`, route name `rewriteText` | `POST /templates/{template}/ai/rewrite`, route name `rewrite` |
| `AiGenerateBody`, `AI_GENERATE_FIELDS` | `AiChatBody`, `AI_CHAT_FIELDS` |
| Rewrite body and `AiRewriteRequest` field `language` | `targetLocale` (also in `AiRewriteBody` and `RewritePromptInput`); the `{language}` placeholder in the `translate` rewrite preset is `{targetLocale}` |
| `aiRoutePath(route, { template, message })` | `aiRoutePath(route, { templateId, messageId })`, typed `AiRouteParams` |
| `AiRouteMatch` and `readAiRequest` results: `template`, `message` | `templateId`, `messageId` (`replayId` is unchanged) |
| `createHttpTranslationProvider({ url, headers?, fetch? })` | `createHttpTranslationProvider({ baseUrl, headers?, credentials?, fetch? })`, typed `HttpTranslationProviderOptions`. `headers` also takes a plain object, as in `createHttpAiProvider`. |
| `walkBlocks` from `@templatical/ai-kit/server` | `collectBlockRecords` |
| `AiWireRequest` for the `conversationMessages` route: `{ route: "conversationMessages" }` | `{ route: "conversationMessages", params: AiConversationListParams }`, `params` required. Code that builds one passes `params: {}` for an unpaged read; `readAiRequest` fills it from the `limit` and `cursor` query parameters. |

A provider you write yourself, rather than `createHttpAiProvider`, changes one method. Over HTTP an existing `{ data }` response needs no change for a request without `limit`, which is the editor's: it returns every message and no `nextCursor`. To serve a request that passes `limit`, the backend returns at most `limit` messages and a `nextCursor` when more remain; `createHttpAiProvider` rejects a longer page as `ai_provider_error`.

| 0.x | 1.0 |
|---|---|
| `conversation.list(templateId): Promise<AiChatMessage[]>` | `conversation.list(templateId, params?: { limit?: number; cursor?: string }): Promise<{ messages: AiChatMessage[]; nextCursor?: string }>`. Return `{ messages }`. Without `limit`, the editor's call, return every message and no `nextCursor`; page only when the caller passes `limit`. A bare array is reported as `ai_provider_error`. |

See [the wire](/api/ai-kit#the-wire).

## Collaboration and the operations wire

| 0.x | 1.0 |
|---|---|
| `join(templateId, { sessionId }, handlers)` | `join(templateId, { sessionId, signal }, handlers)`, typed `CollaborationJoinSession`. Implementations need no change; code that calls `join` itself passes an `AbortController`'s `signal`. |
| `CollaborationMember.userId` | `CollaborationMember.id` (`string \| null`) |
| `CollaborationActor.type`'s inline union | `ActorType` (`"user" \| "guest" \| "mcp" \| "api" \| "ai"`) |
| `onResync(revision, actor?)` | `onResync({ revision, actor })` |
| `onUnlock(blockId, sessionId, locale?)` | `onUnlock({ blockId, sessionId, locale })` |
| `acquireLock(templateId, blockId, locale?)` (optional) | `locks.acquire({ templateId, blockId, locale })` |
| `renewLock(templateId, blockId, locale?)` (optional) | `locks.renew({ templateId, blockId, locale })` |
| `releaseLock(templateId, blockId, locale?)` (optional) | `locks.release({ templateId, blockId, locale })` |
| A provider without the three lock methods | `locks: false`. `locks` is required on `CollaborationProvider`; the target type is `BlockLockTarget`. A provider still written with `acquireLock`, `renewLock` and `releaseLock`, or with no `locks`, makes `init()` reject at startup with `SdkError` `invalid_config` naming `locks`. |
| Refusal code `lock_held` | `block_locked`, from `applyOperations`, `CollaborationConflict` and the AI wire. A backend that sends `lock_held` sends `block_locked` instead. |
| Refusal code `locked_by_others` | `template_locked`, from the same places. |
| A rejected `join` left the connection state as it was | The editor sets the connection to `offline` before calling `onError` |
| `OperationBatch`, `RevisionedBatch` without a version | Stamp `schemaVersion` (use `CURRENT_SCHEMA_VERSION`) on every batch you create, and echo it unchanged on every `RevisionedBatch` you broadcast or serve for catch-up |
| `origin` only as `"ai"` | Required `origin`: `edit`, `undo`, `redo`, `ai` or `migration`. Set it on your own batches and echo the incoming one. |
| `applyOperations(content, ops)`, `applyOperations(content, ops, { locks, session })` | `applyOperations(content, ops, { schemaVersion, locks, session })` with the incoming batch's version, so older payloads migrate and newer ones are refused. The 0.x call still typechecks: without `schemaVersion`, the engine reads the batch as current and runs no version check. |

`applyOperations` and `invertOperations` migrate an older document before use. `applyOperations` returns content stamped with `CURRENT_SCHEMA_VERSION`. `invertOperations` returns an `Operation[]`; an inverse `setContent` in it carries a `schemaVersion` only when the original `setContent` did. An unversioned document whose `blocks` isn't an array is refused with `invalid_template`, including a new template stored as `{}`: store `{ schemaVersion, blocks: [], settings }` instead.

For an older batch, step 1 refuses, with `schema_version_unsupported`:

- **A table**, whichever field the patch names: an `updateBlock` that carries `set` (one with only `unset` or `expect` passes the version check and is then validated as usual), every `updateBlockLocale`, and a `removeLocale` guard that names the table.
- **A section's `hero` or a countdown's `backgroundColor`**: an `updateBlock` or `updateBlockLocale` whose `set`, `unset` or `expect` names that field, and a `removeLocale` guard whose layer does. A patch to the blocks' other fields passes the version check and is then validated as usual.
- **A wrapper's child**: any language path through the wrapper's `children` (an `updateBlockLocale` `text`, `set`, `unset` or `expect` key, or a `removeLocale` guard layer key that is `children` or starts with `children.`), whichever child or field it names. A field such as `fieldValues.children…` is not such a path.

Rebuild a refused patch from current content and resend it at the current version.

During a rolling deploy, a 0.x editor sends no `schemaVersion` and sends `origin` only as `"ai"`. `applyOperations` reads an absent or `undefined` `schemaVersion` as the current version, so a backend that passes `req.body.schemaVersion` through as it arrives applies a 0.x editor's table, hero or countdown patch as current. Until every editor runs 1.0, read the two fields like this:

```ts
const schemaVersion = req.body.schemaVersion ?? 0;
const origin = req.body.origin ?? 'edit';
```

Any other `schemaVersion` goes to `applyOperations` as it arrives, and the engine refuses one that isn't an integer from 0 to `CURRENT_SCHEMA_VERSION` with `schema_version_unsupported`. The `??` reads `null` as `0` too; no SDK editor sends `null`, so compare with `undefined` instead if you want the engine to refuse it.

Once every editor runs 1.0, refuse batches that miss either, as the [sample backend](/backend/collaboration#applying-a-batch) does. See [Operations](/api/operations).

## Stored templates

### `schemaVersion`

| 0.x | 1.0 |
|---|---|
| `TemplateContent` without a version | `TemplateContent.schemaVersion` is required. Add `schemaVersion: CURRENT_SCHEMA_VERSION` to content built by hand, or pass it through `migrateTemplate(content).content`. |
| `SavedBlock`, `SavedBlockInput` without a version | `schemaVersion` is required on both. A `SavedBlocksProvider` stores it from `create` and from an `update` patch that carries it, and returns it from `list` unchanged; an entry stored before 1.0 is returned with `schemaVersion: 0`, never `null`. See [Saved blocks](/backend/saved-blocks#schema-version). |
| The template JSON Schema had no version field | It requires `schemaVersion`. Run `templatical migrate <file> --write` or `migrateTemplate` over templates stored before 1.0 if you validate stored JSON against it. |

A template stored before 1.0 has no `schemaVersion` and reads as version 0. Every SDK entry point that loads content migrates it in memory, so it keeps loading, rendering and linting without a change on disk, and refuses content a newer SDK wrote with `TemplateSchemaVersionError` (`schema_version_unsupported`). `validateTemplate` checks the document as written and reports a newer version as a `schema.schemaVersion` issue instead of throwing. `templatical validate` migrates an older document in memory before it checks it, as the editor reads it, and reports the stored version in `data.migratedFrom`, valid or not; a newer or invalid `schemaVersion` is a structural issue. Only a document with a `blocks` array whose migration succeeds is read this way: one without the array, or one a migration step can't read (such as a table cell id that isn't a string), is checked as written, with no `migratedFrom` and no stderr note. A template migrated as the editor loads it opens with no unsaved changes (`isDirty()` is `false`), so it stays stored at its old version until the next save, unless collaboration sends the migration itself (see [Upgrade order](#upgrade-order)). See [Template versions](/api/template-versions).

### Rich table cells

A table cell's `content` is inline HTML instead of plain text, and `renderToMjml` no longer escapes it. Content you write by hand escapes `&`, `<` and `>` in cell text (`a &amp; b`). Schema step 1 escapes `&`, `<` and `>` in every cell of a template or saved block stored without `schemaVersion`, so it renders the same text as before. It keeps `data-merge-tag` and `data-logic-merge-tag` spans as written, because the 0.x renderer read them as tags too. A 0.x stack reading a migrated template shows that escaping as text, which is why the [upgrade order](#upgrade-order) starts with a backup.

Translation follows: `TRANSLATABLE_HTML_FIELDS` lists `table: ["rows.*.cells.*.content"]`, so `localeStrings`, Translate and `templatical strings` send a cell as `format: "html"`, like a paragraph. A `TranslationProvider` translates cells with HTML handling, and code that matched a path with `TRANSLATABLE_HTML_FIELDS[type].includes(path)` matches segment by segment instead, because `*` stands for a row or cell id.

In a table cell, a merge-tag or logic-tag value that contains `<` or `>` reaches the rendered HTML escaped, as in 0.x, so a send-time engine sees `&lt;` and `&gt;`: `{% if a < b %}` goes out as `{% if a &lt; b %}`. A value without them goes out raw, such as <code v-pre>{{ email }}</code> or <code v-pre>{{ x|default('y') }}</code>. Titles and paragraphs write every value raw.

### Renamed block fields

| 0.x | 1.0 |
|---|---|
| `SectionHero.verticalAlign: "middle"` (`HeroVerticalAlign` was `"top" \| "middle" \| "bottom"`) | `"center"`, matching `BackgroundPositionY`. The renderer still writes `vertical-align="middle"` on `mj-hero`. |
| `CountdownBlock.backgroundColor` | `CountdownBlock.digitBackgroundColor`, the background the countdown image draws behind the digits. `styles.backgroundColor` stays the block's own cell. A countdown image endpoint that reads the block's fields reads the new name. |
| `WrapperBlock.borderRadius: number` | `BorderRadiusValue`: a number for every corner, as before, or a radius per corner (`{ topLeft, topRight, bottomRight, bottomLeft }`), as `SectionWrapper.borderRadius` takes it. A stored number keeps its meaning. |

Schema step 1 rewrites the first two in every template and saved block stored without `schemaVersion`, language layers included, and every SDK entry point that loads content runs it, so stored templates keep rendering the same email. Only code that reads or writes these fields itself changes.

### Code that reads templates without the SDK {#code-that-reads-templates-without-the-sdk}

Migration runs inside SDK entry points only. Code that reads stored template JSON itself sees it as stored: a template saved before 1.0 in the 0.x shape, and one that 1.0 code saved in the 1.0 shape. That code includes a backend that renders, indexes or reports on templates, a countdown image endpoint that reads the block's fields, export and import scripts, and other services or repositories that share the store. Check it for these keys:

| Key | Stored before 1.0 | Saved by 1.0 |
|---|---|---|
| `schemaVersion` | absent (reads as 0) | `1` |
| A table cell's `content` | plain text, with merge-tag spans | inline HTML: `&`, `<` and `>` in the text are escaped, and `data-merge-tag` and `data-logic-merge-tag` spans stay as the 0.x renderer read them. |
| A section's `hero.verticalAlign` | `"middle"` | `"center"` |
| A countdown's background behind the digits | `backgroundColor` | `digitBackgroundColor` |
| A wrapper's `borderRadius` | a number | a number or `{ topLeft, topRight, bottomRight, bottomLeft }` |
| Colour fields | as written | as written until the field is edited, then canonical: lowercase `#rrggbb`, `rgba(r, g, b, a)` or `transparent`; `""` means unset |

Either read both shapes until every stored template is saved at the current version, or pass the JSON through `migrateTemplate(json).content` from `@templatical/types` before reading it. No migration rewrites colours, so normalise a colour before you compare it, whatever the template's `schemaVersion`. To rewrite stored files once, run `templatical migrate <file> --write`. The [Agent Skill](#upgrading-with-the-agent-skill) searches the codebase it runs in for these keys and asks which other services read your templates; it can't see code outside that codebase.

### Colour contract

| 0.x | 1.0 |
|---|---|
| Colours stored as written | Opaque colours are lowercase `#rrggbb`, partial alpha is `rgba(r, g, b, a)`, and `transparent` is its own value. Compare and persist the canonical form. |
| An unset colour field held whatever was written | Core omits an unset optional colour and stores an unset required one as `""`. Treat both as unset; use `"transparent"` to override inheritance. |

No migration step rewrites stored colours: the editor writes the canonical form when a field changes, and `structure.color-non-canonical` offers the fix.

## Check it

- **Typecheck and build** your app with its own scripts. A type error that names a symbol from this page marks a replacement still to make.
- **Validate a stored template** with the 1.0 CLI; exit `0` means it passes, and a note on stderr says when it's stored at an older `schemaVersion`:
  ```bash
  npx -y @templatical/template-tools@1 validate emails/welcome.json
  ```
- **Write it at the current version** only when something reads stored JSON without the SDK, after a backup and once no 0.x stack reads it:
  ```bash
  npx -y @templatical/template-tools@1 migrate emails/welcome.json --write
  ```
- `npm ls --all | grep @templatical/` lists one 1.x version for every Templatical package.
