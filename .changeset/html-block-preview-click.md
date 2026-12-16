---
"@templatical/editor": patch
---

Clicking an HTML block's live preview (`htmlBlockPreview: true`) selects the block, and hover and drag work on it as on other blocks. The preview frame takes no pointer events, so links inside it can't be clicked in the editor.
