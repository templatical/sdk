---
"@templatical/editor": patch
---

`dist/bundle-stats.json` now counts one locale, English, in `lazyGzipBytes` / `lazyRawBytes` / `lazyFileCount`. A session loads one UI locale, so counting all of them made the lazy figure grow with every translation added. The other locale chunks are reported in two new fields, `otherLocalesGzipBytes` and `otherLocalesFileCount`. The static-import walk now also follows side-effect imports (`import "./x.js"`).
