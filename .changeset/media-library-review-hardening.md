---
"@templatical/media-library": patch
"@templatical/editor": patch
---

Fix `@templatical/media-library` defects found in a full review of the package (the editor embeds its media picker):

- An upload batch stores every file in the folder and template selected when it started, even if you navigate away or the template changes while it waits; batches dropped while one runs are queued and run in order with their own progress; a finished upload appears in the list only while its folder is still shown; and nothing runs after the library is closed.
- Standalone `init()` / `unmount()`: an instance's own `unmount()` tears down only that instance, and `unmount()` while `init()` is still loading cancels it, so the library doesn't mount after teardown.
- Every button declares `type="button"`, so the library's buttons no longer submit a `<form>` the host mounted it in.
- Enter or Space on a focused button inside a grid row, the edit dialog or the import dialog activates that button instead of the row's or dialog's shortcut.
- The grid loads the next page when the end of the list stays visible after a short page. A failed page is retried when the end of the list scrolls out and back in, never in a loop.
- The edit dialog recovers from a failed save instead of staying stuck, and after a file is replaced the submitted crop becomes the baseline, so a crop changed during the save is still sent on retry. A max size changed or cleared during that save makes the retry export again.
- The replace dialog can't be closed while a replacement is running.
