---
description: lintStructure rules — duplicate block IDs, nested sections, section-column mismatches, empty sections or columns, heroes that render as regular sections, ignored column widths, mobile overrides phones never see, background images Outlook can't layer, custom social icons without an image, and table rows that end short of the table's columns — with severities and fixes.
---

# Structure rule catalog

The rules `lintStructure` ships. Each rule lives in `packages/quality/src/structure/rules/`; severity is user-overridable per [Options](../options).

## Tree integrity

| Rule | Default severity | Auto-fix | What it checks |
|---|---|---|---|
| `structure.duplicate-block-id` | error | — | Two or more blocks share the same `id`. Tree traversal, undo/redo, selection, and every block-by-ID operation rely on uniqueness; a duplicate corrupts them silently. Usually a sign of a broken import or a clone path that forgot to regenerate IDs. |
| `structure.nested-section` | error | — | A section block sits inside another section's column. The renderer rejects this — sections cannot nest — so the inner section silently drops out of the MJML output. Catches importer bugs and copy-paste accidents. |

## Section layout

| Rule | Default severity | Auto-fix | What it checks |
|---|---|---|---|
| `structure.section-column-mismatch` | error | — | The section's `columns` value implies a column count that doesn't match `children.length`. `"1"` expects 1 inner array, `"2"`/`"2-1"`/`"1-2"`/`"1-3"`/`"3-1"` expect 2, `"3"`/`"1-2-1"` expect 3, `"4"` expects 4. A mismatch means either the layout key or the children array is wrong — both yield broken render output. The editor's section toolbar rebalances `children` automatically when the layout changes; this rule catches data that bypassed the toolbar (imports, manual JSON edits, stale snapshots). |

## Content presence

| Rule | Default severity | Auto-fix | What it checks |
|---|---|---|---|
| `structure.empty-section` | warning | yes | A section has no columns, or every column is empty. Renders as a blank table row in most clients — wasted whitespace and an occasional visible padding gap. Auto-fix removes the section. |
| `structure.empty-column` | warning | — | A multi-column section has at least one column with no blocks. Renders awkwardly (uneven gaps, collapsed columns on mobile) and almost always means the author intended fewer columns. No auto-fix because the right answer (merge into a sibling vs. drop the section vs. change the `columns` layout) depends on intent. |
| `structure.hero-not-applied` | warning | — | A section has `hero` set but renders as a regular section: it has more than one column, no background image, or `height: "image"` without the image's size (a merge-tag URL, or an image added outside the editor). The message names which. Switch to one column, add the image, set a fixed height, or give the image its `naturalWidth` and `naturalHeight`. |
| `structure.column-widths-ignored` | warning | — | A section's `columnWidths` is ignored and the layout's split renders. `count`: the list length differs from the column count. `value`: a share is not a finite number above 0. The message names which. Give one positive number per column, or remove the widths. |

## Colours

| Rule | Default severity | Auto-fix | What it checks |
|---|---|---|---|
| `structure.color-invalid` | warning | — | A colour field cannot be read as hex, RGB, or a CSS named colour. Merge-tag values are skipped. Replace it with a supported colour or remove the field. |
| `structure.color-non-canonical` | info | yes | A readable colour uses a non-canonical spelling, such as `#abc` or `rgb(1, 2, 3)`. The fix writes lowercase `#rrggbb` or partial-alpha `rgba(r, g, b, a)`. |
| `structure.color-alpha` | info | — | A colour has partial alpha. It renders consistently only where the email client supports alpha; choose a solid hex if consistent appearance is required. |

## Mobile overrides {#mobile-overrides}

| Rule | Default severity | Auto-fix | What it checks |
|---|---|---|---|
| `structure.mobile-override-ignored` | warning | — | A block's [`mobile`](/guide/styling#mobile-overrides) sets a field phones never see. `type`: the block type doesn't take it (see `MOBILE_OVERRIDE_FIELDS` in `@templatical/types/internal`, not covered by semver). `value`: the value is unusable (a `fontSize` that isn't a finite number above 0, a `textAlign` other than `left`, `center` or `right`, a `padding` whose `top`, `right`, `bottom` and `left` aren't all finite numbers). `hero`: a hero section's padding, which keeps its desktop value because it sizes the hero. One warning per block names the fields that share the first reason found; the rest show once those are fixed. A block hidden on mobile is not reported. |

## Email client compatibility

| Rule | Default severity | Auto-fix | What it checks |
|---|---|---|---|
| `structure.wrapper-color-over-background-image` | warning | — | A section has a background image, and its wrapper (its own `wrapper`, or the layout band it sits in when the linted tree includes the layout) has a background color. Outlook on Windows paints the wrapper color over the section's image, so the image disappears there. Every other client layers them correctly. Remove the wrapper color, or move the image to the wrapper. |
| `structure.nested-background-image` | warning | — | A section and its wrapper both have a background image. Outlook on Windows can't nest the two VML fills MJML generates for them, and the layout breaks. Keep the image on one of them. |

## Social icons

| Rule | Default severity | Auto-fix | What it checks |
|---|---|---|---|
| `structure.social-icon-missing-image` | error | — | A custom social icon has no image URL, or only whitespace. The renderer omits it, so the link disappears. A merge-tag URL counts as present. Built-in platform icons are not checked. |

## Tables

| Rule | Default severity | Auto-fix | What it checks |
|---|---|---|---|
| `structure.table-row-span-mismatch` | warning | — | A table row whose cells, counting each cell's `colSpan`, fill fewer columns than the table's widest row. The table's column count is that widest row (`tableColumnCount`). The row renders as written and ends before the table's right edge. Add a cell, or widen a cell's `colSpan`, so every row fills every column. |
