# @templatical/template-tools

## 1.1.0

### Patch Changes

- Updated dependencies [6bce2c0]
- Updated dependencies [c3e79f9]
- Updated dependencies [7f7dde9]
  - @templatical/quality@1.1.0
  - @templatical/types@1.1.0
  - @templatical/import-beefree@1.1.0
  - @templatical/import-chamaileon@1.1.0
  - @templatical/import-easy-email-pro@1.1.0
  - @templatical/import-html@1.1.0
  - @templatical/import-mjml@1.1.0
  - @templatical/import-stripo@1.1.0
  - @templatical/import-topol@1.1.0
  - @templatical/import-unlayer@1.1.0
  - @templatical/renderer@1.1.0

## 1.0.3

### Patch Changes

- @templatical/import-beefree@1.0.3
  - @templatical/import-chamaileon@1.0.3
  - @templatical/import-easy-email-pro@1.0.3
  - @templatical/import-html@1.0.3
  - @templatical/import-mjml@1.0.3
  - @templatical/import-stripo@1.0.3
  - @templatical/import-topol@1.0.3
  - @templatical/import-unlayer@1.0.3
  - @templatical/quality@1.0.3
  - @templatical/renderer@1.0.3
  - @templatical/types@1.0.3

## 1.0.2

### Patch Changes

- @templatical/import-beefree@1.0.2
  - @templatical/import-chamaileon@1.0.2
  - @templatical/import-easy-email-pro@1.0.2
  - @templatical/import-html@1.0.2
  - @templatical/import-mjml@1.0.2
  - @templatical/import-stripo@1.0.2
  - @templatical/import-topol@1.0.2
  - @templatical/import-unlayer@1.0.2
  - @templatical/quality@1.0.2
  - @templatical/renderer@1.0.2
  - @templatical/types@1.0.2

## 1.0.1

### Patch Changes

- @templatical/import-beefree@1.0.1
  - @templatical/import-chamaileon@1.0.1
  - @templatical/import-easy-email-pro@1.0.1
  - @templatical/import-html@1.0.1
  - @templatical/import-mjml@1.0.1
  - @templatical/import-stripo@1.0.1
  - @templatical/import-topol@1.0.1
  - @templatical/import-unlayer@1.0.1
  - @templatical/quality@1.0.1
  - @templatical/renderer@1.0.1
  - @templatical/types@1.0.1

## 1.0.0

### Major Changes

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

  - `CollaborationProvider.acquireLock?(target)` → `CollaborationProvider.locks.acquire(target)`; the argument (`{ templateId, blockId, locale? }`, now exported as `BlockLockTarget`) and the `Promise<BlockLock>` result are unchanged.
  - `CollaborationProvider.renewLock?(target)` → `CollaborationProvider.locks.renew(target)`; argument and `Promise<BlockLock>` result unchanged.
  - `CollaborationProvider.releaseLock?(target)` → `CollaborationProvider.locks.release(target)`; argument and `Promise<void>` result unchanged.
  - A provider without the three lock methods → `locks: false`. `locks` is required (`false | CollaborationLocks`): the editor never acquires a lock itself, as when the methods were absent; locks other sessions report through `join()` or `onLock` still keep their blocks from being selected.
  - A provider with no `locks`, or a `locks` object missing `acquire`, `renew` or `release` as a function, now throws `SdkError` `invalid_config` naming `locks` or the missing method: `init()` rejects and core's `useCollaboration` throws at setup. A provider still written with `acquireLock` / `renewLock` / `releaseLock` hits this; move the three methods into `locks`.
  - Refusal code `lock_held` → `block_locked`, in `OperationErrorCode`, `CollaborationConflictCode`, `SdkErrorCode`, `applyOperations` refusals, core's refusal handling, and ai-kit's `AiWireErrorCode` and `AI_ERROR_STATUS` (still 409). A backend that sends `lock_held` from `locks.acquire` or `submit` sends `block_locked`.
  - Refusal code `locked_by_others` → `template_locked`, in the same places (still 409).

  Collaboration block locks move into one required `locks` member, and the two lock refusal codes are renamed.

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

  - `CountdownBlock.backgroundColor` → `CountdownBlock.digitBackgroundColor`: the background the countdown image draws behind the digits. `styles.backgroundColor` stays the block's own cell. `COUNTDOWN_BLOCK_DEFAULTS.digitBackgroundColor` is `"#ffffff"`, and a countdown image endpoint that reads the block's fields (for example from the query string `imageUrl` builds) reads `digitBackgroundColor`.
  - Stored templates and saved blocks migrate automatically: schema step 1 renames the field, language-layer overrides included, in every SDK entry point that loads content. Only code that reads or writes the field itself changes.
  - During a rolling deploy, a 1.0 backend refuses an older batch's patch that names a countdown's `backgroundColor`, and every language path through a wrapper's `children`, with `schema_version_unsupported`. Rebuild a refused patch from current content and resend it with `schemaVersion: CURRENT_SCHEMA_VERSION`. Other countdown patches from a 0.x editor pass the version check and are then validated as usual.

- 2edc56a: Breaking changes:

  - Error code `ai_output_invalid` → `invalid_ai_output`, in `SdkErrorCode`, `AiErrorCode`, `AI_ERROR_STATUS` (still 422) and `AI_ERROR_MESSAGES`. A backend sends `code: "invalid_ai_output"`, and code that compares `error.code` compares against the new string.
  - `OperationError` extends `SdkError` instead of `Error`, so `error instanceof SdkError` also catches the operations engine's refusals. `code` stays typed `OperationErrorCode`, and `opIndex` and `blockId` are unchanged; `statusCode` is `undefined`. Code that checks `instanceof SdkError` before `instanceof OperationError` now takes the `SdkError` branch for engine refusals: check `OperationError` first.
  - `new CollaborationConflict(message, { code, status })` → `new CollaborationConflict(message, { code, statusCode })`, matching `SdkError.statusCode`. The read side is unchanged: `conflict.statusCode`.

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

  - `LintOptions.accessibility` → `LintOptions.a11y`; `AccessibilityLintOptions` → `A11yLintOptions`.
  - `LintOptions.links` → `LintOptions.link`; `LinksLintOptions` → `LinkLintOptions`.
  - `LintOptions.compatibility` → `LintOptions.compat`; `CompatibilityLintOptions` → `CompatLintOptions`.
  - Per-category `<category>.rules` → top-level `LintOptions.rules`, keyed by the exported `RuleId` union. The `runQualityLint` options contract in `@templatical/template-tools` takes this same replacement.
  - `LintOptions.locale` → `LintOptions.messageLocale`; `contentLocale` still selects the content language.
  - `lintHtmlFragment` options: `HtmlFragmentOptions.compatibility` → `compat`, `HtmlFragmentOptions.locale` → `messageLocale`, and severity overrides go in its `rules` map.
  - `LintIssue` now requires `category: LintCategory`, where `LintCategory` is the exported union of the six rule prefixes.
  - Editor `init({ lint: { disabled: true } })` → `init({ lint: false })`. Use the exported `EditorLintOptions` for editor lint configuration; it omits the fields the editor sets itself: `messageLocale` comes from `init({ uiLocale })`, `contentLocale` from the active template language, `customBlocks` from `init({ customBlocks })` and `mergeTagSyntax` from `init({ mergeTags: { syntax } })`. Headless `LintOptions.disabled` remains available.

- 2edc56a: Breaking changes:

  - `TRANSLATABLE_HTML_FIELDS` gains `table: ["rows.*.cells.*.content"]`, so `localeStrings`, `applyLocaleStrings`, Translate and `templatical strings` treat a table cell's `content` as `format: "html"`, as they do a paragraph's. Since 1.0 a cell holds inline HTML: an export now keeps its markup and masks a merge-tag chip as one `<x id="n"/>` placeholder, and `strings import` checks a cell translation with the rich-text safety rules instead of the text rules. A `TranslationProvider` receives table cells as `html` fields: send them with HTML handling (`tag_handling=html` for DeepL).
  - The patterns carry element ids (`*`), so matching a concrete path with `TRANSLATABLE_HTML_FIELDS[type].includes(path)` misses every table cell. Match segment by segment, `*` standing for one segment, as `TRANSLATABLE_FIELDS` is matched.

- 2edc56a: Breaking changes:

  - `WrapperBlock.borderRadius: number` → `BorderRadiusValue`: a number for every corner, as before, or a radius per corner (`{ topLeft, topRight, bottomRight, bottomLeft }`), the type `SectionWrapper.borderRadius` already takes. Code that reads a layout wrapper's `borderRadius` as a number handles the per-corner object too.
  - Stored templates need no change: a stored number keeps its meaning and renders the same `border-radius`. Schema step 1 does not touch it.

  The editor canvas draws a per-corner radius on a layout wrapper as the renderer writes it on `mj-wrapper`.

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
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
  - @templatical/types@1.0.0
  - @templatical/renderer@1.0.0
  - @templatical/quality@1.0.0
  - @templatical/import-mjml@1.0.0
  - @templatical/import-beefree@1.0.0
  - @templatical/import-easy-email-pro@1.0.0
  - @templatical/import-unlayer@1.0.0
  - @templatical/import-html@1.0.0
  - @templatical/import-topol@1.0.0
  - @templatical/import-stripo@1.0.0
  - @templatical/import-chamaileon@1.0.0

## 0.67.10

### Patch Changes

