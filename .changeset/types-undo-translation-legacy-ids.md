---
"@templatical/types": minor
"@templatical/ai-kit": patch
---

Breaking changes:

- `updateBlock` and `updateSettings` take a new optional `expectNoPrune` boolean, and every update inverse from `invertOperations` now carries `expectNoPrune: true`, so collaboration undo and redo batches send it. With `true`, the engine refuses the update (`precondition_failed`) when it would drop a language's `text` or `set` entry that resolves now. A backend that applies batches with `applyOperations` from this version gets the check without changes. A backend with its own engine must implement it: refuse the update when an entry its locale pruning removes resolved before the update.
- Element ids containing `.` or `/` (menu items, social icons, table rows and cells) are refused wherever an operation writes one. An id a block already held is no longer exempt, so `updateBlock` on such a block and a `setContent` that keeps one now fail with `invalid_operation`. Rename such ids before loading a template saved with them, keeping each new id unique within its list (for example `.` and `/` to `-`, or another name when that id is taken), and rename the language paths that name them in each `l10n` layer the same way (`items.a/b.text` becomes `items.a-b.text`), or the next update prunes those translations. `validateTemplate` and `elementIdIssues` list them. `deleteBlock` still removes such a block.

Fixes:

- Undoing an item add, such as a new menu item, no longer deletes a translation or language override another session wrote for that item afterwards. The undo is refused and skipped with the usual notice.
- The `@templatical/ai-kit` operations guide (the editing prompt) covers `expectNoPrune` and the refusal of element ids containing `.` or `/`.
