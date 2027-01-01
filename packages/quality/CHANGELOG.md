# @templatical/quality

## 1.1.0

### Minor Changes

- 6bce2c0: "Learn more" in the Issues tab now opens help pages written for the person who edits the email. They cover every lint rule in plain English and German, with what the issue means, why it matters and how to fix it.

  `LintIssue.reference` points at those pages, `https://docs.templatical.com/help/<page>#<rule-id>` with a hyphen for the dot in the rule id, and at their `/de/` version when `messageLocale` is German. It used to point at the rule catalogs or at a third-party site such as w3.org. Code that compares `reference` with a fixed address needs the new one; `ruleId` is the stable way to recognise a rule.

### Patch Changes

- c3e79f9: Lint messages are easier to understand for the person who edits the email, in every bundled language. For example, "A link in this block has an empty or '#' href." is now "A link in this block leads nowhere." Field names, numbers and addresses stay in the text; HTML details such as the empty `href` are left out, and the rule id still identifies the problem. The messages also use the editor's own labels now, such as "Abschnitt" in German. Rule ids and severities are unchanged.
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

  - `EDITOR_VERSION` (`@templatical/template-tools/live`) is typed `string` instead of the literal of the current version. The value is unchanged. Code that assigned it to a literal type annotates `string` instead.
  - `editingInstructions` and `rewriteInstructions` (`@templatical/ai-kit/server`) and `AI_TEMPLATE_CHANGED_MESSAGE` (`@templatical/ai-kit/client`) are typed `string` instead of their text as a literal type. `FIX_RULE_GUIDANCE` keeps its rule-id keys; each value is typed `string`. The text is unchanged.
  - `CANIEMAIL_DATA_DATE` is removed from `@templatical/quality`, with no replacement. Callers that showed the compatibility data's date keep their own copy of it.

  A wording change in a prompt, a data refresh or a release no longer changes these packages' public types.

- 2edc56a: Breaking changes:

  - `BlockParent` exported from `@templatical/core` (`{ sectionId, column }`) → `ColumnParent` from `@templatical/core`, defined as `Extract<BlockParent, { sectionId: string }>`. `BlockParent` now has one meaning across the SDK: the operations type from `@templatical/types` (`null | { sectionId, column } | { wrapperId }`). `addBlock`, `moveBlock` and `findBlockLocation` take and return `ColumnParent`, with the same shape as before.
  - `useBlockActions().createAndAddBlock(type, sectionId?, column?)` → `createAndAddBlock(type, { parent?: { sectionId, column }, index? })` (`@templatical/core`). Omit `parent` for the top level and `index` to append. The object type is exported as `BlockPlacement`.
  - `useBlockActions().duplicateBlock(block, sectionId?, column?)` → `duplicateBlock(block, { parent?: { sectionId, column }, index? })` (`@templatical/core`). With no placement the copy still lands right after the source; `{ index }` alone places it at that index on the top level.
  - `useBlockActions({ addBlock })`: the callback returned `void`; it now must return `boolean` (`@templatical/core`), `true` when the block landed. Pass core's `editor.addBlock`, which returns it, or return its result from a wrapper. `createAndAddBlock` and `duplicateBlock` select the new block only on `true`, so a refused insert keeps the current selection.
  - `useEditor().addBlock` returns `boolean` instead of `void` (`@templatical/core`): `true` when the block landed, `false` when the insert was refused (a locked or missing section, a column out of range or not a whole number); a `slot` or `wrapper` block throws instead. Callers that ignore the result need no change; `HistoryInterceptorEditor.addBlock` has the same return type.
  - The `walkBlocks` visitor context's `columnIndex` → `column` (`@templatical/quality`), the same name as `BlockParent.column`. It is still `null` outside a section column.

