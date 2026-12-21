---
"@templatical/import-beefree": patch
"@templatical/import-chamaileon": patch
"@templatical/import-topol": patch
"@templatical/import-unlayer": patch
---

The Beefree, Chamaileon, Topol and Unlayer importers now refuse an export with a `null` or non-object row, column, block or list item, instead of crashing with a `TypeError` or silently dropping the entry. Chamaileon and Topol throw their usual invalid-template error; Beefree and Unlayer throw a new error that names the malformed entry.
