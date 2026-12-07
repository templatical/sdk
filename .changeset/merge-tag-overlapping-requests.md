---
"@templatical/editor": patch
---

With a host `mergeTags.onRequest` or `logic.onRequest` that cancels an earlier request when a newer one starts, a click on the newer chooser no longer closes the paragraph editor and drops the chosen tag. The editor now keeps a block in edit mode until every pending merge-tag or logic-tag request has settled, instead of until the first one does.
