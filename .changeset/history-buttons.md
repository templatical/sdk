---
"@templatical/editor": minor
---

The editor's header has **Undo** and **Redo** buttons, first on the left. They appear by default; `init({ header: { historyButtons: false } })` hides them, and the keyboard shortcuts keep working. The header switches to its compact layout a little earlier to make room, and a compact header narrower than 600px leaves the buttons out. `Ctrl+Y` now redoes as well.

Undo and redo no longer act while a version from the version history is on the canvas. Before, undo replaced the previewed version with an old step of the template, and leaving the preview kept that version as a redo step. An edit made on the previewed version was also recorded as an undo step of the template.
