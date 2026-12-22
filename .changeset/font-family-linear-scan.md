---
"@templatical/renderer": patch
---

Reading inline `font-family` and `font` declarations on paragraphs and titles no longer slows down quadratically on a long whitespace run inside the value. Output is unchanged.
