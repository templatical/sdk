---
"@templatical/types": minor
"@templatical/core": minor
"@templatical/template-tools": minor
---

Breaking changes:

- A block without `visibility` now counts as `{ desktop: true, mobile: true }` in language layers. A language-view `visibility` edit on such a block stores only the switch it changes, `l10n.<lang>.set["visibility.desktop"]`, instead of the whole `l10n.<lang>.set.visibility` object, and a later change to the default's other switch reaches that language. Read a language's visibility from the projection (`localizeBlock` or `resolveLocale`), not from `l10n.<lang>.set.visibility`.
- `updateBlockLocale` accepts `set` leaves `visibility.desktop` and `visibility.mobile` on a block without `visibility`, where it used to fail with `invalid_operation`. `writePath`, `pruneLocaleOrphans`, `validateTemplate` and `setDefaultLocale` resolve these leaves against the new `IMPLIED_LOCALE_DEFAULTS` export, so removing the default's `visibility` (`unset: ["visibility"]`) keeps them. Code that applies layers itself should start from `withImpliedLocaleDefaults(block)`.
- A language that stores the whole `visibility` object keeps it until an edit returns one of its switches to the default, which leaves only the other switch overridden.

A language-view edit never writes to the default's `visibility`, so it needs only that language's lock.
