---
"@templatical/renderer": patch
"@templatical/types": patch
"@templatical/editor": patch
"@templatical/import-mjml": patch
---

Fix five renderer defects found in a full-package review:

- A paragraph's `paragraphSpacing` that isn't a finite number now renders with the built-in gap. A string value used to be written into `<mj-style>` unescaped, which could close it and add markup even with `allowHtmlBlocks: false`.
- A fractional `paragraphSpacing` (for example `4.5`, which the editor's spacing field accepts) now renders at its exact value under the class `tpl-rich-text-4_5`. The old class `tpl-rich-text-4.5` was an invalid selector, so no rule ever matched it and the gap fell back to MJML's 13px paragraph margin. It was never a working contract, so this is a fix, not a breaking change: integer gaps keep their classes (`tpl-rich-text-8`), and a custom paragraph renderer that calls `richTextGapClass` gets the new form automatically. `@templatical/import-mjml` reads both `tpl-rich-text-4_5` and the older `tpl-rich-text-4.5` back as a gap of 4.5.
- `resolveParagraphGap` moves to `@templatical/types`; `@templatical/renderer` still exports it. The editor canvas now uses it too, so a stored gap that isn't a finite number draws the built-in gap on the canvas, as it renders in the email.
- A menu block's `color` goes through `escapeCssValue`, like every other CSS-valued attribute, so a `;` in it can no longer add a CSS declaration.
- A decorative image no longer emits `role="presentation"` on `mj-image`. MJML accepts no `role` there: soft validation dropped it, and `validationLevel: "strict"` threw. The empty `alt` still marks the image decorative.
- A custom-block stylesheet keeps a `<` that opens no tag, so range media queries such as `@media (width < 600px)` match. A `<` that could open a tag is still rewritten: before a letter, the letter becomes its CSS escape (`(400px<width)` → `(400px<\77 idth)`, still the same query), and before `/`, `!` or `?` the `<` becomes `\3c `. A stylesheet still can't close its `<mj-style>`.
