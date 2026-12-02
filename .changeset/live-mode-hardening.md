---
"@templatical/template-tools": patch
---

Fix three `templatical live` defects found in a full review of the live-mode code:

- With `--fetch`, a busy preferred port no longer sends the recipe's request twice. The bridge now binds its port first and runs the first fetch once, and every request waits for that fetch, so a page still never loads the sheet without the fetched state. Before, the port fallback started a second bridge, and both sent the request; a recipe that uses `POST` hit the endpoint twice.
- Editing a note (`PUT /annotations/<id>`) finds the note after the request body arrives. A `DELETE` of an earlier note, or a reload that consumes notes, landing while the body was in flight made the edit overwrite another note or leave an empty slot in the list. A note consumed that way now answers `404`.
- `--port` must be a whole number from 0 to 65535. Any other value is a usage error (exit 2) with a message naming the flag, instead of Node's raw `ERR_SOCKET_BAD_PORT`.
