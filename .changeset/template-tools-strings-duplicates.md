---
"@templatical/template-tools": patch
---

`strings import` applies the last entry with text when a strings file lists the same field more than once, instead of aborting the whole import on the second entry's precondition. An entry without text never replaces a translation; it is reported as skipped.
