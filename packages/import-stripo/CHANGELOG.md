# @templatical/import-stripo

## 1.1.0

### Patch Changes

- Updated dependencies [7f7dde9]
  - @templatical/types@1.1.0
  - @templatical/import-html@1.1.0

## 1.0.3

### Patch Changes

- @templatical/import-html@1.0.3
  - @templatical/types@1.0.3

## 1.0.2

### Patch Changes

- @templatical/import-html@1.0.2
  - @templatical/types@1.0.2

## 1.0.1

### Patch Changes

- @templatical/import-html@1.0.1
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
  - @templatical/import-html@1.0.0

## 0.67.10

### Patch Changes

- Updated dependencies [b8a2401]
  - @templatical/types@0.67.10
  - @templatical/import-html@0.67.10

## 0.67.9

### Patch Changes

- @templatical/import-html@0.67.9
  - @templatical/types@0.67.9

## 0.67.8

### Patch Changes

- @templatical/import-html@0.67.8
  - @templatical/types@0.67.8

## 0.67.7

### Patch Changes

- @templatical/import-html@0.67.7
  - @templatical/types@0.67.7

## 0.67.6

### Patch Changes

- @templatical/import-html@0.67.6
  - @templatical/types@0.67.6

## 0.67.5

### Patch Changes

- @templatical/import-html@0.67.5
  - @templatical/types@0.67.5

## 0.67.4

### Patch Changes

- Updated dependencies [df11f89]
  - @templatical/types@0.67.4
  - @templatical/import-html@0.67.4

## 0.67.3

### Patch Changes

- @templatical/import-html@0.67.3
  - @templatical/types@0.67.3

## 0.67.2

### Patch Changes

- @templatical/import-html@0.67.2
  - @templatical/types@0.67.2

## 0.67.1

### Patch Changes

- @templatical/import-html@0.67.1
  - @templatical/types@0.67.1

## 0.67.0

### Patch Changes

- Updated dependencies [3a409bd]
  - @templatical/types@0.67.0
  - @templatical/import-html@0.67.0

## 0.66.4

### Patch Changes

- @templatical/import-html@0.66.4
  - @templatical/types@0.66.4

## 0.66.3

### Patch Changes

- @templatical/import-html@0.66.3
  - @templatical/types@0.66.3

## 0.66.2

### Patch Changes

- @templatical/import-html@0.66.2
  - @templatical/types@0.66.2

## 0.66.1

### Patch Changes

- @templatical/import-html@0.66.1
  - @templatical/types@0.66.1

## 0.66.0

### Patch Changes

- @templatical/import-html@0.66.0
  - @templatical/types@0.66.0

## 0.65.3

### Patch Changes

- @templatical/import-html@0.65.3
  - @templatical/types@0.65.3

## 0.65.2

### Patch Changes

- Updated dependencies [cb6c212]
  - @templatical/types@0.65.2
  - @templatical/import-html@0.65.2

## 0.65.1

### Patch Changes

- @templatical/import-html@0.65.1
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

- Updated dependencies [1cc2701]
- Updated dependencies [d59a757]
- Updated dependencies [c43b9f9]
  - @templatical/import-html@0.65.0
  - @templatical/types@0.65.0

## 0.64.2

### Patch Changes

- Updated dependencies [86cdffb]
  - @templatical/import-html@0.64.2
  - @templatical/types@0.64.2

## 0.64.1

### Patch Changes

- 312d7c8: Fix `@templatical/import-stripo` defects found in a full review of the package:

  - In plugin (editor) HTML, stripes with and without an `esd-structure` convert in document order, so a footer stripe holding only a labelled button is kept beside a structured header.
  - A frame's unlabelled content beside a labelled block imports too, in source order, each with a report entry.
  - An `esd-hidden` frame is excluded and reported `skipped` instead of being re-imported by the structure fallback scan.
  - In compiled HTML, a `td.es-content` stripe with a nested content table and no `es-content-body` converts instead of being dropped.
  - Beside a labelled block or a hidden part, unlabelled content keeps its paragraph boundaries, and escaped text such as `&lt;img&gt;` stays text.
  - A labelled block inside a hidden part no longer splits the visible element around it, so that element keeps its own markup. An element that held only hidden parts imports nothing, while a video or link whose only text was hidden is kept.

