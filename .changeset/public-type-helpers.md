---
"@templatical/types": minor
---

`@templatical/types` exports five helpers that were internal in 1.0, with the types they use:

- `parseColor(input)` reads hex, `rgb()`/`rgba()` and named colours into the spelling the editor stores, and tells an unset, transparent and unreadable value apart (`ParsedColor`).
- `migrateBlocks(blocks, schemaVersion)` brings a stored `Block[]`, such as a saved block's `content`, to the current version. Store `CURRENT_SCHEMA_VERSION` with the result.
- `parseFontFamilies(value)`, `formatFontFamilies(families)` and `isGenericFontFamily(family)` read and write a CSS `font-family` value (`FontFamily`).
