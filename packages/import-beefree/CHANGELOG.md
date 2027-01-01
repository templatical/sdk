# @templatical/import-beefree

## 1.1.0

### Patch Changes

- Updated dependencies [7f7dde9]
  - @templatical/types@1.1.0

## 1.0.3

### Patch Changes

- @templatical/types@1.0.3

## 1.0.2

### Patch Changes

- @templatical/types@1.0.2

## 1.0.1

### Patch Changes

- @templatical/types@1.0.1

## 1.0.0

### Major Changes

- 2edc56a: Breaking changes:

  - A table cell's `content` is inline HTML instead of plain text, and `renderToMjml` no longer escapes it. Content that writes cells by hand escapes `&`, `<` and `>` in cell text (`a &amp; b`). Stored templates and saved blocks without a `schemaVersion` are converted on load by schema step 1, which escapes `&`, `<` and `>` in each cell's text and keeps its `data-merge-tag` and `data-logic-merge-tag` spans as the 0.x renderer found them, so they render the same text as before.
  - The Beefree, MJML and Easy Email Pro importers store a cell's inline markup instead of its plain text. A cell's paragraphs, lists or nested table become line breaks, other elements and styling a cell element can't carry are dropped, and unsafe link addresses are removed, reported `approximated`. A `<` inside a `{{ }}`, `{% %}` or `{# #}` token is read as a tag and filtered when a `>` closes it inside the token. Otherwise it stays as written, unless the tag an HTML parser would read from it, which runs to the next `>` past the token or to the end of the cell, is an unknown element or carries an event handler, a URL, a style or a quoted value: then the `<` is escaped. Write comparisons with spaces (`a < b`).

  Table cells hold rich text.

  - In the editor, clicking a cell edits it with the paragraph toolbar's inline controls: bold, italic, underline, strike, sub- and superscript, font, size, colour, highlight, letter spacing, links, merge tags and logic tags. Enter adds a line break, Tab and Shift+Tab move to the next and previous cell, and Escape finishes. A cell has no paragraphs, lists or alignment of its own.
  - Merge tags typed or loaded into a cell become tags, as in a paragraph, in the base rows and in translated cell text. A cell stored before 1.0 becomes a tag on its first load: `useEditor` and `useCollaboration` take `normalizeMigrated(content)`, called on loaded content after migration, and the editor normalizes merge tags there.
  - The link and accessibility linters read links in table cells: `link.*` rules, `a11y.link-vague-text`, `a11y.link-empty`, `a11y.link-href-empty` and `a11y.link-target-blank-no-rel`, whose fix adds `rel="noopener"` in every cell.
  - The importers turn source HTML into what a cell holds with `toTableCellHtml(html)` from `@templatical/types/internal`, which is not covered by semver. It has no public replacement: content you write by hand escapes cell text as described above.

- 2edc56a: Breaking changes:

  - Colour writers store opaque values as lowercase `#rrggbb` and partial alpha as `rgba(r, g, b, a)`. Compare or persist the canonical form instead of the source spelling.
  - Core editor updates omit an unset optional colour field and store an unset required colour as `""`; treat both as unset and use `"transparent"` to override inheritance.
  - Importers store recognized colours in canonical form: for example, `red` becomes `#ff0000`, `chartreuse` becomes `#7fff00`, and uppercase hex becomes lowercase. The MJML importer now retains partial alpha as `rgba()`. Update comparisons against imported colour strings.
  - Easy Email Pro preserves an explicit alpha-zero button fill or divider colour as `"transparent"` instead of using a factory colour. Treat it as transparent in imported templates.
  - Importers treat an alpha that rounds to zero at three decimals as transparent. Button fills store `"transparent"`. An undrawn divider (alpha that rounds to 0, a `none` or `hidden` style, or zero width) now imports as a `SpacerBlock` whose height is its vertical padding plus any transparent border width, reported `converted`; at 0px it produces no block and is `skipped`, except in Stripo, whose `es-spacer` keeps its 24px default when no height, padding or border width can be read. Callers match on `SpacerBlock`, not `DividerBlock`.
  - Quality checks `rgb()` and named colours for contrast and adds `structure.color-invalid`, `structure.color-non-canonical`, and `structure.color-alpha`. Review lint severities and apply the canonical spelling fix where appropriate.
  - `@templatical/template-tools`' `runQualityLint` and the CLI's `validate` report the same three rules. A stored colour that isn't canonical now adds a `structure.color-non-canonical` issue to `validate` output; `structure.color-non-canonical` is info and `structure.color-invalid` a warning, so neither changes the exit code. There is no replacement for the old output: treat the new issues like any other lint result, or store canonical colours. A library caller can apply the fix each `color-non-canonical` issue carries; the CLI applies nothing, so edit the stored colour to the canonical spelling that `validate --json` reports in the issue's `fix.description`.
  - `LintPatchContext` gains a required `getBlock`; callers that apply fixes themselves supply it by returning the block with that id from their current content, as the linted language shows it: `resolveLocale(content, contentLocale)` when `lintTemplate` ran with a `contentLocale`. Returning the default-language block makes a fix write default-language text over a translation. The writers must write the same language: for a non-default language, apply fixes through core's `useEditor` after `setActiveLocale(contentLocale)`.

- 2edc56a: Breaking changes:

  - Replace `new SdkError(message, statusCode?, code?, details?)` with `new SdkError(message, { statusCode, code, details, cause })`.
  - Replace `new ThrottledError(message, retryAfterMs, code?, details?)` with `new ThrottledError(message, { retryAfterMs, code, details, cause })`.
  - Replace `error.isNotFound` with `error.statusCode === 404`.
  - Replace `error.isUnauthorized` with `error.statusCode === 401`.
  - Replace `error.isServerError` with `(error.statusCode ?? 0) >= 500`.
  - Refusals formerly thrown as plain `Error` by editor mounting and lifecycle methods now use `SdkError` with `container_not_found`, `invalid_operation`, `not_ready`, or `unmounted`.
  - Missing render methods and renderer packages now throw `SdkError` with `render_unavailable`.
  - Invalid importer source now throws `SdkError` with `invalid_source`.
  - Provider gates and invalid configuration now throw `SdkError` with `provider_disabled`, `not_ready`, or `invalid_config`.
  - Invalid AI request input now throws `SdkError` with `invalid_request` in process; its 422 wire response remains `{ message }` without a code. Codeless AI error responses leave `error.code` undefined except 429, which uses `rate_limited`.
  - Import `SdkError` as a value and `SdkErrorOptions` as a type from `@templatical/editor`.

- 2edc56a: Breaking changes:

  - `ConversionStatus`, `ImportReportEntry`, `ImportReport` and `ImportResult` now live in `@templatical/types`. Every `@templatical/import-*` package re-exports them, so `import type { ImportResult } from "@templatical/import-unlayer"` (and the same import from the other seven packages) still resolves, to that one definition.
  - `ImportReportEntry.beeFreeModuleType` → `sourceType`.
  - `ImportReportEntry.unlayerContentType` → `sourceType`.
  - `ImportReportEntry.sourceTag` → `sourceType`.
  - `ImportReportEntry.templaticalBlockType` → `blockType`.
  - `ImportResult.customFonts` is now required (an empty array when the source names none).
  - `convertBeeFreeTemplate` and `convertUnlayerTemplate` accept a JSON string. Text that is not JSON throws `SdkError` with code `invalid_source`.

### Patch Changes

- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
- Updated dependencies [2edc56a]
  - @templatical/types@1.0.0

## 0.67.10

### Patch Changes

- Updated dependencies [b8a2401]
  - @templatical/types@0.67.10

## 0.67.9

### Patch Changes

- @templatical/types@0.67.9

## 0.67.8

### Patch Changes

- @templatical/types@0.67.8

## 0.67.7

### Patch Changes

- @templatical/types@0.67.7

## 0.67.6

### Patch Changes

- 6d7004b: The Beefree, Chamaileon, Topol and Unlayer importers now refuse an export with a `null` or non-object row, column, block or list item, instead of crashing with a `TypeError` or silently dropping the entry. Chamaileon and Topol throw their usual invalid-template error; Beefree and Unlayer throw a new error that names the malformed entry.
- @templatical/types@0.67.6

## 0.67.5

### Patch Changes

- @templatical/types@0.67.5

## 0.67.4

### Patch Changes

- Updated dependencies [df11f89]
  - @templatical/types@0.67.4

## 0.67.3

### Patch Changes

- @templatical/types@0.67.3

## 0.67.2

### Patch Changes

- @templatical/types@0.67.2

## 0.67.1

### Patch Changes

- @templatical/types@0.67.1

## 0.67.0

### Minor Changes

- 3a409bd: Breaking changes:

  - An `updateBlockLocale` operation whose `set` writes `mobile` or a path under it now fails with `invalid_operation`, and `template-tools validate` reports such a layer: `mobile` is shared by every language. Write it with an `updateBlock` operation (`set: { mobile: { … } }`) instead.

  Add mobile overrides: `block.mobile` (`MobileOverrides`) replaces a block's padding, font size or alignment on screens up to `MOBILE_BREAKPOINT_PX` (480px). `MOBILE_OVERRIDE_FIELDS` lists which block types take which field; `resolveMobileOverrides`, `applyMobileOverrides` and `mobileDesktopField` are exported from `@templatical/types`. A font size covers every run of text in the block, inline-sized text included, except a run whose inline `font-size` is marked `!important`. `mobile` is shared by every language: a language layer cannot override it (operations engine and `template-tools validate`).

  The renderer writes each block's overrides as `!important` rules under one `@media (max-width: 480px)` block, on a `tpl-m-*` class added to the block's `css-class`. Templates without `mobile` render unchanged.

  In the editor, a Mobile section in the properties panel edits `mobile`: padding, font size and alignment, whichever the block type takes. Each set field shows a Mobile marker and a reset; the rest of the panel edits the block's own values in either viewport. The canvas shows the mobile values in the Mobile viewport, and the test-email preview once its viewport switch is on Mobile. Core's `updateBlock` refuses a `mobile` change while any language holds a lock on the block.

  New lint rule `structure.mobile-override-ignored` (warning) reports a `mobile` field phones never see: one the block type doesn't take, an unusable value, or a hero section's padding.

  The BeeFree importer now maps a module's `descriptor.mobileStyle` padding, font size and alignment to `mobile` instead of dropping them; anything else it can't carry is named in a "Mobile styles dropped" note and makes the module `approximated` (an HTML fallback keeps its `html-fallback` status).

