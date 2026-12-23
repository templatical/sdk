---
"@templatical/types": major
"@templatical/core": major
"@templatical/editor": major
"@templatical/ai-kit": major
---

Breaking changes:

- Backends must stamp `schemaVersion` on every `OperationBatch` they create and echo it unchanged on every `RevisionedBatch` they broadcast or serve for catch-up. The stamp is the schema version of the batch's payloads; use `CURRENT_SCHEMA_VERSION` for content written with this SDK.
  - During a rolling deploy, editors before 1.0 send no `schemaVersion` and send `origin` only as `"ai"`. A backend may treat a missing `schemaVersion` as `0` and a missing `origin` as `"edit"` until every editor runs 1.0, then refuse batches missing either field. 1.0 editors always send both. An older editor's partial patch to a table is still refused, so upgrade the editors of anyone working on tables first.
- Backends must set `origin` to `edit`, `undo`, `redo`, `ai`, or `migration` on their own batches and echo the incoming `origin` on revisioned batches.
- Backends must pass the incoming batch's `schemaVersion` to `applyOperations(content, ops, { schemaVersion })` so older payloads migrate and unsupported batches are refused.
- `applyOperations` and `invertOperations` now migrate an older or unversioned document before use. `applyOperations` returns content stamped with `CURRENT_SCHEMA_VERSION`, and `invertOperations` records that stamp in its inverse snapshots. An older `setContent` snapshot is migrated even in a current batch.
- An older batch's partial patch to a block type a migration changed, or its `removeLocale` guard over such a block, is refused with `schema_version_unsupported`. Rebuild the edit or guard from current content and resend it with `schemaVersion: CURRENT_SCHEMA_VERSION`.
- An unversioned document whose `blocks` is not an array is now refused with `invalid_template`; pass an array, using `blocks: []` for an empty document.
