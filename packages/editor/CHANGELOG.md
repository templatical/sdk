# @templatical/editor

## 1.1.0

### Minor Changes

- 6bce2c0: "Learn more" in the Issues tab now opens help pages written for the person who edits the email. They cover every lint rule in plain English and German, with what the issue means, why it matters and how to fix it.

  `LintIssue.reference` points at those pages, `https://docs.templatical.com/help/<page>#<rule-id>` with a hyphen for the dot in the rule id, and at their `/de/` version when `messageLocale` is German. It used to point at the rule catalogs or at a third-party site such as w3.org. Code that compares `reference` with a fixed address needs the new one; `ruleId` is the stable way to recognise a rule.

- ac3256b: The editor's header has **Undo** and **Redo** buttons, first on the left. They appear by default; `init({ header: { historyButtons: false } })` hides them, and the keyboard shortcuts keep working. The header switches to its compact layout a little earlier to make room, and a compact header narrower than 600px leaves the buttons out. `Ctrl+Y` now redoes as well.

  Undo and redo no longer act while a version from the version history is on the canvas. Before, undo replaced the previewed version with an old step of the template, and leaving the preview kept that version as a redo step. An edit made on the previewed version was also recorded as an undo step of the template.

- 6913069: `init({ lint: { references } })` controls the "Learn more" links in the Issues panel. `false` hides them, and a function returns your own help URL for each issue, or `null` to hide that issue's link. Without the option each link opens the issue's own `reference`, as before. The editor also exports the `LintIssue` type and the types it uses.

### Patch Changes

- 59d3ed4: With collaboration, content edits made while `load()` or `create()` waits for its provider are no longer lost. They are sent to the template that is still open. Loading that same template again keeps them, and `create()` without content carries them into the new template. Before, the answer replaced them without a notice, and another session's batch or an undo in that time took them off the canvas.

  `useEditor()` returns a new `isReplacing` ref: true while `load()` or `create()` applies its provider's answer.

- c3e79f9: Lint messages are easier to understand for the person who edits the email, in every bundled language. For example, "A link in this block has an empty or '#' href." is now "A link in this block leads nowhere." Field names, numbers and addresses stay in the text; HTML details such as the empty `href` are left out, and the rule id still identifies the problem. The messages also use the editor's own labels now, such as "Abschnitt" in German. Rule ids and severities are unchanged.
- dd646cd: With collaboration, `load()` of the template that is already open no longer puts back older content when a change was confirmed while the request ran. The canvas showed the older content, and `revision` went back with it, until the next change arrived.
- Updated dependencies [6bce2c0]
- Updated dependencies [c3e79f9]
  - @templatical/quality@1.1.0
  - @templatical/renderer@1.1.0

## 1.0.3

### Patch Changes

- 2a407d0: Open and close the AI and Comments panels without a slide under `prefers-reduced-motion: reduce`. The rules for it were in the stylesheet, but above the ones they override, so the panel, the properties panel and the canvas still moved for 240ms.
- @templatical/quality@1.0.3
  - @templatical/renderer@1.0.3

## 1.0.2

### Patch Changes

- f4ac694: With collaboration on, an image block's Browse Media button and image drops, and a custom block's data-source button, are disabled on the canvas while another session holds the block's lock. Before, the upload, pick or fetch ran and its result was then refused, which could leave an unused file in your storage. In a language view, a lock on another language still leaves them usable; the default view conflicts with every lock on the block.

  A pick, upload or fetch already running when the lock arrives is still submitted when it finishes: it is saved if the lock is gone by then, or refused with the "Your change wasn't saved" notice.

- @templatical/quality@1.0.2
  - @templatical/renderer@1.0.2

## 1.0.1

### Patch Changes

- db136d7: With collaboration on, a title, paragraph or table cell no longer opens its text editor while another session holds the block's lock, and an open one closes when such a lock arrives. Before, the editor and its toolbar opened, or stayed open, and the text typed there was refused. In a language view, a lock on another language still leaves the block editable; the default view conflicts with every lock on the block.

  When a lock arrives, typing the backend already accepted stays. Typing not sent yet is refused, and the editor now says "Your change wasn't saved", naming who is editing. Before, "… is editing this block" replaced that notice. In `useCollaboration`, `onNotice` therefore reports `selectionRefused` before the `editRefused` it causes.

- @templatical/quality@1.0.1
  - @templatical/renderer@1.0.1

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

  - `EditorState.darkMode` → `EditorState.darkPreview` (`@templatical/core`).
  - `useEditor().setDarkMode(value)` → `useEditor().setDarkPreview(value)` (`@templatical/core`).
  - `init({ header: { darkModeToggle } })` → `init({ header: { darkPreviewToggle } })` (`@templatical/editor`); `HeaderOptions.darkModeToggle` → `HeaderOptions.darkPreviewToggle`.

  The flag inverts the email on the canvas to preview it in dark mode. The editor's own light or dark chrome is `uiTheme`, which is unchanged.

- 2edc56a: Breaking changes:

  - `useEditor().removeBlock(blockId)` → `useEditor().deleteBlock(blockId)` (`@templatical/core`). The `removeBlock` option of `useBlockActions` and the `removeBlock` member of `HistoryInterceptorEditor` are `deleteBlock` too.
  - `useComments().remove(commentId)` → `useComments().delete(commentId)` (`@templatical/core`). `delete` is a reserved word: destructure it as `const { delete: deleteComment } = useComments(options)`.
  - `useSavedBlocks().remove(id)` → `useSavedBlocks().delete(id)` (`@templatical/core`), destructured the same way.
  - `LintPatchContext.removeBlock` → `LintPatchContext.deleteBlock` (`@templatical/quality`). A headless caller that builds a `LintPatchContext` renames the key.

  Every removal in the SDK is now called delete, matching `useBlockActions().deleteBlock`, the providers' `delete` methods and the `deleteBlock` operation.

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

  - `TRANSLATABLE_HTML_FIELDS` gains `table: ["rows.*.cells.*.content"]`, so `localeStrings`, `applyLocaleStrings`, Translate and `templatical strings` treat a table cell's `content` as `format: "html"`, as they do a paragraph's. Since 1.0 a cell holds inline HTML: an export now keeps its markup and masks a merge-tag chip as one `<x id="n"/>` placeholder, and `strings import` checks a cell translation with the rich-text safety rules instead of the text rules. A `TranslationProvider` receives table cells as `html` fields: send them with HTML handling (`tag_handling=html` for DeepL).
  - The patterns carry element ids (`*`), so matching a concrete path with `TRANSLATABLE_HTML_FIELDS[type].includes(path)` misses every table cell. Match segment by segment, `*` standing for one segment, as `TRANSLATABLE_FIELDS` is matched.

- 2edc56a: Breaking changes:

  The server kit doesn't mount routes, set CORS or build `done` events, so every backend makes these changes, kit or not. There is no fallback for the old header, route or done shape: deploy the editor and the backend together.

  - Session header: `X-Templatical-Session` → `Templatical-Session`. `readAiRequest` reads the new header; rename it in any CORS allow-list and in code that reads it directly.
  - Translate route: `POST /templates/{template}/translate` → `POST /templates/{template}/ai/translate`. Mount the translate handler at the new path, with the same template authorization.
  - New `AiWireErrorCode` (`keyof typeof AI_ERROR_STATUS`, every code the wire answers with), exported from `@templatical/ai-kit/client`, `/server` and `/testing` with `AI_ERROR_STATUS`. `AiErrorEvent.code` is `AiWireErrorCode | (string & {})`: a backend's own code still passes through. `AiErrorCode` (the seven codes a provider rejects with, from `@templatical/types`) is unchanged and still keys `AI_ERROR_MESSAGES`.
  - `AI_ERROR_STATUS`: `Readonly<Record<string, number>>` → an object keyed by `AiWireErrorCode`. Indexing it with a plain `string` no longer compiles: guard it with an own-property check, `(code: string): code is AiWireErrorCode => Object.hasOwn(AI_ERROR_STATUS, code)`, and keep a fallback status for a backend's own codes (`in` also matches inherited names such as `toString`).
  - Done events require `kind`: `{ type: "done", messageId }` → `{ type: "done", kind: "turn", messageId }`; `{ type: "done", html }` → `{ type: "done", kind: "rewrite", html }`; `{ type: "done", alt }` → `{ type: "done", kind: "alt", alt }`. Add `kind` to every `done` event the backend writes; `aiEventStream` sends events as given.
  - `AI_FIXABLE_RULES` and `AI_ALT_TEXT_RULES`: readonly string-literal tuples → `readonly string[]`.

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

  - After `editor.unmount()`, every other instance method throws `SdkError` with `code: "unmounted"`, or rejects with it when it returns a promise. `getContent()` and `getLocale()` no longer answer from the config, `insertBlock()` no longer returns `null`, and `setUiTheme()`, `setMergeTags()`, `setContent()`, `setLocale()`, `refreshPreview()`, `isDirty()` and `getCustomBlockStylesheet()` no longer return quietly. Replace calls on an unmounted instance with calls on the instance a new `init()` returns, and drop the reference when you unmount it; check `error.code === "unmounted"` where a late call can't be avoided.
  - The same rule covers a handle that a later `init()` on the same container replaced, and a handle a later `init()` overtook before it mounted (it used to answer from its own config as if not yet ready). Use the handle the later `init()` returned and drop the superseded one; the superseded handle's `unmount()` is still a no-op.

  `unmount()` stays safe to call more than once. Methods called before the editor is ready keep their behaviour: `create()`, `load()`, `save()` and `renderCustomBlock()` reject with `not_ready`, and the synchronous methods answer from the config.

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

- 2edc56a: `@templatical/editor` exports every type its configuration, its instance and the template content use, so an editor-only install can name them without installing `@templatical/types` or `@templatical/quality`. New type exports:

  - Provider and config contracts: `CommentsProvider`, `Comment`, `CommentAuthor`, `CommentChange`, `CommentInput`, `CommentPatch`, `CommentsListParams`, `CountdownProvider`, `EditorUser`, `MergeTag`, `MergeTagRequestContext`, `SyntaxPreset`, `SyntaxPresetName`, `TranslationProvider`, `TranslationRequest`, `TranslationResult`, `TranslationField`, `VersionHistoryProvider`, `VersionHistoryListParams`, `VersionHistoryListResult`, `TemplateVersion`, the media provider's `MediaAssetPatch`, `MediaCategory`, `MediaCreateInput`, `MediaFolder`, `MediaFolderInput`, `MediaFoldersProvider`, `MediaListPage`, `MediaListParams`, `MediaResult`, `MediaStorageInfo`, `MediaUsageInfo`, `SavedBlockInput`, `SavedBlockPatch`, the custom block field types (`CustomBlockField` and its members, `SelectOption`, `DataSourceConfig`, `DataSourceFetchContext`), `AiMergeTag`, `AiMergeTagSyntax`, `AiMessageKind`, `AiRewriteHandlers`, `AiRewritePreset` and `OperationErrorCode`.
  - Each member of `Operation` (`AddBlockOperation`, `UpdateBlockOperation`, …) and `LocaleLayerExpect`.
  - The block model: `Block`, `BaseBlock`, every block type (`ButtonBlock`, `SectionBlock`, …), `TemplateSettings`, their field types (`BorderValue`, `SpacingValue`, `BackgroundImage`, `SocialIcon`, `MobileOverrides`, …) and `BlockDefaultsFor`.
  - The lint options inside `init({ lint })`: `LintOptions`, `A11yLintOptions`, `StructureLintOptions`, `LinkLintOptions`, `DeliverabilityLintOptions`, `CompatLintOptions`, `LocalizationLintOptions`, `LintThresholds`, `DeliverabilityThresholds`, `CompatibilityThresholds`, `RuleOverrides` and `Severity`.

  These types are the same ones `@templatical/types` and `@templatical/quality` export, so a value typed with either package fits the other.

### Patch Changes

- 2edc56a: With collaboration, the editor sends no batch and asks for no block lock until the provider's first `join` settles. Before, they could go out while `join` was still running, so a backend that registers the session in `join` refused them. If `join` rejects, what waited is still sent; if the template closes or the page goes away first, unsent edits are.
- 2edc56a: Breaking changes:

  - `@vue/reactivity` is a required peer of `@templatical/core` instead of a runtime dependency. Install `@vue/reactivity@^3.5.0` next to `@templatical/core`. In a Vue app, install the version your `vue` uses, so Vue and core share one reactivity instance; Vue's own copy doesn't satisfy the peer by itself. `@templatical/editor` users need nothing.

  Fixes:

  - `@templatical/core` no longer imports `vue` at runtime or in its type declarations. `useComments`, `useSavedBlocks` and `useVersionHistory` imported `vue`, which core never declared, so a headless install without `vue` failed when the module loaded.
  - `useCommentListener` re-subscribes after a template change in a microtask, so a `subscribe` that throws or changes the template can't interrupt `load()`. A new optional `onError` option receives an error `subscribe` throws (without it the error is logged), and events from a replaced subscription are ignored. The editor passes its own `onError` to it.

- 2edc56a: Inserting a saved block normalizes its merge tags the way a template load does: a bare `{{ token }}` in a title, paragraph or table cell becomes a merge-tag chip on insert. A saved block stored before 1.0 and migrated when the library loads used to insert its tokens as plain text.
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
  - @templatical/renderer@1.0.0
  - @templatical/quality@1.0.0

## 0.67.10

### Patch Changes

- b8a2401: Overlapping `create()` and `load()` calls now land in the order they were made. Before, an answer that arrived late still changed the editor: a `create()` that answered after a newer `load()` attached the new template's id to the loaded template's content, so the next save wrote that content into the new template, and an older `load()` answering late replaced the newer template. An answer that arrives after a newer call's answer was applied still resolves and still fires `onCreated` / `onLoaded`, but leaves the editor on the newer template; a contentless `create()` is passed over the same way once a load or a create with content has replaced the content it stored. Those callbacks therefore report what the provider did, not what is open. The header's save status now follows the open template too, and with collaboration a rename is sent again whenever overlapping answers leave the stored name in doubt.
- @templatical/quality@0.67.10
  - @templatical/renderer@0.67.10

## 0.67.9

### Patch Changes

- f50fe40: `create({ content })` now puts the content into the editor after the templates provider has created the template, as `load()` does. Before, it went in first, so a save or autosave while the request ran, or after it failed, wrote it over the template that was still open.
- @templatical/quality@0.67.9
  - @templatical/renderer@0.67.9

## 0.67.8

### Patch Changes

- Updated dependencies [436ed59]
  - @templatical/renderer@0.67.8
  - @templatical/quality@0.67.8

## 0.67.7

### Patch Changes

- Updated dependencies [853f010]
- Updated dependencies [088a721]
- Updated dependencies [7095e3a]
- Updated dependencies [76e6406]
  - @templatical/renderer@0.67.7
  - @templatical/quality@0.67.7

## 0.67.6

### Patch Changes

- @templatical/quality@0.67.6
  - @templatical/renderer@0.67.6

## 0.67.5

### Patch Changes

- Updated dependencies [05d11c3]
  - @templatical/renderer@0.67.5
  - @templatical/quality@0.67.5

## 0.67.4

### Patch Changes

