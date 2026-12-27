---
"@templatical/types": major
"@templatical/core": major
"@templatical/editor": major
"@templatical/ai-kit": major
"@templatical/template-tools": major
---

Breaking changes:

- `CollaborationProvider.acquireLock?(target)` → `CollaborationProvider.locks.acquire(target)`; the argument (`{ templateId, blockId, locale? }`, now exported as `BlockLockTarget`) and the `Promise<BlockLock>` result are unchanged.
- `CollaborationProvider.renewLock?(target)` → `CollaborationProvider.locks.renew(target)`; argument and `Promise<BlockLock>` result unchanged.
- `CollaborationProvider.releaseLock?(target)` → `CollaborationProvider.locks.release(target)`; argument and `Promise<void>` result unchanged.
- A provider without the three lock methods → `locks: false`. `locks` is required (`false | CollaborationLocks`): the editor never acquires a lock itself, as when the methods were absent; locks other sessions report through `join()` or `onLock` still keep their blocks from being selected.
- A provider with no `locks`, or a `locks` object missing `acquire`, `renew` or `release` as a function, now throws `SdkError` `invalid_config` naming `locks` or the missing method: `init()` rejects and core's `useCollaboration` throws at setup. A provider still written with `acquireLock` / `renewLock` / `releaseLock` hits this; move the three methods into `locks`.
- Refusal code `lock_held` → `block_locked`, in `OperationErrorCode`, `CollaborationConflictCode`, `SdkErrorCode`, `applyOperations` refusals, core's refusal handling, and ai-kit's `AiWireErrorCode` and `AI_ERROR_STATUS` (still 409). A backend that sends `lock_held` from `locks.acquire` or `submit` sends `block_locked`.
- Refusal code `locked_by_others` → `template_locked`, in the same places (still 409).

Collaboration block locks move into one required `locks` member, and the two lock refusal codes are renamed.
