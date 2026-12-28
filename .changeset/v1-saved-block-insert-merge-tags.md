---
"@templatical/editor": patch
---

Inserting a saved block normalizes its merge tags the way a template load does: a bare `{{ token }}` in a title, paragraph or table cell becomes a merge-tag chip on insert. A saved block stored before 1.0 and migrated when the library loads used to insert its tokens as plain text.