- 2edc56a: Breaking changes:

  - `--json` output is now `{ ok, version: 1, data?, error? }` (read `data` for what the command printed before). `ok` is `true` exactly when the exit code is 0. `error` is `{ code, message }` with `usage` (exit 2), `missing_dependency` (exit 3), `invalid_input` (exit 1) or `internal` (exit 2), and it never appears beside `data`.
  - `validateTemplate(content, definitions)` → `validateTemplate(content, { definitions })`.
  - `ValidationResult.errors: string[]` → `issues: ValidationIssue[]`. `valid` is false when any issue has severity `error`.
  - `import --out name` → `import --out .templatical/name.json`. `--out` is a path relative to `--cwd` or absolute for every command. The default without `--out` stays `.templatical/<input basename>.json`.
  - An empty operand on a flag that takes a value (`--out=`, `--out ""`, and the same form for every other value flag) is a usage error (exit 2, `error.code` `usage`), the same as omitting the operand.
  - `import --json` counts → `data.report` is the full `ImportReport` (`entries`, `warnings`, `summary`), plus `data.format`, `data.file` and `data.customFonts`.
  - `validate --json` `{ valid, errors, issues }` → `data` `{ valid, issues }` with structural and lint issues in one list.
  - `localization.merge-tags-differ` severity `warning` → `error`. `validate` no longer special-cases that rule id; exit 1 follows from error-severity issues only.
  - Custom-block ajv issues `ruleId: "schema"` → `schema.<keyword>` (`schema.type`, `schema.required`, …). Hand-written `dataSource` issues stay `ruleId: "schema"`.

- 2edc56a: Breaking changes:

  - Colour writers store opaque values as lowercase `#rrggbb` and partial alpha as `rgba(r, g, b, a)`. Compare or persist the canonical form instead of the source spelling.
  - Core editor updates omit an unset optional colour field and store an unset required colour as `""`; treat both as unset and use `"transparent"` to override inheritance.
  - Importers store recognized colours in canonical form: for example, `red` becomes `#ff0000`, `chartreuse` becomes `#7fff00`, and uppercase hex becomes lowercase. The MJML importer now retains partial alpha as `rgba()`. Update comparisons against imported colour strings.
  - Easy Email Pro preserves an explicit alpha-zero button fill or divider colour as `"transparent"` instead of using a factory colour. Treat it as transparent in imported templates.
  - Importers treat an alpha that rounds to zero at three decimals as transparent. Button fills store `"transparent"`. An undrawn divider (alpha that rounds to 0, a `none` or `hidden` style, or zero width) now imports as a `SpacerBlock` whose height is its vertical padding plus any transparent border width, reported `converted`; at 0px it produces no block and is `skipped`, except in Stripo, whose `es-spacer` keeps its 24px default when no height, padding or border width can be read. Callers match on `SpacerBlock`, not `DividerBlock`.
  - Quality checks `rgb()` and named colours for contrast and adds `structure.color-invalid`, `structure.color-non-canonical`, and `structure.color-alpha`. Review lint severities and apply the canonical spelling fix where appropriate.
  - `@templatical/template-tools`' `runQualityLint` and the CLI's `validate` report the same three rules. A stored colour that isn't canonical now adds a `structure.color-non-canonical` issue to `validate` output; `structure.color-non-canonical` is info and `structure.color-invalid` a warning, so neither changes the exit code. There is no replacement for the old output: treat the new issues like any other lint result, or store canonical colours. A library caller can apply the fix each `color-non-canonical` issue carries; the CLI applies nothing, so edit the stored colour to the canonical spelling that `validate --json` reports in the issue's `fix.description`.
  - `LintPatchContext` gains a required `getBlock`; callers that apply fixes themselves supply it by returning the block with that id from their current content, as the linted language shows it: `resolveLocale(content, contentLocale)` when `lintTemplate` ran with a `contentLocale`. Returning the default-language block makes a fix write default-language text over a translation. The writers must write the same language: for a non-default language, apply fixes through core's `useEditor` after `setActiveLocale(contentLocale)`.

- 2edc56a: Breaking changes:

  - `useEditor().removeBlock(blockId)` → `useEditor().deleteBlock(blockId)` (`@templatical/core`). The `removeBlock` option of `useBlockActions` and the `removeBlock` member of `HistoryInterceptorEditor` are `deleteBlock` too.
  - `useComments().remove(commentId)` → `useComments().delete(commentId)` (`@templatical/core`). `delete` is a reserved word: destructure it as `const { delete: deleteComment } = useComments(options)`.
  - `useSavedBlocks().remove(id)` → `useSavedBlocks().delete(id)` (`@templatical/core`), destructured the same way.
  - `LintPatchContext.removeBlock` → `LintPatchContext.deleteBlock` (`@templatical/quality`). A headless caller that builds a `LintPatchContext` renames the key.

  Every removal in the SDK is now called delete, matching `useBlockActions().deleteBlock`, the providers' `delete` methods and the `deleteBlock` operation.

