---
"@templatical/core": patch
"@templatical/editor": patch
---

With collaboration on, a title, paragraph or table cell no longer opens its text editor while another session holds the block's lock, and an open one closes when such a lock arrives. Before, the editor and its toolbar opened, or stayed open, and the text typed there was refused. In a language view, a lock on another language still leaves the block editable; the default view conflicts with every lock on the block.

When a lock arrives, typing the backend already accepted stays. Typing not sent yet is refused, and the editor now says "Your change wasn't saved", naming who is editing. Before, "… is editing this block" replaced that notice. In `useCollaboration`, `onNotice` therefore reports `selectionRefused` before the `editRefused` it causes.
