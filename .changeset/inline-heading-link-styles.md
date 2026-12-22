---
"@templatical/renderer": patch
"@templatical/import-mjml": patch
---

Title headings and links keep their designed size and colour in clients that drop `inherit` or the `<head>` stylesheet, such as Microsoft 365 Outlook on the web and Gmail (#1608).

- `renderToMjml` writes a title's `font-size` in px, its `color` (the block's, else `settings.textColor`), `line-height` and `font-family` on the `<h1>`–`<h4>` itself, where it wrote `inherit` before.
- Every link in title, paragraph and menu output carries `color` and `text-decoration` inline. The colour is `settings.linkColor`, else the nearest enclosing text colour, else the block's colour, else `settings.textColor`; the decoration follows `settings.linkUnderline` (a menu item's own `underline`). A colour or decoration the link sets itself is kept. The `<head>` `a { … }` rule stays as a fallback.
- `convertMjmlTemplate` reads this output back without storing those derived values: a heading or link value equal to the document cascade stays inherited, and an explicit `mj-text` attribute stays the block's own.
- `convertMjmlTemplate` sets `settings.textColor` from an `mj-all` colour when the `mj-text` default sets none, as MJML applies it.

Exported HTML for every template with titles or links changes; stored templates are unchanged.
