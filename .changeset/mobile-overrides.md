---
"@templatical/types": minor
"@templatical/ai-kit": minor
"@templatical/core": minor
"@templatical/renderer": minor
"@templatical/quality": minor
"@templatical/editor": minor
"@templatical/import-beefree": minor
"@templatical/template-tools": minor
---

Breaking changes:

- While the editor's viewport is `"mobile"` (`setViewport("mobile")`), core `updateBlock` now writes a change to padding, a block's own font size or alignment to `block.mobile` instead of the desktop field. To change the desktop value, call `setViewport("desktop")` before `updateBlock`, or apply an `updateBlock` operation with `applyOperations`, which never routes.
- An `updateBlockLocale` operation whose `set` writes `mobile` or a path under it now fails with `invalid_operation`, and `template-tools validate` reports such a layer: `mobile` is shared by every language. Write it with an `updateBlock` operation (`set: { mobile: { … } }`) instead.

Add mobile overrides: `block.mobile` (`MobileOverrides`) replaces a block's padding, font size or alignment on screens up to `MOBILE_BREAKPOINT_PX` (480px). `MOBILE_OVERRIDE_FIELDS` lists which block types take which field; `resolveMobileOverrides`, `applyMobileOverrides`, `routeMobileUpdate` and `mobileDesktopField` are exported from `@templatical/types`. A font size covers every run of text in the block, inline-sized text included. `mobile` is shared by every language: a language layer cannot override it (operations engine and `template-tools validate`).

The renderer writes each block's overrides as `!important` rules under one `@media (max-width: 480px)` block, on a `tpl-m-*` class added to the block's `css-class`. Templates without `mobile` render unchanged.

In the editor, with the viewport toggle on Mobile, the padding, font size and alignment controls edit `mobile` (core's `updateBlock` routes them while the viewport is mobile), each overridden field shows a Mobile marker and a reset, and title and paragraph get phone-only font size and alignment fields. The mobile canvas and the test-email preview show the mobile values.

New lint rule `structure.mobile-override-ignored` (warning) reports a `mobile` field phones never see: one the block type doesn't take, an unusable value, or a hero section's padding.

The BeeFree importer now maps a module's `descriptor.mobileStyle` padding, font size and alignment to `mobile` instead of dropping them; anything else it can't carry is named in a "Mobile styles dropped" note and makes the module `approximated` (an HTML fallback keeps its `html-fallback` status).
