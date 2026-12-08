---
"@templatical/import-mjml": patch
---

Import table cells as plain text. `TableCellData.content` is plain text that the renderer escapes, but `mj-table` cells and tables inside `mj-text` were imported as their inner HTML, so `<b>Total</b>` rendered with its tags visible and `a &amp; b` rendered as `a &amp;amp; b`. A cell's text is now decoded once. Line breaks, rules, block elements and nested tables become a space between their words. A table whose cells held markup is reported `approximated`, with a note that cell formatting and links were dropped.
