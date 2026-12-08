---
"@templatical/editor": patch
---

The test-email dialog's preview now renders sections the way Preview mode does, with no editing chrome: no block outlines, lint badges or hero image hint, no empty-column drop area, and blocks hidden on the previewed viewport left out. This holds for top-level sections and for sections inside an `init({ layout })` band. Blocks inside a section now also follow the dialog's display-condition rule: with `resolvePreview` set, a block you hid by hand on the canvas shows in the dialog, as top-level blocks already did. A block another collaborator holds no longer shows its lock outline in any preview, including the editor's Preview mode. Before, the preview drew sections with the canvas's edit chrome whenever the editor behind the dialog was in edit mode (#1432).
