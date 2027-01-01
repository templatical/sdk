---
title: Collaboration
description: Live co-editing over your own backend — ordered operations, presence and block locks.
---

# Collaboration

Give the editor a collaboration provider and several people can edit one template at once. Every edit reaches your backend as a batch of [operations](/api/operations), your backend puts the batches in one order, and every editor applies them in that order. Selecting a block locks it, so two people never type into the same block, and everyone sees who else has the template open.

The paths, event names and `X-Session-Id` header in this example are its own transport. The contract is the provider methods, described in [The contract](#the-contract).

<<< @/snippets/collaboration-client.ts

This complete TypeScript example needs `@templatical/editor` and a backend with the routes it calls. Server-sent events carry the other sessions' changes: `join` subscribes first and waits for the stream to open, then asks the backend for the revision, the unexpired locks and the members. A stream the browser gives up on before `/join` returns fails the join, a failed join closes its stream, and an aborted `signal` closes the stream and cancels the request. The editor calls `join` again after a reconnect, so a second call replaces the subscription. `locks.release` uses `fetch` with `keepalive`, so the request survives a closing page.

`api` is the sample's fetch helper: a refused request rejects with the HTTP status as `statusCode` and the response's `code`, `holder` and `holders` (see [Refusals](#refusals)), because a missing status counts as a network failure and is retried.

The backend combines `X-Session-Id` with the authenticated user to identify the lock owner.

## What the editor does

- **Sends every edit as operations.** The editor compares the canvas with what it last sent and turns the difference into a batch: a drag becomes a `moveBlock`, typing an `updateBlock`. Typing into one block waits for a 300 ms pause, at most a second; everything else goes at once. One batch is in flight at a time, so a session's batches arrive in order, and a batch that fails in transit is sent again with the same `batchId`.
- **Applies everyone's batches in revision order.** Batches from other sessions are buffered and applied strictly by revision, with this session's unconfirmed edits replayed on top. A gap that isn't filled within a second is fetched with `operationsAfter`.
- **Locks the selected block.** Selecting a block takes its lock in the active view's language: `locale: null` in the default view, and the version's tag in a language view, including a read-only **Not enabled** version, whose viewer holds the lock but can't edit. Another session's lock on the block stops the selection, showing its holder's name and colour, when either lock is `null` or both are in the same language. It also keeps the text editor of a title, paragraph or table cell closed, and closes an open one: typing your backend accepted stays, and typing not sent yet is refused with a notice. On the canvas it disables an image's **Browse Media** button and image drops, and a custom block's data-source button. A pick, upload or fetch already running is still submitted when it finishes, and refused with a notice if the lock is still held. Locks renew every 10 seconds and are released on deselect, on loading another template and when the page closes.
- **Shows who is here.** The header shows one avatar per person: a user's sessions in several tabs count once, and each guest counts on their own.
- **Turns merge tags in arriving batches into tags.** A batch from another session — an agent's, another editor's, a server's — has the bare tokens in its titles and paragraphs converted as it arrives, the way [loaded content](/guide/merge-tags#tokens-in-loaded-content) is, and nothing is sent back for it. Arriving batches apply without their `expect`: your backend checked those against its own copy.
- **Shows agents' edits.** A batch whose actor has `type: 'mcp'` shows a notice naming `actor.client` and `actor.name` ("Claude for Ada changed 3 blocks") and outlines the blocks it changed for 2 seconds. A re-sync whose `actor` has `type: 'mcp'` shows "Claude for Ada updated the template", with no outline. Batches and re-syncs from one agent within 2 seconds share a notice. Agents need no presence and take no locks.
- **Shows the AI's edits.** A batch with `actor.type: 'ai'` shows "AI (for Ada) changed 3 blocks" and outlines the changed blocks. A re-sync shows a template-update notice without its own block outline. The requesting session sees only a batch's outline, with no notice. An [AI provider](/backend/ai)'s operations reach your backend as this user's batches with `origin: 'ai'`.
- **Undoes with operations.** Undo and redo send the inverse of your own batches, each guarded by what it expects to find. An undo that someone else's edit has overtaken is refused and skipped with a notice, never applied over their work. That includes an undo that would drop a translation someone wrote since, such as undoing a menu item's addition after someone else translated it ([`expectNoPrune`](/api/operations#preconditions)). A step that restores a whole-template snapshot (the undo of a content replacement or of Make default) can't name what it expects, so it is skipped once this editor has received another session's batch after it; a batch your backend committed but hasn't delivered yet is caught by the `setContent` rule in [`submit`](#submit). Other people's edits never enter your undo history.
- **Saves only renames.** Content reaches your backend through `submit`, so `templates.save` receives only a new name, after the editor's batches are confirmed. Autosave keeps working: it settles the batches and renames if needed.
- **Tells the user** when a selection or an edit was refused, when an undo step was skipped, when a version can't be restored because others hold locks, and while the connection is down.

## The contract

<<< @/snippets/collaboration-contract.ts

The declarations give every field, optional value and nullability. `OperationBatch.ops` holds 1–100 operations in application order; `batchId` is an editor-generated UUID. `RevisionedBatch.createdAt` is optional; use ISO 8601 if your backend supplies a timestamp. `BlockLock.expiresAt` is ISO 8601. Because renewals are not broadcast, another session removes a lock on release or session departure, never by that time. `CollaborationActor.id` is `null` for `api`, `sessionId` is `null` for `api` and `mcp`, and `CollaborationMember.id` is `null` for guests.

`OperationBatch` and `RevisionedBatch` require `schemaVersion: number` and `origin: BatchOrigin`. The editor writes `CURRENT_SCHEMA_VERSION`; the backend echoes both fields unchanged in broadcasts and `operationsAfter`. An API backend or agent writes `CURRENT_SCHEMA_VERSION` for its own operations and sets `origin: "edit"` unless another origin applies. `actor.type: "mcp"` identifies an agent independently of `origin`.

`BatchOrigin` has these values:

- `edit`: a normal edit, including an agent or API edit.
- `undo`: an edit's inverse.
- `redo`: a repeated edit.
- `ai`: an AI provider edit; the backend may broadcast it with `actor.type: "ai"`.
- `migration`: the editor saves migrated template content.

A batch your backend makes itself, such as an API write or a restored version, carries `origin: "edit"` and the version its payload was written at: `CURRENT_SCHEMA_VERSION` for new operations. To restore a version, apply `setContent` with the version's stored `content` and `{ schemaVersion: content.schemaVersion ?? 0 }`, so one saved before 1.0 is migrated.

Pass `batch.schemaVersion` to `applyOperations(content, ops, { schemaVersion })`. Without the option, or with `undefined`, the engine reads the batch as current and runs no version check. `null` is not absent: the engine refuses it with `schema_version_unsupported`. The engine first migrates an older document, treating a missing document version as 0. Every successful result is stamped `CURRENT_SCHEMA_VERSION`. A newer batch is refused in full with `schema_version_unsupported`. For an older batch, the engine migrates whole blocks in `addBlock`; it refuses partial patches a migration step makes ambiguous. For step 1: on a table, an `updateBlock` that carries `set` (one with only `unset` or `expect` passes the version check and is then validated as usual), every `updateBlockLocale` and a `removeLocale` guard naming the table; on a section's `hero` or a countdown's `backgroundColor`, an `updateBlock` or `updateBlockLocale` whose `set`, `unset` or `expect` names that field, and a `removeLocale` guard whose layer does. A wrapper's language path through `children` (an `updateBlockLocale` `text`, `set`, `unset` or `expect` key, or a `removeLocale` guard layer key that is `children` or starts with `children.`) is refused whichever child or field it names; a field such as `fieldValues.children…` is not such a path. Settings patches are refused only when a step changes settings. Any other patch passes the version check and is then validated as usual; it can still fail there. A newer or refused remote batch makes the editor reload. For `setContent`, an explicit `content.schemaVersion` determines the snapshot's migration starting point, even in a current batch. Without one, the batch version governs payload migration. An explicit current snapshot is not migrated.

### `join`

Called when a template is loaded, with this editor's session id (a UUID the editor makes) and a `signal: AbortSignal`. Subscribe to the template's events, then answer with its current revision, the unexpired locks and everyone with it open, this session included. Call the handlers for everything that happens afterwards; `leave()` stops them.

The editor aborts `signal` when it no longer wants `join`'s result: it closed the template (it loads another, or is destroyed), or it called `join` again for the same template after a reconnect. Stop subscribing, skip any remaining request and reject; the editor ignores that rejection. An abort can still arrive just after `join` resolves. Once the template is closed, the editor calls a late result's `leave()` as well, each `leave` at most once, so make an abort and `leave()` safe together. While the template is open, a result a newer `join` replaced is discarded without `leave()`, because the newer call replaces its subscription. Once the editor has taken a result, it only calls `leave()`.

Any other rejection sets the connection `offline` and reaches `onError`; the editor doesn't retry it.

The editor sends nothing for the session until its first `join` settles: batches and `locks.acquire` wait, so you can register the session in `join`. Three cases reach `submit` without a joined session:

- That `join` rejected: everything that waited is sent. If your `onError` closes the editor, the next case applies instead.
- The template closes or the page goes away before it settles: only unsent edits are sent.
- The template closes while batches are still queued: `leave()` runs first, and the rest of the queue follows one batch at a time. A backend that forgets the session in `leave()` still has to accept them. Once the editor is destroyed, it doesn't retry a `submit` that failed for a temporary reason, such as a lost connection, and the batches behind it aren't sent. After a refusal the queue goes on, without the unsent rest of the same edit: an edit of more than 100 operations is split into several batches.

If the connection drops and comes back before the first `join` settles, the editor waits for the `join` that replaces it. After that, a re-join holds nothing back.

`join` is called again for the same template after a reconnect: answer with fresh state without subscribing twice. Call `onConnectionChange` when your realtime connection drops and comes back; the editor re-joins and catches up on `connected`.

### `submit`

The first batch can arrive without a user edit: when the stored template predates 1.0, the editor sends a `setContent` with `origin: "migration"` as soon as `join` has settled. An unsent edit sent early arrives without it, so accept either first; `applyOperations` migrates the stored template in both cases.

Apply the batch's operations to the template, in order and all or nothing, then answer with the revision it produced. `baseRevision` is the last revision the editor had confirmed; batches are applied to the current content whatever it is, which is what the operations' sibling anchors and preconditions are for. A batch that contains a `setContent` is the exception: refuse it with `409` and `precondition_failed` when its `baseRevision` isn't the current revision, because a whole-content replacement built on an older revision would overwrite batches its sender never saw. The editor then drops it: an undo or redo step is skipped with a notice, and any other edit is reported as not saved. It also drops such a batch itself, before sending it, when another session's batch reaches it first. A `batchId` you have already applied answers with that batch's revision and applies nothing, because the editor resends after a failure in transit. Check a repeated `batchId` first, as the sample below does, then the `setContent` rule: a resent snapshot keeps the `baseRevision` of its first attempt, so one that already landed answers with its revision, not `409`. Send the batch to every other session with `onBatch`, with its revision and actor.

### `operationsAfter`

Answer with every batch after `revision`, in order. When you no longer have them all, answer `{ revision, resync: true }` and the editor reloads the template through `templates.load`. Call `onResync({ revision, actor })` for a change batches can't describe, such as a `setContent`, a restored version or a broadcast too large for your transport. `actor` is who made the change, in the shape of a batch's; the editor uses it only for an agent's or the AI's notice, and leaving it out changes nothing else.

### Locks

`locks` is required: an object with `acquire`, `renew` and `release`, or `false` for a backend without block locks. `locks.acquire` grants the lock or refuses with `block_locked` and the holder; `locks.renew` extends it or refuses with `lock_lost`; `locks.release` lets it go and never fails. Send `onLock` and `onUnlock` to the other sessions. With `locks: false` the editor never acquires a lock itself; locks other sessions report through `join()` or `onLock` still keep their blocks from being selected. A provider without `locks`, or with a `locks` object missing one of the three functions, makes `init()` reject with an `SdkError` whose `code` is `invalid_config` and whose message names `locks` or the missing method.

`BlockLock.locale?: string | null` distinguishes language locks; absence means `null`, the default language and structure. The signatures are `acquire(target: BlockLockTarget): Promise<BlockLock>`, `renew(target: BlockLockTarget): Promise<BlockLock>` and `release(target: BlockLockTarget): Promise<void>`, with `BlockLockTarget` as `{ templateId: string; blockId: string; locale?: string | null }`. Each call gets its own copy of the target. Forward locale to the backend and through `onLock` / `onUnlock({ blockId, sessionId, locale })`.

`updateBlockLocale` on (X, de) conflicts with another session's (X, de) or (X, null) lock; (X, fr) can coexist. `updateBlock`, `moveBlock` and `deleteBlock` on X conflict with every other session's lock on X, and a move or delete also with locks on the blocks inside X; `addBlock` checks no locks. Pass `locale` through to `OperationLock` when calling `applyOperations`; a backend ignoring it serializes per block. Upgrade the backend before enabling [language versions](/guide/localized-templates#compatibility). Refuse `locks.acquire` on (X, `locale`) with `block_locked` and the holder when another owner holds a lock on X and either lock's locale is `null` or both are equal; otherwise grant it, store its `locale`, and renew and release it by block and locale.

### Refusals

The editor reads `statusCode` for retry classification, plus `code` and `holder` or `holders` for refusals. `CollaborationConflict` from `@templatical/types` carries them, and any error with the same fields works.

| `code` | From | The editor |
|---|---|---|
| any of the [operation errors](/api/operations#errors) | `submit` | Drops the batch, puts back your backend's state and says the change wasn't saved, naming the holder for `block_locked` |
| `content_too_large` | `submit` | Drops the batch and says the change was too large |
| `block_locked` (with `holder`) | `locks.acquire` | Deselects and says who is editing the block |
| `lock_lost` | `locks.renew` | Takes the lock again if the block is still selected |

Network errors, 5xx, 408 and 429 are retried with the same `batchId` after 1, 2, 5, 10 and 30 seconds.

## Templates

With a collaboration provider, `templates.load` must return the template's `revision` along with its content, and may return its unexpired `locks`. `templates.save` receives only `{ name }`; the content is already on your backend. `create` works as usual and starts a template at revision 0.

Content edits made while `templates.load` or `templates.create` is running are sent to the template that is still open. Loading that same template again keeps them, and `create()` without `content` also carries them into the new template. A new template name isn't an operation: it goes through `templates.save`, and a load replaces a name that isn't saved yet.

## Building a backend

### Engines in other languages

A JavaScript backend applies batches with `applyOperations` from `@templatical/types`. A backend in another language needs its own engine that gives the same result, or the editors drift from what it stores.

The SDK's test cases are the reference for a port: [`fixtures/operations`](https://github.com/templatical/sdk/tree/main/packages/types/tests/fixtures/operations) holds one operation batch per file with its exact resulting content or error, and [`fixtures/migrations`](https://github.com/templatical/sdk/tree/main/packages/types/tests/fixtures/migrations) the stored content before and after each schema step. Read them at the tag of the SDK version your editors run, run every case in your own test suite, and compare `code` and `opIndex` as well as the content. Two inputs a JSON backend has to decide on before calling its engine:

- **`schemaVersion: null`:** `applyOperations` refuses it. Read it as `0` only during the [rolling deploy](#applying-a-batch).
- **A template with no content yet, stored as `{}`:** the engine refuses it with `invalid_template`. Store a document with `schemaVersion`, `blocks: []` and `settings` when you create the template.

### Applying a batch

When a batch carries `origin: 'ai'`, broadcast it with `actor.type: 'ai'`, the same `id`, `name` and `sessionId`; the editors name it as the AI's. The playground's host does this.

During a rolling deploy, editors before 1.0 send no `schemaVersion` and send `origin` only as `"ai"`. Until every editor runs 1.0, read a missing `schemaVersion` as `0` and a missing `origin` as `"edit"` so older editors keep saving. Every editor released before 1.0 writes version 0 content, which is what makes reading the missing stamp as `0` correct. Don't pass the missing field on: `applyOperations` reads an absent or `undefined` `schemaVersion` as the current version and would apply an older editor's table patch as if a 1.0 editor wrote it. During the window, read the two fields like this:

```ts
const schemaVersion = req.body.schemaVersion ?? 0;
const origin = req.body.origin ?? 'edit';
```

Any other `schemaVersion` goes to `applyOperations` as it arrives, and the engine refuses one that isn't an integer from 0 to `CURRENT_SCHEMA_VERSION` with `schema_version_unsupported`. The `??` reads `null` as `0` too; no SDK editor sends `null`, so compare with `undefined` instead if you want the engine to refuse it.

At version 0, the engine still refuses (`schema_version_unsupported`) an older editor's patch to a table, to a section's `hero` or to a countdown's `backgroundColor`, and any language path through a wrapper's `children`, and the editor drops that edit. Deploy the editors with this backend, as the [upgrade order](/guide/migrating-to-1#upgrade-order) describes.

The sample below is the version for after the window: it refuses a batch that misses either field. 1.0 editors always send both.

```ts
import { applyOperations, OperationError, TemplateSchemaVersionError } from '@templatical/types';

app.post('/api/templates/:id/operations', async (req, res) => {
  const { batchId, baseRevision, schemaVersion, origin, ops } = req.body;
  const sessionId = req.get('X-Session-Id') ?? null; // however you identify it
  const template = await db.templates.lockForUpdate(req.params.id);

  const known = await db.batches.find(template.id, batchId);
  if (known) return res.json({ revision: known.revision });

  if (!Number.isInteger(schemaVersion)) {
    return res.status(409).json({ message: 'Batch schemaVersion must be an integer.', code: 'schema_version_unsupported' });
  }
  if (!['edit', 'undo', 'redo', 'ai', 'migration'].includes(origin)) {
    return res.status(422).json({ message: 'Batch origin is invalid.', code: 'invalid_operation' });
  }

  if (ops.some((op) => op.op === 'setContent') && baseRevision !== template.revision) {
    return res.status(409).json({ message: 'The template changed since this replacement was made.', code: 'precondition_failed' });
  }

  const locks = await db.locks.unexpired(template.id);
  let content;
  try {
    content = applyOperations(template.content, ops, {
      schemaVersion,
      locks: locks.map((lock) => ({ blockId: lock.blockId, sessionId: lock.owner, locale: lock.locale ?? null })),
      session: sessionId ? ownerOf(req.user, sessionId) : null,
    });
  } catch (error) {
    if (error instanceof TemplateSchemaVersionError) {
      return res.status(409).json({ message: error.message, code: 'schema_version_unsupported' });
    }
    if (!(error instanceof OperationError)) throw error;
    return res.status(error.code === 'invalid_operation' ? 422 : 409).json({
      message: error.message,
      code: error.code,
      opIndex: error.opIndex,
    });
  }

  const revision = template.revision + 1;
  await db.templates.update(template.id, { content, revision });
  const batch = { revision, batchId, schemaVersion, origin, actor: actorOf(req.user, sessionId, origin), ops };
  await db.batches.insert(template.id, batch);
  realtime.toOthers(template.id, sessionId, 'batch', batch);
  res.json({ revision });
});
```

Serialize the batches of one template: two applied at once would both read the same revision. Run the same `applyOperations` the editor runs, so a batch the editor considered valid is valid on your server too.

### Locks and ownership

A lock belongs to a session and to the identity behind it together: the user id, or `guest:<sessionId>` for a session without a user. Compare both, as `ownerOf` does above, so a session id borrowed from another user's request can't act on their lock. Give locks a short expiry (the editor renews every 10 seconds), and when a session takes a new block, release the block it held before. Leave lock checks to `applyOperations`: pass every unexpired lock with its owner, and the acting owner as `session`.

### Catching up

Keep recent batches for `operationsAfter`. How many is up to you: when an editor asks for revisions you no longer have, answer `resync` and it reloads the template.

### Presence

Members are sessions, not users: the same user in two tabs is two members, and the editor groups them. Give each member a colour that stays the same for the same person everywhere, for example from a hash of the user id.

## Without realtime

A backend without a realtime channel can still collaborate in order: `join` answers with the revision and empty `locks` and `members` and never calls a handler, and the provider sets `locks: false`. Every edit still goes through `submit`, refusals still work, and other people's edits appear when the template is loaded again.

## Events

`collaboration.onRemoteChange` is called with `{ actor, ops, locale }` after another session's batch is applied on the canvas. It isn't called for this editor's own edits, nor for a re-sync that reloads the template.

`locale: string | null` reports the first locale operation's language in a remote batch, excluding `setDefaultLocale`, otherwise `null`. A `setDefaultLocale` batch reports `null` because it changes the template's default.

## In the playground

The **Collaboration** setup runs this contract between browser tabs, over a backend built on `applyOperations` in a shared worker. Open it in two tabs, and add `?user=Ada` to one to sign it in.

[Open in playground](https://play.templatical.com/scenes/collaboration)
