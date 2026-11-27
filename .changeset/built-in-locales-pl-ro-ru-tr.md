---
"@templatical/editor": minor
"@templatical/media-library": minor
"@templatical/quality": minor
"@templatical/types": minor
---

`init({ locale })` accepts `pl`, `ro`, `ru` and `tr` (Polish, Romanian, Russian, Turkish), which fell back to English before. The editor, the media library and `@templatical/quality`'s issue messages and vague-text dictionaries ship all four. The new translations are machine-drafted and reviewed; native-speaker corrections are welcome.

Counted strings in every locale follow that language's plural rules. The selection bar reads "1 block selected" / "2 blocks selected" instead of "2 block(s) selected", media usage reads "Used in 2 templates", French shows "0 réponse" for a thread with no replies, and German shows "vor 1 Tag".

`@templatical/types` exports `PluralString` (`{ one, few?, many?, other }`) and `plural(entry, count, locale, params?)`, which picks a form with `Intl.PluralRules` and falls back to `other`.
