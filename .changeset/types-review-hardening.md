---
"@templatical/types": patch
"@templatical/editor": patch
---

Fix `@templatical/types` defects found in a full review of the package:

- Templates created from one `templateDefaults` object no longer share its nested settings: adding a locale to one template no longer adds it to the others or to the defaults.
- Section block defaults give copied child blocks fresh ids, so two sections inserted from the same defaults no longer contain blocks with duplicate ids. A section created with `columns` and no `children` gets one empty column per column of the layout, instead of a single column.
- A font family name containing `"` is written with the CSS escape `\22 `, so it can't end a double-quoted `style` attribute. Before, `@templatical/import-html` and `@templatical/import-unlayer` wrote it unescaped into imported markup.
- `updateBlockLocale` rejects a section `wrapper` override for a section that already sits inside a wrapper, as `updateBlock` already did.
- `invertOperations` builds its undo guard from the keys an update actually applied, so an update with a `set` entry whose value is `undefined` no longer makes undo fail.
- `localeStrings` returns `targets`, each string's stored translation at extraction, as plain JSON. Pass it to `applyLocaleStrings` and a translation edited while the provider worked is rejected as `target_changed` instead of being overwritten by the late response; the editor passes it. Without `targets`, `applyLocaleStrings` behaves as before.
- `localeStrings` keeps a field's base text eligible when a parent override keeps that text and changes only something else, such as a link.
- A protected term masked in an HTML attribute must stay in that attribute; a translation that moves it into text is rejected as `tags_changed`.
- A merge-tag syntax regex with the `u` or `v` flag that matches an empty string no longer hangs extraction before an emoji.
