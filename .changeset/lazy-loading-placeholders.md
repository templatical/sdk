---
"@templatical/editor": minor
"@templatical/media-library": minor
---

Lazily loaded editor surfaces show a loading placeholder instead of a blank state while their code downloads.

- The AI chat and comments panels slide in as their frame (header and close button) over skeleton rows, then the panel replaces it in place.
- The test-email, save-block, saved-blocks browser, restore-version and media library dialogs show the backdrop and an empty frame at the dialog's size after 200ms. Escape or a backdrop click closes it. The dialog then replaces it without a second opening animation.
- The properties panel's Content, Settings and Issues tabs, the countdown toolbar and the saved-block preview show skeleton rows after 200ms.
- A title or paragraph keeps showing its text while the rich-text editor downloads, instead of going blank on double-click. A press outside the block or Escape cancels the pending edit.
- Hovering or focusing the button that opens a surface starts its download early: the AI and Comments header buttons, Test email, the saved-blocks rail entry and every media Browse button. Selecting a title or paragraph starts the rich-text editor's download. A version preview starts the restore dialog's, and a pick session the save dialog's.

`MediaLibraryModal` emits a new `ready` event once its locale's strings have loaded; from then on it renders whenever `visible` is true. Its new `skipEntrance` prop skips the panel's scale-in, for a host that showed its own loading frame first.
