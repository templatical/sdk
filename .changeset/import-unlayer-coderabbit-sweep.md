---
"@templatical/import-unlayer": patch
---

Fix Unlayer import gaps found in a whole-package review:

- `hideDesktop` / `hideMobile` on a content block or row now map to `Block.visibility`; they were dropped.
- A Lexical link whose URL fails `isSafeHtmlUrl` keeps its text without the link, and the entry is `approximated` with a warning naming the URL.
- An ordered list keeps its `start` number.
- Menu translations match items by `key` when every item has a unique one, instead of by position.
- A translation overrides only the fields the importer maps; a translation that isn't an object is dropped with a warning.
- Paragraph styles are validated and encoded before they are written into the `style` attribute.
- A tiny percentage image width keeps at least 1px, a non-finite px width takes the fallback, social platforms ignore inherited object keys, and a form emits no block.
- A node or row with no `values` imports instead of throwing.
