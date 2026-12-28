---
"@templatical/types": major
"@templatical/editor": major
"@templatical/template-tools": major
---

Breaking changes:

- `WrapperBlock.borderRadius: number` → `BorderRadiusValue`: a number for every corner, as before, or a radius per corner (`{ topLeft, topRight, bottomRight, bottomLeft }`), the type `SectionWrapper.borderRadius` already takes. Code that reads a layout wrapper's `borderRadius` as a number handles the per-corner object too.
- Stored templates need no change: a stored number keeps its meaning and renders the same `border-radius`. Schema step 1 does not touch it.

The editor canvas draws a per-corner radius on a layout wrapper as the renderer writes it on `mj-wrapper`.
