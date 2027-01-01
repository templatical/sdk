---
"@templatical/core": patch
"@templatical/editor": patch
---

With collaboration, `load()` of the template that is already open no longer puts back older content when a change was confirmed while the request ran. The canvas showed the older content, and `revision` went back with it, until the next change arrived.