- df11f89: Add `placeholderTemplate` to custom block definitions for a Liquid canvas stand-in when output depends on a merge tag. Export continues to use `template`. See the [Canvas placeholder](https://docs.templatical.com/guide/custom-blocks#canvas-placeholder) section for the field contract and a self-check.
- @templatical/quality@0.67.4
  - @templatical/renderer@0.67.4

## 0.67.3

### Patch Changes

- ea6c0dd: The opt-in HTML block canvas preview omits logic tags recognized by the configured merge-tag syntax, the same tokens the editor shows as logic chips. Values and other text remain. A block with no visible body content after stripping shows a compact placeholder. Blocks longer than 100,000 characters show the static placeholder without syntax matching or HTML parsing in the canvas. Base styles cap wide tables and images at the email column, and the frame shrinks when its content gets shorter. Stored content and export are unchanged.
- f4b0e5a: Register the editor's color picker under its private `tpl-hex-color-picker` tag so a host's `vanilla-colorful` picker can coexist in either load order. Show an error panel if a properties chunk fails to load.
- @templatical/quality@0.67.3
  - @templatical/renderer@0.67.3

## 0.67.2

### Patch Changes

- 7602776: Hosts can set `mobileOverrides: false` to hide the Mobile section in block properties and turn off its ignored-override lint rule. Stored mobile values remain in content and render output.
- @templatical/quality@0.67.2
  - @templatical/renderer@0.67.2

## 0.67.1

### Patch Changes

- c817570: Clicking an HTML block's live preview (`htmlBlockPreview: true`) selects the block, and hover and drag work on it as on other blocks. The preview frame takes no pointer events, so links inside it can't be clicked in the editor.
- Updated dependencies [a8ec75d]
  - @templatical/renderer@0.67.1
  - @templatical/quality@0.67.1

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

- 60c50ba: Fix moving a section on the canvas by its drag handle: released over another section, it snapped back to where it was instead of moving (#1527). Section columns read the dragged block's type from the list item Sortable passes them, and the canvas item declared none, so every column took the drop line and the move was then refused. Every draggable item now declares the block type it is or inserts as `data-drag-type`, and a column refuses an item that declares no type.
- Updated dependencies [3a409bd]
  - @templatical/renderer@0.67.0
  - @templatical/quality@0.67.0

## 0.66.4

### Patch Changes

- @templatical/quality@0.66.4
  - @templatical/renderer@0.66.4

## 0.66.3

### Patch Changes

- @templatical/quality@0.66.3
  - @templatical/renderer@0.66.3

## 0.66.2

### Patch Changes

- Updated dependencies [f6b06a6]
  - @templatical/renderer@0.66.2
  - @templatical/quality@0.66.2

## 0.66.1

### Patch Changes

- @templatical/quality@0.66.1
  - @templatical/renderer@0.66.1

## 0.66.0

### Minor Changes

- eb1f3c5: Lazily loaded editor surfaces show a loading placeholder instead of a blank state while their code downloads.

  - The AI chat and comments panels slide in as their frame (header and close button) over skeleton rows, then the panel replaces it in place.
  - The test-email, save-block, saved-blocks browser, restore-version and media library dialogs show the backdrop and an empty frame at the dialog's size after 200ms. Escape or a backdrop click closes it. The dialog then replaces it without a second opening animation.
  - The properties panel's Content, Settings and Issues tabs, the countdown toolbar and the saved-block preview show skeleton rows after 200ms.
  - A title or paragraph keeps showing its text while the rich-text editor downloads, instead of going blank on double-click. A press outside the block or Escape cancels the pending edit.
  - Hovering or focusing the button that opens a surface starts its download early: the AI and Comments header buttons, Test email, the saved-blocks rail entry and every media Browse button. Selecting a title or paragraph starts the rich-text editor's download. A version preview starts the restore dialog's, and a pick session the save dialog's.

  `MediaLibraryModal` emits a new `ready` event once its locale's strings have loaded; from then on it renders whenever `visible` is true. Its new `skipEntrance` prop skips the panel's scale-in, for a host that showed its own loading frame first.

### Patch Changes

- @templatical/quality@0.66.0
  - @templatical/renderer@0.66.0

## 0.65.3

### Patch Changes

- ab8c75b: Editor buttons no longer submit a surrounding form. With `shadowDom: false` inside a host `<form>`, clicking chrome such as a block's Duplicate, Delete or drag handle, the spacing controls or the comment actions submitted that form, because those `<button>`s had no `type` and defaulted to `submit`. Every editor button now declares `type="button"`. The default shadow DOM mount was not affected.
- 7a7b62c: A block inside a section column shows a **Select section** button in its action bar, after the grip. It selects the enclosing section and moves focus to the section's grip, so a section whose children fill it (common after an HTML import) can still be edited, duplicated, deleted, moved or saved as a block. Escape still deselects. The label is `blockActions.selectSection` in every editor locale.
- @templatical/quality@0.65.3
  - @templatical/renderer@0.65.3

## 0.65.2

### Patch Changes

- 0efb64f: Treat a non-string HTML block `content` as empty on the canvas. Stored or imported JSON can hold `null` or another non-string there, and the canvas threw while drawing it. The block now shows its empty state in the editor and draws nothing in previews. The renderer already exported a `null` or missing `content` as an empty block.
- 27b6e41: The test-email dialog's preview now renders sections the way Preview mode does, with no editing chrome: no block outlines, lint badges or hero image hint, no empty-column drop area, and blocks hidden on the previewed viewport left out. This holds for top-level sections and for sections inside an `init({ layout })` band. Blocks inside a section now also follow the dialog's display-condition rule: with `resolvePreview` set, a block you hid by hand on the canvas shows in the dialog, as top-level blocks already did. A block another collaborator holds no longer shows its lock outline in any preview, including the editor's Preview mode. Before, the preview drew sections with the canvas's edit chrome whenever the editor behind the dialog was in edit mode (#1432).
- cb6c212: A YouTube or Vimeo URL with an upper-case scheme or host, such as `HTTPS://WWW.YOUTUBE.COM/watch?v=…` pasted from the address bar, now renders in the email. The canvas already showed its thumbnail, but the renderer matched hosts case-sensitively and left the video out of the sent email. The editor and the renderer now share one parser, `parseVideoUrl` and `getVideoThumbnail` in `@templatical/types`, so the canvas, previews and email agree on which videos appear. The parser now also checks the actual host: a look-alike such as `https://notyoutube.com/watch?v=…` no longer gets a YouTube thumbnail, and a subdomain (`m.youtube.com`, `player.vimeo.com`), a `youtube-nocookie.com` embed or a `watch` link with `v` after another parameter now does.
- Updated dependencies [cb6c212]
  - @templatical/renderer@0.65.2
  - @templatical/quality@0.65.2

## 0.65.1

### Patch Changes

- 26fefd6: With a host `mergeTags.onRequest` or `logic.onRequest` that cancels an earlier request when a newer one starts, a click on the newer chooser no longer closes the paragraph editor and drops the chosen tag. The editor now keeps a block in edit mode until every pending merge-tag or logic-tag request has settled, instead of until the first one does.
- e9558ae: Previews no longer show a block's edit-only empty state. In preview mode, the test-email dialog and saved-block previews, a block the email leaves out for its content (an image with no source, a video with no thumbnail, empty HTML, a blank paragraph, a menu, table or social block with nothing to show) now shows nothing, padding included, as in the sent email. A section column holding only such blocks keeps the email's placeholder height. The spacer's dashed guide, the table's empty-cell hint and a custom social icon with no image also stay out of previews.
- @templatical/quality@0.65.1
  - @templatical/renderer@0.65.1

## 0.65.0

### Patch Changes

- @templatical/quality@0.65.0
  - @templatical/renderer@0.65.0

## 0.64.2

### Patch Changes

- 2050d91: Fix `@templatical/editor` defects found in a full review of the package.

  Breaking changes:

  - `init()` on a container that already has a shadow root the host attached now throws `[Templatical] Container shadow root is not owned by the editor.` instead of clearing that root. Mount the editor into an element that has no shadow root, such as a child of that host. A second `init()` on a container the editor itself mounted still reuses its shadow root, including after a Vite HMR reload or with a second copy of the SDK on the page.

  Fixes:

  - Re-initialising a container with `shadowDom: false` after a shadow-DOM mount shows the new editor instead of leaving it hidden behind the old shadow root.
  - A throwing `onChange` callback no longer stops autosave.
  - The editor instance's render methods exist before the first mount, and `setMergeTags` reaches later `setContent`, `create` and `insertBlock` calls.
  - The MJML attached to a test email is rendered in the language being edited.
  - The first Backspace or Delete next to a merge-tag or logic-tag chip selects it, and the second deletes it.
  - The HTML sanitizer uses its own DOMPurify instance, so a host's global DOMPurify configuration no longer strips editor markup, and SVG `<style>` elements are removed from custom block icons.
  - A failed custom block render leaves a fixed comment that no longer includes the block's type name.
  - The AI rewrite preview falls back to plain text when the page's Trusted Types policy blocks the HTML parser, and a rewrite no longer replaces a paragraph that changed while it ran.
  - A class-based templates provider keeps its methods and `this` under collaboration.
  - Toolbar results that arrive late (an image measurement, a hero measurement, a display-condition picker, a custom block's data-source fetch) are dropped when the language, section, block or template changed in the meantime, including a reload of the same template.
  - A frozen templates provider (`Object.freeze({ load, create, save })`) works with collaboration instead of throwing on the first load.
  - Display-condition groups named like `Object.prototype` members (`constructor`) render as groups.
  - Custom-block number, image and select fields are labelled for screen readers.
  - Retranslation confirmations cancel when the set of fields changed while the dialog was open.
  - Focused controls have a visible outline in forced-colors (high-contrast) mode.

- @templatical/quality@0.64.2
  - @templatical/renderer@0.64.2

## 0.64.1

### Patch Changes

- 69d2606: Fix two `@templatical/editor` defects that appear only in an app's Vite 6 production build:

  - Custom blocks render again. Vite 6 narrowed the editor's `liquidjs` import to `parseAndRender`, so every custom block showed `Render error: <type>` on the canvas and in `toMjml()` / `toHtml()` output, with `TypeError: e.Liquid is not a constructor` in the console.
  - Without `@templatical/quality` installed, the editor no longer logs `TypeError: lintTemplate is not a function` when lint options change (for example on `setContent()`). Vite's build resolves the omitted optional peer to an empty module, which the editor now treats like a missing package: the Issues panel stays off.

- 6155e8a: Fix `@templatical/media-library` defects found in a full review of the package (the editor embeds its media picker):

  - An upload batch stores every file in the folder and template selected when it started, even if you navigate away or the template changes while it waits; batches dropped while one runs are queued and run in order with their own progress; a finished upload appears in the list only while its folder is still shown; and nothing runs after the library is closed.
  - Standalone `init()` / `unmount()`: an instance's own `unmount()` tears down only that instance, and `unmount()` while `init()` is still loading cancels it, so the library doesn't mount after teardown.
  - Every button declares `type="button"`, so the library's buttons no longer submit a `<form>` the host mounted it in.
  - Enter or Space on a focused button inside a grid row, the edit dialog or the import dialog activates that button instead of the row's or dialog's shortcut.
  - The grid loads the next page when the end of the list stays visible after a short page. A failed page is retried when the end of the list scrolls out and back in, never in a loop.
  - The edit dialog recovers from a failed save instead of staying stuck, and after a file is replaced the submitted crop becomes the baseline, so a crop changed during the save is still sent on retry. A max size changed or cleared during that save makes the retry export again.
  - The replace dialog can't be closed while a replacement is running.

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

- Updated dependencies [dd1621c]
- Updated dependencies [a9a0166]
  - @templatical/quality@0.64.1
  - @templatical/renderer@0.64.1

## 0.64.0

### Minor Changes

- c81a556: Breaking changes:

  - In `@templatical/quality`, the `message` of `structure.duplicate-block-id` in `getStructureMessages`/`StructureMessageMap` and `deliverability.low-text` in `getDeliverabilityMessages`/`DeliverabilityMessageMap` changes from `string` to `PluralString`. Read the text through `formatStructureMessage(locale, ruleId, params)` or `formatDeliverabilityMessage(locale, ruleId, params)`, which return strings, or pass the entry to `plural()` from `@templatical/types`.

  `init({ locale })` accepts `pl`, `ro`, `ru` and `tr` (Polish, Romanian, Russian, Turkish), which fell back to English before. The editor, the media library and `@templatical/quality`'s issue messages and vague-text dictionaries ship all four. The new translations are machine-drafted and reviewed; native-speaker corrections are welcome.

  Counted strings in every locale follow that language's plural rules. The selection bar reads "1 block selected" / "2 blocks selected" instead of "2 block(s) selected", media usage reads "Used in 2 templates", French shows "0 réponse" for a thread with no replies, and German shows "vor 1 Tag".

  `@templatical/types` exports `PluralString` (`{ one, few?, many?, other }`) and `plural(entry, count, locale, params?)`, which picks a form with `Intl.PluralRules` and falls back to `other`.

- 842268a: Saved-block providers can optionally supply `listCategories()` to show a fixed category list in the save and rename controls. Providers can optionally use `onInserted(block, { blockIds })` to observe successful canvas inserts and the fresh IDs of inserted top-level blocks. Existing providers continue to work without either member.

### Patch Changes

- Updated dependencies [c81a556]
  - @templatical/quality@0.64.0
  - @templatical/renderer@0.64.0

## 0.63.5

### Patch Changes

- eb57dad: Inline font choices in paragraph and title rich text use their fallback stack in the email and editor canvas. Encoded declaration separators and quoted CSS font escapes preserve the intended styles, and a single title paragraph keeps its font on the heading. Title headings retain font priority and respect later `font` shorthands; unknown escaped apostrophe names keep their decoded family and fallback. The edit surface applies the same stack without changing stored rich text. Existing inline stacks keep their specified fallbacks.
- Updated dependencies [eb57dad]
- Updated dependencies [a0d6940]
  - @templatical/renderer@0.63.5
  - @templatical/quality@0.63.5

## 0.63.4

### Patch Changes

- 1d73f53: The canvas now shows only the host countdown image. The JavaScript ticker that appeared when the image was missing or failed to load is gone, replaced by placeholders that say why; the ticker never matched the sent email. When `imageUrl` returns a different URL, the editor requests it 400 ms after the URL last changed (the same URL makes no new request) and keeps the previous image, dimmed with "Updating…", until the new one loads. Responses for outdated URLs are ignored. Hosts whose image URL is empty or fails to load now see a placeholder on the canvas instead of a ticker. There is no option or export that brings the ticker back: return a loadable image from `countdown.imageUrl` to show the countdown on the canvas.
- @templatical/quality@0.63.4
  - @templatical/renderer@0.63.4

## 0.63.3

### Patch Changes

- e3c5c47: Mod-a inside a text or title block now selects the block's text instead of the whole document, so typing over it keeps the text's font, size, colour and alignment.
- @templatical/quality@0.63.3
  - @templatical/renderer@0.63.3

## 0.63.2

### Patch Changes

- e701225: Undo and redo are faster on large templates. A restore that changes a few blocks now updates them in place, so unchanged blocks keep their identity and are not re-rendered. A restore that changes more than eight blocks still replaces the content in one step.

  `onChange` and autosave now receive the restored content once undo or redo settles. Before, the pause during undo/redo dropped that change. `useAutoSave` now reports a change made while paused after `resume()`, through the usual debounce, `enabled` and dirty checks. Undo settling while a version preview is open no longer resumes autosave, so the previewed version is not saved.

- @templatical/quality@0.63.2
  - @templatical/renderer@0.63.2

## 0.63.1

### Patch Changes

- 5bc6b4a: A countdown's `targetDate` is now read as wall-clock time in its `timezone` everywhere. The type documents it as `YYYY-MM-DDTHH:mm` read in `timezone`, which is the value the editor's date field writes. Three places changed:

  - The canvas preview and the alt text read that value in the block's timezone. They used to read it in the browser's timezone, so an author outside that zone saw a shifted countdown and alt text.
  - A `targetDate` that carries `Z` or an offset is read as that instant.
  - The date field shows a `targetDate` with `Z` or an offset as wall time in the block's timezone. Before, the field rendered empty.

  Two new `@templatical/types` exports cover this: `countdownTargetTime(block)` returns the instant in epoch milliseconds, or `null`, and `countdownWallTime(block)` returns the `YYYY-MM-DDTHH:mm` value, or `""`. The docs and the agent skill no longer write `targetDate` with an offset.

- @templatical/quality@0.63.1
  - @templatical/renderer@0.63.1

## 0.63.0

### Minor Changes

- 08a36b4: Countdown blocks work with `init({ countdown: { imageUrl } })`: the provider makes the block insertable, previews its image on the canvas, and supplies the image URL for local MJML and HTML exports. Headless callers can use `renderCountdownImage` to render the same localized image markup.

### Patch Changes

- 5851cd7: The "Powered by Templatical" link in the editor footer now has a tooltip saying Templatical is an open-source email editor, MIT-licensed, translated in every editor locale (`footer.linkTitle`). The visible footer text is unchanged, and `branding: false` still hides the footer.
- Updated dependencies [08a36b4]
  - @templatical/renderer@0.63.0
  - @templatical/quality@0.63.0

## 0.62.2

### Patch Changes

- @templatical/quality@0.62.2
  - @templatical/renderer@0.62.2

## 0.62.1

### Patch Changes

- 7b57447: Merge tag chips inserted into formatted text keep that text's formatting through the toolbar, autocomplete, typing and paste, so the exported tag renders in the surrounding font size, colour and weight. Logic tag chips print no text and stay outside formatting, so a condition never splits a formatted element. Templates saved earlier keep their unstyled tags.
- @templatical/quality@0.62.1
  - @templatical/renderer@0.62.1

## 0.62.0

### Minor Changes

- d21fbfb: All packages are now MIT-licensed. `@templatical/editor`, `@templatical/core` and `@templatical/media-library` move from FSL-1.1-MIT to MIT; earlier releases keep their FSL-1.1-MIT terms, which convert to MIT two years after each release.

### Patch Changes

- 451aa06: Remove the unreleased Templatical Cloud integration. The SDK is configured through `init()` alone: every storage feature is a provider you pass to it (`templates`, `comments`, `versionHistory`, `savedBlocks`, `media`, `testEmail`, `render`, `ai`, `collaboration`). This drops `initCloud()`, `getSupportedCloudLocales()`, the `@templatical/core/cloud` subpath and the Cloud wire types in `@templatical/types`, and `pusher-js` is no longer a peer dependency.
- @templatical/quality@0.62.0
  - @templatical/renderer@0.62.0

## 0.61.0

### Minor Changes

- 4963ca6: Breaking changes:

  - A template language's default label names the language alone when no other configured or template language shares it: `en-GB` reads "English" instead of "British English", `de-DE` "Deutsch" instead of "Deutsch (Deutschland)", `zh-CN` "中文" instead of "中文（中国）". To keep the previous labels, pass the full names in the new `localization.languageNames`, for example `init({ localization: { locales: ["en-GB", "de-DE"], languageNames: { "en-GB": "British English", "de-DE": "Deutsch (Deutschland)" } } })`.

  When another configured or template language shares a tag's language, each keeps its full name ("British English" / "American English"). The name stays in the tag's own language, independent of the editor's UI language. `localization.languageNames` sets a label per tag exactly as written; a missing or blank label keeps the default. `init()` rejects a malformed map with `SdkError`: `localization.languageNames must be an object that maps language tags to label strings.` Labels appear in the Languages menu, the language bar, locale notices and status chips, comments, AI chat and the settings panel.

### Patch Changes

- @templatical/quality@0.61.0
  - @templatical/renderer@0.61.0

## 0.60.4

### Patch Changes

- Updated dependencies [75949cd]
  - @templatical/renderer@0.60.4
  - @templatical/quality@0.60.4

## 0.60.3

### Patch Changes

- Updated dependencies [f2e84fe]
  - @templatical/renderer@0.60.3
  - @templatical/quality@0.60.3

## 0.60.2

### Patch Changes

- 9c37c13: Fix a dropped image overwriting a URL changed while it uploaded. An image block, its URL field in the sidebar, a section or band background image, a custom block's image field and a custom social icon's image field each take a drop upload's result only if the field still holds the URL it had when the file was dropped. A URL typed, picked with Browse, inserted as a merge tag or set by a drop on the image's other drop zone while the upload runs now stays, and the uploading overlay clears as soon as the URL changes. A Browse pick still applies even if the URL changed while the picker was open.
- @templatical/quality@0.60.2
  - @templatical/renderer@0.60.2

## 0.60.1

### Patch Changes

- 314646d: Fix the custom social icon regression (#1214): a social icon can be your own image, `platform: "custom"` with an `imageUrl`, in the same row as the built-in icons, so an imported custom icon no longer has to lose either its image or its place in the row.

  `SocialIcon` is now `BuiltInSocialIcon | CustomSocialIcon`. A `CustomSocialIcon` is `{ id, platform: "custom", url, imageUrl, alt? }`: `imageUrl` is the icon image and `alt` the text a screen reader reads in its place. The renderer writes it as an `mj-social-element` with `src`, `alt` and `href`, at the block's icon size, with no network name, so none of MJML's network colors apply, with square corners, and with the class `tpl-social-custom`, which marks it as a custom icon for the MJML importer. The block's `iconStyle` and `iconTone` don't change a custom image: it is shown as it is, as wide as `iconSize` and in its own proportions. A custom icon with an empty `imageUrl` is left out of the email. Stored templates without a custom icon render exactly as before.

  In the editor, an icon's platform list ends with **Custom icon**, which shows an image field, an alt text field and the link. The image field has the image block's Browse button and drag-and-drop upload, through the same `onRequestMedia` handler, so a host that handles images there needs no change. The canvas draws the image as the email does: as wide as the icon size, in its own proportions.

  `@templatical/quality` adds two rules: `structure.social-icon-missing-image` (structure, error) for a custom icon with no image, and `a11y.social-icon-missing-alt` (accessibility, warning) for one with no alt text. The compatibility image checks also read a custom icon's `imageUrl`. In a localized template, a custom icon's `alt` is translatable (`TRANSLATABLE_FIELDS.social` is `["icons.*.alt"]`). The JSON schemas in `@templatical/template-tools` and `@templatical/ai-kit` describe the new icon.

  The TypeScript changes to `SocialIcon`, `SocialPlatform`, `SOCIAL_ICON_GLYPHS` and `socialIconColors()` are listed in their own entry.

- Updated dependencies [314646d]
  - @templatical/renderer@0.60.1
  - @templatical/quality@0.60.1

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
  - @templatical/renderer@0.60.0
  - @templatical/quality@0.60.0

## 0.59.2

### Patch Changes

- 0a6f8eb: Previews that show what `resolvePreview` returned now render resolved tags as plain text. A tag resolved in place, whose `data-merge-tag` attribute holds the value instead of the token (what a host gets by rendering the whole string through its template engine), shows that value with no merge-tag highlight in preview mode and in the test-email dialog, and a logic tag the host evaluated shows no badge. Before, every resolved value rendered as a highlighted merge-tag chip. A tag whose attribute still holds a token keeps its label and highlight, and unresolved previews (no resolver, or the fallback after a failure) are unchanged, including the Sample/Label switch. Adds `unwrapHtmlResolvedMergeTags` to `@templatical/types`.
- @templatical/quality@0.59.2
  - @templatical/renderer@0.59.2

## 0.59.1

### Patch Changes

- f1ef192: Add `PreviewSurface` (`"preview" | "test-email"`) and the required `PreviewResolveContext.surface`, so a resolver knows whether the editor's preview mode or the test-email dialog is calling. Read `surface`, not the presence of `recipient`, to tell them apart: the dialog leaves `recipient` out while its recipient field is empty. A resolver the editor calls needs no change; code that builds a `PreviewResolveContext` itself, such as a test that calls its own resolver, adds `surface: "preview"` or `surface: "test-email"`.
- @templatical/quality@0.59.1
  - @templatical/renderer@0.59.1

## 0.59.0

### Minor Changes

- 5cb01d4: Add `header.actions` for host-owned controls in the editor header, with `darkModeToggle`, `previewToggle` and `viewportToggle` opt-outs. The editor reports compact and resolved-theme state on the host element.
- 4c545b1: Add `PreviewResolveTrigger` (`"open" | "refresh" | "recipient" | "locale"`), the required `PreviewResolveContext.trigger`, and the `refreshPreview()` instance method. A Refresh preview button is available in preview mode and the test-email dialog when `resolvePreview` is configured. A resolver the editor calls needs no change; code that builds a `PreviewResolveContext` itself, such as a test that calls its own resolver, adds `trigger: "open"`. A failed re-resolve now shows the unresolved template instead of stale resolved content, opening the test-email dialog makes one resolver call with its seeded recipient, and a test-email recipient change always waits 500 ms, including before the first answer lands.

### Patch Changes

- 04375d9: Fix undo history after replacing an editor document. Undo after loading another template could write the previous template's content into it on save, and undo after `setContent()` could restore part of the old document. Loading a template, creating one with new content, or calling the public `setContent()` now clears undo and redo; creating a template from the current content keeps history. In collaborative editing, reloading the same template no longer sends the loaded document as an edit or drops presence and locks, and creating a template from the current content keeps undo and redo available in the new template.
- @templatical/quality@0.59.0
  - @templatical/renderer@0.59.0

## 0.58.0

### Patch Changes

- Updated dependencies [3929e22]
  - @templatical/renderer@0.58.0
  - @templatical/quality@0.58.0

## 0.57.2

### Patch Changes

- @templatical/quality@0.57.2
  - @templatical/renderer@0.57.2

## 0.57.1

### Patch Changes

- c05e2a8: Custom-block Liquid renders now have budgets: `createCustomBlockLiquid` sets `memoryLimit` to `CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT` (`1e7`) and `renderLimit` to `CUSTOM_BLOCK_LIQUID_RENDER_LIMIT` (2000 ms), both exported from `@templatical/types`, so a template such as a loop over `(1..1000000000)` fails with a Liquid limit error in the editor, `renderToMjml` and `custom-block validate` instead of exhausting memory. Data-source preview recipes render with the same limits.

  `template-tools custom-block validate` rejects a repeatable `minItems` or `maxItems` above 100 (`field.items-limit`), and specimen lists never hold more than 100 items. A `dataSourcePreview` response larger than 1 MiB of decoded data is cancelled and the fetch fails.

  `templatical live reload` and `live stop` act only after the server on the pidfile's port answers `GET /identity` with this directory and the pidfile's pid, and `live stop` exits it with `POST /shutdown` and sends no signal: when that request fails, it exits 2 naming the pid and keeps the pidfile. A live server started by an earlier version has no `/identity`, so the new `live reload` and `live stop` refuse its pidfile: stop that server with Ctrl-C (or the earlier version's `live stop`) before upgrading, then run `live` again. A pidfile with a non-positive pid or an out-of-range port is ignored, and `live` refuses to start over a pidfile whose process is running but doesn't answer as this workspace's server, naming the pidfile to delete if that process isn't a live server. A live preview page that stops reading receives only the latest pending update, and `openBrowser` opens only `http:` and `https:` URLs, through `rundll32.exe` on Windows rather than `cmd`.

- Updated dependencies [c05e2a8]
  - @templatical/renderer@0.57.1
  - @templatical/quality@0.57.1

## 0.57.0

### Minor Changes

- 3e1b6a3: Add Danish editor and media library translations and localized recipient-facing content defaults.

### Patch Changes

- ad58b8e: The canvas draws a button at the same height as the export (#1144). The renderer now writes `line-height="120%"` explicitly; compiled HTML is unchanged.
- c2015dd: Fix the header switching to its compact layout while the save status shows. "Unsaved" and "Saved" appear on every edit and save; in an editor just wide enough for the full header, their words compacted the whole header until the status cleared, about 5 seconds with `templates.autoSave`. The badge keeps a fixed slot (its icon) in the header's fit measurement and shows its words only where the full header has room for them. Without room it shows the icon alone, a different one per state (dot, check, alert), and keeps the words as its tooltip and for screen readers. In the compact header the badge is always the icon alone.

  Fix the AI and Comments panels opening and closing without a slide: the AI panel appeared and disappeared in place, and Comments jumped. The panel, the properties panel it pushes aside and the canvas move together on one timing, the new `--tpl-panel-transition` token (240ms). Override it with `--tpl-user-panel-transition`. Under `prefers-reduced-motion: reduce` none of the three animates.

- f1ad606: Preview surfaces are read-only: the canvas in preview mode and the test-email and saved-block previews no longer start inline edits or write table cells, so resolved preview content can't overwrite the template.

  On the canvas, a link with `target="_blank"` drops `opener` from its `rel` and gains `noopener`. Stored content and the exported email keep the link as authored.

  Cloud comments follow a template switch: the editor leaves the previous template's realtime channel and joins the new one, and ignores a comment broadcast for another template. A failed socket connection is retried on the next connect.

- Updated dependencies [ad58b8e]
- Updated dependencies [59a17bc]
- Updated dependencies [418a249]
- Updated dependencies [0511bb6]
  - @templatical/renderer@0.57.0
  - @templatical/quality@0.57.0

## 0.56.1

### Patch Changes

- @templatical/quality@0.56.1
  - @templatical/renderer@0.56.1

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

- be84dd0: Spread syntax presets with matching value and logic patterns use the built-in linear merge-tag scanner across localization and editor parsing. Different pattern sources or flags other than `g` and `y` keep custom regex matching. `@templatical/types` exports `builtInPresetOf(syntax)`, which returns the built-in preset name whose patterns a syntax uses.
- Updated dependencies [f9de817]
- Updated dependencies [2466654]
  - @templatical/renderer@0.56.0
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

- 9151730: Built-in merge-tag scanning, merge-tag span handling, and CSS rule parsing complete in linear time on malformed template input. Pixel value parsers reject long invalid whitespace suffixes without super-linear backtracking.
  The types package exports `scanSyntaxMatches`, `scanCombinedSyntaxMatches`, and `SyntaxMatch`.
- Updated dependencies [200ab00]
- Updated dependencies [9151730]
- Updated dependencies [6cc3685]
- Updated dependencies [e784e63]
  - @templatical/renderer@0.55.0
  - @templatical/quality@0.55.0

## 0.54.2

### Patch Changes

- a72fbd8: Title blocks now unwrap paragraphs with quoted attributes correctly in the editor and rendered email. The editor sanitizes title HTML after unwrapping to close a script-injection path in the canvas. `findOpenTagEnd` now treats a quote inside an unquoted attribute value as an ordinary character, as HTML does.
- d0e0c05: In preview mode the canvas hides lint issue badges, like the rest of the block chrome.
- Updated dependencies [90aebe1]
- Updated dependencies [a72fbd8]
  - @templatical/renderer@0.54.2
  - @templatical/quality@0.54.2

## 0.54.1

### Patch Changes

- 122711a: The text formatting toolbar stays behind the Insert Link dialog after a merge-tag or logic-tag picker has been opened and closed.
- @templatical/quality@0.54.1
  - @templatical/renderer@0.54.1

## 0.54.0

### Patch Changes

- Updated dependencies [60710c1]
  - @templatical/renderer@0.54.0
  - @templatical/quality@0.54.0

## 0.53.0

### Minor Changes

- cef9348: Language versions and translation in the editor

  - `init({ localization: { locales, doNotTranslate? } })` turns on the **Languages** menu: add a language, make one the default or remove it. A language bar shows the version being edited, its missing and out-of-date counts, and **Translate {count} fields**, **Translate everything again…** and **Back to {default}**.
  - A status badge on each block shows hidden, missing, out-of-date, differing merge tags or changed properties, with Translate, Keep, Use default and Reset actions; a localization finding in Issues jumps to it. The settings panel marks translated or overridden fields, each with its own reset.
  - `init({ translation })` takes a `TranslationProvider`. Translate sends the gaps or every eligible field, masks merge tags, logic tags and `doNotTranslate` terms, applies what passes the exact check as one undo step and reports the rest. `doNotTranslate` takes at most 500 terms of 1–100 characters, and a field over the 20,000-unit request cap isn't sent.
  - AI chat, Fix with AI, Rewrite and Write alt text edit the active language.
  - Comments record the language they were written in and filter by it. A layout's language versions follow the selected language in preview, export and test email.
  - `getLocale()` and `setLocale(locale)` read and switch the shown language (`setLocale` throws `SdkError` with code `unknown_locale` for a version the template lacks), `onLocaleChange` reports it, and `toMjml({ locale })` / `toHtml({ locale })` render a version without changing the view.

  Additive and opt-in: existing templates need no migration. Keep every `@templatical/*` package on the same version. See [Localized templates](https://docs.templatical.com/guide/localized-templates) and [Translation](https://docs.templatical.com/backend/translation).

### Patch Changes

- Updated dependencies [cef9348]
- Updated dependencies [cef9348]
  - @templatical/quality@0.53.0
  - @templatical/renderer@0.53.0

## 0.52.1

### Patch Changes

- 9bded57: The block action bar and comment-count pill stay inside the canvas pane

  The canvas pane scrolls, so the action bar to the right of a selected block was clipped under the properties panel whenever the pane had less room beside the block than the bar's width plus 8px. With a 600px template, Delete was cut off below an editor width of about 1230px with `savedBlocks` configured, since its bookmark button makes the bar 30px wider, and below about 1170px without it. Opening the comments or AI panel narrows the pane by another 360px (#1052).

  The bar now measures the pane. It stays 8px right of the block while it fits; otherwise it moves inside the block's right edge, below the corner badges, and stays within the pane. On a block too short for that, it stays vertically centred, to the left of the badges.

  The comment-count pill follows the same rule. It stays 4px past the block's top-right corner while it fits, and otherwise joins the corner badge row, inward of the lint badge. It is now a child of `.tpl-block-badges`. Beside a short block, the action bar starts below the pill instead of covering it.

- 2da7d6a: Custom-block `{% cycle %}` output is HTML-escaped once with liquidjs 10.30.1

  liquidjs 10.30.1 applies `outputEscape` to `{% echo %}` and `{% cycle %}` itself. `createCustomBlockLiquid` also registered its own escaping `cycle` tag, so with 10.30.1 every `{% cycle %}` value in a custom-block template was escaped twice (`<b>` rendered as `&amp;lt;b&amp;gt;`) by `renderToMjml(content, { customBlocks })` and by `templatical custom-block`. Their `^10.30.0` range admits 10.30.1, so fresh installs already resolved it. The editor bundles its own liquidjs and was not affected.

  `createCustomBlockLiquid` now registers no tags of its own and relies on liquidjs's `outputEscape` for `{{ }}`, `{% echo %}`, `{% liquid %}` echo and `{% cycle %}`.

  - The optional `liquidjs` peer range of `@templatical/types` and `@templatical/renderer` is now `^10.30.1`. With 10.30.0, `{% echo %}` and `{% cycle %}` print their values unescaped, so upgrade `liquidjs` to `^10.30.1` in the project that renders custom blocks.
  - A final `| raw` on a cycle candidate (`{% cycle body | raw, other %}`) opts that value out of escaping.
  - Falsy cycle candidates print as stock liquidjs prints them: `{% cycle 0, 1 %}` renders `0`, then `1`.
  - `CustomBlockLiquidModule` requires only `Liquid`; passing the whole `liquidjs` module works as before.

- Updated dependencies [2da7d6a]
  - @templatical/renderer@0.52.1
  - @templatical/quality@0.52.1

## 0.52.0

### Minor Changes

- 9881028: Custom block fields are HTML-escaped in templates

  `{{ }}`, `{% echo %}`, `{% liquid %}` echo and `{% cycle %}` output in a custom block's template is now HTML-escaped: `&`, `<`, `>`, `"` and `'` become `&amp;`, `&lt;`, `&gt;`, `&#34;` and `&#39;`. To keep HTML from a field, write `{{ field | raw }}`. Remove explicit `| escape` from ordinary output; print captured output with `{{ name | raw }}`; and use `{{ field | escape | newline_to_br | raw }}` for HTML-producing filters. The editor canvas also sanitizes each rendered custom block. `@templatical/types` now exports `createCustomBlockLiquid(liquidjs)` so headless resolvers use the editor's engine. Recipe URLs percent-encode field values and JSON bodies remain unescaped; use `{{ key | json }}` to quote a JSON value.

  `@templatical/renderer` now accepts `customBlocks: CustomBlockDefinition[]` so headless callers render saved blocks with definitions directly. `@templatical/template-tools` uses this option for specimen MJML rendering.

### Patch Changes

- 72d142d: The editor sanitizes live rich-text HTML, custom-block canvas HTML, and inline SVG icons with DOMPurify. Custom-block export HTML is unchanged. URL attribute checks use a shared scheme policy from `@templatical/types`; the link dialog and `@templatical/quality` use the same scheme parsing. Unsupported DOM environments display escaped text.
- Updated dependencies [9881028]
- Updated dependencies [72d142d]
  - @templatical/renderer@0.52.0
  - @templatical/quality@0.52.0

## 0.51.1

### Patch Changes

- 3c09a59: The AI header button matches the other header buttons

  It now uses the header's compact secondary style, the same as Comments and the test-email button: a 12px medium-weight label on a neutral surface with a border, muted until hover. The Sparkles icon carries the AI signal in `--tpl-primary-hover`, and the open state takes the Comments button's `--tpl-primary-light` fill. The amber fill, the semibold label, the lift-and-glow hover and the animated "comet" border are gone, so Save is the header's only amber surface.

  The `tpl-ai-btn`, `tpl-ai-btn--idle`, `tpl-ai-btn--active` and `tpl-ai-btn-icon` classes and the `--tpl-comet-angle` and `--tpl-comet-start` properties no longer exist, so custom CSS that targeted them no longer applies.

- 3c09a59: The AI button renders with the rest of the header

  With an `ai` provider and a loaded template, the header's AI button was a lazily loaded chunk that the editor fetched only after the header rendered, so the button appeared one network round trip after the other header controls. It is now part of the main bundle, which every editor downloads with or without `ai`. The AI panels and menus still load on demand, so an editor without `ai` downloads none of their code. With the button's restyle in this release, which drops its own CSS, the npm build's initial bundle is 269 bytes gzip smaller than in 0.51.0 (measured from `bundle-stats.json`).

- @templatical/quality@0.51.1
  - @templatical/renderer@0.51.1

## 0.51.0

### Patch Changes

- @templatical/quality@0.51.0
  - @templatical/renderer@0.51.0

## 0.50.0

### Minor Changes

- 61518b7: `init({ ai })`: bring your own AI backend. Each feature is labelled as AI, in every editor locale:

  - **The AI assistant:** a chat that edits the template, one undo step per turn, starting from static, localized starters. With `chatAttachments: true` it takes PNG, JPEG, WebP or GIF images and PDFs: at most 4 per message, each at most 5 MB, 10 MB together. The header's AI button opens and closes it. On an empty template, "Import from screenshot or PDF" opens the file picker and prefills a request the author sends.
  - **Rewrite** in the paragraph toolbar.
  - **Fix with AI** on the lint findings in `AI_FIXABLE_RULES`, from the Issues panel.
  - **Write alt text** for one image, or for every image the alt rules in `AI_ALT_TEXT_RULES` flag, through a review list. Nothing is written before Apply.

  Fix with AI and Write alt text need `@templatical/quality` with lint on. With collaboration, the AI's edits travel as the user's batches marked `origin: 'ai'`, and other editors show "AI (for Ada) …".

  AI contract types are re-exported from `@templatical/editor`. **BYO contract:** editor-applied conversation Undo and Redo answers include `replayId`. The editor calls the required `conversation.settleReplay` with its application outcome, and a refusal leaves stored history unchanged.

- 051113f: Add default-on compatibility lint for authored pass-through HTML and CSS, using a pinned caniemail snapshot, plus an explicit compiled-HTML Gmail size check. Agents and headless callers receive a concrete `suggestion` and `reference` on every issue, with affected clients and an excerpt when available. The editor shows suggestions and source links, and offers an on-demand Check size action when its render provider can compile without saving. `templatical validate --html` reports `htmlBytes` and a clipping warning.

  Breaking changes: `LintIssue.suggestion` and `.reference` are required; existing `message` text is shortened to the problem, with the action in `suggestion`. Message maps and formatter results now contain `{ message, suggestion }` objects. Compatibility is on by default, so four category keys set to `false` no longer disable all linting; set the fifth `compatibility: false` too. Custom-block client-fact IDs move from `safety.*` to `compat.*`, and `CustomBlockIssueSeverity` now includes `info`.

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

- 0ee10a2: `@templatical/quality` is an optional dependency of the editor and installs by default. Leaving it out is supported: the editor works without it and hides the Issues tab.

  The packaging also declares quality as an optional peer so bundlers can resolve its optional import when the package is absent. The default install enables the Issues panel and lint badges.

### Patch Changes

- Updated dependencies [051113f]
- Updated dependencies [2db2846]
  - @templatical/quality@0.50.0
  - @templatical/renderer@0.50.0

## 0.49.0

### Minor Changes

- 588b367: Real-time collaboration in the editor over your backend, and agents' edits named

  - `init({ collaboration })` collaborates over any `CollaborationProvider` (it needs `templates`, whose `load` returns the template's `revision`). Every edit is sent as operations; other people's edits appear on the canvas in order; selecting a block locks it, and others' locked blocks show their holder's name and colour and can't be selected; the header shows who else is here, one avatar per person; undo and redo cover your own edits and skip, with a notice, a step someone else has overtaken. `init({ onRemoteChange })` reports another session's edits.
  - With a collaboration provider, `templates.save` receives only renames, after the editor's batches are confirmed; a version preview pauses collaboration, and a restore re-syncs from the backend and names the people whose locks refuse it.
  - The merge-tag tokens in another session's batch — an AI agent's, another editor's, a server's — become tags as the batch arrives, the way loaded content's do, and nothing is sent back for it.
  - A batch from an agent (`actor.type: "mcp"`) shows a notice — "Claude for Ada changed 3 blocks", or the template settings — and outlines the changed blocks for 2 seconds, held still under reduced motion. An agent's re-sync reads "Claude for Ada updated the template". Batches and re-syncs from one agent within 2 seconds share a notice.
  - The bar, lock outlines and notices are translated into all eight locales.
  - The collaboration contract's types (`CollaborationProvider`, `CollaborationHandlers`, `Operation`, `OperationBatch`, `RevisionedBatch`, `BlockLock`, …) are re-exported from `@templatical/editor`.

  Breaking changes:

  - The `history.collabWarning` string is gone.

### Patch Changes

- @templatical/quality@0.49.0
  - @templatical/renderer@0.49.0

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

### Patch Changes

- d6641bc: Titles stay bold while you edit them. A title showed at weight 700 on the canvas and in the email, but its edit surface showed it at 400, so the text turned lighter, and could rewrap, the moment editing started. The canvas, the edit surface and the exported heading now all use 700, which `@templatical/types` exports as `TITLE_FONT_WEIGHT`. The renderer writes it onto the heading as `font-weight:700`, so emails look as before in clients that already bold headings, and a page that resets heading styles (Tailwind's preflight, for one) no longer shows the email's titles at regular weight. With `shadowDom: false` on such a page, the canvas title was regular too; it is now bold.
- 636b863: Fractional padding and borders no longer shift which images fill their column on phones

  MJML reads each side's padding and border width as a whole pixel when it sizes a box, so 20.5px of padding takes 20px. The renderer took the full 20.5, which made the room it worked out a pixel smaller than MJML's. In a section, wrapper band or image with fractional side padding or borders, an image one pixel narrower than its column was still stretched to the phone column (`fluid-on-mobile`). The renderer, the MJML importer's "fills its column" check and the editor's aspect-lock limit now read each side the way MJML does.

- Updated dependencies [f1c1955]
- Updated dependencies [d329c13]
- Updated dependencies [d6641bc]
- Updated dependencies [636b863]
  - @templatical/renderer@0.48.0
  - @templatical/quality@0.48.0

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

- 8ef4e69: A top-level block dragged into a section column that already holds blocks now lands where it's dropped. It used to land at the top of the column whatever the drop position, because the column's drop index was counted with a selector only the canvas's own items match. Drops into an empty column, between columns and sections, out to the canvas and within the canvas are unchanged.
- f69fa20: The dark-mode canvas preview now inverts section wrapper frames and layout bands. A section's wrapper frame stayed light while the section inside it turned dark, and with a `layout`, the band around the email (and the whole email inside it) stayed light in the preview. Both now invert together with the content they hold, once, and images on them still show as they are.
- 3b056bb: The image toolbar's alt text field now pulses every time a picked or dropped image fills it in. It used to pulse only for the first image with alt text and stay still for every later one, even on another image block.
- 3af22e7: Dropping an image now shows the uploading state while it uploads. An image dropped on an image block on the canvas, its URL field in the sidebar, or a custom block's image field used to clear the drop overlay as soon as the upload started, so the spinner and "Uploading…" never appeared.
- 4c007eb: The text toolbar's line-height and letter-spacing selects show their placeholders and the letter-spacing "Normal" option in the editor's locale. They used to read `LH`, `LS` and `Normal` in every locale. The placeholders stay short, such as `ZH` / `ZA` in German and `行間` / `字間` in Japanese, and each select's tooltip and accessible label still give the full name.
- f323d0e: The editor's interface now renders as designed in the default Shadow DOM mount, and on host pages without a CSS reset. A host reset such as Tailwind's preflight hid all of this in light-DOM mounts.

  - **Interface:** the sidebars, dialogs, pickers and toolbars now get a reset of their own, scoped to the editor and never applied to the email on the canvas. Before, they rendered with browser defaults:
    - dialog panels grew past their size limits by their padding (the test-email dialog by about 40px each way);
    - titles and help text picked up browser margins (the saved-blocks browser header was 46px taller);
    - buttons used the browser's 13.33px font.
  - **Canvas placeholders:** the HTML, image, video and custom-block placeholders were 4–34px taller than designed. They now fit their minimum heights.
  - **Spacer:** the dashed guide shown while editing added 2px to the spacer's height and drew 3px dashed borders on its sides. It now sits inside the height, with no side borders.
  - **Video:** the thumbnail left a 6px gap below it that the email doesn't have. It now renders `display: block`, as the email's image does.
  - **Dialogs:** every dialog's backdrop was 32px taller than the page or host box it covers, so dialogs sat 16px low and lost their bottom 32px inside a clipping host. The backdrop now fits the box it covers.
  - **Sidebars:** each sidebar was 1px wider than the canvas leaves for it, so the right one covered the canvas's last pixel column, where a block's drag grip sits.

  The email itself renders exactly as before, and the export is unchanged.

- 7afcadf: A blank line typed in a title or paragraph is kept on the canvas and in the email. TipTap stores it as an empty `<p></p>`, which showed a line tall only while editing: on the canvas and in mail clients an empty paragraph has no height. The renderer and the canvas now fill each empty paragraph with `&nbsp;`, so the blank line is one line tall everywhere. Templates that already contain blank lines get taller in sent emails, matching what the author saw while editing. The stored content is unchanged, and a paragraph with no text at all still renders nothing. `@templatical/types` exports the rule as `fillEmptyParagraphs`, with `isBlankRichText` for the empty check.
- 4d0870d: Titles and paragraphs enter editing in place. The edit surface used to add a dashed border and 8px of padding around the text, which made the text column 18px narrower and could move its line breaks; its dashed ring is now an outline drawn 4px outside the text, so nothing moves. Titles also kept a different line height in each place: 1.5 while editing, 1.25 on the canvas and 1.3 in the email. All three now use 1.3, which `@templatical/types` exports as `TITLE_LINE_HEIGHT`, so sent emails are unchanged and a canvas title is about 1px taller per line.
- dbfb7a5: The paragraph toolbar's font size, line height and letter spacing selects show the value in use when they don't offer it. Imported or pasted text often carries one, such as 15px text or a 1.3 line height, and the select showed nothing. The value is now listed first, like an unlisted font. A CSS-wide keyword such as `inherit` shows the select's placeholder.
- 1a44195: The video toolbar's Width control now shows a width that isn't one of its presets. A video with any other width, such as the 600px the BeeFree importer writes for a video with no explicit width, or an integer in API- or agent-written JSON, showed a blank select, and touching it overwrote the width. Width now works like the image toolbar's: Full Width, 300px, 400px, 500px or Custom, with a px input for Custom. Any other width reads as Custom with its value in the input, so authors can see it and type any width.
- Updated dependencies [fb6c024]
- Updated dependencies [f8018d8]
- Updated dependencies [2797f5e]
- Updated dependencies [7afcadf]
- Updated dependencies [4d0870d]
  - @templatical/renderer@0.47.0
  - @templatical/quality@0.47.0

## 0.46.0

### Minor Changes

- 9d97f4d: Add `editor.insertBlock(block)` for inserting a block from outside the editor

  A host app with its own library of ready-made content had no way to insert a block on click. The only route was splicing the block into `getContent()` and writing the whole document back with `setContent()`, re-implementing the palette's placement rules without access to the selection.

  `insertBlock(block)` places the block where a palette click would: below the selected block, inside its column when the selection is in a section, beside the parent section when a section is inserted from inside a column, and at the end when nothing usable is selected. The new block is selected and scrolled into view, so repeated calls stack in order. The palette and the method share one implementation, so they cannot place a block differently.

  The block is inserted as given, without the defaults a palette block is built with (`blockDefaults`, localized placeholder text, RTL alignment), which suits ready-made content. The editor inserts a copy with fresh ids and converts bare merge tags the way `setContent()` does. It returns the copy's id, or `null` once the instance is unmounted or replaced by a later `init()`, in preview mode (with a console warning), or when the block cannot be placed. A slot or wrapper block throws, as it does in `setContent()`. Available on both `init()` and `initCloud()`.

  `cloneBlock()` now gives table rows and cells, menu items and social icons new ids too, as duplicating a block in the editor already did. Duplicate, saved blocks and `insertBlock()` all copy through it.

### Patch Changes

- f24888a: Imported templates keep their font fallbacks. Every importer used to cut a `font-family` stack down to its first family, so `Montserrat, Trebuchet MS, sans-serif` became `Montserrat`, and a mail client without Montserrat fell back to its own default (Times New Roman in Outlook on Windows). This included paragraph text, which the importers style with an inline span. The whole stack is now kept, with double-quoted names re-quoted in single quotes. A stack that is exactly a built-in font's own, such as `Arial, sans-serif`, is still stored as the bare name, since the renderer expands it back the same way. Easy Email Pro's page font used to be kept as written, so a value such as `inherit` became the template font; a value a browser would ignore now falls back to the default font.

  The renderer now adds `defaultFallbackFont` after a single font it doesn't know, such as `Helvetica Neue` or `Inter` without a matching custom font, in the template font and in title, button, menu and table blocks: `'Helvetica Neue', Arial, sans-serif` instead of a bare `Helvetica Neue`. A full stack is emitted as written, and built-in and custom fonts are unchanged.

  `@templatical/types` exports the font-stack helpers the renderer, editor and importers now share: `parseFontFamilies`, `normalizeFontStack`, `canonicalFontStack`, `firstFontFamily`, `quoteFontFamily`, `formatFontFamilies`, `isGenericFontFamily` and `BUILT_IN_FONT_STACKS`. The editor's font selects use them, so a quoted family containing a comma is labelled by its full name, and an invalid value such as `inherit, Arial` shows as no font.

- a898fa2: Merge-tag type-ahead now follows `editor.setMergeTags()` in a paragraph or title that is already open. The suggestion list was read once when the block opened for editing, so typing `{{` kept offering the previous tags — including ones you had just removed — until the block was closed and reopened.
- 1045b2c: The rich-text link dialog no longer turns a relative path into a broken URL. `/contact`, `./pricing`, `../pricing` and `?ref=footer` are stored as typed (where they used to become `https:///contact`), matching what the button and image URL fields already did, and the new `link.relative-url` quality rule flags them. A protocol-relative `//cdn.example.com/x` becomes `https://cdn.example.com/x` (it used to become `https:////cdn.example.com/x`). The `paletteBlocks` JSDoc now says that an empty array shows the full default palette, as omitting the option does.
- 04573be: Preview mode no longer shows a section column's drop chrome. An empty column kept the dashed border, the "Drop here" hint and the 60px drop height there, though preview shows the email as it will be sent. In preview an empty column is now a blank 34px, the height of the placeholder the renderer gives it in the sent email. A column whose blocks the condition preview hides collapses to nothing, as the email's column does when the condition is false. Editing is unchanged.
- 474e33a: A merge tag or logic tag typed out in full in a paragraph or title, such as `{{first_name}}`, `{{ first_name}}` or `{% if vip %}`, turns into a chip again as its closing character is typed. Since 0.43.3 it stayed as plain text and the suggestion list stayed open. Picking a tag from the suggestion list or the picker was not affected.
- Updated dependencies [f24888a]
- Updated dependencies [1045b2c]
- Updated dependencies [192c8ab]
  - @templatical/renderer@0.46.0
  - @templatical/quality@0.46.0

## 0.45.0

### Minor Changes

- 347c2b0: Social icons take a tone, separate from their shape

  `SocialIconsBlock` gains an optional `iconTone`: `"brand"` (each platform's own color, the default and what an absent value means), `"dark"` or `"light"`. `iconStyle` stays the shape and gains `"plain"`, the glyph alone with no badge or outline. A filled shape draws the glyph white on the tone, or near-black on `"light"`; `outlined` and `plain` draw in the tone. The editor offers both as separate selects, Style and Color.

  The renderer ships a PNG set for every style and tone: 6 × 3 sets of 17 platforms, rendered at 144×144, 3× the largest icon size, instead of 192×192, and compressed losslessly with oxipng. The packed package is 360 KB, against 411 KB before (573 KB unpacked, against 545 KB). A brand-colored icon keeps its URL, `{style}/{platform}.png`; a tone lives at `{style}-{tone}/{platform}.png`. If you self-host the icons through `socialIconsBaseUrl`, copy the new folders before using a tone or `plain`. A dark `plain` or `outlined` icon carries a faint white halo, barely visible on light backgrounds, so it stays visible as an outline when a dark-mode client darkens the background but not the image.

  `@templatical/types` exports `SocialIconTone`, `SOCIAL_ICON_STYLES`, `SOCIAL_ICON_TONES`, `SOCIAL_ICON_TONE_COLORS`, `socialIconColors()`, `socialIconAssetDir()`, `socialIconGlyphScale()` and `socialIconHalo()`, the rules the editor, the renderer and the PNG build share.

  The MJML importer reads the style and tone back from a tone's folder, and the Topol importer maps its black-and-white `outlinedbw` set to `outlined` in `"dark"`.

### Patch Changes

- b59b8b7: The font pickers show the font in use when they don't offer it. A font the picker doesn't list, such as one from imported content or a built-in excluded by `builtIns`, or a stack written by the API or an agent, such as `Georgia, serif`, matched no option. The block toolbars' select showed blank, the paragraph toolbar's showed "Default", and Template Settings showed the default font while the email rendered another. A stack whose first family is listed now selects that family's option; any other font is listed first, labelled by its first family. A CSS-wide keyword such as `inherit`, or a blank value, shows as no font: the select's own option for that, such as "Use template font" or "Default".
- 7585b84: A section column with blocks in it is now as tall as its blocks on the canvas. Every column kept the 60px drop-zone minimum, so a short band, such as a one-line strip or a footer note, looked taller while editing than in the sent email. A column showing no blocks keeps the 60px drop target: an empty column, and one whose blocks the condition preview hides. A column keeps it for the whole drag of its last shown block. The whole visible column takes drops, including the space below a short column's blocks.
- Updated dependencies [40c00b5]
- Updated dependencies [347c2b0]
  - @templatical/renderer@0.45.0
  - @templatical/quality@0.45.0

## 0.44.3

### Patch Changes

- b063149: `init()` now mounts on a copy of the config you pass and never writes to it, as `initCloud()` already did. It used to write the normalized `layout` and `content` back onto your object, so a frozen config that carried either one, such as Immer state or an `Object.freeze`d constant, threw `TypeError: Cannot assign to read only property`. Reassigning a key on that object after `init()`, such as `onChange`, no longer reaches the editor; for a handler that changes over time, pass a function that calls the current one.
- b063149: `init()` and `initCloud()` now check `layout` and `content` when they are called, before they touch the container. A call whose layout or content the editor refuses (such as a layout without exactly one legal slot, or content holding a `slot` or `wrapper` block) rejects at once with the same error as before, and leaves the container and its editor exactly as they were. The check used to run after the call had taken the container over: the rejected call unmounted the editor already there and left the container blank, and an earlier call still loading on that container resolved with an editor that never mounted. A rejected `initCloud()` call now also makes no auth, health or plan request, and in shadow DOM mode a rejected call no longer attaches a shadow root.
- 96ae215: The saved-block delete confirm stays on one line

  A saved-block card's bottom row holds the entry's block-type icons, a "+N" count for any beyond five, the last-updated time and the row actions. Clicking Delete swaps the actions for an inline confirm, and its full question, "Delete this saved block?", didn't fit a crowded row: on an entry with five or more block types it wrapped onto two lines, made the card taller and squeezed the icons. German, French, Spanish, Catalan, Dutch and Japanese made it worse.

  The confirm now shows a short label ("Delete?" in English, and a short form in every locale) and keeps the full question as its accessible name, so screen readers still announce "Delete this saved block?" and tests that find the button by that name keep working. When the row is crowded, only the timestamp gives way: it truncates and still shows the full date in its tooltip, while the icons and the confirm keep their size.

- 96ae215: Keyboard focus stays in place in the saved blocks browser

  Arming a saved block's delete, confirming it, and closing an inline rename each replace the control that has focus. Focus used to fall back to the page, so a keyboard user had to start again from the top. Now focus moves to the delete confirm when it appears. After a delete, it goes to the entry that took the deleted one's place, or the one before it, or the search box once the library is empty. Enter or Escape in a rename hands it back to Rename. Escape on the delete confirm now backs out to the Delete button instead of closing the whole browser.

- c8152c0: Saved-block surfaces now have rounded corners

  The saved blocks browser's cards, their keyboard focus ring, the inline rename row and the loading skeleton, and the block previews in the save dialog all rendered with square corners. They read `--tpl-radius-md`, which is not one of the editor's radius tokens, so the radius resolved to nothing. They now use `--tpl-radius-sm` (7px by default), which matches the inputs and buttons around them, and they follow `--tpl-user-radius-sm` when you theme it. The focus ring follows the card's corners.

  The 0.7.0 notes gave `--tpl-user-radius-md` as an example theming hook. The editor has never read it. The radius hooks are `--tpl-user-radius-sm`, `--tpl-user-radius` and `--tpl-user-radius-lg`. The theming guide now lists every hook the editor reads, including `--tpl-user-on-primary`, and marks which ones have a `--tpl-user-dark-*` twin. The radius, size, font and transition hooks have no twin and apply in both modes.

- @templatical/quality@0.44.3
  - @templatical/renderer@0.44.3

## 0.44.2

### Patch Changes

- Updated dependencies [efbe495]
  - @templatical/renderer@0.44.2
  - @templatical/quality@0.44.2

## 0.44.1

### Patch Changes

- 114d72e: When `init()` or `initCloud()` is called again on a container before an earlier call on it has resolved, the later call now keeps the container, whichever call finishes first. The earlier call resolves with an editor that never mounts, and whose `unmount()` does nothing. The call that finished last used to replace the other's editor: under React StrictMode in development, the cancelled first call could finish last on a cold load, and the documented cleanup then unmounted it, leaving a blank editor. `initCloud()` now also rejects a container selector that matches nothing before it makes any request.
- 781ca8c: Saved-block cards no longer nest their actions inside a button

  Each entry in the saved blocks browser rendered as one `<button>` holding its own Rename, Delete and inline delete-confirm buttons. A button may not contain controls, so screen readers announced a control inside a control, the tab order read as if you stepped into the element you just landed on, and the card's accessible name absorbed its actions' names.

  The card is now a plain wrapper. A select button inside it carries the entry's name, block count and category, and Rename, Delete and the confirm sit beside it rather than inside it. Clicking anywhere on the card still selects it, the keyboard focus ring still surrounds the whole card, and the card looks the same as before.

- @templatical/quality@0.44.1
  - @templatical/renderer@0.44.1

## 0.44.0

### Minor Changes

- 841cb38: The editor's type declarations no longer import any package. They imported `@templatical/types`, `@templatical/core`, `@templatical/quality` and `vue`, none of which the editor declares, so with only the editor installed TypeScript reported `Cannot find module` under `skipLibCheck: false` and typed those parts as `any` otherwise, letting a call like `init({ content: 42 })` compile. The types they reference are now part of the editor's own declarations.

  **Removed exports:** `EditorCapabilities`, `useFonts` and `UseFontsReturn`. They described the editor's internals and only worked inside its own Vue instance. `FontOption` is still exported.

### Patch Changes

- 841cb38: The editor works on a copy of the content it receives: `init({ content })`, `setContent()`, `create({ content })`, a `templates.load` result and version-history content. Edits never change the caller's object, and content from another Vue's `reactive()`, a `ref()`'s `.value` or `markRaw()`, or frozen store state, now edits normally. The editor held the object it was given before: an app's own reactive object kept text and settings edits off the canvas and the properties panel, and frozen state threw on the first edit.
- 841cb38: The Issues tab goes away when `@templatical/quality` isn't installed: the editor removes it once the package's import fails, and switches to the Content tab if Issues was open. Without the package the tab used to stay and open onto an empty panel.
- 841cb38: `pusher-js` is now declared as an optional peer. The editor imports it for `initCloud()` realtime, and without the declaration a production `vite build` of an app that doesn't install it failed with `failed to resolve import "pusher-js"`, while the dev server ran normally.
- 841cb38: `safeClone` drops only a reference back to an ancestor, so an object reached by two paths is copied into both places. It dropped the second visit before, which lost data from `editor.getContent()` and undo snapshots whenever two blocks shared an object, such as two custom blocks of a type whose repeatable field has a `default`.
- @templatical/quality@0.44.0
  - @templatical/renderer@0.44.0

## 0.43.3

### Patch Changes

- 4396cd8: The editor footer draws the Templatical mark inline instead of loading `https://templatical.com/logo.svg`, so `init()` makes no requests to Templatical. The footer no longer carries an "Open Source" link: the editor is source-available under FSL-1.1-MIT. `branding: false` still hides the footer.
- 4396cd8: An editor instance's `unmount()` now tears down only that instance. Once another `init()` on the same container has replaced it, calling the old instance's `unmount()` does nothing instead of unmounting the replacement — which left a blank editor under React StrictMode when a bundler settled both mounts in the same tick, as webpack's shared chunk loading can. The top-level `unmount()` export still tears down the most recently mounted editor.
- @templatical/quality@0.43.3
  - @templatical/renderer@0.43.3

## 0.43.2

### Patch Changes

- cc55dce: Fix the media library's Edit dialog replacing the image with an 80% crop when only the alt text or filename changed (#834). The crop box now starts on the whole image, and Save sends a new file only after the crop moves or a max width or height shrinks the image.

  Other fixes on the same path:

  - A failed replace no longer saves the metadata anyway. Save keeps the dialog open and shows an error when the provider rejects the replace or the update, or when the edited image cannot be encoded. A retry after a replace that succeeded sends only the metadata.
  - The cropper is hidden when the provider has no `replace`, and for GIFs, whose animation a crop would flatten to one frame.
  - The upload zone's hint lists the categories and size cap from the provider's `mimeTypes` and `maxFileSize`, instead of a fixed "max 10MB".
  - Files the upload zone rejects for type or size are named under it, instead of disappearing.
  - The Replace dialog no longer promises that every reference updates, which is false for a provider that gives the new file a new URL.
  - File sizes on cards, in the preview panel and on the storage ring share one format: `2 KB`, `1.5 MB`, `3 GB`. Sizes past 1 GB no longer read as thousands of MB.
  - `useMediaLibrary().updateFile()` resolves to `true` on success and `false` when the update failed or the provider has none.

- @templatical/quality@0.43.2
  - @templatical/renderer@0.43.2

## 0.43.1

### Patch Changes

- d1c58d0: Fix merge and logic tag tooltip contrast inside email content when the editor is in dark mode.
- @templatical/quality@0.43.1
  - @templatical/renderer@0.43.1

## 0.43.0

### Patch Changes

- be4ac17: Dividers can be a percentage of their column

  `DividerBlock.width` takes `"full"`, a pixel number, or a percentage from `"0%"` to `"100%"` (the new `DividerPercentWidth` type). The renderer writes a percentage straight into `mj-divider`, which MJML renders as a share of the column, so the line shrinks with the column on a phone where a pixel width would overflow. The canvas draws it the same way, and `templatical validate` accepts it. A custom `blockRenderers.divider` must handle the percentage string.

- Updated dependencies [be4ac17]
  - @templatical/renderer@0.43.0
  - @templatical/quality@0.43.0

## 0.42.1

### Patch Changes

- db9effc: Canvas and shadow-mount fixes

  - **An email wider than the canvas pane scrolls to both edges.** When the email was wider than the pane, as in a 1024px-wide window, the canvas centred it and it overflowed on both sides, so the part past the left edge could not be scrolled to. The pane now scrolls from the email's left edge. Wherever the email fits, the canvas sits exactly where it did before.
  - **The empty-canvas placeholder stays light in the dark theme.** It sits on the email's page, which renders light in both themes, so it now takes the same light tokens as block content. In the dark theme it read as a dark hole in a light page.
  - **A shadow-mounted editor no longer logs "@import rules are not allowed here".** The editor's stylesheet starts with an `@import` for the Geist font, and a constructed stylesheet cannot hold one, so every shadow mount logged a warning on the host page. The shadow root's sheet now leaves it out. Geist still loads from the stylesheet you import at document level (`style.css`, or `editor.css` from the CDN), as it did before.

- 46688db: Palette clicks insert the block you asked for

  - **A drag from the palette onto the canvas inserts one block.** A small pointer movement started a drag and then also fired the palette button's click, so a second copy landed beside the one you dropped.
  - **A click that slips a few pixels on the palette inserts on the next press.** Releasing still on the same button collapsed the rail under the pointer and swallowed the following click. The rail stays open, and that next click inserts the block. A drag that ends on the canvas still collapses the rail.

- @templatical/quality@0.42.1
  - @templatical/renderer@0.42.1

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
  - @templatical/renderer@0.42.0
  - @templatical/quality@0.42.0

## 0.41.0

### Minor Changes

- 88fdfe4: Add Japanese editor and media library translations and localized recipient-facing content defaults.

### Patch Changes

- @templatical/quality@0.41.0
  - @templatical/renderer@0.41.0

## 0.40.0

### Minor Changes

- b7ff7d9: Add an embedder `layout` overlay: a Templatical JSON shell with one `slot` (top-level or inside a layout `wrapper` card), applied at preview and `toMjml` / `toHtml`, never written into `getContent()`.

### Patch Changes

- Updated dependencies [b7ff7d9]
  - @templatical/renderer@0.40.0
  - @templatical/quality@0.40.0

## 0.39.4

### Patch Changes

- @templatical/quality@0.39.4
  - @templatical/renderer@0.39.4

## 0.39.3

### Patch Changes

- 11341ff: Align Cloud chrome with the editor dialog and token recipes: the save-gate uses `TplModal` (trap, Escape, outlined danger), icon-only sidebar controls are named, primary hover deepens instead of fading, and chrome type sits on 10px or 12px.
- @templatical/quality@0.39.3
  - @templatical/renderer@0.39.3

## 0.39.2

### Patch Changes

- a87e523: Match the editor's dialog contract, `--tpl-user-*` tokens, and button recipes in the media library. Signal Amber keeps the documented contrast exception (`--tpl-on-primary` on `--tpl-primary`). Overlay backdrops no longer redeclare `.tpl` when they inherit the editor popover root.
- @templatical/quality@0.39.2
  - @templatical/renderer@0.39.2

## 0.39.1

### Patch Changes

- 2a79d9b: Cut the editor's initial JS load by keeping TipTap and the properties panel off the eager graph

  Field autocomplete imported the shared merge-tag popup from the TipTap `MergeTagSuggestion` extension, so `@tiptap/core` (and, on the CDN, the whole `tiptap` vendor chunk) downloaded with every session. The popup helpers now live in a TipTap-free module; the extension still loads when a title or paragraph enters edit.

  `RightSidebar` now lazy-loads Toolbar and Template Settings behind the `v-if`s that already gated them, so ColorPicker, MergeTagInput and the per-type toolbars fetch on first block select / first Settings visit.

  npm initial JS: 314 kB gzip → 169 kB. CDN eager: 335 kB gzip → 152 kB.

- @templatical/quality@0.39.1
  - @templatical/renderer@0.39.1

## 0.39.0

### Minor Changes

- a2b4cde: Merge tags are re-picked rather than hand-edited

  **Behaviour change.** Activating a merge tag in the content now reopens the tag chooser — `mergeTags.onRequest` when you have one, the built-in picker otherwise — instead of a text input holding the raw token. Editing a known tag's token as free text is gone. A token that no chooser can resolve, and an editor with neither `tags` nor `onRequest`, still get the text input, so a legacy or mistyped token can be repaired.

  This closes a data-integrity bug: that input committed whatever was typed with no syntax check, so a chip could end up holding a value that is not a merge tag at all — which `renderToMjml` then emitted verbatim into the sent email. Input is now validated against the configured `syntax` and an invalid value is never committed.

  It applies on every surface that renders a tag — the canvas and each sidebar field (button text and URL, image src and alt, video, menu, social, custom fields, template settings, and the rich-text link dialog). In a field, a tag is individually clickable; the surrounding text still opens the whole value for editing.

  - **`mergeTags.onRequest` takes an optional `MergeTagRequestContext`** — `{ reason: "insert" | "edit", current?: MergeTag }`. `current` is the tag being replaced, absent for a token that matches no configured tag. Existing zero-argument callbacks are unaffected.
  - **New `mergeTags.showRawValue`** (default `true`). Set `false` when `value` is an internal identifier an author should never see: tag tooltips then reveal nothing, on the canvas, in sidebar fields and in the built-in picker. It also governs what an _undeclared_ tag renders as — the editor makes a tag out of anything matching your `syntax`, and such a tag normally shows the token as its own label; with the flag off it falls back to the label stored at insert time and then to a neutral placeholder, keeping the identifier out of the canvas and out of the accessible name. Display-only — stored content and rendered output are unchanged.
  - The built-in picker preselects the tag being replaced and titles itself accordingly.

- a41a573: Add `editor.setMergeTags(tags)` for replacing merge tags after `init()`

  The configured tag list could only be set at `init()`. Consumers whose tags are minted on demand — a picker that creates a field the moment an author chooses one — had no supported way to register the new tag, and a tag renamed after mount never repainted.

  `setMergeTags(tags)` replaces the list at runtime. Everything that renders a tag reads the same source, so the canvas, the sidebar fields and the built-in picker repaint together. Available on both `init()` and `initCloud()`.

  Two affordances that were captured once at setup and could go stale are now reactive: the **Insert merge tag** control appears when the list goes from empty to populated, and so does type-ahead filtering.

  One limitation, stated rather than worked around: whether type-ahead autocomplete is _registered_ is decided when a block opens for editing. Going from no tags to some enables it for the next block opened, not for one already being edited. Registering it unconditionally would show the suggestion popup to consumers who configured no tags at all.

  Mutating the array passed to `init()` remains unsupported — it never repainted anything already on screen, and `setMergeTags` is the supported replacement.

### Patch Changes

- 3704f11: Merge-tag fields expose their controls as a group, not a button inside a button

  A merge-tag-enabled field rendered as `role="button"` while containing its own controls — a button per tag, plus Clear. ARIA treats a button as a leaf, so screen readers announced a control inside a control and the tab order read as if you had stepped into the element you just landed on.

  The field is now `role="group"` with an accessible name, and raw text editing has an explicit **Edit as text** control instead of relying on the wrapper being focusable. Clicking anywhere in the field still opens the raw editor for mouse users, and Clear is unchanged.

  Affects every merge-tag-enabled field: button text and URL, image src and alt, video, menu, social, custom text and textarea fields, template settings, and the rich-text link dialog.

- a2cad4a: Show a minted merge tag's label instead of its raw token

  A `mergeTags.onRequest` picker that mints a tag on the fly returns one that is in no `tags` array, so nothing could resolve it — and the chip rendered the raw token the moment the author picked a field. The label was already stored on the tag; the display chain just reached for the token first.

  A tag now resolves its label as: the matching entry in `tags`, then the label stored on the tag, then the token (or the placeholder when `showRawValue` is `false`). For a tag the editor made itself — typed, pasted, or converted from loaded content — the stored label is the token, so nothing changes there.

  One consequence worth stating: a tag whose entry is later removed from `tags` now keeps showing the label it was inserted with, rather than reverting to its token.

- @templatical/quality@0.39.0
  - @templatical/renderer@0.39.0

## 0.38.0

### Patch Changes

- @templatical/quality@0.38.0
  - @templatical/renderer@0.38.0

## 0.37.0

### Minor Changes

- f08ee18: Add a `socialIconsBaseUrl` option to `init()`. It forwards to the bundled renderer's `socialIconsBaseUrl`, so `toMjml()` / `toHtml()` can emit social-icon URLs from your own origin instead of the default jsDelivr mirror. The renderer already supported this; the editor now exposes it. Omit it and output is unchanged.

### Patch Changes

- @templatical/quality@0.37.0
  - @templatical/renderer@0.37.0

## 0.36.0

### Minor Changes

- d8e38e4: Bring-your-own media library. Cloud is the adapter; `onRequestMedia` remains a UI override.

  The editor compiles the Browse modal into a lazy chunk of `@templatical/editor` — `init({ media })` and Cloud's store no longer need `@templatical/media-library` installed, and that install no longer pulls Vue into an editor consumer. The media-library package remains for standalone `init()` / `MediaLibraryModal` in a host Vue app (`vue` peer; `tailwindcss` is build-time only).

  The editor's image picker (Browse, drop, crop, folders, search) is now backed by a `MediaProvider` you implement — a CMS gallery, a DAM, or the bundled `createLocalStorageMediaProvider()`. Templatical Cloud is one adapter behind the same contract (`createCloudMediaProvider` from `@templatical/core/cloud`). `initCloud({ media })` omitted uses Cloud's store, `false` turns it off, an events-only object keeps Cloud plus your handlers, and a full provider is yours and not plan-gated.

  `onRequestMedia` stays as the UI override for a host widget (Bynder, Cloudinary, a modal of your own). It wins over `media` when both are set.

  Cloud HTTP is camelCase throughout: media, comments, version history, plan JWT (`aiGeneration`, `savedModules`, `testEmail`, `expiresAt`, `projectId`, `appKey`, …), collab/MCP operations (`addBlock`, `blockId`, `client-blockLocked`), websocket auth params, and AI request/response keys (`conversationId`, `currentContent`, `mergeTags`, `createdAt`).

  Origin: [#700](https://github.com/templatical/sdk/issues/700).

### Patch Changes

- @templatical/quality@0.36.0
  - @templatical/renderer@0.36.0

## 0.35.0

### Minor Changes

- 703193a: Add first-class email content direction (`settings.direction`: `"ltr"` | `"rtl"`). The canvas, previews, and `<mjml dir>` follow it independently of the editor chrome; when unset, RTL content languages (`ar`, `he`, `fa`, `ur`, …) resolve as RTL. New title and table blocks start at the start edge. The all-caps accessibility rule skips caseless scripts so Arabic and Hebrew copy is not flagged as shouting.

### Patch Changes

- Updated dependencies [703193a]
  - @templatical/renderer@0.35.0
  - @templatical/quality@0.35.0
  - @templatical/media-library@0.35.0

## 0.34.3

### Patch Changes

- @templatical/media-library@0.34.3
  - @templatical/quality@0.34.3
  - @templatical/renderer@0.34.3

## 0.34.2

### Patch Changes

- @templatical/media-library@0.34.2
  - @templatical/quality@0.34.2
  - @templatical/renderer@0.34.2

## 0.34.1

### Patch Changes

- @templatical/media-library@0.34.1
  - @templatical/quality@0.34.1
  - @templatical/renderer@0.34.1

## 0.34.0

### Minor Changes

- 63faafe: Merge tags in rich-text link URLs

  The **Insert Link** dialog in a title or paragraph block now takes merge tags in its URL field, through the same insert button, picker, chip display and type-ahead as every other URL field in the editor. It was the only URL field without them, and a link is often the field most in need of one — a per-recipient or per-event URL.

  Three fixes come with it:

  - A URL that opens with a merge tag is stored verbatim instead of being prefixed with `https://`. A tag supplies its own scheme, so the prefix produced `https://https://…` once the sending system resolved it. The scheme allowlist still runs first, so `javascript:` and friends are rejected as before, and a bare host without a tag is still completed.
  - The semantic z-index scale compiled to nothing. Tailwind 4 derives z utilities from the `--z-index-*` theme namespace, but the layers were declared as `--z-panel` / `--z-toast` / `--z-overlay` / `--z-popover` / `--z-modal`, so all twelve `tpl:z-*` classes computed `auto` while reading like stacking decisions. The two cloud overlays and the collaboration toast now carry real numbers — they sit beside the `z-50` header, which was painting over them. The other nine need none, with one exception: `TplModal` takes a small real `z-10` so a picker opened from the link dialog paints above it — inside `.tpl-popover-root` order follows teleport-anchor order, and the dialog's anchor is created later than the pickers'.
  - The in-flight flag behind the merge-tag and logic pickers is now shared per editor rather than per composable instance. The rich-text click-outside guard reads it to keep a block in edit mode while a picker is open; with a private flag it only ever saw requests from one host, so a picker opened anywhere else would close the block mid-insert and drop the tag.

### Patch Changes

- e75ef72: Send test emails through the configured render provider

  `testEmail.includeMjml` rendered with the bundled `@templatical/renderer`
  even when `render.toMjml` was configured, so a consumer with an authoritative
  backend renderer received a test built from a different pipeline than the real
  send — the one thing a test email exists to rule out. Anything the backend adds
  that the browser cannot (a platform footer, a server-composited block) was
  absent from the test and present in the delivered message.

  `editor.toMjml()` was always correct; only the test-email payload took the
  local path. The entry point now hands the editor the same resolution ladder
  both use, so a test carries byte-identical MJML to an export.

  The `includeMjml` degradation ladder gains two rows for the provider path. A
  missing `@templatical/renderer` explains a failed render only when the bundled
  renderer is what ran, so a consumer whose backend renders — and who therefore
  has no reason to install the package at all — no longer has their backend's own
  error read as an absent dependency, swallowed into a JSON-only send and answered
  with advice to install something that would change nothing. A throwing render
  provider now fails the send, exactly as a broken template already did.

  Unaffected: consumers with no `render` provider, those supplying only
  `compileMjml`, and Cloud, whose `testEmail` key excludes `includeMjml` at the
  type level.

- @templatical/media-library@0.34.0
  - @templatical/quality@0.34.0
  - @templatical/renderer@0.34.0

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

### Patch Changes

- @templatical/media-library@0.33.0
  - @templatical/quality@0.33.0
  - @templatical/renderer@0.33.0

## 0.32.0

### Minor Changes

- 2ef4f27: Localize the text new blocks start with, and stop the editor's locale being
  ignored by everything `Intl` formats.

  **New blocks carry localized placeholder text** (#673). A Button dragged into a
  German editor read "Click Here", a Paragraph "Enter your text here", and a Title
  "Enter your title". Which locale a default follows depends on who the text is
  for:

  - **Author-facing prompts** — Title, Paragraph and Button text — follow
    `init({ locale })`. They exist to be overwritten, so they match the interface
    around them.
  - **Recipient-facing text** — the video `alt`, and the countdown's unit labels
    and expired message — follows the template's own `settings.locale`, because it
    ships in the delivered email. A German-speaking author building an English
    campaign does not get German countdown labels.

  `blockDefaults` wins over both, and the merge is deep, so overriding
  `button.backgroundColor` keeps the translated label. With no locale configured
  the defaults are byte-identical to the factory values, so nothing changes for
  consumers who never set one.

  **A fresh template declares the editor's language.** `init({ locale: 'de' })`
  now seeds `settings.locale`, so a new template stops rendering
  `<mjml lang="en">` over German copy — an accessibility defect in the delivered
  email, not just the editor. A consumer's own `templateDefaults.locale` still
  wins, and a malformed tag is ignored rather than emitted into a `lang`
  attribute. Applies only when no `content` is supplied; supplied content owns the
  language it declares.

  **Absolute dates follow the editor's locale, not the browser's.** Version
  history entries, saved-block tooltips, the template write-time line, and the
  media library's date captions were formatted by `toLocaleString()` with no
  locale, so they read in the browser's language beside fully translated chrome.
  A malformed `locale` falls back instead of throwing.

  **The canvas declares the content language.** Every block-rendering surface now
  carries `settings.locale` as a `lang` attribute, so the browser's spellchecker
  and hyphenation judge the copy by the rules of the language it is written in
  rather than the host page's.

  **An unusable `locale` now warns.** `init({ locale: 'gr' })` fell back to
  English in silence, so a typo looked exactly like the option being ignored. It
  warns once and lists the locales that would have worked, matching what
  `paletteBlocks` and `colors` already do. The cloud chunk still falls back
  quietly — it ships fewer locales on purpose.

  `useBlockActions`' `blockDefaults` option also accepts a getter
  (`BlockDefaults | (() => BlockDefaults)`), re-read on each insert so a
  mid-session change to the content language reaches the next block. Passing a
  plain object behaves as before.

### Patch Changes

- Updated dependencies [2ef4f27]
  - @templatical/media-library@0.32.0
  - @templatical/quality@0.32.0
  - @templatical/renderer@0.32.0

## 0.31.0

### Patch Changes

- @templatical/media-library@0.31.0
  - @templatical/quality@0.31.0
  - @templatical/renderer@0.31.0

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
  - @templatical/renderer@0.30.0
  - @templatical/media-library@0.30.0
  - @templatical/quality@0.30.0

## 0.29.1

### Patch Changes

- 6b0b3bc: Fix two ways the host page could break the editor

  **Dialogs were clipped to the container in Safari.** When the container did not
  fill the viewport, every dialog was painted cut off at its edge and the backdrop
  dimmed only the editor's own area. Safari paints a `position: fixed` descendant
  clipped to an ancestor's `overflow: hidden` box while still resolving its layout
  against the viewport, and the editor's root carried that `overflow: hidden`. The
  clip now sits on an inner chrome wrapper that does not enclose the popover root,
  so dialogs cover the viewport again — both tag pickers, the link dialog,
  test-email, save-block, saved-blocks browser, restore-version, and
  `@templatical/media-library`'s modals when opened from the editor.

  **Host typography inherited into the editor.** Twelve inheritable properties —
  `letter-spacing`, `text-transform`, `font-style`, `font-weight` and others —
  crossed into the chrome and the canvas, so a host with
  `text-transform: uppercase` showed a preview of an email the recipient would
  never receive. Shadow DOM does not prevent this: it blocks host rules, but
  inheritance follows the flattened tree. The editor's root now neutralizes all
  twelve. `direction` still inherits, so RTL pages keep working.

  No API change, and no CSS reset is needed on your container — an aggressive one
  (`all: initial` / `all: revert`) would wipe the `--tpl-user-*` theming
  properties. See the new [Embedding the editor](https://docs.templatical.com/getting-started/embedding) guide.

- @templatical/media-library@0.29.1
  - @templatical/quality@0.29.1
  - @templatical/renderer@0.29.1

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

### Patch Changes

- @templatical/media-library@0.29.0
  - @templatical/quality@0.29.0
  - @templatical/renderer@0.29.0

## 0.28.1

### Patch Changes

- cafb5c1: Preview surfaces render the template's background colour

  The test-email dialog, the saved-blocks browser and the save dialog's reorder rows painted the editor's neutral canvas surface regardless of `settings.backgroundColor`, so a coloured email body read as unset in the preview shown immediately before sending.

  Each of those surfaces now draws the body colour the way the canvas does: a stage carrying the background, with a band of it on each side of the content column, mirroring how `mj-body background-color` renders around the centred content when the email is sent. A block with no fill of its own shows the body colour through it, and the test-email dialog widened to leave the band room to appear.

- @templatical/media-library@0.28.1
  - @templatical/quality@0.28.1
  - @templatical/renderer@0.28.1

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
  - @templatical/renderer@0.28.0
  - @templatical/media-library@0.28.0
  - @templatical/quality@0.28.0

## 0.27.6

### Patch Changes

- de2d670: Dialogs no longer get clipped when the host page traps fixed positioning

  Reported on #575 as tall dialogs being cut off with no way to scroll to the buttons. The dialogs were already capped and internally scrollable — the cap was measuring the wrong box.

  `TplModal`'s backdrop is `fixed; inset: 0`, which covers the viewport only while nothing traps it. Any ancestor with `transform`, `filter`, `backdrop-filter`, `perspective`, `will-change: transform`, `contain: paint`, `container-type`, or a running transform animation becomes the containing block for fixed descendants, and the editor is a component mounted inside someone else's markup. When one of those sits above it, `inset: 0` resolves to that ancestor's box while a `vh` cap on the panel still resolves to the viewport. Measured in a 420px-tall host inside a 720px viewport: a 648px panel (90vh) clipped ~113px at the top and the bottom by the host's `overflow: hidden`, with the panel's own `overflow-y: visible` leaving no scrollbar to reach Send.

  Every panel now caps against the backdrop instead — `max-h-[90%]` / `max-h-[80%]`, the same proportions the `vh` values expressed, so an untrapped editor looks exactly as it did. Percentages need an unbroken chain of definite heights, so the bare wrapper `TplModal` put between the backdrop and the panel now spans the backdrop's height; it stays shrink-to-fit horizontally, which is what keeps shrink-to-fit dialogs (the collapsed test-email form) from inflating to their `max-w-*`. The gutter moved from each panel's `mx-4` onto the backdrop's padding, so it also acts as a floor when the host box is small enough for a percentage gutter to vanish.

  Applies to the test-email dialog, the save-block and saved-blocks-browser dialogs, the merge-tag and logic-tag pickers, the restore-version dialog, and the Cloud save gate. The two `100vw`/`92vw` width caps went the same way for the same reason. `RestoreVersionDialog` was uncapped entirely and now scrolls rather than clipping.

  `@templatical/media-library` had the same mismatch in all four of its modals — the library itself, and the edit / replace / import-URL dialogs — and it matters there for the same reason: `MediaLibraryModal` teleports into the editor's `popoverTarget`, so it lands inside a consumer's markup too. `MediaReplaceModal` and `MediaImportUrlModal` were uncapped entirely and now scroll. Separately, `MediaLibraryModal`'s overlay had no centring at all — a 900x650 panel as a plain block child of `fixed; inset: 0`, so it rendered pinned to the viewport's top-left corner. It is now centred, which is also what makes its percentage cap resolve.

  The rule is locked structurally by `overlay-height-scope.test.ts` (editor) and `overlay-height-scope-audit.test.ts` (media library), and behaviourally by `modal-height-clamp.spec.ts`, which arms a real fixed-position trap and asserts the panel and its Send button stay inside it.

- Updated dependencies [de2d670]
  - @templatical/media-library@0.27.6
  - @templatical/quality@0.27.6
  - @templatical/renderer@0.27.6

## 0.27.5

### Patch Changes

- 1668d1a: The header's Viewport, Dark mode and Preview controls now hold their position for the whole session

  Entering preview mode added the Sample / Label switch to the header's centre group, and that group is an `auto` grid track between two equal `1fr` columns — so it is centred, and any width change redistributes symmetrically about the header's centre. Measured: the switch plus its gap added 229px, and Viewport, Dark mode and **Preview** each jumped 114.5px left while the version-history menu jumped 114.6px right. Leaving preview mode meant hunting for a button half a switch's width from where it had just been (#574).

  Note the reported cause was the opposite of the real one: the switch already rendered _after_ the Preview button, and the button moved _left_. DOM order is irrelevant here — a centred track moves everything when it changes width, whichever side of the change it sits on.

  The fix is the invariant rather than the instance: **the centre track now carries only the three view controls, and nothing in it may be conditional.** Conditional controls moved to the edge-anchored columns, which grow away from their anchored edge and so move nothing already in them:

  - The **Sample / Label switch** now floats at the top of the canvas, in the same zero-height overlay layer as the "Show all hidden blocks" pill (which moved down to make room). Absolutely-positioned children in a zero-height layer have no layout coupling, so neither pill can move the other, and the switch's width no longer reaches the header at all.
  - **Version history** moved to the left column, joining the template name and its write time as "which template, and which version of it".
  - Cloud's **collaborator bar** moved to the left column too. This was the worse case: it sits in the header for the whole session and changes width whenever somebody joins or leaves, so it slid the Preview button out from under the cursor with no user action at all.

  The `center-extras` slot is gone rather than left empty — a slot is the one thing a guard test cannot stop someone filling.

  **The two canvas pills now read as one family.** They share the overlay, so they had to: the "Show all hidden blocks" pill was hand-rolled at 30px with `rounded-full` and a filled amber surface, against the switch's 38px `--tpl-radius-sm` box. It now uses a shared `warningBtnCompactClass`, shaped like the existing danger skin — `--tpl-bg` fill, `--tpl-warning` border, the house's muted-at-rest label, and the amber fill arriving on hover instead of sitting there permanently.

  That also retires a legibility defect. The old pill painted `--tpl-warning` on `--tpl-warning-light`, which is **1.85:1** in light mode. Putting the amber on the label instead — the literal reading of the danger skin — would only have reached 2.11:1, because `--tpl-warning` is a light amber (76.9% L) where `--tpl-danger` is a mid red. The amber therefore carries on the border and the label stays muted: **5.93:1 light, 5.99:1 dark.**

  Both pills sit in one centred column in the overlay rather than at fixed offsets. Fixed offsets were tried and were wrong: pinning the restore pill low enough to clear the switch left it there when it rendered alone, which in editing mode — where the switch never shows — dropped it onto the first block's content.

  Nothing changes for consumers: no public API, config key or CSS class was added, removed or renamed. The relocated controls keep their `data-testid`s.

- @templatical/media-library@0.27.5
  - @templatical/quality@0.27.5
  - @templatical/renderer@0.27.5

## 0.27.4

### Patch Changes

- 1a3dddc: The sidebar rail collapses again after a palette entry is clicked

  Clicking a block in the palette left the rail stuck expanded: moving the pointer back to the canvas did nothing, and only a completed drag&drop released it (reported on #568). Because the expanded rail is 200px and overlays the canvas — `.tpl-body` starts at the collapsed 48px — it covered the block the click had just scrolled into view.

  The rail suppresses its `mouseleave` collapse while a drag is in flight, so the fallback ghost isn't stamped with a mid-transition rect. That guard was set on Sortable's `choose` and cleared only on `end` — but `end` is not the counterpart of `choose`: Sortable gates it on `Sortable.active`, which only a drag that actually started ever sets. A click emits `choose` + `unchoose` and stops there, so the first click latched the guard on for the rest of the session. It is now cleared on `unchoose` as well, which fires on every release, at drop time — after the ghost rect has been captured, so the drag defense is unchanged.

  The rail also no longer collapses out from under a keyboard user: while an entry inside it has `:focus-visible`, `mouseleave` leaves it open and focus leaving is what closes it. Collapsing to the 48px icon strip otherwise hides the label of the entry the user has focused. The test is `:focus-visible` rather than `:focus` on purpose — a mouse click leaves the clicked button focused, so `:focus` would pin the rail open exactly as the latched guard did.

- @templatical/media-library@0.27.4
  - @templatical/quality@0.27.4
  - @templatical/renderer@0.27.4

## 0.27.3

### Patch Changes

- ac21de3: Clicking a block in the sidebar palette now inserts it directly below the selected block, and scrolls it into view

  Previously a palette click always appended to the end of the template. On anything longer than a screen the new block landed below the fold and the canvas never moved, so the click read as though it had failed (#568).

  Insertion now follows the selection, the same rule `duplicateBlock` already used:

  - A top-level selection gets the new block immediately after it.
  - A selection nested in a section column gets it in that same column, right after it.
  - Adding a **section** while a nested block is selected places it beside the parent section at the top level — MJML forbids `mj-section` inside `mj-column`, so the column would have rejected it outright.
  - No selection, an unresolvable selection, or a section locked by a collaborator still appends at the end.

  Separately, the inserted block is now scrolled into view (`block: "nearest"`, so an already-visible block doesn't jump, and instantly under `prefers-reduced-motion`). This covers the append-at-the-end case too, where the position is correct but the canvas still needs to follow. The Issues panel's **Jump to block** button gained the same scroll — it selected the block without moving the canvas, so on a long template it also appeared to do nothing.

  Click-to-insert is unchanged as an affordance; it remains the only keyboard-reachable way to add a block (Enter/Space on a focused palette entry), which is why it was not replaced with a drag-only flow.

- @templatical/media-library@0.27.3
  - @templatical/quality@0.27.3
  - @templatical/renderer@0.27.3

## 0.27.2

### Patch Changes

- 47dd5a5: Fix: bare merge-tag tokens in loaded and imported content now behave as merge tags.

  A merge tag reaches stored content in one of two physical shapes, and only one of them worked. Anything a user types or pastes becomes a `<span data-merge-tag>` node on the spot, via `MergeTagNode`'s input and paste rules. Content that never passed through that pipeline keeps its bare `{{first_name}}` — and a bare token renders as literal text: no label, no highlight, no `sample` substitution, and deletable one character at a time instead of as a unit.

  That is every template you load rather than type. Most sharply, a template migrated through `@templatical/import-beefree` / `-unlayer` / `-html`, which is typically full of tokens and has none of them as nodes — the exact case the importers exist for. It also covers a consumer's own stored templates, which is how it was first reported (#543, #548): the pill "must show its human-readable label … never the raw `<% ... %>` syntax".

  Bare tokens are now converted as content comes in, on every path consumer content arrives through. There is nothing to call and nothing to enable:

  | Path                                           | When                                            |
  | ---------------------------------------------- | ----------------------------------------------- |
  | `init({ content })` / `initCloud({ content })` | before mount                                    |
  | `editor.setContent(content)`                   | before the content reaches the canvas           |
  | `editor.create({ content })`                   | before the content becomes editor state         |
  | `editor.load(id)`                              | as the `templates` provider's result comes back |
  | version history preview / restore              | as each version reaches the canvas              |

  Version history matters more than it looks. A version written _after_ this ships is already normalized, but every version already in your store predates it — as does anything a backend versioned from an imported template. Previewing one of those would put bare tokens back on a canvas where every other tag is a chip. Previews still do not mark the template dirty.

  Matching is driven by the configured `syntax` rather than by the `tags` array, so a migrated template's tags become atomic before you have declared them all; an undeclared token shows its own raw value as its label. This mirrors typing, where the input rules already match on syntax alone.

  ### Attribute-positioned tokens are left alone

  Only text is converted. This is the property the whole approach is built around, not a refinement of it:

  ```html
  <!-- in  -->
  <p>Hi {{first_name}} — <a href="{{unsubscribe_url}}">unsubscribe</a></p>

  <!-- out -->
  <p>
    Hi <span data-merge-tag="{{first_name}}">First Name</span> —
    <a href="{{unsubscribe_url}}">unsubscribe</a>
  </p>
  ```

  The removed `restoreMergeTagMarkup` got this wrong because a regex cannot tell text position from attribute position — its lookbehind guard left `href="<span data-merge-tag=…>Unsubscribe URL</span>"`. The replacement parses the fragment and walks text nodes only, so an attribute value is unreachable rather than merely guarded. It is idempotent for the same structural reason: the walk rejects the subtree of any element already carrying `data-merge-tag`, so re-running cannot see an existing tag's inner text — including when a tag's label _is_ its value.

  Spans are built as real elements via `setAttribute` / `textContent`, never by string concatenation, so a syntax whose delimiters contain `<` / `>` (Smarty-style `<% $email %>`, the #543 case) round-trips instead of emitting markup no scanner can re-read.

  ### Fields deliberately not converted

  Only `TitleBlock.content` and `ParagraphBlock.content` are rich text. Button text and URLs, image `src`/`alt`, `HtmlBlock.content`, custom-block field values and `settings.preheaderText` are rendered as text — a span written into one would be displayed literally on the canvas and emitted into a `url=` attribute. They keep their bare tokens and are unaffected.

  `TableCellData.content` is excluded too, despite the renderer treating it as span-bearing: `TableBlock.vue` writes a cell's `innerText` back on blur, so a converted cell would persist its markup as literal text the first time a user focused and left it. The editor/renderer asymmetry there is a separate pre-existing gap.

  ### `getContent()` is no longer an identity round-trip

  If a template you load contains bare tokens in title or paragraph content, what `getContent()` returns contains spans instead. Nothing is written to your store unless you save, and a load that converted does **not** mark the template dirty — conversion happens on the way in, so core is handed content that is already correct and never observes a mutation. But if you diff or checksum stored templates, expect one-time churn on the affected ones.

  Rendered output is unaffected. `toMjml()` / `toHtml()` replace a tag node with its token, so a converted template and its bare-token original compile to byte-identical MJML — asserted directly rather than assumed.

  One caveat for `resolvePreview` implementations: your callback now receives spans where an imported template previously gave it bare tokens. A resolver that already handles typed tags needs no change, but a naive `replaceAll('{{first_name}}', 'Grace')` would now also hit the token inside `data-merge-tag="{{first_name}}"` and silently produce a tag that renders its label. Match on the tag markup, not the raw token.

- Updated dependencies [99de7a2]
  - @templatical/renderer@0.27.2
  - @templatical/media-library@0.27.2
  - @templatical/quality@0.27.2

## 0.27.1

### Patch Changes

- 18f6b38: Fix: the media library could not mount at all on 0.27.0 — in either mount mode.

  0.27.0 moved `authManager` / `projectId` / `planConfig` to props and had `MediaLibraryModal` re-provide the plan config under `PLAN_CONFIG_KEY` for its descendants, while `useMediaCategories()` was given a named throw for the no-provider case. Both host shells then called `useMediaCategories()` with no argument — and **a component never sees its own `provide`**, because Vue resolves `inject` against the _parent_ chain. So the new throw fired in the very components that supplied the value:

  ```
  [Templatical] useMediaCategories() needs a plan config in scope.
  Render it under <MediaLibraryModal> (pass its `planConfig` prop) …
  ```

  This hit the editor path (`initCloud()`) **and** the standalone SDK, which had worked before 0.27.0 — its `useMediaCategories()` previously injected the bare string `"planConfig"` that `standalone/MediaLibrary.vue` provided. `useMediaCategories(planConfigOverride?)` now takes the value explicitly, which both shells pass; descendants inject exactly as before.

  Two further key-identity faults in the same file are fixed with it, both invisible until the modal could mount:

  - **Translations.** `useI18n()` injected the bare string `"translations"`, which never resolves the `Symbol` `@templatical/editor` provides under the same name — so a host-mounted modal got `undefined` and threw on its first of 28 `t.mediaLibrary.*` reads. Strings now cross the package boundary as a **`locale` prop** on `MediaLibraryModal`, which loads its own translations and provides them under a `Symbol`; `useI18n()` falls back to bundled English rather than asserting non-null.
  - **Dark mode.** Four components injected the bare string `"tplUiTheme"`, so `data-tpl-theme` was always `undefined` and the library rendered light inside a dark editor. `MediaLibraryModal` takes a `uiTheme` prop and provides it for the three sub-modals, which teleport out of its DOM.

  `initCloud()` consumers get all of this by upgrading — `CloudPanels` forwards `locale` and the resolved UI theme automatically.

  ### Breaking — only if you mount `MediaLibraryModal` yourself

  Both new props are optional, so nothing is required. Pass them to get the behaviour the editor gets:

  ```vue
  <MediaLibraryModal
    :visible="open"
    :locale="locale"
    :ui-theme="resolvedTheme"
    :auth-manager="authManager"
    :project-id="authManager.projectId"
    :plan-config="planConfig"
    @select="onSelect"
    @close="open = false"
  />
  ```

  Omit `locale` and it loads English; omit `uiTheme` and no `data-tpl-theme` is stamped. If you called `useMediaCategories()` from a component that _also_ provides `PLAN_CONFIG_KEY`, pass your value: `useMediaCategories(planConfig)`.

  The regression escaped because no test or e2e had ever mounted either shell — the standalone suite mocks Vue's `createApp` wholesale, and the plan-config audit exercised the composable through an app-level `provide`, the one topology where self-injection works. Both shells are now mounted in tests, and the package's injection audit bans _any_ bare-string `inject` rather than an enumerated list of names.

- 18f6b38: Four field indicators that were translated but rendered nothing now say what they mean.

  Each had its string sitting in all seven locales, bound nowhere — a control on screen carrying no text:

  - **The required asterisk** (`FieldWrapper`) was a bare `<span>*</span>`. An asterisk announces as "asterisk" or as nothing, so a screen reader user could not tell a field was required. The glyph is now `aria-hidden` with `customBlocks.fields.required` carried alongside it and on `title`.
  - **The read-only lock** was a bare icon. It reuses `customBlocks.dataSource.readOnlyTooltip` — the string the seven field components already put on the input — rather than a new key, because `readOnly` here is only ever `field.readOnly && block.dataSourceFetched`, so "loaded from your data source" is the actual reason and a generic "Read-only" would say less.
  - **The minimum-items message** (`RepeatableField`) never appeared: `!canAdd` rendered `maxItemsReached`, while `!canRemove` silently dropped the Remove button. `customBlocks.fields.minItemsRequired` now mirrors it, with its `{count}` filled in. Both render together for a fixed-length list (`minItems === maxItems`) — that pair is what says the length is fixed.
  - **The image placeholder tooltip** (`ImageToolbar`) bound `placeholderUrl` and `placeholderUrlPlaceholder` but not `placeholderUrlTooltip`, which `VideoToolbar` had carried on its own placeholder field all along. The field explains itself now: the real image comes from the merge tag at send time, so this is a design-time stand-in that never ships.

  `image.optional` is a new key. The hint beside that same field was a hardcoded `"(optional)"` — the last hardcoded UI string in the editor — so every non-English locale showed English there. It copies each locale's existing `video.optional`, so no translation was invented.

  Nothing changes for anyone whose custom blocks set neither `required`, `readOnly`, nor `minItems`.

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

- Updated dependencies [18f6b38]
  - @templatical/media-library@0.27.1
  - @templatical/quality@0.27.1
  - @templatical/renderer@0.27.1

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

- d256b41: Fix: Cloud's media library was non-functional inside the editor.

  `MediaLibraryModal` reached for its host's state by injection under bare **string** keys — `inject("authManager")`, `inject("projectId")`, `inject("planConfig")`, all non-null-asserted — while `@templatical/editor` provides `Symbol("authManager")` and had no key at all for the other two. Vue matches injection keys by identity, so a string never resolves a Symbol: opening the media library through `initCloud()` received `undefined` for all three and nothing worked. Only the editor path was affected; the standalone media SDK (`init()` from `@templatical/media-library`) provided them correctly and is unchanged in behaviour.

  The three values now travel as **props**, so `@templatical/editor`'s typecheck fails if a binding is dropped rather than the browser silently breaking again.

  ### Breaking — only if you mount `MediaLibraryModal` yourself

  If you render `MediaLibraryModal` in your own Vue app, pass the three as props instead of providing them:

  ```vue
  <MediaLibraryModal
    :visible="open"
    :auth-manager="authManager"
    :project-id="authManager.projectId"
    :plan-config="planConfig"
    @select="onSelect"
    @close="open = false"
  />
  ```

  `planConfig` is a `UsePlanConfigReturn` (from `usePlanConfig(authManager)` in `@templatical/core/cloud`) — the same shape the modal read before. The modal re-provides it internally for the descendants that call `useMediaCategories`, so nothing below it changes.

  `useMediaCategories()` now throws a named error when no plan config is in scope, instead of failing several frames later on `undefined.config`.

### Patch Changes

- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
  - @templatical/media-library@0.27.0
  - @templatical/renderer@0.27.0
  - @templatical/quality@0.27.0

## 0.26.3

### Patch Changes

- 777a2ce: Work around a Chromium bug (verified in Chromium 140–151, including stable Chrome) where pressing End or Home shortly after triple-clicking inside a text block armed a native scroll: the next typed character smooth-scrolled the canvas to its very bottom (End) or top (Home), dragging the caret out of view. Rich-text blocks now handle plain End/Home through `Selection.modify` — identical visual-line caret movement, without arming the bug. Shift+End/Home selection extension keeps its native behavior.
- @templatical/media-library@0.26.3
  - @templatical/quality@0.26.3
  - @templatical/renderer@0.26.3

## 0.26.2

### Patch Changes

- b872914: Stop writing redundant attributes into serialized merge tags

  `MergeTagNode` and `LogicMergeTagNode` declared their attributes without the
  `rendered: false` flag, so TipTap serialized each one under its own name in
  addition to the canonical `data-*` pair emitted by `renderHTML()`:

  ```html
  <span
    label="E-Mail"
    value="{{email}}"
    data-merge-tag="{{email}}"
    data-label="E-Mail"
    >E-Mail</span
  >
  <span
    value="{% if vip %}"
    keyword="IF"
    data-logic-merge-tag="{% if vip %}"
    data-keyword="IF"
    >IF</span
  >
  ```

  The duplicates were write-only — `parseHTML` reads only the `data-*` attributes,
  nothing in the editor, renderer or quality packages ever read `label` / `value`
  / `keyword`, and none of them are valid on a `<span>`. They were paid for on
  every tag in every template, through stored content, autosave PATCHes,
  snapshots and version history.

  Serialization now emits the `data-*` pair alone. Content already containing the
  old attributes keeps parsing unchanged (it always resolved from `data-*`) and
  sheds them on the next save; MJML export is unaffected, since the renderer
  replaces the whole span.

- Updated dependencies [4b976a8]
  - @templatical/renderer@0.26.2
  - @templatical/media-library@0.26.2
  - @templatical/quality@0.26.2

## 0.26.1

### Patch Changes

- Updated dependencies [a95274c]
  - @templatical/renderer@0.26.1
  - @templatical/media-library@0.26.1
  - @templatical/quality@0.26.1

## 0.26.0

### Minor Changes

- 753262e: Add an alignment option to the button block (#536).

  `ButtonBlock` gains `align: "left" | "center" | "right"`, surfaced in the button toolbar as the same sliding control image, video, social, title, menu and table already use. The renderer passes it through to `mj-button`'s native `align` attribute, and the editor canvas — which previously hardcoded centering — now mirrors it, so the preview, saved-block previews and the test-email dialog all agree with what gets sent.

  **Breaking (types):** `align` is required, matching `ImageBlock` / `VideoBlock` / `SocialIconsBlock`. Code that constructs a `ButtonBlock` literal without going through `createButtonBlock()` must add the field. Nothing else changes: the factory defaults to `"center"`, and both the renderer and the editor fall back to `"center"` for templates stored before the field existed, so existing content renders byte-for-byte as it did.

  Note `align` has no visible effect when `width` is `"full"` — the button spans the column either way. The control stays visible in that state rather than appearing and disappearing with the width mode, matching the image toolbar.

  The three importers now carry button alignment across instead of dropping it: BeeFree and Unlayer read the button's own `text-align`, and the HTML importer reads the wrapping cell's `text-align` or its legacy `align` attribute (an anchor is sized to its content, so its own `text-align` says nothing about placement).

### Patch Changes

- Updated dependencies [753262e]
  - @templatical/renderer@0.26.0
  - @templatical/media-library@0.26.0
  - @templatical/quality@0.26.0

## 0.25.2

### Patch Changes

- @templatical/media-library@0.25.2
- @templatical/renderer@0.25.2
- @templatical/quality@0.25.2

## 0.25.1

### Patch Changes

- 2309a9d: Add **justify** to the paragraph toolbar's alignment group
- Updated dependencies [dda6373]
  - @templatical/quality@0.25.1
  - @templatical/renderer@0.25.1
  - @templatical/media-library@0.25.1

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

### Patch Changes

- @templatical/media-library@0.25.0
- @templatical/quality@0.25.0
- @templatical/renderer@0.25.0

## 0.24.1

### Patch Changes

- 72338ba: Fix dialogs ignoring the `theme` config option ([#487](https://github.com/templatical/sdk/issues/487)). The saved-blocks browser, the save-block dialog and the test-email dialog rendered in the SDK's default colours inside an otherwise themed editor.

  `theme` is applied as inline styles on the editor root, and the shared modal backdrop carries the `tpl` class that re-declares the full `--tpl-*` token set. A custom property declared on a descendant beats one inherited from an ancestor, so the backdrop reset every token to its stock default for the whole dialog it wrapped. The backdrop now re-applies the theme overrides, which covers every dialog rendered through it — including any added later.

  Dark mode was unaffected, and the `--tpl-user-*` CSS-variable theming surface was unaffected. Only the `theme` config option was lost, and only inside modals.

  A new guard enforces the underlying rule — any element carrying the bare `tpl` class must re-apply the theme overrides — so a future surface can't reintroduce this silently.
  - @templatical/renderer@0.24.1
  - @templatical/quality@0.24.1
  - @templatical/media-library@0.24.1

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

### Patch Changes

- @templatical/media-library@0.24.0
- @templatical/quality@0.24.0
- @templatical/renderer@0.24.0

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

### Patch Changes

- @templatical/media-library@0.23.0
- @templatical/quality@0.23.0
- @templatical/renderer@0.23.0

## 0.22.0

### Minor Changes

- 09d4fa2: Add French (fr) and Dutch (nl) OSS locales.

  Both files follow the existing pattern: typed `typeof en` so a missing key is a
  compile error, auto-registered through the `import.meta.glob` locale registry, and
  covered by the "OSS locale parity" test (keys and placeholder tokens).
  `isLocaleSupported("fr")` / `isLocaleSupported("nl")` now return `true`, and region
  variants such as `fr-BE` / `nl-BE` resolve to the base locale as usual. Cloud
  translations are intentionally not included; `loadCloudTranslations` keeps falling
  back to English for these locales.

  The i18n test suite previously used `"fr"` as its canonical unsupported locale;
  those assertions now use `"it"`.

### Patch Changes

- @templatical/renderer@0.22.0
- @templatical/quality@0.22.0
- @templatical/media-library@0.22.0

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
  - @templatical/media-library@0.21.2
  - @templatical/quality@0.21.2
  - @templatical/renderer@0.21.2

## 0.21.1

### Patch Changes

- 8c62722: Stop the CDN bundle eagerly shipping lazy-loaded components.

  Two independent causes of the same bug: code behind `defineAsyncComponent` was ending up in the entry's static-import closure, so it downloaded on every editor load regardless of whether it was ever used.

  **1. The `features` manual chunk.** `vite.cdn.config.ts` grouped six `defineAsyncComponent` cloud panels — AI chat, comments, design reference, template scoring, test email and snapshot history — into a single chunk that was statically reachable from the entry. Every Cloud session downloaded all **66.5 KB gzip** of it whether or not the user opened a single panel. `manualChunks` now groups third-party dependencies only; first-party source splits at its own dynamic-import boundaries.

  **2. A duplicate countdown registration.** `countdown` requires Templatical Cloud (its animated GIF renders server-side), so `useEditorCore` registers it as a lazy `defineAsyncComponent`. `Canvas.vue` also listed it in its static `blockComponentMap` — the only one of the four fallback maps that did. Because `resolveBlockComponent` checks the registry first, that entry was unreachable at runtime, but its static `import` still pulled the module into the eager graph. The registry is now the single source, matching `SectionBlock`, `SavedBlockPreviewCanvas` and `PreviewSectionBlock`.

  Measured on the CDN build:

  - Eager payload (what every session fetches before opening anything): **337.1 → 329.5 KB gzip**.
  - Opening one cloud panel: **0 KB (already paid up front) → 1.7–5.0 KB**, charged only to users who open it. All six in one session: **18.3 KB** across 7 chunks.
  - Eager chunk count rises 14 → 27 while bytes fall, and waterfall depth only moves 5 → 6 — so the extra chunks are fetched in parallel rather than costing round-trips.

  Removing only the `features` group would have made things worse: `media-library` becomes the next eager bridge and the eager payload grows 32.7 KB. Grouping first-party source is what creates the bridge, so the rule is a ban rather than a curated list. Guarded by a new `cdn-chunk-granularity` test — `bundle-topology` deliberately skips `dist/cdn/`, which is why this went unnoticed.

  No API change and no behaviour change: countdown blocks and all six panels render exactly as before. CDN consumers get a smaller initial download and genuinely on-demand panels; npm consumers are unaffected (that build has no `manualChunks`).
  - @templatical/renderer@0.21.1
  - @templatical/quality@0.21.1
  - @templatical/media-library@0.21.1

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

### Patch Changes

- @templatical/media-library@0.21.0
- @templatical/quality@0.21.0
- @templatical/renderer@0.21.0

## 0.20.0

### Minor Changes

- 90f088e: Add per-field color presets to custom-block color fields.

  A `color` field in a `CustomBlockDefinition` now accepts the same `presets` / `allowCustom` pair as the editor-wide `colors` config, applied to that one field — so a field can be scoped to a color role (an accent/ink pair, say) while every other picker keeps the global palette. Entries are validated as `#rgb` / `#rrggbb` hex, exactly like editor-level presets.

  A field's `presets` **replace** the editor-wide palette for that field rather than intersecting it, so a locked field can carry colors the global grid doesn't list; what a field can never do is unlock a locked editor. Setting neither inherits the editor's palette and its `allowCustom`; `allowCustom: false` locks one field while the rest of the editor stays free-form; `allowCustom: true` cannot unlock a field when `colors.allowCustom` is `false`. An empty `presets: []` — or one whose entries are all invalid — narrows nothing, so the field inherits the editor's palette.

  Field configs that can't be honoured are reported once per block definition, naming both the block type and the field key: invalid preset entries, an ignored empty list, an ignored `allowCustom: true`, and a locked field whose `default` its own palette can't reselect. Non-breaking — color fields that set neither option render exactly as before.

### Patch Changes

- @templatical/media-library@0.20.0
- @templatical/quality@0.20.0
- @templatical/renderer@0.20.0

## 0.19.0

### Minor Changes

- ef6deec: Add a `colors` editor option for a preset color-picker palette.

  `colors.presets` renders a clickable grid inside every color picker popover (block toolbars, template settings, rich text, custom-block color fields); clicking a preset applies it and the preset matching the current value is marked selected. Presets must be `#rgb` / `#rrggbb` hex — invalid entries are skipped with a console warning. The grid is an ARIA radio group: arrow keys rove focus between chips (roving tabindex) and Enter/Space activate.

  `colors.allowCustom: false` (with presets) hides the wheel and hex input so authors can only pick from the palette — a white-label / brand-kit constraint. In this locked mode the palette leads with a "no colour" chip that restores the unset (inherit) state, and the editor warns when any `blockDefaults` / `templateDefaults` colour falls outside the palette. It is ignored with a warning when no presets are configured. Non-breaking — pickers render exactly as before when `colors` is unset.

- b8fbca0: Add a `fonts.builtIns` option to restrict which of the seven built-in fonts the font picker offers.

  `builtIns: true` (or omitting it) keeps all seven built-ins — the current behaviour. `builtIns: false` drops them all so the picker lists only `customFonts`. A `builtIns: string[]` allowlist keeps just the named families, matched case-insensitively; a name that isn't a built-in is logged with a warning and skipped, the same way `paletteBlocks` treats an unknown entry.

  Filtering only affects the picker: excluding a built-in never removes a custom font, a custom font stays usable as `defaultFont` when every built-in is excluded, and content already using an excluded family still resolves to its proper fallback stack. When the family new templates seed (`fonts.defaultFont`, or Arial by default) isn't in the offered list, the editor warns once at init so the mismatch is caught. Non-breaking — the default is unchanged.

### Patch Changes

- @templatical/media-library@0.19.0
- @templatical/quality@0.19.0
- @templatical/renderer@0.19.0

## 0.18.0

### Minor Changes

- aceefa2: Add a `resolveImageUrl` config option — a display-only resolver for image `src` values (#415).

  The canvas calls it to obtain a preview URL for a src the user entered (`resolveImageUrl?: (src: string) => string | null | Promise<string | null>`); the content model and `toMjml()` output always keep the canonical value. Returning `null` (or the input value) means "use the src as-is". This lets hosts whose templates reference images by non-displayable values — e.g. plain file names resolved to ephemeral `blob:` URLs from local storage — show real previews without rewriting content via `setContent()` or reverse-substituting URLs before export.

  The resolver is called once per committed src value (typing in the src input is debounced, so partial values never reach it) and results are cached per src for the editor instance's lifetime, including failures — a src whose lookup failed stays unresolved until the editor is re-initialized (a re-resolve hook may follow in a later release). Merge-tag srcs are never passed to the resolver; their `placeholderUrl` preview is resolved instead.

  Covers every image the canvas paints from content: image block srcs, design-time placeholder previews, and explicit video `thumbnailUrl`s. Thumbnails auto-derived from a YouTube/Vimeo URL are already real URLs and are never passed to the resolver.

### Patch Changes

- @templatical/renderer@0.18.0
- @templatical/quality@0.18.0
- @templatical/media-library@0.18.0

## 0.17.1

### Patch Changes

- Updated dependencies [956664e]
  - @templatical/renderer@0.17.1
  - @templatical/quality@0.17.1
  - @templatical/media-library@0.17.1

## 0.17.0

### Minor Changes

- bfce2ea: Add an opt-in `htmlBlockPreview` config option that renders HTML blocks as a live preview in the editor canvas.

  When enabled (`htmlBlockPreview: true` or `{ enabled: true }` — off by default), each HTML block's content is rendered verbatim inside a sandboxed `<iframe>` (`sandbox="allow-same-origin"`, no `allow-scripts`) instead of the static placeholder card. Scripts and inline event handlers never execute and the fragment's styles can't leak into the editor. This is preview-only — the MJML/HTML export path renders HTML blocks regardless.

  Also corrects the HTML block's editing-panel hint, which previously claimed scripts and unsafe elements were stripped on export; the OSS renderer does not sanitize HTML block content, so the hint now states that content is exported as-is.

### Patch Changes

- @templatical/renderer@0.17.0
- @templatical/quality@0.17.0
- @templatical/media-library@0.17.0

## 0.16.5

### Patch Changes

- 1150894: Fix two shadow-DOM rendering bugs surfaced when the editor is embedded under a transformed ancestor

  - **Popovers mispositioned under a transformed ancestor.** The color picker, the rich-text floating toolbars (Title + Paragraph), and the merge-tag autocomplete positioned their teleported popovers with `position: fixed` using viewport coordinates. When any ancestor of the editor has a `transform` / `filter` / `will-change` (a host's scroll-parallax wrapper, route transition, or reveal animation — even while its computed `transform` reads `none`, since a running/animated transform still promotes the element), that ancestor becomes the containing block for the `fixed` popover and offset it far from its trigger. They now anchor `position: absolute` inside the (positioned) `.tpl-popover-root`, converting the viewport target to root-local coordinates via the new `usePopoverPosition` helper — immune to the ancestor transform.

  - **`ToggleSwitch` knob off-center / overflowing its track.** Tailwind Preflight is intentionally omitted, and the hand-rolled form reset never zeroed native `<button>` padding — so a button with no padding utility kept the UA default (`1px 6px` in Chromium). In shadow-DOM mode (no host reset to mask it) that shrank the fixed-size toggle track and pushed the knob off-center. The `:where(.tpl) button` reset now zeroes `padding`/`margin` (specificity stays 0, so per-button `tpl:p-*` utilities still win).

  - **Block palette rail stayed expanded after a drag-drop.** Dropping a block leaves the cursor out in the canvas, so no `mouseleave` fired to collapse the hover-expanded sidebar rail (and the mid-drag `mouseleave` was intentionally suppressed) — it stayed open until the next hover-in/out. It now collapses on drag-end.

  Also documents the containing-block caveat (a `transform`/`filter`/`will-change` on an ancestor of the mount point offsets the editor's `fixed`-positioned overlays and drag ghost) on the `init()` `container` option and in the installation docs.
  - @templatical/renderer@0.16.5
  - @templatical/quality@0.16.5
  - @templatical/media-library@0.16.5

## 0.16.4

### Patch Changes

- 1801876: Add a per-section "Stack on mobile" control and make the mobile preview stack columns

  - **Fix (#395):** the editor's canvas mobile preview now stacks multi-column sections (each column full-width) on the mobile viewport, matching the exported email. Previously columns stayed side-by-side in the preview while the sent email stacked them.
  - **Feature (#396):** new optional `SectionBlock.stackOnMobile`. A "Stack on mobile" toggle in the section settings (shown for multi-column sections, on by default) lets you opt out of stacking — the columns then render inside an `<mj-group>` and stay side-by-side on mobile, reflected in both the canvas preview and the MJML output. Existing templates are unaffected: an absent value keeps MJML's default stacking behavior.

- Updated dependencies [1801876]
  - @templatical/renderer@0.16.4
  - @templatical/media-library@0.16.4
  - @templatical/quality@0.16.4

## 0.16.3

### Patch Changes

- 01e5550: The `swatch-only` color pickers (paragraph text color and highlight, plus the menu color control) now carry a manual hex field with an inline × clear inside the picker popover — the same control as the sidebar color pickers. You can type or paste an exact hex (applied on Enter/blur) and clear back to the inherited color with the ×. This restores the unset affordance that the move to the shared color picker had dropped, and adds precise hex entry that swatch-only mode previously lacked.

  The color picker also normalizes colors to hex for display and for seeding the wheel, so editing an already-applied color shows `#rrggbb` (not the browser's `rgb(...)` read-back) and the wheel opens on the correct color.
  - @templatical/renderer@0.16.3
  - @templatical/quality@0.16.3
  - @templatical/media-library@0.16.3

## 0.16.2

### Patch Changes

- 971fea6: Rich-text toolbar (text color + highlight) now uses the SDK's shared color picker — the same hex-wheel `ColorPicker` used everywhere else in the editor — instead of the native OS color input. The controls are unset-aware (an inherited-color selection shows the "not set" swatch, with the wheel seeded on the color the text actually renders in) and sized to match the toolbar. Adds `size` (`"sm" | "md"`) and `ariaLabel` props to the internal `ColorPicker`.
- Updated dependencies [3cefbc0]
  - @templatical/renderer@0.16.2
  - @templatical/quality@0.16.2
  - @templatical/media-library@0.16.2

## 0.16.1

### Minor Changes

- cca4a4c: Add per-link color for rich-text links

  A rich-text link (in Paragraph and Title blocks) can now carry its own color — set it in the link dialog, or select the link and use the text-color control. The color is applied to the `<a>` itself, so the link's text and its underline stay the same color (the underline follows `currentColor`) in the editor canvas and the exported MJML/HTML alike. A per-link color takes absolute priority: it overrides the document link color, and setting one also strips any inline text color already on the link's text, so the whole link (glyphs and underline) follows the chosen color rather than showing a recolored underline over differently-colored text. Conversely, applying a text color across a selection that includes a link updates the link's own color to match — so a link stays internally consistent (its text, underline, and the color shown in the link dialog and toolbar always agree) in both directions.

  Previously a link's color could only be applied as an inner text-color span, which colored the text but left the underline painted by the ancestor `<a>` in the document link color — a visible mismatch that also shipped in the exported email. Putting the color on the link resolves it, and completes the per-link styling deferred from the document-level link color work. (#373)

### Patch Changes

- cca4a4c: Fix the paragraph text-color control so it reflects the color actually in use

  The rich-text toolbar's text-color swatch used a native `<input type="color">`, which can't represent "unset" — so for text with no inline color it always painted a hard-coded `#000000`. That both looked like an explicit choice and didn't even match the real inherited color (the document `textColor`, default `#1a1a1a`). The swatch now shows the effective color the selection renders in (an explicit inline mark if present, otherwise the inherited document `textColor`), and a reset control appears only when an explicit inline color is set, clearing it back to inherited. (#373)
  - @templatical/renderer@0.16.1
  - @templatical/quality@0.16.1
  - @templatical/media-library@0.16.1

## 0.16.0

### Minor Changes

- 2805049: Add Spanish translations for the editor and media library.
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

- b8fe370: Add Catalan translations for the editor and media library.

### Patch Changes

- Updated dependencies [2805049]
- Updated dependencies [3a42ea8]
- Updated dependencies [e5156a5]
- Updated dependencies [d35d36e]
- Updated dependencies [b8fe370]
  - @templatical/media-library@0.16.0
  - @templatical/renderer@0.16.0
  - @templatical/quality@0.16.0

## 0.15.1

### Patch Changes

- 88c44ae: Fix: editor primary buttons no longer render with a transparent background in bundled/CDN builds (#357)

  `@templatical/media-library`'s shared `.tpl` form-element reset authored its button reset as a bare `.tpl button { background: none; border: none }` (specificity 0,1,1). Because `@templatical/editor` bundles these styles and shares the `.tpl` scope class, that reset out-specified the editor's single-class button utilities such as `.tpl:bg-[var(--tpl-primary)]` (0,1,0) — rendering the Insert/Update Link dialog's primary action button with a transparent background (invisible on light backgrounds) and stripping button borders. It surfaced in the CDN bundle and in any app that bundles the editor from source (e.g. the deployed playground); the npm `dist` was unaffected because it externalizes media-library. The reset is now `:where(.tpl) button` (specificity 0,0,1), matching the editor's own reset, so per-button utilities always win.

- 48cc7c0: Fix: clicking a link inside a rich-text block no longer opens it

  Clicking a link inside a Paragraph or Title block used to navigate to its `href` (typically opening a new tab) instead of letting you work with the block. Two paths were affected:

  - On the canvas (not editing), the link rendered as a plain `<a>` with no click guard — unlike Button/Menu/Image/Video/SocialIcons blocks, whose anchors carry a `@click.prevent`.
  - While editing, StarterKit bundles its own Link extension (registered with `openOnClick: true`), which was registered alongside — and overriding — the editor's `LinkExt` (`openOnClick: false`). Disabling StarterKit's bundled Link (`link: false`) — plus its bundled Underline in the paragraph editor, which already adds its own — removes those duplicate extensions and the "duplicate extension names" console warnings TipTap logged for them.

  A click on a rich-text link now selects the block on the canvas (double-click still opens the inline editor) and does nothing while editing; preview mode leaves links clickable. (#351)

- Updated dependencies [88c44ae]
- Updated dependencies [88c44ae]
  - @templatical/media-library@0.15.1
  - @templatical/renderer@0.15.1
  - @templatical/quality@0.15.1

## 0.15.0

### Minor Changes

- 7afeacb: Add type-ahead merge tag autocomplete to input and textarea fields

  Typing the syntax opener (e.g. `{{`) in any merge-tag-enabled input or textarea — button/image/video/menu links, image alt text, template settings, and custom-block text fields — now surfaces the same autocomplete popup as the rich-text editor. The popup, filtering, keyboard navigation (Arrow / Enter / Tab / Escape), and caret positioning are shared with the TipTap path, so behavior is identical across both surfaces. Controlled by the existing `mergeTags.autocomplete` flag (default on; auto-disabled when `tags` is empty or a custom syntax is used).

  `@templatical/types` gains `getSyntaxClosingChar()` alongside `getSyntaxTriggerChar()`.

### Patch Changes

- a48118b: Fix: show merge tag labels in Button, Menu, Video and Image block canvas display

  Merge-tag-enabled fields rendered directly on the canvas now show a tag's human-readable `label` (e.g. "Shipping Method") instead of the raw `{{shipping_method}}` token, matching the rich-text editor: button labels, menu item labels, and the Video URL / Image src placeholders shown when those fields are merge tags. Resolved tags carry a subtle dotted underline (in the current text color) so a dynamic value stays distinguishable from user-typed text on any background. Display-only — the raw token is unchanged in the stored value and MJML output. (#348)
  - @templatical/media-library@0.15.0
  - @templatical/quality@0.15.0
  - @templatical/renderer@0.15.0

## 0.14.0

### Minor Changes

- 12100c8: Add standalone logic tags — a control-flow feature separate from merge tags. Configure `logicTags.tags` (standalone tokens like `{% else %}`) and `logicTags.pairs` (open/close constructs like `{% if %}` … `{% endif %}`), or supply `logicTags.onRequest` to plug in your own picker (mirrors `mergeTags.onRequest`; precedence: onRequest → built-in picker). A dedicated "Insert logic" affordance appears in rich-text blocks **and** in merge-tag-enabled plain fields (button text, URLs, alt text). Standalone tags insert at the cursor; pairs wrap the current selection (or drop with the caret between them). The built-in picker is a single searchable list grouped by `group` — each group holds both its standalone tags and its open/close pairs, with keyword badges (one per tag, two per pair). Typed and pasted logic tags are still highlighted automatically, independent of this config. New exported types: `LogicTagsConfig`, `LogicTag`, `LogicPair`.
- 718d781: Add an optional outer frame to section blocks (`section.wrapper`) — a full-width band with its own background, padding, and corner radius that frames the section, rendered as an `mj-wrapper` around the section's `mj-section`. This makes the common "white card on a colored band" layout possible without nesting sections (which MJML forbids). Enable it from the section toolbar's Wrapper panel, or set `createSectionBlock({ wrapper: { backgroundColor, padding, borderRadius } })`; omit it and existing templates are unchanged. (#312)

### Patch Changes

- a476576: Fix the editor allowing a section to be dropped into another section's column (dragged from the sidebar palette) and then silently losing it on export. MJML cannot nest `mj-section` inside `mj-column`, so `renderToMjml()` / `editor.toMjml()` dropped the nested section and all of its content. Dragging a section into a column is now rejected up front, and the core `addBlock` / `moveBlock` APIs refuse to nest a section into a column, so the invalid state can no longer be created. (#292)
- 710c9be: Add an optional `borderRadius` (px) to section blocks. Set it from the section toolbar or via `createSectionBlock({ borderRadius })`; the renderer emits it as `border-radius` on the `mj-section`, so a section with a background color reads as a rounded card on a contrasting background. Omitted or `0` keeps square corners, so existing templates are unchanged. First step toward the framed "card on colored background" pattern. (#312)
- Updated dependencies [710c9be]
- Updated dependencies [718d781]
  - @templatical/renderer@0.14.0
  - @templatical/media-library@0.14.0
  - @templatical/quality@0.14.0

## 0.13.0

### Minor Changes

- 7ad4adc: Add drag-and-drop image upload (#229). Drag an image file from your computer onto an image block (empty or filled to replace), the sidebar image field, or a custom block's image field to set it — the editor forwards the dropped `File` to your `onRequestMedia` handler via the new optional `MediaRequestContext.files`, exactly like the Browse Media path (upload it and return the URL). In Cloud editors the dropped file is uploaded to your media library automatically. A file dropped anywhere else on the editor is ignored instead of navigating the browser away.

### Patch Changes

- Updated dependencies [7ad4adc]
  - @templatical/media-library@0.13.0
  - @templatical/renderer@0.13.0
  - @templatical/quality@0.13.0

## 0.12.1

### Patch Changes

- 643d05e: Fix block/section background color incorrectly showing `#ffffff` when no color is set. An unset color now reads as "Not set" (a slashed swatch) instead of a fake white, and picking a color equal to the default — e.g. white on a transparent background — now persists and renders correctly instead of being silently dropped. A clear (×) button resets a color back to unset. (#282)
  - @templatical/renderer@0.12.1
  - @templatical/quality@0.12.1
  - @templatical/media-library@0.12.1

## 0.12.0

### Minor Changes

- 7b76e46: Add a `width` option to button blocks: buttons can be set to a fixed pixel width or stretched to full width (`'full'`), independently of their label, instead of always shrinking to fit their content. Omitting `width` keeps the previous content-sized behavior, so existing templates are unaffected (#260).
- c865348: Allow entering a custom image width. The image width control now has a "Custom" option alongside the existing presets (Full width / 300 / 400 / 500) that reveals a pixel input, so images can be sized to any width instead of only the nearest preset (#259).
- a209073: Add website option to social icons

### Patch Changes

- 16d2c46: Fix the button settings panel laying out the Background and Text Color pickers side by side in a two-column grid too narrow to hold each picker's swatch + hex input, clipping the hex field. The two color fields now stack vertically (full width), matching the rest of the panel.
- 67f44fb: Centralize social-icon glyph data (SVG path + brand color) into a single `SOCIAL_ICON_GLYPHS` map in `@templatical/types`, shared by the editor's inline-SVG renderer and the renderer's PNG rasterizer (which previously each kept their own copy). Adding a platform to the `SocialPlatform` union is now a compile error until its glyph exists, so the editor and renderer can no longer drift out of sync. Social platform dropdown labels now resolve through i18n (`social.platforms`) instead of a hardcoded English name.
- 9a1912f: Prevent palette block from disappearing during drag and drop
- Updated dependencies [7b76e46]
- Updated dependencies [67f44fb]
  - @templatical/renderer@0.12.0
  - @templatical/media-library@0.12.0
  - @templatical/quality@0.12.0

## 0.11.1

### Patch Changes

- 130f8f7: Add a `smallScreenNotice` option (default `true`): on viewports narrower than ~768px the editor now shows a "use a larger screen" notice instead of a cramped, unusable drag-and-drop layout. The palette, canvas, and properties panel can't lay out on a phone and touch dragging is impractical, so this is the honest fallback. Opt out with `smallScreenNotice: false` to render the editor at any width if you handle small screens yourself. Applies to both the OSS and cloud editors (#235).
  - @templatical/renderer@0.11.1
  - @templatical/quality@0.11.1
  - @templatical/media-library@0.11.1

## 0.11.0

### Minor Changes

- c038853: Add a `paletteBlocks` config option to reorder and filter the block palette (#232)

  `init({ paletteBlocks: [...] })` now accepts an allowlist that controls which block types appear in the sidebar palette and in what order. Only the listed types are shown, in the given order — unlisted built-ins (e.g. `video`, `table`) are hidden. Reference built-ins by their bare type (`"image"`) and custom blocks by their `custom:`-prefixed type (`"custom:qrcode"`), so the two can be interleaved freely. Unknown entries (a typo, an unregistered custom block) are logged with a warning and skipped. Filtering the palette never affects rendering — existing content that uses a hidden block type still renders correctly. Omit `paletteBlocks` for the full default palette.

### Patch Changes

- d24805f: Fix the global email background being hidden in the editor when a section has its own background. The background now renders in the gutters around the centered content, matching how it appears when the email is sent (#230).
- 70586b3: Fix the editor clipping its own content on short viewports. The block-types palette is now a scroll region, and the editor's `min-height` floor was lowered so it fills short containers instead of overflowing them — restoring access to the bottom of the palette, the footer, and the config panel's lower controls (#231).
  - @templatical/renderer@0.11.0
  - @templatical/quality@0.11.0
  - @templatical/media-library@0.11.0

## 0.10.4

### Patch Changes

- 8fb5df9: Fix the inline "Browse media" button not inserting an image when the image is nested inside a section (#219)

  `SectionBlock` rendered each nested child block with only a `@fetch-data` listener, whereas `Canvas` (top-level blocks) also forwards `@update`. `ImageBlock` signals a media pick by emitting `update` and holds no editor reference of its own, so an image _inside a section_ emitted into the void and the picked media never landed. The content-sidebar path was unaffected because it updates the selected block by id, independent of nesting. `SectionBlock` now forwards the child's `@update` to `editor.updateBlock`, matching `Canvas`.
  - @templatical/renderer@0.10.4
  - @templatical/quality@0.10.4
  - @templatical/media-library@0.10.4

## 0.10.3

### Patch Changes

- e5908e8: Make the editor and standalone media library independent of the host page's `html { font-size }` (#209).

  The UI's length scale (spacing, font sizes, border radii) is now anchored to a new `--tpl-user-base-size` token that defaults to a fixed `16px`, instead of `rem`. A `rem` always resolves against the document root — even inside the editor's shadow root — so a consumer design system that set e.g. `html { font-size: 8px }` previously shrank the entire editor. It no longer does.

  Consumers on a normal 16px root see identical sizing. To scale the whole UI, set `--tpl-user-base-size` on the editor container (or any ancestor): a px value to enlarge/compact (`18px`, `14px`), or a `rem` value such as `2rem` to deliberately track a custom root font-size. Email content on the canvas is unaffected — it uses the pixel sizes stored on each block.

- Updated dependencies [e5908e8]
  - @templatical/media-library@0.10.3
  - @templatical/renderer@0.10.3
  - @templatical/quality@0.10.3

## 0.10.2

### Patch Changes

- 5676cb3: Fix `Converting circular structure to JSON` when exporting after a drag inside a section (#203)

  Dragging a block within a section column could leave a Sortable expando back-ref (`HTMLDivElement.SortableXXX → instance → el → div`) reachable from the editor's live content. The public `getContent()` serialized with a naked `JSON.stringify`, so it threw on that cycle and broke export until the section was removed.

  - `@templatical/types`: add the cycle-safe `safeClone()` helper (`WeakSet`-replacer JSON round-trip that drops self-referencing back-refs instead of throwing).
  - `@templatical/editor`: `init().getContent()` and `initCloud().getContent()` now clone via `safeClone()`; the pre-ready fallback also defaults to an empty template instead of throwing when no content was supplied.
  - `@templatical/core`: `history.cloneContent()` now reuses `safeClone()` (same behavior, deduplicated).
  - @templatical/media-library@0.10.2
  - @templatical/quality@0.10.2
  - @templatical/renderer@0.10.2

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

- 5a98533: Close meaningful test-coverage gaps and fix a BeeFree import bug
  - `@templatical/import-beefree`: stop emitting a redundant `font-weight: 400` span (now matches `@templatical/import-unlayer`).
  - `@templatical/editor`: export the merge-tag suggestion `render` factory so the popup lifecycle is unit-testable (behavior unchanged).
  - Added regression tests across editor, import, and media-library packages, and started measuring Vue SFCs in coverage.

- Updated dependencies [c7eb7ae]
- Updated dependencies [2ed1b80]
  - @templatical/renderer@0.10.1
  - @templatical/media-library@0.10.1
  - @templatical/quality@0.10.1

## 0.10.0

### Minor Changes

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

### Patch Changes

- f51fc5b: Add a single `lintTemplate(content, options?)` entry point that runs every linter — accessibility, structure, and links — and returns the merged issue list. Prefer it over calling `lintAccessibility` / `lintStructure` / `lintLinks` individually: new linter categories are picked up automatically by every consumer that funnels through it.

  The editor's live linter (`useTemplateLint`) now calls `lintTemplate` internally; behavior is unchanged. The individual linter exports remain available.

- Updated dependencies [2d9779b]
- Updated dependencies [ac9eab8]
- Updated dependencies [4309923]
- Updated dependencies [f51fc5b]
  - @templatical/renderer@0.10.0
  - @templatical/quality@0.10.0
  - @templatical/media-library@0.10.0

## 0.9.1

### Patch Changes

- 3c908d7: Fix theming of the built-in merge tag picker modal. The panel carries the `tpl` token class, which re-declares every design token with light-mode defaults, so without re-establishing the theme locally the picker ignored dark mode and the consumer `theme` config overrides. The panel now sets `data-tpl-theme` and applies the resolved theme styles — matching the pattern used by the other OSS panels (rich-text toolbar, link dialog) — so its surfaces, text, borders, and primary-accent highlight follow the editor theme correctly.
  - @templatical/renderer@0.9.1
  - @templatical/quality@0.9.1
  - @templatical/media-library@0.9.1

## 0.9.0

### Minor Changes

- 4dfe37e: Add a built-in merge tag picker modal. When `mergeTags.tags` is configured without `mergeTags.onRequest`, clicking "Insert merge tag" now opens a searchable, keyboard-navigable picker that lists every tag. The picker supports optional grouping (via a new `group` field on `MergeTag`) and per-tag helper text (via a new `description` field). `onRequest` continues to take precedence when set.

### Patch Changes

- @templatical/media-library@0.9.0
- @templatical/quality@0.9.0
- @templatical/renderer@0.9.0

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
  - @templatical/renderer@0.8.5
  - @templatical/quality@0.8.5
  - @templatical/media-library@0.8.5

## 0.8.4

### Patch Changes

- bfa416d: Fix input fields overflowing their container in the template settings panel and other sidebars (issue #115).

  Root cause: Tailwind preflight is disabled (intentional), so `box-sizing: border-box` was never applied to form elements. The hand-rolled `.tpl` reset block reset `font-family` and button chrome but not `box-sizing`. With `tpl:w-full` (`width: 100%`) plus a horizontal padding utility like `tpl:px-3.5` (28px total), inputs resolved to `content-box` and extended their padding beyond the parent — most visible in the 320px right sidebar.

  Fix: add `box-sizing: border-box` to the form-element reset in `packages/editor/src/styles/index.css`. Affects every `<input>`, `<select>`, `<textarea>`, and `<button>` under `.tpl`. Also resolves the social-toolbar slider/number-input misalignment reported in the same issue.

  Regression locked by `packages/editor/tests/formResetStyles.test.ts`.
  - @templatical/renderer@0.8.4
  - @templatical/quality@0.8.4
  - @templatical/media-library@0.8.4

## 0.8.3

### Patch Changes

- 5c56c19: Fix center alignment in Video and Image blocks (issue #111). When a fixed pixel width was set and alignment was set to "center", the editor preview rendered the block flush-left instead of centered.

  Root cause: the alignment styles mixed the CSS `margin` shorthand with the `marginLeft` longhand in the same Vue style object. Vue patched `margin: "0 auto"` first (expanding to all four longhands including `margin-left: auto`), then patched `marginLeft: undefined` which cleared `margin-left` back to `0`. Result: `margin-right: auto` only, which is left-alignment with extra space on the right.

  Fix: use only longhand `marginLeft` / `marginRight` properties — no shorthand. MJML export was unaffected (the renderer emits `align="center"` on `<mj-image>` directly); only the editor preview was broken.
  - @templatical/renderer@0.8.3
  - @templatical/quality@0.8.3
  - @templatical/media-library@0.8.3

## 0.8.2

### Patch Changes

- Updated dependencies [d835948]
  - @templatical/quality@0.8.2
  - @templatical/renderer@0.8.2
  - @templatical/media-library@0.8.2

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

- Updated dependencies [75bfd29]
  - @templatical/quality@0.8.1
  - @templatical/renderer@0.8.1
  - @templatical/media-library@0.8.1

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

- Updated dependencies [6705a64]
  - @templatical/quality@0.8.0
  - @templatical/renderer@0.8.0
  - @templatical/media-library@0.8.0

## 0.7.3

### Patch Changes

- 507c5be: Batch of bug fixes hardening editor correctness and security:
  - **Link dialog rejects dangerous URL schemes.** `javascript:`, `data:`, `vbscript:`, `file:` (plus case-bypasses like `JaVaScRiPt:` and whitespace-padded variants) are now dropped at link-insert time. Safe schemes (`http`, `https`, `mailto`, `tel`, `ftp`, `ftps`, `sms`, `xmpp`, `cid`) and `#` anchors still pass through.
  - **`v-html` content sanitized before render.** `ParagraphBlock` and `TitleBlock` now scrub `<script>`/`<style>`/`<iframe>`/`on*` event handlers and unsafe `href` / `src` schemes from `block.content` before binding it to `v-html`. Closes the XSS path where a malicious or compromised template JSON could execute code on canvas load. TipTap-authored content (the common case) is unaffected.
  - **Block duplication regenerates nested IDs.** Cloning a `table`, `social`, or `menu` block previously reused identical `rows[].id` / `cells[].id` / `icons[].id` / `items[].id` from the source, violating the unique-id invariant.
  - **Removing a section clears descendant selection.** Previously, deleting an ancestor with a child selected left `selectedBlockId` dangling on the now-orphan id. The full subtree is walked on remove and selection is cleared if any descendant id matches.
  - **`addBlock` / `moveBlock` validate `columnIndex` against the section layout.** Passing `columnIndex: 5` on a `"2"`-layout section no longer creates phantom columns persisted into JSON; out-of-range indices are rejected and `moveBlock` leaves the source intact.
  - **Media-picker callers guard against post-unmount writes.** `ImageBlock`, `ImageToolbar`, `VideoToolbar`, and the custom-block `ImageField` now check an alive flag after `await onRequestMedia()`. Closing the editor mid-pick no longer triggers zombie `emit("update")` / pulse-ref writes on a torn-down component.
  - **Keyboard shortcuts scoped to the active editor when two are mounted.** Each `useEditorCore` instance previously installed its own `document` keydown listener, so a single `Cmd+Z` fired both editors' undo handlers. The new `activeEditorTracker` routes shortcuts to the editor the user most recently interacted with (single-editor pages keep the original always-active behavior).
  - **`MergeTagSuggestion` cancels its pending `requestAnimationFrame` on exit.** The reposition-after-paint frame previously ran after the popup tore down, pinning the Vue app and DOM nodes for one frame.
  - **`useMergeTagField.insertMergeTag` no longer emits after the host component unmounts.** A scope-dispose flag now gates the post-`await requestMergeTag()` writes (emit + `isEditing` + `nextTick`).
  - **`useFonts.loadCustomFonts` no longer flips `isLoaded` after dispose.** The post-`Promise.allSettled` write is gated by the same scope-dispose flag.
  - @templatical/media-library@0.7.3
  - @templatical/renderer@0.7.3
  - @templatical/quality@0.7.3

## 0.7.2

### Patch Changes

- 5d1b0c5: Block clone now inserts directly after the source block (in the same section column when applicable) instead of appending to the end of the canvas. Action bar now follows the editor's UI theme — appears dark in editor dark mode instead of being forced light by the canvas-wrapper override. Canvas dark-mode preview refactored: filter moved from `.tpl-canvas-wrapper` onto a sibling bg layer + per-block `.tpl-block-content` wrapper, so block chrome (action bar, indicators) is never inside the filter region — no more counter-filter flicker when toggling dark preview. Fixes drag-inside-section in Chrome: all three `<VueDraggable>` instances (sidebar, canvas, section) now use `force-fallback` to bypass Chrome's silent failure to initiate native drag from a nested HTML5 Sortable AND to ensure consistent cross-list drag-over coordination (Sortable only binds native `dragover` in HTML5 mode, so mixing modes breaks cross-list drops). Fixes a `cyclic object value` error that broke clone/move after a within-section drag — `history.cloneContent` is now cycle-safe (drops back-refs instead of throwing) and `SectionBlock.setColumnBlocks` deep-clones each emitted block to strip any Sortable expando the drag handler might attach. Adds `findBlockLocation(blockId)` to `useEditor` (and the cloud variant) and an optional `findBlockLocation` option on `useBlockActions` to power the new "insert clone after source" behavior.
  - @templatical/media-library@0.7.2
  - @templatical/renderer@0.7.2
  - @templatical/quality@0.7.2

## 0.7.1

### Patch Changes

- 254a204: Render social icons as hosted PNGs instead of inline SVG data URIs so they display in Outlook desktop (the Word rendering engine has no SVG support and rejects base64 in `<img src>`). PNGs are shipped with the npm package and served via the version-pinned unpkg URL by default; override via the new `RenderOptions.socialIconsBaseUrl` to self-host. Replace the Style segmented control in the social icons sidebar with a native dropdown so the 5-option list no longer overflows the sidebar.
- Updated dependencies [254a204]
  - @templatical/renderer@0.7.1
  - @templatical/quality@0.7.1
  - @templatical/media-library@0.7.1

## 0.7.0

### Minor Changes

- 2832f5d: Mount the editor inside a Shadow DOM by default. `init({ container })` now resolve `shadowDom: true` when the option is omitted — host page stylesheets no longer cascade into editor elements (`p`, `h1`, `a`, `input`, etc.) via tag selectors, closing [issue #70](https://github.com/templatical/sdk/issues/70).

  **Behavior changes consumers may notice:**
  - External `document.querySelector("#editor .tpl-…")` queries no longer reach editor internals because the editor's DOM lives inside `container.shadowRoot`. Walk the shadow root explicitly (`container.shadowRoot.querySelector(...)`) or opt out with `shadowDom: false`.
  - Host stylesheets that intentionally styled editor elements via element selectors stop applying. The supported theming protocol is now the `--tpl-user-*` CSS custom property namespace — set `--tpl-user-primary`, `--tpl-user-radius-md`, etc. on the editor container (or any ancestor) and the override inherits across the shadow boundary. The existing `theme` config option still takes precedence and works unchanged.
  - Browser minimums in default mode bump to Firefox 101+ and Safari 16.4+ (required by the `adoptedStyleSheets` API). Chrome / Edge 80+ is unchanged. Pass `shadowDom: false` to keep the previous light-DOM mount with broader browser support.

  The `shadowDom: false` escape hatch remains supported.

### Patch Changes

- @templatical/renderer@0.7.0
- @templatical/quality@0.7.0
- @templatical/media-library@0.7.0

## 0.6.7

### Patch Changes

- 2afaea1: Simplify locale resolution in `@templatical/editor` and `@templatical/media-library` and align behavior between the two. Both packages now share the same canonicalization step (trim, treat `_` as `-`, lowercase) so locales like `pt_BR` are accepted alongside `pt-BR`. The editor's exact-then-base fallback logic is deduplicated behind a single helper used by `resolveLocale`, `isLocaleSupported`, and `isCloudLocaleSupported`. `@templatical/editor` now re-exports `getSupportedLocales`, `getSupportedCloudLocales`, `isLocaleSupported`, `isCloudLocaleSupported`, and `getBaseLocale` from its public entry point so consumers can drive their own locale pickers without reaching into the i18n subpath. No behavior change for any existing locale input; this is purely cleanup and a small API surface addition.
- Updated dependencies [2afaea1]
  - @templatical/media-library@0.6.7
  - @templatical/renderer@0.6.7
  - @templatical/quality@0.6.7

## 0.6.6

### Patch Changes

- 4bdf972: Fix Title block rendering as `<p>` inside the editor canvas. The exported MJML/HTML already used the correct `<h${level}>` tag, but the canvas wrapped TipTap's stored content in a plain `<div>` and left the outer `<p>` from the editor's paragraph node in place, so the editor preview diverged from the final email and consumer CSS rules targeting `p` could unintentionally style titles in the canvas. The non-editing branch of `TitleBlock` now renders `h1`–`h4` matching `block.level` and strips the single outer `<p>` wrapper using the same rule the renderer applies. No data migration is needed — existing templates already carry `level` and render correctly on reload. Consumers that previously overrode title styling via `.tpl-text-content p` selectors in the canvas should switch to heading selectors (`h1`–`h4`) to match the exported output.
  - @templatical/renderer@0.6.6
  - @templatical/quality@0.6.6
  - @templatical/media-library@0.6.6

## 0.6.5

### Patch Changes

- 9274721: Replace `vuedraggable` with `vue-draggable-plus`. The previous draggable library shipped a UMD-only bundle whose `define.amd` wrapper got inlined into our published editor chunks, causing `error TP1200 unsupported AMD define() dependency element form` for any Next.js 15+ consumer using Turbopack (the default). The new library ships proper ESM, so the published bundle no longer contains UMD/AMD wrappers and Turbopack builds succeed. No public API change.
  - @templatical/renderer@0.6.5
  - @templatical/quality@0.6.5
  - @templatical/media-library@0.6.5

## 0.6.4

### Patch Changes

- 3845ea9: Fix Webpack 5 production build failure on `@templatical/media-library` (issue #63). The dynamic `import()` for the cloud media browser was missing the `try/catch` wrapper that the other three optional peers (`pusher-js`, `@templatical/quality`, `@templatical/renderer`) already had. Without it, Webpack escalates "Module not found" from a warning to an error and breaks the consumer's production build. Wraps the import so OSS consumers (no cloud, no media-library installed) can build cleanly. Adds a regression test that builds the editor as a real Webpack 5 consumer would (`pnpm run test:webpack-consumer`, wired into CI). Vite, esbuild, and Rolldown were unaffected.
  - @templatical/renderer@0.6.4
  - @templatical/quality@0.6.4
  - @templatical/media-library@0.6.4

## 0.6.3

### Patch Changes

- ef598bd: Fix missing video block configuration panel. Selecting a video block in the canvas previously showed only the common spacing/background/display settings — there was no way to set the video URL, custom thumbnail, alt text, width, alignment, or open-in-new-tab from the sidebar. Adds a `VideoToolbar` matching the parity of `ImageToolbar`, including merge-tag-aware URL/thumbnail inputs and a media browser button when an `onRequestMedia` handler is configured.
  - @templatical/renderer@0.6.3
  - @templatical/quality@0.6.3
  - @templatical/media-library@0.6.3

## 0.6.2

### Patch Changes

- de4b0a3: Polish and general bug fixes
- Updated dependencies [de4b0a3]
  - @templatical/renderer@0.6.2
  - @templatical/media-library@0.6.2
  - @templatical/quality@0.6.2

## 0.6.1

### Patch Changes

- Updated dependencies [b79c7cd]
  - @templatical/quality@0.6.1
  - @templatical/renderer@0.6.1
  - @templatical/media-library@0.6.1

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
  - @templatical/quality@0.1.0
  - @templatical/renderer@1.0.0
  - @templatical/media-library@1.0.0

## 0.5.1

### Patch Changes

- 6a17329: Fix several merge-tag UX bugs:
  - **Insert button no longer renders without an `onRequest` callback.** When only static `mergeTags.tags` were configured, the "Insert merge tag" button still showed in the rich-text toolbar, `MergeTagInput`, and `MergeTagTextarea`, but clicking it silently no-oped (`requestMergeTag` returns null without `onRequestMergeTag`). Static-tags users discover tags via the autocomplete typing trigger; the button now only appears when `onRequest` is wired up. Renamed the underlying flag from `isEnabled` → `canRequestMergeTag` for clarity.
  - **Autocomplete popup positioning no longer breaks on consumer pages with transformed ancestors.** The popup used to mount inside `[data-tpl-theme]` (the editor wrapper) and rely on `position: fixed` resolving against the viewport. Any `transform` on a consumer-page ancestor (route transitions, reveal animations) makes that ancestor the containing block for fixed descendants — the popup landed off-screen instead of pinning to the caret. Popup now mounts to `document.body` and snapshots `--tpl-*` design tokens + typography from the editor's theme root inline so styling carries over without inheriting `.tpl` base rules.
  - **Popup rounded corners restored.** `MergeTagSuggestionList` was referencing the undefined `--tpl-radius-md` token; switched to `--tpl-radius`.

  Cleanup: leftover "placeholder" copy in editor and playground i18n strings (and corresponding docs in `apps/docs`) is updated to "merge tag" where it referred to the merge-tag concept rather than HTML input placeholder text.
  - @templatical/renderer@0.5.1
  - @templatical/media-library@0.5.1

## 0.5.0

### Patch Changes

- @templatical/renderer@1.0.0
- @templatical/media-library@1.0.0

## 0.4.0

### Minor Changes

- f5a94ab: Add new `@templatical/import-unlayer` package that converts Unlayer design JSON (the output of `editor.saveDesign(...)`) into Templatical's `TemplateContent` shape. Mirrors `@templatical/import-beefree`: maps `text`, `heading`, `image`, `button`, `divider`, `html`, `menu`, `social`, `video`; reports `timer` as html-fallback and `form` as skipped; flattens 4+ column rows; surfaces a per-content conversion report. MIT-licensed.

  The Unlayer migration guide (`/guide/migration-from-unlayer` and `/de/guide/migration-from-unlayer`) is rewritten around the importer. The playground replaces the BeeFree-only chooser button with a single "Import existing template" modal that exposes BeeFree and Unlayer as tabs. README, license FAQ, security policy, and contributing guide reflect the new package; cloud headless API reference adds the matching `templates/import/from-unlayer` route row.

### Patch Changes

- Updated dependencies [f5a94ab]
  - @templatical/renderer@1.0.0
  - @templatical/media-library@1.0.0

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

- Updated dependencies [b29848a]
  - @templatical/renderer@0.3.2
  - @templatical/media-library@0.3.2

## 0.3.1

### Patch Changes

- 6f343f8: Emit `dist/bundle-stats.json` during the editor build with gzipped totals for the initial static bundle and the lazy chunks. Powers the bundle-size pill on templatical.com — the marketing site fetches the file from unpkg at its own build time so the published number reflects what real consumers see (Vite/webpack/Rollup preserve dynamic-import boundaries) instead of a bundler-server-side overcount.

  File contract:

  ```json
  {
    "version": "x.y.z",
    "initialGzipBytes": 211686,
    "initialRawBytes": 717015,
    "initialFileCount": 30,
    "lazyGzipBytes": 250763,
    "lazyRawBytes": 876728,
    "lazyFileCount": 43,
    "generatedAt": "2026-05-02T12:48:23.883Z"
  }
  ```

  Implemented as a small Vite `closeBundle` plugin in `packages/editor/vite.config.ts` — walks the static-import graph from `templatical-editor.js`, gzips each chunk individually, and treats every other `.js` in `dist/` as lazy. `dist/cdn/` (the separate script-tag distribution) is excluded.
  - @templatical/renderer@0.3.1
  - @templatical/media-library@0.3.1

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
  - @templatical/renderer@1.0.0
  - @templatical/media-library@1.0.0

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

- Updated dependencies [e526711]
  - @templatical/media-library@0.2.1
  - @templatical/renderer@0.2.1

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
  - @templatical/renderer@0.2.0
  - @templatical/media-library@0.2.0

## 0.1.2

### Patch Changes

- 31a59c0: Fix editor interactivity broken in 0.1.1.

  In 0.1.1 we bundled Vue inline but left `@templatical/core` and `@templatical/types` as external dependencies. Because `@templatical/core` imports reactivity primitives from `@vue/reactivity` (the standalone package), and the editor bundle shipped Vue's full runtime (which contains its own copy of the reactivity system), consumers ended up with **two separate reactivity instances at runtime** — each with its own dep-tracking `WeakMap`. Refs created by `@templatical/core`'s `useEditor` were never tracked by the editor's render functions, so clicks, drags, and every state mutation silently no-op'd: the editor rendered initial chrome but ignored all user input.

  This release bundles `@templatical/core`, `@templatical/types`, and all transitive Vue libraries (`@vueuse/core`, `vuedraggable`, `@tiptap/*`, `@lucide/vue`) **inline** into the editor's npm entry, with `vue` and `@vue/reactivity` deduped to a single instance via Vite's `resolve.dedupe`. The editor is now a truly self-contained drop-in:
  - Consumer install drops from 149 → 71 packages (no `vue`, no `@vue/*`, no `@tiptap/*`, no `@templatical/core`/`types` in `node_modules`).
  - Zero peer warnings on `npm install @templatical/editor` for any framework (React, Svelte, Angular, vanilla, Vue).
  - Interactivity works in every consumer setup verified — including a React app with `<div id="editor" />` rendered as a JSX child inside the React tree.

  The only externals that remain are the optional cloud/feature peers a consumer explicitly opts into: `@templatical/media-library`, `@templatical/renderer`, `pusher-js`.

  **Note for SDK contributors:** when adding a new runtime dependency to the editor that uses Vue's reactivity (or imports from `@vue/reactivity` directly), it MUST be bundled inline (i.e. listed in `devDependencies`, not `dependencies`, and not in `rolldownOptions.external`). Adding such a dep as a runtime/peer dep reintroduces the duplicate-reactivity bug.
  - @templatical/renderer@0.1.2
  - @templatical/media-library@0.1.2

## 0.1.1

### Patch Changes

- bdb338b: Fix consumer install/bundle of `@templatical/editor`.
  - **`@templatical/editor`/style.css export** — CSS now emits as `dist/style.css` so the `./style.css` subpath export resolves. Previously emitted as `dist/templatical-editor.css`, causing 404s for `import '@templatical/editor/style.css'` and breaking sandbox bundlers (bundlephobia, bundlejs).
  - **`@templatical/editor` peer deps** — `vue` and `tailwindcss` removed from `peerDependencies`. Vue is now bundled into the npm entry; Tailwind is build-time only (CSS already compiled). `npm install @templatical/editor` is now a complete install for any consumer (React, Svelte, Angular, vanilla, Vue) with no peer warnings. **Note for Vue app consumers:** Vue is now isolated inside the editor (Stripe-Elements pattern). Your Vue tree is unaffected, but Vue is shipped twice (~80KB gz duplicated).
  - **`@templatical/core`/cloud pusher-js** — clearer error when cloud features are used without the `pusher-js` optional peer installed.

- Updated dependencies [bdb338b]
  - @templatical/core@0.1.1
  - @templatical/media-library@0.1.1
  - @templatical/types@0.1.1
  - @templatical/renderer@0.1.1

## 0.1.0

### Minor Changes

- 180d247: Initial production release

### Patch Changes

- @templatical/types@0.1.0
- @templatical/core@0.1.0
- @templatical/renderer@0.1.0
- @templatical/media-library@0.1.0

## 0.0.6

### Patch Changes

- 41c11bb: Dependency update
  - @templatical/types@0.0.6
  - @templatical/core@0.0.6
  - @templatical/renderer@0.0.6
  - @templatical/media-library@0.0.6

## 0.0.5

### Patch Changes

- a32206e: Polish and component extraction
  - @templatical/types@0.0.5
  - @templatical/core@0.0.5
  - @templatical/renderer@0.0.5
  - @templatical/media-library@0.0.5

## 0.0.4

### Patch Changes

- 6f234f4: Fix CDN version of Editor + Style and animation fixes
- Updated dependencies [6f234f4]
  - @templatical/media-library@0.0.4
  - @templatical/types@0.0.4
  - @templatical/core@0.0.4
  - @templatical/renderer@0.0.4

## 0.0.3

### Patch Changes

- ce3297e: Test coverage and Media Library CDN build
- Updated dependencies [ce3297e]
  - @templatical/media-library@0.0.3
  - @templatical/types@0.0.3
  - @templatical/core@0.0.3
  - @templatical/renderer@0.0.3

## 0.0.2

### Patch Changes

- c1de323: Include CDN build (ES module with code-split chunks) in the editor package at dist/cdn/. Drop IIFE build in favor of ES-only output for smaller initial load. Add pusher-js as a dependency in core for typecheck support.
- c1de323: Countdown block for cloud editor
- Updated dependencies [c1de323]
- Updated dependencies [c1de323]
  - @templatical/core@0.0.2
  - @templatical/media-library@0.0.2
  - @templatical/renderer@0.0.2
  - @templatical/types@0.0.2
