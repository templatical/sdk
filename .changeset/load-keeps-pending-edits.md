---
"@templatical/core": minor
"@templatical/editor": patch
---

With collaboration, content edits made while `load()` or `create()` waits for its provider are no longer lost. They are sent to the template that is still open. Loading that same template again keeps them, and `create()` without content carries them into the new template. Before, the answer replaced them without a notice, and another session's batch or an undo in that time took them off the canvas.

`useEditor()` returns a new `isReplacing` ref: true while `load()` or `create()` applies its provider's answer.
