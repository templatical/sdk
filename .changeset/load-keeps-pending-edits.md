---
"@templatical/core": minor
"@templatical/editor": patch
---

With collaboration, content edits made while `load()` waits for its provider are no longer lost. They are sent to the template that is still open, and loading that same template again keeps them. Before, the answer replaced them without a notice, and another session's batch or an undo in that time took them off the canvas.

`useEditor()` returns a new `isReplacing` ref: true while `load()` puts its answer on the canvas, and while a `create()` is running, unless a newer load has finished since it started.
