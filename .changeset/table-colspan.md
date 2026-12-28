---
"@templatical/types": minor
"@templatical/core": minor
"@templatical/renderer": minor
"@templatical/editor": minor
"@templatical/quality": minor
"@templatical/import-mjml": minor
"@templatical/template-tools": minor
"@templatical/ai-kit": minor
---

Table cells can span columns. `TableCell.colSpan` (an integer from 2 to 1000; absent means 1) renders as `colspan` on the cell's `<td>` or `<th>`, and the cells it covers are left out of the row, as in HTML. `@templatical/types` adds `tableColumnCount(block)` (the widest row, counting spans) and `MAX_TABLE_COL_SPAN`; the first-party helpers `cellColSpan(cell)`, `rowSpanTotal(cells)` and `parseHtmlSpan(value)` are on `@templatical/types/internal`, which isn't covered by semver.

`changeTableSpan(block, rowId, cellId, change, defaultLocale)` merges or splits a cell in every language at once, and `canMergeTableCell` and `canSplitTableCell` (on `@templatical/types/internal`) check whether it can: a cell's `colSpan` is shared structure that a language layer can't override, and merging joins each language's own text. `@templatical/core`'s `useEditor` adds `changeTableSpan(blockId, rowId, cellId, change)`, one undo step, which works from any language view enabled for authoring; a non-default version absent from `localization.locales` is read-only and refuses it. A merge is refused past 1000 columns, and the merged translation is out of date when either cell's was out of date. Otherwise, when either cell showed its untranslated, non-blank default, it is out of date if it differs from the merged default and untranslated if it equals it.

In the editor, the cell toolbar has **Merge with next cell** and **Split cell**, and the properties panel's column count and its add and remove buttons count spans: removing the last column narrows a cell that spans into it.

A new structure rule, `structure.table-row-span-mismatch` (warning), reports a row whose cells span fewer columns than the table's widest row. The MJML importer keeps a cell's `colspan` and drops a `rowspan` other than 1, marking the table `approximated`. The template schema (`template-tools` and `ai-kit` copies) gains `colSpan`.
