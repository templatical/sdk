# @templatical/ai-kit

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

  - `EDITOR_VERSION` (`@templatical/template-tools/live`) is typed `string` instead of the literal of the current version. The value is unchanged. Code that assigned it to a literal type annotates `string` instead.
  - `editingInstructions` and `rewriteInstructions` (`@templatical/ai-kit/server`) and `AI_TEMPLATE_CHANGED_MESSAGE` (`@templatical/ai-kit/client`) are typed `string` instead of their text as a literal type. `FIX_RULE_GUIDANCE` keeps its rule-id keys; each value is typed `string`. The text is unchanged.
  - `CANIEMAIL_DATA_DATE` is removed from `@templatical/quality`, with no replacement. Callers that showed the compatibility data's date keep their own copy of it.

  A wording change in a prompt, a data refresh or a release no longer changes these packages' public types.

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

  The server kit doesn't mount routes, set CORS or build `done` events, so every backend makes these changes, kit or not. There is no fallback for the old header, route or done shape: deploy the editor and the backend together.

  - Session header: `X-Templatical-Session` → `Templatical-Session`. `readAiRequest` reads the new header; rename it in any CORS allow-list and in code that reads it directly.
  - Translate route: `POST /templates/{template}/translate` → `POST /templates/{template}/ai/translate`. Mount the translate handler at the new path, with the same template authorization.
  - New `AiWireErrorCode` (`keyof typeof AI_ERROR_STATUS`, every code the wire answers with), exported from `@templatical/ai-kit/client`, `/server` and `/testing` with `AI_ERROR_STATUS`. `AiErrorEvent.code` is `AiWireErrorCode | (string & {})`: a backend's own code still passes through. `AiErrorCode` (the seven codes a provider rejects with, from `@templatical/types`) is unchanged and still keys `AI_ERROR_MESSAGES`.
  - `AI_ERROR_STATUS`: `Readonly<Record<string, number>>` → an object keyed by `AiWireErrorCode`. Indexing it with a plain `string` no longer compiles: guard it with an own-property check, `(code: string): code is AiWireErrorCode => Object.hasOwn(AI_ERROR_STATUS, code)`, and keep a fallback status for a backend's own codes (`in` also matches inherited names such as `toString`).
  - Done events require `kind`: `{ type: "done", messageId }` → `{ type: "done", kind: "turn", messageId }`; `{ type: "done", html }` → `{ type: "done", kind: "rewrite", html }`; `{ type: "done", alt }` → `{ type: "done", kind: "alt", alt }`. Add `kind` to every `done` event the backend writes; `aiEventStream` sends events as given.
  - `AI_FIXABLE_RULES` and `AI_ALT_TEXT_RULES`: readonly string-literal tuples → `readonly string[]`.

- 2edc56a: Breaking changes:

  - Backends must stamp `schemaVersion` on every `OperationBatch` they create and echo it unchanged on every `RevisionedBatch` they broadcast or serve for catch-up. The stamp is the schema version of the batch's payloads; use `CURRENT_SCHEMA_VERSION` for content written with this SDK.
    - During a rolling deploy, editors before 1.0 send no `schemaVersion` and send `origin` only as `"ai"`. Until every editor runs 1.0, read them as `body.schemaVersion ?? 0` and `body.origin ?? "edit"`, then refuse batches missing either field. Pass a present `schemaVersion` on as it arrives: `applyOperations` refuses one that isn't an integer from 0 to `CURRENT_SCHEMA_VERSION`. 1.0 editors always send both. Don't pass a missing `schemaVersion` on: `applyOperations` reads an absent or `undefined` `schemaVersion` as the current version, so an older editor's patch would skip the version check. At version 0, an older editor's patch to a table, to a section's `hero` or to a countdown's `backgroundColor`, and its language paths through a wrapper's `children`, are still refused, so deploy the editors together with the backend.
  - Backends must set `origin` to `edit`, `undo`, `redo`, `ai`, or `migration` on their own batches and echo the incoming `origin` on revisioned batches.
  - Backends must pass the incoming batch's `schemaVersion` to `applyOperations(content, ops, { schemaVersion })` so older payloads migrate and unsupported batches are refused. A 0.x call such as `applyOperations(content, ops, { locks, session })` still typechecks; without `schemaVersion` the batch is read as current.
  - `applyOperations` and `invertOperations` now migrate an older or unversioned document before use. `applyOperations` returns content stamped with `CURRENT_SCHEMA_VERSION`. `invertOperations` returns an `Operation[]`; an inverse `setContent` in it carries a `schemaVersion` only when the original `setContent` did. An older `setContent` snapshot is migrated even in a current batch. There is no replacement and no opt-out: a caller that stores `applyOperations`' result stores the `CURRENT_SCHEMA_VERSION` stamp with it, and passes the batch's `schemaVersion` so an older batch is read at its own version.
  - An older batch's partial patch to a block type a migration changed, or its `removeLocale` guard over such a block, is refused with `schema_version_unsupported`. Rebuild the edit or guard from current content and resend it with `schemaVersion: CURRENT_SCHEMA_VERSION`.
  - An unversioned document whose `blocks` is not an array is now refused with `invalid_template`; pass an array, using `blocks: []` for an empty document.