- 2edc56a: Breaking changes:

  - `LintOptions.accessibility` → `LintOptions.a11y`; `AccessibilityLintOptions` → `A11yLintOptions`.
  - `LintOptions.links` → `LintOptions.link`; `LinksLintOptions` → `LinkLintOptions`.
  - `LintOptions.compatibility` → `LintOptions.compat`; `CompatibilityLintOptions` → `CompatLintOptions`.
  - Per-category `<category>.rules` → top-level `LintOptions.rules`, keyed by the exported `RuleId` union. The `runQualityLint` options contract in `@templatical/template-tools` takes this same replacement.
  - `LintOptions.locale` → `LintOptions.messageLocale`; `contentLocale` still selects the content language.
  - `lintHtmlFragment` options: `HtmlFragmentOptions.compatibility` → `compat`, `HtmlFragmentOptions.locale` → `messageLocale`, and severity overrides go in its `rules` map.
  - `LintIssue` now requires `category: LintCategory`, where `LintCategory` is the exported union of the six rule prefixes.
  - Editor `init({ lint: { disabled: true } })` → `init({ lint: false })`. Use the exported `EditorLintOptions` for editor lint configuration; it omits the fields the editor sets itself: `messageLocale` comes from `init({ uiLocale })`, `contentLocale` from the active template language, `customBlocks` from `init({ customBlocks })` and `mergeTagSyntax` from `init({ mergeTags: { syntax } })`. Headless `LintOptions.disabled` remains available.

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

  - `TRANSLATABLE_HTML_FIELDS` gains `table: ["rows.*.cells.*.content"]`, so `localeStrings`, `applyLocaleStrings`, Translate and `templatical strings` treat a table cell's `content` as `format: "html"`, as they do a paragraph's. Since 1.0 a cell holds inline HTML: an export now keeps its markup and masks a merge-tag chip as one `<x id="n"/>` placeholder, and `strings import` checks a cell translation with the rich-text safety rules instead of the text rules. A `TranslationProvider` receives table cells as `html` fields: send them with HTML handling (`tag_handling=html` for DeepL).
  - The patterns carry element ids (`*`), so matching a concrete path with `TRANSLATABLE_HTML_FIELDS[type].includes(path)` misses every table cell. Match segment by segment, `*` standing for one segment, as `TRANSLATABLE_FIELDS` is matched.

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

- @templatical/types@0.67.8

## 0.67.7

### Patch Changes

- @templatical/types@0.67.7

## 0.67.6

### Patch Changes

- @templatical/types@0.67.6

## 0.67.5

### Patch Changes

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

- dd1621c: Fix `@templatical/quality` defects found in a full review of the package:

  - `img-alt-is-filename` no longer reads descriptive alt text that starts with "Screenshot of" or "Untitled" as a file name.
  - `img-linked-no-context` normalizes alt text to NFC before splitting it, so decomposed accents and `İ` no longer cause false positives.
  - `text-justified` detects `text-align: justify !important`.
  - `link-text-domain-mismatch` no longer reads product or file names such as `Node.js` or `report.pdf` as a domain.
  - `url-shortener` normalizes custom `shortenerHosts` entries (case and a leading `www.`).
  - `malformed-mailto` decodes percent-escapes before checking and accepts a merge-tag recipient such as `{{ email }}`; a bad escape is malformed.
  - `unsupported-protocol` no longer reports `localhost:3000/path`, `example.com:8080` or a Windows drive path as a scheme.
  - `malformed-tel` reports a `tel:` URI with no digit (`tel:+`).
  - Every message registry falls back to English for an inherited key such as `constructor`.
  - The alt-text length suggestion says "at most" in German, Polish and Turkish, matching the rule's inclusive limit.
  - The compatibility client-list summary uses the full locale for list formatting and each locale's own "more" text.

- Updated dependencies [a9a0166]
- Updated dependencies [7f72b89]
  - @templatical/types@0.64.1

## 0.64.0

### Minor Changes

- c81a556: Breaking changes:

  - In `@templatical/quality`, the `message` of `structure.duplicate-block-id` in `getStructureMessages`/`StructureMessageMap` and `deliverability.low-text` in `getDeliverabilityMessages`/`DeliverabilityMessageMap` changes from `string` to `PluralString`. Read the text through `formatStructureMessage(locale, ruleId, params)` or `formatDeliverabilityMessage(locale, ruleId, params)`, which return strings, or pass the entry to `plural()` from `@templatical/types`.

  `init({ locale })` accepts `pl`, `ro`, `ru` and `tr` (Polish, Romanian, Russian, Turkish), which fell back to English before. The editor, the media library and `@templatical/quality`'s issue messages and vague-text dictionaries ship all four. The new translations are machine-drafted and reviewed; native-speaker corrections are welcome.

  Counted strings in every locale follow that language's plural rules. The selection bar reads "1 block selected" / "2 blocks selected" instead of "2 block(s) selected", media usage reads "Used in 2 templates", French shows "0 réponse" for a thread with no replies, and German shows "vor 1 Tag".

  `@templatical/types` exports `PluralString` (`{ one, few?, many?, other }`) and `plural(entry, count, locale, params?)`, which picks a form with `Intl.PluralRules` and falls back to `other`.

