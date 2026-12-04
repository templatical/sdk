---
"@templatical/import-html": patch
---

Fix `@templatical/import-html` defects found in a full review of the package:

- Stylesheets resolve by importance, then selector specificity, then source order. An `!important` stylesheet rule beats a normal inline style, and resolved values carry no `!important` marker.
- An escaped quote inside a CSS string or `url()` no longer ends the declaration, an `@` inside a URL no longer starts an at-rule, and a `<!-- … -->` wrapper around a stylesheet no longer hides the `@media` block after it.
- A px `max-width` caps a px `width` when sizing columns.
- An image's CSS `width` wins over its HTML `width` attribute.
- A container's font styles wrap only real paragraphs and leave every other byte as written (`<pre>` content, merge tags, entities).
- A logo beside a call-to-action link keeps its own block, and a link around several images imports each image, sized against its column.
- A full-width painted band takes the email width from its fixed content table and applies its cell padding once: vertical padding on the wrapper, a dropped side inset reported `approximated`. A promoted wrapper cell keeps its inset.
- Content hidden with `display: none` is reported `skipped` (the import doesn't apply `@media` reveals) and no longer sets the email width. The hidden preheader source is still read and isn't reported.
- A nested painted band keeps the nearer wrapper and reports the outer paint it drops.