### Minor Changes

- 2edc56a: Table cells can span columns. `TableCell.colSpan` (an integer from 2 to 1000; absent means 1) renders as `colspan` on the cell's `<td>` or `<th>`, and the cells it covers are left out of the row, as in HTML. `@templatical/types` adds `tableColumnCount(block)` (the widest row, counting spans) and `MAX_TABLE_COL_SPAN`; the first-party helpers `cellColSpan(cell)`, `rowSpanTotal(cells)` and `parseHtmlSpan(value)` are on `@templatical/types/internal`, which isn't covered by semver.

  `changeTableSpan(block, rowId, cellId, change, defaultLocale)` merges or splits a cell in every language at once, and `canMergeTableCell` and `canSplitTableCell` (on `@templatical/types/internal`) check whether it can: a cell's `colSpan` is shared structure that a language layer can't override, and merging joins each language's own text. `@templatical/core`'s `useEditor` adds `changeTableSpan(blockId, rowId, cellId, change)`, one undo step, which works from any language view enabled for authoring; a non-default version absent from `localization.locales` is read-only and refuses it. A merge is refused past 1000 columns, and the merged translation is out of date when either cell's was out of date. Otherwise, when either cell showed its untranslated, non-blank default, it is out of date if it differs from the merged default and untranslated if it equals it.

  In the editor, the cell toolbar has **Merge with next cell** and **Split cell**, and the properties panel's column count and its add and remove buttons count spans: removing the last column narrows a cell that spans into it.

  A new structure rule, `structure.table-row-span-mismatch` (warning), reports a row whose cells span fewer columns than the table's widest row. The MJML importer keeps a cell's `colspan` and drops a `rowspan` other than 1, marking the table `approximated`. The template schema (`template-tools` and `ai-kit` copies) gains `colSpan`.

- 2edc56a: `@templatical/ai-kit/server` exports `AiFixRuleId`, the rule ids `FIX_RULE_GUIDANCE` has guidance for. `@templatical/ai-kit/testing` exports `AiEvalTemplate`, the names of the templates in `AI_EVAL_TEMPLATES` that an edit or fix case in `AiEvalCase` starts from. Both were already part of public signatures but couldn't be imported by name.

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

### Minor Changes

- c43b9f9: Breaking changes:

  - `updateBlock` and `updateSettings` take a new optional `expectNoPrune` boolean, and every update inverse from `invertOperations` now carries `expectNoPrune: true`, so collaboration undo and redo batches send it. With `true`, the engine refuses the update (`precondition_failed`) when it would drop a language's `text` or `set` entry that resolves now. A backend that applies batches with `applyOperations` from this version gets the check without changes. A backend with its own engine must implement it: refuse the update when an entry its locale pruning removes resolved before the update.
  - Element ids containing `.` or `/` (menu items, social icons, table rows and cells) are refused wherever an operation writes one. An id a block already held is no longer exempt, so `updateBlock` on such a block and a `setContent` that keeps one now fail with `invalid_operation`. Rename such ids before loading a template saved with them, keeping each new id unique within its list (for example `.` and `/` to `-`, or another name when that id is taken), and rename the language paths that name them in each `l10n` layer the same way (`items.a/b.text` becomes `items.a-b.text`), or the next update prunes those translations. `validateTemplate` and `elementIdIssues` list them. `deleteBlock` still removes such a block.

  Fixes:

  - Undoing an item add, such as a new menu item, no longer deletes a translation or language override another session wrote for that item afterwards. The undo is refused and skipped with the usual notice.
  - The `@templatical/ai-kit` operations guide (the editing prompt) covers `expectNoPrune` and the refusal of element ids containing `.` or `/`.

### Patch Changes

- Updated dependencies [d59a757]
- Updated dependencies [c43b9f9]
  - @templatical/types@0.65.0

## 0.64.2

### Patch Changes

- @templatical/types@0.64.2

## 0.64.1

### Patch Changes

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

