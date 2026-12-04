---
"@templatical/import-mjml": patch
---

Fix `@templatical/import-mjml` defects found in a full review of the package:

- An html-fallback holds the HTML its MJML draws instead of `mj-*` tags the renderer's `mj-text` prints as nothing. Carousels import as linked images (`approximated`), and unknown wrappers and a hero, section or wrapper nested in a column keep their images and text visible. The report note names the flattened tags.
- An `mj-button` whose label is only markup, such as an image, imports as linked HTML (`approximated`) instead of being dropped without a report entry.
- A `padding-*` attribute overrides its side of the `padding` shorthand, explicit `0` included; a blank one is ignored. The block's padding and the width used to size its contents now agree.
- Column percentages inside an `mj-group` resolve against the group, as MJML computes them.
- `{% if %}` / `{% endif %}` guards around a section or hero inside an `mj-wrapper` become its display condition instead of being dropped.
- A span counts as a menu separator only between two links, so leading or trailing prose no longer imports as a separator.
- An `mj-text` holding a heading or table beside other content splits into separate blocks in source order instead of dropping the prose or folding a table into a paragraph.
- An `mj-navbar`'s `base-url` is prefixed to each link's `href`, as MJML does, in the menu and in a flattened fallback. A fallback table keeps its `role`, and a social link with no icon, image or text shows its network name.
