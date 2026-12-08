---
"@templatical/editor": patch
---

Previews no longer show a block's edit-only empty state. In preview mode, the test-email dialog and saved-block previews, a block the email leaves out for its content (an image with no source, a video with no thumbnail, empty HTML, a blank paragraph, a menu, table or social block with nothing to show) now shows nothing, padding included, as in the sent email. A section column holding only such blocks keeps the email's placeholder height. The spacer's dashed guide, the table's empty-cell hint and a custom social icon with no image also stay out of previews.
