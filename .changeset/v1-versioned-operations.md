---
"@templatical/types": major
"@templatical/core": major
"@templatical/editor": major
"@templatical/ai-kit": major
---

Breaking changes:

- Backends must stamp `schemaVersion` on every `OperationBatch` they create and echo it unchanged on every `RevisionedBatch` they broadcast or serve for catch-up. The stamp is the schema version of the batch's payloads; use `CURRENT_SCHEMA_VERSION` for content written with this SDK.
  - During a rolling deploy, editors before 1.0 send no `schemaVersion` and send `origin` only as `"ai"`. Until every editor runs 1.0, read them as `body.schemaVersion ?? 0` and `body.origin ?? "edit"`, then refuse batches missing either field. Pass a present `schemaVersion` on as it arrives: `applyOperations` refuses one that isn't an integer from 0 to `CURRENT_SCHEMA_VERSION`. 1.0 editors always send both. Don't pass a missing `schemaVersion` on: `applyOperations` reads an absent or `undefined` `schemaVersion` as the current version, so an older editor's patch would skip the version check. At version 0, an older editor's patch to a table, to a section's `hero` or to a countdown's `backgroundColor`, and its language paths through a wrapper's `children`, are still refused, so deploy the editors together with the backend.
- Backends must set `origin` to `edit`, `undo`, `redo`, `ai`, or `migration` on their own batches and echo the incoming `origin` on revisioned batches.
- Backends must pass the incoming batch's `schemaVersion` to `applyOperations(content, ops, { schemaVersion })` so older payloads migrate and unsupported batches are refused. A 0.x call such as `applyOperations(content, ops, { locks, session })` still typechecks; without `schemaVersion` the batch is read as current.
- `applyOperations` and `invertOperations` now migrate an older or unversioned document before use. `applyOperations` returns content stamped with `CURRENT_SCHEMA_VERSION`. `invertOperations` returns an `Operation[]`; an inverse `setContent` in it carries a `schemaVersion` only when the original `setContent` did. An older `setContent` snapshot is migrated even in a current batch. There is no replacement and no opt-out: a caller that stores `applyOperations`' result stores the `CURRENT_SCHEMA_VERSION` stamp with it, and passes the batch's `schemaVersion` so an older batch is read at its own version.
- An older batch's partial patch to a block type a migration changed, or its `removeLocale` guard over such a block, is refused with `schema_version_unsupported`. Rebuild the edit or guard from current content and resend it with `schemaVersion: CURRENT_SCHEMA_VERSION`.
- An unversioned document whose `blocks` is not an array is now refused with `invalid_template`; pass an array, using `blocks: []` for an empty document.
