# Providers

**Consulted by:** [integrate.md](integrate.md)
**Detail:** [docs.md](docs.md) starts with the reference page matching the provider, then follows its required setup and contract links

Optional config keys, each a plain object of methods: `templates`,
`versionHistory`, `comments`, `savedBlocks`, `media`, `testEmail`, `render`,
`collaboration`, `ai`, `translation`, `countdown`. Most keys stand alone; `collaboration` requires `templates`. A feature is absent until its key
is passed, not merely disabled: no half-rendered panel, no dead button.

`header`: Host-owned actions and centre-toggle opt-outs; fetch `api/editor#header-actions` through [docs.md](docs.md).
- Create the actions element with `document.createElement` outside a framework-reconciled child tree; the editor moves it.
- Style `[data-tpl-compact="true"]` in CSS so the editor can measure its full width synchronously.
- Portal menus to `document.body` or position them absolutely inside the actions element.

**On the storage providers (`templates`, `versionHistory`, `comments`,
`savedBlocks`, `media`) every mutation is `false | fn`, and it's required,
never optional.** Passing `false` is a typed statement that the action is
unavailable — calling it rejects, and the editor hides the control for it
rather than rendering one that does nothing. Leaving a mutation off the
object is not the same decision as writing `false`, and a provider has to
make the choice explicit. `list` / `load` have no `false` option — without
them there is nothing to open. `render` and `testEmail` are shaped
differently: every `render` method (`toMjml`, `toHtml`, `compileMjml`) is
independently optional, and `testEmail` is a single `send`.

`savedBlocks.listCategories?: () => Promise<string[]>` supplies a fixed category
list for the save and rename selects, with a "No category" option. The editor
trims values, drops blanks and duplicates, keeps the host's order, and refetches
when the browser or save dialog opens. Without it, categories remain free text
with suggestions from loaded blocks. A failed fetch reaches `onError` and falls
back to free text. The browser filter lists only categories in use. The backend
must validate category values because the select is UI-only enforcement.
`savedBlocks.onInserted?: (block: SavedBlock, meta: SavedBlockInsertMeta) => void`
fires from the editor after at least one top-level block lands on the canvas;
`meta.blockIds` contains the fresh IDs in content order. Headless
`useSavedBlocks` has no insert action, and undo fires nothing. Fetch
`backend/saved-blocks` through [docs.md](docs.md) for the contract and example.
`SavedBlock.schemaVersion` is stored data, not a display field: persist it from
`create` and from an `update` patch that carries it, and return it unchanged
from `list` and `update`. An entry stored before 1.0 is returned with
`schemaVersion: 0`, which type-checks against the required field and migrates
on load like a missing key. Never `null`: that is `invalid_schema_version`,
and the entry is reported through `onError` and left out. Never the current
version for content that wasn't migrated. A store that drops the version
re-runs schema step 1 on every load and escapes table cells again
(`Fish &amp;amp; Chips`). A patch with `content` and no `schemaVersion` comes
from an editor before 1.0: store that content as version 0 only while the
stored entry is still at version 0. When the entry is already at version 1,
refuse the patch: the 0.x editor read the escaped cells as plain text, and
storing its content as version 0 escapes them twice on the next load. The same holds for a templates store: persist
`TemplateContent.schemaVersion` with the content.

`collaboration` is a session, not storage: `join`, `submit` and
`operationsAfter`, plus the required `locks`: an object with `acquire`, `renew`
and `release`, or `false` for a backend without block locks (the editor then
never acquires a lock itself; locks other sessions report through `join()` or `onLock` still block selection). A missing `locks`, or one missing a method, makes `init()` reject with `SdkError` `invalid_config`. The editor sends no
batch and asks for no lock until the first `join` settles, so the backend can
register the session there. Calls still arrive without a joined session when that
`join` rejects (all that waited), when the template closes, also from `onError`,
or the page goes away first (unsent edits only), and after `leave()` for batches
still queued (a transient failure isn't retried once the editor is destroyed). On a
template stored before 1.0, the first batch is a `migration` `setContent`
without a user edit, or an edit sent early: accept either. `join(templateId, { sessionId, signal }, handlers)`:
the editor aborts `signal` when it closes the template, or calls `join` again
for it (a reconnect), before it has taken `join`'s result, so stop
subscribing and reject; the editor ignores that rejection. An abort can
arrive just after `join` resolves: once the template is closed, the editor
also calls a late result's `leave()` (each `leave` at most once), so both
must be safe together; while it is open, a replaced result is discarded
without `leave()`. Any other rejected `join` sets the connection `offline`
and reaches `onError`. It needs `templates`, whose
`load` must return the template's `revision`; with it every edit reaches the
backend as an operation through `submit`, so `templates.save` receives only
renames, and undo sends inverse operations the backend may refuse. The
backend applies operations with `applyOperations` from `@templatical/types`
and owns a lock by session id and user identity together. `collaboration.onRemoteChange`
reports another session's edits, including `locale: string | null` (the first locale operation's language, otherwise null). `BlockLock.locale?: string | null` and `OperationLock.locale?: string | null` default to null for structure and the default language. `locks.acquire`, `locks.renew` and `locks.release` each take a `BlockLockTarget`, `{ templateId: string; blockId: string; locale?: string | null }`; forward the locale to the backend. Different language locks on one block may coexist; a null lock conflicts with all languages. Only `updateBlockLocale` uses a language lock; `updateBlock`, `moveBlock` and `deleteBlock` conflict with every other session's lock on that block; `addBlock` checks no locks. The backend refuses a batch with a `setContent` whose `baseRevision` isn't the current revision with `409` and `precondition_failed`, checked after a repeated `batchId` (a resend keeps its first `baseRevision`), so a snapshot undo can't overwrite a batch the editor hasn't received yet.