- 5bc6b4a: A countdown's `targetDate` is now read as wall-clock time in its `timezone` everywhere. The type documents it as `YYYY-MM-DDTHH:mm` read in `timezone`, which is the value the editor's date field writes. Three places changed:

  - The canvas preview and the alt text read that value in the block's timezone. They used to read it in the browser's timezone, so an author outside that zone saw a shifted countdown and alt text.
  - A `targetDate` that carries `Z` or an offset is read as that instant.
  - The date field shows a `targetDate` with `Z` or an offset as wall time in the block's timezone. Before, the field rendered empty.

  Two new `@templatical/types` exports cover this: `countdownTargetTime(block)` returns the instant in epoch milliseconds, or `null`, and `countdownWallTime(block)` returns the `YYYY-MM-DDTHH:mm` value, or `""`. The docs and the agent skill no longer write `targetDate` with an offset.

- Updated dependencies [5bc6b4a]
  - @templatical/types@0.63.1

## 0.63.0

### Patch Changes

- 08a36b4: Countdown blocks work with `init({ countdown: { imageUrl } })`: the provider makes the block insertable, previews its image on the canvas, and supplies the image URL for local MJML and HTML exports. Headless callers can use `renderCountdownImage` to render the same localized image markup.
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

### Patch Changes

- @templatical/types@0.58.0

## 0.57.2

### Patch Changes

- Updated dependencies [27eb4be]
  - @templatical/types@0.57.2

## 0.57.1

### Patch Changes

- 818714d: The shipped eval set's domain-mismatch case checks link text with `>[^<>]*(?:www\.|://)` instead of `>(?:[^<]*)(?:www\.|://)`. It matches the same text, and checking a turn whose output holds a long run of `>` no longer takes quadratic time.
- Updated dependencies [36bc74f]
- Updated dependencies [c05e2a8]
  - @templatical/types@0.57.1

## 0.57.0

### Minor Changes

- cfaff50: Breaking changes:

  - Editing sessions refuse a locale layer (in `addBlock`, `setContent` or `updateBlockLocale`) that sets a block's `type` or changes its `customType`, including when `setDefaultLocale` promotes the layer and `removeLocale` removes the old default in the same batch. A block's type and custom schema are the same in every language: to use another type, `deleteBlock` the block and `addBlock` one of the new type, then translate its fields in that block's layer.
  - A locale layer's `set.children` may keep a `custom`, `slot`, or `wrapper` block only when the base content already has a block with the same `id` and `type`, and a `custom` block also keeps its `customType`; it cannot introduce one. To localize such a block, put it in the base content first with the same `id`, `type` and `customType` (outside the session, or with `addBlock` when its type isn't in `forbiddenBlockTypes`), then change its translatable fields in the layer.
  - A block in a locale layer's `set.children` keeps the type of the block with the same `id` in the content; a German child can't turn a base paragraph into a title. For a title in one language only, put a title with an `id` the base content doesn't use in that locale's `set.children`.
  - A template whose `settings.locales` isn't a list of strings is refused. Send `settings.locales` as an array of locale tags, or omit it.
  - A malformed locale layer is refused as invalid: a block or settings layer that isn't an object, or one whose `set` or `text` isn't an object. Send `{ set?: {…}, text?: {…} }` objects, or omit the layer.
  - When the content already holds a layer breaking these rules, a batch that leaves that layer in place is refused, even if it doesn't touch that block. Delete the block that holds the layer, or replace the affected content with `setContent`. A malformed layer is refused even then, and a running session can't repair it: fix or remove the layer outside the session, then call `createEditingSession` again with the repaired content.

  These rules apply to locale layers only. `setContent` can still change an existing block's base type under the same `id`, for example from paragraph to title.

- a2f3ed8: Breaking changes:

  - `addBlock` no longer accepts a wrapper with a `{ sectionId, column }` parent. Add wrappers at the top level with `parent: null`.
  - `moveBlock` no longer accepts a wrapper with a `{ sectionId, column }` parent. Move wrappers to the top level with `parent: null`.
  - A malformed `moveBlock.expect.parent` is refused as `invalid_operation` at the shape check instead of failing as `precondition_failed`. Send `null`, `{ sectionId, column }` or `{ wrapperId }`.
  - `addBlock`, `moveBlock` and `updateBlock` refuse a section with `section.wrapper` inside a layout wrapper. Keep the section at the top level or remove its own wrapper before placing it inside one. `validateLayout` rejects the same nesting.

  Operations can address wrapper children with `{ wrapperId }` while existing section-column addresses keep their wire shape. The engine, inverses, collaboration diffs, AI feedback and CLI apply wrapper-child edits with placement, lock and hidden-slot checks.

