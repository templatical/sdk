---
"@templatical/renderer": major
"@templatical/editor": major
"@templatical/template-tools": major
---

Breaking changes:

- `@templatical/renderer` no longer exports `resolveParagraphGap`; it stays in `@templatical/types/internal`, which is not covered by semver.
- `@templatical/renderer` no longer exports `getWidthPercentages` or `getWidthPixels`, which ignored `SectionBlock.columnWidths`. Use `sectionColumnPercents(section)` from `@templatical/types` for a section's percentages, or `COLUMN_LAYOUT_PERCENTS[layout]` for a preset. `getWidthPixels` has no public replacement.
- `@templatical/editor` no longer exports the `FontOption` type; no public signature used it.
- `@templatical/template-tools/live` no longer exports `processAlive`, `openBrowser`, `deepEqual`, `PID_FILE`, `pidfilePath`, `PidfileInfo`, `readPidfile`, `verifyLiveServer`, `IDENTITY_TIMEOUT_MS` or `LiveServerCheck`. They serve the `live` CLI command and have no replacement; `startBridge`, `startBridgePreferring` and `WORKING_DIR` stay.