### Patch Changes

- Updated dependencies [c81a556]
- Updated dependencies [842268a]
  - @templatical/types@0.64.0

## 0.63.5

### Patch Changes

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

- @templatical/types@0.60.4

## 0.60.3

### Patch Changes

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

### Patch Changes

- @templatical/types@0.58.0

## 0.57.2

### Patch Changes

- Updated dependencies [27eb4be]
  - @templatical/types@0.57.2

## 0.57.1

### Patch Changes

- Updated dependencies [36bc74f]
- Updated dependencies [c05e2a8]
  - @templatical/types@0.57.1

## 0.57.0

### Patch Changes

- 418a249: `link.localhost-or-staging` matches `links.nonProductionHosts` globs in linear time, so a very long URL host no longer stalls the linter, and compatibility rules group CSS declarations and clients without copying arrays. The Easy Email Pro importer decodes HTML entities by looking at most six characters ahead of each `&`.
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

### Patch Changes

- 9151730: Built-in merge-tag scanning, merge-tag span handling, and CSS rule parsing complete in linear time on malformed template input. Pixel value parsers reject long invalid whitespace suffixes without super-linear backtracking.
  The types package exports `scanSyntaxMatches`, `scanCombinedSyntaxMatches`, and `SyntaxMatch`.
- 6cc3685: Lint auto-fixes now rewrite single-quoted attributes without adding attributes. Double-quoted values are copied as written, including entities, and a rewritten anchor tag is lowercase. Link and alignment fixes skip markup inside comments, link fixes use the same attribute decoding and HTML whitespace rules as detection, and alignment fixes split declarations on decoded CSS characters, so `&#59;` separates declarations, and keep the character references in the declarations they keep.
- Updated dependencies [200ab00]
- Updated dependencies [9151730]
- Updated dependencies [e784e63]
  - @templatical/types@0.55.0

## 0.54.2

### Patch Changes

- Updated dependencies [a72fbd8]
  - @templatical/types@0.54.2

## 0.54.1

### Patch Changes

- @templatical/types@0.54.1

## 0.54.0

### Patch Changes

- @templatical/types@0.54.0

## 0.53.0

### Minor Changes

