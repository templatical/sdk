---
"@templatical/core": major
"@templatical/quality": major
---

Breaking changes:

- `BlockParent` exported from `@templatical/core` (`{ sectionId, column }`) → `ColumnParent` from `@templatical/core`, defined as `Extract<BlockParent, { sectionId: string }>`. `BlockParent` now has one meaning across the SDK: the operations type from `@templatical/types` (`null | { sectionId, column } | { wrapperId }`). `addBlock`, `moveBlock` and `findBlockLocation` take and return `ColumnParent`, with the same shape as before.
- `useBlockActions().createAndAddBlock(type, sectionId?, column?)` → `createAndAddBlock(type, { parent?: { sectionId, column }, index? })` (`@templatical/core`). Omit `parent` for the top level and `index` to append. The object type is exported as `BlockPlacement`.
- `useBlockActions().duplicateBlock(block, sectionId?, column?)` → `duplicateBlock(block, { parent?: { sectionId, column }, index? })` (`@templatical/core`). With no placement the copy still lands right after the source; `{ index }` alone places it at that index on the top level.
- `useBlockActions({ addBlock })`: the callback returned `void`; it now must return `boolean` (`@templatical/core`), `true` when the block landed. Pass core's `editor.addBlock`, which returns it, or return its result from a wrapper. `createAndAddBlock` and `duplicateBlock` select the new block only on `true`, so a refused insert keeps the current selection.
- `useEditor().addBlock` returns `boolean` instead of `void` (`@templatical/core`): `true` when the block landed, `false` when the insert was refused (a locked or missing section, a column out of range or not a whole number); a `slot` or `wrapper` block throws instead. Callers that ignore the result need no change; `HistoryInterceptorEditor.addBlock` has the same return type.
- The `walkBlocks` visitor context's `columnIndex` → `column` (`@templatical/quality`), the same name as `BlockParent.column`. It is still `null` outside a section column.
