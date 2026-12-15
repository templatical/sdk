---
"@templatical/renderer": patch
"@templatical/import-mjml": patch
---

Keep the gap around a menu's separator in classic Outlook for Windows (#1515). Outlook ignores horizontal padding on the separator's inline `<span>`, so the items and the separator ran together. A menu with two or more items now also renders, inside `<!--[if mso]>` conditional comments, as a one-row table whose separator cell carries `spacing` as padding; every cell declares the menu's font family, size, line height and colour, falling back to the template's `fontFamily` and `textColor`. Other clients get the same inline markup as before, and a build that strips comments falls back to it.

`RenderContext` takes an optional `documentText` (`DocumentTextDefaults`: `fontFamily`, `color`) after `contentWidth`; `renderToMjml` fills it from the template settings. The MJML importer reads a rendered menu with these comments back as a menu.

The MJML importer also keeps a rendered menu's bold items (written as `font-weight: bold`), a space or empty separator, and a spacing of 0, which it used to import as not bold, `|` and 10.