- cef9348: Localization checks for language versions

  `contentLocale` lints a translated language version, and `localization.untranslated`, `localization.stale` and `localization.merge-tags-differ` report missing text, outdated `sourceHash` values and changed merge tags. `lintTemplate` includes the `localization` category; pass `customBlocks` to check custom `text` and `textarea` translations.

  Additive and opt-in: existing templates need no migration. Keep every `@templatical/*` package on the same version. See [the `localization` options](https://docs.templatical.com/quality/options#localization).

### Patch Changes

- Updated dependencies [cef9348]
  - @templatical/types@0.53.0

## 0.52.1

### Patch Changes

- Updated dependencies [2da7d6a]
  - @templatical/types@0.52.1

## 0.52.0

### Patch Changes

- 72d142d: The editor sanitizes live rich-text HTML, custom-block canvas HTML, and inline SVG icons with DOMPurify. Custom-block export HTML is unchanged. URL attribute checks use a shared scheme policy from `@templatical/types`; the link dialog and `@templatical/quality` use the same scheme parsing. Unsupported DOM environments display escaped text.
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

### Minor Changes

- 051113f: Add default-on compatibility lint for authored pass-through HTML and CSS, using a pinned caniemail snapshot, plus an explicit compiled-HTML Gmail size check. Agents and headless callers receive a concrete `suggestion` and `reference` on every issue, with affected clients and an excerpt when available. The editor shows suggestions and source links, and offers an on-demand Check size action when its render provider can compile without saving. `templatical validate --html` reports `htmlBytes` and a clipping warning.

  Breaking changes: `LintIssue.suggestion` and `.reference` are required; existing `message` text is shortened to the problem, with the action in `suggestion`. Message maps and formatter results now contain `{ message, suggestion }` objects. Compatibility is on by default, so four category keys set to `false` no longer disable all linting; set the fifth `compatibility: false` too. Custom-block client-fact IDs move from `safety.*` to `compat.*`, and `CustomBlockIssueSeverity` now includes `info`.

- 2db2846: `lintTemplate` now runs the `deliverability` category by default. Agents can use `lintDeliverability`, `DELIVERABILITY_RULES`, localized messages, `DEFAULT_SHORTENER_HOSTS`, and `DEFAULT_DELIVERABILITY_THRESHOLDS` directly. The category flags `deliverability.link-text-domain-mismatch` (`warning`), `deliverability.url-shortener` (`warning`), `deliverability.ip-address-url` (`warning`), and `deliverability.low-text` (`info`). Each rule reports a JSON-detectable content cue; none auto-fixes or scores a template.

  These rules flag content patterns that spam filters and mailbox-provider guidelines name. They don't predict inbox placement: sender reputation, authentication and recipient engagement decide that.

  Configuration using `{ accessibility: false, structure: false, links: false }` no longer disables linting because deliverability still runs. Add `deliverability: false` or use `disabled: true`. Likewise, `{ structure: false, links: false }` now runs accessibility and deliverability; add `deliverability: false` to keep accessibility only.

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

- Updated dependencies [10ca348]
- Updated dependencies [d329c13]
- Updated dependencies [d6641bc]
  - @templatical/types@0.48.0

## 0.47.0

### Minor Changes

- 2797f5e: Sections and wrapper bands take a background image

  There was no way to put an image behind content — a hero banner or a textured band needed an HTML block, and HTML blocks render inside `mj-text`, where a background can't reach the section.

  `SectionBlock`, `SectionWrapper` and the layout `WrapperBlock` gain an optional `backgroundImage: BackgroundImage` — `{ url, size, position: { x, y }, repeat }`, with `size` one of `"cover"`, `"contain"` or `"auto"` and `position` a 9-point grid. It renders as MJML's `background-url`, `background-size`, `background-position` and `background-repeat` on the `mj-section` / `mj-wrapper`, which includes MJML's VML fallback for Outlook on Windows. The element's `backgroundColor` stays its fallback colour. Templates without an image render exactly as before.

  The editor's Background panel gets an image control for sections, and the section wrapper settings get one for the band: a URL (merge tags, the media browser and drag-and-drop upload all work, as for image blocks), then Fill / Fit / Original, a position grid and a repeat toggle. The canvas paints the image through `resolveImageUrl` like image blocks do, and the dark-mode preview leaves it un-inverted, as it does images.

  `createBackgroundImage()`, `resolveBackgroundImage()` and `encodeCssUrl()` are exported from `@templatical/types`, so the canvas and the renderer resolve images identically. `encodeCssUrl` percent-encodes the characters that could end a quoted CSS `url()`, because MJML pastes the URL verbatim into inline CSS.

  `lintStructure` gains two warnings for Outlook on Windows: `structure.wrapper-color-over-background-image` (a wrapper colour paints over the section's image there) and `structure.nested-background-image` (an image on both the wrapper and its section breaks the layout there).

  Outlook on Windows tiles an image at its original size (`auto`) from the top center, whatever the position and repeat settings.

### Patch Changes

- Updated dependencies [fb6c024]
- Updated dependencies [f8018d8]
- Updated dependencies [2797f5e]
- Updated dependencies [7afcadf]
- Updated dependencies [4d0870d]
  - @templatical/types@0.47.0

## 0.46.0

### Minor Changes

- 1045b2c: New `link.relative-url` rule (warning). It flags a link whose URL starts with `/`, `./`, `../` or `?`, or is protocol-relative (`//host`). A sent email has no page address to resolve such a URL against, so the link breaks in the inbox. Only these path-shaped prefixes count, so a URL that opens with a merge tag (`{{ unsubscribe_url }}`) is never flagged. Lower it, raise it or turn it off through `links.rules`.

### Patch Changes

- Updated dependencies [9d97f4d]
- Updated dependencies [c395ecf]
- Updated dependencies [f24888a]
  - @templatical/types@0.46.0

## 0.45.0

### Patch Changes

- Updated dependencies [347c2b0]
  - @templatical/types@0.45.0

## 0.44.3

### Patch Changes

- @templatical/types@0.44.3

## 0.44.2

### Patch Changes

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

### Patch Changes

- Updated dependencies [be4ac17]
  - @templatical/types@0.43.0

## 0.42.1

### Patch Changes

- @templatical/types@0.42.1

## 0.42.0

### Patch Changes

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

- @templatical/types@0.27.2

## 0.27.1

### Patch Changes

- Updated dependencies [18f6b38]
  - @templatical/types@0.27.1

## 0.27.0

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

- Updated dependencies [4b976a8]
  - @templatical/types@0.26.2

## 0.26.1

### Patch Changes

- Updated dependencies [a95274c]
  - @templatical/types@0.26.1

## 0.26.0

### Patch Changes

- Updated dependencies [753262e]
  - @templatical/types@0.26.0

## 0.25.2

### Patch Changes

- @templatical/types@0.25.2

## 0.25.1

### Patch Changes

- dda6373: Add `a11y.text-justified` — flags justified body copy in paragraph blocks

  Justified text stretches word spacing to reach both margins, opening uneven "rivers" of white space that are hardest to track for dyslexic and low-vision readers; email clients justify without hyphenation, so the gaps get wider still. WCAG 2.1 SC 1.4.8 requires that text not be justified.

  Companion to the paragraph toolbar's new **Justify** button in `@templatical/editor` — the editor offers the alignment, the linter advises against it, and consumers who want it can silence the rule with `accessibility: { rules: { "a11y.text-justified": "off" } }`.

  Default severity is `warning`, and the rule ships an auto-fix. The fix **removes** the `text-align` declaration rather than forcing `left`, so the paragraph inherits the document default — which is also the correct result for right-to-left content. Sibling declarations in the same `style` attribute (a `line-height` from the editor's line-height control, for example) are preserved.

  Only paragraph blocks are checked. Every other block stores alignment as a typed field whose union excludes `justify`, so no other block can express it.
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

- @templatical/types@0.17.1

## 0.17.0

### Patch Changes

- @templatical/types@0.17.0

## 0.16.5

### Patch Changes

- @templatical/types@0.16.5

## 0.16.4

### Patch Changes

- Updated dependencies [1801876]
  - @templatical/types@0.16.4

## 0.16.3

### Patch Changes

- @templatical/types@0.16.3

## 0.16.2

### Patch Changes

- @templatical/types@0.16.2

## 0.16.1

### Patch Changes

- @templatical/types@0.16.1

## 0.16.0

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

### Patch Changes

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

### Patch Changes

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

- Updated dependencies [2ed1b80]
  - @templatical/types@0.10.1

## 0.10.0

### Minor Changes

- f51fc5b: Add a single `lintTemplate(content, options?)` entry point that runs every linter — accessibility, structure, and links — and returns the merged issue list. Prefer it over calling `lintAccessibility` / `lintStructure` / `lintLinks` individually: new linter categories are picked up automatically by every consumer that funnels through it.

  The editor's live linter (`useTemplateLint`) now calls `lintTemplate` internally; behavior is unchanged. The individual linter exports remain available.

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

- d835948: Add `a11y.link-nested-anchor` rule and embrace HTML5-spec anchor parsing.

  **New rule**
  - `a11y.link-nested-anchor` (default severity `error`) flags templates that contain an `<a>` opened inside another open `<a>`. Nested anchors are invalid HTML and email clients render them inconsistently — some flatten, some strip the inner anchor, some break the click target.
  - Detection inspects the raw HTML on `Paragraph` and `Title` blocks via a new exported helper `hasNestedAnchors(html)`, which tokenizes anchor open/close tags and ignores anchor-like text inside HTML comments.
  - Opt out per-template via `lintAccessibility(content, { accessibility: { rules: { "a11y.link-nested-anchor": "off" } } })`, or downgrade with `"warning"` / `"info"`.

  **Behavior change in `extractAnchors`**

  `htmlparser2` 12 (bumped from 9) emits an implicit `</a>` when a second `<a>` opens, matching the HTML5 spec. `extractAnchors` now returns nested anchors as flat siblings rather than merging the outer anchor's surrounding text. For input `'<a href="/outer">prefix <a href="/inner">inner</a> suffix</a>'`:

  ```diff
  - outer.text === "prefix inner suffix"
  + outer.text === "prefix"
  + inner.text === "inner"   // unchanged
  ```

  Text that appears after the inner anchor's close and before the outer's stray `</a>` is outside any open anchor in the spec parse and is not attributed to either. Consumers calling `extractAnchors` directly should check whether their callers relied on the old merged-text behavior; the structural concern (nested-anchor markup) is now captured by `a11y.link-nested-anchor`.

  **New exports**
  - `hasNestedAnchors(html: string): boolean`
  - @templatical/types@0.8.2

## 0.8.1

### Patch Changes

- 75bfd29: Reshape `LintOptions` around per-tool config namespaces. Each linter's severity overrides and tool-specific knobs now live under its own key, and each linter can be disabled individually.

  **`@templatical/quality`**
  - `LintOptions.rules` and `LintOptions.thresholds` moved into their owning linter namespace: `accessibility.rules`, `accessibility.thresholds`, `structure.rules`, `links.rules`. `LintOptions.links` keeps `nonProductionHosts` but now also accepts `links.rules`.
  - Each tool key (`accessibility`, `structure`, `links`) accepts `false` to disable that linter entirely without enumerating its rules — e.g. `lintLinks(content, { links: false })` returns `[]`.
  - New `isLintFullyDisabled(options)` helper returns `true` when no linter would run — either `disabled: true` or all three tool keys set to `false`. The editor uses this gate to skip lazy-loading the package, hide the Issues sidebar tab, and suppress canvas badges. Headless consumers can use it to short-circuit before any linter call.
  - New exported option types: `AccessibilityLintOptions`, `StructureLintOptions`, `LinksLintOptions`, `RuleOverrides`. The old `LintLinksOptions` type is removed (replaced by `LinksLintOptions`).
  - Severity override keys still use the full prefixed rule ID (`a11y.*`, `structure.*`, `link.*`) — the same ID emitted on `LintIssue.ruleId`, so values copied from an issue paste straight into config.

  ```diff
  - lintAccessibility(content, {
  -   rules: { "a11y.img-missing-alt": "warning" },
  -   thresholds: { minFontSize: 16 },
  - });
  + lintAccessibility(content, {
  +   accessibility: {
  +     rules: { "a11y.img-missing-alt": "warning" },
  +     thresholds: { minFontSize: 16 },
  +   },
  + });

  - lintLinks(content, {
  -   rules: { "link.localhost-or-staging": "error" },
  -   links: { nonProductionHosts: ["*.preview.*"] },
  - });
  + lintLinks(content, {
  +   links: {
  +     rules: { "link.localhost-or-staging": "error" },
  +     nonProductionHosts: ["*.preview.*"],
  +   },
  + });
  ```

  **`@templatical/editor`**
  - `init({ lint })` and `initCloud({ lint })` consume the new shape verbatim. When every per-tool key is set to `false` the editor behaves as if `lint.disabled === true`: no chunk download for `@templatical/quality`, no Issues sidebar tab, no inline canvas badges.
  - `useTemplateLint` re-exports the new `isLintFullyDisabled` helper.
  - @templatical/types@0.8.1

## 0.8.0

### Minor Changes

- 6705a64: Add `lintStructure` + `lintLinks` and reshape the quality package around a shared linting surface.

  **`@templatical/quality`**
  - New `lintStructure(content, options?)` linter — 5 rules: `structure.duplicate-block-id`, `structure.section-column-mismatch`, `structure.nested-section`, `structure.empty-section` (auto-fix removes the section), `structure.empty-column`.
  - New `lintLinks(content, options?)` linter — 5 rules covering URL hygiene across every URL-bearing field in the template (anchors in rich text + `button.url`, `image.linkUrl`, `video.url`, `menu.items[].url`, `social.icons[].url`):
    - `link.javascript-protocol` (error) — flags `javascript:` hrefs that the render-time sanitizer would silently strip.
    - `link.unsupported-protocol` (warning) — flags explicit schemes outside `http`, `https`, `mailto`, `tel`, `sms`.
    - `link.malformed-mailto` (warning) — sanity-checks `mailto:` recipient + domain shape.
    - `link.malformed-tel` (warning) — rejects letters in `tel:` URIs.
    - `link.localhost-or-staging` (warning) — flags URL hosts matching `options.links.nonProductionHosts` (default catches `localhost`, `127.0.0.1`, `0.0.0.0`, `*.local`, `*.staging.*`, `*.dev.*`).
  - New `walkUrls(content) → UrlOccurrence[]` helper for headless callers building URL-scoped rules.
  - `LintOptions` gains `links?: { nonProductionHosts?: string[] }` for `link.localhost-or-staging` configuration. `DEFAULT_NON_PRODUCTION_HOSTS` is exported as the baseline.
  - Rule IDs are now namespaced. Every accessibility rule is prefixed with `a11y.` (e.g. `img-missing-alt` → `a11y.img-missing-alt`); structure rules use `structure.`; link rules use `link.`. Severity overrides and message-map keys must use the prefixed form.
  - Type names renamed for cross-linter reuse: `A11yIssue` → `LintIssue`, `A11yOptions` → `LintOptions`, `A11yPatch` → `LintPatch`, `A11yPatchContext` → `LintPatchContext` (now also exposes `removeBlock`), `A11yThresholds` → `LintThresholds`, `DEFAULT_THRESHOLDS` → `DEFAULT_A11Y_THRESHOLDS`. The `RULES` export is now `ACCESSIBILITY_RULES`; new `STRUCTURE_RULES` and `LINK_RULES` exports sit alongside it.
  - New exports: `lintStructure`, `STRUCTURE_RULES`, `formatStructureMessage`, `getStructureMessages`, `SUPPORTED_STRUCTURE_MESSAGE_LOCALES`, `StructureMessageMap`, `StructureRuleMessageId`, `lintLinks`, `LINK_RULES`, `walkUrls`, `UrlOccurrence`, `UrlSource`, `formatLinkMessage`, `getLinkMessages`, `SUPPORTED_LINK_MESSAGE_LOCALES`, `LinkMessageMap`, `LinkRuleMessageId`, `LintLinksOptions`, `ResolvedLinksOptions`, `DEFAULT_NON_PRODUCTION_HOSTS`.

  **`@templatical/editor`**
  - `init({ accessibility })` is renamed to `init({ lint })` — the same option object now drives every linter exported by `@templatical/quality` (accessibility + structure + links).
  - Sidebar tab renamed from "Accessibility" to "Issues" and now shows all three linter families. The composable is `useTemplateLint` (was `useAccessibilityLint`); the inject key is `TEMPLATE_LINT_KEY`; the components are `IssuesPanel.vue` and `BlockIssueBadge.vue`.
  - Section toolbar now rebalances `children` when the columns layout changes (1↔2↔3 / 1-2 / 2-1) — grows pad with empty columns, shrinks merge trailing columns into the last kept column so blocks are never silently dropped. Eliminates the `structure.section-column-mismatch` error that previously fired on every layout change.
  - Editor button reset (`.tpl button { background: none }`) now wrapped in `:where()` so its specificity drops to (0,0,1) and per-button utility classes (e.g. `tpl:bg-[var(--tpl-primary)]`) win. Fixes the Fix-button-renders-transparent bug introduced by the canvas reset; affects every primary-bg button in the editor.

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

- @templatical/types@0.6.2

## 0.6.1

### Patch Changes

- b79c7cd: Fix four bugs in `@templatical/quality`:
  - **`text-all-caps` now flags non-Latin scripts.** The previous Latin-only character class silently passed all-caps Cyrillic, Greek, Vietnamese, and other non-Latin scripts. The rule now uses the Unicode `\p{L}` class with locale-aware case comparison, so `СКИДКА ПЯТЬДЕСЯТ ПРОЦЕНТОВ…` and `ΜΕΓΑΛΗ ΠΡΟΣΦΟΡΑ…` are reported just like English shouty caps.
  - **`img-linked-no-context` is now locale-aware.** Action-verb hints were hardcoded English, which produced false positives on every German / French / Portuguese alt text. The hints have moved into the dictionary registry as a new `linkedImageActionHints` field, with the same cross-locale union semantics as `vagueLinkText` and `vagueButtonLabels`. Locale contributors should add their language's action verbs (single tokens, e.g. `"kaufen"`, `"compre"`) when adding a new dictionary file.
  - **`link-target-blank-no-rel` auto-fix.** The fix performed a raw substring `String.replace` against the attribute string, so an earlier attribute whose value happened to contain `rel="…"` (e.g. `data-x='rel="external"'`) could be corrupted instead of the real `rel`. The fix now splices by the attribute's parsed start offset.
  - **`extractAnchors` (public utility).** When a nested `<a>` opened (invalid but parsed permissively), the outer anchor's accumulated prefix text was wiped. Each open anchor now owns its own buffer; nested anchors no longer truncate ancestors.

  The `Dictionary` type exported from `@templatical/quality` gains a required `linkedImageActionHints: string[]` field. Downstream contributors maintaining a custom `dictionaries/<locale>.ts` will see a `typeof en` typecheck error until they add the field — see the updated [Contributing locales](https://docs.templatical.com/quality/accessibility/contributing-locales) guide.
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
