---
"@templatical/import-beefree": patch
---

Fix `@templatical/import-beefree` defects found in a full review of the package:

- A button's link goes through `isSafeHtmlUrl`, like image and icon URLs. A `javascript:`, `vbscript:` or non-image `data:` link is dropped and the module is reported `approximated` with a note.
- A percentage image or video width is a share of the column's content box (after the section border and the column's side padding), so a 50% image in a padded half column no longer comes out wider than half its room.
- A `<` in text no longer stops merge-tag decoding unless it starts markup, and a literal `<` or `>` inside a merge tag survives when the markup around it is removed.
- Merge tags in an Icons module's `href`, `src`, `alt`, `title` and `target` keep `&`, `<` and `>` decoded, as the sender reads them; text outside merge tags stays escaped, and an escaped label stays text.
- An unknown module's paragraph or list payload is kept as HTML (`html-fallback`) instead of being dropped.
- Markup that splits a merge token in a button label (`{{ first<strong>_name</strong> }}`) is removed, skipping quoted attribute values, while operators and quoted text inside the token stay.
- A lone `>` in a button label or table cell is kept as text, as HTML shows it, instead of being dropped. A label whose bold part sits beside it imports at regular weight, `approximated` with the partial-bold note.
