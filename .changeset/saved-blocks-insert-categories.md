---
"@templatical/types": minor
"@templatical/core": minor
"@templatical/editor": minor
---

Saved-block providers can optionally supply `listCategories()` to show a fixed category list in the save and rename controls. Providers can optionally use `onInserted(block, { blockIds })` to observe successful canvas inserts and the fresh IDs of inserted top-level blocks. Existing providers continue to work without either member.