Every `OperationBatch` and `RevisionedBatch` has `schemaVersion: number` and `origin: BatchOrigin` (`edit`, `undo`, `redo`, `ai`, `migration`). The editor stamps its current schema version; a backend passes the batch's version to `applyOperations(content, ops, { schemaVersion })` and echoes both fields in broadcasts and `operationsAfter`. Newer batches are refused. Older whole-block and whole-content payloads migrate; partial patches to types or settings touched by a migration are refused. An agent or API backend producing its own batch stamps `CURRENT_SCHEMA_VERSION` and normally uses `origin: "edit"`. During a 0.x → 1.0 rollout a 0.x editor sends neither field: until every editor runs 1.0, read them as `req.body.schemaVersion ?? 0` and `req.body.origin ?? "edit"`, then refuse a batch that misses either. `??` also reads `null` as `0`; pass any other `schemaVersion` on as it arrives: `applyOperations` refuses one that isn't an integer from 0 to `CURRENT_SCHEMA_VERSION`. Never pass a missing version on: `applyOperations` reads an absent or `undefined` `schemaVersion` as current, so a 0.x editor's table, hero or countdown patch would skip the version check.

Agents over MCP are not a provider: an MCP server on the host's backend exposes the template store as tools and applies each change with `applyOperations` (`examples/mcp-server`, `backend/mcp`). With `collaboration`, it stores the change as a batch at the next revision with `schemaVersion: CURRENT_SCHEMA_VERSION`, `origin: "edit"`, and the actor `{ type: "mcp", id: <user id>, name: <user name>, sessionId: null, client: <agent name> }`, sends those fields on broadcast and `operationsAfter` alike, and passes the unexpired locks with `session: null`: a change to a block someone holds is refused with `block_locked`, a `setContent` or `setDefaultLocale` while any lock is held with `template_locked`. The editors show "Claude for Ada changed 3 blocks" and outline the blocks.

