---
"@templatical/import-html": minor
"@templatical/import-stripo": minor
"@templatical/import-beefree": minor
"@templatical/import-unlayer": minor
---

Breaking changes:

- In `@templatical/import-beefree` and `@templatical/import-unlayer`, an opaque `rgb()` or `rgba(…, 1)` now imports as 6-digit hex instead of as written, and an `rgba()` with an alpha of 0 imports as unset, so the block's default applies, instead of as written. Read `rgb()` colours from the imported template as hex. A colour that should stay invisible needs `transparent` where the block accepts it.

Fixes, keeping partly transparent colours on import as the Topol and Chamaileon importers already do:

- An `rgb()` or `rgba()` with an alpha between 0 and 1 keeps its CSS string in `@templatical/import-html` and `@templatical/import-stripo` instead of becoming opaque hex.
- An `rgba()` with an alpha of 0 is unset in `@templatical/import-html` and `@templatical/import-stripo`, like `transparent`; it used to import as black.
- `@templatical/import-stripo` reads a colour function written with spaces, such as `rgba(0, 0, 255, 0.4)`, in a border or a `background` shorthand.
