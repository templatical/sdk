# @templatical/types

## 1.1.0

### Minor Changes

- 7f7dde9: `@templatical/types` exports five helpers that were internal in 1.0, with the types they use:

  - `parseColor(input)` reads hex, `rgb()`/`rgba()` and named colours into the spelling the editor stores, and tells an unset, transparent and unreadable value apart (`ParsedColor`).
  - `migrateBlocks(blocks, schemaVersion)` brings a stored `Block[]`, such as a saved block's `content`, to the current version. Store `CURRENT_SCHEMA_VERSION` with the result.
  - `parseFontFamilies(value)`, `formatFontFamilies(families)` and `isGenericFontFamily(family)` read and write a CSS `font-family` value (`FontFamily`).

## 1.0.3

No changes in this release.

## 1.0.2

No changes in this release.

## 1.0.1

No changes in this release.

## 1.0.0

### Major Changes

- 2edc56a: Breaking changes:

  - Code that calls a `CollaborationProvider`'s `join` itself (a test, or a headless wrapper) must pass `signal` too: `join(templateId, { sessionId, signal: controller.signal }, handlers)` with an `AbortController`. Implementations of `join` need no change.
  - A rejected `join` for the open template now sets the editor's connection to `offline` before it reaches `onError`; it used to leave the connection as it was.

  `CollaborationProvider.join` now receives `signal: AbortSignal` in its session argument, typed as the new `CollaborationJoinSession` (`{ sessionId, signal }`), exported from `@templatical/types` and `@templatical/editor`. The editor aborts it when it no longer wants that join's result: it closed the template (it loads another, or is destroyed), or it called `join` again for the same template after a reconnect. A provider still opening its realtime connection can close it and skip its remaining requests; the editor ignores the rejection that follows. While the template is open, a replaced join's late result is discarded, so the newest join's state and `leave()` win. Once the template is closed, the editor calls a late result's `leave()`, each `leave` at most once, so an abort and `leave()` must be safe together. Providers that ignore `signal` keep working.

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

  - `AiConversationProvider.list(templateId)` resolving to `AiChatMessage[]` is replaced by `list(templateId, params?: AiConversationListParams)` resolving to `AiConversationListResult`, `{ messages: AiChatMessage[]; nextCursor?: string }`. A provider you wrote yourself returns `{ messages }` instead of the array. A call without `limit` is unpaged: it must resolve every message and no `nextCursor`; the editor always calls `list` that way. The editor reports a provider that still resolves a bare array as `ai_provider_error` ("conversation.list must resolve to { messages, nextCursor? }."), and `runAiProviderConformance` fails it, as well as one that returns `nextCursor` for an unpaged call.
  - `AiWireRequest` for the `conversationMessages` route has a required `params` (`{ limit?, cursor? }`). Code that constructs one passes `params: {}` for an unpaged read.

  `AiConversationListParams` is `{ limit?: number; cursor?: string }`, the same shape as `versionHistory.list`'s params. With `limit`, a provider returns at most that many messages (fewer is fine) and a `nextCursor` when more remain, which the caller passes back as `cursor`. Both types are exported from `@templatical/types` and `@templatical/editor`.

  `createHttpAiProvider` sends `limit` and `cursor` as query parameters of `GET …/conversation-messages` and reads an optional string `nextCursor` beside `data`; a `nextCursor` on an unpaged response is an `ai_provider_error`. A backend that returns `{ data }` alone needs no change. `readAiRequest` returns the parsed `params` for that route, refusing a `limit` that isn't decimal digits from 1 to 999,999,999 without a leading zero, or a `cursor` over 1,000 code points, with `invalid_request`; a backend that uses it issues cursors of at most 1,000 code points. The mock provider pages its in-memory history by `limit` and `cursor` and rejects a `limit` that isn't a positive integer.

