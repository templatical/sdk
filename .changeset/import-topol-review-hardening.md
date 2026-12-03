---
"@templatical/import-topol": patch
---

Fix `@templatical/import-topol` defects found in a full review of the package:

- A fully transparent `rgba()` colour is unset and a partly transparent one keeps its `rgba()` string; an unreadable alpha is unset, and every zero-alpha spelling gives a button a `transparent` fill instead of the default dark one.
- Named colours and social platforms ignore inherited keys, so a source `constructor` key changes nothing.
- Tag padding defaults (`mj-text`, `mj-button` and the rest) apply to every leaf, with the node's own padding winning.
- A paragraph keeps its node's `align` and `color`: alignment on its block elements (`justify` kept), colour on a span around each text run, without splitting a merge tag, comment or CDATA or overriding the content's own declaration.
- Two headings of one level import as a paragraph, and numeric character references in labels decode.
- A row that matches a preset but doesn't total 100% is reported `approximated`.
- When the source's primary language key isn't a language tag, the fallback language's translations become the base fields instead of being dropped.
