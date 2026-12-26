---
"@templatical/core": patch
"@templatical/editor": patch
---

`create({ content })` now puts the content into the editor after the templates provider has created the template, as `load()` does. Before, it went in first, so a save or autosave while the request ran, or after it failed, wrote it over the template that was still open.
