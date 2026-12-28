---
title: Operations
description: The operation vocabulary the editor, the CLI and collaboration backends share.
---

# Operations

An operation is one change to a template: add, move, delete or update a block, update the settings, or replace the whole content. The same six operations travel everywhere a template changes outside a single editor:

- **[Collaboration](/backend/collaboration)** — an editor with `init({ collaboration })` sends every edit to your backend as a batch of operations, and applies other people's batches.
- **The CLI** — `template-tools edit` applies them to a template file.

`applyOperations` from `@templatical/types` (MIT) applies them. The fixtures in that package are the contract for every caller.

## The six operations

```json
{"op": "addBlock",       "block": {"id": "b2", "type": "paragraph", "content": "<p>Hi</p>", "styles": {"padding": {"top": 0, "right": 0, "bottom": 0, "left": 0}}}, "parent": null, "after": "b1"}
{"op": "moveBlock",      "blockId": "b2", "parent": {"sectionId": "s1", "column": 0}, "after": null}
{"op": "deleteBlock",    "blockId": "b2"}
{"op": "updateBlock",    "blockId": "b1", "set": {"content": "<p>Hello</p>"}, "unset": ["visibility"]}
{"op": "updateSettings", "set": {"width": 640}, "unset": ["preheaderText"]}
{"op": "setContent",     "content": {"blocks": [], "settings": {"width": 600, "backgroundColor": "#ffffff", "textColor": "#1a1a1a", "linkUnderline": true, "fontFamily": "Arial", "locale": "en"}}}
```

Engine acceptance of an operation does not replace schema validation: run `template-tools validate` on the resulting template.

A batch is a list of operations. It applies in order, each operation seeing the ones before it, and all or nothing: when one is refused, none of the batch applies.

### Positions

Positions name a sibling, never an index, so an operation means the same thing after someone else's change lands first.

- `parent` is `null` for the top level, `{"sectionId": "…", "column": 0}` for a section column, or `{"wrapperId": "…"}` for a wrapper’s direct `children` list. `column` is a 0-based section child index. The section shape retains its existing wire bytes. A valid `sectionId`/`column` pair takes precedence over an extra `wrapperId`, including in `moveBlock.expect.parent`.
- `after` is the id of the block to land after, or `null` to land first. For `moveBlock`, the siblings are those of the target container with the moved block taken out.
- `parent` and `after` are required on `addBlock` and `moveBlock`, even when they are `null`.

<!-- wrapper-example:start -->

Given `A.children = [S]` and `S.children = [[X]]`, this operation moves `X` directly after `S` in `A.children`:

```json
{
  "op": "moveBlock",
  "blockId": "X",
  "parent": { "wrapperId": "A" },
  "after": "S"
}
```

<!-- wrapper-example:end -->

### Sections and columns

- A section sits at the top level or directly inside a wrapper. A section in a column is refused. A wrapper sits only at the top level; wrappers in columns or wrappers are refused. Moving a block into itself or its descendants is refused. `setContent` checks shape only, not these nesting rules.
- `deleteBlock` on a section deletes its blocks with it.
- `updateBlock` replaces each key in `set` whole, a `styles` object included, and removes the keys in `unset`. `id`, `type` and `children` can't be set or unset, and neither can a section's `columns` be unset.
- `set: {"columns": …}` on a section resizes its `children` to the layout's column count: `"1"` has one column, `"3"` and `"1-2-1"` have three, `"4"` has four, and every other layout (`"2"`, `"2-1"`, `"1-2"`, `"1-3"`, `"3-1"`) has two. Growing appends empty columns. Shrinking drops trailing columns only when they are empty, so move their blocks out first.
- A new block needs a non-empty string `id` and a string `type`, and every id in it, a new section's children included, must be new to the template.

### Preconditions

Any operation but `addBlock` and `setContent` can carry `expect`, which must hold before it applies. A mismatch refuses the operation with `precondition_failed`. Undo uses this, so an undo that someone else's edit has overtaken is refused instead of overwriting it.

- `updateBlock` and `updateSettings`: `expect` maps keys to their expected current values. `null` matches a `null` value or an absent key.
- `updateBlock` and `updateSettings` can also carry `expectNoPrune: true`, which refuses the update when it would drop a language's `text` or `set` entry that resolves now, such as the translation of a menu item the update removes. Entries that already resolve to nothing are pruned as usual. `false` or absent means no such check; any other value, `null` included, is `invalid_operation`.
- `moveBlock`: `expect.parent` and `expect.after` are the block's current position. A key left out counts as `null`.
- `deleteBlock`: `expect.block` is the whole current block, children included, compared exactly.
- Values compare as JSON: object key order is ignored, arrays compare in order, and numbers by value, so `1` equals `1.0`. `set`, `unset` and `expect` given as `null` count as absent.

