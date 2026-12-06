---
"@templatical/types": minor
"@templatical/core": minor
"@templatical/template-tools": minor
---

Breaking changes:

- A block without `visibility` now counts as `{ desktop: true, mobile: true }` in language layers. A language-view `visibility` edit on such a block stores only the switch it changes, `l10n.<lang>.set["visibility.desktop"]`, instead of the whole `l10n.<lang>.set.visibility` object, and a later change to the default's other switch reaches that language. Read a language's visibility from the projection (`localizeBlock` or `resolveLocale`), not from `l10n.<lang>.set.visibility`.
- `updateBlockLocale` accepts `set` leaves `visibility.desktop` and `visibility.mobile` on a block without `visibility`, where it used to fail with `invalid_operation`. `writePath`, `pruneLocaleOrphans`, `validateTemplate` and `setDefaultLocale` resolve these leaves against the new `IMPLIED_LOCALE_DEFAULTS` export, so removing the default's `visibility` (`unset: ["visibility"]`) keeps them. Code that applies layers itself should start from `withImpliedLocaleDefaults(block)`.
- An existing whole-object override, `l10n.<lang>.set.visibility`, needs no migration and keeps rendering through `localizeBlock` and `resolveLocale`. It stays whole until an edit in that language changes `visibility`: returning one switch to the default (or `updateBlockLocale` with `unset: ["visibility"]` and `set` on the other leaf) leaves only the other switch, and an edit that clears `visibility`, or changes it to a value equal to the default, removes the override. Setting the value the override already holds is no change and keeps it.

A language-view edit never writes to the default's `visibility`, so it needs only that language's lock.
