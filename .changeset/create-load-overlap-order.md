---
"@templatical/core": patch
"@templatical/editor": patch
"@templatical/types": patch
---

Overlapping `create()` and `load()` calls now land in the order they were made. Before, an answer that arrived late still changed the editor: a `create()` that answered after a newer `load()` attached the new template's id to the loaded template's content, so the next save wrote that content into the new template, and an older `load()` answering late replaced the newer template. An answer that arrives after a newer call's answer was applied still resolves and still fires `onCreated` / `onLoaded`, but leaves the editor on the newer template; a contentless `create()` is passed over the same way once a load or a create with content has replaced the content it stored. Those callbacks therefore report what the provider did, not what is open. The header's save status now follows the open template too, and with collaboration a rename is sent again whenever overlapping answers leave the stored name in doubt.
