# @templatical/import-unlayer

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

### Patch Changes

- 41df754: The Unlayer importer reads device hiding from `values._override.mobile.hideMobile` and `values._override.desktop.hideDesktop`, where current Unlayer designs keep it, on rows and content blocks. Before, it read only the top-level `hideMobile` and `hideDesktop` flags, so a block hidden on one device in a current design imported as visible on both. A top-level flag still counts in an older design: `hideMobile` when the design's `schemaVersion` is below 3 or missing, `hideDesktop` below 9 or missing, matching when Unlayer's editor moves them into `_override`. Tablet hiding and column hiding, which Templatical can't represent, are dropped with one warning each instead of silently, and a content block hidden on tablets that would be `converted` is `approximated` with a note (an HTML fallback keeps its status and gets the note; a skipped form gets neither).

  The Easy Email Pro importer's warning for dropped `mobileAttributes` no longer says Templatical has no per-viewport padding: it says the importer doesn't map those values, so phones show the desktop values.

- Updated dependencies [3a409bd]
  - @templatical/types@0.67.0

## 0.66.4

### Patch Changes

- @templatical/types@0.66.4

## 0.66.3

### Patch Changes

- @templatical/types@0.66.3

## 0.66.2

### Patch Changes

- @templatical/types@0.66.2

## 0.66.1

### Patch Changes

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

- @templatical/types@0.64.2

## 0.64.1

### Patch Changes

- c208ff7: Fix Unlayer import gaps found in a whole-package review:

  - `hideDesktop` / `hideMobile` on a content block or row now map to `Block.visibility`; they were dropped.
  - A Lexical link whose URL fails `isSafeHtmlUrl` keeps its text without the link, and the entry is `approximated` with a warning naming the URL.
  - An ordered list keeps its `start` number.
  - Menu translations match items by `key` when every item has a unique one, instead of by position.
  - A translation overrides only the fields the importer maps; a translation that isn't an object is dropped with a warning.
  - Paragraph styles are validated and encoded before they are written into the `style` attribute.
  - A tiny percentage image width keeps at least 1px, a non-finite px width takes the fallback, social platforms ignore inherited object keys, and a form emits no block.
  - A node or row with no `values` imports instead of throwing.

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

- @templatical/types@0.60.3

## 0.60.2

### Patch Changes

- @templatical/types@0.60.2

## 0.60.1

### Patch Changes

- Updated dependencies [314646d]
- Updated dependencies [314646d]
  - @templatical/types@0.60.1

## 0.60.0

### Minor Changes

- aa415e0: The Unlayer, HTML, Stripo, Topol, Chamaileon and Easy Email Pro importers carry a button's line height as `ButtonBlock.lineHeight`.

  The value is a multiple of the label's font size: a percentage is that number over 100 (`150%` is `1.5`), a unitless number or an `em` length is itself, and a px length is that many pixels over the button's font size. It is rounded to two decimals. A value that comes to 1.2, `normal`, and a missing value stay unset, which renders 1.2. A value that can't be read imports at 1.2 and the button entry is `approximated` with a note naming it.

  - **Unlayer:** `values.lineHeight`; Unlayer's `120%` default stays unset.
  - **HTML:** the button's `line-height` style, from the `<a>` or, for a button cell, the cell and the `<a>`. A percentage or `em` line height on the cell is resolved against the cell's font size, as CSS inherits it, and `inherit` on the `<a>` takes the cell's. A bulletproof `font-size:16px; line-height:44px` anchor is `2.75`.
  - **Stripo:** the inline `line-height` on `a.es-button`, else on its `es-button-border`.
  - **Topol:** `mj-button` `line-height`, else the `mj-button` or `button:` default.
  - **Chamaileon:** `style.lineHeight` in px over `style.fontSize`; the `25px` / `18px` default is `1.39`.
  - **Easy Email Pro:** `standard-button` `line-height`. An unreadable percentage `width` is now noted.

  Not a breaking change: no export, option or default is removed, renamed or changed. The importers map more of the source into fields that already exist, as #1201 did for the BeeFree and MJML importers.

- aa415e0: The Unlayer, HTML, Stripo, Topol, Chamaileon and Easy Email Pro importers keep a row's column ratio, and the Unlayer and Easy Email Pro importers keep a percentage button width.

  A two- to four-column ratio that matches no layout preset becomes the even layout of that count plus `SectionBlock.columnWidths`, instead of the nearest preset. A ratio that matches a preset stays that preset with no `columnWidths`.

  - **Unlayer:** `cells` are relative weights. `[7, 3]` is `"2"` with `[70, 30]`, and `[6, 2, 2, 2]` keeps `[50, 16.67, 16.67, 16.66]` instead of becoming four equal columns with a warning. A button with `size.autoWidth: false` keeps `size.width`: `"40%"` stays `"40%"` and `"100%"` is `"full"`. Such a button used to fit its label.
  - **HTML:** declared cell widths snap to a preset within 2 percentage points, down from 6. Any other ratio keeps its shares as `columnWidths`, and the section entry is `converted` instead of `approximated`.
  - **Stripo:** unequal px column widths become a preset (`200px` / `400px` is `"1-2"`) or `columnWidths` (`180px` / `420px` is `"2"` with `[30, 70]`), `converted`. They used to become equal columns, `approximated`.
  - **Topol and Easy Email Pro:** MJML's column rules apply. A column with no `width` takes the parent width divided by the column count, not the space the stated widths leave, and a px width is a share of the section's inner box. Widths within 2 percentage points of a preset keep it, `converted`. Widths that fit no preset are scaled to 100; when they differ from 100% by more than 0.5 percentage points the section is `approximated` (`30%` / `40%`), and otherwise it stays `converted` (`40%` / `60.25%`). Easy Email Pro's `standard-button` keeps a percentage `width` such as `"40%"`, which used to be dropped.
  - **Chamaileon:** a column's share is its px width over the row's total, not over `bodyWidth`, so content padding and spacers no longer make an even row `approximated`. An unset column width counts as Chamaileon's default `300px`.

  Not a breaking change: no export, option or default is removed, renamed or changed. The importers map more of the source into fields that already exist, as #1201 did for the BeeFree and MJML importers.

