---
"@templatical/import-unlayer": patch
"@templatical/import-easy-email-pro": patch
---

The Unlayer importer reads device hiding from `values._override.mobile.hideMobile` and `values._override.desktop.hideDesktop`, where current Unlayer designs keep it, on rows and content blocks. Before, it read only the top-level `hideMobile` and `hideDesktop` flags, so a block hidden on one device in a current design imported as visible on both. A top-level flag still counts in an older design: `hideMobile` when the design's `schemaVersion` is below 3 or missing, `hideDesktop` below 9 or missing, matching when Unlayer's editor moves them into `_override`. Tablet hiding and column hiding, which Templatical can't represent, are dropped with one warning each instead of silently, and a content block hidden on tablets that would be `converted` is `approximated` with a note (an HTML fallback keeps its status and gets the note; a skipped form gets neither).

The Easy Email Pro importer's warning for dropped `mobileAttributes` no longer says Templatical has no per-viewport padding: it says the importer doesn't map those values, so phones show the desktop values.