### Patch Changes

- e614847: An editing session checks locale layers in time proportional to the template size. Each locale is resolved only for the blocks that carry its layer, so a template with thousands of locales no longer makes every batch resolve the whole template once per locale.
- c17eaf5: `translateFields` sends the model short field aliases

  The model now sees each field as `f1`, `f2`, … instead of its long id, which shortens its answer. The returned `TranslationResult` still carries the real field ids in request order; the `TranslationRequest` and `TranslationResult` contract and the HTTP wire are unchanged.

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

- 9151730: Built-in merge-tag scanning, merge-tag span handling, and CSS rule parsing complete in linear time on malformed template input. Pixel value parsers reject long invalid whitespace suffixes without super-linear backtracking.
  The types package exports `scanSyntaxMatches`, `scanCombinedSyntaxMatches`, and `SyntaxMatch`.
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

- cef9348: Translation over your own backend

  Breaking changes:

  - TypeScript producers must set the now required `AiRequestBase.locale` and `AiRewriteRequest.locale` to the active language, or `null` in the default view, and `CollaborationRemoteChange.locale` to the first locale operation's language in a batch, excluding `setDefaultLocale`, or `null` when there is none. Code that builds these objects must set them even without localization enabled.

  Otherwise existing templates need no migration. Keep every `@templatical/*` package on the same version.

  - `createHttpTranslationProvider` and the `translate` wire route (`POST /templates/{template}/translate`), with `readTranslationRequest`, `translateFields`, `createMockTranslationProvider` and `runTranslationConformance`.
  - `translateFields` requires every requested field id once with its placeholders intact, makes one repair attempt for failed fields and returns the fields that pass.
  - AI requests and prompts carry the active language as `locale`, and `checkRewrite` requires the input's exact merge- and logic-tag multiset.

  See [Translation](https://docs.templatical.com/backend/translation).

### Patch Changes

- Updated dependencies [cef9348]
  - @templatical/types@0.53.0

## 0.52.1

### Patch Changes

- Updated dependencies [2da7d6a]
  - @templatical/types@0.52.1

## 0.52.0

### Patch Changes

- Updated dependencies [9881028]
- Updated dependencies [72d142d]
  - @templatical/types@0.52.0

## 0.51.1

### Patch Changes

- @templatical/types@0.51.1

## 0.51.0

### Minor Changes

- 2162c87: First-party model adapters

  - `@templatical/ai-kit/adapters/anthropic`, `/adapters/openai` and `/adapters/vercel` export `createAnthropicAdapter`, `createOpenAiAdapter` (Chat Completions) and `createVercelAdapter`, each an `AiModelAdapter`. You pass the client (`new Anthropic()`, `new OpenAI()`, `new AzureOpenAI()`) or the AI SDK model. `@anthropic-ai/sdk`, `openai` and `ai` are optional peers.
  - All three take image Blobs, PDF Blobs and image URLs. A 429 rejects with `ThrottledError`, a refusal with `ai_provider_error`, and a tool call cut off at the token limit with `ai_output_invalid`. The Anthropic adapter caches the system prompt by default (`cache: false` turns it off).
  - `AiModelPart` gains `{ type: "state", state }`, and the assistant `AiModelMessage` gains `state`: an adapter's own record of a step, such as the model's thinking, which `runEditingTurn` hands back on the next step.
  - `AiUsage` gains `cacheReadInputTokens` and `cacheWriteInputTokens`. `inputTokens` counts only the uncached input.

### Patch Changes

- @templatical/types@0.51.0

## 0.50.0

### Minor Changes

- 61518b7: New package `@templatical/ai-kit`, MIT and with no LLM SDK dependency: the editor's AI over your own backend.

  - **Client:** `createHttpAiProvider`, an `AiProvider` over a documented REST and SSE wire. A chat message with attachments goes as multipart, with one `attachment` part per file.
  - **Server kit:** `readAiRequest`, the prompts, the `apply_operations` tool (`applyOperationsTool`), `runEditingTurn`, `aiEventStream` for any Fetch API server, error responses, and the output checks `checkRewrite` and `checkAltText`.
  - **Test kit:** `runAiProviderConformance` and `runAiWireConformance`; `createMockAiProvider` with recorded streams (`AI_RECORDINGS`); and an eval set of edit, fix and alt-text cases, run with `runAiEvalSet`, `evalTurnWith` and `evalAltTextWith`. The eval fixtures ship in `eval/`.

### Patch Changes

- Updated dependencies [61518b7]
- Updated dependencies [3af9072]
  - @templatical/types@0.50.0