### Patch Changes

- aa415e0: The Unlayer, Topol, Chamaileon and Stripo importers measure a column's room against the section's inner box. Unlayer, Topol and Chamaileon used the whole email width; Stripo took the column's share of the body width and then removed the padding from the edge columns. The room is the width an image, divider or video is compared with before it becomes `"full"`. It is now the column's share of the inner box, which is the width less the section's side padding: Unlayer row `padding`, Topol `mj-section` padding, Chamaileon fullwidth content padding, Stripo structure padding. In a 600px Topol section with 50px side padding, a lone column's room is 500px, so a 500px image is `"full"` and a 499px one stays px.

  In Topol and Easy Email Pro, a section whose side padding leaves no inner box drops its px column widths. That section is now `approximated` with a note naming the widths. It was reported `converted`.

  Not a breaking change: no export, option or default is removed, renamed or changed. The importers measure the source's columns the way the renderer draws them, and report a lossy row as lossy.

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

- Updated dependencies [4c545b1]
  - @templatical/types@0.59.0

## 0.58.0

### Patch Changes

- @templatical/types@0.58.0

## 0.57.2

### Patch Changes

- Updated dependencies [27eb4be]
  - @templatical/types@0.57.2

## 0.57.1

### Patch Changes

- Updated dependencies [36bc74f]
- Updated dependencies [c05e2a8]
  - @templatical/types@0.57.1

## 0.57.0

### Patch Changes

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

- e784e63: `SocialPlatform` includes `xing`. Social icon blocks can use a XING icon, drawn from the same glyph as the other platforms, in the editor and in every rendered style and tone.

  BeeFree, MJML, Stripo, Unlayer, Topol and Chamaileon imports map a Xing icon onto `xing`. A BeeFree icon is recognized from its id, name, alt, title or a `xing.com` link, instead of being kept as an image.

### Patch Changes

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

### Patch Changes

- 1463c5f: The Unlayer and HTML importers import a divider as the line it draws, so one that draws nothing no longer becomes a black line.

  - **Unlayer.** A divider whose `border.borderTopWidth` is 0, whose `borderTopStyle` is `none` or `hidden`, or whose `borderTopColor` is transparent (`transparent`, or an alpha of 0 such as `rgba(0, 0, 0, 0)`) becomes a `spacer`. Its height is the top and bottom `containerPadding` plus a transparent border's width, and it's reported `converted` with a `note` naming the height. One that adds up to 0px produces no block and is reported `skipped`. Until this release, `0px solid transparent` imported as a 1px black line and `10px solid transparent` as a 10px black bar.
  - **HTML.** An `<hr>`'s line is its top border, or its `border-bottom` when the top draws nothing: `border: 0; border-bottom: 1px solid #cccccc` now imports as a 1px `#cccccc` divider. With no border that draws, its `background` or `background-color` draws the line when it has a `height`: `border: 0; height: 1px; background: #cccccc` now imports as a 1px `#cccccc` divider. Until this release, both imported as 1px black lines. An `<hr>` that draws nothing becomes a `spacer` of its vertical margins, padding, `height` and transparent border widths, or is skipped at 0px. An `<hr>` with no border styles still imports as a 1px solid black line.
  - **Negative padding.** CSS drops a padding with a negative length, and both importers now do too, for every block: a padding shorthand with a negative side is no padding, and an HTML padding longhand that's negative leaves the shorthand's value for that side. The sign is read before rounding, so `-0.4px` counts as negative. An `<hr>`'s negative `height` counts as 0.

  Rules and tables: [Unlayer](https://docs.templatical.com/guide/migration-from-unlayer#undrawn-dividers) and [HTML](https://docs.templatical.com/guide/migration-from-html#hr-lines) migration guides.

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

- be4ac17: Unlayer imports keep divider widths, section colours and document settings

  - **A divider keeps its width.** `100%` imported as a 100px line. A missing width or `100%` now imports as `"full"`, any other percentage stays a percentage such as `"50%"` (clamped to 0–100%), and a px width stays px until it spans its column less the divider's side padding, where it becomes `"full"`. Templatical centres every divider, so a partial-width divider that Unlayer aligns left or right is reported `approximated`.
  - **A section takes the row's content colour.** Sections read `columnsBackgroundColor`, the colour Unlayer fills the content width with, and fall back to the row's `backgroundColor`. They read only `backgroundColor` before, which is the band outside the content width. When a row sets both to different colours, `report.warnings` names the dropped one.
  - **The preheader, text colour and link style carry over.** `preheaderText`, `textColor`, `linkStyle.linkColor` and `linkStyle.linkUnderline` map to their `settings` fields. Headings and menus with no colour of their own follow the imported text colour instead of a fixed `#1a1a1a`, and a paragraph keeps a colour span that differs from it. Links are underlined when `linkStyle` does not say, as in Unlayer; every import turned the underline off before. `UnlayerTemplate` types the `linkStyle` flags as booleans.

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
