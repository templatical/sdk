---
"@templatical/core": patch
---

A `visibility` edit in a language view now stores only the changed switch, so a later change to the default's other switch reaches that language.

Breaking changes:

- When a block has no `visibility`, a language-view edit to it first writes `{ desktop: true, mobile: true }` to the block itself (it renders the same as no `visibility`). The language layer then stores leaves such as `l10n.<lang>.set["visibility.desktop"]` instead of the whole `l10n.<lang>.set.visibility` object, and `mapLocalizedOperations` emits an `updateBlock` for the default `visibility` before the `updateBlockLocale`. Code that reads a language's visibility should read the projection (`localizeBlock` or `resolveLocale`), not `l10n.<lang>.set.visibility`.
- An existing whole-object override is split into leaves on the first edit in that language that turns one of its switches back to the default.