- 959714e: Fix template-tools defects found in a full review of the package:

  - `validate` reports a section column that isn't an array (`children: [null]`) instead of skipping it, and a block `type` that names an inherited object key (`toString`) gets the unknown-type error instead of a crash.
  - `custom-block validate` no longer reports a false `liquid.unknown-item-key` when a nested `for` loop rebinds the outer loop's variable; the nested loop's `{% else %}` branch is still checked in the outer scope.
  - `strings import` accepts `ul`, `ol` and `li` in a translation when the default uses the same tag, so a list default round-trips. A list the default doesn't have is still rejected.
  - Piped output is no longer cut off: the CLI sets the exit code and lets stdout drain instead of exiting at once, which truncated a large `render` result at 64 KiB.
  - A value flag given no operand, or followed by another option (`--cwd` at the end, `--format --json`), is a usage error (exit 2) naming the flag, instead of silently using the default; `edit` with a trailing `--cwd` edited the current directory. Write a value that starts with `-` as `--flag=value`.
  - `edit` writes the template through a temporary file in the same directory and renames it into place, so a failed write no longer leaves an empty or partial template. The replacement keeps the file's permissions (the temporary file is created owner-only, so other users never see the new contents early), and a symbolic link is written through to its target instead of being replaced by a regular file.
  - `import` detects Stripo from real `class` attributes (not `data-class`, and unquoted values count), classifies JSON exports from the parsed object so a class name inside a JSON string isn't read as Stripo, and treats a `.json` file that isn't valid JSON as undetected.
  - `@templatical/import-stripo`'s `detectStripoKind` reads unquoted `class` values and no longer reads `data-class` as `class`, matching how the template-tools CLI routes a file to the Stripo converter.

- Updated dependencies [a9a0166]
- Updated dependencies [7f72b89]
  - @templatical/types@0.64.1
  - @templatical/import-html@0.64.1

## 0.64.0

### Patch Changes

- Updated dependencies [c81a556]
- Updated dependencies [842268a]
  - @templatical/types@0.64.0
  - @templatical/import-html@0.64.0

## 0.63.5

### Patch Changes

- Updated dependencies [eb57dad]
- Updated dependencies [a0d6940]
  - @templatical/types@0.63.5
  - @templatical/import-html@0.63.5

## 0.63.4

### Patch Changes

- @templatical/import-html@0.63.4
  - @templatical/types@0.63.4

## 0.63.3

### Patch Changes

- @templatical/import-html@0.63.3
  - @templatical/types@0.63.3

## 0.63.2

### Patch Changes

- Updated dependencies [f658642]
  - @templatical/types@0.63.2
  - @templatical/import-html@0.63.2

## 0.63.1

### Patch Changes

- Updated dependencies [5bc6b4a]
  - @templatical/types@0.63.1
  - @templatical/import-html@0.63.1

## 0.63.0

### Patch Changes

- Updated dependencies [08a36b4]
  - @templatical/types@0.63.0
  - @templatical/import-html@0.63.0

## 0.62.2

### Patch Changes

- @templatical/import-html@0.62.2
  - @templatical/types@0.62.2

## 0.62.1

### Patch Changes

- @templatical/import-html@0.62.1
  - @templatical/types@0.62.1

## 0.62.0

### Patch Changes

- Updated dependencies [451aa06]
  - @templatical/types@0.62.0
  - @templatical/import-html@0.62.0

## 0.61.0

### Patch Changes

- @templatical/import-html@0.61.0
  - @templatical/types@0.61.0

## 0.60.4

### Patch Changes

- @templatical/import-html@0.60.4
  - @templatical/types@0.60.4

## 0.60.3

### Patch Changes

- @templatical/import-html@0.60.3
  - @templatical/types@0.60.3

## 0.60.2

### Patch Changes

- @templatical/import-html@0.60.2
  - @templatical/types@0.60.2

## 0.60.1

### Patch Changes

