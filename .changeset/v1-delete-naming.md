---
"@templatical/core": major
"@templatical/quality": major
"@templatical/editor": major
---

Breaking changes:

- `useEditor().removeBlock(blockId)` → `useEditor().deleteBlock(blockId)` (`@templatical/core`). The `removeBlock` option of `useBlockActions` and the `removeBlock` member of `HistoryInterceptorEditor` are `deleteBlock` too.
- `useComments().remove(commentId)` → `useComments().delete(commentId)` (`@templatical/core`). `delete` is a reserved word: destructure it as `const { delete: deleteComment } = useComments(options)`.
- `useSavedBlocks().remove(id)` → `useSavedBlocks().delete(id)` (`@templatical/core`), destructured the same way.
- `LintPatchContext.removeBlock` → `LintPatchContext.deleteBlock` (`@templatical/quality`). A headless caller that builds a `LintPatchContext` renames the key.

Every removal in the SDK is now called delete, matching `useBlockActions().deleteBlock`, the providers' `delete` methods and the `deleteBlock` operation.
