---
"@templatical/types": patch
"@templatical/core": patch
"@templatical/editor": patch
---

With collaboration, the editor sends no batch and asks for no block lock until the provider's first `join` settles. Before, they could go out while `join` was still running, so a backend that registers the session in `join` refused them. If `join` rejects, or the template closes first, unsent edits are still sent.
