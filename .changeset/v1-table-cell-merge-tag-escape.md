---
"@templatical/renderer": major
"@templatical/types": major
---

Breaking changes:

- Merge-tag and logic-tag values in a table cell that contain `<` or `>` are escaped, as in 0.x: a cell's `{% if a < b %}` reaches the HTML as `{% if a &lt; b %}`. Any other value, such as `{{ email }}` or `{{ x|default('y') }}`, is written as stored. Before this, a value the cell sanitizer kept entity-encoded in its attribute was decoded into live markup. Titles and paragraphs are unchanged.

`convertMergeTagsToValues(html, options?)` takes `{ escapeUnsafeValues?: boolean }`, typed as the new `ConvertMergeTagsOptions` exported from `@templatical/types`; the renderer turns it on for table cells.
