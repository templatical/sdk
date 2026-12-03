---
"@templatical/import-chamaileon": patch
---

Fix `@templatical/import-chamaileon` defects found in a full review of the package:

- Named colours, social platforms and the normalized style maps ignore inherited keys, so a source `constructor` or `__proto__` key changes nothing.
- A fully transparent `rgba()` colour is unset; a partly transparent one keeps its `rgba()` string instead of turning opaque.
- Two headings of one level import as a paragraph, and a heading attribute holding `>` no longer leaks into the title.
- A `<br>` or block edge in a button label keeps the words apart.
- A lone box copies only a real fill onto its section; its padding, radius or a background image the section can't keep is reported, including a box with nothing to flatten.
- A long line-height note is truncated, and a non-string node type is reported as a string.
