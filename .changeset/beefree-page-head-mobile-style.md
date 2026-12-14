---
"@templatical/import-beefree": patch
---

Read the head from `page.head`, where the Beefree editor saves it (#1498). The preheader and its translations under `page.head.meta` were dropped with no warning; a top-level `head` is still read when `page.head` is absent. `head.meta.lang` is now a fallback for the default language, and a non-blank `head.meta.subject`, `title` or `description` is reported with `Dropped metadata "<key>": the host owns this field.`

Report a module's dropped `descriptor.mobileStyle` (#1500). Templatical has no per-device padding, font size or alignment, so phones use the desktop style; a module whose `mobileStyle` sets a value that differs from its desktop style is now `approximated` with a note naming each dropped declaration, instead of `converted` with no note.