- 2edc56a: Breaking changes:

  The AI wire's names match the `AiProvider` methods they serve. The server kit mounts no routes, so a backend renames its routes itself; deploy the editor and the backend together.

  - Chat route: `POST /templates/{template}/ai/generate` → `POST /templates/{template}/ai/chat`, and the route name `generate` → `chat` (`AiRouteName`, `AI_ROUTES`, `readAiRequest`'s `route`). Mount the chat handler at the new path and switch on `case "chat"`.
  - Rewrite route: `POST /templates/{template}/ai/rewrite-text` → `POST /templates/{template}/ai/rewrite`, and the route name `rewriteText` → `rewrite`. Mount the rewrite handler at the new path and switch on `case "rewrite"`.
  - `AiGenerateBody` → `AiChatBody`; `AI_GENERATE_FIELDS` → `AI_CHAT_FIELDS` (the multipart field names themselves are unchanged).
  - Rewrite target language: `AiRewriteRequest.language` → `AiRewriteRequest.targetLocale` (`@templatical/types`), and the same rename in the rewrite body (`AiRewriteBody.targetLocale`, the JSON field a backend reads), `RewritePromptInput.targetLocale`, and the `translate` entry of `REWRITE_PRESET_INSTRUCTIONS`, whose placeholder `{language}` → `{targetLocale}`. A backend reading the body directly reads `body.targetLocale`; `readAiRequest` reads only the new field.
  - Route ids: `aiRoutePath(route, { template, message, replayId })` → `aiRoutePath(route, { templateId, messageId, replayId })`, typed by the new exported `AiRouteParams`. `AiRouteMatch.template` → `AiRouteMatch.templateId`, `AiRouteMatch.message` → `AiRouteMatch.messageId`. On `readAiRequest`'s result (`AiWireRequest`), `read.template` → `read.templateId` and, for `undoMessage`, `redoMessage` and `settleReplay`, `read.message` → `read.messageId`. `replayId` is unchanged.
  - `createHttpTranslationProvider({ url, headers?, fetch? })` → `createHttpTranslationProvider({ baseUrl, headers?, credentials?, fetch? })`, typed by the new exported `HttpTranslationProviderOptions`, which shares `baseUrl`, `headers` and `credentials` with `HttpAiProviderOptions`. Rename `url` to `baseUrl` (still the base the route is appended to). `headers` also accepts a plain `Record<string, string>`, and `credentials` is passed to `fetch`.
  - `walkBlocks` from `@templatical/ai-kit/server` → `collectBlockRecords` (same signature), so it no longer shares a name with `@templatical/quality`'s unrelated `walkBlocks`.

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

  - Replace `new SdkError(message, statusCode?, code?, details?)` with `new SdkError(message, { statusCode, code, details, cause })`.
  - Replace `new ThrottledError(message, retryAfterMs, code?, details?)` with `new ThrottledError(message, { retryAfterMs, code, details, cause })`.
  - Replace `error.isNotFound` with `error.statusCode === 404`.
  - Replace `error.isUnauthorized` with `error.statusCode === 401`.
  - Replace `error.isServerError` with `(error.statusCode ?? 0) >= 500`.
  - Refusals formerly thrown as plain `Error` by editor mounting and lifecycle methods now use `SdkError` with `container_not_found`, `invalid_operation`, `not_ready`, or `unmounted`.
  - Missing render methods and renderer packages now throw `SdkError` with `render_unavailable`.
  - Invalid importer source now throws `SdkError` with `invalid_source`.
  - Provider gates and invalid configuration now throw `SdkError` with `provider_disabled`, `not_ready`, or `invalid_config`.
  - Invalid AI request input now throws `SdkError` with `invalid_request` in process; its 422 wire response remains `{ message }` without a code. Codeless AI error responses leave `error.code` undefined except 429, which uses `rate_limited`.
  - Import `SdkError` as a value and `SdkErrorOptions` as a type from `@templatical/editor`.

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

  - `ConversionStatus`, `ImportReportEntry`, `ImportReport` and `ImportResult` now live in `@templatical/types`. Every `@templatical/import-*` package re-exports them, so `import type { ImportResult } from "@templatical/import-unlayer"` (and the same import from the other seven packages) still resolves, to that one definition.
  - `ImportReportEntry.beeFreeModuleType` → `sourceType`.
  - `ImportReportEntry.unlayerContentType` → `sourceType`.
  - `ImportReportEntry.sourceTag` → `sourceType`.
  - `ImportReportEntry.templaticalBlockType` → `blockType`.
  - `ImportResult.customFonts` is now required (an empty array when the source names none).
  - `convertBeeFreeTemplate` and `convertUnlayerTemplate` accept a JSON string. Text that is not JSON throws `SdkError` with code `invalid_source`.

- 2edc56a: Breaking changes:

  - `MediaProvider.importFromUrl(url, folderId?, templateId?)` → `importFromUrl(input)`, where `input` is the new `MediaImportInput` (`{ url: string; folderId?: string | null; templateId?: string }`), exported from `@templatical/types` and `@templatical/editor`. It matches `create`, which already takes `MediaCreateInput`; `false` still hides import. The library leaves `folderId` and `templateId` out when there is no open folder or loaded template, as it does for `create`.
  - `MediaFoldersProvider.move(ids, folderId)` → `MediaFoldersProvider.moveAssets(ids, folderId)`. It stays on the folders provider, so `folders: false` still drops it.

- 2edc56a: Breaking changes:

  - `addBlock(block, sectionId, column, index)` → `addBlock(block, { parent: { sectionId, column }, index })`. Omit `parent` for the top level and `index` to append.
  - `moveBlock(blockId, index, sectionId, column)` → `moveBlock(blockId, { parent: { sectionId, column }, index })`. Omit `parent` for the top level.
  - `findBlockLocation(blockId)` returning `{ targetSectionId?, columnIndex?, index }` → `{ parent: BlockParent | null, index }`. `BlockParent` is exported from core as `{ sectionId: string; column: number }`; wrappers remain layout-only.
  - Core `setContent(content, markDirty?)` → `setContent(content, { markDirty? })`. Omission still marks the editor dirty; the editor instance's `setContent(content)` remains unchanged.
  - `CollaborationMember.userId` → `CollaborationMember.id` (`string | null`). `CollaborationActor.id` and `BlockLockHolder.id` retain their types.
  - `CollaborationActor.type`'s inline union → exported `ActorType = "user" | "guest" | "mcp" | "api" | "ai"`.
  - `CollaborationMember.type: "user" | "guest"` → `Extract<ActorType, "user" | "guest">`.
  - `BlockLockHolder.type: "user" | "guest" | "mcp"` → `Extract<ActorType, "user" | "guest" | "mcp">`.
  - `onResync(revision, actor?)` → `onResync({ revision, actor? })`.
  - `onUnlock(blockId, sessionId, locale?)` → `onUnlock({ blockId, sessionId, locale? })`.
  - `acquireLock(templateId, blockId, locale?)` → `acquireLock({ templateId, blockId, locale? })`; the return type is unchanged.
  - `renewLock(templateId, blockId, locale?)` → `renewLock({ templateId, blockId, locale? })`; the return type is unchanged.
  - `releaseLock(templateId, blockId, locale?)` → `releaseLock({ templateId, blockId, locale? })`; the return type is unchanged.

- 2edc56a: Templatical 1.0: the first stable release. From 1.0 on, a breaking change to a public API, type, stored data, the operations wire format, a default or documented behaviour comes only in a major release. Every package moves to 1.0.0 together. To upgrade from 0.x, install or update the Agent Skill (`npx skills add templatical/sdk`) and ask your coding agent to upgrade Templatical to 1.0; it makes the code changes listed in [Migrating from 0.x](https://docs.templatical.com/guide/migrating-to-1), and that guide's upgrade order (back up stored templates, deploy editors before the backend) is yours to carry out.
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

- 2edc56a: Breaking changes:

  - `locale` → `uiLocale`. Before: `init({ locale: "de" })`. After: `init({ uiLocale: "de" })`. `getLocale` / `setLocale` stay the template's content language.
  - `setTheme(theme)` → `setUiTheme(uiTheme)`. Before: `editor.setTheme("dark")`. After: `editor.setUiTheme("dark")`. The `uiTheme` config key is unchanged; the `theme` config key is renamed to `themeOverrides` (see the theme-token changeset).
  - `onRequestMedia` → `media.onRequest`. Before: `init({ onRequestMedia })`. After: `init({ media: { onRequest } })`. A provider is an object whose `list` is a function; `{ onRequest }` alone never mounts the library, and `onRequest` wins when both are set.
  - `onRemoteChange` → `collaboration.onRemoteChange`. Before: `init({ onRemoteChange })`. After: `init({ collaboration: { onRemoteChange } })`.
  - `branding`, `smallScreenNotice` and `mobileOverrides` → `chrome`. Before: `init({ branding: false, smallScreenNotice: false, mobileOverrides: false })`. After: `init({ chrome: { branding: false, smallScreenNotice: false, mobileOverrides: false } })`. Each stays on unless `false`. `header` stays separate.
  - `socialIconsBaseUrl` → `render.socialIconsBaseUrl`. Before: `init({ socialIconsBaseUrl })`. After: `init({ render: { socialIconsBaseUrl } })`.
  - `htmlBlockPreview` is a boolean only. Before: `init({ htmlBlockPreview: { enabled: true } })`. After: `init({ htmlBlockPreview: true })`. The `HtmlBlockPreviewConfig` type is removed; annotate with `boolean`.
  - `paletteBlocks: []` shows no palette entries. Before, an empty array fell back to the full palette. After: `init({ paletteBlocks: [] })` shows none; omitting the key still shows the full palette. `paletteBlocks` is typed `PaletteEntry[]` (a block type, `"hero"` or `` `custom:${string}` ``) instead of `string[]`; an array annotated `string[]` needs the new type.

- 2edc56a: Breaking changes:

  - Primary tokens: `--tpl-primary-light` → `--tpl-primary-subtle`, `--tpl-chrome-primary-light` → `--tpl-chrome-primary-subtle`, `--tpl-user-primary-light` → `--tpl-user-primary-subtle`, `--tpl-user-dark-primary-light` → `--tpl-user-dark-primary-subtle`. The colour is unchanged.
  - Secondary tokens: `--tpl-secondary-light` → `--tpl-secondary-subtle`, `--tpl-user-secondary-light` → `--tpl-user-secondary-subtle`, `--tpl-user-dark-secondary-light` → `--tpl-user-dark-secondary-subtle`. Secondary has no `--tpl-chrome-*` alias.
  - Success tokens: `--tpl-success-light` → `--tpl-success-subtle`, `--tpl-user-success-light` → `--tpl-user-success-subtle`, `--tpl-user-dark-success-light` → `--tpl-user-dark-success-subtle`.
  - Warning tokens: `--tpl-warning-light` → `--tpl-warning-subtle`, `--tpl-user-warning-light` → `--tpl-user-warning-subtle`, `--tpl-user-dark-warning-light` → `--tpl-user-dark-warning-subtle`.
  - Danger tokens: `--tpl-danger-light` → `--tpl-danger-subtle`, `--tpl-user-danger-light` → `--tpl-user-danger-subtle`, `--tpl-user-dark-danger-light` → `--tpl-user-dark-danger-subtle`.
  - Border tokens: `--tpl-border-light` → `--tpl-border-subtle`, `--tpl-chrome-border-light` → `--tpl-chrome-border-subtle`, `--tpl-user-border-light` → `--tpl-user-border-subtle`, `--tpl-user-dark-border-light` → `--tpl-user-dark-border-subtle`.
  - `ThemeOverrides.primaryLight` → `primarySubtle`. Before: `{ primaryLight: "…" }`. After: `{ primarySubtle: "…" }`.
  - `ThemeOverrides.secondaryLight` → `secondarySubtle`. Before: `{ secondaryLight: "…" }`. After: `{ secondarySubtle: "…" }`.
  - `ThemeOverrides.successLight` → `successSubtle`. Before: `{ successLight: "…" }`. After: `{ successSubtle: "…" }`.
  - `ThemeOverrides.warningLight` → `warningSubtle`. Before: `{ warningLight: "…" }`. After: `{ warningSubtle: "…" }`.
  - `ThemeOverrides.dangerLight` → `dangerSubtle`. Before: `{ dangerLight: "…" }`. After: `{ dangerSubtle: "…" }`.
  - `ThemeOverrides.borderLight` → `borderSubtle`. Before: `{ borderLight: "…" }`. After: `{ borderSubtle: "…" }`.
  - `theme` → `themeOverrides` on `init()`. Before: `init({ theme: { primary: "…" } })`. After: `init({ themeOverrides: { primary: "…" } })`. The `uiTheme` config key is unchanged; the instance method `setTheme` is renamed to `setUiTheme` (see the editor-config changeset).
  - Newly overridable `ThemeOverrides` keys, each a `string`: `baseSize`, `fontFamily`, `onPrimary`, `overlay`, `panelTransition`, `radius`, `radiusLg`, `radiusSm`, `ring`, `shadow`, `shadowLg`, `shadowMd`, `shadowSm`, `shadowXl`, `transition`. Before: the colour and canvas keys only. After: every non-`dark-` `--tpl-user-*` hook the editor stylesheet reads. The seven with no dark variant (`baseSize`, `fontFamily`, `radius`, `radiusSm`, `radiusLg`, `transition`, `panelTransition`) apply their base value in both modes; a `dark` value replaces it in dark mode.
  - `--tpl-user-dark-on-primary`. Before: the dark block did not redeclare `--tpl-on-primary`, so `--tpl-user-on-primary` also painted dark mode. After: `.tpl[data-tpl-theme="dark"]` sets `--tpl-on-primary: var(--tpl-user-dark-on-primary, var(--tpl-bg))`. With neither variable set, dark mode still falls back to `var(--tpl-bg)` and renders as before. A light-only `--tpl-user-on-primary` no longer affects dark mode.

- 2edc56a: Breaking changes:

  - `SocialIconsBlock` → `SocialBlock`
  - `isSocialIcons` → `isSocial`
  - `createSocialIconsBlock` → `createSocialBlock`
  - `SOCIAL_ICONS_BLOCK_DEFAULTS` → `SOCIAL_BLOCK_DEFAULTS`
  - `isCustomBlock` → `isCustom`
  - `MenuItemData` → `MenuItem`
  - `TableRowData` → `TableRow`
  - `TableCellData` → `TableCell`
  - `DividerPercentWidth` → `PercentWidth`

- 2edc56a: Breaking changes:

  - `VersionHistoryProvider.get(templateId, versionId)` → `VersionHistoryProvider.getContent(templateId, versionId)`. The signature is unchanged and still resolves to `TemplateContent`: rename the method on the provider you pass as `init({ versionHistory })` or to `useVersionHistory`.

  The method returns a version's content, not a `TemplateVersion`, and the name now says so.

- 2edc56a: Breaking changes:

  - Backends must stamp `schemaVersion` on every `OperationBatch` they create and echo it unchanged on every `RevisionedBatch` they broadcast or serve for catch-up. The stamp is the schema version of the batch's payloads; use `CURRENT_SCHEMA_VERSION` for content written with this SDK.
    - During a rolling deploy, editors before 1.0 send no `schemaVersion` and send `origin` only as `"ai"`. Until every editor runs 1.0, read them as `body.schemaVersion ?? 0` and `body.origin ?? "edit"`, then refuse batches missing either field. Pass a present `schemaVersion` on as it arrives: `applyOperations` refuses one that isn't an integer from 0 to `CURRENT_SCHEMA_VERSION`. 1.0 editors always send both. Don't pass a missing `schemaVersion` on: `applyOperations` reads an absent or `undefined` `schemaVersion` as the current version, so an older editor's patch would skip the version check. At version 0, an older editor's patch to a table, to a section's `hero` or to a countdown's `backgroundColor`, and its language paths through a wrapper's `children`, are still refused, so deploy the editors together with the backend.
  - Backends must set `origin` to `edit`, `undo`, `redo`, `ai`, or `migration` on their own batches and echo the incoming `origin` on revisioned batches.
  - Backends must pass the incoming batch's `schemaVersion` to `applyOperations(content, ops, { schemaVersion })` so older payloads migrate and unsupported batches are refused. A 0.x call such as `applyOperations(content, ops, { locks, session })` still typechecks; without `schemaVersion` the batch is read as current.
  - `applyOperations` and `invertOperations` now migrate an older or unversioned document before use. `applyOperations` returns content stamped with `CURRENT_SCHEMA_VERSION`. `invertOperations` returns an `Operation[]`; an inverse `setContent` in it carries a `schemaVersion` only when the original `setContent` did. An older `setContent` snapshot is migrated even in a current batch. There is no replacement and no opt-out: a caller that stores `applyOperations`' result stores the `CURRENT_SCHEMA_VERSION` stamp with it, and passes the batch's `schemaVersion` so an older batch is read at its own version.
  - An older batch's partial patch to a block type a migration changed, or its `removeLocale` guard over such a block, is refused with `schema_version_unsupported`. Rebuild the edit or guard from current content and resend it with `schemaVersion: CURRENT_SCHEMA_VERSION`.
  - An unversioned document whose `blocks` is not an array is now refused with `invalid_template`; pass an array, using `blocks: []` for an empty document.

- 2edc56a: Breaking changes:

  - `WrapperBlock.borderRadius: number` → `BorderRadiusValue`: a number for every corner, as before, or a radius per corner (`{ topLeft, topRight, bottomRight, bottomLeft }`), the type `SectionWrapper.borderRadius` already takes. Code that reads a layout wrapper's `borderRadius` as a number handles the per-corner object too.
  - Stored templates need no change: a stored number keeps its meaning and renders the same `border-radius`. Schema step 1 does not touch it.

  The editor canvas draws a per-corner radius on a layout wrapper as the renderer writes it on `mj-wrapper`.

### Minor Changes

- 2edc56a: Table cells can span columns. `TableCell.colSpan` (an integer from 2 to 1000; absent means 1) renders as `colspan` on the cell's `<td>` or `<th>`, and the cells it covers are left out of the row, as in HTML. `@templatical/types` adds `tableColumnCount(block)` (the widest row, counting spans) and `MAX_TABLE_COL_SPAN`; the first-party helpers `cellColSpan(cell)`, `rowSpanTotal(cells)` and `parseHtmlSpan(value)` are on `@templatical/types/internal`, which isn't covered by semver.

  `changeTableSpan(block, rowId, cellId, change, defaultLocale)` merges or splits a cell in every language at once, and `canMergeTableCell` and `canSplitTableCell` (on `@templatical/types/internal`) check whether it can: a cell's `colSpan` is shared structure that a language layer can't override, and merging joins each language's own text. `@templatical/core`'s `useEditor` adds `changeTableSpan(blockId, rowId, cellId, change)`, one undo step, which works from any language view enabled for authoring; a non-default version absent from `localization.locales` is read-only and refuses it. A merge is refused past 1000 columns, and the merged translation is out of date when either cell's was out of date. Otherwise, when either cell showed its untranslated, non-blank default, it is out of date if it differs from the merged default and untranslated if it equals it.

  In the editor, the cell toolbar has **Merge with next cell** and **Split cell**, and the properties panel's column count and its add and remove buttons count spans: removing the last column narrows a cell that spans into it.

  A new structure rule, `structure.table-row-span-mismatch` (warning), reports a row whose cells span fewer columns than the table's widest row. The MJML importer keeps a cell's `colspan` and drops a `rowspan` other than 1, marking the table `approximated`. The template schema (`template-tools` and `ai-kit` copies) gains `colSpan`.

- 2edc56a: `@templatical/types` exports `BlockDefaultsFor<T>`, the type of each `blockDefaults` entry and of each per-block constant such as `BUTTON_BLOCK_DEFAULTS` (a block's fields without `id` and `type`, all optional); the aggregate `DEFAULT_BLOCK_DEFAULTS` is `Required<BlockDefaults>`. `@templatical/core` exports `ConditionPreviewEditor` and `HistoryInterceptorEditor`, the parameter types of `useConditionPreview` and `useHistoryInterceptor`. All three were already part of public signatures but couldn't be imported by name.
- 2edc56a: Breaking changes:

  - Merge-tag and logic-tag values in a table cell that contain `<` or `>` are escaped, as in 0.x: a cell's `{% if a < b %}` reaches the HTML as `{% if a &lt; b %}`. Any other value, such as `{{ email }}` or `{{ x|default('y') }}`, is written as stored. Before this, a value the cell sanitizer kept entity-encoded in its attribute was decoded into live markup. Titles and paragraphs are unchanged. There is no opt-out for table cells: keep markup out of merge-tag values used in a table cell, or put that content in a paragraph or title.

  `convertMergeTagsToValues(html, options?)` takes `{ escapeUnsafeValues?: boolean }`, typed as the new `ConvertMergeTagsOptions` exported from `@templatical/types`; the renderer turns it on for table cells.

### Patch Changes

- 2edc56a: With collaboration, the editor sends no batch and asks for no block lock until the provider's first `join` settles. Before, they could go out while `join` was still running, so a backend that registers the session in `join` refused them. If `join` rejects, what waited is still sent; if the template closes or the page goes away first, unsent edits are.

## 0.67.10

### Patch Changes

- b8a2401: Overlapping `create()` and `load()` calls now land in the order they were made. Before, an answer that arrived late still changed the editor: a `create()` that answered after a newer `load()` attached the new template's id to the loaded template's content, so the next save wrote that content into the new template, and an older `load()` answering late replaced the newer template. An answer that arrives after a newer call's answer was applied still resolves and still fires `onCreated` / `onLoaded`, but leaves the editor on the newer template; a contentless `create()` is passed over the same way once a load or a create with content has replaced the content it stored. Those callbacks therefore report what the provider did, not what is open. The header's save status now follows the open template too, and with collaboration a rename is sent again whenever overlapping answers leave the stored name in doubt.

## 0.67.9

No changes in this release.

## 0.67.8

No changes in this release.

## 0.67.7

No changes in this release.

## 0.67.6

No changes in this release.

## 0.67.5

No changes in this release.

## 0.67.4

### Patch Changes

- df11f89: Add `placeholderTemplate` to custom block definitions for a Liquid canvas stand-in when output depends on a merge tag. Export continues to use `template`. See the [Canvas placeholder](https://docs.templatical.com/guide/custom-blocks#canvas-placeholder) section for the field contract and a self-check.

## 0.67.3

No changes in this release.

## 0.67.2

No changes in this release.

## 0.67.1

No changes in this release.

## 0.67.0

### Minor Changes

- 3a409bd: Breaking changes:

  - An `updateBlockLocale` operation whose `set` writes `mobile` or a path under it now fails with `invalid_operation`, and `template-tools validate` reports such a layer: `mobile` is shared by every language. Write it with an `updateBlock` operation (`set: { mobile: { … } }`) instead.

  Add mobile overrides: `block.mobile` (`MobileOverrides`) replaces a block's padding, font size or alignment on screens up to `MOBILE_BREAKPOINT_PX` (480px). `MOBILE_OVERRIDE_FIELDS` lists which block types take which field; `resolveMobileOverrides`, `applyMobileOverrides` and `mobileDesktopField` are exported from `@templatical/types`. A font size covers every run of text in the block, inline-sized text included, except a run whose inline `font-size` is marked `!important`. `mobile` is shared by every language: a language layer cannot override it (operations engine and `template-tools validate`).

  The renderer writes each block's overrides as `!important` rules under one `@media (max-width: 480px)` block, on a `tpl-m-*` class added to the block's `css-class`. Templates without `mobile` render unchanged.

  In the editor, a Mobile section in the properties panel edits `mobile`: padding, font size and alignment, whichever the block type takes. Each set field shows a Mobile marker and a reset; the rest of the panel edits the block's own values in either viewport. The canvas shows the mobile values in the Mobile viewport, and the test-email preview once its viewport switch is on Mobile. Core's `updateBlock` refuses a `mobile` change while any language holds a lock on the block.

  New lint rule `structure.mobile-override-ignored` (warning) reports a `mobile` field phones never see: one the block type doesn't take, an unusable value, or a hero section's padding.

  The BeeFree importer now maps a module's `descriptor.mobileStyle` padding, font size and alignment to `mobile` instead of dropping them; anything else it can't carry is named in a "Mobile styles dropped" note and makes the module `approximated` (an HTML fallback keeps its `html-fallback` status).

## 0.66.4

No changes in this release.

## 0.66.3

No changes in this release.

## 0.66.2

No changes in this release.

## 0.66.1

No changes in this release.

## 0.66.0

No changes in this release.

## 0.65.3

No changes in this release.

## 0.65.2

### Patch Changes

- cb6c212: A YouTube or Vimeo URL with an upper-case scheme or host, such as `HTTPS://WWW.YOUTUBE.COM/watch?v=…` pasted from the address bar, now renders in the email. The canvas already showed its thumbnail, but the renderer matched hosts case-sensitively and left the video out of the sent email. The editor and the renderer now share one parser, `parseVideoUrl` and `getVideoThumbnail` in `@templatical/types`, so the canvas, previews and email agree on which videos appear. The parser now also checks the actual host: a look-alike such as `https://notyoutube.com/watch?v=…` no longer gets a YouTube thumbnail, and a subdomain (`m.youtube.com`, `player.vimeo.com`), a `youtube-nocookie.com` embed or a `watch` link with `v` after another parameter now does.

## 0.65.1

No changes in this release.

## 0.65.0

### Minor Changes

- d59a757: Breaking changes:

  - A block without `visibility` now counts as `{ desktop: true, mobile: true }` in language layers. A language-view `visibility` edit on such a block stores only the switch it changes, `l10n.<lang>.set["visibility.desktop"]`, instead of the whole `l10n.<lang>.set.visibility` object, and a later change to the default's other switch reaches that language. Read a language's visibility from the projection (`localizeBlock` or `resolveLocale`), not from `l10n.<lang>.set.visibility`.
  - `updateBlockLocale` accepts `set` leaves `visibility.desktop` and `visibility.mobile` on a block without `visibility`, where it used to fail with `invalid_operation`. `writePath`, `pruneLocaleOrphans`, `validateTemplate` and `setDefaultLocale` resolve these leaves against the new `IMPLIED_LOCALE_DEFAULTS` export, so removing the default's `visibility` (`unset: ["visibility"]`) keeps them. Code that applies layers itself should start from `withImpliedLocaleDefaults(block)`.
  - An existing whole-object override, `l10n.<lang>.set.visibility`, needs no migration and keeps rendering through `localizeBlock` and `resolveLocale`. It stays whole until an edit in that language changes `visibility`: returning one switch to the default (or `updateBlockLocale` with `unset: ["visibility"]` and `set` on the other leaf) leaves only the other switch, and an edit that clears `visibility`, or changes it to a value equal to the default, removes the override. Setting the value the override already holds is no change and keeps it.

  A language-view edit never writes to the default's `visibility`, so it needs only that language's lock.

- c43b9f9: Breaking changes:

  - `updateBlock` and `updateSettings` take a new optional `expectNoPrune` boolean, and every update inverse from `invertOperations` now carries `expectNoPrune: true`, so collaboration undo and redo batches send it. With `true`, the engine refuses the update (`precondition_failed`) when it would drop a language's `text` or `set` entry that resolves now. A backend that applies batches with `applyOperations` from this version gets the check without changes. A backend with its own engine must implement it: refuse the update when an entry its locale pruning removes resolved before the update.
  - Element ids containing `.` or `/` (menu items, social icons, table rows and cells) are refused wherever an operation writes one. An id a block already held is no longer exempt, so `updateBlock` on such a block and a `setContent` that keeps one now fail with `invalid_operation`. Rename such ids before loading a template saved with them, keeping each new id unique within its list (for example `.` and `/` to `-`, or another name when that id is taken), and rename the language paths that name them in each `l10n` layer the same way (`items.a/b.text` becomes `items.a-b.text`), or the next update prunes those translations. `validateTemplate` and `elementIdIssues` list them. `deleteBlock` still removes such a block.

  Fixes:

  - Undoing an item add, such as a new menu item, no longer deletes a translation or language override another session wrote for that item afterwards. The undo is refused and skipped with the usual notice.
  - The `@templatical/ai-kit` operations guide (the editing prompt) covers `expectNoPrune` and the refusal of element ids containing `.` or `/`.

## 0.64.2

No changes in this release.

## 0.64.1

### Patch Changes

- a9a0166: Fix five renderer defects found in a full-package review:

  - A paragraph's `paragraphSpacing` that isn't a finite number now renders with the built-in gap. A string value used to be written into `<mj-style>` unescaped, which could close it and add markup even with `allowHtmlBlocks: false`.
  - A fractional `paragraphSpacing` (for example `4.5`, which the editor's spacing field accepts) now renders at its exact value under the class `tpl-rich-text-4_5`. The old class `tpl-rich-text-4.5` was an invalid selector, so no rule ever matched it and the gap fell back to MJML's 13px paragraph margin. It was never a working contract, so this is a fix, not a breaking change: integer gaps keep their classes (`tpl-rich-text-8`), and a custom paragraph renderer that calls `richTextGapClass` gets the new form automatically. `@templatical/import-mjml` reads both `tpl-rich-text-4_5` and the older `tpl-rich-text-4.5` back as a gap of 4.5.
  - `resolveParagraphGap` moves to `@templatical/types`; `@templatical/renderer` still exports it. The editor canvas now uses it too, so a stored gap that isn't a finite number draws the built-in gap on the canvas, as it renders in the email.
  - A menu block's `color` goes through `escapeCssValue`, like every other CSS-valued attribute, so a `;` in it can no longer add a CSS declaration.
  - A decorative image no longer emits `role="presentation"` on `mj-image`. MJML accepts no `role` there: soft validation dropped it, and `validationLevel: "strict"` threw. The empty `alt` still marks the image decorative.
  - A custom-block stylesheet keeps a `<` that opens no tag, so range media queries such as `@media (width < 600px)` match. A `<` that could open a tag is still rewritten: before a letter, the letter becomes its CSS escape (`(400px<width)` → `(400px<\77 idth)`, still the same query), and before `/`, `!` or `?` the `<` becomes `\3c `. A stylesheet still can't close its `<mj-style>`.

- 7f72b89: Fix `@templatical/types` defects found in a full review of the package:

  - Templates created from one `templateDefaults` object no longer share its nested settings: adding a locale to one template no longer adds it to the others or to the defaults.
  - Section block defaults give copied child blocks fresh ids, so two sections inserted from the same defaults no longer contain blocks with duplicate ids. A section created with `columns` and no `children` gets one empty column per column of the layout, instead of a single column.
  - A font family name containing `"` is written with the CSS escape `\22 `, so it can't end a double-quoted `style` attribute. Before, `@templatical/import-html` and `@templatical/import-unlayer` wrote it unescaped into imported markup.
  - `updateBlockLocale` rejects a section `wrapper` override for a section that already sits inside a wrapper, as `updateBlock` already did.
  - `invertOperations` builds its undo guard from the keys an update actually applied, so an update with a `set` entry whose value is `undefined` no longer makes undo fail.
  - `localeStrings` returns `targets`, each string's stored translation at extraction, as plain JSON. Pass it to `applyLocaleStrings` and a translation edited while the provider worked is rejected as `target_changed` instead of being overwritten by the late response; the editor passes it. Without `targets`, `applyLocaleStrings` behaves as before.
  - `localeStrings` keeps a field's base text eligible when a parent override keeps that text and changes only something else, such as a link.
  - A protected term masked in an HTML attribute must stay in that attribute; a translation that moves it into text is rejected as `tags_changed`.
  - A merge-tag syntax regex with the `u` or `v` flag that matches an empty string no longer hangs extraction before an emoji.

## 0.64.0

### Minor Changes

- c81a556: Breaking changes:

  - In `@templatical/quality`, the `message` of `structure.duplicate-block-id` in `getStructureMessages`/`StructureMessageMap` and `deliverability.low-text` in `getDeliverabilityMessages`/`DeliverabilityMessageMap` changes from `string` to `PluralString`. Read the text through `formatStructureMessage(locale, ruleId, params)` or `formatDeliverabilityMessage(locale, ruleId, params)`, which return strings, or pass the entry to `plural()` from `@templatical/types`.

  `init({ locale })` accepts `pl`, `ro`, `ru` and `tr` (Polish, Romanian, Russian, Turkish), which fell back to English before. The editor, the media library and `@templatical/quality`'s issue messages and vague-text dictionaries ship all four. The new translations are machine-drafted and reviewed; native-speaker corrections are welcome.

  Counted strings in every locale follow that language's plural rules. The selection bar reads "1 block selected" / "2 blocks selected" instead of "2 block(s) selected", media usage reads "Used in 2 templates", French shows "0 réponse" for a thread with no replies, and German shows "vor 1 Tag".

  `@templatical/types` exports `PluralString` (`{ one, few?, many?, other }`) and `plural(entry, count, locale, params?)`, which picks a form with `Intl.PluralRules` and falls back to `other`.

- 842268a: Saved-block providers can optionally supply `listCategories()` to show a fixed category list in the save and rename controls. Providers can optionally use `onInserted(block, { blockIds })` to observe successful canvas inserts and the fresh IDs of inserted top-level blocks. Existing providers continue to work without either member.

## 0.63.5

### Patch Changes

- eb57dad: Inline font choices in paragraph and title rich text use their fallback stack in the email and editor canvas. Encoded declaration separators and quoted CSS font escapes preserve the intended styles, and a single title paragraph keeps its font on the heading. Title headings retain font priority and respect later `font` shorthands; unknown escaped apostrophe names keep their decoded family and fallback. The edit surface applies the same stack without changing stored rich text. Existing inline stacks keep their specified fallbacks.
- a0d6940: Classic Outlook for Windows now shows the intended line spacing in paragraphs, titles, menus, tables and buttons through `mso-line-height-alt` pixel declarations. Browsers keep their existing line-height values.

## 0.63.4

No changes in this release.

## 0.63.3

No changes in this release.

## 0.63.2

### Patch Changes

- f658642: Remove the unused named `SdkErrorCode` members `invalid_credentials`, `token_invalid`, `token_revoked`, `browser_not_allowed`, `token_scope_mismatch`, `user_required`, `not_author`, `mcp_not_allowed`, `recipient_not_allowed`, and `send_failed`. Provider-defined code strings remain accepted through the open string type (`string & {}`), so assigning or comparing one of these strings still typechecks. A type that extracts one from the union, such as `Extract<SdkErrorCode, "user_required">`, now resolves to `never`; use the literal type (`"user_required"`) instead.

## 0.63.1

### Patch Changes

- 5bc6b4a: A countdown's `targetDate` is now read as wall-clock time in its `timezone` everywhere. The type documents it as `YYYY-MM-DDTHH:mm` read in `timezone`, which is the value the editor's date field writes. Three places changed:

  - The canvas preview and the alt text read that value in the block's timezone. They used to read it in the browser's timezone, so an author outside that zone saw a shifted countdown and alt text.
  - A `targetDate` that carries `Z` or an offset is read as that instant.
  - The date field shows a `targetDate` with `Z` or an offset as wall time in the block's timezone. Before, the field rendered empty.

  Two new `@templatical/types` exports cover this: `countdownTargetTime(block)` returns the instant in epoch milliseconds, or `null`, and `countdownWallTime(block)` returns the `YYYY-MM-DDTHH:mm` value, or `""`. The docs and the agent skill no longer write `targetDate` with an offset.

## 0.63.0

### Minor Changes

- 08a36b4: Countdown blocks work with `init({ countdown: { imageUrl } })`: the provider makes the block insertable, previews its image on the canvas, and supplies the image URL for local MJML and HTML exports. Headless callers can use `renderCountdownImage` to render the same localized image markup.

## 0.62.2

No changes in this release.

## 0.62.1

No changes in this release.

## 0.62.0

### Patch Changes

- 451aa06: Remove the unreleased Templatical Cloud integration. The SDK is configured through `init()` alone: every storage feature is a provider you pass to it (`templates`, `comments`, `versionHistory`, `savedBlocks`, `media`, `testEmail`, `render`, `ai`, `collaboration`). This drops `initCloud()`, `getSupportedCloudLocales()`, the `@templatical/core/cloud` subpath and the Cloud wire types in `@templatical/types`, and `pusher-js` is no longer a peer dependency.

## 0.61.0

No changes in this release.

## 0.60.4

No changes in this release.

## 0.60.3

No changes in this release.

## 0.60.2

No changes in this release.

## 0.60.1

### Patch Changes

- 314646d: Fix the custom social icon regression (#1214): a social icon can be your own image, `platform: "custom"` with an `imageUrl`, in the same row as the built-in icons, so an imported custom icon no longer has to lose either its image or its place in the row.

  `SocialIcon` is now `BuiltInSocialIcon | CustomSocialIcon`. A `CustomSocialIcon` is `{ id, platform: "custom", url, imageUrl, alt? }`: `imageUrl` is the icon image and `alt` the text a screen reader reads in its place. The renderer writes it as an `mj-social-element` with `src`, `alt` and `href`, at the block's icon size, with no network name, so none of MJML's network colors apply, with square corners, and with the class `tpl-social-custom`, which marks it as a custom icon for the MJML importer. The block's `iconStyle` and `iconTone` don't change a custom image: it is shown as it is, as wide as `iconSize` and in its own proportions. A custom icon with an empty `imageUrl` is left out of the email. Stored templates without a custom icon render exactly as before.

  In the editor, an icon's platform list ends with **Custom icon**, which shows an image field, an alt text field and the link. The image field has the image block's Browse button and drag-and-drop upload, through the same `onRequestMedia` handler, so a host that handles images there needs no change. The canvas draws the image as the email does: as wide as the icon size, in its own proportions.

  `@templatical/quality` adds two rules: `structure.social-icon-missing-image` (structure, error) for a custom icon with no image, and `a11y.social-icon-missing-alt` (accessibility, warning) for one with no alt text. The compatibility image checks also read a custom icon's `imageUrl`. In a localized template, a custom icon's `alt` is translatable (`TRANSLATABLE_FIELDS.social` is `["icons.*.alt"]`). The JSON schemas in `@templatical/template-tools` and `@templatical/ai-kit` describe the new icon.

  The TypeScript changes to `SocialIcon`, `SocialPlatform`, `SOCIAL_ICON_GLYPHS` and `socialIconColors()` are listed in their own entry.

- 314646d: Breaking changes:

  - `SocialPlatform` gains `"custom"`, which has no glyph. A map keyed by every platform with a glyph should use the new `BuiltInSocialPlatform` (`Exclude<SocialPlatform, "custom">`) instead of `SocialPlatform`.
  - `SOCIAL_ICON_GLYPHS` is keyed by `BuiltInSocialPlatform`, and `socialIconColors()` takes a `BuiltInSocialPlatform`. Check `icon.platform !== "custom"` before passing an icon's platform to either.
  - `SocialIcon` is now `BuiltInSocialIcon | CustomSocialIcon`, so code that builds an icon object needs one of those two shapes. A `CustomSocialIcon` is `{ id, platform: "custom", url, imageUrl, alt? }`.

  These are TypeScript-only: stored templates are unaffected, and every existing icon is a valid `BuiltInSocialIcon`.

## 0.60.0

### Minor Changes

- 6f5fbb7: A button label can set its line height, and a wrapped label keeps it on every line.

  `ButtonBlock.lineHeight` is the label's line height as a multiple of its font size. Omit it and the button renders at `BUTTON_LINE_HEIGHT` (1.2), as a stored button does today. `buttonLineHeight(block)` is that value, or 1.2 when the stored number is not finite and above 0. The renderer writes it on `mj-button` as a percentage (`2` is `line-height="200%"`), and the canvas uses the same number, so each wrapped line gets it. The toolbar's Line height control offers the same stops as a paragraph; choosing 1.2 clears the field.

  The BeeFree importer and the MJML importer read `line-height` into `lineHeight`: a percentage is that number over 100, a unitless number is itself, and a px length is that many pixels divided by the font size, rounded to two decimals. A value that rounds to 1.2, or that is missing, unreadable or not above 0, leaves the field unset. BeeFree no longer imitates a taller line box by adding padding; `buttonPadding` is the source padding as read.

- 6f5fbb7: A button can take a percentage of its column.

  `ButtonBlock.width` accepts a percentage such as `"40%"`. The renderer writes that string on `mj-button` as `width="40%"` and adds the `tpl-button-full` class, so the link fills the button. In the editor, Custom width has a px | % control. The BeeFree importer and the MJML importer store a percentage between 0 and 100 as that string; `100%` stays `"full"`. `parsePercentWidth` reads a stored percentage, and `roundHundredths` rounds a share to two decimals.

- 6f5fbb7: A section can set each column's share of the row. The section settings show one percentage field per column, and the canvas draws that split.

  `SectionBlock.columnWidths` is one number per column. The numbers are scaled to 100, so `[1, 1, 2]` is 25% / 25% / 50%, and the last column absorbs the rounding so the row totals 100. It overrides the layout preset. `columns` still sets how many columns there are. A length that doesn't match, or a value that isn't a finite number above 0, is ignored: the preset's split renders, and `structure.column-widths-ignored` names the reason. The BeeFree importer and the MJML importer store a 2–4 column ratio that isn't a preset as the even layout plus these widths. Five or more columns still flatten.

## 0.59.2

### Patch Changes

- 0a6f8eb: Previews that show what `resolvePreview` returned now render resolved tags as plain text. A tag resolved in place, whose `data-merge-tag` attribute holds the value instead of the token (what a host gets by rendering the whole string through its template engine), shows that value with no merge-tag highlight in preview mode and in the test-email dialog, and a logic tag the host evaluated shows no badge. Before, every resolved value rendered as a highlighted merge-tag chip. A tag whose attribute still holds a token keeps its label and highlight, and unresolved previews (no resolver, or the fallback after a failure) are unchanged, including the Sample/Label switch. Adds `unwrapHtmlResolvedMergeTags` to `@templatical/types`.

## 0.59.1

### Patch Changes

- f1ef192: Add `PreviewSurface` (`"preview" | "test-email"`) and the required `PreviewResolveContext.surface`, so a resolver knows whether the editor's preview mode or the test-email dialog is calling. Read `surface`, not the presence of `recipient`, to tell them apart: the dialog leaves `recipient` out while its recipient field is empty. A resolver the editor calls needs no change; code that builds a `PreviewResolveContext` itself, such as a test that calls its own resolver, adds `surface: "preview"` or `surface: "test-email"`.

## 0.59.0

### Minor Changes

- 4c545b1: Add `PreviewResolveTrigger` (`"open" | "refresh" | "recipient" | "locale"`), the required `PreviewResolveContext.trigger`, and the `refreshPreview()` instance method. A Refresh preview button is available in preview mode and the test-email dialog when `resolvePreview` is configured. A resolver the editor calls needs no change; code that builds a `PreviewResolveContext` itself, such as a test that calls its own resolver, adds `trigger: "open"`. A failed re-resolve now shows the unresolved template instead of stale resolved content, opening the test-email dialog makes one resolver call with its seeded recipient, and a test-email recipient change always waits 500 ms, including before the first answer lands.

## 0.58.0

No changes in this release.

## 0.57.2

### Patch Changes

- 27eb4be: A locale operation (`updateBlockLocale`, `updateSettingsLocale`) writes only to the block's or settings' own `l10n` layer for that language. A layer inherited through the object's prototype is no longer reused and changed in place; the edit gets a fresh own layer instead.

## 0.57.1

### Patch Changes

- 36bc74f: cloneBlock serializes a block tree once and remints IDs throughout the copy.
  MJML table inference imports only rows owned by the outer table and keeps nested table markup inside its cell.
  HTML layout table classification stops at the first content tag or cell with an element child.
  Topol unsupported nodes are preserved as compact JSON.
  Topol social imports each platform and URL pair once and notes how many repeats it dropped.
  Chamaileon report notes quote at most 80 characters of document expressions and values, adding an ellipsis when truncated.
  Easy Email Pro report notes quote at most 80 characters of document attribute values, adding an ellipsis when truncated.
  Easy Email Pro makes a `$var()` replacement only while the attribute stays within 65,536 characters; a reference that would exceed that stays verbatim and counts as unresolved, and literal text is never cut.
  BeeFree keeps a text or social-icon `font-weight` only when it is `normal`, `bold`, `bolder`, `lighter`, a CSS-wide keyword or a number from 1 to 1000, and drops a text `font-family` stack over 256 characters with an approximated note.
- c05e2a8: Custom-block Liquid renders now have budgets: `createCustomBlockLiquid` sets `memoryLimit` to `CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT` (`1e7`) and `renderLimit` to `CUSTOM_BLOCK_LIQUID_RENDER_LIMIT` (2000 ms), both exported from `@templatical/types`, so a template such as a loop over `(1..1000000000)` fails with a Liquid limit error in the editor, `renderToMjml` and `custom-block validate` instead of exhausting memory. Data-source preview recipes render with the same limits.

  `template-tools custom-block validate` rejects a repeatable `minItems` or `maxItems` above 100 (`field.items-limit`), and specimen lists never hold more than 100 items. A `dataSourcePreview` response larger than 1 MiB of decoded data is cancelled and the fetch fails.

  `templatical live reload` and `live stop` act only after the server on the pidfile's port answers `GET /identity` with this directory and the pidfile's pid, and `live stop` exits it with `POST /shutdown` and sends no signal: when that request fails, it exits 2 naming the pid and keeps the pidfile. A live server started by an earlier version has no `/identity`, so the new `live reload` and `live stop` refuse its pidfile: stop that server with Ctrl-C (or the earlier version's `live stop`) before upgrading, then run `live` again. A pidfile with a non-positive pid or an out-of-range port is ignored, and `live` refuses to start over a pidfile whose process is running but doesn't answer as this workspace's server, naming the pidfile to delete if that process isn't a live server. A live preview page that stops reading receives only the latest pending update, and `openBrowser` opens only `http:` and `https:` URLs, through `rundll32.exe` on Windows rather than `cmd`.

## 0.57.0

### Minor Changes

- 0bdfeac: Breaking changes:

  - `deleteBlock` and `moveBlock` refuse a section or wrapper while another session holds a lock on any block inside it. There is no override: wait for the lock to be released, or move the unlocked blocks out first.
  - `updateBlock` on a section refuses a `type` change or a `children` rewrite that would remove or overwrite a block another session has locked. Wait for the lock to be released.
  - `updateBlock` on a section refuses incoming `children` whose ids are locked by another session, already used outside that section, or repeated within the incoming children. Give new children unique ids that aren't in use elsewhere.
  - A `moveBlock` or `deleteBlock` on a wrapper with a peer-locked descendant now fails with `lock_held` before its `expect` is checked, so a stale `expect` there returns `lock_held` instead of `precondition_failed`. Handle `lock_held` as well as `precondition_failed` when retrying.
  - `addBlock` checks a new wrapper's children for duplicate ids, so a wrapper whose child reuses an existing id, or repeats an id among its own children, fails with `block_exists`. Give every block in the wrapper a unique id before adding it.
  - With a language selected, a section rewrite that would leave duplicate ids once existing children are restored is refused. Send a rewrite whose restored tree keeps every id unique.

  Lock checks now reach descendants of wrappers as well as section columns. In the default language, a rewrite that moves a block out of its section is accepted.

- a2f3ed8: Breaking changes:

  - `addBlock` no longer accepts a wrapper with a `{ sectionId, column }` parent. Add wrappers at the top level with `parent: null`.
  - `moveBlock` no longer accepts a wrapper with a `{ sectionId, column }` parent. Move wrappers to the top level with `parent: null`.
  - A malformed `moveBlock.expect.parent` is refused as `invalid_operation` at the shape check instead of failing as `precondition_failed`. Send `null`, `{ sectionId, column }` or `{ wrapperId }`.
  - `addBlock`, `moveBlock` and `updateBlock` refuse a section with `section.wrapper` inside a layout wrapper. Keep the section at the top level or remove its own wrapper before placing it inside one. `validateLayout` rejects the same nesting.

  Operations can address wrapper children with `{ wrapperId }` while existing section-column addresses keep their wire shape. The engine, inverses, collaboration diffs, AI feedback and CLI apply wrapper-child edits with placement, lock and hidden-slot checks.

### Patch Changes

- ad58b8e: The canvas draws a button at the same height as the export (#1144). The renderer now writes `line-height="120%"` explicitly; compiled HTML is unchanged.
- 0511bb6: `resolveLocale` copies each block once, so resolving a deeply nested template takes time in proportion to its size. Masking merge tags with a custom syntax runs each regex once per match instead of again on every tag.

  The renderer writes every `<` in a custom-block stylesheet as the CSS escape `\3c `, so a stylesheet from `renderedStylesheet` or `getCustomBlockStylesheet` can't close its `<mj-style>` or add MJML elements. A stylesheet without `<` renders unchanged.

## 0.56.1

No changes in this release.

## 0.56.0

### Minor Changes

- 5744da5: `displayConditions.onRequest` lets a host open its own condition builder. The callback receives a copy of the block and, when one is set, the current condition including opaque `data`. `null` cancels. `conditions` is optional. With `onRequest` set, `conditions` and `allowCustom` are ignored. `DisplayCondition.data` round-trips through the template.
- f9de817: A section wrapper or a layout wrapper can span the recipient's window. Set `fullWidth: true` on `section.wrapper` or on a layout `wrapper` block and the renderer emits MJML's `full-width="full-width"` on that `mj-wrapper`: the band's background color and background image run edge to edge, and the section or the wrapper's children stay at `settings.width`. Omit `fullWidth`, or set it `false`, and the band stays the email width, exactly as before. A corner radius is not rendered while full width is on; the stored radius remains and comes back when full width is off.

  In the editor, **Full-width background** in a section's Background panel sets this. With no wrapper yet, turning it on moves the section's own background color and image onto a new wrapper and clears them on the section. While the switch is on, that panel's color and image edit the band, and **Content background** sets the section fill. Turning it off clears the flag; a wrapper that holds only that band is removed and its color and image return to the section, unless the section already has a content fill, which keeps the wrapper so neither color is discarded. The Wrapper panel shows the same switch and the same band color and image. A layout wrapper block has the same switch on its Background panel. On the canvas, and in preview, the band reaches the edges of the pane while the content stays at the email width.

  This is the band people migrating from Topol have been asking for (sdk#1105). Importers set `fullWidth` when the source states that band.

- 2466654: Breaking changes:

  - `ColumnLayout` gains `"4"`, `"1-3"`, `"3-1"` and `"1-2-1"`. Code that switches over every layout value, or validates `section.columns` against the previous five, must handle these four values. There is no replacement value: a section may now have four columns.

  Section columns accept four more layouts: `"4"` (four equal columns, 25% each), `"1-3"` (25/75), `"3-1"` (75/25), and `"1-2-1"` (25/50/25). A four-column section stacks to one column on mobile, the same as the two- and three-column layouts. `stackOnMobile: false` keeps any of these layouts side by side.

- be84dd0: Spread syntax presets with matching value and logic patterns use the built-in linear merge-tag scanner across localization and editor parsing. Different pattern sources or flags other than `g` and `y` keep custom regex matching. `@templatical/types` exports `builtInPresetOf(syntax)`, which returns the built-in preset name whose patterns a syntax uses.

## 0.55.0

### Minor Changes

- 200ab00: Two optional block fields. Leaving either out renders exactly as before.

  - **Button `fontWeight`:** `"regular"` (400), `"medium"` (500) or `"bold"` (700), rendered as `mj-button font-weight`. Without it the label stays bold. The editor's button settings offer Regular, Medium and Bold (choosing Bold clears the field), with labels in all eight locales.
  - **Image `fluidOnMobile`:** `true` always emits MJML `fluid-on-mobile="true"` and `false` never does. Without it an image still goes full width on a phone only when it fills its column on desktop; video thumbnails are unchanged. The editor's image settings offer Automatic, Always and Never, with labels in all eight locales.

  The JSON schema, the `template-tools` validator and the agent skill's block guide include both fields.

- 9151730: Built-in merge-tag scanning, merge-tag span handling, and CSS rule parsing complete in linear time on malformed template input. Pixel value parsers reject long invalid whitespace suffixes without super-linear backtracking.
  The types package exports `scanSyntaxMatches`, `scanCombinedSyntaxMatches`, and `SyntaxMatch`.
- e784e63: `SocialPlatform` includes `xing`. Social icon blocks can use a XING icon, drawn from the same glyph as the other platforms, in the editor and in every rendered style and tone.

  BeeFree, MJML, Stripo, Unlayer, Topol and Chamaileon imports map a Xing icon onto `xing`. A BeeFree icon is recognized from its id, name, alt, title or a `xing.com` link, instead of being kept as an image.

## 0.54.2

### Patch Changes

- a72fbd8: Title blocks now unwrap paragraphs with quoted attributes correctly in the editor and rendered email. The editor sanitizes title HTML after unwrapping to close a script-injection path in the canvas. `findOpenTagEnd` now treats a quote inside an unquoted attribute value as an ordinary character, as HTML does.

## 0.54.1

No changes in this release.

## 0.54.0

No changes in this release.

## 0.53.0

### Minor Changes

- cef9348: Language versions and translation in the template model

  Breaking changes:

  - TypeScript producers must set the now required `AiRequestBase.locale` and `AiRewriteRequest.locale` to the active language, or `null` in the default view, and `CollaborationRemoteChange.locale` to the first locale operation's language in a batch, excluding `setDefaultLocale`, or `null` when there is none. Code that builds these objects must set them even without localization enabled.
  - An element id containing `.` or `/` (on a menu item, social icon, table row or table cell) now fails `validateTemplate`, and `addBlock`, `updateBlock` and `setContent` refuse to add one with `invalid_operation`. `elementIdIssues(content)` lists them; rename each.

  Apart from such ids, existing templates need no migration. Keep every `@templatical/*` package on the same version.

  - **Model:** `settings.locales` lists the language versions. Each block's and the settings' `l10n[locale]` layer holds translated `text` (`{ value, sourceHash }`), property overrides in `set`, and `hidden`. `resolveLocale(content, locale, options?: { missing?: "throw" | "default" })` projects one version, layouts included; an unknown version throws `unknown_locale` unless `missing: "default"`, which projects the document's default. `localeCoverage` and `sourceHash` report missing and out-of-date text.
  - **Operations:** `addLocale`, `removeLocale`, `setDefaultLocale`, `updateBlockLocale` and `updateSettingsLocale`, with inverses from `invertOperations` and a `locale` on locks. `setDefaultLocale` keeps the former default's text as its translation. `createSetDefaultLocaleOperation(content, locale, definitions?)` records custom text fields on the operation, so it replays without definitions. `defaultLocaleGaps` lists the fields with a nonempty default that would keep the current default's value, and `localeHiddenBlocks` the hidden blocks that refuse the change.
  - **Translation:** `TranslationProvider`, `TranslationRequest`, `TranslationResult`, `TranslationErrorCode` and `LocaleString`, with `maskTags`, `unmaskTags`, `localeStrings` and `applyLocaleStrings`. They mask merge tags, logic tags and `doNotTranslate` terms, and check them exactly on return.
  - **Also:** `Comment.locale` and `CommentInput.locale`, and `isSafeUrlAttribute(name, value): boolean`, the URL policy that the editor's sanitizer and `template-tools strings import` share.

  See [Localized templates](https://docs.templatical.com/guide/localized-templates) and [Locale operations](https://docs.templatical.com/api/operations#locale-operations).

## 0.52.1

### Patch Changes

- 2da7d6a: Custom-block `{% cycle %}` output is HTML-escaped once with liquidjs 10.30.1

  liquidjs 10.30.1 applies `outputEscape` to `{% echo %}` and `{% cycle %}` itself. `createCustomBlockLiquid` also registered its own escaping `cycle` tag, so with 10.30.1 every `{% cycle %}` value in a custom-block template was escaped twice (`<b>` rendered as `&amp;lt;b&amp;gt;`) by `renderToMjml(content, { customBlocks })` and by `templatical custom-block`. Their `^10.30.0` range admits 10.30.1, so fresh installs already resolved it. The editor bundles its own liquidjs and was not affected.

  `createCustomBlockLiquid` now registers no tags of its own and relies on liquidjs's `outputEscape` for `{{ }}`, `{% echo %}`, `{% liquid %}` echo and `{% cycle %}`.

  - The optional `liquidjs` peer range of `@templatical/types` and `@templatical/renderer` is now `^10.30.1`. With 10.30.0, `{% echo %}` and `{% cycle %}` print their values unescaped, so upgrade `liquidjs` to `^10.30.1` in the project that renders custom blocks.
  - A final `| raw` on a cycle candidate (`{% cycle body | raw, other %}`) opts that value out of escaping.
  - Falsy cycle candidates print as stock liquidjs prints them: `{% cycle 0, 1 %}` renders `0`, then `1`.
  - `CustomBlockLiquidModule` requires only `Liquid`; passing the whole `liquidjs` module works as before.

## 0.52.0

### Minor Changes

- 9881028: Custom block fields are HTML-escaped in templates

  `{{ }}`, `{% echo %}`, `{% liquid %}` echo and `{% cycle %}` output in a custom block's template is now HTML-escaped: `&`, `<`, `>`, `"` and `'` become `&amp;`, `&lt;`, `&gt;`, `&#34;` and `&#39;`. To keep HTML from a field, write `{{ field | raw }}`. Remove explicit `| escape` from ordinary output; print captured output with `{{ name | raw }}`; and use `{{ field | escape | newline_to_br | raw }}` for HTML-producing filters. The editor canvas also sanitizes each rendered custom block. `@templatical/types` now exports `createCustomBlockLiquid(liquidjs)` so headless resolvers use the editor's engine. Recipe URLs percent-encode field values and JSON bodies remain unescaped; use `{{ key | json }}` to quote a JSON value.

  `@templatical/renderer` now accepts `customBlocks: CustomBlockDefinition[]` so headless callers render saved blocks with definitions directly. `@templatical/template-tools` uses this option for specimen MJML rendering.

- 72d142d: The editor sanitizes live rich-text HTML, custom-block canvas HTML, and inline SVG icons with DOMPurify. Custom-block export HTML is unchanged. URL attribute checks use a shared scheme policy from `@templatical/types`; the link dialog and `@templatical/quality` use the same scheme parsing. Unsupported DOM environments display escaped text.

## 0.51.1

No changes in this release.

## 0.51.0

No changes in this release.

## 0.50.0

### Minor Changes

- 61518b7: AI as a bring-your-own contract (**BYO contract**):

  - `AiProvider`, with the members `chat`, `fixFinding`, `rewrite` and `altText`, the `chatAttachments` flag and the optional `conversation`, plus their request, handler and result types. These include `AiChatAttachment`, `AiFixFinding` (a JSON subset of a lint finding) and `AiAltTextRequest`.
  - `AiChatMessage`, with attachment metadata on user messages; two-phase Undo and Redo settlement (`AiReplayOutcome` and the required `conversation.settleReplay`); and `AiMergeTags`.
  - `SdkError` gains `details` and the AI error codes, and `ThrottledError` is new.
  - **BYO contract:** `OperationBatch.origin` (`'ai'`) and the `ai` collaboration actor. A collaboration backend that switches on `actor.type` handles `ai`.
  - `invertOperations` moves here from `@templatical/core`, which re-exports it.

  Require AI merge-tag syntax even when no tags are declared.

- 3af9072: Custom merge-tag syntaxes get autocomplete through `opener` and `closer`

  `SyntaxPreset` takes two optional fields, `opener` and `closer`: the characters that open and close a data tag. With an `opener`, a custom syntax gets the same type-ahead as the built-in presets, in rich text and in every merge-tag field. Without one it has none, as before. `getSyntaxTriggerChar()` and `getSyntaxClosingChar()` return them ahead of the preset lookup.

  ```ts
  mergeTags: {
    syntax: { value: /\{[^{}\s]+\}/g, logic: /(?!)/g, opener: "{", closer: "}" },
    tags: [{ label: "First name", value: "{first_name}" }],
  }
  ```

  The built-in presets declare theirs too: every `SYNTAX_PRESETS` entry has an `opener` and a `closer`. A syntax spread from a preset keeps them even with its own `value` regex, so `{ ...SYNTAX_PRESETS.liquid, value: /\[\[.+?\]\]/g }` now opens autocomplete on `{{`. Set both to `undefined` to turn that off.

  The opener and closer can be the same characters, as in `%FIRSTNAME%`: a field skips every tag the `value` regex matches before it looks for an opener, so the popup stays closed right after a finished tag. A whitespace-only `opener` or `closer` counts as unset, and the editor warns once about it, and about a `closer` on a custom syntax that has no `opener`.

## 0.49.0

### Minor Changes

- 588b367: Operations vocabulary v2, the engine that applies it, and the collaboration contract

  - `applyOperations(content, ops, { locks, session })` applies a batch of operations — `addBlock`, `moveBlock`, `deleteBlock`, `updateBlock`, `updateSettings`, `setContent` — to a copy, in order and all or nothing, and throws an `OperationError` (`code`, `opIndex`) at the first one it refuses. Positions are anchored to a sibling id, `updateBlock`/`updateSettings` take `set` and `unset`, and `expect` preconditions guard a change against the content having moved on. `applyOperationsInPlace`, `getColumnCount` and `deepEqual` come with it. Templatical Cloud's engine follows the same rules, pinned by the shared cases in `tests/fixtures/operations/` (regenerate their manifest with `pnpm --filter @templatical/types run fixtures:manifest`).
  - The bring-your-own collaboration contract: `CollaborationProvider` (`join`, `submit`, `operationsAfter`, and optionally `acquireLock`/`renewLock`/`releaseLock`), `CollaborationHandlers`, `OperationBatch`, `RevisionedBatch`, `CollaborationActor`, `CollaborationMember`, `BlockLock`, `BlockLockHolder`, `CollaborationRemoteChange`, and `CollaborationConflict`, an `SdkError` with `code`, `opIndex`, `holder` and `holders`.
  - `CollaborationActor.client` is the agent's name on an `mcp` actor (`Claude`, `Cursor`, …). A collaboration backend that lets agents edit sends it with each agent batch, and the editor names it in a notice.
  - `CollaborationHandlers.onResync(revision, actor?)`: the optional `actor` is who caused the re-sync. The editor names an agent's re-sync in a notice.
  - `Template` gains `revision` and `locks`.
  - `SdkError` takes an optional third argument, `code` (`SdkErrorCode`): the error's code, as `CollaborationConflict` carries it. `SdkErrorCode` is exported from `@templatical/types` and `@templatical/editor`.

  Breaking changes:

  - `TemplateOperation` and `TemplateOperationPayload` (the v1 vocabulary) are removed; use `Operation`.

## 0.48.0

### Minor Changes

- 10ca348: Size an image by its height with the aspect ratio locked. When the image file's size is known, the image settings show a link toggle on the Height row, on by default: typing a height sets the width from the file's ratio, and a height that would make the image wider than its column sets it to Full width, with a note of the height it lands at. Under the lock the stored `height` stays unset, because a stored height squashes an image on any phone narrower than its width (MJML shrinks the width and keeps the height).

  `ImageBlock` gains optional `naturalWidth` / `naturalHeight`, the file's own size, which is never rendered. A media pick fills them from the asset's `width` / `height`, and `MediaResult` gains optional `width` / `height` so an `onRequestMedia` widget can pass them too. The Unlayer and BeeFree importers fill them from the source file. Without them the editor measures the image while it is selected and stores the size only with the edit that uses it, so opening a template never marks it dirty. Editing `src` clears a stored size. An image whose stored height stretches it opens unlocked, and turning the lock on clears that height.

- d329c13: Sections can render as heroes

  A one-column section with a background image can render as an MJML `mj-hero`: the image fills the box and the content sits on top. Set `section.hero`:

  - `height: "image"` makes the box as tall as the image drawn across its desktop width; a phone keeps that height and crops the image's sides. It needs the image file's size, which `backgroundImage` carries as optional `naturalWidth` / `naturalHeight`, as an image block does. A media pick that knows the size stores it with the URL; otherwise the editor measures the image when the author sets it.
  - A number is a fixed height in px, padding included.
  - Either way the email carries a fixed height, which classic Outlook on Windows keeps; it ignores MJML's fluid height and would show only the top of the image.
  - `verticalAlign` places the content: `"top"`, `"middle"` or `"bottom"`.

  In the editor, a section's Background panel gains **Height** (Fit content, Match image, Fixed) and **Content position**, and the palette gains a **Hero** shortcut that inserts a hero-mode section with a title, a paragraph and a button. A hero has no border and always paints its image `cover`, unrepeated, so those controls hide while it applies and keep their values. `paletteBlocks` accepts `"hero"`.

  With more than one column, no image, or `"image"` without the size, the section renders as a regular one, and the new `structure.hero-not-applied` warning says which. `@templatical/types` exports `resolveHero`, which the renderer, the linter and the editor share. The template JSON schema in `@templatical/template-tools` gains `section.hero` and the background image's size.

  The MJML importer reads `mj-hero` as a hero section instead of an HTML block, and reads Templatical's own exported **Match image** heroes back as `height: "image"`. Easy Email Pro's `standard-hero` keeps its image behind the content instead of stacking it as a leading image block.

- d6641bc: Titles stay bold while you edit them. A title showed at weight 700 on the canvas and in the email, but its edit surface showed it at 400, so the text turned lighter, and could rewrap, the moment editing started. The canvas, the edit surface and the exported heading now all use 700, which `@templatical/types` exports as `TITLE_FONT_WEIGHT`. The renderer writes it onto the heading as `font-weight:700`, so emails look as before in clients that already bold headings, and a page that resets heading styles (Tailwind's preflight, for one) no longer shows the email's titles at regular weight. With `shadowDom: false` on such a page, the canvas title was regular too; it is now bold.

## 0.47.0

### Minor Changes

- fb6c024: The editor canvas shows a font with the same fallbacks as the email. A title, button, menu, table or countdown in a font the browser doesn't have, or a template font such as `Helvetica Neue`, used to preview in the browser's default serif while the email fell back to `defaultFallback` (`Arial, sans-serif` unless configured). The canvas, preview mode and the block previews now apply the renderer's own rule: a single unknown font previews as `'Helvetica Neue', Arial, sans-serif`, a built-in font as its stack, and a custom font with its fallback. `@templatical/types` exports the rule as `resolveFontStack`.

  A custom font whose name contains an apostrophe, such as `Ma'am Sans`, now gets a valid `font-family` that reaches its fallback. It used to be emitted as `font-family: Ma'am Sans`, which mail clients drop.

- f8018d8: Custom-block stylesheets now reach a render backend. The editor copies each definition's `stylesheet` onto its blocks as `renderedStylesheet` when it pre-renders `renderedHtml`, for a `render` provider's payload and before Cloud saves. `renderToMjml` emits those copies when no `getCustomBlockStylesheet` is passed, so `renderToMjml(payload.content)` keeps a custom block's media queries and hover rules with no extra wiring. A resolver, when passed, still decides every type.
- 2797f5e: Sections and wrapper bands take a background image

  There was no way to put an image behind content — a hero banner or a textured band needed an HTML block, and HTML blocks render inside `mj-text`, where a background can't reach the section.

  `SectionBlock`, `SectionWrapper` and the layout `WrapperBlock` gain an optional `backgroundImage: BackgroundImage` — `{ url, size, position: { x, y }, repeat }`, with `size` one of `"cover"`, `"contain"` or `"auto"` and `position` a 9-point grid. It renders as MJML's `background-url`, `background-size`, `background-position` and `background-repeat` on the `mj-section` / `mj-wrapper`, which includes MJML's VML fallback for Outlook on Windows. The element's `backgroundColor` stays its fallback colour. Templates without an image render exactly as before.

  The editor's Background panel gets an image control for sections, and the section wrapper settings get one for the band: a URL (merge tags, the media browser and drag-and-drop upload all work, as for image blocks), then Fill / Fit / Original, a position grid and a repeat toggle. The canvas paints the image through `resolveImageUrl` like image blocks do, and the dark-mode preview leaves it un-inverted, as it does images.

  `createBackgroundImage()`, `resolveBackgroundImage()` and `encodeCssUrl()` are exported from `@templatical/types`, so the canvas and the renderer resolve images identically. `encodeCssUrl` percent-encodes the characters that could end a quoted CSS `url()`, because MJML pastes the URL verbatim into inline CSS.

  `lintStructure` gains two warnings for Outlook on Windows: `structure.wrapper-color-over-background-image` (a wrapper colour paints over the section's image there) and `structure.nested-background-image` (an image on both the wrapper and its section breaks the layout there).

  Outlook on Windows tiles an image at its original size (`auto`) from the top center, whatever the position and repeat settings.

- 7afcadf: A blank line typed in a title or paragraph is kept on the canvas and in the email. TipTap stores it as an empty `<p></p>`, which showed a line tall only while editing: on the canvas and in mail clients an empty paragraph has no height. The renderer and the canvas now fill each empty paragraph with `&nbsp;`, so the blank line is one line tall everywhere. Templates that already contain blank lines get taller in sent emails, matching what the author saw while editing. The stored content is unchanged, and a paragraph with no text at all still renders nothing. `@templatical/types` exports the rule as `fillEmptyParagraphs`, with `isBlankRichText` for the empty check.
- 4d0870d: Titles and paragraphs enter editing in place. The edit surface used to add a dashed border and 8px of padding around the text, which made the text column 18px narrower and could move its line breaks; its dashed ring is now an outline drawn 4px outside the text, so nothing moves. Titles also kept a different line height in each place: 1.5 while editing, 1.25 on the canvas and 1.3 in the email. All three now use 1.3, which `@templatical/types` exports as `TITLE_LINE_HEIGHT`, so sent emails are unchanged and a canvas title is about 1px taller per line.

## 0.46.0

### Minor Changes

- f24888a: Imported templates keep their font fallbacks. Every importer used to cut a `font-family` stack down to its first family, so `Montserrat, Trebuchet MS, sans-serif` became `Montserrat`, and a mail client without Montserrat fell back to its own default (Times New Roman in Outlook on Windows). This included paragraph text, which the importers style with an inline span. The whole stack is now kept, with double-quoted names re-quoted in single quotes. A stack that is exactly a built-in font's own, such as `Arial, sans-serif`, is still stored as the bare name, since the renderer expands it back the same way. Easy Email Pro's page font used to be kept as written, so a value such as `inherit` became the template font; a value a browser would ignore now falls back to the default font.

  The renderer now adds `defaultFallbackFont` after a single font it doesn't know, such as `Helvetica Neue` or `Inter` without a matching custom font, in the template font and in title, button, menu and table blocks: `'Helvetica Neue', Arial, sans-serif` instead of a bare `Helvetica Neue`. A full stack is emitted as written, and built-in and custom fonts are unchanged.

  `@templatical/types` exports the font-stack helpers the renderer, editor and importers now share: `parseFontFamilies`, `normalizeFontStack`, `canonicalFontStack`, `firstFontFamily`, `quoteFontFamily`, `formatFontFamilies`, `isGenericFontFamily` and `BUILT_IN_FONT_STACKS`. The editor's font selects use them, so a quoted family containing a comma is labelled by its full name, and an invalid value such as `inherit, Arial` shows as no font.

### Patch Changes

- 9d97f4d: Add `editor.insertBlock(block)` for inserting a block from outside the editor

  A host app with its own library of ready-made content had no way to insert a block on click. The only route was splicing the block into `getContent()` and writing the whole document back with `setContent()`, re-implementing the palette's placement rules without access to the selection.

  `insertBlock(block)` places the block where a palette click would: below the selected block, inside its column when the selection is in a section, beside the parent section when a section is inserted from inside a column, and at the end when nothing usable is selected. The new block is selected and scrolled into view, so repeated calls stack in order. The palette and the method share one implementation, so they cannot place a block differently.

  The block is inserted as given, without the defaults a palette block is built with (`blockDefaults`, localized placeholder text, RTL alignment), which suits ready-made content. The editor inserts a copy with fresh ids and converts bare merge tags the way `setContent()` does. It returns the copy's id, or `null` once the instance is unmounted or replaced by a later `init()`, in preview mode (with a console warning), or when the block cannot be placed. A slot or wrapper block throws, as it does in `setContent()`. Available on both `init()` and `initCloud()`.

  `cloneBlock()` now gives table rows and cells, menu items and social icons new ids too, as duplicating a block in the editor already did. Duplicate, saved blocks and `insertBlock()` all copy through it.

- c395ecf: Blocks no longer share nested objects with their defaults or with each other

  Every button from `createButtonBlock()` or `createBlock("button")` held the same `buttonPadding` object as `BUTTON_BLOCK_DEFAULTS`, so changing one button's padding in place changed the built-in default and every other button made from it. Nested values in a `blockDefaults` entry, such as `section.wrapper`, `social.icons`, `menu.items` or `table.rows`, were shared the same way by every block `createBlock` made from them, which is how the editor inserts blocks. Every custom block of a type also shared its definition's repeatable `default` array. Each block now gets its own copy of these defaults. Values you pass to a factory directly are still used as given, so a block you place in a section's `children` is still the same object inside the section.

  The `SectionWrapper` JSDoc no longer calls the wrapper a full-width band. It renders as an `mj-wrapper` without MJML's `full-width` attribute, so the band is as wide as the email body (`settings.width`), not the recipient's viewport.

## 0.45.0

### Minor Changes

- 347c2b0: Social icons take a tone, separate from their shape

  `SocialIconsBlock` gains an optional `iconTone`: `"brand"` (each platform's own color, the default and what an absent value means), `"dark"` or `"light"`. `iconStyle` stays the shape and gains `"plain"`, the glyph alone with no badge or outline. A filled shape draws the glyph white on the tone, or near-black on `"light"`; `outlined` and `plain` draw in the tone. The editor offers both as separate selects, Style and Color.

  The renderer ships a PNG set for every style and tone: 6 × 3 sets of 17 platforms, rendered at 144×144, 3× the largest icon size, instead of 192×192, and compressed losslessly with oxipng. The packed package is 360 KB, against 411 KB before (573 KB unpacked, against 545 KB). A brand-colored icon keeps its URL, `{style}/{platform}.png`; a tone lives at `{style}-{tone}/{platform}.png`. If you self-host the icons through `socialIconsBaseUrl`, copy the new folders before using a tone or `plain`. A dark `plain` or `outlined` icon carries a faint white halo, barely visible on light backgrounds, so it stays visible as an outline when a dark-mode client darkens the background but not the image.

  `@templatical/types` exports `SocialIconTone`, `SOCIAL_ICON_STYLES`, `SOCIAL_ICON_TONES`, `SOCIAL_ICON_TONE_COLORS`, `socialIconColors()`, `socialIconAssetDir()`, `socialIconGlyphScale()` and `socialIconHalo()`, the rules the editor, the renderer and the PNG build share.

  The MJML importer reads the style and tone back from a tone's folder, and the Topol importer maps its black-and-white `outlinedbw` set to `outlined` in `"dark"`.

## 0.44.3

No changes in this release.

## 0.44.2

No changes in this release.

## 0.44.1

No changes in this release.

## 0.44.0

### Patch Changes

- 841cb38: `safeClone` drops only a reference back to an ancestor, so an object reached by two paths is copied into both places. It dropped the second visit before, which lost data from `editor.getContent()` and undo snapshots whenever two blocks shared an object, such as two custom blocks of a type whose repeatable field has a `default`.

## 0.43.3

No changes in this release.

## 0.43.2

No changes in this release.

## 0.43.1

No changes in this release.

## 0.43.0

### Minor Changes

- be4ac17: Dividers can be a percentage of their column

  `DividerBlock.width` takes `"full"`, a pixel number, or a percentage from `"0%"` to `"100%"` (the new `DividerPercentWidth` type). The renderer writes a percentage straight into `mj-divider`, which MJML renders as a share of the column, so the line shrinks with the column on a phone where a pixel width would overflow. The canvas draws it the same way, and `templatical validate` accepts it. A custom `blockRenderers.divider` must handle the percentage string.

## 0.42.1

No changes in this release.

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

## 0.41.0

No changes in this release.

## 0.40.0

### Minor Changes

- b7ff7d9: Add an embedder `layout` overlay: a Templatical JSON shell with one `slot` (top-level or inside a layout `wrapper` card), applied at preview and `toMjml` / `toHtml`, never written into `getContent()`.

## 0.39.4

No changes in this release.

## 0.39.3

No changes in this release.

## 0.39.2

No changes in this release.

## 0.39.1

No changes in this release.

## 0.39.0

### Minor Changes

- a2b4cde: Merge tags are re-picked rather than hand-edited

  **Behaviour change.** Activating a merge tag in the content now reopens the tag chooser — `mergeTags.onRequest` when you have one, the built-in picker otherwise — instead of a text input holding the raw token. Editing a known tag's token as free text is gone. A token that no chooser can resolve, and an editor with neither `tags` nor `onRequest`, still get the text input, so a legacy or mistyped token can be repaired.

  This closes a data-integrity bug: that input committed whatever was typed with no syntax check, so a chip could end up holding a value that is not a merge tag at all — which `renderToMjml` then emitted verbatim into the sent email. Input is now validated against the configured `syntax` and an invalid value is never committed.

  It applies on every surface that renders a tag — the canvas and each sidebar field (button text and URL, image src and alt, video, menu, social, custom fields, template settings, and the rich-text link dialog). In a field, a tag is individually clickable; the surrounding text still opens the whole value for editing.

  - **`mergeTags.onRequest` takes an optional `MergeTagRequestContext`** — `{ reason: "insert" | "edit", current?: MergeTag }`. `current` is the tag being replaced, absent for a token that matches no configured tag. Existing zero-argument callbacks are unaffected.
  - **New `mergeTags.showRawValue`** (default `true`). Set `false` when `value` is an internal identifier an author should never see: tag tooltips then reveal nothing, on the canvas, in sidebar fields and in the built-in picker. It also governs what an _undeclared_ tag renders as — the editor makes a tag out of anything matching your `syntax`, and such a tag normally shows the token as its own label; with the flag off it falls back to the label stored at insert time and then to a neutral placeholder, keeping the identifier out of the canvas and out of the accessible name. Display-only — stored content and rendered output are unchanged.
  - The built-in picker preselects the tag being replaced and titles itself accordingly.

## 0.38.0

### Minor Changes

- 67cd83d: Rename `McpOperation` → `TemplateOperation` and `McpOperationPayload` →
  `TemplateOperationPayload`. The seven-operation vocabulary is shared by the
  `@templatical/template-tools` CLI's `edit` command, Cloud's MCP bridge and the
  collaboration broadcast, so naming it after one transport was misleading.

  `McpConfig` and the editor's `mcp` config key are unchanged — those really are
  about MCP — and the Pusher event names (`mcp-operation`, `client-operation`) are
  untouched, so the wire protocol is unaffected.

  Operations vocabulary v2 has since replaced this vocabulary: six operations,
  broadcast as `template-operation`.

## 0.37.0

No changes in this release.

## 0.36.0

### Minor Changes

- d8e38e4: Bring-your-own media library. Cloud is the adapter; `onRequestMedia` remains a UI override.

  The editor compiles the Browse modal into a lazy chunk of `@templatical/editor` — `init({ media })` and Cloud's store no longer need `@templatical/media-library` installed, and that install no longer pulls Vue into an editor consumer. The media-library package remains for standalone `init()` / `MediaLibraryModal` in a host Vue app (`vue` peer; `tailwindcss` is build-time only).

  The editor's image picker (Browse, drop, crop, folders, search) is now backed by a `MediaProvider` you implement — a CMS gallery, a DAM, or the bundled `createLocalStorageMediaProvider()`. Templatical Cloud is one adapter behind the same contract (`createCloudMediaProvider` from `@templatical/core/cloud`). `initCloud({ media })` omitted uses Cloud's store, `false` turns it off, an events-only object keeps Cloud plus your handlers, and a full provider is yours and not plan-gated.

  `onRequestMedia` stays as the UI override for a host widget (Bynder, Cloudinary, a modal of your own). It wins over `media` when both are set.

  Cloud HTTP is camelCase throughout: media, comments, version history, plan JWT (`aiGeneration`, `savedModules`, `testEmail`, `expiresAt`, `projectId`, `appKey`, …), collab/MCP operations (`addBlock`, `blockId`, `client-blockLocked`), websocket auth params, and AI request/response keys (`conversationId`, `currentContent`, `mergeTags`, `createdAt`).

  Origin: [#700](https://github.com/templatical/sdk/issues/700).

## 0.35.0

### Minor Changes

- 703193a: Add first-class email content direction (`settings.direction`: `"ltr"` | `"rtl"`). The canvas, previews, and `<mjml dir>` follow it independently of the editor chrome; when unset, RTL content languages (`ar`, `he`, `fa`, `ur`, …) resolve as RTL. New title and table blocks start at the start edge. The all-caps accessibility rule skips caseless scripts so Arabic and Hebrew copy is not flagged as shouting.

## 0.34.3

No changes in this release.

## 0.34.2

No changes in this release.

## 0.34.1

No changes in this release.

## 0.34.0

No changes in this release.

## 0.33.0

### Minor Changes

- d76c343: Let a consumer choose which template settings the Settings panel exposes

  The right sidebar's Settings tab offered all eight members of
  `TemplateSettings` unconditionally. An embedder whose application owns one of
  them — the content locale chosen before the editor opens, a preheader edited
  in a field next to the subject line — had no way to take it out, and was left
  hiding fields with CSS against internal markup.

  New `templateSettings.fields` on both `init()` and `initCloud()`:

  ```ts
  init({
    container,
    templateSettings: {
      fields: ["width", "backgroundColor", "fontFamily"],
    },
  });
  ```

  The list only narrows: omit the key, or pass `true`, and every setting stays
  editable. A card renders while at least one of its settings survives, so
  excluding `locale` removes the Language card and excluding `preheaderText`
  removes the Preheader card; `fields: false` (or `[]`) removes the Settings tab
  itself. The list never reorders — settings sit in fixed cards, so unlike
  `paletteBlocks` there is no order to express. An entry that isn't a
  `TemplateSettings` member is a compile error for TypeScript callers, and is
  warned and skipped at runtime, so a typo narrows the panel rather than
  restoring every setting.

  Presentation only. Hiding a setting never changes its value: whatever the
  loaded content carries keeps rendering and keeps round-tripping through
  `getContent()` and the export. Set the ones you hide from the content you hand
  the editor — `init({ content })`, or your own `templates.load`.
  `templateDefaults` cannot do it, since it applies only when no content is
  provided.

  Settings cards now space their contents with a flex gap rather than a bottom
  margin on every child but the last, because which field is last depends on the
  allowlist. Every field control and card also carries a `data-testid`.

  Closes #674.

## 0.32.0

No changes in this release.

## 0.31.0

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

## 0.29.1

## 0.29.0

### Minor Changes

- 09f6136: Provider objects now carry their own configuration and events

  Every BYO provider takes its outward events on the provider object itself, next
  to the storage methods, instead of as root config callbacks:

  ```ts
  templates:      { load, create, save,               onSaved, onCreated, onLoaded }
  comments:       { list, create, update, delete, setResolved, subscribe,
                    onCreated, onUpdated, onDeleted, onResolved, onUnresolved }
  savedBlocks:    { list, create, update, delete,     onCreated, onUpdated, onDeleted }
  versionHistory: { list, get, create, restore,       onCreated, onRestored }
  testEmail:      { send,                             onSent }
  ```

  Each provider's events and configuration are declared on a `<Feature>Options`
  type that `<Feature>Provider` extends, so a bundle of handlers can be typed and
  passed around on its own.

  Handlers fire once the editor has settled — template adopted, `isDirty` cleared,
  `isSaving` false — so a handler may navigate without tripping your own
  unsaved-changes guard, which a side effect inside `save()` cannot. A handler that
  throws is reported through `onError` and never fails the operation.

  **`onSaved` carries the trigger**: `manual` (Save button or Cmd/Ctrl+S),
  `autosave`, `rename`, `restore`, or `api`. Gate navigation on
  `trigger === "manual"` rather than `trigger !== "autosave"` — a rename commit and
  a save-before-restore are both real saves you almost certainly don't want to
  navigate on.

  **Comment handlers carry `{ origin: 'local' | 'remote' }`.** `local` means the
  mutation ran through this editor; `remote` means it arrived via `subscribe` —
  someone else, in another browser. A "new comments" badge should count `remote`
  only.

  Payloads worth noting: `savedBlocks.onDeleted` receives the removed block, not an
  id, and emits nothing when the id was never loaded locally.
  `versionHistory.onRestored` receives the resulting `Template`, not the version it
  was restored from.

  ## Breaking

  | Before                             | After                                                                     |
  | ---------------------------------- | ------------------------------------------------------------------------- |
  | `onComment: (e) => …`              | `comments: { onCreated, onUpdated, onDeleted, onResolved, onUnresolved }` |
  | `autoSave: { debounce: 5000 }`     | `templates: { autoSave: true }` + root `changeDebounce: 5000`             |
  | `unsavedChangesGuard: false`       | `templates: { unsavedChangesGuard: false }`                               |
  | `templateNameField: false`         | `templates: { nameField: false }`                                         |
  | `TemplatesEvents`                  | `TemplatesOptions`                                                        |
  | `CommentEvent`, `CommentEventType` | removed — match on the handler name                                       |
  - **`autoSave` is `boolean` only.** Its cadence is the root `changeDebounce?: number`,
    because one timer paces both the save and the `onChange` notification, and
    `onChange` fires with no `templates` provider at all. Set `changeDebounce` alone
    to pace `onChange` by itself.
  - `CommentChange` — the _inward_ shape a `subscribe` implementation reports — is
    unrelated and unchanged.

  ### A transport that echoes your own writes no longer double-fires

  A store whose `subscribe` reports your own write back (Pusher's default, most SSE
  fan-outs) used to fire `onComment` twice for one comment. A remote change is now
  emitted only when it actually alters the loaded list.

  **If you de-duplicated by comment id to work around this, remove it** — unless
  your transport can echo a write back _before_ your mutation's own response
  resolves. In that ordering the echo is applied first as `origin: 'remote'` and
  your local call still emits `origin: 'local'`, so keep de-duplicating. Everywhere
  else the guard now discards real information: a second event on the same comment,
  such as an edit after its creation, arrives once.

## 0.28.1

## 0.28.0

### Minor Changes

- 2cacdbc: Image and video blocks take an explicit height

  Reported on #594: the editor had no height input for images. It wasn't a missing control — `ImageBlock` had nowhere to put a height, so neither the toolbar, the canvas, nor the renderer could carry one.

  `ImageBlock.height` and `VideoBlock.height` are new optional pixel numbers. Absent means the height is derived from the width, which is the existing behaviour and stays the default for every template: no migration, and a new block still keeps its aspect ratio.

  The toolbar control has two modes — Auto and Custom — rather than a bare number field, because `Number("")` is `0` and a stored `0` has to stay distinguishable from "no opinion". Custom seeds 200px; switching back to Auto clears the field. Empty, zero and negative input keep the last valid height instead of committing, the same guard the custom width input carries (#259).

  The renderer emits `height="Npx"` on `mj-image`, and omits the attribute entirely when unset so MJML applies its own `auto`. The px suffix is load-bearing: `height` is a Unit attribute accepting only `px` or `auto`, so a bare number is a validation error and MJML drops it silently. Compiled through MJML, the value lands in both the `<img>` inline style (webmail) and its `height` attribute (Outlook) — locked by `mjml-image-height-roundtrip.test.ts`.

  All three importers now carry a source height across instead of dropping it: `import-html` from the `<img>`'s `height` attribute or its `height` style, `import-unlayer` from `src.height`, `import-beefree` from `image.height` — plus the BeeFree video thumbnail's `style.height`. `auto` and any non-positive value are read as "no height", which is what a responsive source template means by them. Nothing gains a default: an imported template with no stated height still derives it from the width, exactly as before.

  Width and height together **stretch** the image; they never crop. `object-fit` is unsupported in Outlook and most email clients, so the editor canvas stretches identically rather than previewing a crop the inbox won't deliver.

## 0.27.6

## 0.27.5

## 0.27.4

## 0.27.3

## 0.27.2

## 0.27.1

### Patch Changes

- 18f6b38: Remove dead code, dead translations, and comments that only recorded history.

  ### Breaking — `restoreMergeTagMarkup` is removed from `@templatical/types`

  It converted raw `{{ tag }}` tokens in stored HTML back into `<span data-merge-tag>` markup, and nothing in the SDK called it. It was also **unsafe**: its only guard was a literal `data-merge-tag="` lookbehind, so a token in any other attribute had an element injected into the attribute value —

  ```html
  <a href="{{unsubscribe_url}}">
  <!-- became -->
  <a href="<span data-merge-tag="{{unsubscribe_url}}">Unsubscribe URL</span>">
  ```

  — which is worse than the bare token it was meant to fix. Position-awareness needs parsing, not better lookarounds, so the fix is a parse-based replacement rather than a patch to this function. If you were calling it, stop: it corrupts attribute-positioned tokens. Its private `escapeRegExp` helper went with it.

  ### Breaking — `_internal` is removed from `@templatical/import-html`

  A test-support barrel (`export const _internal = { convertButton, … }`) that the tests had stopped using. Removing it revealed `convertSpacer` as reachable only through it — a line-for-line duplicate of the live `buildSpacerFromCell` in `section-builder.ts`, which is what actually converts spacer cells. Both are gone; conversion output is unchanged.

  ### Smaller locale chunks

  **772 unused translation strings** removed across ten locale files. The bulk was an 81-key `mediaLibrary` block in the editor's own OSS locales — a key-for-key duplicate of `@templatical/media-library`'s, read by nothing, which every OSS consumer downloaded for a package they do not install. The rest were strings for UI that was never built: a 23-key `aiRewrite` block (the composable is headless and unaffected), add/remove row and column labels for a table toolbar that uses number inputs, singular `social.platform`/`social.url` beside the live plural `social.platforms[…]`, and video platform names nothing renders.

  Every OSS session fetches exactly one locale chunk, so this is a direct **~1.1 KB gzip (−14%)** off it; cloud locales drop 18–19%.

  Nothing in the public API changes: `init()` accepts only `locale`, with no way to supply or type against these keys.

  A new guard (`i18n-key-usage.test.ts`) now checks locale ↔ source agreement in both directions — no reference to a missing key, no key without a reader — which the existing locale-parity test and `typecheck` both structurally miss, since each compares locales to _each other_ or derives the type from `en.ts`.

## 0.27.0

### Minor Changes

- d256b41: Comments become a bring-your-own provider, and the editor learns who is using it.

  `init()` takes a new `comments?: CommentsProvider` key. Configure it — together with the new top-level `user` key — and the editor grows a review panel: threads with replies, per-block anchors, resolve and reopen, a count badge on every commented block. Omit it and none of that UI is downloaded.

  ```ts
  init({
    container,
    templates: myTemplatesProvider,
    user: { id: "u_7", name: "Ada Lovelace" },
    comments: {
      list: (templateId) =>
        fetch(`/api/templates/${templateId}/comments`).then((r) => r.json()),
      create: (templateId, input) =>
        fetch(`/api/templates/${templateId}/comments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        }).then((r) => r.json()),
      update: (templateId, commentId, patch) =>
        fetch(`/api/templates/${templateId}/comments/${commentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        }).then((r) => r.json()),
      delete: async (templateId, commentId) => {
        await fetch(`/api/templates/${templateId}/comments/${commentId}`, {
          method: "DELETE",
        });
      },
      setResolved: (templateId, commentId, resolved) =>
        fetch(`/api/templates/${templateId}/comments/${commentId}/resolve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resolved }),
        }).then((r) => r.json()),
    },
  });
  ```

  `list` is the operation and cannot be disabled; `create`, `update`, `delete` and `setResolved` each take `false` instead of a function, so turning one off is a decision you state rather than something you get by forgetting a method. Withhold all four and you get a genuine read-only review: threads and replies render, jump-to-block works, and the composer, resolve, edit and delete affordances are **absent** rather than disabled. The composable rejects a withheld mutation rather than no-opping, because a resolved promise reads as "saved" to whoever awaited it.

  **`setResolved` takes the target state, not a toggle** — idempotent, so two clicks in flight can't leave a thread inverted. The editor reports whatever your store returned rather than what it asked for, so a store that refuses to reopen a thread is believed.

  ### `user` — a new top-level config key

  ```ts
  init({ container, user: { id: "u_7", name: "Ada Lovelace" } });
  ```

  Comments are the first feature to need "who are you" (the panel compares `user.id` against each comment's `author.id` to decide what may be edited or deleted), and collaboration presence will want the same answer — so it is a top-level key rather than part of the comments provider, where a second copy would inevitably drift.

  **With no `user`, comments report themselves unavailable — never anonymous.** No trigger, no panel, no indicators. An unattributable comment is worse than no comment feature, the same reasoning that makes an explicitly empty `TestEmailProvider.allowedRecipients` disable test email rather than fall through to free text. Not a security boundary: attribute writes server-side.

  ### Realtime is optional

  `CommentsProvider.subscribe` is optional and pushes remote changes into the open panel. **Comments without it work identically** — you simply see a colleague's on the next read rather than immediately:

  ```ts
  subscribe: (templateId, onChange) => {
    const source = new EventSource(`/api/templates/${templateId}/comments/stream`);
    source.onmessage = (e) => onChange(JSON.parse(e.data));
    return () => source.close();
  },
  ```

  Your own writes may echo back through it with no de-duplication on your side: a `created` for a comment already in the list is ignored, and an `updated` replaces it in place.

  ### `initCloud()` rejects a consumer-supplied `comments`

  Exactly as it rejects `templates` and `versionHistory`: a comment is keyed to a template id Cloud issued, and its author is signed by the auth token, so Cloud owns the conversation. One passed from JavaScript is ignored with a console warning. `initCloud()` takes no `user` key either — it fills `init({ user })` from the token's `user` claim, the same claim its backend verifies. Switch the feature off with `commenting: false`.

  Cloud's availability now folds three conditions, none implying another: `commenting: false`, the `commenting` plan feature, and **the template being saved** (Cloud anchors a comment server-side). The last is new — the button previously rendered before the first save.

  ### Breaking — the comments API

  | Before                                                                            | After                                                                                                                                                       |
  | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `Comment` (`@templatical/types`) — snake_case                                     | `CommentResponse` — still Cloud's wire shape. The contract shape is the new camelCase `Comment`                                                             |
  | `CommentThread`                                                                   | **Removed.** It was an alias for `Comment`                                                                                                                  |
  | `useComments` (`@templatical/core/cloud`)                                         | `useComments` in `@templatical/core`, shared by both tiers, taking a `provider` + `getUser` instead of an `authManager`                                     |
  | `loadComments` / `addComment` / `editComment` / `removeComment` / `toggleResolve` | `load` / `create` / `update` / `remove` / `setResolved` — and each **rejects** on failure instead of returning `null`/`false`                               |
  | `useCommentListener({ comments, channel })` (`@templatical/core/cloud`)           | `useCommentListener({ comments, provider, getTemplateId })` in `@templatical/core` — driven by the provider's `subscribe`, so it knows nothing about Pusher |
  | `CommentBroadcastPayload`                                                         | **Removed.** Cloud's broadcast shape is internal to its adapter now                                                                                         |
  | `comments.*` translation keys (cloud chunk)                                       | `comments.*` in the **OSS** chunk, in all seven OSS locales                                                                                                 |

  `CommentEvent` / `CommentEventType` keep their names and now carry the camelCase `Comment`. New export: `createCloudCommentsProvider` (plus `RealtimeChannel`, the structural channel shape its `subscribe` binds — named structurally so the optional `pusher-js` peer stays optional).

  Two dead translation keys (`comments.addComment`, `comments.resolved`) were dropped rather than carried across, and `comments.jumpToBlock` replaces the one hard-coded English string the panel had.

  ### Shared rather than cloud-only

  `CommentsSidebar` moved out of `cloud/components/`, the Comments trigger moved from `CloudHeaderExtras` into the shared header, and both are lazily loaded behind the capability — so an OSS consumer without a provider pays nothing for them. `capabilities.comments` is now built by the shared feature and gained `isAvailable`, `unresolvedCount` and the four `can*` flags.

- d256b41: **The `initCloud()` collapse — heavily breaking.** `initCloud()` is now a thin adapter-wiring wrapper over `init()`: it authenticates, fetches the plan, builds Cloud's providers, and delegates. One `Editor.vue`, one `useEditor`, one header. Read every bullet below — `minor` is the breaking channel on a 0.x line, and it still under-states this.

  **`TemplaticalCloudEditor` is now `TemplaticalEditor`.** The two entry points return the same type, which is the proof the unification worked. Three cloud-only members went with it:

  - `create(content)` → `create({ name?, content? })`, matching `init()`.
  - `setThemeOverrides(overrides)` — **removed.** `config.theme` is applied at init on both entry points, and the entitlement that gated changing it later is gone.
  - `sendTestEmail(recipient)` — **removed.** The shared test-email dialog is the supported path.

  **`initCloud()` rejects on a failed bootstrap** instead of mounting an editor that shows an error overlay. Auth, the health check and the plan fetch now run _before_ the mount, so a session that cannot authenticate never produces an editor. Handle it like any other rejected promise. A session that dies _later_ — a token refresh that cannot renew — still surfaces as an overlay. The 30s "initialization timed out" rejection is gone with the post-mount readiness handshake.

  **Eleven of the sixteen `PlanFeatures` are deleted.** An entitlement is legitimate only when it meters a resource Cloud itself buys; a gate on editor capability that OSS gives away free is either backwards or inert. Removed: `custom_fonts`, `theme_customization`, `custom_blocks`, `auto_save`, `pluggable_media`, `media_folders`, `import_from_url`, `white_label`, `html_block`, `export_mjml`, `headless_sdk`. Surviving: `ai_generation`, `collaboration`, `commenting`, `saved_modules`, `test_email`, plus all four limits (`max_templates` + `template_count`, `storage_limit_bytes`, `max_file_size_mb`, `media_categories`), including the header's usage readout. Behavioural consequences: custom fonts, custom blocks and `theme` are applied on every plan; media folders and URL import render on every plan; `onRequestMedia` needs only to be configured; and Cloud's renderer no longer drops custom faces from the export payload.

  **Removed APIs**

  - `@templatical/core/cloud` no longer exports `useEditor` / `UseEditorOptions` / `UseEditorReturn`. There is one editor core, exported from `@templatical/core`. The Cloud core's last member over it, `savedBlockIds`, was always a comments dependency and now reaches `CommentsSidebar` through `capabilities.comments.isBlockSaved`.
  - `@templatical/types` no longer exports `EditorState`; the surviving definition is exported from `@templatical/core`.
  - `resolveExportFonts(fonts, allowCustomFonts)` → `resolveExportFonts(fonts)`.
  - `createCloudRenderProvider({ …, canUseCustomFonts })` → the option is gone.
  - `useFonts()` no longer returns `customFontsEnabled` / `setCustomFontsEnabled`, and `resolveRenderFonts` no longer reads them.
  - `useMediaLibraryUI({ …, canUseMediaFolders })` → the option is gone.
  - The duplicated `header.save` / `saving` / `saved` / `unsaved` / `saveFailed` keys are removed from the cloud i18n chunk; the OSS chunk's copies are the only ones. `header.templatesUsed` stays cloud-only.

  **Internal deletions** (not public API, listed because they were large): `cloud/CloudEditor.vue`, `cloud/components/CloudHeader.vue`, `cloud/composables/useCloudInitialization.ts`, `cloud/composables/useCloudLifecycle.ts` and `core/src/cloud/editor.ts`. Their content is `EditorHeader.vue` (one shared header, with three slots for Cloud's controls), `cloud/createCloudRuntime.ts` (bootstrap + adapters) and Cloud's decorated templates provider, which is where the websocket-connect-on-load choreography belongs.

  **New on `initCloud()`:** `onDirtyChange` and `unsavedChangesGuard`, the two keys `init()` already had. The `beforeunload` guard is on by default, so a Cloud session can no longer lose work on tab close; pass `unsavedChangesGuard: false` to own that prompt yourself.

  **Fixed along the way:** the OSS editor's drag ghost showed an English "Drop here" whatever the locale, and `init({ fonts: { defaultFont } })` never seeded a blank template's body font — both were wired only on the deleted Cloud side.

  **Preserved deliberately:** Cloud's lint save-gate. `TemplatesProvider` saves now route through an optional `SaveGate`, so the shared header's Save, `Cmd`+`S`, autosave and the version-restore confirmation all still honour the server's `accessibility.blockOnError` policy — autosave by skipping silently rather than raising a prompt on a debounce timer.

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

- d256b41: Add a bring-your-own **templates provider**: the editor's save/load lifecycle over your own storage.

  Pass three methods as `init({ templates })` and the editor grows the chrome that goes with them — an inline-editable template name in the header, a save button, a three-state save-status indicator, `Cmd`/`Ctrl`+`S`, optional debounced autosave, and a `beforeunload` guard for unsaved work:

  ```ts
  const editor = await init({
    container: "#editor",
    templates: {
      load: (id) => fetch(`/api/templates/${id}`).then((r) => r.json()),
      create: (input) => post("/api/templates", input),
      save: (id, patch) => patchJson(`/api/templates/${id}`, patch),
    },
    autoSave: true,
  });

  await editor.load("tpl_123");
  ```

  Omit `templates` and no chrome appears: no name field, no save button, no status indicator. `onChange` keeps working exactly as before, and `Cmd`/`Ctrl`+`S` flushes its debounce immediately so a consumer persisting from `onChange` still receives the keystroke. (`onSave` is removed in this same release — see the render-provider entry.)

  New in `@templatical/types`: `Template`, `TemplatePatch`, `TemplatesProvider`. `create` and `save` are `false | fn` and **required**, mirroring `SavedBlocksProvider` — disabling one is a decision you state rather than something you get by forgetting a method. `save: false` yields a genuine read-only mode: the save button, the status indicator and the rename affordance all disappear, while loading and local editing keep working.

  New in `@templatical/editor`: `templates`, `autoSave`, `autoSaveDebounce`, `onDirtyChange`, `templateNameField` and `unsavedChangesGuard` config keys, plus `create()`, `load()`, `save()` and `isDirty()` on the instance. The lifecycle methods are always present on the type and reject with an explanatory error when no provider is configured — the documented `toMjml()` convention.

  The header chrome has two switches of its own:

  - **`templateNameField: false`** hides the inline name field — for a store with no name column, or when your own chrome owns the name. It hides the field and nothing else: `create({ name })`, `setName()` and the `name` in each save patch keep working. `initCloud()` accepts the same key.
  - **`Template.createdAt` / `updatedAt`** (optional, ISO 8601) render a relative line under the name — "Updated 5m ago" — with the full date on hover, refreshing while the editor stays open. `updatedAt` wins when both are present, and the wording follows whichever was used, so a template your store never rewrote reads "Created". Neither field, or a value that does not parse, renders nothing. Both are absent from `TemplatePatch`: the editor never writes them, and it renders whatever `load` or `save` returned. The line appears whether or not `save` is available, which is what a read-only template has in place of a status indicator.

  The four relative-time labels now live in one shared top-level `time` namespace, replacing the three identical copies under `savedBlocks`, `comments` and `versionHistory`.

  **Breaking, type-only:**

  - `EditorState` in `@templatical/core` gains three required members — `template: Template | null`, `isSaving: boolean` and `isLoading: boolean`. Code that constructs an `EditorState` object literal, or that mirrors the interface, must add them. Reading state is unaffected.
  - `Template` moved from `@templatical/types`' cloud module into its own `templates` module. It is still exported from the package root and re-exported from the cloud module, so no import breaks.
  - `useConditionPreview`, `useHistoryInterceptor` and `useCollaborationBroadcast` now take the minimal structural slice of an editor they actually use, instead of a whole `UseEditorReturn`. Passing either editor still works; a caller that relied on the parameter type by name should use the exported `ConditionPreviewEditor` / `HistoryInterceptorEditor` instead.

  Also fixed: a save that resolves _after_ an edit landed mid-flight no longer clears the dirty flag. Clearing it claimed the edit was persisted, and — because autosave decides dirtiness at debounce time — made the follow-up save skip it.

  Docs: [Saving & Loading Templates](https://docs.templatical.com/backend/templates).

- d256b41: Version history becomes a bring-your-own provider, and "snapshot" is renamed to "version" throughout.

  `init()` takes a new `versionHistory?: VersionHistoryProvider` key. Configure it and the editor grows a history control in the header — step older and newer through past states, preview one on the canvas, restore it. Omit it and none of that UI is downloaded.

  ```ts
  init({
    container,
    templates: myTemplatesProvider,
    versionHistory: {
      list: (templateId) =>
        fetch(`/api/templates/${templateId}/versions`).then((r) => r.json()),
      get: (templateId, versionId) =>
        fetch(`/api/templates/${templateId}/versions/${versionId}`)
          .then((r) => r.json())
          .then((v) => v.content),
      create: false,
      restore: (templateId, versionId) =>
        fetch(`/api/templates/${templateId}/versions/${versionId}/restore`, {
          method: "POST",
        }).then((r) => r.json()),
    },
  });
  ```

  `list` and `get` are the operations and cannot be disabled; `create` and `restore` each take `false` instead of a function, so turning one off is a decision you state rather than something you get by forgetting a method.

  **Your `save` records the versions, not the editor.** Whichever `TemplatesProvider.save` you supply decides whether a save also records a version, which keeps throttling, retention and dedupe with the side that pays for the storage. `create` exists for versions a person asks for; the editor never calls it on its own.

  That rule is literal, and restore is no exception. Confirming a restore discards unsaved work, so **Restore asks first when there are unsaved changes** and offers to save them before restoring — through your ordinary `templates.save`, user-initiated. Without a `templates` provider, or with one whose `save` is `false`, the offer isn't made and the confirmation says plainly that the changes will be lost, because there is nowhere to put them.

  `initCloud()` does **not** take `versionHistory`, exactly as it does not take `templates`: a version is keyed to a template id Cloud issued, and Cloud's templates adapter keeps recording into Cloud's own store regardless. One passed from JavaScript is ignored with a console warning.

  **Restore is append-only** — it adds an entry rather than rewriting one. A backend with no atomic endpoint composes it in one line (`get` the old content, then `save` it), which the docs spell out.

  **Scrubbing stays synchronous.** Each `TemplateVersion` may carry an optional `content` — a _cache hint_, evaluated per entry, never an alternative to `get`. When it is present the editor previews that version in the same tick; when it is absent it calls `get` once and caches the result. So a provider that hydrates recent versions and omits older ones is a supported middle ground, and Templatical Cloud (which returns content on every entry) never waits.

  ### Breaking — snapshot → version, everywhere

  The rename is the largest part of this release. Cloud's REST routes change too.

  | Before                                                                   | After                                                                                                                                                     |
  | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `TemplateSnapshot` (`@templatical/types`)                                | `TemplateVersionResponse` — still Cloud's snake_case wire shape. The contract shape is the new camelCase `TemplateVersion`                                |
  | `useSnapshotHistory` (`@templatical/core/cloud`)                         | **Removed.** The reactive state is now `useVersionHistory` in `@templatical/core`, shared by both tiers, and takes a provider instead of an `authManager` |
  | `editor.createSnapshot()` (cloud core)                                   | **Removed.** A save records a version; `versionHistory.create` records one on demand                                                                      |
  | `ApiClient.getSnapshots` / `createSnapshot` / `restoreSnapshot`          | `getVersions` / `getVersion` / `createVersion` / `restoreVersion`                                                                                         |
  | `API_ROUTES["snapshots.*"]`, `templates/{id}/snapshots`                  | `API_ROUTES["versions.*"]`, `templates/{id}/versions`                                                                                                     |
  | `snapshotHistory.*` / `snapshotPreview.*` translation keys (cloud chunk) | `versionHistory.*` / `versionPreview.*` in the **OSS** chunk, in all seven OSS locales                                                                    |

  "Snapshot" was an implementation word, and it collided with the editor's undo/redo history — a different thing entirely (in-session, unsaved, per-keystroke).

  ### Breaking — Cloud internals (`@templatical/core/cloud`)

  Consumers using `initCloud()` are unaffected; these matter only if you import the cloud subpath directly.

  - `useEditor({ authManager })` is gone — the option was unused once persistence moved behind `TemplatesProvider`. Pass `templates` alone.
  - `createCloudTemplatesProvider`'s `save` now also records an automatic version, throttled to at most one per minute, and records nothing for a rename-only patch. This replaces the editor-side `createSnapshot()` on a timer, which put Cloud's retention policy in the editor. A version write that fails still resolves the save, but now logs a warning instead of being swallowed.
  - New export: `createCloudVersionHistoryProvider`.

  ### Cloud behaviour changes
  - **Autosave saves the template.** It previously created a snapshot and left the template itself unsaved, which meant "autosave" named two different things across the two entry points. It now routes through the same save the header button uses.
  - **Autosave does not fire while the lint save-gate would block.** No modal — one firing on a debounce timer would interrupt typing — but no save either, so `accessibility.blockOnError` stays a policy on every write path rather than a manual-save-only speed bump. The header keeps saying "unsaved", which is true, and the blocking issues stay listed in the Issues panel. Cmd+S and the header button remain gated, modal and all.
  - **The history list re-reads on every open** rather than only when empty, and no longer re-reads after every save. History also grows server-side, so a list fetched once went stale silently; and a refresh per save was a round-trip for a dropdown nobody had open.
  - The history control and preview banner are now shared components lazily loaded behind the capability, so an OSS consumer without a provider pays nothing for them.

  `VersionHistoryProvider.list` resolves to `{ versions, nextCursor? }` rather than a bare `TemplateVersion[]`, and `VersionHistoryListParams` carries `{ limit?, cursor? }`. The editor loads one page and calls `list` bare; a store that returns its whole history at once omits `nextCursor`. The envelope is there so that adding pagination later is not a breaking change — reserving only the params object would have covered the request and left the response needing a new shape.

## 0.26.3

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

## 0.26.0

### Minor Changes

- 753262e: Add an alignment option to the button block (#536).

  `ButtonBlock` gains `align: "left" | "center" | "right"`, surfaced in the button toolbar as the same sliding control image, video, social, title, menu and table already use. The renderer passes it through to `mj-button`'s native `align` attribute, and the editor canvas — which previously hardcoded centering — now mirrors it, so the preview, saved-block previews and the test-email dialog all agree with what gets sent.

  **Breaking (types):** `align` is required, matching `ImageBlock` / `VideoBlock` / `SocialIconsBlock`. Code that constructs a `ButtonBlock` literal without going through `createButtonBlock()` must add the field. Nothing else changes: the factory defaults to `"center"`, and both the renderer and the editor fall back to `"center"` for templates stored before the field existed, so existing content renders byte-for-byte as it did.

  Note `align` has no visible effect when `width` is `"full"` — the button spans the column either way. The control stays visible in that state rather than appearing and disappearing with the width mode, matching the image toolbar.

  The three importers now carry button alignment across instead of dropping it: BeeFree and Unlayer read the button's own `text-align`, and the HTML importer reads the wrapping cell's `text-align` or its legacy `align` attribute (an anchor is sized to its content, so its own `text-align` says nothing about placement).

## 0.25.2

## 0.25.1

## 0.25.0

### Minor Changes

- 7c24a7c: Add **`resolvePreview`** — a hook that resolves the template for preview surfaces using your own backend, so previews can show real data instead of tokens.

  ```ts
  await init({
    container: "#editor",
    resolvePreview: async ({ content, recipient }) => {
      const res = await fetch("/api/resolve-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, recipient }),
      });
      if (!res.ok) throw new Error("Could not resolve");
      return res.json();
    },
  });
  ```

  **This is what `MergeTag.sample` cannot do.** Samples substitute value tags client-side; they can't evaluate **logic tags** — `{% if %}` … `{% endif %}` blocks stay visible as keyword badges, because substituting a value isn't taking a branch. The editor only ever _recognises_ tags — `syntax` is a pair of regexes, and logic tags pass through to the MJML for whatever sends the email to evaluate. Taking a branch needs your data and your template language, so only your backend can.

  **Preview surfaces only, never while editing.** Runs on entering preview mode and — in the test-email dialog — on every recipient change, debounced 500ms. The editing canvas always shows the tag you inserted.

  **Degrades, never breaks.** If the resolver rejects, or returns something that isn't a `TemplateContent`, the preview falls back to the unresolved template and says so inline. A shape check means a mis-shaped API response degrades rather than throwing inside the render. Failures are deliberately **not** routed to `onError`: a degraded preview is user-visible and non-fatal.

  **Races are handled.** A superseded response is discarded even when it settles last, so switching recipient twice can't land the first answer. A _first_ resolve shows a skeleton; a re-resolve keeps the previous result on screen rather than flashing over content that's already correct.

  **Supersedes sample values entirely.** Configuring a resolver turns `MergeTag.sample` off: the Sample/Label switch never renders and the preview hint names your backend as the data source. This applies from the first frame rather than once a result lands — gating it on resolved content made the switch appear for the debounce plus resolver latency and then vanish. It also keeps the failure note truthful, since that note says the _unresolved_ template is showing.

  **Supersedes the display-condition filter too**, for the same reason. A block hidden by hand via its filter icon would otherwise stay hidden over resolved content — vetoing the condition your backend just evaluated against real data, while the "Show all hidden blocks" button sat there claiming blocks were hidden that the preview was showing. The filter and that button now step aside whenever a resolver owns the preview. The hides are **suppressed, not discarded**: they return on leaving the preview, so a view toggle never loses work, including when the resolve fails and the unresolved template is what renders. Editing is untouched, and previewing _without_ a resolver keeps simulate-then-preview exactly as before.

  **Display-only, structurally.** Resolved content reaches preview surfaces and nothing else: never editor state, never `getContent()`, never a send, never an export. The `content` handed to your resolver is a `safeClone` copy, so mutating it cannot affect the editor.

  Documented on a new **Preview Rendering** guide page covering all three preview layers — labels, `MergeTag.sample` and `resolvePreview` — how they compose, and use cases including letting the user pick an example audience from your own UI inside the callback.

  New exports from `@templatical/types`: `ResolvePreview`, `PreviewResolveContext`, `isRenderableTemplateContent`.

## 0.24.1

## 0.24.0

### Minor Changes

- c9b9eea: Add **`MergeTag.sample`** — an example value that previews render in place of the tag, so a preview reads like a delivered email instead of a list of field names.

  ```ts
  mergeTags: {
    tags: [
      { label: 'First Name', value: '{{first_name}}', sample: 'Ada' },
      { label: 'Plan', value: '{{plan_name}}', sample: 'Pro' },
    ],
  }
  ```

  Setting `sample` is the whole opt-in — there is no flag to enable alongside it. **Nothing appears until you configure one:** the Sample/Label switch renders only when at least one tag declares a `sample`, and previews default to Sample view only in that case. Set none and the editor behaves exactly as before, so this is a no-op for every existing configuration.

  **Preview surfaces only, never while editing.** Substitution happens in preview mode and in the test-email dialog's preview. On the editing canvas a tag always shows its label, so an author keeps seeing the field they inserted rather than a value they never typed.

  **A Sample / Label switch** appears beside the viewport toggle whenever a preview is showing, so you can flip between the realistic view and the field-name view. The choice lasts for the session.

  **The highlight follows the individual tag, not the view.** In Sample view a tag with a `sample` renders as ordinary text with no highlight, while a tag without one keeps its label _and_ its highlight. So a partly-configured template reads naturally where you've supplied data and stays visibly dynamic where you haven't — and the remaining highlights double as a list of tags still missing a sample.

  **Display-only, and structurally so.** A sample is never written to the template, never included in `getContent()`, never sent by the test-email feature, and never present in MJML or HTML output — those always carry the real token. In rich text the substitution replaces the whole `<span data-merge-tag>`, so the substituted markup has no token left in it to export; the stored content is untouched.

  Covered everywhere tags render: rich text, plain-string fields (button, image, video, menu), `html` block content, and top-level custom-block field values. Table cells are **not** covered — they are `contenteditable`, and injecting sample text into an editing control is a different problem. Logic tags (`{% if %}`) are unaffected: substitution replaces a value, it cannot evaluate a branch, so they stay keyword badges in both views.

  The built-in merge tag picker now shows a tag's sample, so an author can see what it will render before inserting.

  New exports from `@templatical/types`: `getMergeTagSample`, `hasMergeTagSamples`, `substituteHtmlMergeTagSamples`, `substituteTextMergeTagSamples`.

## 0.23.0

### Minor Changes

- 7d51750: Add **bring-your-own test emails** — let users mail themselves the template they're editing, sent through your own infrastructure.

  Previously Cloud-only. Now `init()` accepts a `testEmail` provider and one method is the whole integration:

  ```ts
  await init({
    container: "#editor",
    testEmail: {
      send: async ({ recipient, content }) => {
        const res = await fetch("/api/test-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recipient, content }),
        });
        if (!res.ok) throw new Error("Could not send the test email");
      },
    },
  });
  ```

  The editor owns the trigger, the dialog, recipient validation and the sending / success / error states; you own delivery. Omit `testEmail` and the feature is entirely absent — no button, and none of its UI code is downloaded.

  **Restricting recipients.** `allowedRecipients` drives the dialog: omitted gives a free-text field, one entry a read-only field, several a picker, and an empty array means nobody may be sent to (so no button renders at all). It restricts the _picker_ only — the array lives in the user's browser, so **validate the recipient on your server**.

  **Optional MJML.** Set `includeMjml` and the payload carries the rendered MJML, saving you a `renderToMjml()` call. It needs the optional `@templatical/renderer` peer; without it the send still happens with JSON only and one warning is logged, so always guard for `payload.mjml` being absent.

  **A live preview.** The dialog renders the template chrome-free at email width with a desktop / mobile switch, so a user can confirm what they're sending without leaving it. It honours display conditions — a block a condition excludes is omitted, so the preview never shows content the recipient won't get — and responsive blocks follow the switch rather than always rendering desktop. Merge tags render unresolved, and the dialog says so: it answers "is this the right template?", not "is this exactly what lands in the inbox?".

  `SavedBlockPreviewCanvas` is renamed **`BlockPreviewCanvas`** now that saved blocks and test email both use it, and gained a `viewport` prop plus condition filtering. Both default to the previous behaviour, so saved-block previews are unchanged. Internal component, not part of the public API.

  **Preview widths now come from one place.** A new `getEmailFrameWidth(settings, viewport)` helper backs the canvas, the preview canvas and the save dialog's scaled rows. Previously the previews hardcoded 600px while the canvas used the template's own `settings.width`, so a template with a custom body width previewed at the wrong size — and the save dialog's `transform: scale()` divided by that same hardcoded number, so the two had to agree by coincidence rather than by construction.

  **Upgrading to Cloud is a deletion.** `initCloud()` takes the same `testEmail` key with the same type: omit it and Templatical Cloud sends (using its own deliverability infrastructure and a server-signed recipient list), or leave it exactly as it is to keep your own sender — useful when mail must leave your own infrastructure for compliance reasons. Your users see no difference; the button, dialog and flow are the same components in both editors.

  New exports: `TestEmailProvider` and `TestEmailPayload` from `@templatical/types` and `@templatical/editor`, plus `createCloudTestEmailProvider` from `@templatical/core/cloud`.

  **Cloud internals changed.** `useTestEmail` is now configuration only — `isEnabled`, `allowedEmails` and a new `getSignature` — and its `sendTestEmail` / `isSending` / `error` members are gone, replaced by `createCloudTestEmailProvider` driving the shared editor seam. This keeps exactly one send path behind one UI. No runtime impact for `initCloud()` consumers, whose configuration is unchanged; only direct callers of the composable are affected, and Templatical Cloud has not shipped.

  Also fixed while migrating: an empty allowed-recipient list previously rendered a dialog with an empty picker and a permanently disabled Send button, instead of hiding the feature.

## 0.22.0

## 0.21.2

### Patch Changes

- 635eb7e: `initCloud()` now accepts a saved-blocks provider, and two unused types are removed.

  **`savedBlocks` accepts `boolean | SavedBlocksProvider` on `initCloud()`.** Previously Cloud took a boolean and OSS took a provider — the same key with a different type on each entry point, so moving an OSS integration to Cloud meant rewriting that line. Now:

  - omitted or `true` — backed by Templatical Cloud, gated on the `saved_modules` plan feature (unchanged);
  - `false` — off entirely (unchanged);
  - a `SavedBlocksProvider` — backed by your own store instead of Cloud's, and **not** plan-gated, because the plan feature licenses Cloud's storage rather than the editor's UI.

  Pure type widening, so existing Cloud consumers passing a boolean are unaffected. The practical effect is that upgrading from OSS to Cloud is now a deletion — drop the key to adopt Cloud's store, or leave it exactly as it is to keep your own.

  **Removed the unused `TemplaticalConfig` and `TemplaticalInstance` types from `@templatical/types`.** They duplicated the cloud editor's config and instance types and had drifted from them — `modules` was never renamed to `savedBlocks`, and later options were never added — so they described a config the SDK does not accept. The authoritative types are `TemplaticalCloudEditorConfig` and `TemplaticalCloudEditor`, both already exported from `@templatical/editor`, which is where `initCloud()` reads its config.

  No runtime impact, and in practice nothing to migrate: the types were never re-exported from `@templatical/editor`, were absent from the documentation, and described Cloud configuration. If you did import either name directly from `@templatical/types`, switch to the two above — TypeScript will point at the line.

## 0.21.1

## 0.21.0

### Minor Changes

- fc545c2: Open-source **Saved Blocks** — reusable groups of blocks users save and re-insert — backed by a consumer-supplied storage provider. Previously Cloud-only ("Saved Modules").

  The editor owns the UI; you own persistence. Templatical Cloud now consumes the same interface as one adapter rather than a separate implementation.

  Saving starts from a block's bookmark action and opens a **pick session**: plain clicks add or remove blocks on the canvas, a bar shows the count with Save/Cancel (Escape cancels, Enter confirms), and Save opens a dialog that asks for a name and previews the picked blocks. The preview lists them in pick order and each row can be dragged (or moved with the arrow keys from its grip handle) to reorder before saving; blocks are stored in whatever order the list ends in. Picking never touches the editor's block selection. Browsing gives search, an optional free-text **category** filter, live preview, insert-at-position, rename and delete. A category is set in the save dialog (suggesting the ones already in use) and editable inline afterwards; it is flat and optional — there are no folders. Both filters run in the editor over whatever `list()` returned, so a provider that simply returns its entries gets search and categories for free.

  **Permissions are the implementer's to set.** Each mutation on the provider is `false | fn`: pass `false` and the editor hides that affordance rather than letting the user try and fail. For exceptions on individual entries, return `canUpdate` / `canDelete` on them — absent means allowed. Setting all three to `false` gives a read-only library users still browse, preview and insert from, since insertion never touches your store. `list` cannot be disabled.

  **Nothing is fetched until the user opens the browser or the save dialog** — `list()` is never called on editor load. The rail entry is present from the first paint whenever a provider is configured, so a slow or empty `list()` can neither delay the editor nor shift the sidebar; the browser shows skeleton rows on a first open, and reopens render the previous entries while refreshing underneath.

  ```js
  import {
    init,
    createLocalStorageSavedBlocksProvider,
  } from "@templatical/editor";

  // Zero-backend option, for demos and prototypes:
  await init({
    container: "#editor",
    savedBlocks: createLocalStorageSavedBlocksProvider(),
  });

  // Or implement `SavedBlocksProvider` against your own API:
  await init({ container: "#editor", savedBlocks: myProvider });
  ```

  **Off by default.** With no `savedBlocks` provider the feature is entirely absent and none of its UI code is downloaded — the pick bar and both dialogs are lazily loaded chunks fetched only when actually used.

  Ordering belongs to the provider: the browser renders `list()`'s order verbatim and never re-sorts, so you control it server-side. `createdAt` / `updatedAt` are display only — each entry shows a relative timestamp (hover for the absolute date) and both fields are optional.

  New exports:

  - `@templatical/types` — `SavedBlock`, `SavedBlocksListParams`, `SavedBlocksProvider`
  - `@templatical/core` — `useSavedBlocks`, `createLocalStorageSavedBlocksProvider`
  - `@templatical/core/cloud` — `createCloudSavedBlocksProvider`
  - `@templatical/editor` — `savedBlocks` config option, plus re-exports of the provider factory and types

  ### Breaking changes
  - **`useSavedModules` is removed** from `@templatical/core/cloud`. Use `useSavedBlocks` from `@templatical/core` with a provider — `createCloudSavedBlocksProvider(authManager)` for Cloud. The return shape changed: `modules`/`loadModules`/`createModule`/`updateModule`/`deleteModule` → `savedBlocks`/`load`/`create`/`update`/`remove`.
  - **`SavedModule` is removed** from `@templatical/types`. Use `SavedBlock`, whose `createdAt`/`updatedAt` are now optional (a browser-local or in-memory store may not track them).
  - **`initCloud()`'s `modules` option is renamed to `savedBlocks`.** `modules: false` becomes `savedBlocks: false`.
  - **Editor translation keys renamed.** `blockActions.saveAsModule` → `blockActions.saveAsBlock`, `sidebarNav.browseModules` → `sidebarNav.browseSavedBlocks`, and the cloud chunk's `modules.*` namespace moved into the OSS chunk as `savedBlocks.*`. Only affects consumers overriding translations directly.

  The Cloud REST contract is unchanged: `ApiClient.listModules`/`createModule`/`updateModule`/`deleteModule` and the `saved-modules` routes keep their names and paths.

  ### Fixes
  - Cloud no longer renders a dead "save as block" button on plans without the saved-blocks entitlement. Availability is now a reactive signal on the capability, so the control appears only when the feature actually works.

## 0.20.0

### Minor Changes

- 90f088e: Add per-field color presets to custom-block color fields.

  A `color` field in a `CustomBlockDefinition` now accepts the same `presets` / `allowCustom` pair as the editor-wide `colors` config, applied to that one field — so a field can be scoped to a color role (an accent/ink pair, say) while every other picker keeps the global palette. Entries are validated as `#rgb` / `#rrggbb` hex, exactly like editor-level presets.

  A field's `presets` **replace** the editor-wide palette for that field rather than intersecting it, so a locked field can carry colors the global grid doesn't list; what a field can never do is unlock a locked editor. Setting neither inherits the editor's palette and its `allowCustom`; `allowCustom: false` locks one field while the rest of the editor stays free-form; `allowCustom: true` cannot unlock a field when `colors.allowCustom` is `false`. An empty `presets: []` — or one whose entries are all invalid — narrows nothing, so the field inherits the editor's palette.

  Field configs that can't be honoured are reported once per block definition, naming both the block type and the field key: invalid preset entries, an ignored empty list, an ignored `allowCustom: true`, and a locked field whose `default` its own palette can't reselect. Non-breaking — color fields that set neither option render exactly as before.

## 0.19.0

### Minor Changes

- ef6deec: Add a `colors` editor option for a preset color-picker palette.

  `colors.presets` renders a clickable grid inside every color picker popover (block toolbars, template settings, rich text, custom-block color fields); clicking a preset applies it and the preset matching the current value is marked selected. Presets must be `#rgb` / `#rrggbb` hex — invalid entries are skipped with a console warning. The grid is an ARIA radio group: arrow keys rove focus between chips (roving tabindex) and Enter/Space activate.

  `colors.allowCustom: false` (with presets) hides the wheel and hex input so authors can only pick from the palette — a white-label / brand-kit constraint. In this locked mode the palette leads with a "no colour" chip that restores the unset (inherit) state, and the editor warns when any `blockDefaults` / `templateDefaults` colour falls outside the palette. It is ignored with a warning when no presets are configured. Non-breaking — pickers render exactly as before when `colors` is unset.

- b8fbca0: Add a `fonts.builtIns` option to restrict which of the seven built-in fonts the font picker offers.

  `builtIns: true` (or omitting it) keeps all seven built-ins — the current behaviour. `builtIns: false` drops them all so the picker lists only `customFonts`. A `builtIns: string[]` allowlist keeps just the named families, matched case-insensitively; a name that isn't a built-in is logged with a warning and skipped, the same way `paletteBlocks` treats an unknown entry.

  Filtering only affects the picker: excluding a built-in never removes a custom font, a custom font stays usable as `defaultFont` when every built-in is excluded, and content already using an excluded family still resolves to its proper fallback stack. When the family new templates seed (`fonts.defaultFont`, or Arial by default) isn't in the offered list, the editor warns once at init so the mismatch is caught. Non-breaking — the default is unchanged.

## 0.18.0

## 0.17.1

## 0.17.0

## 0.16.5

## 0.16.4

### Patch Changes

- 1801876: Add a per-section "Stack on mobile" control and make the mobile preview stack columns

  - **Fix (#395):** the editor's canvas mobile preview now stacks multi-column sections (each column full-width) on the mobile viewport, matching the exported email. Previously columns stayed side-by-side in the preview while the sent email stacked them.
  - **Feature (#396):** new optional `SectionBlock.stackOnMobile`. A "Stack on mobile" toggle in the section settings (shown for multi-column sections, on by default) lets you opt out of stacking — the columns then render inside an `<mj-group>` and stay side-by-side on mobile, reflected in both the canvas preview and the MJML output. Existing templates are unaffected: an absent value keeps MJML's default stacking behavior.

## 0.16.3

## 0.16.2

## 0.16.1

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

## 0.15.1

## 0.15.0

### Minor Changes

- 7afeacb: Add type-ahead merge tag autocomplete to input and textarea fields

  Typing the syntax opener (e.g. `{{`) in any merge-tag-enabled input or textarea — button/image/video/menu links, image alt text, template settings, and custom-block text fields — now surfaces the same autocomplete popup as the rich-text editor. The popup, filtering, keyboard navigation (Arrow / Enter / Tab / Escape), and caret positioning are shared with the TipTap path, so behavior is identical across both surfaces. Controlled by the existing `mergeTags.autocomplete` flag (default on; auto-disabled when `tags` is empty or a custom syntax is used).

  `@templatical/types` gains `getSyntaxClosingChar()` alongside `getSyntaxTriggerChar()`.

## 0.14.0

### Minor Changes

- 718d781: Add an optional outer frame to section blocks (`section.wrapper`) — a full-width band with its own background, padding, and corner radius that frames the section, rendered as an `mj-wrapper` around the section's `mj-section`. This makes the common "white card on a colored band" layout possible without nesting sections (which MJML forbids). Enable it from the section toolbar's Wrapper panel, or set `createSectionBlock({ wrapper: { backgroundColor, padding, borderRadius } })`; omit it and existing templates are unchanged. (#312)

### Patch Changes

- 710c9be: Add an optional `borderRadius` (px) to section blocks. Set it from the section toolbar or via `createSectionBlock({ borderRadius })`; the renderer emits it as `border-radius` on the `mj-section`, so a section with a background color reads as a rounded card on a contrasting background. Omitted or `0` keeps square corners, so existing templates are unchanged. First step toward the framed "card on colored background" pattern. (#312)

## 0.13.0

## 0.12.1

## 0.12.0

### Minor Changes

- 7b76e46: Add a `width` option to button blocks: buttons can be set to a fixed pixel width or stretched to full width (`'full'`), independently of their label, instead of always shrinking to fit their content. Omitting `width` keeps the previous content-sized behavior, so existing templates are unaffected (#260).
- a209073: Add website option to social icons

### Patch Changes

- 67f44fb: Centralize social-icon glyph data (SVG path + brand color) into a single `SOCIAL_ICON_GLYPHS` map in `@templatical/types`, shared by the editor's inline-SVG renderer and the renderer's PNG rasterizer (which previously each kept their own copy). Adding a platform to the `SocialPlatform` union is now a compile error until its glyph exists, so the editor and renderer can no longer drift out of sync. Social platform dropdown labels now resolve through i18n (`social.platforms`) instead of a hardcoded English name.

## 0.11.1

## 0.11.0

## 0.10.4

## 0.10.3

## 0.10.2

### Patch Changes

- 5676cb3: Fix `Converting circular structure to JSON` when exporting after a drag inside a section (#203)

  Dragging a block within a section column could leave a Sortable expando back-ref (`HTMLDivElement.SortableXXX → instance → el → div`) reachable from the editor's live content. The public `getContent()` serialized with a naked `JSON.stringify`, so it threw on that cycle and broke export until the section was removed.

  - `@templatical/types`: add the cycle-safe `safeClone()` helper (`WeakSet`-replacer JSON round-trip that drops self-referencing back-refs instead of throwing).
  - `@templatical/editor`: `init().getContent()` and `initCloud().getContent()` now clone via `safeClone()`; the pre-ready fallback also defaults to an empty template instead of throwing when no content was supplied.
  - `@templatical/core`: `history.cloneContent()` now reuses `safeClone()` (same behavior, deduplicated).

## 0.10.1

### Patch Changes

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

- 5d961a3: Remove the unimplemented `BaseBlock.customCss` per-block CSS surface.

  `BaseBlock.customCss?: string` was a typed field with a "Custom CSS" textarea in the block settings panel, but no renderer ever read it — the field was dead data (same shape as the `styles.responsive` removal in #154). The editor textarea, the type field, and the three locale strings (`customCss` / `css` / `cssPlaceholder`) plus the docs section are removed.

  Per-block free-form CSS is the wrong shape for an email editor: it targets end-users (who typically aren't email-CSS fluent), it doesn't dedupe across instances, and there is no reliable rendering surface for it that survives email-client variance. Custom-block-scoped CSS belongs at the definition level (developer-authored, deduped, emitted to `<mj-head><mj-style>…</mj-style></mj-head>`) — tracked separately in #155.

  **Migration:** saved templates carrying a `customCss` string keep parsing — the extra key is ignored at runtime. No data migration is required; nothing read the field before this change, so no rendered output changes.

- 4309923: Collapse the responsive model to Desktop + Mobile, dropping the `tablet` tier.

  `ViewportSize` is now `"desktop" | "mobile"` and `BlockVisibility` drops its `tablet` field. The editor's viewport toggle no longer offers a Tablet preview, and the renderer emits a single 480px breakpoint (`tpl-hide-mobile` ≤480px, `tpl-hide-desktop` ≥481px) instead of three bands. A "tablet" breakpoint isn't a meaningful concept for email (bodies are ~600px wide; a tablet viewport renders at full desktop width), and the useful responsive split is binary — mobile vs. not-mobile, matching MJML's model.

  **Migration:** saved templates carrying `visibility.tablet` keep parsing — the extra key is ignored at runtime. A block previously hidden only on tablet (`tablet: false` with `desktop`/`mobile` true) will now show on 481–768px devices, because there's no longer a `tpl-hide-tablet` class. No data migration is required; re-saving a block normalizes its visibility object to the new shape.

- af913bb: Remove `margin` from `BlockStyles`.

  `margin` was a canvas-only style: it surfaced in the block settings panel and applied to the editor wrapper, but the renderer never read it, so it was dropped from the exported email — a WYSIWYG mismatch. Email spacing is expressed via `padding` (the renderer honors it on every block), so `margin` added a second, unreliable spacing control with no email output.
  - `BlockStyles.margin` is removed from the type and from `createDefaultStyles()`.
  - The Margin inputs are removed from the block settings panel, and the editor canvas no longer applies a wrapper margin.
  - The BeeFree, Unlayer, and HTML importers no longer emit a `margin` field on converted blocks.

  Use `padding` for block spacing. Persisted templates that still carry a `margin` key load fine — the extra field is ignored.

- 72e1e58: Remove the unimplemented `BlockStyles.responsive` / `ResponsiveStyles` surface and make preview mode honor block visibility.

  `styles.responsive` (tablet/mobile padding overrides) was typed and documented but read by neither the renderer nor the editor preview, so the values were dead data (#146). The `ResponsiveStyles` type, the `responsive` field on `BlockStyles`, and their docs are removed. Per-breakpoint padding is intentionally not implemented: email clients vary in media-query support (Outlook desktop ignores them entirely) and MJML already stacks columns and scales fluidly on mobile. Use `visibility` for per-viewport show/hide.

  The editor preview now actually hides blocks that are set hidden on the current viewport (previously they were only dimmed with a badge), so the preview matches the exported MJML.

## 0.9.1

## 0.9.0

### Minor Changes

- 4dfe37e: Add a built-in merge tag picker modal. When `mergeTags.tags` is configured without `mergeTags.onRequest`, clicking "Insert merge tag" now opens a searchable, keyboard-navigable picker that lists every tag. The picker supports optional grouping (via a new `group` field on `MergeTag`) and per-tag helper text (via a new `description` field). `onRequest` continues to take precedence when set.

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

## 0.8.4

## 0.8.3

## 0.8.2

## 0.8.1

## 0.8.0

## 0.7.3

## 0.7.2

## 0.7.1

## 0.7.0

## 0.6.7

## 0.6.6

## 0.6.5

## 0.6.4

## 0.6.3

## 0.6.2

## 0.6.1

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

## 0.5.1

## 0.5.0

## 0.4.0

### Minor Changes

- f5a94ab: Add new `@templatical/import-unlayer` package that converts Unlayer design JSON (the output of `editor.saveDesign(...)`) into Templatical's `TemplateContent` shape. Mirrors `@templatical/import-beefree`: maps `text`, `heading`, `image`, `button`, `divider`, `html`, `menu`, `social`, `video`; reports `timer` as html-fallback and `form` as skipped; flattens 4+ column rows; surfaces a per-content conversion report. MIT-licensed.

  The Unlayer migration guide (`/guide/migration-from-unlayer` and `/de/guide/migration-from-unlayer`) is rewritten around the importer. The playground replaces the BeeFree-only chooser button with a single "Import existing template" modal that exposes BeeFree and Unlayer as tabs. README, license FAQ, security policy, and contributing guide reflect the new package; cloud headless API reference adds the matching `templates/import/from-unlayer` route row.

## 0.3.2

## 0.3.1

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

## 0.2.1

### Patch Changes

- e526711: Fix a batch of bugs uncovered by a targeted audit:
  - **`@templatical/core` `useAutoSave`**: a save scheduled inside the debounce window no longer fires after `enabled` flips to `false` or `pause()` is called. The setTimeout callback now re-checks both gates.
  - **`@templatical/media-library` `init()`**: two rapid `init()` calls no longer orphan the first-mounted Vue app. The "unmount existing" guard moved after the awaits so the second call observes the first instance.
  - **`@templatical/core` `useEditor.moveBlock`**: passing an invalid `targetSectionId` no longer deletes the block. The target section is resolved before the source is mutated, so an invalid target is now a clean no-op.
  - **`@templatical/core` `useEditor` lock checks**: `addBlock` and `moveBlock` now respect `isBlockLocked` for the target section / moved block, matching the existing checks on `updateBlock` and `removeBlock`.
  - **`@templatical/editor` keyboard shortcuts**: `Cmd/Ctrl+S` now triggers save when Caps Lock is on. The handler matches `e.key.toLowerCase() === "s"` to mirror the `z` (undo/redo) handler.
  - **`@templatical/editor` `init()` and `initCloud()`**: same race fix as the media-library one — concurrent calls no longer orphan the first-mounted editor app.
  - **`@templatical/types` `resolveSyntax`**: passing an unknown preset name now falls back to `liquid` instead of returning `undefined` and crashing downstream callers.
  - **`@templatical/editor` `useFonts`**: a custom font that fails to load is now registered for cleanup, so its `<link>` tag is removed on editor unmount instead of leaking in `<head>`.
  - **`@templatical/core` `useHistoryInterceptor`**: history snapshots are no longer recorded for no-op mutations (e.g. updating a peer-locked block), preventing the undo button from becoming a silent no-op.
  - **`@templatical/editor` `useRichTextEditor`**: unmounting the host component while TipTap extensions are still loading no longer leaks a TipTap editor instance. A `destroyed` guard short-circuits and disposes any editor created across the await boundary.
  - **`@templatical/media-library` `useMediaLibrary.loadItems` / `loadMore`**: a stale `browseMedia` response from a previous folder no longer overwrites the current view. Each request carries a monotonic token and only the latest response commits to state.
  - **`@templatical/types` `isMergeTagValue`**: handlebars logic tags such as `{{#if x}}` and `{{/if}}` are no longer misclassified as value merge tags by the liberal handlebars value regex.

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

## 0.1.2

## 0.1.1

## 0.1.0

## 0.0.6

## 0.0.5

## 0.0.4

## 0.0.3

## 0.0.2