- Updated dependencies [b8a2401]
  - @templatical/types@0.67.10
  - @templatical/import-beefree@0.67.10
  - @templatical/import-chamaileon@0.67.10
  - @templatical/import-easy-email-pro@0.67.10
  - @templatical/import-html@0.67.10
  - @templatical/import-mjml@0.67.10
  - @templatical/import-stripo@0.67.10
  - @templatical/import-topol@0.67.10
  - @templatical/import-unlayer@0.67.10
  - @templatical/quality@0.67.10
  - @templatical/renderer@0.67.10

## 0.67.9

### Patch Changes

- @templatical/import-beefree@0.67.9
  - @templatical/import-chamaileon@0.67.9
  - @templatical/import-easy-email-pro@0.67.9
  - @templatical/import-html@0.67.9
  - @templatical/import-mjml@0.67.9
  - @templatical/import-stripo@0.67.9
  - @templatical/import-topol@0.67.9
  - @templatical/import-unlayer@0.67.9
  - @templatical/quality@0.67.9
  - @templatical/renderer@0.67.9
  - @templatical/types@0.67.9

## 0.67.8

### Patch Changes

- Updated dependencies [436ed59]
  - @templatical/renderer@0.67.8
  - @templatical/import-mjml@0.67.8
  - @templatical/import-html@0.67.8
  - @templatical/import-beefree@0.67.8
  - @templatical/import-chamaileon@0.67.8
  - @templatical/import-easy-email-pro@0.67.8
  - @templatical/import-stripo@0.67.8
  - @templatical/import-topol@0.67.8
  - @templatical/import-unlayer@0.67.8
  - @templatical/quality@0.67.8
  - @templatical/types@0.67.8

## 0.67.7

### Patch Changes

- Updated dependencies [853f010]
- Updated dependencies [088a721]
- Updated dependencies [7095e3a]
- Updated dependencies [76e6406]
  - @templatical/renderer@0.67.7
  - @templatical/import-mjml@0.67.7
  - @templatical/import-html@0.67.7
  - @templatical/import-beefree@0.67.7
  - @templatical/import-chamaileon@0.67.7
  - @templatical/import-easy-email-pro@0.67.7
  - @templatical/import-stripo@0.67.7
  - @templatical/import-topol@0.67.7
  - @templatical/import-unlayer@0.67.7
  - @templatical/quality@0.67.7
  - @templatical/types@0.67.7

## 0.67.6

### Patch Changes

- Updated dependencies [6d7004b]
  - @templatical/import-beefree@0.67.6
  - @templatical/import-chamaileon@0.67.6
  - @templatical/import-topol@0.67.6
  - @templatical/import-unlayer@0.67.6
  - @templatical/import-easy-email-pro@0.67.6
  - @templatical/import-html@0.67.6
  - @templatical/import-mjml@0.67.6
  - @templatical/import-stripo@0.67.6
  - @templatical/quality@0.67.6
  - @templatical/renderer@0.67.6
  - @templatical/types@0.67.6

## 0.67.5

### Patch Changes

- Updated dependencies [05d11c3]
  - @templatical/renderer@0.67.5
  - @templatical/import-html@0.67.5
  - @templatical/import-mjml@0.67.5
  - @templatical/import-beefree@0.67.5
  - @templatical/import-chamaileon@0.67.5
  - @templatical/import-easy-email-pro@0.67.5
  - @templatical/import-stripo@0.67.5
  - @templatical/import-topol@0.67.5
  - @templatical/import-unlayer@0.67.5
  - @templatical/quality@0.67.5
  - @templatical/types@0.67.5

## 0.67.4

### Patch Changes