### Patch Changes

- Updated dependencies [3a409bd]
  - @templatical/types@0.67.0

## 0.66.4

### Patch Changes

- 6163ffb: Keep a row's full-width band when it is the same colour as the row's content. A row whose `container.style` and `content.style` share a `background-color` lost its band, so the colour covered only the content box and the page background showed either side: a black ticket on a white page had white strips at both edges. The band is now kept as `wrapper.backgroundColor` with `fullWidth: true` whenever the page background differs. A band the colour of both the content and the page is still left off, since it draws nothing. On a row with a content background image, the matching band is left off with a warning, because Outlook on Windows paints a band colour over the row's image.
- @templatical/types@0.66.4

## 0.66.3

### Patch Changes

- f1c154e: Request bold and italics for a Google Fonts family that names no styles. Beefree lists web fonts as `https://fonts.googleapis.com/css?family=Montserrat`, which serves weight 400 only, so `<strong>` text rendered regular wherever the font loaded. On a `fonts.googleapis.com` `/css` or `/css2` URL, such a family is now returned in `customFonts` with regular, bold and both italics (`css?family=Montserrat:400,400i,700,700i`, or `:ital,wght@0,400;0,700;1,400;1,700` on `css2`), so its URL can differ from the source's `page.body.webFonts[].url`. A family that names its styles, and any other URL, is kept as written.

  Keep a row's own padding. `content.style` `padding-top`, `padding-right`, `padding-bottom` and `padding-left` were dropped, so a footer band that pads its columns collapsed to the height of its text. The padding now becomes the section padding, and modules are sized inside it: a multi-column row lays its columns out within it, and a single-column row adds its column's padding to it.

- @templatical/types@0.66.3

## 0.66.2

### Patch Changes

- @templatical/types@0.66.2

## 0.66.1

### Patch Changes

- 001c8fe: Read the head from `page.head`, where the Beefree editor saves it (#1498). The preheader and its translations under `page.head.meta` were dropped with no warning; a top-level `head` is still read when `page.head` is absent. `head.meta.lang` is now a fallback for the default language, and a non-blank `head.meta.subject`, `title` or `description` is reported with `Dropped metadata "<key>": the host owns this field.`

  Report a module's dropped `descriptor.mobileStyle` (#1500). Templatical has no per-device padding, font size or alignment, so phones use the desktop style; a module whose `mobileStyle` sets a value that differs from its desktop style is now `approximated` with a note naming each dropped declaration, instead of `converted` with no note.

- @templatical/types@0.66.1

## 0.66.0

### Patch Changes

- @templatical/types@0.66.0

## 0.65.3

### Patch Changes

- @templatical/types@0.65.3

## 0.65.2

### Patch Changes

- Updated dependencies [cb6c212]
  - @templatical/types@0.65.2

## 0.65.1

### Patch Changes

- @templatical/types@0.65.1

## 0.65.0

### Minor Changes

- 1cc2701: Breaking changes:

  - In `@templatical/import-beefree` and `@templatical/import-unlayer`, an opaque `rgb()` or `rgba(…, 1)` now imports as 6-digit hex instead of as written, an `rgba()` with an alpha of 0 imports as unset, so the block's default applies (a Beefree button fill stays `transparent`), and a partly transparent colour is spelled `rgba(r, g, b, a)` with a numeric alpha, all where both used to keep the string as written. Read `rgb()` colours from the imported template as hex. A colour that should stay invisible needs `transparent` where the block accepts it.

  Fixes, keeping partly transparent colours on import as the Topol and Chamaileon importers already do:

  - An `rgb()` or `rgba()` with an alpha between 0 and 1 is kept as `rgba(r, g, b, a)` in `@templatical/import-html` and `@templatical/import-stripo` instead of becoming opaque hex. All four importers read a percentage alpha (`50%` is `0.5`) and spell a partly transparent colour one way, so a Stripo band and page written differently but equal no longer add a wrapper.
  - An `rgba()` with an alpha of 0 is unset in `@templatical/import-html` and `@templatical/import-stripo`, like `transparent`; it used to import as black.
  - `@templatical/import-stripo` reads a colour function written with spaces, such as `rgba(0, 0, 255, 0.4)`, in a border or a `background` shorthand.
  - In `@templatical/import-beefree` and `@templatical/import-unlayer`, a text, label or button-fill colour with an alpha of 0 makes the item `approximated`, with a note naming the colour it imports as, since the source drew nothing there.

### Patch Changes

- Updated dependencies [d59a757]
- Updated dependencies [c43b9f9]
  - @templatical/types@0.65.0

## 0.64.2

### Patch Changes

- a5750a4: Fix `@templatical/import-beefree` defects found in a full review of the package:

  - A button's link goes through `isSafeHtmlUrl`, like image and icon URLs. A `javascript:`, `vbscript:` or non-image `data:` link is dropped and the module is reported `approximated` with a note.
  - A percentage image or video width is a share of the column's content box (after the section border and the column's side padding), so a 50% image in a padded half column no longer comes out wider than half its room.
  - A `<` in text no longer stops merge-tag decoding unless it starts markup, and a literal `<` or `>` inside a merge tag survives when the markup around it is removed.
  - Merge tags in an Icons module's `href`, `src`, `alt`, `title` and `target` keep `&`, `<` and `>` decoded, as the sender reads them; text outside merge tags stays escaped, and an escaped label stays text.
  - An unknown module's paragraph or list payload is kept as HTML (`html-fallback`) instead of being dropped.
  - Markup that splits a merge token in a button label (`{{ first<strong>_name</strong> }}`) is removed, skipping quoted attribute values, while operators and quoted text inside the token stay.
  - A lone `>` in a button label or table cell is kept as text, as HTML shows it, instead of being dropped. A label whose bold part sits beside it imports at regular weight, `approximated` with the partial-bold note.

- @templatical/types@0.64.2

## 0.64.1

### Patch Changes

- Updated dependencies [a9a0166]
- Updated dependencies [7f72b89]
  - @templatical/types@0.64.1

## 0.64.0

### Patch Changes

- Updated dependencies [c81a556]
- Updated dependencies [842268a]
  - @templatical/types@0.64.0

## 0.63.5

### Patch Changes

- Updated dependencies [eb57dad]
- Updated dependencies [a0d6940]
  - @templatical/types@0.63.5

## 0.63.4

### Patch Changes

- @templatical/types@0.63.4

## 0.63.3

### Patch Changes

- @templatical/types@0.63.3

## 0.63.2

### Patch Changes

- Updated dependencies [f658642]
  - @templatical/types@0.63.2

## 0.63.1

### Patch Changes

- Updated dependencies [5bc6b4a]
  - @templatical/types@0.63.1

## 0.63.0

### Patch Changes

- Updated dependencies [08a36b4]
  - @templatical/types@0.63.0

## 0.62.2

### Patch Changes

- c5bdc2b: Report warnings, error messages and the unsupported-module comment spell the vendor Beefree. `convertBeeFreeTemplate`, `ConvertBeeFreeOptions` and `BeeFreeTemplate` are unchanged.

  An invalid template throws `Invalid Beefree template: missing page.rows. Ensure you are passing a valid Beefree JSON export.` A module with no HTML to keep becomes `<!-- Unsupported Beefree module: <type> -->`. Warnings that name the vendor, including the five-column flatten warning, say Beefree.

- @templatical/types@0.62.2

## 0.62.1

### Patch Changes

- @templatical/types@0.62.1

## 0.62.0

### Patch Changes

- Updated dependencies [451aa06]
  - @templatical/types@0.62.0

## 0.61.0

### Patch Changes

- @templatical/types@0.61.0

## 0.60.4

### Patch Changes

- @templatical/types@0.60.4

## 0.60.3

### Patch Changes

- f2e84fe: A plain `<code>` around one merge tag without `data-bee-type` drops its plain leading space again, wherever it sits: `SIM-Karten:<code> {{anzahl}}</code>` imports as `SIM-Karten:<code>{{anzahl}}</code>`.

  BeeFree's own HTML export writes a plain `<code>` without that space. Version 0.60.2 kept it after text, adding a space absent from BeeFree's export. BeeFree's export keeps the space after text for a `<code data-bee-type="mergetag">` chip, so chips keep the 0.60.2 rule.

- @templatical/types@0.60.3

## 0.60.2

### Patch Changes