### Locks

A backend passes the locks it holds and the acting session: `applyOperations(content, ops, { locks, session })`, with `locks` as `[{ blockId, sessionId }]`.

- `updateBlock`, `moveBlock` and `deleteBlock` on a block another session holds are refused with `block_locked`. Moving or deleting a section or wrapper also checks every descendant, including nested sections and wrapper children. `addBlock` checks no locks; `updateBlock` checks only its own id.
- `setContent` is refused with `template_locked` while any other session holds a lock.
- With `session` set to `null` (a server-side change), every lock belongs to someone else.

## Errors

A refused batch throws an `OperationError` with `code` and `opIndex`, the 0-based index of the refused operation.

| Code                         | When                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| `block_exists`               | A new block's id, or an id inside it, is already in the template                                 |
| `block_missing`              | The block, parent section, or parent wrapper isn't there                                         |
| `anchor_missing`             | The `after` block isn't in the target container                                                  |
| `precondition_failed`        | `expect` doesn't hold                                                                            |
| `block_locked`               | Another session holds the block                                                                  |
| `template_locked`            | Another session holds a lock, for `setContent` or a change of the default language               |
| `invalid_operation`          | The operation is malformed or can never apply                                                    |
| `schema_version_unsupported` | The batch version is newer than this SDK, or an older batch patches a field changed by migration |

### Which error wins

When one operation breaks several rules, the first failing check decides:

Before operation checks, `applyOperations` checks the batch's `schemaVersion`; a newer version is refused with `schema_version_unsupported` before it examines the document. It then prepares the stored document, refusing an unsupported document version. For an older batch, step 1 refuses an `updateBlock` on a table that carries `set` (one with only `unset` or `expect` passes the version check and is then validated as usual), and an `updateBlock` whose `set`, `unset` or `expect` names a section's `hero` or a countdown's `backgroundColor` (a patch to their other fields passes the version check and is then validated as usual). A settings patch, when a migration changed settings, is refused too. Each is refused with `schema_version_unsupported` before the operation's shape is validated. The checks below follow that refusal.

1. Its shape (`invalid_operation`): a malformed operation, a missing required key, a new section with a parent, `id`/`type`/`children` in `set` or `unset`, a section's `columns` in `unset`.
2. The blocks it names (`block_missing`, `block_exists`).
3. Locks (`block_locked`, `template_locked`).
4. Preconditions (`precondition_failed`).
5. Placement (`invalid_operation`): a section into a column, a wrapper into a column or wrapper, a move into its own descendants, or a block after itself.
6. The target container: `block_missing` for a missing parent section or wrapper; `invalid_operation` for the wrong container type or a column out of range.
7. The anchor (`anchor_missing`).
8. The change itself (`invalid_operation`): a layout that would drop columns that still hold blocks.

Element ids containing `.` or `/` are refused wherever an operation writes one: anywhere in an `addBlock`'s block, in the block an `updateBlock` leaves (so any update to a block that already holds one is refused until an update renames it), and anywhere in a `setContent`'s content. The check sits at a different step per operation: `addBlock` checks them with its shape (step 1), and checks no locks at all; `updateBlock` checks them as the change itself (step 8), after locks and preconditions; `setContent` checks them after its shape and before locks. `deleteBlock` still removes such a block, and its undo is refused. The shared fixtures pin each case.

## Applying operations

```ts
import {
  applyOperations,
  OperationError,
  type Operation,
} from "@templatical/types";

const ops: Operation[] = [
  { op: "updateBlock", blockId: "b1", set: { content: "<p>Hello</p>" } },
];

try {
  const next = applyOperations(template.content, ops, {
    locks: [{ blockId: "b4", sessionId: "f7c1…" }],
    session: requestSessionId,
  });
  // store `next`
} catch (error) {
  if (error instanceof OperationError) {
    // error.code, error.opIndex
  }
  throw error;
}
```

`applyOperations` returns a new document and never changes the one you pass. `applyOperationsInPlace` changes it directly, for a copy you can throw away. `getColumnCount(layout)` is the layout rule above.

## In the CLI

```bash
npx -y @templatical/template-tools edit emails/welcome.json \
  --op '{"op":"updateBlock","blockId":"button_1","set":{"backgroundColor":"#1d4ed8"}}'
```

`--ops <file>` takes a JSON array for a batch. See [Template Tools](/api/template-tools).