- 314646d: Fix unrecognised social icons losing their image (#1214): the MJML, Stripo and Easy Email Pro importers keep such an icon's image as a custom icon.

  A social icon whose network Templatical doesn't recognise, and that has an image, becomes a custom icon (`platform: "custom"`) with that image as `imageUrl`, its link as `url` and its alt text as `alt`, in its place in the row. Before, it became the generic `website` icon and lost its image. An unrecognised icon without an image still becomes `website`. In MJML this is an `mj-social-element` with a `src`; `alt` names a network only when there is no `src`. A custom icon Templatical rendered carries `css-class="tpl-social-custom"`, so it imports back as a custom icon even when its file is named after a network. In Stripo it is the icon's `<img>`, and in Easy Email Pro the element's `src`.

- Updated dependencies [314646d]
- Updated dependencies [314646d]
  - @templatical/types@0.60.1
  - @templatical/import-html@0.60.1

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

- 5fbcf4e: The Stripo and Easy Email Pro importers carry a button's font size as `ButtonBlock.fontSize`, so an imported button no longer renders at the factory 15px.

  - **Stripo:** the inline `font-size` on `a.es-button`, else on its `es-button-border`.
  - **Easy Email Pro:** `standard-button` `font-size`, through the attribute cascade (the button, then `blockAttributes`, `categoryAttributes` and `globalAttributes`).

  A px length or a bare number is read and rounded to whole pixels. A missing value leaves the factory 15px. Any other value, or one that rounds to 0 or below, also imports at 15px, and the button entry is `approximated` with the note `Button font-size "X" could not be read; imported at 15px.`

  A px line height is now measured against the imported font size, as in the other importers, so `font-size: 18px` with `line-height: 27px` is `1.5`. A percentage, `em` or unitless line height beside the button's own font size keeps its ratio, so `font-size: 30px` with `line-height: 200%` is `2`.

  Not a breaking change: no export, option or default is removed, renamed or changed.

### Patch Changes

- aa415e0: The Unlayer, Topol, Chamaileon and Stripo importers measure a column's room against the section's inner box. Unlayer, Topol and Chamaileon used the whole email width; Stripo took the column's share of the body width and then removed the padding from the edge columns. The room is the width an image, divider or video is compared with before it becomes `"full"`. It is now the column's share of the inner box, which is the width less the section's side padding: Unlayer row `padding`, Topol `mj-section` padding, Chamaileon fullwidth content padding, Stripo structure padding. In a 600px Topol section with 50px side padding, a lone column's room is 500px, so a 500px image is `"full"` and a 499px one stays px.

  In Topol and Easy Email Pro, a section whose side padding leaves no inner box drops its px column widths. That section is now `approximated` with a note naming the widths. It was reported `converted`.

  Not a breaking change: no export, option or default is removed, renamed or changed. The importers measure the source's columns the way the renderer draws them, and report a lossy row as lossy.

- Updated dependencies [6f5fbb7]
- Updated dependencies [6f5fbb7]
- Updated dependencies [aa415e0]
- Updated dependencies [aa415e0]
- Updated dependencies [6f5fbb7]
  - @templatical/types@0.60.0
  - @templatical/import-html@0.60.0

## 0.59.2

### Patch Changes

- Updated dependencies [0a6f8eb]
  - @templatical/types@0.59.2
  - @templatical/import-html@0.59.2

## 0.59.1

### Patch Changes

- Updated dependencies [f1ef192]
  - @templatical/types@0.59.1
  - @templatical/import-html@0.59.1

## 0.59.0

### Patch Changes

- Updated dependencies [4c545b1]
  - @templatical/types@0.59.0
  - @templatical/import-html@0.59.0

## 0.58.0

### Patch Changes

- @templatical/import-html@0.58.0
  - @templatical/types@0.58.0

## 0.57.2

### Patch Changes

- Updated dependencies [27eb4be]
  - @templatical/types@0.57.2
  - @templatical/import-html@0.57.2

## 0.57.1

### Patch Changes

- Updated dependencies [36bc74f]
- Updated dependencies [c05e2a8]
  - @templatical/types@0.57.1
  - @templatical/import-html@0.57.1

## 0.57.0

### Patch Changes

- Updated dependencies [ad58b8e]
- Updated dependencies [0bdfeac]
- Updated dependencies [0511bb6]
- Updated dependencies [a2f3ed8]
  - @templatical/types@0.57.0
  - @templatical/import-html@0.57.0

## 0.56.1

### Patch Changes

- @templatical/import-html@0.56.1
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
- Updated dependencies [f9de817]
- Updated dependencies [2466654]
- Updated dependencies [be84dd0]
  - @templatical/types@0.56.0
  - @templatical/import-html@0.56.0

## 0.55.0

### Minor Changes

- e784e63: `SocialPlatform` includes `xing`. Social icon blocks can use a XING icon, drawn from the same glyph as the other platforms, in the editor and in every rendered style and tone.

  BeeFree, MJML, Stripo, Unlayer, Topol and Chamaileon imports map a Xing icon onto `xing`. A BeeFree icon is recognized from its id, name, alt, title or a `xing.com` link, instead of being kept as an image.

### Patch Changes

- ed7d96f: Two importer corrections.

  - **Beefree.** When a 7/12 or 5/12 row snaps to an even split, the padding returned to a column no longer changes what a module displays. A 240px image keeps its width, a lone icon, divider, video and button keep theirs, and text still gets the padding back. Column padding a snapped column keeps, including padding only on its outer edge, still narrows the room an image is measured in, so an image as wide as that room is full width.
  - **Stripo.** A social icon is identified by the file name of its `src`, not by the host or folders of the URL, so `https://xing.com.evil.example/icons/other.png` stays a website link. A URL with no file name, such as `https://xing.com.evil.example?file=other.png`, stays a website link too; the query and hash are not the file name. An icon whose name matches no network becomes a website icon, and that social block is reported approximated.

- 9151730: Built-in merge-tag scanning, merge-tag span handling, and CSS rule parsing complete in linear time on malformed template input. Pixel value parsers reject long invalid whitespace suffixes without super-linear backtracking.
  The types package exports `scanSyntaxMatches`, `scanCombinedSyntaxMatches`, and `SyntaxMatch`.
- Updated dependencies [200ab00]
- Updated dependencies [9151730]
- Updated dependencies [e784e63]
  - @templatical/types@0.55.0
  - @templatical/import-html@0.55.0

## 0.54.2

### Patch Changes

- Updated dependencies [a72fbd8]
  - @templatical/types@0.54.2
  - @templatical/import-html@0.54.2

## 0.54.1

### Patch Changes

- @templatical/import-html@0.54.1
  - @templatical/types@0.54.1

## 0.54.0

### Patch Changes

- Updated dependencies [1463c5f]
  - @templatical/import-html@0.54.0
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
- Updated dependencies [cef9348]
  - @templatical/import-html@0.53.0
  - @templatical/types@0.53.0

## 0.52.1

### Patch Changes

- Updated dependencies [2da7d6a]
  - @templatical/types@0.52.1
  - @templatical/import-html@0.52.1

## 0.52.0

### Patch Changes

- Updated dependencies [9881028]
- Updated dependencies [72d142d]
  - @templatical/types@0.52.0
  - @templatical/import-html@0.52.0

## 0.51.1

### Patch Changes

- @templatical/import-html@0.51.1
  - @templatical/types@0.51.1

## 0.51.0

### Patch Changes

- @templatical/import-html@0.51.0
  - @templatical/types@0.51.0

## 0.50.0

### Patch Changes

- Updated dependencies [61518b7]
- Updated dependencies [3af9072]
  - @templatical/types@0.50.0
  - @templatical/import-html@0.50.0

## 0.49.0

### Patch Changes

- Updated dependencies [588b367]
  - @templatical/types@0.49.0
  - @templatical/import-html@0.49.0

## 0.48.0

### Patch Changes

- f1c1955: Imported images come in at the width the source email shows them, and every importer decides `width: "full"` by one rule. A missing width, `100%`, or a px width that reaches the image's room (its column less its own side padding, and border where the importer reads one) is `"full"`; a narrower px width stays px; a percentage under `100%` becomes px of the room and is reported `approximated`, since a px width keeps its size on a phone.

  - **Unlayer** read `src.width`, the uploaded file's size, so every image imported at that size: a logo Unlayer shows at `maxWidth: "11%"` of a 700px body came in at 1600px, full width. It now reads `autoWidth` and `maxWidth`. `src.height`, the file's height, is no longer imported, so the image keeps its aspect ratio, and a missing width is `"full"` instead of 600px.
  - **BeeFree** read `image.width` and `image.height`, the file's size, so a 1920 × 466 hero shown across a 600px column imported as 600 × 466, stretched to more than three times its height, and a logo shown at 172.5px imported at 254px. It now reads `computedStyle` (`autowidth` is `"full"`, otherwise `computedStyle.width`), never imports the file's height, and takes the alignment from `computedStyle.class` when the image has no `text-align`.
  - **Easy Email Pro** ignored an image's `width`, so every sized image imported as full width.
  - **HTML** (and **Stripo**, which uses it) imported a missing or `100%` width as 600px, and let the `height` attribute win over a `height: auto` style, pinning a height the email doesn't show.
  - **MJML** turned a px width into `"full"` only when it equalled the column exactly; **Topol** and **Chamaileon** compared against the column without the image's padding.

- Updated dependencies [10ca348]
- Updated dependencies [f1c1955]
- Updated dependencies [d329c13]
- Updated dependencies [d6641bc]
  - @templatical/types@0.48.0
  - @templatical/import-html@0.48.0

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
- Updated dependencies [51d5cfd]
- Updated dependencies [f8018d8]
- Updated dependencies [2797f5e]
- Updated dependencies [7afcadf]
- Updated dependencies [4d0870d]
  - @templatical/types@0.47.0
  - @templatical/import-html@0.47.0

## 0.46.0

### Patch Changes

- f24888a: Imported templates keep their font fallbacks. Every importer used to cut a `font-family` stack down to its first family, so `Montserrat, Trebuchet MS, sans-serif` became `Montserrat`, and a mail client without Montserrat fell back to its own default (Times New Roman in Outlook on Windows). This included paragraph text, which the importers style with an inline span. The whole stack is now kept, with double-quoted names re-quoted in single quotes. A stack that is exactly a built-in font's own, such as `Arial, sans-serif`, is still stored as the bare name, since the renderer expands it back the same way. Easy Email Pro's page font used to be kept as written, so a value such as `inherit` became the template font; a value a browser would ignore now falls back to the default font.

  The renderer now adds `defaultFallbackFont` after a single font it doesn't know, such as `Helvetica Neue` or `Inter` without a matching custom font, in the template font and in title, button, menu and table blocks: `'Helvetica Neue', Arial, sans-serif` instead of a bare `Helvetica Neue`. A full stack is emitted as written, and built-in and custom fonts are unchanged.

  `@templatical/types` exports the font-stack helpers the renderer, editor and importers now share: `parseFontFamilies`, `normalizeFontStack`, `canonicalFontStack`, `firstFontFamily`, `quoteFontFamily`, `formatFontFamilies`, `isGenericFontFamily` and `BUILT_IN_FONT_STACKS`. The editor's font selects use them, so a quoted family containing a comma is labelled by its full name, and an invalid value such as `inherit, Arial` shows as no font.

- Updated dependencies [9d97f4d]
- Updated dependencies [c395ecf]
- Updated dependencies [f24888a]
  - @templatical/types@0.46.0
  - @templatical/import-html@0.46.0

## 0.45.0

### Patch Changes

- Updated dependencies [347c2b0]
  - @templatical/types@0.45.0
  - @templatical/import-html@0.45.0

## 0.44.3

### Patch Changes

- @templatical/import-html@0.44.3
  - @templatical/types@0.44.3

## 0.44.2

### Patch Changes

- @templatical/import-html@0.44.2
  - @templatical/types@0.44.2

## 0.44.1

### Patch Changes

- @templatical/import-html@0.44.1
  - @templatical/types@0.44.1

## 0.44.0

### Patch Changes

- Updated dependencies [841cb38]
  - @templatical/types@0.44.0
  - @templatical/import-html@0.44.0

## 0.43.3

### Patch Changes

- @templatical/import-html@0.43.3
  - @templatical/types@0.43.3

## 0.43.2

### Patch Changes

- @templatical/import-html@0.43.2
  - @templatical/types@0.43.2

## 0.43.1

### Patch Changes

- @templatical/import-html@0.43.1
  - @templatical/types@0.43.1

## 0.43.0

### Patch Changes

- be4ac17: Stripo import keeps one section per row, divider widths, page and band colours, structure padding and plugin CSS

  - **Each structure row is its own section.** Compiled HTML made one section per stripe, so a heading and a two-column row in the same cell landed in one section and copy between the columns was dropped or appended. Each direct row is now a section, in document order. Content before the columns stays before them, content after stays after them, and content that sat between them becomes a one-column section after the columns. An empty row is skipped. A padded cell split across those sections keeps the top padding on the first, the bottom on the last and the sides on each, and that split is `approximated`. Four or more floated columns in one row still fold into three.
  - **A line-drawing spacer is a divider.** `es-spacer` and `esd-block-spacer` imported as a spacer whenever they carried a height, so a `border-bottom` line became empty space. A visible `border-bottom` or `border-top` is now a divider: style, colour, thickness and width. No width, `auto` or `100%` spans the column; another percentage stays a percentage, rounded to two decimals and clamped to 0–100; a px width stays px until it fills the column's room. `double`, `groove`, `ridge`, `inset` and `outset` import as `solid`. A partial-width line aligned left or right is centred. Both are `approximated`. A spacer with no border stays a spacer.
  - **Page, band and body colours land on the surface that paints them.** `settings.backgroundColor` stayed `#ffffff`, so a Launchpad page of `#F3F4F6` imported white. The first painted `es-wrapper` or `es-wrapper-color` is now the page colour. An `es-*-body` fill is the section background. A transparent body leaves the stripe colour on the section. A stripe colour that differs from both the page and the body becomes `section.wrapper.backgroundColor`, and that section is `approximated`. A background image is reported and dropped; the colour still applies.
  - **Structure padding is the section's padding.** Sections kept the factory padding of 20 on every side. The structure cell's padding is now the section's, and the default is 0. Plugin HTML reads `es-p*` (`es-p20`, then `es-p10t` / `r` / `b` / `l`), and an inline padding overrides the sides it states.
  - **Plugin CSS reaches the blocks.** `options.css` was injected for detection and never reached the HTML walk, so a `p { color }` rule left the paragraph uncoloured. The same CSS is now applied inside each cell, with a `</style` breakout still neutralized. The report lists the blocks that remain in the content: a `<tr>` section the HTML walk invents is omitted, and Stripo's own section entries stay.

- Updated dependencies [be4ac17]
- Updated dependencies [be4ac17]
  - @templatical/types@0.43.0
  - @templatical/import-html@0.43.0

## 0.42.1

### Patch Changes

- @templatical/import-html@0.42.1
  - @templatical/types@0.42.1

## 0.42.0

### Patch Changes

- Updated dependencies [5758c24]
- Updated dependencies [cb82f7e]
  - @templatical/types@0.42.0
  - @templatical/import-html@0.42.0

## 0.41.0

### Patch Changes

- @templatical/import-html@0.41.0
  - @templatical/types@0.41.0

## 0.40.0

### Patch Changes

- Updated dependencies [b7ff7d9]
  - @templatical/types@0.40.0
  - @templatical/import-html@0.40.0

## 0.39.4

### Patch Changes

- @templatical/import-html@0.39.4
  - @templatical/types@0.39.4

## 0.39.3

### Patch Changes

- @templatical/import-html@0.39.3
  - @templatical/types@0.39.3

## 0.39.2

### Patch Changes

- @templatical/import-html@0.39.2
  - @templatical/types@0.39.2

## 0.39.1

### Patch Changes

- @templatical/import-html@0.39.1
  - @templatical/types@0.39.1

## 0.39.0

### Patch Changes

- Updated dependencies [a2b4cde]
  - @templatical/types@0.39.0
  - @templatical/import-html@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [67cd83d]
  - @templatical/types@0.38.0
  - @templatical/import-html@0.38.0

## 0.37.0

### Patch Changes

- @templatical/import-html@0.37.0
  - @templatical/types@0.37.0

## 0.36.0

### Minor Changes

- 7b745b1: Add `@templatical/import-stripo`, a converter from Stripo plugin HTML (`getTemplateData`) and compiled File→HTML exports to Templatical template JSON. Auto-detects the surface from class attributes; pass `{ css }` for the plugin stylesheet.

### Patch Changes

- Updated dependencies [d8e38e4]
  - @templatical/types@0.36.0
  - @templatical/import-html@0.36.0
