---
"@templatical/editor": patch
---

With collaboration on, an image block's Browse Media button and image drops, and a custom block's data-source button, are disabled on the canvas while another session holds the block's lock. Before, the upload, pick or fetch ran and its result was then refused, which could leave an unused file in your storage. In a language view, a lock on another language still leaves them usable; the default view conflicts with every lock on the block.

A pick, upload or fetch already running when the lock arrives is still submitted when it finishes: it is saved if the lock is gone by then, or refused with the "Your change wasn't saved" notice.
