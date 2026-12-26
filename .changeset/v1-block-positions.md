---
"@templatical/core": major
"@templatical/quality": major
---

Breaking changes:

- `BlockParent` exported from `@templatical/core` (`{ sectionId, column }`) → `ColumnParent` from `@templatical/core`, defined as `Extract<BlockParent, { sectionId: string }>`. `BlockParent` now has one meaning across the SDK: the operations type from `@templatical/types` (`null | { sectionId, column } | { wrapperId }`). `addBlock`, `moveBlock` and `findBlockLocation` take and return `ColumnParent`, with the same shape as before.
- `useBlockActions().createAndAddBlock(type, sectionId?, column?)` → `createAndAddBlock(type, { parent?: { sectionId, column }, index? })` (`@templatical/core`). Omit `parent` for the top level and `index` to append. The object type is exported as `BlockPlacement`.
- `useBlockActions().duplicateBlock(block, sectionId?, column?)` → `duplicateBlock(block, { parent?: { sectionId, column }, index? })` (`@templatical/core`). With no placement the copy still lands right after the source; `{ index }` alone places it at that index on the top level.
- The `walkBlocks` visitor context's `columnIndex` → `column` (`@templatical/quality`), the same name as `BlockParent.column`. It is still `null` outside a section column.