`ai` brings your own AI backend: one `false | fn` member per feature
(`chat`, `fixFinding`, `rewrite`, `altText`), plus
`chatAttachments: false | true` (true means chat accepts image/PDF files; no effect with chat false), and an optional `conversation` (`list`, `clear`, `undo`, `redo`,
`settleReplay`) for stored history, whose Undo and Redo are settled in two
phases. `conversation.list(templateId, params?: { limit?, cursor? })` resolves
to `{ messages, nextCursor? }` (messages oldest first), never a bare array.
Without `limit` (the editor's only call) return every message and no
`nextCursor`; page only when the caller passes `limit`. `createHttpAiProvider({ baseUrl })` from `@templatical/ai-kit/client`
speaks the documented wire, and `@templatical/ai-kit/server` builds that
backend on any Fetch-API runtime with your model and keys. Import the model from `@templatical/ai-kit/adapters/anthropic`, `/openai` or `/vercel` instead of writing an `AiModelAdapter`. Check model quality with `runAiEvalSet` from `@templatical/ai-kit/testing`, given `evalTurnWith(model)` and `evalAltTextWith(model)`; check the backend's wire separately with `runAiWireConformance`. AI needs a
loaded template (`templates` or `collaboration`); with `collaboration`, its
edits travel as the user's batches marked `origin: 'ai'`. The contract and
`@templatical/ai-kit` are MIT.

The editor has no template browser of its own. After wiring `templates`, the
host still calls `editor.load(id)` or `editor.create(...)` — a missing Save
button is the absent key, not a bug. `useSavedBlocks` / `useVersionHistory` /
`useComments` from `@templatical/core` drive a **custom UI with no editor
mounted**. They are not how you attach a provider to an editor that is
already up.

`localization: { locales: string[]; doNotTranslate?: string[]; languageNames?: Record<string, string> }` enables template language versions in `init()`. Existing templates need no migration and configuration writes nothing; authors add versions in Languages, and stored versions outside this list stay read-only (Not enabled). See [localize.md](localize.md).
`localization.doNotTranslate?: string[]` protects brand names during Translate. At most 500 terms, each 1–100 characters after trimming; invalid lists reject in `init()` with `SdkError` code `invalid_config`: `localization.doNotTranslate must be an array of at most 500 terms, each 1–100 characters.` Matching is case-sensitive, longest first, whole words (Unicode letters, numbers and `_` are word characters), without overlap, in text and HTML attribute values. Tags and chips take precedence. Each term gets a placeholder in the field's shared id sequence; the exact check restores its bytes or keeps the old field with `tags_changed`. No `TranslationRequest` change. Headless callers pass the same `doNotTranslate?: readonly string[]` to `localeStrings` and `applyLocaleStrings`, or to `maskTags`' optional fourth argument. Fetch `backend/translation` through [docs.md](docs.md) for the full masking contract. Check a field containing the configured term: the provider receives its placeholder and the saved translation keeps the original term.

`getLocale(): string` returns the active template language, initially the template default.
`setLocale(locale: string): void` selects the default or an existing version; an unknown version throws `SdkError` with code `unknown_locale`.
`onLocaleChange?: (locale: string) => void` receives the language the canvas shows (`getLocale()`) whenever it changes: a selected version, a fallback to the default, or a new default while the default is shown (Make default, its undo or redo, another session's `setDefaultLocale`, or a loaded or restored template whose default differs).

Full contracts: [docs.md](docs.md) → the `backend/` pages.

`countdown: CountdownProvider` supplies `imageUrl(block: CountdownBlock): string`.
The editor shows that image on the canvas and exports it through
`renderCountdownImage` as `<mj-image>` when using its local render path.
The editor canvas shows the provider's image as-is, with no JavaScript fallback, so a broken URL is visible while editing.
Return an absolute URL to a GIF served by the host or a URL-based countdown image
service; the SDK ships no GIF server. An empty URL, or a countdown block with no
provider or headless `blockRenderers.countdown`, renders the unrenderable marker.
The image service owns expiry and `hideOnExpiry`, because sent email HTML is
static. Fetch `guide/countdown` through [docs.md](docs.md) for the setup,
headless rendering and check.
The runnable [`examples/countdown-image`](https://github.com/templatical/sdk/tree/main/examples/countdown-image) endpoint and the Image endpoint example section in [guide/countdown](https://docs.templatical.com/guide/countdown) show the GIF response and its limits.
The image URL is public (it is in every sent email and fetched without cookies),
and `imageUrl` runs in the browser, so it can't sign. Have it return an
absolute `https://<app origin>/countdown/{templateId}/{blockId}.gif` with the
block's image fields as query parameters: the endpoint renders a request without
an editor session from the stored block (404 when missing) and trusts the query
only for an authenticated editor session, whose responses stay out of shared
caches. Any stored copy works (a `templates` provider or the host's own save of
`getContent()`). For a sent email, the URL names a template version or is
signed at render time; one that names the live template returns 404 or a
changed countdown once the block is deleted or edited. Or sign the URL with an
HMAC in a backend render (`render.toMjml` or `blockRenderers.countdown`). Never
fetch `expiredImageUrl` on the server, and clamp every field the endpoint reads.

Chat attachments accept PNG, JPEG, WebP, GIF and PDF: at most 4 files, each at most 5 MB, at most 10 MB together. Import from screenshot or PDF opens chat after the file pick and waits for the author to send. History retains only `{ name, kind }`. The three first-party adapters accept these files; an adapter of your own that doesn't sets `features: { chatAttachments: false }`. Fetch `backend/ai` and `api/ai-kit` through [docs.md](docs.md), then check with `runAiWireConformance`.

Fix with AI and Write alt text require `@templatical/quality` installed and lint on. With quality missing or lint off (`lint: false`), neither action appears. They also need a loaded template, their callable provider member and a matching finding. The AI assistant itself needs `chat` and a loaded template, independent of quality.

`translation: TranslationProvider` is independent of `ai`: its required `translate(request, signal): Promise<TranslationResult>` translates masked fields. Translate needs `localization` and an enabled non-default language view; no loaded template is required (`templateId: null` without one). Without the key there is no Translate UI, and a value without a `translate` function rejects `init()` with `SdkError` code `invalid_config` (`translation must be an object with a translate function.`). `createHttpTranslationProvider({ baseUrl, headers?, credentials?, fetch? })` uses `/templates/{template}/ai/translate`, with `_` for no template. Follow [localize.md](localize.md), fetch `backend/translation` through [docs.md](docs.md), preserve mask placeholders and check the backend with `runTranslationConformance`. Provider errors use string codes `rate_limited`, `limit_reached`, `content_too_large` or `translation_failed`; `AbortError` means cancellation. Keep model or translation-service keys on the backend.
