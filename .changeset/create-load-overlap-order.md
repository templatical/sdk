---
"@templatical/core": patch
"@templatical/editor": patch
---

Overlapping `create()` and `load()` calls now land in the order they were made. Before, an answer that arrived late still changed the editor: a `create()` that answered after a newer `load()` attached the new template's id to the loaded template's content, so the next save wrote that content into the new template, and an older `load()` answering late replaced the newer template. An answer that arrives after a newer call's answer still resolves and still fires `onCreated` / `onLoaded`, but leaves the editor on the newer template.