- df11f89: Add `placeholderTemplate` to custom block definitions for a Liquid canvas stand-in when output depends on a merge tag. Export continues to use `template`. See the [Canvas placeholder](https://docs.templatical.com/guide/custom-blocks#canvas-placeholder) section for the field contract and a self-check.
- Updated dependencies [df11f89]
  - @templatical/types@0.67.4
  - @templatical/import-beefree@0.67.4
  - @templatical/import-chamaileon@0.67.4
  - @templatical/import-easy-email-pro@0.67.4
  - @templatical/import-html@0.67.4
  - @templatical/import-mjml@0.67.4
  - @templatical/import-stripo@0.67.4
  - @templatical/import-topol@0.67.4
  - @templatical/import-unlayer@0.67.4
  - @templatical/quality@0.67.4
  - @templatical/renderer@0.67.4

## 0.67.3

### Patch Changes

- @templatical/import-beefree@0.67.3
  - @templatical/import-chamaileon@0.67.3
  - @templatical/import-easy-email-pro@0.67.3
  - @templatical/import-html@0.67.3
  - @templatical/import-mjml@0.67.3
  - @templatical/import-stripo@0.67.3
  - @templatical/import-topol@0.67.3
  - @templatical/import-unlayer@0.67.3
  - @templatical/quality@0.67.3
  - @templatical/renderer@0.67.3
  - @templatical/types@0.67.3

## 0.67.2

### Patch Changes

- @templatical/import-beefree@0.67.2
  - @templatical/import-chamaileon@0.67.2
  - @templatical/import-easy-email-pro@0.67.2
  - @templatical/import-html@0.67.2
  - @templatical/import-mjml@0.67.2
  - @templatical/import-stripo@0.67.2
  - @templatical/import-topol@0.67.2
  - @templatical/import-unlayer@0.67.2
  - @templatical/quality@0.67.2
  - @templatical/renderer@0.67.2
  - @templatical/types@0.67.2

## 0.67.1

### Patch Changes

- Updated dependencies [a8ec75d]
  - @templatical/renderer@0.67.1
  - @templatical/import-mjml@0.67.1
  - @templatical/import-html@0.67.1
  - @templatical/import-beefree@0.67.1
  - @templatical/import-chamaileon@0.67.1
  - @templatical/import-easy-email-pro@0.67.1
  - @templatical/import-stripo@0.67.1
  - @templatical/import-topol@0.67.1
  - @templatical/import-unlayer@0.67.1
  - @templatical/quality@0.67.1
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
- Updated dependencies [41df754]
  - @templatical/types@0.67.0
  - @templatical/renderer@0.67.0
  - @templatical/quality@0.67.0
  - @templatical/import-beefree@0.67.0
  - @templatical/import-unlayer@0.67.0
  - @templatical/import-easy-email-pro@0.67.0
  - @templatical/import-chamaileon@0.67.0
  - @templatical/import-html@0.67.0
  - @templatical/import-mjml@0.67.0
  - @templatical/import-stripo@0.67.0
  - @templatical/import-topol@0.67.0

## 0.66.4

### Patch Changes

- Updated dependencies [6163ffb]
  - @templatical/import-beefree@0.66.4
  - @templatical/import-chamaileon@0.66.4
  - @templatical/import-easy-email-pro@0.66.4
  - @templatical/import-html@0.66.4
  - @templatical/import-mjml@0.66.4
  - @templatical/import-stripo@0.66.4
  - @templatical/import-topol@0.66.4
  - @templatical/import-unlayer@0.66.4
  - @templatical/quality@0.66.4
  - @templatical/renderer@0.66.4
  - @templatical/types@0.66.4

## 0.66.3

### Patch Changes

- Updated dependencies [f1c154e]
  - @templatical/import-beefree@0.66.3
  - @templatical/import-chamaileon@0.66.3
  - @templatical/import-easy-email-pro@0.66.3
  - @templatical/import-html@0.66.3
  - @templatical/import-mjml@0.66.3
  - @templatical/import-stripo@0.66.3
  - @templatical/import-topol@0.66.3
  - @templatical/import-unlayer@0.66.3
  - @templatical/quality@0.66.3
  - @templatical/renderer@0.66.3
  - @templatical/types@0.66.3

## 0.66.2

### Patch Changes

- Updated dependencies [f6b06a6]
  - @templatical/renderer@0.66.2
  - @templatical/import-mjml@0.66.2
  - @templatical/import-html@0.66.2
  - @templatical/import-beefree@0.66.2
  - @templatical/import-chamaileon@0.66.2
  - @templatical/import-easy-email-pro@0.66.2
  - @templatical/import-stripo@0.66.2
  - @templatical/import-topol@0.66.2
  - @templatical/import-unlayer@0.66.2
  - @templatical/quality@0.66.2
  - @templatical/types@0.66.2

## 0.66.1

### Patch Changes

- Updated dependencies [001c8fe]
  - @templatical/import-beefree@0.66.1
  - @templatical/import-chamaileon@0.66.1
  - @templatical/import-easy-email-pro@0.66.1
  - @templatical/import-html@0.66.1
  - @templatical/import-mjml@0.66.1
  - @templatical/import-stripo@0.66.1
  - @templatical/import-topol@0.66.1
  - @templatical/import-unlayer@0.66.1
  - @templatical/quality@0.66.1
  - @templatical/renderer@0.66.1
  - @templatical/types@0.66.1

## 0.66.0

### Patch Changes

- @templatical/import-beefree@0.66.0
  - @templatical/import-chamaileon@0.66.0
  - @templatical/import-easy-email-pro@0.66.0
  - @templatical/import-html@0.66.0
  - @templatical/import-mjml@0.66.0
  - @templatical/import-stripo@0.66.0
  - @templatical/import-topol@0.66.0
  - @templatical/import-unlayer@0.66.0
  - @templatical/quality@0.66.0
  - @templatical/renderer@0.66.0
  - @templatical/types@0.66.0

## 0.65.3

### Patch Changes

- @templatical/import-beefree@0.65.3
  - @templatical/import-chamaileon@0.65.3
  - @templatical/import-easy-email-pro@0.65.3
  - @templatical/import-html@0.65.3
  - @templatical/import-mjml@0.65.3
  - @templatical/import-stripo@0.65.3
  - @templatical/import-topol@0.65.3
  - @templatical/import-unlayer@0.65.3
  - @templatical/quality@0.65.3
  - @templatical/renderer@0.65.3
  - @templatical/types@0.65.3

## 0.65.2

### Patch Changes

- Updated dependencies [cb6c212]
  - @templatical/types@0.65.2
  - @templatical/renderer@0.65.2
  - @templatical/import-beefree@0.65.2
  - @templatical/import-chamaileon@0.65.2
  - @templatical/import-easy-email-pro@0.65.2
  - @templatical/import-html@0.65.2
  - @templatical/import-mjml@0.65.2
  - @templatical/import-stripo@0.65.2
  - @templatical/import-topol@0.65.2
  - @templatical/import-unlayer@0.65.2
  - @templatical/quality@0.65.2

## 0.65.1

### Patch Changes

- Updated dependencies [b46ecd9]
  - @templatical/import-mjml@0.65.1
  - @templatical/import-beefree@0.65.1
  - @templatical/import-chamaileon@0.65.1
  - @templatical/import-easy-email-pro@0.65.1
  - @templatical/import-html@0.65.1
  - @templatical/import-stripo@0.65.1
  - @templatical/import-topol@0.65.1
  - @templatical/import-unlayer@0.65.1
  - @templatical/quality@0.65.1
  - @templatical/renderer@0.65.1
  - @templatical/types@0.65.1

## 0.65.0

### Minor Changes

- d59a757: Breaking changes:

  - A block without `visibility` now counts as `{ desktop: true, mobile: true }` in language layers. A language-view `visibility` edit on such a block stores only the switch it changes, `l10n.<lang>.set["visibility.desktop"]`, instead of the whole `l10n.<lang>.set.visibility` object, and a later change to the default's other switch reaches that language. Read a language's visibility from the projection (`localizeBlock` or `resolveLocale`), not from `l10n.<lang>.set.visibility`.
  - `updateBlockLocale` accepts `set` leaves `visibility.desktop` and `visibility.mobile` on a block without `visibility`, where it used to fail with `invalid_operation`. `writePath`, `pruneLocaleOrphans`, `validateTemplate` and `setDefaultLocale` resolve these leaves against the new `IMPLIED_LOCALE_DEFAULTS` export, so removing the default's `visibility` (`unset: ["visibility"]`) keeps them. Code that applies layers itself should start from `withImpliedLocaleDefaults(block)`.
  - An existing whole-object override, `l10n.<lang>.set.visibility`, needs no migration and keeps rendering through `localizeBlock` and `resolveLocale`. It stays whole until an edit in that language changes `visibility`: returning one switch to the default (or `updateBlockLocale` with `unset: ["visibility"]` and `set` on the other leaf) leaves only the other switch, and an edit that clears `visibility`, or changes it to a value equal to the default, removes the override. Setting the value the override already holds is no change and keeps it.

  A language-view edit never writes to the default's `visibility`, so it needs only that language's lock.

### Patch Changes

- Updated dependencies [1cc2701]
- Updated dependencies [d59a757]
- Updated dependencies [c43b9f9]
  - @templatical/import-html@0.65.0
  - @templatical/import-stripo@0.65.0
  - @templatical/import-beefree@0.65.0
  - @templatical/import-unlayer@0.65.0
  - @templatical/types@0.65.0
  - @templatical/import-chamaileon@0.65.0
  - @templatical/import-easy-email-pro@0.65.0
  - @templatical/import-mjml@0.65.0
  - @templatical/import-topol@0.65.0
  - @templatical/quality@0.65.0
  - @templatical/renderer@0.65.0

## 0.64.2

### Patch Changes

- Updated dependencies [a5750a4]
- Updated dependencies [8b0127e]
- Updated dependencies [86cdffb]
- Updated dependencies [7882a4f]
  - @templatical/import-beefree@0.64.2
  - @templatical/import-easy-email-pro@0.64.2
  - @templatical/import-html@0.64.2
  - @templatical/import-mjml@0.64.2
  - @templatical/import-stripo@0.64.2
  - @templatical/import-chamaileon@0.64.2
  - @templatical/import-topol@0.64.2
  - @templatical/import-unlayer@0.64.2
  - @templatical/quality@0.64.2
  - @templatical/renderer@0.64.2
  - @templatical/types@0.64.2

## 0.64.1

### Patch Changes

- a1b47d1: Fix three `templatical live` defects found in a full review of the live-mode code:

  - With `--fetch`, a busy preferred port no longer sends the recipe's request twice. The bridge now binds its port first and runs the first fetch once, and every request waits for that fetch, so a page still never loads the sheet without the fetched state. Before, the port fallback started a second bridge, and both sent the request; a recipe that uses `POST` hit the endpoint twice.
  - Editing a note (`PUT /annotations/<id>`) finds the note after the request body arrives. A `DELETE` of an earlier note, or a reload that consumes notes, landing while the body was in flight made the edit overwrite another note or leave an empty slot in the list. A note consumed that way now answers `404`.
  - `--port` must be a whole number from 0 to 65535. Any other value is a usage error (exit 2) with a message naming the flag, instead of Node's raw `ERR_SOCKET_BAD_PORT`.

- 959714e: Fix template-tools defects found in a full review of the package:

  - `validate` reports a section column that isn't an array (`children: [null]`) instead of skipping it, and a block `type` that names an inherited object key (`toString`) gets the unknown-type error instead of a crash.
  - `custom-block validate` no longer reports a false `liquid.unknown-item-key` when a nested `for` loop rebinds the outer loop's variable; the nested loop's `{% else %}` branch is still checked in the outer scope.
  - `strings import` accepts `ul`, `ol` and `li` in a translation when the default uses the same tag, so a list default round-trips. A list the default doesn't have is still rejected.
  - Piped output is no longer cut off: the CLI sets the exit code and lets stdout drain instead of exiting at once, which truncated a large `render` result at 64 KiB.
  - A value flag given no operand, or followed by another option (`--cwd` at the end, `--format --json`), is a usage error (exit 2) naming the flag, instead of silently using the default; `edit` with a trailing `--cwd` edited the current directory. Write a value that starts with `-` as `--flag=value`.
  - `edit` writes the template through a temporary file in the same directory and renames it into place, so a failed write no longer leaves an empty or partial template. The replacement keeps the file's permissions (the temporary file is created owner-only, so other users never see the new contents early), and a symbolic link is written through to its target instead of being replaced by a regular file.
  - `import` detects Stripo from real `class` attributes (not `data-class`, and unquoted values count), classifies JSON exports from the parsed object so a class name inside a JSON string isn't read as Stripo, and treats a `.json` file that isn't valid JSON as undetected.
  - `@templatical/import-stripo`'s `detectStripoKind` reads unquoted `class` values and no longer reads `data-class` as `class`, matching how the template-tools CLI routes a file to the Stripo converter.

- 7f72b89: `strings import` applies the last entry with text when a strings file lists the same field more than once, instead of aborting the whole import on the second entry's precondition. An entry without text never replaces a translation; it is reported as skipped.
- Updated dependencies [28626d4]
- Updated dependencies [312d7c8]
- Updated dependencies [12e880b]
- Updated dependencies [c208ff7]
- Updated dependencies [dd1621c]
- Updated dependencies [a9a0166]
- Updated dependencies [959714e]
- Updated dependencies [7f72b89]
  - @templatical/import-chamaileon@0.64.1
  - @templatical/import-stripo@0.64.1
  - @templatical/import-topol@0.64.1
  - @templatical/import-unlayer@0.64.1
  - @templatical/quality@0.64.1
  - @templatical/renderer@0.64.1
  - @templatical/types@0.64.1
  - @templatical/import-mjml@0.64.1
  - @templatical/import-html@0.64.1
  - @templatical/import-beefree@0.64.1
  - @templatical/import-easy-email-pro@0.64.1

## 0.64.0

### Patch Changes

- Updated dependencies [c81a556]
- Updated dependencies [842268a]
  - @templatical/quality@0.64.0
  - @templatical/types@0.64.0
  - @templatical/import-beefree@0.64.0
  - @templatical/import-chamaileon@0.64.0
  - @templatical/import-easy-email-pro@0.64.0
  - @templatical/import-html@0.64.0
  - @templatical/import-mjml@0.64.0
  - @templatical/import-stripo@0.64.0
  - @templatical/import-topol@0.64.0
  - @templatical/import-unlayer@0.64.0
  - @templatical/renderer@0.64.0

## 0.63.5

### Patch Changes

- Updated dependencies [eb57dad]
- Updated dependencies [a0d6940]
  - @templatical/renderer@0.63.5
  - @templatical/types@0.63.5
  - @templatical/import-mjml@0.63.5
  - @templatical/import-html@0.63.5
  - @templatical/import-beefree@0.63.5
  - @templatical/import-chamaileon@0.63.5
  - @templatical/import-easy-email-pro@0.63.5
  - @templatical/import-stripo@0.63.5
  - @templatical/import-topol@0.63.5
  - @templatical/import-unlayer@0.63.5
  - @templatical/quality@0.63.5

## 0.63.4

### Patch Changes

- @templatical/import-beefree@0.63.4
  - @templatical/import-chamaileon@0.63.4
  - @templatical/import-easy-email-pro@0.63.4
  - @templatical/import-html@0.63.4
  - @templatical/import-mjml@0.63.4
  - @templatical/import-stripo@0.63.4
  - @templatical/import-topol@0.63.4
  - @templatical/import-unlayer@0.63.4
  - @templatical/quality@0.63.4
  - @templatical/renderer@0.63.4
  - @templatical/types@0.63.4

## 0.63.3

### Patch Changes

- @templatical/import-beefree@0.63.3
  - @templatical/import-chamaileon@0.63.3
  - @templatical/import-easy-email-pro@0.63.3
  - @templatical/import-html@0.63.3
  - @templatical/import-mjml@0.63.3
  - @templatical/import-stripo@0.63.3
  - @templatical/import-topol@0.63.3
  - @templatical/import-unlayer@0.63.3
  - @templatical/quality@0.63.3
  - @templatical/renderer@0.63.3
  - @templatical/types@0.63.3

## 0.63.2

### Patch Changes

- Updated dependencies [f658642]
  - @templatical/types@0.63.2
  - @templatical/import-beefree@0.63.2
  - @templatical/import-chamaileon@0.63.2
  - @templatical/import-easy-email-pro@0.63.2
  - @templatical/import-html@0.63.2
  - @templatical/import-mjml@0.63.2
  - @templatical/import-stripo@0.63.2
  - @templatical/import-topol@0.63.2
  - @templatical/import-unlayer@0.63.2
  - @templatical/quality@0.63.2
  - @templatical/renderer@0.63.2

## 0.63.1

### Patch Changes

- 5bc6b4a: A countdown's `targetDate` is now read as wall-clock time in its `timezone` everywhere. The type documents it as `YYYY-MM-DDTHH:mm` read in `timezone`, which is the value the editor's date field writes. Three places changed:

  - The canvas preview and the alt text read that value in the block's timezone. They used to read it in the browser's timezone, so an author outside that zone saw a shifted countdown and alt text.
  - A `targetDate` that carries `Z` or an offset is read as that instant.
  - The date field shows a `targetDate` with `Z` or an offset as wall time in the block's timezone. Before, the field rendered empty.

  Two new `@templatical/types` exports cover this: `countdownTargetTime(block)` returns the instant in epoch milliseconds, or `null`, and `countdownWallTime(block)` returns the `YYYY-MM-DDTHH:mm` value, or `""`. The docs and the agent skill no longer write `targetDate` with an offset.

- Updated dependencies [5bc6b4a]
  - @templatical/types@0.63.1
  - @templatical/import-beefree@0.63.1
  - @templatical/import-chamaileon@0.63.1
  - @templatical/import-easy-email-pro@0.63.1
  - @templatical/import-html@0.63.1
  - @templatical/import-mjml@0.63.1
  - @templatical/import-stripo@0.63.1
  - @templatical/import-topol@0.63.1
  - @templatical/import-unlayer@0.63.1
  - @templatical/quality@0.63.1
  - @templatical/renderer@0.63.1

## 0.63.0

### Patch Changes

- Updated dependencies [08a36b4]
- Updated dependencies [08a36b4]
  - @templatical/types@0.63.0
  - @templatical/renderer@0.63.0
  - @templatical/import-easy-email-pro@0.63.0
  - @templatical/import-beefree@0.63.0
  - @templatical/import-chamaileon@0.63.0
  - @templatical/import-html@0.63.0
  - @templatical/import-mjml@0.63.0
  - @templatical/import-stripo@0.63.0
  - @templatical/import-topol@0.63.0
  - @templatical/import-unlayer@0.63.0
  - @templatical/quality@0.63.0

## 0.62.2

### Patch Changes

- Updated dependencies [c5bdc2b]
  - @templatical/import-beefree@0.62.2
  - @templatical/import-chamaileon@0.62.2
  - @templatical/import-easy-email-pro@0.62.2
  - @templatical/import-html@0.62.2
  - @templatical/import-mjml@0.62.2
  - @templatical/import-stripo@0.62.2
  - @templatical/import-topol@0.62.2
  - @templatical/import-unlayer@0.62.2
  - @templatical/quality@0.62.2
  - @templatical/renderer@0.62.2
  - @templatical/types@0.62.2

## 0.62.1

### Patch Changes

- @templatical/import-beefree@0.62.1
  - @templatical/import-chamaileon@0.62.1
  - @templatical/import-easy-email-pro@0.62.1
  - @templatical/import-html@0.62.1
  - @templatical/import-mjml@0.62.1
  - @templatical/import-stripo@0.62.1
  - @templatical/import-topol@0.62.1
  - @templatical/import-unlayer@0.62.1
  - @templatical/quality@0.62.1
  - @templatical/renderer@0.62.1
  - @templatical/types@0.62.1

## 0.62.0

### Patch Changes

- Updated dependencies [451aa06]
  - @templatical/types@0.62.0
  - @templatical/import-beefree@0.62.0
  - @templatical/import-chamaileon@0.62.0
  - @templatical/import-easy-email-pro@0.62.0
  - @templatical/import-html@0.62.0
  - @templatical/import-mjml@0.62.0
  - @templatical/import-stripo@0.62.0
  - @templatical/import-topol@0.62.0
  - @templatical/import-unlayer@0.62.0
  - @templatical/quality@0.62.0
  - @templatical/renderer@0.62.0

## 0.61.0

### Patch Changes

- @templatical/import-beefree@0.61.0
  - @templatical/import-chamaileon@0.61.0
  - @templatical/import-easy-email-pro@0.61.0
  - @templatical/import-html@0.61.0
  - @templatical/import-mjml@0.61.0
  - @templatical/import-stripo@0.61.0
  - @templatical/import-topol@0.61.0
  - @templatical/import-unlayer@0.61.0
  - @templatical/quality@0.61.0
  - @templatical/renderer@0.61.0
  - @templatical/types@0.61.0

## 0.60.4

### Patch Changes

- Updated dependencies [75949cd]
  - @templatical/renderer@0.60.4
  - @templatical/import-html@0.60.4
  - @templatical/import-mjml@0.60.4
  - @templatical/import-beefree@0.60.4
  - @templatical/import-chamaileon@0.60.4
  - @templatical/import-easy-email-pro@0.60.4
  - @templatical/import-stripo@0.60.4
  - @templatical/import-topol@0.60.4
  - @templatical/import-unlayer@0.60.4
  - @templatical/quality@0.60.4
  - @templatical/types@0.60.4

## 0.60.3

### Patch Changes

- Updated dependencies [f2e84fe]
- Updated dependencies [f2e84fe]
  - @templatical/import-beefree@0.60.3
  - @templatical/renderer@0.60.3
  - @templatical/import-html@0.60.3
  - @templatical/import-mjml@0.60.3
  - @templatical/import-chamaileon@0.60.3
  - @templatical/import-easy-email-pro@0.60.3
  - @templatical/import-stripo@0.60.3
  - @templatical/import-topol@0.60.3
  - @templatical/import-unlayer@0.60.3
  - @templatical/quality@0.60.3
  - @templatical/types@0.60.3

## 0.60.2

### Patch Changes

- Updated dependencies [2a3475d]
  - @templatical/import-beefree@0.60.2
  - @templatical/import-chamaileon@0.60.2
  - @templatical/import-easy-email-pro@0.60.2
  - @templatical/import-html@0.60.2
  - @templatical/import-mjml@0.60.2
  - @templatical/import-stripo@0.60.2
  - @templatical/import-topol@0.60.2
  - @templatical/import-unlayer@0.60.2
  - @templatical/quality@0.60.2
  - @templatical/renderer@0.60.2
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
- Updated dependencies [314646d]
- Updated dependencies [314646d]
  - @templatical/import-beefree@0.60.1
  - @templatical/types@0.60.1
  - @templatical/renderer@0.60.1
  - @templatical/quality@0.60.1
  - @templatical/import-mjml@0.60.1
  - @templatical/import-stripo@0.60.1
  - @templatical/import-easy-email-pro@0.60.1
  - @templatical/import-chamaileon@0.60.1
  - @templatical/import-html@0.60.1
  - @templatical/import-topol@0.60.1
  - @templatical/import-unlayer@0.60.1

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
- Updated dependencies [299c709]
- Updated dependencies [f25f9ec]
- Updated dependencies [c98f659]
- Updated dependencies [6f5fbb7]
- Updated dependencies [6f5fbb7]
- Updated dependencies [aa415e0]
- Updated dependencies [aa415e0]
- Updated dependencies [aa415e0]
- Updated dependencies [e4a1ce5]
- Updated dependencies [6f5fbb7]
- Updated dependencies [5fbcf4e]
- Updated dependencies [5fbcf4e]
  - @templatical/import-beefree@0.60.0
  - @templatical/types@0.60.0
  - @templatical/renderer@0.60.0
  - @templatical/import-mjml@0.60.0
  - @templatical/import-unlayer@0.60.0
  - @templatical/import-html@0.60.0
  - @templatical/import-stripo@0.60.0
  - @templatical/import-topol@0.60.0
  - @templatical/import-chamaileon@0.60.0
  - @templatical/import-easy-email-pro@0.60.0
  - @templatical/quality@0.60.0

## 0.59.2

### Patch Changes

- Updated dependencies [0a6f8eb]
  - @templatical/types@0.59.2
  - @templatical/import-beefree@0.59.2
  - @templatical/import-chamaileon@0.59.2
  - @templatical/import-easy-email-pro@0.59.2
  - @templatical/import-html@0.59.2
  - @templatical/import-mjml@0.59.2
  - @templatical/import-stripo@0.59.2
  - @templatical/import-topol@0.59.2
  - @templatical/import-unlayer@0.59.2
  - @templatical/quality@0.59.2
  - @templatical/renderer@0.59.2

## 0.59.1

### Patch Changes

- Updated dependencies [f1ef192]
  - @templatical/types@0.59.1
  - @templatical/import-beefree@0.59.1
  - @templatical/import-chamaileon@0.59.1
  - @templatical/import-easy-email-pro@0.59.1
  - @templatical/import-html@0.59.1
  - @templatical/import-mjml@0.59.1
  - @templatical/import-stripo@0.59.1
  - @templatical/import-topol@0.59.1
  - @templatical/import-unlayer@0.59.1
  - @templatical/quality@0.59.1
  - @templatical/renderer@0.59.1

## 0.59.0

### Patch Changes

- Updated dependencies [72f1292]
- Updated dependencies [4c545b1]
  - @templatical/import-beefree@0.59.0
  - @templatical/types@0.59.0
  - @templatical/import-chamaileon@0.59.0
  - @templatical/import-easy-email-pro@0.59.0
  - @templatical/import-html@0.59.0
  - @templatical/import-mjml@0.59.0
  - @templatical/import-stripo@0.59.0
  - @templatical/import-topol@0.59.0
  - @templatical/import-unlayer@0.59.0
  - @templatical/quality@0.59.0
  - @templatical/renderer@0.59.0

## 0.58.0

### Patch Changes

- 3929e22: `custom-block render` and `custom-block validate` pass their own `liquidjs` to `renderToMjml`, which no longer imports it. CLI output is unchanged.
- Updated dependencies [9f25448]
- Updated dependencies [3929e22]
- Updated dependencies [e6fd340]
  - @templatical/import-beefree@0.58.0
  - @templatical/renderer@0.58.0
  - @templatical/import-html@0.58.0
  - @templatical/import-mjml@0.58.0
  - @templatical/import-chamaileon@0.58.0
  - @templatical/import-easy-email-pro@0.58.0
  - @templatical/import-stripo@0.58.0
  - @templatical/import-topol@0.58.0
  - @templatical/import-unlayer@0.58.0
  - @templatical/quality@0.58.0
  - @templatical/types@0.58.0

## 0.57.2

### Patch Changes

- Updated dependencies [27eb4be]
  - @templatical/types@0.57.2
  - @templatical/import-beefree@0.57.2
  - @templatical/import-chamaileon@0.57.2
  - @templatical/import-easy-email-pro@0.57.2
  - @templatical/import-html@0.57.2
  - @templatical/import-mjml@0.57.2
  - @templatical/import-stripo@0.57.2
  - @templatical/import-topol@0.57.2
  - @templatical/import-unlayer@0.57.2
  - @templatical/quality@0.57.2
  - @templatical/renderer@0.57.2

## 0.57.1

### Patch Changes

- c05e2a8: Custom-block Liquid renders now have budgets: `createCustomBlockLiquid` sets `memoryLimit` to `CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT` (`1e7`) and `renderLimit` to `CUSTOM_BLOCK_LIQUID_RENDER_LIMIT` (2000 ms), both exported from `@templatical/types`, so a template such as a loop over `(1..1000000000)` fails with a Liquid limit error in the editor, `renderToMjml` and `custom-block validate` instead of exhausting memory. Data-source preview recipes render with the same limits.

  `template-tools custom-block validate` rejects a repeatable `minItems` or `maxItems` above 100 (`field.items-limit`), and specimen lists never hold more than 100 items. A `dataSourcePreview` response larger than 1 MiB of decoded data is cancelled and the fetch fails.

  `templatical live reload` and `live stop` act only after the server on the pidfile's port answers `GET /identity` with this directory and the pidfile's pid, and `live stop` exits it with `POST /shutdown` and sends no signal: when that request fails, it exits 2 naming the pid and keeps the pidfile. A live server started by an earlier version has no `/identity`, so the new `live reload` and `live stop` refuse its pidfile: stop that server with Ctrl-C (or the earlier version's `live stop`) before upgrading, then run `live` again. A pidfile with a non-positive pid or an out-of-range port is ignored, and `live` refuses to start over a pidfile whose process is running but doesn't answer as this workspace's server, naming the pidfile to delete if that process isn't a live server. A live preview page that stops reading receives only the latest pending update, and `openBrowser` opens only `http:` and `https:` URLs, through `rundll32.exe` on Windows rather than `cmd`.

- Updated dependencies [fb2afae]
- Updated dependencies [81da2d1]
- Updated dependencies [36bc74f]
- Updated dependencies [c05e2a8]
  - @templatical/import-beefree@0.57.1
  - @templatical/types@0.57.1
  - @templatical/import-mjml@0.57.1
  - @templatical/import-html@0.57.1
  - @templatical/import-topol@0.57.1
  - @templatical/import-chamaileon@0.57.1
  - @templatical/import-easy-email-pro@0.57.1
  - @templatical/renderer@0.57.1
  - @templatical/import-stripo@0.57.1
  - @templatical/import-unlayer@0.57.1
  - @templatical/quality@0.57.1

## 0.57.0

### Minor Changes

- a2f3ed8: Breaking changes:

  - `addBlock` no longer accepts a wrapper with a `{ sectionId, column }` parent. Add wrappers at the top level with `parent: null`.
  - `moveBlock` no longer accepts a wrapper with a `{ sectionId, column }` parent. Move wrappers to the top level with `parent: null`.
  - A malformed `moveBlock.expect.parent` is refused as `invalid_operation` at the shape check instead of failing as `precondition_failed`. Send `null`, `{ sectionId, column }` or `{ wrapperId }`.
  - `addBlock`, `moveBlock` and `updateBlock` refuse a section with `section.wrapper` inside a layout wrapper. Keep the section at the top level or remove its own wrapper before placing it inside one. `validateLayout` rejects the same nesting.

  Operations can address wrapper children with `{ wrapperId }` while existing section-column addresses keep their wire shape. The engine, inverses, collaboration diffs, AI feedback and CLI apply wrapper-child edits with placement, lock and hidden-slot checks.

### Patch Changes

- 59a17bc: The Unlayer, BeeFree and Topol importers check for a repeated warning in constant time, so a design with thousands of languages no longer slows the import quadratically. The Chamaileon importer looks up variable references in a table built once per document. The renderer escapes control characters in a block's type and id before it logs the missing-renderer warning. `templatical live` answers 400 to a request target it can't parse, where it used to exit.
- Updated dependencies [ad58b8e]
- Updated dependencies [0bdfeac]
- Updated dependencies [59a17bc]
- Updated dependencies [418a249]
- Updated dependencies [0511bb6]
- Updated dependencies [a2f3ed8]
  - @templatical/types@0.57.0
  - @templatical/renderer@0.57.0
  - @templatical/import-beefree@0.57.0
  - @templatical/import-chamaileon@0.57.0
  - @templatical/import-topol@0.57.0
  - @templatical/import-unlayer@0.57.0
  - @templatical/quality@0.57.0
  - @templatical/import-easy-email-pro@0.57.0
  - @templatical/import-html@0.57.0
  - @templatical/import-mjml@0.57.0
  - @templatical/import-stripo@0.57.0

## 0.56.1

### Patch Changes

- Updated dependencies [59d0859]
  - @templatical/import-topol@0.56.1
  - @templatical/import-beefree@0.56.1
  - @templatical/import-chamaileon@0.56.1
  - @templatical/import-easy-email-pro@0.56.1
  - @templatical/import-html@0.56.1
  - @templatical/import-mjml@0.56.1
  - @templatical/import-stripo@0.56.1
  - @templatical/import-unlayer@0.56.1
  - @templatical/quality@0.56.1
  - @templatical/renderer@0.56.1
  - @templatical/types@0.56.1

## 0.56.0

### Minor Changes

- 5744da5: `displayConditions.onRequest` lets a host open its own condition builder. The callback receives a copy of the block and, when one is set, the current condition including opaque `data`. `null` cancels. `conditions` is optional. With `onRequest` set, `conditions` and `allowCustom` are ignored. `DisplayCondition.data` round-trips through the template.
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
- Updated dependencies [f9de817]
- Updated dependencies [2466654]
- Updated dependencies [be84dd0]
  - @templatical/types@0.56.0
  - @templatical/renderer@0.56.0
  - @templatical/import-beefree@0.56.0
  - @templatical/import-unlayer@0.56.0
  - @templatical/import-html@0.56.0
  - @templatical/import-mjml@0.56.0
  - @templatical/import-topol@0.56.0
  - @templatical/import-stripo@0.56.0
  - @templatical/import-chamaileon@0.56.0
  - @templatical/import-easy-email-pro@0.56.0
  - @templatical/quality@0.56.0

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
- Updated dependencies [e784e63]
- Updated dependencies [ed7d96f]
- Updated dependencies [200ab00]
- Updated dependencies [9151730]
- Updated dependencies [6cc3685]
- Updated dependencies [e784e63]
  - @templatical/import-beefree@0.55.0
  - @templatical/import-stripo@0.55.0
  - @templatical/types@0.55.0
  - @templatical/renderer@0.55.0
  - @templatical/quality@0.55.0
  - @templatical/import-mjml@0.55.0
  - @templatical/import-html@0.55.0
  - @templatical/import-unlayer@0.55.0
  - @templatical/import-topol@0.55.0
  - @templatical/import-chamaileon@0.55.0
  - @templatical/import-easy-email-pro@0.55.0

## 0.54.2

### Patch Changes

- Updated dependencies [90aebe1]
- Updated dependencies [a72fbd8]
  - @templatical/renderer@0.54.2
  - @templatical/types@0.54.2
  - @templatical/import-html@0.54.2
  - @templatical/import-mjml@0.54.2
  - @templatical/import-beefree@0.54.2
  - @templatical/import-chamaileon@0.54.2
  - @templatical/import-easy-email-pro@0.54.2
  - @templatical/import-stripo@0.54.2
  - @templatical/import-topol@0.54.2
  - @templatical/import-unlayer@0.54.2
  - @templatical/quality@0.54.2

## 0.54.1

### Patch Changes

- @templatical/import-beefree@0.54.1
  - @templatical/import-chamaileon@0.54.1
  - @templatical/import-easy-email-pro@0.54.1
  - @templatical/import-html@0.54.1
  - @templatical/import-mjml@0.54.1
  - @templatical/import-stripo@0.54.1
  - @templatical/import-topol@0.54.1
  - @templatical/import-unlayer@0.54.1
  - @templatical/quality@0.54.1
  - @templatical/renderer@0.54.1
  - @templatical/types@0.54.1

## 0.54.0

### Patch Changes

- Updated dependencies [6c932cd]
- Updated dependencies [1463c5f]
- Updated dependencies [60710c1]
  - @templatical/import-beefree@0.54.0
  - @templatical/import-unlayer@0.54.0
  - @templatical/import-html@0.54.0
  - @templatical/renderer@0.54.0
  - @templatical/import-stripo@0.54.0
  - @templatical/import-mjml@0.54.0
  - @templatical/import-chamaileon@0.54.0
  - @templatical/import-easy-email-pro@0.54.0
  - @templatical/import-topol@0.54.0
  - @templatical/quality@0.54.0
  - @templatical/types@0.54.0

## 0.53.0

### Minor Changes

- cef9348: Language versions in the CLI, with `strings export` and `strings import`

  Breaking changes:

  - An element id containing `.` or `/` now fails `validate`; rename it.

  Otherwise existing templates need no migration. Keep every `@templatical/*` package on the same version.

  - `validate --locale <tag>` and `render --locale <tag>` check and render a language version, and the schema accepts `settings.locales` and `l10n`. An unknown locale exits `1` with `unknown_locale`.
  - `strings export <template.json> --locale <tag>` exports a language's strings, the gaps by default (`--only gaps|all`, `--block <id>`), as a `strings/1` JSON file. `strings import <template.json> <strings.json>` applies the strings whose `sourceHash` and placeholders still match and reports `{ applied, rejected, skipped, file }`, with the rejection reasons `stale`, `tags_changed`, `unknown_field`, `not_translatable` and `unsafe_html`. It exits `1` when it rejects any string.
  - `--definitions <file>` loads custom-block definitions for `validate`, `render`, `strings` and `edit`, `--do-not-translate <file>` protects terms during `strings`, and `import --default-locale <tag>` sets the default language for a source that declares none.
  - `edit` applies the locale operations, and a refused operation names its block on stderr.

  See [Strings](https://docs.templatical.com/api/template-tools#strings) and [Definitions](https://docs.templatical.com/api/template-tools#definitions).

### Patch Changes

- Updated dependencies [cef9348]
- Updated dependencies [cef9348]
- Updated dependencies [cef9348]
- Updated dependencies [cef9348]
  - @templatical/import-beefree@0.53.0
  - @templatical/import-unlayer@0.53.0
  - @templatical/import-topol@0.53.0
  - @templatical/import-stripo@0.53.0
  - @templatical/import-chamaileon@0.53.0
  - @templatical/import-easy-email-pro@0.53.0
  - @templatical/import-html@0.53.0
  - @templatical/import-mjml@0.53.0
  - @templatical/quality@0.53.0
  - @templatical/renderer@0.53.0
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
  - @templatical/renderer@0.52.1
  - @templatical/import-beefree@0.52.1
  - @templatical/import-chamaileon@0.52.1
  - @templatical/import-easy-email-pro@0.52.1
  - @templatical/import-html@0.52.1
  - @templatical/import-mjml@0.52.1
  - @templatical/import-stripo@0.52.1
  - @templatical/import-topol@0.52.1
  - @templatical/import-unlayer@0.52.1
  - @templatical/quality@0.52.1

## 0.52.0

### Minor Changes

- 9881028: Custom block fields are HTML-escaped in templates

  `{{ }}`, `{% echo %}`, `{% liquid %}` echo and `{% cycle %}` output in a custom block's template is now HTML-escaped: `&`, `<`, `>`, `"` and `'` become `&amp;`, `&lt;`, `&gt;`, `&#34;` and `&#39;`. To keep HTML from a field, write `{{ field | raw }}`. Remove explicit `| escape` from ordinary output; print captured output with `{{ name | raw }}`; and use `{{ field | escape | newline_to_br | raw }}` for HTML-producing filters. The editor canvas also sanitizes each rendered custom block. `@templatical/types` now exports `createCustomBlockLiquid(liquidjs)` so headless resolvers use the editor's engine. Recipe URLs percent-encode field values and JSON bodies remain unescaped; use `{{ key | json }}` to quote a JSON value.

  `@templatical/renderer` now accepts `customBlocks: CustomBlockDefinition[]` so headless callers render saved blocks with definitions directly. `@templatical/template-tools` uses this option for specimen MJML rendering.

### Patch Changes

- Updated dependencies [9881028]
- Updated dependencies [72d142d]
  - @templatical/renderer@0.52.0
  - @templatical/types@0.52.0
  - @templatical/quality@0.52.0
  - @templatical/import-html@0.52.0
  - @templatical/import-mjml@0.52.0
  - @templatical/import-beefree@0.52.0
  - @templatical/import-chamaileon@0.52.0
  - @templatical/import-easy-email-pro@0.52.0
  - @templatical/import-stripo@0.52.0
  - @templatical/import-topol@0.52.0
  - @templatical/import-unlayer@0.52.0

## 0.51.1

### Patch Changes

- @templatical/import-beefree@0.51.1
  - @templatical/import-chamaileon@0.51.1
  - @templatical/import-easy-email-pro@0.51.1
  - @templatical/import-html@0.51.1
  - @templatical/import-mjml@0.51.1
  - @templatical/import-stripo@0.51.1
  - @templatical/import-topol@0.51.1
  - @templatical/import-unlayer@0.51.1
  - @templatical/quality@0.51.1
  - @templatical/renderer@0.51.1
  - @templatical/types@0.51.1

## 0.51.0

### Patch Changes

- @templatical/import-beefree@0.51.0
  - @templatical/import-chamaileon@0.51.0
  - @templatical/import-easy-email-pro@0.51.0
  - @templatical/import-html@0.51.0
  - @templatical/import-mjml@0.51.0
  - @templatical/import-stripo@0.51.0
  - @templatical/import-topol@0.51.0
  - @templatical/import-unlayer@0.51.0
  - @templatical/quality@0.51.0
  - @templatical/renderer@0.51.0
  - @templatical/types@0.51.0

## 0.50.0

### Minor Changes

- 051113f: Add default-on compatibility lint for authored pass-through HTML and CSS, using a pinned caniemail snapshot, plus an explicit compiled-HTML Gmail size check. Agents and headless callers receive a concrete `suggestion` and `reference` on every issue, with affected clients and an excerpt when available. The editor shows suggestions and source links, and offers an on-demand Check size action when its render provider can compile without saving. `templatical validate --html` reports `htmlBytes` and a clipping warning.

  Breaking changes: `LintIssue.suggestion` and `.reference` are required; existing `message` text is shortened to the problem, with the action in `suggestion`. Message maps and formatter results now contain `{ message, suggestion }` objects. Compatibility is on by default, so four category keys set to `false` no longer disable all linting; set the fifth `compatibility: false` too. Custom-block client-fact IDs move from `safety.*` to `compat.*`, and `CustomBlockIssueSeverity` now includes `info`.

### Patch Changes

- Updated dependencies [61518b7]
- Updated dependencies [051113f]
- Updated dependencies [3af9072]
- Updated dependencies [2db2846]
  - @templatical/types@0.50.0
  - @templatical/quality@0.50.0
  - @templatical/import-beefree@0.50.0
  - @templatical/import-chamaileon@0.50.0
  - @templatical/import-easy-email-pro@0.50.0
  - @templatical/import-html@0.50.0
  - @templatical/import-mjml@0.50.0
  - @templatical/import-stripo@0.50.0
  - @templatical/import-topol@0.50.0
  - @templatical/import-unlayer@0.50.0
  - @templatical/renderer@0.50.0

## 0.49.0

### Minor Changes

- 588b367: `edit` speaks operations vocabulary v2

  `template-tools edit` applies the operations the editor, collaboration backends and Templatical Cloud share — `{"op": "updateBlock", "blockId": "…", "set": {…}}` and the rest — with the engine from `@templatical/types`, and a refusal names the operation, its code and the reason. The package re-exports `applyOperations`, `OperationError` and `getColumnCount`.

  Breaking changes:

  - The `{ "operation", "data" }` form is refused, with a pointer to the new one.
  - `applyOperation` and `OperationResult` are removed; use `applyOperations` and catch `OperationError`.
  - `updateBlockStyle` is gone: `updateBlock`'s `set` replaces `styles` whole, so send the block's full `styles` object with the property changed.

### Patch Changes

- Updated dependencies [588b367]
  - @templatical/types@0.49.0
  - @templatical/import-beefree@0.49.0
  - @templatical/import-chamaileon@0.49.0
  - @templatical/import-easy-email-pro@0.49.0
  - @templatical/import-html@0.49.0
  - @templatical/import-mjml@0.49.0
  - @templatical/import-stripo@0.49.0
  - @templatical/import-topol@0.49.0
  - @templatical/import-unlayer@0.49.0
  - @templatical/quality@0.49.0
  - @templatical/renderer@0.49.0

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
- Updated dependencies [f1c1955]
- Updated dependencies [f1c1955]
- Updated dependencies [d329c13]
- Updated dependencies [d6641bc]
- Updated dependencies [636b863]
  - @templatical/types@0.48.0
  - @templatical/import-unlayer@0.48.0
  - @templatical/import-beefree@0.48.0
  - @templatical/renderer@0.48.0
  - @templatical/import-mjml@0.48.0
  - @templatical/import-easy-email-pro@0.48.0
  - @templatical/import-html@0.48.0
  - @templatical/import-stripo@0.48.0
  - @templatical/import-topol@0.48.0
  - @templatical/import-chamaileon@0.48.0
  - @templatical/quality@0.48.0

## 0.47.0

### Minor Changes

- f8018d8: Add `templatical custom-block validate|render|fetch` and `live --custom-block [--host]` for authoring custom block definitions. `validate` checks the definition against a generated `custom-block-schema.json`, cross-checks the Liquid template against its fields, lints the rendered HTML for email-client safety, and proves it renders through MJML. `checkCustomBlock` also takes the object a definition module exports, `dataSource` included, so the same check can run in your own tests. Accessibility warnings cover vague link text, links with no name, layout tables without `role="presentation"` and low contrast between inline colours. The live preview shows the block in its edge-case states, and with `--fetch` adds one filled from the real endpoint. That request, and the editor's Fetch button, run a preview-only `dataSourcePreview` recipe; the bridge makes those requests from Node, reading credentials from environment variables, so they never reach the page.

  The live bridge now answers only requests whose `Host` header is `localhost`, `127.0.0.1` or `[::1]` on its own port, in both modes, so a tunnel or proxy that rewrites the hostname gets a 403. A write carrying another site's `Origin` also gets a 403, and a `POST` must be `application/json`, so a web page open in the same browser can't post notes or content to it. In template mode, `live reload` now exits 1 and pushes nothing when the working file is missing or isn't valid JSON.

- 2797f5e: Sections and wrapper bands take a background image

  There was no way to put an image behind content — a hero banner or a textured band needed an HTML block, and HTML blocks render inside `mj-text`, where a background can't reach the section.

  `SectionBlock`, `SectionWrapper` and the layout `WrapperBlock` gain an optional `backgroundImage: BackgroundImage` — `{ url, size, position: { x, y }, repeat }`, with `size` one of `"cover"`, `"contain"` or `"auto"` and `position` a 9-point grid. It renders as MJML's `background-url`, `background-size`, `background-position` and `background-repeat` on the `mj-section` / `mj-wrapper`, which includes MJML's VML fallback for Outlook on Windows. The element's `backgroundColor` stays its fallback colour. Templates without an image render exactly as before.

  The editor's Background panel gets an image control for sections, and the section wrapper settings get one for the band: a URL (merge tags, the media browser and drag-and-drop upload all work, as for image blocks), then Fill / Fit / Original, a position grid and a repeat toggle. The canvas paints the image through `resolveImageUrl` like image blocks do, and the dark-mode preview leaves it un-inverted, as it does images.

  `createBackgroundImage()`, `resolveBackgroundImage()` and `encodeCssUrl()` are exported from `@templatical/types`, so the canvas and the renderer resolve images identically. `encodeCssUrl` percent-encodes the characters that could end a quoted CSS `url()`, because MJML pastes the URL verbatim into inline CSS.

  `lintStructure` gains two warnings for Outlook on Windows: `structure.wrapper-color-over-background-image` (a wrapper colour paints over the section's image there) and `structure.nested-background-image` (an image on both the wrapper and its section breaks the layout there).

  Outlook on Windows tiles an image at its original size (`auto`) from the top center, whatever the position and repeat settings.

### Patch Changes

- Updated dependencies [fb6c024]
- Updated dependencies [51d5cfd]
- Updated dependencies [f8018d8]
- Updated dependencies [2797f5e]
- Updated dependencies [7afcadf]
- Updated dependencies [4d0870d]
  - @templatical/types@0.47.0
  - @templatical/renderer@0.47.0
  - @templatical/import-mjml@0.47.0
  - @templatical/import-topol@0.47.0
  - @templatical/import-easy-email-pro@0.47.0
  - @templatical/import-unlayer@0.47.0
  - @templatical/import-beefree@0.47.0
  - @templatical/import-chamaileon@0.47.0
  - @templatical/import-html@0.47.0
  - @templatical/import-stripo@0.47.0
  - @templatical/quality@0.47.0

## 0.46.0

### Patch Changes

- c395ecf: The `SectionWrapper` description in `schema.json` no longer calls the wrapper a full-width band

  The wrapper renders as an `mj-wrapper` without MJML's `full-width` attribute, so its band is as wide as the email body (`settings.width`), not the recipient's viewport. The description in the published schema now says so.

- Updated dependencies [9d97f4d]
- Updated dependencies [c395ecf]
- Updated dependencies [f24888a]
- Updated dependencies [58c7694]
- Updated dependencies [1045b2c]
- Updated dependencies [192c8ab]
  - @templatical/types@0.46.0
  - @templatical/renderer@0.46.0
  - @templatical/import-html@0.46.0
  - @templatical/import-stripo@0.46.0
  - @templatical/import-mjml@0.46.0
  - @templatical/import-topol@0.46.0
  - @templatical/import-beefree@0.46.0
  - @templatical/import-unlayer@0.46.0
  - @templatical/import-chamaileon@0.46.0
  - @templatical/import-easy-email-pro@0.46.0
  - @templatical/quality@0.46.0

## 0.45.0

### Patch Changes

- Updated dependencies [40c00b5]
- Updated dependencies [347c2b0]
  - @templatical/renderer@0.45.0
  - @templatical/import-mjml@0.45.0
  - @templatical/types@0.45.0
  - @templatical/import-topol@0.45.0
  - @templatical/import-html@0.45.0
  - @templatical/import-beefree@0.45.0
  - @templatical/import-chamaileon@0.45.0
  - @templatical/import-easy-email-pro@0.45.0
  - @templatical/import-stripo@0.45.0
  - @templatical/import-unlayer@0.45.0
  - @templatical/quality@0.45.0

## 0.44.3

### Patch Changes

- @templatical/import-beefree@0.44.3
  - @templatical/import-chamaileon@0.44.3
  - @templatical/import-easy-email-pro@0.44.3
  - @templatical/import-html@0.44.3
  - @templatical/import-mjml@0.44.3
  - @templatical/import-stripo@0.44.3
  - @templatical/import-topol@0.44.3
  - @templatical/import-unlayer@0.44.3
  - @templatical/quality@0.44.3
  - @templatical/renderer@0.44.3
  - @templatical/types@0.44.3

## 0.44.2

### Patch Changes

- Updated dependencies [efbe495]
  - @templatical/renderer@0.44.2
  - @templatical/import-html@0.44.2
  - @templatical/import-mjml@0.44.2
  - @templatical/import-beefree@0.44.2
  - @templatical/import-chamaileon@0.44.2
  - @templatical/import-easy-email-pro@0.44.2
  - @templatical/import-stripo@0.44.2
  - @templatical/import-topol@0.44.2
  - @templatical/import-unlayer@0.44.2
  - @templatical/quality@0.44.2
  - @templatical/types@0.44.2

## 0.44.1

### Patch Changes

- @templatical/import-beefree@0.44.1
  - @templatical/import-chamaileon@0.44.1
  - @templatical/import-easy-email-pro@0.44.1
  - @templatical/import-html@0.44.1
  - @templatical/import-mjml@0.44.1
  - @templatical/import-stripo@0.44.1
  - @templatical/import-topol@0.44.1
  - @templatical/import-unlayer@0.44.1
  - @templatical/quality@0.44.1
  - @templatical/renderer@0.44.1
  - @templatical/types@0.44.1

## 0.44.0

### Patch Changes

- Updated dependencies [841cb38]
  - @templatical/types@0.44.0
  - @templatical/import-beefree@0.44.0
  - @templatical/import-chamaileon@0.44.0
  - @templatical/import-easy-email-pro@0.44.0
  - @templatical/import-html@0.44.0
  - @templatical/import-mjml@0.44.0
  - @templatical/import-stripo@0.44.0
  - @templatical/import-topol@0.44.0
  - @templatical/import-unlayer@0.44.0
  - @templatical/quality@0.44.0
  - @templatical/renderer@0.44.0

## 0.43.3

### Patch Changes

- @templatical/import-beefree@0.43.3
  - @templatical/import-chamaileon@0.43.3
  - @templatical/import-easy-email-pro@0.43.3
  - @templatical/import-html@0.43.3
  - @templatical/import-mjml@0.43.3
  - @templatical/import-stripo@0.43.3
  - @templatical/import-topol@0.43.3
  - @templatical/import-unlayer@0.43.3
  - @templatical/quality@0.43.3
  - @templatical/renderer@0.43.3
  - @templatical/types@0.43.3

## 0.43.2

### Patch Changes

- @templatical/import-beefree@0.43.2
  - @templatical/import-chamaileon@0.43.2
  - @templatical/import-easy-email-pro@0.43.2
  - @templatical/import-html@0.43.2
  - @templatical/import-mjml@0.43.2
  - @templatical/import-stripo@0.43.2
  - @templatical/import-topol@0.43.2
  - @templatical/import-unlayer@0.43.2
  - @templatical/quality@0.43.2
  - @templatical/renderer@0.43.2
  - @templatical/types@0.43.2

## 0.43.1

### Patch Changes

- @templatical/import-beefree@0.43.1
  - @templatical/import-chamaileon@0.43.1
  - @templatical/import-easy-email-pro@0.43.1
  - @templatical/import-html@0.43.1
  - @templatical/import-mjml@0.43.1
  - @templatical/import-stripo@0.43.1
  - @templatical/import-topol@0.43.1
  - @templatical/import-unlayer@0.43.1
  - @templatical/quality@0.43.1
  - @templatical/renderer@0.43.1
  - @templatical/types@0.43.1

## 0.43.0

### Patch Changes

- be4ac17: Dividers can be a percentage of their column

  `DividerBlock.width` takes `"full"`, a pixel number, or a percentage from `"0%"` to `"100%"` (the new `DividerPercentWidth` type). The renderer writes a percentage straight into `mj-divider`, which MJML renders as a share of the column, so the line shrinks with the column on a phone where a pixel width would overflow. The canvas draws it the same way, and `templatical validate` accepts it. A custom `blockRenderers.divider` must handle the percentage string.

- Updated dependencies [be4ac17]
- Updated dependencies [be4ac17]
- Updated dependencies [be4ac17]
- Updated dependencies [be4ac17]
- Updated dependencies [be4ac17]
- Updated dependencies [be4ac17]
- Updated dependencies [be4ac17]
- Updated dependencies [be4ac17]
  - @templatical/types@0.43.0
  - @templatical/renderer@0.43.0
  - @templatical/import-beefree@0.43.0
  - @templatical/import-easy-email-pro@0.43.0
  - @templatical/import-html@0.43.0
  - @templatical/import-mjml@0.43.0
  - @templatical/import-stripo@0.43.0
  - @templatical/import-topol@0.43.0
  - @templatical/import-unlayer@0.43.0
  - @templatical/import-chamaileon@0.43.0
  - @templatical/quality@0.43.0

## 0.42.1

### Patch Changes

- 46d066e: Live notes survive a plain `live reload`. `live reload --consume-annotations` clears them after the working file was read. A note can name the block that contains its target, and the queue can be edited or deleted one note at a time.
- @templatical/import-beefree@0.42.1
  - @templatical/import-chamaileon@0.42.1
  - @templatical/import-easy-email-pro@0.42.1
  - @templatical/import-html@0.42.1
  - @templatical/import-mjml@0.42.1
  - @templatical/import-stripo@0.42.1
  - @templatical/import-topol@0.42.1
  - @templatical/import-unlayer@0.42.1
  - @templatical/quality@0.42.1
  - @templatical/renderer@0.42.1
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

- Updated dependencies [5758c24]
- Updated dependencies [cb82f7e]
  - @templatical/renderer@0.42.0
  - @templatical/types@0.42.0
  - @templatical/import-html@0.42.0
  - @templatical/import-mjml@0.42.0
  - @templatical/import-beefree@0.42.0
  - @templatical/import-chamaileon@0.42.0
  - @templatical/import-easy-email-pro@0.42.0
  - @templatical/import-stripo@0.42.0
  - @templatical/import-topol@0.42.0
  - @templatical/import-unlayer@0.42.0
  - @templatical/quality@0.42.0

## 0.41.0

### Patch Changes

- @templatical/import-beefree@0.41.0
  - @templatical/import-chamaileon@0.41.0
  - @templatical/import-easy-email-pro@0.41.0
  - @templatical/import-html@0.41.0
  - @templatical/import-mjml@0.41.0
  - @templatical/import-stripo@0.41.0
  - @templatical/import-topol@0.41.0
  - @templatical/import-unlayer@0.41.0
  - @templatical/quality@0.41.0
  - @templatical/renderer@0.41.0
  - @templatical/types@0.41.0

## 0.40.0

### Patch Changes

- Updated dependencies [b7ff7d9]
  - @templatical/types@0.40.0
  - @templatical/renderer@0.40.0
  - @templatical/quality@0.40.0
  - @templatical/import-beefree@0.40.0
  - @templatical/import-chamaileon@0.40.0
  - @templatical/import-easy-email-pro@0.40.0
  - @templatical/import-html@0.40.0
  - @templatical/import-mjml@0.40.0
  - @templatical/import-stripo@0.40.0
  - @templatical/import-topol@0.40.0
  - @templatical/import-unlayer@0.40.0

## 0.39.4

### Patch Changes

- @templatical/import-beefree@0.39.4
  - @templatical/import-chamaileon@0.39.4
  - @templatical/import-easy-email-pro@0.39.4
  - @templatical/import-html@0.39.4
  - @templatical/import-mjml@0.39.4
  - @templatical/import-stripo@0.39.4
  - @templatical/import-topol@0.39.4
  - @templatical/import-unlayer@0.39.4
  - @templatical/quality@0.39.4
  - @templatical/renderer@0.39.4
  - @templatical/types@0.39.4

## 0.39.3

### Patch Changes

- @templatical/import-beefree@0.39.3
  - @templatical/import-chamaileon@0.39.3
  - @templatical/import-easy-email-pro@0.39.3
  - @templatical/import-html@0.39.3
  - @templatical/import-mjml@0.39.3
  - @templatical/import-stripo@0.39.3
  - @templatical/import-topol@0.39.3
  - @templatical/import-unlayer@0.39.3
  - @templatical/quality@0.39.3
  - @templatical/renderer@0.39.3
  - @templatical/types@0.39.3

## 0.39.2

### Patch Changes

- @templatical/import-beefree@0.39.2
  - @templatical/import-chamaileon@0.39.2
  - @templatical/import-easy-email-pro@0.39.2
  - @templatical/import-html@0.39.2
  - @templatical/import-mjml@0.39.2
  - @templatical/import-stripo@0.39.2
  - @templatical/import-topol@0.39.2
  - @templatical/import-unlayer@0.39.2
  - @templatical/quality@0.39.2
  - @templatical/renderer@0.39.2
  - @templatical/types@0.39.2

## 0.39.1

### Patch Changes

- @templatical/import-beefree@0.39.1
  - @templatical/import-chamaileon@0.39.1
  - @templatical/import-easy-email-pro@0.39.1
  - @templatical/import-html@0.39.1
  - @templatical/import-mjml@0.39.1
  - @templatical/import-stripo@0.39.1
  - @templatical/import-topol@0.39.1
  - @templatical/import-unlayer@0.39.1
  - @templatical/quality@0.39.1
  - @templatical/renderer@0.39.1
  - @templatical/types@0.39.1

## 0.39.0

### Patch Changes

- Updated dependencies [a2b4cde]
  - @templatical/types@0.39.0
  - @templatical/import-beefree@0.39.0
  - @templatical/import-chamaileon@0.39.0
  - @templatical/import-easy-email-pro@0.39.0
  - @templatical/import-html@0.39.0
  - @templatical/import-mjml@0.39.0
  - @templatical/import-stripo@0.39.0
  - @templatical/import-topol@0.39.0
  - @templatical/import-unlayer@0.39.0
  - @templatical/quality@0.39.0
  - @templatical/renderer@0.39.0

## 0.38.0

### Minor Changes

- 67cd83d: First release. `@templatical/template-tools` is the CLI and library behind the
  Templatical Agent Skill: `validate`, `render`, `edit`, `import`, `live`,
  `schema` and `list`, each with `--json` output and a documented exit contract
  (`0` success, `1` invalid template, `2` misuse, `3` an optional package is
  missing and the message names the install command).

  Nothing is installed into your project. `render --format html` and `import` ask
  for one optional package when you use them, resolved from your working
  directory so `npx` and a local install agree. `import --list-formats --json`
  reports which converters are resolvable rather than assuming a fixed list.

  It is also a library: `validateTemplate`, `runQualityLint`, `applyOperation`,
  `getColumnCount` and the generated block schema from the package root, plus the
  local live-preview bridge behind the `./live` subpath and the raw schema at
  `./schema.json` — the two pieces needed to generate templates with your own
  model and validate the result. Documented at
  https://docs.templatical.com/api/template-tools.

  The Agent Skill it powers ships as one skill with a thin router: an entry point
  under 4 KB that loads exactly one of 22 playbooks per request, replacing two
  skills totalling 50 KB that loaded everything up front. Its SDK reference is
  fetched from docs.templatical.com rather than packed in, so an answer is never
  older than the site, and the block schema travels with the skill because it is
  contract rather than documentation.

### Patch Changes

- Updated dependencies [67cd83d]
  - @templatical/types@0.38.0
  - @templatical/import-beefree@0.38.0
  - @templatical/import-chamaileon@0.38.0
  - @templatical/import-easy-email-pro@0.38.0
  - @templatical/import-html@0.38.0
  - @templatical/import-mjml@0.38.0
  - @templatical/import-stripo@0.38.0
  - @templatical/import-topol@0.38.0
  - @templatical/import-unlayer@0.38.0
  - @templatical/quality@0.38.0
  - @templatical/renderer@0.38.0
