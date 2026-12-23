---
"@templatical/renderer": patch
"@templatical/import-mjml": patch
---

Links take the enclosing colour the cascade picks: a later `color: inherit` or `unset` takes the parent colour and an empty `color:` is ignored. A title whose paragraph font can't be copied onto the heading keeps its paragraph, so the font is no longer lost. The MJML importer reads colours back the same way, and a menu link's unreadable later colour no longer replaces a valid one.
