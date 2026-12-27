---
"@templatical/renderer": major
"@templatical/editor": major
"@templatical/template-tools": major
---

Breaking changes:

- `@templatical/renderer` no longer exports `resolveParagraphGap`; it stays in `@templatical/types/internal`, which is not covered by semver.
- `@templatical/renderer` no longer exports `getWidthPercentages`, which ignored `SectionBlock.columnWidths`. Use `sectionColumnPercents(section)` from `@templatical/types` for a section's percentages, or `COLUMN_LAYOUT_PERCENTS[layout]` for a preset.
- `@templatical/renderer` no longer exports `getWidthPixels`. No replacement. For a preset, the renderer uses exact fractions of the section's width (the render context's `containerWidth`, before wrapper or section padding): `width / 3` per column for `"3"`, `width / 3` and `2 * width / 3` for `"1-2"` and `"2-1"`; any other preset, `COLUMN_LAYOUT_PERCENTS[layout][i] / 100` × the width. For `columnWidths`, use `sectionColumnPercents(section)[i] / 100` × that width; its percentages are rounded to hundredths, so `"3"` read that way gives 199.98px, not 200px, at a 600px section width.
- `@templatical/editor` no longer exports the `FontOption` type; no public signature used it. Remove the import, and define an application-owned type if you need one.
- `@templatical/template-tools/live` no longer exports `processAlive`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
- `@templatical/template-tools/live` no longer exports `openBrowser`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
- `@templatical/template-tools/live` no longer exports `deepEqual`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
- `@templatical/template-tools/live` no longer exports `PID_FILE`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
- `@templatical/template-tools/live` no longer exports `pidfilePath`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
- `@templatical/template-tools/live` no longer exports `PidfileInfo`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
- `@templatical/template-tools/live` no longer exports `readPidfile`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
- `@templatical/template-tools/live` no longer exports `verifyLiveServer`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
- `@templatical/template-tools/live` no longer exports `IDENTITY_TIMEOUT_MS`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.
- `@templatical/template-tools/live` no longer exports `LiveServerCheck`, an internal of the `live` CLI command, with no replacement: drive the bridge with `templatical live`, `templatical live reload` and `templatical live stop`.

`startBridge`, `startBridgePreferring` and `WORKING_DIR` stay on `@templatical/template-tools/live`.
