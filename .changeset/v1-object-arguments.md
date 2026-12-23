---
"@templatical/types": major
"@templatical/core": major
"@templatical/editor": major
---

Breaking changes:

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