- 2a3475d: The BeeFree importer keeps two kinds of content it used to lose:

  - **Dynamic images.** A non-empty `image.dynamicSrc` merge tag becomes the image block's `src`, and the static `image.src` becomes its editor-only `placeholderUrl`. BeeFree's own HTML export uses `dynamicSrc`, so the import is reported `converted`. Before, the merge tag was dropped and the image showed BeeFree's placeholder file, or nothing.
  - **The space before a merge tag.** A `<code data-bee-type="mergetag">` chip, or a plain `<code>` around one token, keeps its plain leading space unless the text before it already ends in whitespace or it starts a block (no visible text since the start, a `<br>` or a block element tag), so `Hallo<code data-bee-type="mergetag"> {{contact.first_name}}</code>` imports as `Hallo {{contact.first_name}}`. This reverses the padding trim added in 0.55.0 (#1094), which dropped that space everywhere: BeeFree's own export keeps it.

- @templatical/types@0.60.2

## 0.60.1

### Patch Changes

- 314646d: Fix the custom social icon regression from 0.60.0 (#1214): a BeeFree custom social icon keeps its own image and link inside the social row.

  This replaces 0.60.0's website mapping, which turned such an icon into the generic `website` icon and dropped its image. It keeps what 0.58.0 kept, the file and the link, now inside the row instead of as a separate image block after it.

  A `type: "custom"` icon, or an icon-set icon whose network has no Templatical platform (Spotify, Vimeo, SoundCloud…), becomes a custom icon in the same social block, in source order: `imageUrl` is the original file, `url` its link (a `mailto:` or `tel:` prefix is kept), and `alt` the icon's alt, then title, then name. It is reported `converted`. A custom upload keeps its own artwork even when it is named after a platform Templatical has, so a custom "Xing" icon stays a custom icon with its image. Known networks from BeeFree's icon sets still import as Templatical's platform icons.

  Only an icon with no usable image file still becomes a platform icon: the recognised one, or `website`, reported `approximated` with a note naming the icon. Icon-set shapes and tones, spacing and the 4px gap under the row are unchanged.

- Updated dependencies [314646d]
- Updated dependencies [314646d]
  - @templatical/types@0.60.1

## 0.60.0

### Minor Changes

- 6f5fbb7: A button label can set its line height, and a wrapped label keeps it on every line.

  `ButtonBlock.lineHeight` is the label's line height as a multiple of its font size. Omit it and the button renders at `BUTTON_LINE_HEIGHT` (1.2), as a stored button does today. `buttonLineHeight(block)` is that value, or 1.2 when the stored number is not finite and above 0. The renderer writes it on `mj-button` as a percentage (`2` is `line-height="200%"`), and the canvas uses the same number, so each wrapped line gets it. The toolbar's Line height control offers the same stops as a paragraph; choosing 1.2 clears the field.

  The BeeFree importer and the MJML importer read `line-height` into `lineHeight`: a percentage is that number over 100, a unitless number is itself, and a px length is that many pixels divided by the font size, rounded to two decimals. A value that rounds to 1.2, or that is missing, unreadable or not above 0, leaves the field unset. BeeFree no longer imitates a taller line box by adding padding; `buttonPadding` is the source padding as read.

- 6f5fbb7: A button can take a percentage of its column.

  `ButtonBlock.width` accepts a percentage such as `"40%"`. The renderer writes that string on `mj-button` as `width="40%"` and adds the `tpl-button-full` class, so the link fills the button. In the editor, Custom width has a px | % control. The BeeFree importer and the MJML importer store a percentage between 0 and 100 as that string; `100%` stays `"full"`. `parsePercentWidth` reads a stored percentage, and `roundHundredths` rounds a share to two decimals.

- 6f5fbb7: A section can set each column's share of the row. The section settings show one percentage field per column, and the canvas draws that split.

  `SectionBlock.columnWidths` is one number per column. The numbers are scaled to 100, so `[1, 1, 2]` is 25% / 25% / 50%, and the last column absorbs the rounding so the row totals 100. It overrides the layout preset. `columns` still sets how many columns there are. A length that doesn't match, or a value that isn't a finite number above 0, is ignored: the preset's split renders, and `structure.column-widths-ignored` names the reason. The BeeFree importer and the MJML importer store a 2–4 column ratio that isn't a preset as the even layout plus these widths. Five or more columns still flatten.

### Patch Changes

- 6f5fbb7: BeeFree text imports drop an empty formatting paragraph before styles are applied, HTML modules keep the browser's line height and word breaking, and a button metric or custom social icon that cannot be kept is reported approximated.

  A `<p>` whose source holds an element other than a span, and no ink, is dropped before the style pass, so TinyMCE's empty `<strong>` no longer comes back as a blank line. A descendant that draws a box keeps its paragraph when that style pass runs. An HTML module's wrapper sets `line-height:normal` and `word-break:normal` next to the 16px size, because BeeFree sets none of them and `mj-text` would otherwise force `line-height:1` and `word-break:break-word`. An explicit button `line-height` of `Nem` is stored as that ratio, any other button line-height or width that cannot be kept is reported approximated, and a custom social icon stays in the same row as the generic website icon.

- 299c709: Re-importing a BeeFree template keeps module hide flags, drops a no-line-box paragraph only when it holds an element other than a span, preserves a blank paragraph's space, centres HTML modules, and keeps a non-breaking space between merge tags.

  `descriptor.computedStyle.hideContentOnMobile` or `hideContentOnDesktop` set to `true` or `"true"` sets `visibility` (`{ desktop, mobile }`) on that module's block and on every extra block the module produces.

  A `<p>` in a text, paragraph or list module that has no line box is dropped after merge-tag chips are unwrapped only when it contains an element other than `<span>`. An empty `<p>`, or one that holds only empty `<span>` elements, is kept.

  A blank `paragraph` module (`paragraph.html` empty, whitespace only, or blank by `isBlankRichText` after conversion) imports as a `spacer` whose `height` is the rounded sum of `padding-top`, the line box and `padding-bottom`, with `styles.padding` at 0 on every side.

  Non-blank HTML-module content is wrapped as `<div style="font-family:<body font>;font-size:16px;text-align:center" align="center">…</div>`. `font-family` is the page body font and is omitted when the body sets none; `font-size` is `16px`, the browser default BeeFree leaves in place.

  A merge-tag chip that holds only whitespace keeps each non-breaking space as `&nbsp;` outside the token, and collapses each other whitespace run to one plain space.

  A button whose fill is transparent imports with `backgroundColor` set to `"transparent"`.

- f25f9ec: BeeFree social rows keep a known icon shape when the colour variant is new, and they keep the 4px gap under the icons.

  An unlisted `circle-*`, `rounded-*`, `square-*` or `squared-*` set imports as that shape in brand colours and is reported approximated, a named set with no matching shape stays the solid brand icons and is reported approximated, and the social block's bottom padding includes the 4px line-box strut BeeFree leaves under its inline-block icon table, which MJML's `font-size:0px` column cell would otherwise drop.

- c98f659: The BeeFree importer removes a `<code data-bee-type="speciallink">` link chip and keeps its inner HTML, including the link, as written.

  A merge-tag chip is still unwrapped to its token, and any other `<code>` stays.

- Updated dependencies [6f5fbb7]
- Updated dependencies [6f5fbb7]
- Updated dependencies [6f5fbb7]
  - @templatical/types@0.60.0

## 0.59.2

### Patch Changes

- Updated dependencies [0a6f8eb]
  - @templatical/types@0.59.2

## 0.59.1

### Patch Changes

- Updated dependencies [f1ef192]
  - @templatical/types@0.59.1

## 0.59.0

### Patch Changes

- 72f1292: Read the Menu, Table and Video modules in the shape BeeFree exports (`IPluginModuleMenu`, `IPluginModuleTable` and `IPluginModuleVideo` in BeeFree's `bee.ts`). The importer read keys BeeFree never writes, so a real menu or table imported with no content and a video lost its thumbnail and width.

  - **Menu**: items come from `descriptor.menuItemsList.items` (`text`, `link.href`, `link.target`), the font, color and alignment from `descriptor.style`, the link color from `computedStyle.linkColor`, and the separator from `computedStyle.separator` (none when BeeFree writes none). `spacing` is half of `computedStyle.menuItemsSpacing` `padding-left` plus `padding-right`. A vertical layout is noted. Menu translations are read from `menuItemsList.translations` or the module's `translations`.
  - **Table**: rows come from `table.content.headers` then `table.content.rows`. The first header row is the header row, with `headersBackgroundColor`; a header styled differently from Templatical's bold header, extra header rows, borders that differ by side and dashed or dotted borders are `approximated` with a note. The four `border-*` sides become one `borderWidth` and `borderColor`. `font-family` is now carried. A cell's paragraphs and line breaks become one space, so `<p>First</p><p>Second</p>` reads `First Second`.
  - **Video**: `thumbSrc` is the thumbnail in `thumbnail` mode; `embedded` and `custom` mode are `approximated`, and a video with no thumbnail on a link other than YouTube or Vimeo adds a `report.warnings` entry. The width (`computedStyle.width`, else `style.width`) follows the image width rule, so `100%` is `"full"` instead of 600px, and the alignment comes from `computedStyle.class`.

  An explicit `0px` font size, item spacing or border is kept; only a missing or unreadable value takes the default.

- Updated dependencies [4c545b1]
  - @templatical/types@0.59.0

## 0.58.0

### Patch Changes

- 9f25448: Skip a BeeFree spacer whose height is an explicit 0px, reported as `skipped`, instead of importing it as a 24px spacer. A spacer with a missing, unreadable or negative height now imports at BeeFree's 60px default rather than 24px. In an Icons module, an explicit `0px` `itemsSpacing` no longer falls back to the legacy `itemSpacing` key.
- e6fd340: Preserve social icon scheme prefixes (`mailto:`, `tel:`, `sms:`) and keep custom social icons as images with their original file and link during Beefree imports.
- @templatical/types@0.58.0

## 0.57.2

### Patch Changes

- Updated dependencies [27eb4be]
  - @templatical/types@0.57.2

## 0.57.1

### Patch Changes

- fb2afae: Preserve explicit zero and shorthand padding on BeeFree buttons, with longhands taking precedence. Let an entirely bold label override any button style weight; import missing or unreadable weights as regular otherwise, and note lost partial bold formatting.
- 81da2d1: BeeFree multi-column rows now convert outer column edges and matching top or bottom sides into section borders; painted column backgrounds, inner borders, and overlapping row borders still warn.
- 36bc74f: cloneBlock serializes a block tree once and remints IDs throughout the copy.
  MJML table inference imports only rows owned by the outer table and keeps nested table markup inside its cell.
  HTML layout table classification stops at the first content tag or cell with an element child.
  Topol unsupported nodes are preserved as compact JSON.
  Topol social imports each platform and URL pair once and notes how many repeats it dropped.
  Chamaileon report notes quote at most 80 characters of document expressions and values, adding an ellipsis when truncated.
  Easy Email Pro report notes quote at most 80 characters of document attribute values, adding an ellipsis when truncated.
  Easy Email Pro makes a `$var()` replacement only while the attribute stays within 65,536 characters; a reference that would exceed that stays verbatim and counts as unresolved, and literal text is never cut.
  BeeFree keeps a text or social-icon `font-weight` only when it is `normal`, `bold`, `bolder`, `lighter`, a CSS-wide keyword or a number from 1 to 1000, and drops a text `font-family` stack over 256 characters with an approximated note.
- Updated dependencies [36bc74f]
- Updated dependencies [c05e2a8]
  - @templatical/types@0.57.1

## 0.57.0

### Patch Changes

- ad58b8e: The canvas draws a button at the same height as the export (#1144). The renderer now writes `line-height="120%"` explicitly; compiled HTML is unchanged.
- 59a17bc: The Unlayer, BeeFree and Topol importers check for a repeated warning in constant time, so a design with thousands of languages no longer slows the import quadratically. The Chamaileon importer looks up variable references in a table built once per document. The renderer escapes control characters in a block's type and id before it logs the missing-renderer warning. `templatical live` answers 400 to a request target it can't parse, where it used to exit.
- Updated dependencies [ad58b8e]
- Updated dependencies [0bdfeac]
- Updated dependencies [0511bb6]
- Updated dependencies [a2f3ed8]
  - @templatical/types@0.57.0

## 0.56.1

### Patch Changes

- @templatical/types@0.56.1

## 0.56.0

### Minor Changes

- 2466654: Breaking changes:

  - Imported sections can now have `columns: "4"`, `"1-3"`, `"3-1"` or `"1-2-1"`. A four-cell row from HTML, Unlayer or Stripo that used to flatten into one column now keeps four columns. Callers that read `section.columns` or count `children` must handle these values and four child arrays.
  - The over-limit warning now says Templatical supports up to four columns, and folding importers fold rows of five or more columns onto `"4"` instead of `"3"`. Callers that match the old warning text or expect three columns after a fold must update.

  Importers map source rows onto the four new section layouts. Four equal columns become `"4"`, 25/75 becomes `"1-3"`, 75/25 becomes `"3-1"`, and 25/50/25 becomes `"1-2-1"`. A ratio that is not exact snaps to the nearest of the nine layouts and keeps that importer's existing note. Stripo rows keep the equal layout for their column count. Unequal px widths, on a plugin frame or a compiled column, are reported approximated, and a column with no readable width is named in that note when the readable widths differ. Rows with more than four columns still flatten or fold into the last column, and the warning says Templatical supports up to four columns.

- f9de817: Breaking changes:

  - An imported full-width section whose only background is the source band now carries that colour and image on `section.wrapper` (`backgroundColor`, `backgroundImage`, with `fullWidth: true`) instead of `section.styles.backgroundColor` and `section.backgroundImage`. Code that reads an imported section's background must also read `section.wrapper`.
  - When an imported section keeps its own background image, the Chamaileon, Stripo, HTML and Unlayer importers no longer apply the source band colour, because Outlook desktop paints a wrapper colour over that image. There is no replacement colour. Chamaileon, Stripo and HTML report the section `approximated` with a note; Unlayer names the dropped colour in `report.warnings`. The BeeFree importer keeps a distinct container colour on the wrapper, and Topol, MJML and Easy Email Pro move the colour together with the image.

  Importers map a source full-width background band onto `section.wrapper` with `fullWidth: true`, so the colour and image run to the window edge and the content stays at the email width.

  BeeFree row container backgrounds, Unlayer row backgrounds (`backgroundImage.fullWidth` not `false`), Chamaileon `fullwidth` bands, Topol and MJML and Easy Email Pro `full-width="full-width"`, Stripo stripes around an inner body, and an HTML 100% table wrapped around a fixed-width table all set that flag. A full-width section whose only background is the band moves that background onto the wrapper and leaves the section background unset. Content-area backgrounds stay on the section. When the section keeps its own background image, the band colour is left off the wrapper and the import notes it, because Outlook desktop paints a wrapper colour over that image; the band image still goes on the wrapper. A Stripo stripe with no inner body keeps its colour on the section.

### Patch Changes

- Updated dependencies [5744da5]
- Updated dependencies [f9de817]
- Updated dependencies [2466654]
- Updated dependencies [be84dd0]
  - @templatical/types@0.56.0

## 0.55.0

### Minor Changes

- 200ab00: A real-design audit of the BeeFree importer found it converts every design but loses fidelity and, in one case, breaks Twig at send time. This release closes the gaps it found.

  - **Merge tags.** HTML character references inside `{{ }}`, `{% %}` and `{# #}` are decoded, so `&#39;`, `&quot;` and `&gt;` no longer reach Twig or Liquid (`&nbsp;` inside a token becomes a plain space). A double quote inside a token in an HTML attribute stays encoded as `&quot;`. References outside a token stay encoded. BeeFree's `<code data-bee-type="mergetag">` wrapper is removed so the token keeps its formatting and no longer renders monospace. A chip that holds only a space becomes one plain space; a leading space before a single token in a chip is dropped.
  - **Text.** Line-height (a percentage becomes a unitless ratio), letter-spacing and per-link colour are kept, and module text styles also apply to lists, headings and divs. The module font size is written on each paragraph, list and heading element so the line box matches. A paragraph module keeps `computedStyle.paragraphSpacing` (zero when absent), a blank paragraph stays one empty line, and a list imports BeeFree's list box inline (zero margins, indent from `liIndent`).
  - **Headings.** The heading level is the title level whose size is nearest the BeeFree font size, with the exact size on the text. A level more than 1px off is reported approximated.
  - **Layout.** A single-column row keeps its column padding, background and border on the section; a multi-column row adds each column's padding to its modules and warns when a column background or border is dropped. A fully transparent column background is unset, so it does not replace the row background and does not warn. A row's container background becomes a band as wide as the email. Hide-on-mobile and hide-on-desktop set visibility, `rowColStackOnMobile: false` keeps 2- and 3-column sections side by side, and a row border maps to the section border. Column ratios with no exact layout and row widths that differ from the email width are named in the warnings.
  - **Buttons.** A label line-height above 120% of the font size is split into top and bottom padding. `width: 100%` becomes full width, a px width stays pixels and a drawn border is kept. Font weight maps to the nearest `fontWeight` (`regular`, `medium`, `bold`). A letter-spacing or a percentage width other than 100% is not carried: the button is reported approximated with one short note.
  - **Images.** An image in a multi-column section that the renderer would widen on mobile imports with `fluidOnMobile: false`, because BeeFree does not stretch it.
  - **Social and fonts.** A social icon whose id is a UUID is recognised from its name or link host, and an unknown network is kept as an image or a link. A link or image with a rejected scheme is dropped; a recognised icon then uses `#`. Social icons keep alignment, spacing, size and a circle, rounded or square set. `convertBeeFreeTemplate` returns `customFonts` (`{ name, url }[]`) from web fonts that have a URL, and warns only when a used font has no URL and is not a system stack.

- e784e63: `SocialPlatform` includes `xing`. Social icon blocks can use a XING icon, drawn from the same glyph as the other platforms, in the editor and in every rendered style and tone.

  BeeFree, MJML, Stripo, Unlayer, Topol and Chamaileon imports map a Xing icon onto `xing`. A BeeFree icon is recognized from its id, name, alt, title or a `xing.com` link, instead of being kept as an image.

### Patch Changes

- e784e63: A 7/12 or 5/12 BeeFree column row imports as an even two-column section. When a snapped column is narrower than its grid share, the shortfall comes back from the padding that faces the next column, so a one-line footer stays one line.
- ed7d96f: Two importer corrections.

  - **Beefree.** When a 7/12 or 5/12 row snaps to an even split, the padding returned to a column no longer changes what a module displays. A 240px image keeps its width, a lone icon, divider, video and button keep theirs, and text still gets the padding back. Column padding a snapped column keeps, including padding only on its outer edge, still narrows the room an image is measured in, so an image as wide as that room is full width.
  - **Stripo.** A social icon is identified by the file name of its `src`, not by the host or folders of the URL, so `https://xing.com.evil.example/icons/other.png` stays a website link. A URL with no file name, such as `https://xing.com.evil.example?file=other.png`, stays a website link too; the query and hash are not the file name. An icon whose name matches no network becomes a website icon, and that social block is reported approximated.

- Updated dependencies [200ab00]
- Updated dependencies [9151730]
- Updated dependencies [e784e63]
  - @templatical/types@0.55.0

## 0.54.2

### Patch Changes

- Updated dependencies [a72fbd8]
  - @templatical/types@0.54.2

## 0.54.1

### Patch Changes

- @templatical/types@0.54.1

## 0.54.0

### Minor Changes

- 6c932cd: `convertBeeFreeTemplate()` imports images at the width BeeFree shows them, keeps spacing dividers invisible, and converts the Icons module, addons and empty modules.

  - **Image width (#1069).** An `autowidth` image is sized like a `fixedwidth` one, from `computedStyle.width` (its file's width capped at the column), and is `"full"` only when that reaches the image's room. A 111px `autowidth` logo in an 800px template imported at full width; it now imports at `111`. A `computedStyle.width` written as a number (`187.5`, in older exports) is read too, and `computedStyle.class` `fullwidth` imports as `"full"`. A percentage under `100%` becomes that share of the room in px, reported `approximated` with a `note`.
  - **Dividers that draw no line (#1070).** A divider whose `border-top` is 0 wide, `none`, `hidden` or transparent (`transparent`, or an alpha of 0 such as `rgba(0, 0, 0, 0)`) becomes a `spacer` whose height is its top and bottom padding plus a transparent border's width (a negative padding counts as 0, as CSS drops it), reported `converted` with a `note` naming the height. One that adds up to 0px produces no block and is reported `skipped`. These imported as visible lines: `0px solid transparent` as a 1px black line, `10px solid transparent` as a 10px black bar.
  - **Icons module (#1071).** `mailup-bee-newsletter-modules-icons` with one icon and no text becomes an `image` at `computedStyle.iconHeight`. Any other Icons module becomes an HTML table with the icons, their text and links, reported `html-fallback` with the `note` `Icons module rebuilt as an HTML table.` Both replace an empty `<!-- Unsupported BeeFree module -->` comment.
  - **Addons (#1071).** `mailup-bee-newsletter-modules-addon` converts as the module whose payload it carries (`image`, `html`, `heading`, `paragraph`, `text`, `list`, `button`, `divider`, `menu` or `iconsList`). An image addon links to `image.href` only; GIPHY's `image.url` is the GIF's page and isn't imported.
  - **Empty modules.** `mailup-bee-newsletter-modules-empty`, and an Icons module with no icons, produce no block and are reported `skipped` with `templaticalBlockType: null`.

  Rules and tables: the [BeeFree migration guide](https://docs.templatical.com/guide/migration-from-beefree). Check an imported template with `template-tools validate imported.json`.

### Patch Changes

- @templatical/types@0.54.0

## 0.53.0

### Minor Changes

- cef9348: Importers keep the source's languages

  - Every importer takes `defaultLocale?: string` and sets `settings.locale` from the language the source declares (`<html lang>`, `<mjml lang>`, Beefree's `language.value`, Topol's primary `langs` entry), else from `defaultLocale`, else `"en"`. Unlayer JSON declares no default language, so pass `defaultLocale`.
  - Beefree module `translations`, Unlayer `values._languages` and Topol `translations` become language versions.
  - Each language or key an importer drops, and each subject, title or description left to the host, gets a `report.warnings` entry.
  - Unlayer converts Lexical `textJson` and `paragraph` content to paragraph blocks instead of the HTML fallback.

  The mappings follow the vendors' documented JSON, checked 2026-10-28; real multilingual exports weren't available to test against. Check an import with `template-tools validate imported.json --locale <tag>`, and see the [Beefree](https://docs.templatical.com/guide/migration-from-beefree#languages), [Unlayer](https://docs.templatical.com/guide/migration-from-unlayer#languages) and [Topol](https://docs.templatical.com/guide/migration-from-topol#languages) guides.

### Patch Changes

- Updated dependencies [cef9348]
  - @templatical/types@0.53.0

## 0.52.1

### Patch Changes

- Updated dependencies [2da7d6a]
  - @templatical/types@0.52.1

## 0.52.0

### Patch Changes

- Updated dependencies [9881028]
- Updated dependencies [72d142d]
  - @templatical/types@0.52.0

## 0.51.1

### Patch Changes

- @templatical/types@0.51.1

## 0.51.0

### Patch Changes

- @templatical/types@0.51.0

## 0.50.0

### Patch Changes

- Updated dependencies [61518b7]
- Updated dependencies [3af9072]
  - @templatical/types@0.50.0

## 0.49.0

### Patch Changes

- Updated dependencies [588b367]
  - @templatical/types@0.49.0

## 0.48.0

### Patch Changes

- 10ca348: Size an image by its height with the aspect ratio locked. When the image file's size is known, the image settings show a link toggle on the Height row, on by default: typing a height sets the width from the file's ratio, and a height that would make the image wider than its column sets it to Full width, with a note of the height it lands at. Under the lock the stored `height` stays unset, because a stored height squashes an image on any phone narrower than its width (MJML shrinks the width and keeps the height).

  `ImageBlock` gains optional `naturalWidth` / `naturalHeight`, the file's own size, which is never rendered. A media pick fills them from the asset's `width` / `height`, and `MediaResult` gains optional `width` / `height` so an `onRequestMedia` widget can pass them too. The Unlayer and BeeFree importers fill them from the source file. Without them the editor measures the image while it is selected and stores the size only with the edit that uses it, so opening a template never marks it dirty. Editing `src` clears a stored size. An image whose stored height stretches it opens unlocked, and turning the lock on clears that height.

- f1c1955: Imported images come in at the width the source email shows them, and every importer decides `width: "full"` by one rule. A missing width, `100%`, or a px width that reaches the image's room (its column less its own side padding, and border where the importer reads one) is `"full"`; a narrower px width stays px; a percentage under `100%` becomes px of the room and is reported `approximated`, since a px width keeps its size on a phone.

  - **Unlayer** read `src.width`, the uploaded file's size, so every image imported at that size: a logo Unlayer shows at `maxWidth: "11%"` of a 700px body came in at 1600px, full width. It now reads `autoWidth` and `maxWidth`. `src.height`, the file's height, is no longer imported, so the image keeps its aspect ratio, and a missing width is `"full"` instead of 600px.
  - **BeeFree** read `image.width` and `image.height`, the file's size, so a 1920 × 466 hero shown across a 600px column imported as 600 × 466, stretched to more than three times its height, and a logo shown at 172.5px imported at 254px. It now reads `computedStyle` (`autowidth` is `"full"`, otherwise `computedStyle.width`), never imports the file's height, and takes the alignment from `computedStyle.class` when the image has no `text-align`.
  - **Easy Email Pro** ignored an image's `width`, so every sized image imported as full width.
  - **HTML** (and **Stripo**, which uses it) imported a missing or `100%` width as 600px, and let the `height` attribute win over a `height: auto` style, pinning a height the email doesn't show.
  - **MJML** turned a px width into `"full"` only when it equalled the column exactly; **Topol** and **Chamaileon** compared against the column without the image's padding.

- Updated dependencies [10ca348]
- Updated dependencies [d329c13]
- Updated dependencies [d6641bc]
  - @templatical/types@0.48.0

## 0.47.0

### Minor Changes

- 51d5cfd: Importers bring section and wrapper background images across

  Importers used to drop a section's background image, mostly without a word in the report, so a hero banner arrived as a plain colour. Each one now maps it onto the `backgroundImage` field sections and wrapper bands already have.

  - **MJML, Topol, Easy Email Pro:** `background-url` with its size, position and repeat, on `mj-section` / `standard-section`, and on `mj-wrapper` / `standard-wrapper` / page header and footer bands as `wrapper.backgroundImage`.
  - **Unlayer:** a row's `backgroundImage`; the body's is dropped with a warning.
  - **BeeFree:** a row's `content.style` image; the `container.style` band's image while the content area is unpainted.
  - **Chamaileon:** a fullwidth's `contentBackgroundImage`, a lone box's image, and the band's while the content area is unpainted; the body's is dropped with a warning.
  - **HTML:** `background-image`, the `background` shorthand and the `background` attribute on tables and cells, nearest first; a page image is dropped with a warning. A `background` shorthand's colour is now read too, so `background: #222 url(…)` keeps its `#222`.
  - **Stripo:** structure, body, container and stripe images, nearest first. "A background image was not imported." is gone, because the image now maps or is reported specifically. An `es-wrapper` page image is dropped with a warning.

  An attribute the source leaves out takes the source's own default, so an image paints where it did. A size, position or repeat with no exact keyword maps to the nearest one, with a note: the entry is `approximated`, or, for Unlayer and BeeFree rows, which have no entry, a line in `report.warnings`. Column images move up to the section when the row has one column or every column shares the image, and are otherwise dropped with a note naming the columns. A full-width band image goes to the section only when the content area doesn't cover it. Stripo and Chamaileon drop a band colour that would paint over the section's image in Outlook desktop. An image painted behind several sections is copied onto each, and the report notes it.

  Heroes (`mj-hero`, Easy Email Pro's `standard-hero`) keep their current mapping.

### Patch Changes

- Updated dependencies [fb6c024]
- Updated dependencies [f8018d8]
- Updated dependencies [2797f5e]
- Updated dependencies [7afcadf]
- Updated dependencies [4d0870d]
  - @templatical/types@0.47.0

## 0.46.0

### Patch Changes

- f24888a: Imported templates keep their font fallbacks. Every importer used to cut a `font-family` stack down to its first family, so `Montserrat, Trebuchet MS, sans-serif` became `Montserrat`, and a mail client without Montserrat fell back to its own default (Times New Roman in Outlook on Windows). This included paragraph text, which the importers style with an inline span. The whole stack is now kept, with double-quoted names re-quoted in single quotes. A stack that is exactly a built-in font's own, such as `Arial, sans-serif`, is still stored as the bare name, since the renderer expands it back the same way. Easy Email Pro's page font used to be kept as written, so a value such as `inherit` became the template font; a value a browser would ignore now falls back to the default font.

  The renderer now adds `defaultFallbackFont` after a single font it doesn't know, such as `Helvetica Neue` or `Inter` without a matching custom font, in the template font and in title, button, menu and table blocks: `'Helvetica Neue', Arial, sans-serif` instead of a bare `Helvetica Neue`. A full stack is emitted as written, and built-in and custom fonts are unchanged.

  `@templatical/types` exports the font-stack helpers the renderer, editor and importers now share: `parseFontFamilies`, `normalizeFontStack`, `canonicalFontStack`, `firstFontFamily`, `quoteFontFamily`, `formatFontFamilies`, `isGenericFontFamily` and `BUILT_IN_FONT_STACKS`. The editor's font selects use them, so a quoted family containing a comma is labelled by its full name, and an invalid value such as `inherit, Arial` shows as no font.

- Updated dependencies [9d97f4d]
- Updated dependencies [c395ecf]
- Updated dependencies [f24888a]
  - @templatical/types@0.46.0

## 0.45.0

### Patch Changes

- Updated dependencies [347c2b0]
  - @templatical/types@0.45.0

## 0.44.3

### Patch Changes

- @templatical/types@0.44.3

## 0.44.2

### Patch Changes

- @templatical/types@0.44.2

## 0.44.1

### Patch Changes

- @templatical/types@0.44.1

## 0.44.0

### Patch Changes

- Updated dependencies [841cb38]
  - @templatical/types@0.44.0

## 0.43.3

### Patch Changes

- @templatical/types@0.43.3

## 0.43.2

### Patch Changes

- @templatical/types@0.43.2

## 0.43.1

### Patch Changes

- @templatical/types@0.43.1

## 0.43.0

### Patch Changes

- be4ac17: BeeFree imports keep divider widths, fonts and link colour

  - **A divider keeps its width.** `100%` imported as a 100px line. A missing width or `100%` now imports as `"full"`, any other percentage stays a percentage such as `"50%"` (clamped to 0–100%, kept to two decimals), and a px width stays px unless it reaches its column's content width, the column less the divider's own padding, where it becomes `"full"`. Templatical centres every divider, so a partial-width divider that BeeFree aligns left or right is reported `approximated`, and so is a clamped or unreadable width.
  - **A CSS-wide keyword is no longer a font.** BeeFree's paragraph modules write `font-family: inherit`, which became a font of its own on the block, and the sent email fell back to the client's default face. `inherit`, `initial`, `unset` and `revert` now leave a title, button or menu font unset, so it follows `settings.fontFamily`, and a paragraph gains no `font-family` span. In a colour, the same keywords and `none` read as unset.
  - **The link colour carries over.** `page.body.content.computedStyle.linkColor` maps to `settings.linkColor`. Links are underlined: BeeFree sets underlines per link, and every import turned the document-wide underline off before.
  - **The body width and text colour carry over.** BeeFree exports keep the body width in `page.body.content.computedStyle.messageWidth`, which now maps to `settings.width`, with `style.width` as the fallback; every real export imported at 600px before, and dividers are now measured against the real width. `page.body.content.style.color` maps to `settings.textColor`, `#1a1a1a` when unset. A heading, menu or table with no colour of its own now follows it instead of carrying `#1a1a1a`, and a paragraph keeps a colour span only where its colour differs from the body's.

- Updated dependencies [be4ac17]
  - @templatical/types@0.43.0

## 0.42.1

### Patch Changes

- @templatical/types@0.42.1

## 0.42.0

### Patch Changes

- Updated dependencies [5758c24]
- Updated dependencies [cb82f7e]
  - @templatical/types@0.42.0

## 0.41.0

### Patch Changes

- @templatical/types@0.41.0

## 0.40.0

### Patch Changes

- Updated dependencies [b7ff7d9]
  - @templatical/types@0.40.0

## 0.39.4

### Patch Changes

- @templatical/types@0.39.4

## 0.39.3

### Patch Changes

- @templatical/types@0.39.3

## 0.39.2

### Patch Changes

- @templatical/types@0.39.2

## 0.39.1

### Patch Changes

- @templatical/types@0.39.1

## 0.39.0

### Patch Changes

- Updated dependencies [a2b4cde]
  - @templatical/types@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [67cd83d]
  - @templatical/types@0.38.0

## 0.37.0

### Patch Changes

- @templatical/types@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [d8e38e4]
  - @templatical/types@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [703193a]
  - @templatical/types@0.35.0

## 0.34.3

### Patch Changes

- @templatical/types@0.34.3

## 0.34.2

### Patch Changes

- @templatical/types@0.34.2

## 0.34.1

### Patch Changes

- @templatical/types@0.34.1

## 0.34.0

### Patch Changes

- @templatical/types@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [d76c343]
  - @templatical/types@0.33.0

## 0.32.0

### Patch Changes

- @templatical/types@0.32.0

## 0.31.0

### Patch Changes

- @templatical/types@0.31.0

## 0.30.0

### Minor Changes

- e2790cc: Image blocks take a corner radius

  Sections, section wrappers and buttons can round their corners. Images could not, so there was no way to build a round avatar or portrait. The usual workaround — a rounded section behind the image — rounds the section and leaves the image's square corners sitting on top of it.

  `ImageBlock.borderRadius` is a new optional number of pixels. Leave it out (or set `0`) for square corners, which is what every existing block already renders, so nothing changes for templates that don't ask for a radius.

  For a circle, use a square image and a radius of at least half its width. `999` is the usual shorthand.

  The three importers now read an image's `border-radius`, so a rounded avatar survives the trip across. Because the block stores pixels only, a percentage — `50%`, the idiomatic way to write a circle — resolves against the dimensions the source template stated, taking the shorter side so a wide image becomes a pill rather than gaining a radius larger than its own height. A percentage on an image whose width the template never stated is dropped rather than resolved against the importer's fallback width.

  One caveat: Outlook on Windows ignores `border-radius` and shows square corners. Treat it as a nice-to-have rather than something a layout depends on.

### Patch Changes

- Updated dependencies [39c7c1e]
- Updated dependencies [e2790cc]
  - @templatical/types@0.30.0

## 0.29.1

### Patch Changes

- @templatical/types@0.29.1

## 0.29.0

### Patch Changes

- Updated dependencies [09f6136]
  - @templatical/types@0.29.0

## 0.28.1

### Patch Changes

- @templatical/types@0.28.1

## 0.28.0

### Minor Changes

- 2cacdbc: Image and video blocks take an explicit height

  Reported on #594: the editor had no height input for images. It wasn't a missing control — `ImageBlock` had nowhere to put a height, so neither the toolbar, the canvas, nor the renderer could carry one.

  `ImageBlock.height` and `VideoBlock.height` are new optional pixel numbers. Absent means the height is derived from the width, which is the existing behaviour and stays the default for every template: no migration, and a new block still keeps its aspect ratio.

  The toolbar control has two modes — Auto and Custom — rather than a bare number field, because `Number("")` is `0` and a stored `0` has to stay distinguishable from "no opinion". Custom seeds 200px; switching back to Auto clears the field. Empty, zero and negative input keep the last valid height instead of committing, the same guard the custom width input carries (#259).

  The renderer emits `height="Npx"` on `mj-image`, and omits the attribute entirely when unset so MJML applies its own `auto`. The px suffix is load-bearing: `height` is a Unit attribute accepting only `px` or `auto`, so a bare number is a validation error and MJML drops it silently. Compiled through MJML, the value lands in both the `<img>` inline style (webmail) and its `height` attribute (Outlook) — locked by `mjml-image-height-roundtrip.test.ts`.

  All three importers now carry a source height across instead of dropping it: `import-html` from the `<img>`'s `height` attribute or its `height` style, `import-unlayer` from `src.height`, `import-beefree` from `image.height` — plus the BeeFree video thumbnail's `style.height`. `auto` and any non-positive value are read as "no height", which is what a responsive source template means by them. Nothing gains a default: an imported template with no stated height still derives it from the width, exactly as before.

  Width and height together **stretch** the image; they never crop. `object-fit` is unsupported in Outlook and most email clients, so the editor canvas stretches identically rather than previewing a crop the inbox won't deliver.

### Patch Changes

- Updated dependencies [2cacdbc]
  - @templatical/types@0.28.0

## 0.27.6

### Patch Changes

- @templatical/types@0.27.6

## 0.27.5

### Patch Changes

- @templatical/types@0.27.5

## 0.27.4

### Patch Changes

- @templatical/types@0.27.4

## 0.27.3

### Patch Changes

- @templatical/types@0.27.3

## 0.27.2

### Patch Changes

- @templatical/types@0.27.2

## 0.27.1

### Patch Changes

- Updated dependencies [18f6b38]
  - @templatical/types@0.27.1

## 0.27.0

### Patch Changes

- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
  - @templatical/types@0.27.0

## 0.26.3

### Patch Changes

- @templatical/types@0.26.3

## 0.26.2

### Patch Changes

- Updated dependencies [4b976a8]
  - @templatical/types@0.26.2

## 0.26.1

### Patch Changes

- Updated dependencies [a95274c]
  - @templatical/types@0.26.1

## 0.26.0

### Minor Changes

- 753262e: Add an alignment option to the button block (#536).

  `ButtonBlock` gains `align: "left" | "center" | "right"`, surfaced in the button toolbar as the same sliding control image, video, social, title, menu and table already use. The renderer passes it through to `mj-button`'s native `align` attribute, and the editor canvas — which previously hardcoded centering — now mirrors it, so the preview, saved-block previews and the test-email dialog all agree with what gets sent.

  **Breaking (types):** `align` is required, matching `ImageBlock` / `VideoBlock` / `SocialIconsBlock`. Code that constructs a `ButtonBlock` literal without going through `createButtonBlock()` must add the field. Nothing else changes: the factory defaults to `"center"`, and both the renderer and the editor fall back to `"center"` for templates stored before the field existed, so existing content renders byte-for-byte as it did.

  Note `align` has no visible effect when `width` is `"full"` — the button spans the column either way. The control stays visible in that state rather than appearing and disappearing with the width mode, matching the image toolbar.

  The three importers now carry button alignment across instead of dropping it: BeeFree and Unlayer read the button's own `text-align`, and the HTML importer reads the wrapping cell's `text-align` or its legacy `align` attribute (an anchor is sized to its content, so its own `text-align` says nothing about placement).

### Patch Changes

- Updated dependencies [753262e]
  - @templatical/types@0.26.0

## 0.25.2

### Patch Changes

- @templatical/types@0.25.2

## 0.25.1

### Patch Changes

- @templatical/types@0.25.1

## 0.25.0

### Patch Changes

- Updated dependencies [7c24a7c]
  - @templatical/types@0.25.0

## 0.24.1

### Patch Changes

- @templatical/types@0.24.1

## 0.24.0

### Patch Changes

- Updated dependencies [c9b9eea]
  - @templatical/types@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [7d51750]
  - @templatical/types@0.23.0

## 0.22.0

### Patch Changes

- @templatical/types@0.22.0

## 0.21.2

### Patch Changes

- Updated dependencies [635eb7e]
  - @templatical/types@0.21.2

## 0.21.1

### Patch Changes

- @templatical/types@0.21.1

## 0.21.0

### Patch Changes

- Updated dependencies [fc545c2]
  - @templatical/types@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [90f088e]
  - @templatical/types@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [ef6deec]
- Updated dependencies [b8fbca0]
  - @templatical/types@0.19.0

## 0.18.0

### Patch Changes

- @templatical/types@0.18.0

## 0.17.1

### Patch Changes

- 956664e: Escape table cell content when rendering, and strip HTML from imported BeeFree table cells.

  `@templatical/renderer` now HTML-escapes table cell content in `renderCell`, matching the menu and button renderers and the editor, which treats cells as a plain-text field. Previously a cell like `<b>x</b>` was emitted raw — it showed as literal characters in the editor but rendered as bold HTML in the sent email, and arbitrary user HTML was injected into the output. Merge tags are still resolved before escaping, so `{{tag}}` placeholders survive intact.

  `@templatical/import-beefree` now reduces HTML inside imported table cells to plain text (via the same `stripTagsPlain` used for button labels), since Templatical table cells are plain text. When a strip actually removes markup — for example a cell link, whose URL is lost — the module is reported as `approximated` with a warning, so the lossy conversion surfaces in the import report instead of happening silently. Plain-text tables are unaffected and still report as `converted`.
  - @templatical/types@0.17.1

## 0.17.0

### Patch Changes

- @templatical/types@0.17.0

## 0.16.5

### Patch Changes

- @templatical/types@0.16.5

## 0.16.4

### Patch Changes

- Updated dependencies [1801876]
  - @templatical/types@0.16.4

## 0.16.3

### Patch Changes

- @templatical/types@0.16.3

## 0.16.2

### Patch Changes

- @templatical/types@0.16.2

## 0.16.1

### Patch Changes

- @templatical/types@0.16.1

## 0.16.0

### Patch Changes

- Updated dependencies [e5156a5]
- Updated dependencies [d35d36e]
  - @templatical/types@0.16.0

## 0.15.1

### Patch Changes

- @templatical/types@0.15.1

## 0.15.0

### Patch Changes

- Updated dependencies [7afeacb]
  - @templatical/types@0.15.0

## 0.14.0

### Patch Changes

- Updated dependencies [710c9be]
- Updated dependencies [718d781]
  - @templatical/types@0.14.0

## 0.13.0

### Patch Changes

- @templatical/types@0.13.0

## 0.12.1

### Patch Changes

- @templatical/types@0.12.1

## 0.12.0

### Patch Changes

- Updated dependencies [7b76e46]
- Updated dependencies [67f44fb]
- Updated dependencies [a209073]
  - @templatical/types@0.12.0

## 0.11.1

### Patch Changes

- @templatical/types@0.11.1

## 0.11.0

### Patch Changes

- @templatical/types@0.11.0

## 0.10.4

### Patch Changes

- @templatical/types@0.10.4

## 0.10.3

### Patch Changes

- @templatical/types@0.10.3

## 0.10.2

### Patch Changes

- Updated dependencies [5676cb3]
  - @templatical/types@0.10.2

## 0.10.1

### Patch Changes

- c7eb7ae: Fix a batch of correctness and data-loss bugs found during an audit

  Each fix ships with a regression test that fails without the change.
  - **`@templatical/editor` — rich-text URL sanitizer XSS bypass.** `isSafeUrl`
    only `.trim()`-ed the value before scheme matching, so payloads with embedded
    tab/newline/CR or leading control characters (e.g. `java\tscript:…`,
    `\x01javascript:…`) matched no scheme and were treated as safe, yet re-formed a
    live `javascript:` URL once rendered. The value is now normalized the way the
    WHATWG URL parser does (strip ASCII tab/LF/CR anywhere, strip leading
    C0-control/space) before the scheme check.
  - **`@templatical/core` (cloud) — `moveBlock` data loss.** The cloud editor
    spliced a block out of its parent before resolving the destination, so an
    invalid/stale `targetSectionId`, a non-section target, or an out-of-range
    `columnIndex` (all reachable via remote MCP/collaboration `move_block`
    payloads) dropped the block irrecoverably. It now resolves and validates the
    target before mutating the source, mirroring the OSS editor.
  - **`@templatical/core` (cloud) — collaboration broadcast positioning.** The
    `addBlock` broadcast wrapper dropped the 4th `index` argument, so duplicating a
    block or inserting a saved module at a position appended it to the end and
    desynced collaborators. The wrapper now forwards `index` and includes it in the
    broadcast payload.
  - **`@templatical/editor` — table cell edits clobbered in shadow DOM.** The
    `v-cell-content` guard compared `el.ownerDocument.activeElement`, which returns
    the shadow host (never the inner `<td>`) in the default shadow-DOM mount, so a
    concurrent external `update_block` overwrote in-progress keystrokes. It now
    resolves the focused element via `el.getRootNode().activeElement`.
  - **`@templatical/renderer` — display conditions dropped on nested blocks.**
    Blocks inside a section column never received their `{% if %}`/`{% endif %}`
    display-condition guards, so conditional content in a multi-column layout
    rendered unconditionally for every recipient. Display-condition wrapping is now
    applied to nested blocks too.
  - **`@templatical/editor` — snapshot restore failure left wrong content.** When a
    snapshot restore failed, the editor was left showing the previewed snapshot as
    the live document with the banner gone and the backup discarded. The content is
    now rolled back to the pre-preview state on failure, and the restore is no
    longer an unhandled promise rejection.
  - **`@templatical/media-library` — crop resize aspect-ratio distortion.**
    `resizeCanvas` injected a spurious factor when `maxWidth` was set but only
    `maxHeight` clamped, squishing the image horizontally and disagreeing with the
    on-screen preview. It now scales width by `maxHeight / targetHeight`.
  - **`@templatical/import-html` — wrapper-div content reordering.** Loose content
    appearing before a table inside a wrapping `<div>`/`<center>`/`<main>` was
    emitted after the table-derived sections, reordering the document. Pending loose
    content is now flushed before each nested table.
  - **`@templatical/import-html` — paragraph alignment dropped.** A container's
    `text-align` was lost when the inner `<p>` carried a non-style attribute
    (`class`/`id`/`dir`/…). Alignment is now applied with an attribute-tolerant
    matcher that merges into any existing `style`.
  - **`@templatical/import-beefree` — single-column row background dropped.** A
    single-column row's background color was discarded because only multi-column
    rows were wrapped in a section. Single-column rows with a non-transparent
    background are now wrapped in a one-column section carrying the background.

- 2ed1b80: Migrate the framework-agnostic packages from tsup to tsdown (Rolldown + Oxc)

  The six framework-agnostic library packages — `types`, `core`, `renderer`,
  `import-beefree`, `import-unlayer`, `import-html` — now build with
  [`tsdown`](https://tsdown.dev) instead of tsup. This drops `rollup` /
  `rollup-plugin-dts` from the build path and aligns these packages with Rolldown
  (which Vite already uses). Published output is functionally equivalent: same ESM
  exports, same externals, equivalent `.d.ts`.

  The Vue/CSS packages (`editor`, `media-library`) and `quality` deliberately
  remain on Vite + `vue-tsc`/`tsc` + `@microsoft/api-extractor` — `rolldown-plugin-dts`
  inlines the editor's bundled-but-type-external third-party surface (~950 kB vs
  ~11 kB), and Vite's batteries-included handling (env replacement, CSS/Tailwind,
  glob, dts externalization) isn't worth reconstructing manually there.

- 5a98533: Close meaningful test-coverage gaps and fix a BeeFree import bug
  - `@templatical/import-beefree`: stop emitting a redundant `font-weight: 400` span (now matches `@templatical/import-unlayer`).
  - `@templatical/editor`: export the merge-tag suggestion `render` factory so the popup lifecycle is unit-testable (behavior unchanged).
  - Added regression tests across editor, import, and media-library packages, and started measuring Vue SFCs in coverage.

- Updated dependencies [2ed1b80]
  - @templatical/types@0.10.1

## 0.10.0

### Minor Changes

- af913bb: Remove `margin` from `BlockStyles`.

  `margin` was a canvas-only style: it surfaced in the block settings panel and applied to the editor wrapper, but the renderer never read it, so it was dropped from the exported email — a WYSIWYG mismatch. Email spacing is expressed via `padding` (the renderer honors it on every block), so `margin` added a second, unreliable spacing control with no email output.
  - `BlockStyles.margin` is removed from the type and from `createDefaultStyles()`.
  - The Margin inputs are removed from the block settings panel, and the editor canvas no longer applies a wrapper margin.
  - The BeeFree, Unlayer, and HTML importers no longer emit a `margin` field on converted blocks.

  Use `padding` for block spacing. Persisted templates that still carry a `margin` key load fine — the extra field is ignored.

### Patch Changes

- Updated dependencies [2d9779b]
- Updated dependencies [ac9eab8]
- Updated dependencies [5d961a3]
- Updated dependencies [4309923]
- Updated dependencies [af913bb]
- Updated dependencies [72e1e58]
  - @templatical/types@0.10.0

## 0.9.1

### Patch Changes

- @templatical/types@0.9.1

## 0.9.0

### Patch Changes

- Updated dependencies [4dfe37e]
  - @templatical/types@0.9.0

## 0.8.5

### Patch Changes

- 674571b: Harden HTML/regex hot paths against polynomial-ReDoS and incomplete-sanitization classes flagged by GitHub code scanning. All changes preserve existing public APIs.
  - `@templatical/types`: rewrite `resolveHtmlMergeTagLabels` / `resolveHtmlLogicMergeTagLabels` from a `<span[^>]*…[^>]*>` regex to a single-pass linear scanner. Adversarial inputs that used to take O(n²) now complete in O(n).
  - `@templatical/renderer`: same linear-scanner rewrite for `convertMergeTagsToValues`. Paragraph stripper changed `[^>]*` → `[^<>]*` so it fails fast on `<p<p<p…`-style inputs.
  - `@templatical/quality`: linear-time HTML-comment stripper in `hasNestedAnchors`. An unterminated `<!--` now drops the rest of the input rather than leaving the literal `<!--` behind (closes the incomplete-sanitization gap). The `link.javascript-protocol` rule now also flags `data:` and `vbscript:` URLs — both can encode executable script and were previously only flagged as the lower-severity `link.unsupported-protocol`. Rule ID unchanged; message gained a `{protocol}` placeholder. Severity overrides set against `link.javascript-protocol` continue to apply.
  - `@templatical/import-unlayer` / `@templatical/import-beefree`: replace `<p[^>]*>([\s\S]*?)</p>` paragraph-wrap regex with a linear scanner. Button-label sanitizer now drops unterminated `<script` fragments instead of leaving them in the imported JSON. `parsePxValue` collapses two whitespace quantifiers around an optional `px` so trailing whitespace can't trigger backtracking.
  - CI: every job in `.github/workflows/ci.yml` now runs under a least-privilege `permissions: contents: read` token. Closes the missing-workflow-permissions alerts.
  - Playground Cloudflare Worker: `generateId` switched from `bytes[i] % 62` (biased — indices 0..7 were ~25% more likely than 8..61) to rejection sampling for a uniform distribution over the alphabet.

  Regression coverage added: 13 new tests assert linear-time behavior on 10k–50k-char adversarial inputs (bounded at 500ms), plus correctness tests for the new dangerous-protocol coverage, nested-span rewriting, and button-label sanitization edge cases.

- Updated dependencies [674571b]
  - @templatical/types@0.8.5

## 0.8.4

### Patch Changes

- @templatical/types@0.8.4

## 0.8.3

### Patch Changes

- @templatical/types@0.8.3

## 0.8.2

### Patch Changes

- @templatical/types@0.8.2

## 0.8.1

### Patch Changes

- @templatical/types@0.8.1

## 0.8.0

### Patch Changes

- @templatical/types@0.8.0

## 0.7.3

### Patch Changes

- @templatical/types@0.7.3

## 0.7.2

### Patch Changes

- @templatical/types@0.7.2

## 0.7.1

### Patch Changes

- @templatical/types@0.7.1

## 0.7.0

### Patch Changes

- @templatical/types@0.7.0

## 0.6.7

### Patch Changes

- @templatical/types@0.6.7

## 0.6.6

### Patch Changes

- @templatical/types@0.6.6

## 0.6.5

### Patch Changes

- @templatical/types@0.6.5

## 0.6.4

### Patch Changes

- @templatical/types@0.6.4

## 0.6.3

### Patch Changes

- @templatical/types@0.6.3

## 0.6.2

### Patch Changes

- @templatical/types@0.6.2

## 0.6.1

### Patch Changes

- @templatical/types@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [55002de]
  - @templatical/types@1.0.0

## 0.5.1

### Patch Changes

- @templatical/types@0.5.1

## 0.5.0

### Patch Changes

- @templatical/types@1.0.0

## 0.4.0

### Minor Changes

- f5a94ab: Add new `@templatical/import-unlayer` package that converts Unlayer design JSON (the output of `editor.saveDesign(...)`) into Templatical's `TemplateContent` shape. Mirrors `@templatical/import-beefree`: maps `text`, `heading`, `image`, `button`, `divider`, `html`, `menu`, `social`, `video`; reports `timer` as html-fallback and `form` as skipped; flattens 4+ column rows; surfaces a per-content conversion report. MIT-licensed.

  The Unlayer migration guide (`/guide/migration-from-unlayer` and `/de/guide/migration-from-unlayer`) is rewritten around the importer. The playground replaces the BeeFree-only chooser button with a single "Import existing template" modal that exposes BeeFree and Unlayer as tabs. README, license FAQ, security policy, and contributing guide reflect the new package; cloud headless API reference adds the matching `templates/import/from-unlayer` route row.

### Patch Changes

- Updated dependencies [f5a94ab]
  - @templatical/types@1.0.0

## 0.3.2

### Patch Changes

- @templatical/types@0.3.2

## 0.3.1

### Patch Changes

- @templatical/types@0.3.1

## 0.3.0

### Minor Changes

- d65bb0f: Merge tag autocomplete in rich text editors. Typing the syntax opener (e.g. `{{` for Liquid/Handlebars, `*|` for Mailchimp, `%%=` for AMPscript) inside a paragraph or title block surfaces a popup of matching merge tags. Selecting an item (mouse click, `Enter`, or `Tab`) inserts the tag as a styled node — same form as the toolbar picker.

  **`@templatical/types`**
  - New `getSyntaxTriggerChar(syntax)` helper that maps a `SyntaxPreset` to its trigger string (`"{{"`, `"*|"`, `"%%="`) or `null` for custom regex syntaxes.
  - `MergeTagsConfig` gains optional `autocomplete?: boolean` (default `true`). Set to `false` to disable the popup while keeping the toolbar picker available.

  **`@templatical/editor`**
  - New `MergeTagSuggestion` TipTap extension built on `@tiptap/suggestion`. Filters tags case-insensitively against `label` and `value`, capped at 10 results.
  - New `MergeTagSuggestionList.vue` popup component — keyboard navigable (`↑`/`↓`/`Enter`/`Tab`/`Esc`), ARIA combobox-compliant (`role="combobox"` + `aria-haspopup`/`aria-expanded`/`aria-controls`/`aria-activedescendant` on the contenteditable; `role="listbox"` + `role="option"` + stable per-option ids on the popup).
  - Wired into `ParagraphEditor.vue` and `TitleEditor.vue`. Autocomplete activates only when `tags` is non-empty AND `syntax` matches a built-in preset.
  - Popup mounts at the theme root (outside the Canvas's `filter`-induced containing block) so dark-mode positioning stays correct. Viewport-flip logic places the popup above the caret when there's not enough room below; constrained to `max-h: 50vh` with internal scrolling.
  - New i18n key `mergeTag.suggestionEmpty` (en + de).

  **Behavior**
  - Trigger fires regardless of preceding character (no whitespace requirement) — `.{{` opens the popup just like ` {{`.
  - Custom-regex syntaxes silently disable autocomplete since the trigger string can't be inferred.

  **Cloud editor**
  - Inherited transitively — `CloudEditor.vue` uses the same `ParagraphBlock`/`TitleBlock` components, so autocomplete works there as well with no extra wiring.

### Patch Changes

- Updated dependencies [d65bb0f]
  - @templatical/types@1.0.0

## 0.2.1

### Patch Changes

- Updated dependencies [e526711]
  - @templatical/types@0.2.1

## 0.2.0

### Minor Changes

- 058dfff: This release bundles three changes: an OSS/Cloud locale split, a fix for missing custom blocks in MJML/JSON exports, and a fix for incorrect background-color attributes on inner MJML elements.

  ## OSS/Cloud locale split

  Split `@templatical/editor` translations into OSS and cloud chunks so external locale contributions only need to cover the open-source surface.

  **Editor i18n changes**
  - Added `packages/editor/src/i18n/locales/cloud/{en,de}.ts` containing strings used only by `initCloud()` features: AI chat / rewrite / menu, comments, collaboration, scoring, snapshots, plan limits (`header.*`), test email, saved modules, design reference, cloud loading/error overlays. These groups were removed from the OSS `locales/{en,de}.ts`.
  - New exports from `@templatical/editor`: `loadCloudTranslations(locale)`, `getSupportedCloudLocales()`, `isCloudLocaleSupported(locale)`, type `CloudTranslations`.
  - New injection key `CLOUD_TRANSLATIONS_KEY` and composables `useCloudI18n()` (returns `CloudTranslations | null` for shared components that conditionally render cloud UI) / `useCloudI18nStrict()` (throws if not provided, for cloud-only components).
  - `initCloud()` now loads OSS + cloud translation chunks in parallel and provides both. `init()` (OSS) loads only the OSS chunk — the cloud strings are tree-shaken from the OSS bundle.
  - Supported-locale lists are auto-derived via `import.meta.glob`. OSS and cloud locales are tracked separately, so an OSS-only contributor adding `locales/fr.ts` without `locales/cloud/fr.ts` ships a French OSS UI while the cloud chunk gracefully falls back to English at runtime.

  **Locale parity enforcement**
  - Type-driven: every non-`en` locale file is now annotated `: typeof en` so missing/extra/mistyped keys fail `pnpm run typecheck`.
  - Runtime: `tests/i18n.test.ts` discovers locale files via `import.meta.glob` and asserts nested-key parity plus per-key `{placeholder}` parity. OSS parity is hard-required; cloud parity is skip-if-absent (only enforced for cloud locales that exist on disk). Same pattern applied to `@templatical/media-library`.

  **Migration notes for embedders**
  - No public API removals. `Translations`, `useI18n()`, `loadTranslations()`, `getSupportedLocales()`, `isLocaleSupported()`, `TRANSLATIONS_KEY` keep their previous names and behavior — they just refer to the OSS surface now.
  - If you imported cloud-only string paths through `Translations` (e.g. `t.aiChat.title`), switch to `useCloudI18n()` / `useCloudI18nStrict()`. Within `initCloud()` the cloud strings are still available; they are no longer present on the OSS `Translations` type.
  - Existing locale overrides passed to `init()` / `initCloud()` continue to work. Cloud overrides are not yet a supported public input — only locale strings are.

  ## Custom blocks now appear in MJML/JSON exports

  Custom blocks were missing from MJML/JSON exports because their rendered HTML was never persisted from the editor's UI ref into the export pipeline. The fix moves custom-block resolution into the renderer itself as an explicit contract.

  **Renderer**
  - `renderToMjml(content, options?)` is now **async** (`Promise<string>`). Custom blocks may need async resolution.
  - New `RenderOptions.renderCustomBlock?: (block: CustomBlock) => Promise<string>` option. The renderer walks the tree, awaits all custom-block resolutions in parallel, then runs the existing sync render pass.
  - If no callback is provided, the renderer falls back to `block.renderedHtml` (if present) and otherwise omits the custom block from output.

  **Editor**
  - `editor.toMjml()` is now `Promise<string>` (was sync), always present (was optional). Wires the editor's internal block registry into the renderer's `renderCustomBlock` callback automatically.
  - If `@templatical/renderer` is not installed, `toMjml()` throws a clear error — the renderer remains an optional peer dependency.
  - New method `editor.renderCustomBlock(block): Promise<string>` for headless callers that want to drive the renderer directly while reusing the editor's registry.
  - The Cloud editor does **not** expose `toMjml()` — the cloud backend handles MJML conversion server-side with additional processing (signed image URLs, asset rewriting). Use the OSS `init()` if you want client-side export.

  **Migration**
  - Add `await` everywhere you call `editor.toMjml()` or `renderToMjml(content)`.
  - Drop any optional-chain (`editor.toMjml?.()`) — the method is always defined now.
  - Headless / Node.js consumers calling `renderToMjml` directly with custom blocks should pass a `renderCustomBlock` resolver (e.g. a Liquid engine running against `block.fieldValues`) — see the renderer README for the full pattern.

  ## MJML inner-element background colors now render correctly

  Inner MJML elements (`mj-text`, `mj-image`, `mj-table`, `mj-navbar`, `mj-video`) only support `container-background-color` per the MJML spec; passing `background-color` was silently dropped by MJML compilers, leaving the rendered email's `<td>` wrapper without a background. The renderer now emits the correct attribute. `mj-section` and `mj-button` continue to use the native `background-color` attribute they natively support.

  The rule is centralized in a new `bgAttr(color, "container" | "native")` helper so future renderers can't regress, and round-trip MJML→HTML compile tests (`tests/mjml-bg-roundtrip.test.ts`) catch the silent-drop class of bug.

### Patch Changes

- Updated dependencies [058dfff]
  - @templatical/types@0.2.0

## 0.1.2

### Patch Changes

- @templatical/types@0.1.2

## 0.1.1

### Patch Changes

- @templatical/types@0.1.1

## 0.1.0

### Patch Changes

- @templatical/types@0.1.0

## 0.0.6

### Patch Changes

- @templatical/types@0.0.6

## 0.0.5

### Patch Changes

- @templatical/types@0.0.5

## 0.0.4

### Patch Changes

- @templatical/types@0.0.4

## 0.0.3

### Patch Changes

- @templatical/types@0.0.3

## 0.0.2

### Patch Changes

- @templatical/types@0.0.2
