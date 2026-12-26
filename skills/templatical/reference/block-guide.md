# Block guide

Human-readable companion to `schema.json` (the authoritative contract). A
template is `{ "blocks": Block[], "settings": Settings }`. All sizes are pixels
and all colors are hex strings unless noted.

Each block's **Required** / **Optional** line is generated from `schema.json`;
the notes around it are hand-written. Read them together — the generated line
says what a field is typed as, the notes say what it means. In a generated line
`int` is a pixel value, a `string` named `color` / `*Color` is a hex string, a
`string` named `url` / `src` / `*Url` is an absolute URL, and a capitalised name
(`SpacingValue`, `ColumnLayout`, `MenuItem`) is a shape or enum declared in
`schema.json` — the notes under each block spell out the ones you need.

In the `Settings` list below, a field marked _optional_ may be omitted;
everything else is required.

**Contents:** [Settings](#settings) · [Common fields](#common-block-fields) · Layout — [section](#section), [spacer](#spacer), [divider](#divider) · Text — [title](#title), [paragraph](#paragraph), [menu](#menu), [table](#table) · Media & actions — [image](#image), [button](#button), [social](#social), [video](#video), [countdown](#countdown) · [html](#html) · [Merge tags](#merge-tags). Complete templates that exercise the trickier blocks (wrapper cards, multi-column layouts, tables) live in [`examples/`](./examples/).

## Settings

- `width` (int) — template width, typically `600`.
- `backgroundColor` (hex) — page background behind the email body.
- `textColor` (hex) — document default text color; inherited by text blocks that
  don't set their own `color`.
- `linkColor` (hex, _optional_) — global link color; links inherit the
  surrounding text color when unset.
- `linkUnderline` (bool) — underline body links document-wide.
- `fontFamily` (string) — default font stack.
- `preheaderText` (string, _optional_) — inbox preview text; not visible in the
  body.
- `locale` (string) — BCP-47 language tag (`"en"`, `"de"`, `"fr-CA"`), drives
  `<html lang>`.
- `direction` (`"ltr"` | `"rtl"`, _optional_) — writing direction of the
  email (`<mjml dir>` and the canvas). Unset follows `locale` (`ar` / `he` /
  `fa` / `ur` / … → `"rtl"`).

## Common block fields

Every block has these, so the per-block lists below leave them out:

- `id` (string) — unique within the template, e.g. `"title_1"`.
- `type` (string) — the block type (below).
- `styles` — `{ padding: { top, right, bottom, left }, backgroundColor?: hex }`.
- `visibility` (_optional_) — `{ desktop: bool, mobile: bool }` to hide per
  device.
- `displayCondition` (_optional_) — editor-managed conditional wrapper. Never
  emit it; the editor writes it when a user adds a display condition. `data` is
  opaque host state that round-trips.
- `mobile` (_optional_) — phone-only values, applied at 480px and below:
  `{ padding?: { top, right, bottom, left }, fontSize?: px, textAlign?: "left" | "center" | "right" }`,
  where `textAlign` is one of `left`, `center` or `right`. `padding` works on
  every block but `spacer`, `wrapper` and `slot` (a section shown as a hero
  keeps its desktop padding); `fontSize` on `title`, `paragraph`, `button`,
  `menu` and `table`; `textAlign` on those and on `image`, `social` and
  `video`. Leave it out when phones should look like desktop.

Do **not** add fields beyond those listed per type — the schema rejects unknown
properties.

## Layout

### section

Container that arranges blocks into columns.

<!-- BEGIN GENERATED FIELDS: section -->
**Required** — `columns` (ColumnLayout), `children` (Block[][]).
**Optional** — `l10n` (object), `stackOnMobile` (bool), `borderRadius` (BorderRadiusValue), `border` (BorderValue), `backgroundImage` (BackgroundImage), `hero` (SectionHero), `columnWidths` (int[]), `wrapper` (SectionWrapper).
<!-- END GENERATED FIELDS: section -->

- `columns` is one of `"1"`, `"2"`, `"3"`, `"4"`, `"2-1"`, `"1-2"`, `"3-1"`, `"1-3"`, `"1-2-1"`.
- `children` is an array of columns, each an array of blocks. The column count
  must match `columns` (`"1"` → one inner array; `"2"` / `"2-1"` / `"1-2"` /
  `"1-3"` / `"3-1"` → two; `"3"` / `"1-2-1"` → three; `"4"` → four).
- `borderRadius` — a px number for all corners, or `{ topLeft, topRight,
  bottomRight, bottomLeft }` for a radius per corner. Omit or `0` for square.
- `border` is `{ top, right, bottom, left }`, each side `{ width, style, color }`
  — width in px (`0` leaves that side undrawn), color a hex. It draws around the
  section box. Omit it for no border.
- `style` (inside each `border` side) is one of `"solid"`, `"dashed"`, `"dotted"`.
- `stackOnMobile` — omit or `true` keeps the default responsive stacking
  (columns stack below 480px); `false` keeps them side by side.
- `backgroundImage` paints an image behind the section's columns:
  `{ url, size, position: { x, y }, repeat, naturalWidth?, naturalHeight? }`.
  `x` is `"left"`, `"center"` or `"right"`; `y` is `"top"`, `"center"` or
  `"bottom"`; `repeat` is a boolean (`false` paints it once). `naturalWidth` /
  `naturalHeight` are the image file's own size in px — only a hero needs them.
  Set `styles.backgroundColor` too — it's the fallback when images are off.
- `size` (inside `backgroundImage`) is one of `"cover"`, `"contain"`, `"auto"`.
- `hero` draws a one-column section with a `backgroundImage` as a hero
  banner: `{ height, verticalAlign }`. The image always fills the box (`size`
  and `repeat` are ignored) and `border` isn't drawn. `height` is `"image"` —
  the box is as tall as the image drawn across its desktop width (a phone
  keeps that height), so set `backgroundImage.naturalWidth` and
  `naturalHeight` to the image's size in px — or a number, a fixed height in
  px with padding included. With more than
  one column, no image, or `"image"` without the size, the section renders as
  a regular one.
- `verticalAlign` (inside `hero`) is one of `"top"`, `"center"`, `"bottom"`.
- `wrapper` is an outer band: `{ backgroundColor?, padding?, borderRadius?,
  backgroundImage?, fullWidth? }` (e.g. a white card on a colored band); its
  `borderRadius` takes the same number-or-per-corner form. Omit `fullWidth` or
  set it `false` and the band is as wide as `settings.width`. `fullWidth: true`
  is MJML's `full-width="full-width"`: the band's background spans the
  recipient's window and the section stays at `settings.width`. A corner radius
  is ignored while `fullWidth` is on; the stored radius stays and applies again
  when it is off. Don't give both the wrapper and its section a
  `backgroundImage`, and don't put a wrapper `backgroundColor` behind a section
  image — Outlook on Windows breaks both.

Don't nest a section inside another section — MJML has no equivalent, so the
renderer drops it on export.

### spacer

<!-- BEGIN GENERATED FIELDS: spacer -->
**Required** — `height` (int).
**Optional** — `l10n` (object).
<!-- END GENERATED FIELDS: spacer -->

### divider

<!-- BEGIN GENERATED FIELDS: divider -->
**Required** — `lineStyle` ("solid" | "dashed" | "dotted"), `color` (string), `thickness` (int), `width` (int | "full" | PercentWidth).
**Optional** — `l10n` (object).
<!-- END GENERATED FIELDS: divider -->

`width` is `"full"` (the column), a pixel number, or a percentage of the column
from `"0%"` to `"100%"`, such as `"50%"`. Prefer `"full"` or a percentage: a
pixel width does not shrink on a phone.

## Text

### title

<!-- BEGIN GENERATED FIELDS: title -->
**Required** — `content` (string), `level` (HeadingLevel), `textAlign` ("left" | "center" | "right").
**Optional** — `l10n` (object), `color` (string), `fontFamily` (string).
<!-- END GENERATED FIELDS: title -->

- `content` is the heading text; inline HTML is allowed.
- A lone inline `font-family` in title or paragraph rich text gets its configured fallback stack in the canvas and exported email. A complete stack stays as written; see [font configuration](https://docs.templatical.com/guide/fonts).
- `level` is one of `1`, `2`, `3`, `4` — `1` is the largest.
- `color` inherits `settings.textColor` when unset.
- A title is always bold (weight 700), so don't wrap the whole `content` in
  `<strong>`: in web-safe fonts it changes nothing.

### paragraph

<!-- BEGIN GENERATED FIELDS: paragraph -->
**Required** — `content` (string).
**Optional** — `l10n` (object), `paragraphSpacing` (int).
<!-- END GENERATED FIELDS: paragraph -->

- `content` supports `<b>`, `<i>`, `<a href>`, `<br>`, `<ul>`, `<ol>`.
- `paragraphSpacing` is the px gap between this block's paragraphs; omit for the
  default `8`. It only affects content with more than one `<p>` — space around
  the block is `styles.padding`.

### menu

Horizontal nav row of links.

<!-- BEGIN GENERATED FIELDS: menu -->
**Required** — `items` (MenuItem[]), `fontSize` (int), `textAlign` ("left" | "center" | "right"), `separator` (string), `separatorColor` (string), `spacing` (int).
**Optional** — `l10n` (object), `fontFamily` (string), `color` (string), `linkColor` (string).
<!-- END GENERATED FIELDS: menu -->

- `items` — each is `{ id, text, url, openInNewTab: bool, bold: bool,
underline: bool, color?: hex }`.
- `separator` is the character drawn between items, e.g. `"•"`.

### table

<!-- BEGIN GENERATED FIELDS: table -->
**Required** — `rows` (TableRow[]), `hasHeaderRow` (bool), `borderColor` (string), `borderWidth` (int), `cellPadding` (int), `fontSize` (int), `textAlign` ("left" | "center" | "right").
**Optional** — `l10n` (object), `headerBackgroundColor` (string), `fontFamily` (string), `color` (string).
<!-- END GENERATED FIELDS: table -->

- `rows` — each is `{ id, cells: [{ id, content }] }`. Cell `content` is
  **plain text — no inline HTML** (unlike `title`/`paragraph`). Inline tags render
  literally: a cell of `"<b>Weight</b>"` shows the characters `<b>Weight</b>`, not
  a bold "Weight". A cell has only `id` and `content` — there is **no per-cell or
  per-column style field**.
- `hasHeaderRow` and `headerBackgroundColor` are the **only** table emphasis.
  `hasHeaderRow: true` bolds (and, with `headerBackgroundColor`, shades) the
  **top row only**. A label/value table with a bold left column is therefore
  **not** achievable in a `table` block — for that, use a 2-column `section` of
  `paragraph` blocks (whose `content` _is_ HTML) instead.

## Media & actions

### image

<!-- BEGIN GENERATED FIELDS: image -->
**Required** — `src` (string), `alt` (string), `width` (int | "full"), `align` ("left" | "center" | "right").
**Optional** — `l10n` (object), `height` (int), `naturalWidth` (int), `naturalHeight` (int), `borderRadius` (BorderRadiusValue), `border` (BorderValue), `linkUrl` (string), `linkOpenInNewTab` (bool), `placeholderUrl` (string), `decorative` (bool), `fluidOnMobile` (bool).
<!-- END GENERATED FIELDS: image -->

- `alt` — write meaningful alt text.
- `width` — `"full"` for a hero or banner that spans its column, a px number for
  a logo or icon. A px width keeps that width on phones; one at or above the
  column's room renders like `"full"` and fills the column there.
- `fluidOnMobile` — omit it and the image fills its column on a phone only when
  it already fills that column on desktop. `true` always fills the phone
  column; `false` keeps the desktop width there (it still shrinks to fit a
  narrower phone). Video has no such field.
- `naturalWidth` / `naturalHeight` — the image file's own size, filled in by
  the editor and the importers for the aspect-ratio lock. Never rendered; omit
  them.
- `height` — omit it: the height is then derived from the width and the image
  keeps its aspect ratio. Setting both stretches the image, because email
  clients don't support `object-fit`.
- `borderRadius` — omit or `0` for square. For a round avatar or portrait, use a
  square image and a radius of at least half its width (`999` is the usual
  shorthand). Outlook on Windows ignores it and shows square corners, so never
  rely on it for legibility. `{ topLeft, topRight, bottomRight, bottomLeft }`
  rounds each corner separately.
- `border` — `{ top, right, bottom, left }`, each side `{ width, style, color }`
  (`0` width leaves a side undrawn), drawn around the image itself and following
  its `borderRadius`. Omit it for no border.
- `style` (inside each `border` side) is one of `"solid"`, `"dashed"`, `"dotted"`.
- `decorative` — mark purely decorative images.
- `placeholderUrl` — design-time stand-in shown on the editor canvas when `src`
  is a merge tag. It never reaches the sent email; omit it unless `src` is a tag.

### button

<!-- BEGIN GENERATED FIELDS: button -->
**Required** — `text` (string), `url` (string), `backgroundColor` (string), `textColor` (string), `borderRadius` (BorderRadiusValue), `fontSize` (int), `buttonPadding` (SpacingValue), `align` ("left" | "center" | "right").
**Optional** — `l10n` (object), `openInNewTab` (bool), `border` (BorderValue), `lineHeight` (int), `fontFamily` (string), `fontWeight` ("regular" | "medium" | "bold"), `width` (int | "full" | PercentWidth).
<!-- END GENERATED FIELDS: button -->

- `fontWeight` is `"regular"` (400), `"medium"` (500) or `"bold"` (700). Omit
  it: the label renders bold.
- `buttonPadding` is `{ top, right, bottom, left }`.
- `borderRadius` — a px number, or `{ topLeft, topRight, bottomRight,
  bottomLeft }` for a radius per corner.
- `border` — `{ top, right, bottom, left }`, each side `{ width, style, color }`
  (`0` width leaves a side undrawn), drawn around the button. With a
  `backgroundColor` of `"transparent"` (the keyword; `""` and `"none"` don't
  work) it makes an outline (ghost) button — set `textColor` too, since a new
  button is `#333333` with white text.
- `style` (inside each `border` side) is one of `"solid"`, `"dashed"`, `"dotted"`.
- `align` places the button within its column; no visible effect when `width` is
  `"full"`.

### social

<!-- BEGIN GENERATED FIELDS: social -->
**Required** — `icons` (SocialIcon[]), `iconStyle` (SocialIconStyle), `iconSize` (SocialIconSize), `spacing` (int), `align` ("left" | "center" | "right").
**Optional** — `l10n` (object), `iconTone` (SocialIconTone).
<!-- END GENERATED FIELDS: social -->

- `icons` — each is `{ id, platform, url }`, or a custom icon
  `{ id, platform: "custom", url, imageUrl, alt }`.
- `platform` is one of: `facebook`, `twitter`, `instagram`, `linkedin`,
  `xing`, `youtube`, `tiktok`, `pinterest`, `email`, `whatsapp`, `telegram`,
  `discord`, `snapchat`, `reddit`, `github`, `dribbble`, `behance`, `website`
  (built-in icons), or `"custom"`.
- `imageUrl` (required when `platform` is `"custom"`, and only then) — the
  custom icon's image, drawn as wide as `iconSize` with its own proportions;
  a square image lines up with the built-in icons.
  `iconStyle` and `iconTone` don't apply to it (no badge, tint or rounding).
  Use it for a network with no built-in icon (Spotify, Vimeo, Artsy…). Give it
  `alt` too: the linter reports a missing image as an error
  (`structure.social-icon-missing-image`) and missing alt text as a warning
  (`a11y.social-icon-missing-alt`).
- `iconStyle` is one of `"solid"`, `"outlined"`, `"rounded"`, `"square"`,
  `"circle"`, `"plain"` (the glyph alone, no badge).
- `iconTone` is one of `"brand"` (each platform's color, the default),
  `"dark"`, `"light"`. Use `"light"` on a dark background. Dark-mode
  clients change the background but not images, so a `"dark"` `"plain"` or
  `"outlined"` icon carries a faint white halo, barely visible on light
  backgrounds, that keeps it visible as an outline. A light icon has none and
  can disappear where a client turns a dark background light. A filled shape
  is the most reliable either way.
- `iconSize` is one of `"small"`, `"medium"`, `"large"`.

### video

Renders as a thumbnail with a play button linking to the video.

<!-- BEGIN GENERATED FIELDS: video -->
**Required** — `url` (string), `thumbnailUrl` (string), `alt` (string), `width` (int | "full"), `align` ("left" | "center" | "right").
**Optional** — `l10n` (object), `openInNewTab` (bool), `height` (int), `placeholderUrl` (string).
<!-- END GENERATED FIELDS: video -->

- `height` — same aspect-ratio caveat as `image`.
- `placeholderUrl` — design-time stand-in for the thumbnail, shown on the editor
  canvas when `url` or `thumbnailUrl` is a merge tag. It never reaches the sent
  email.

### countdown

A hosted image of the time remaining until `targetDate`. Emit this block only
when the host configures `init({ countdown: { imageUrl } })`; otherwise export
contains an unrenderable marker. The SDK ships no GIF server. The host's image
service must keep the image current and handle expiry, including
`hideOnExpiry`. See [Countdown setup](https://docs.templatical.com/guide/countdown).

<!-- BEGIN GENERATED FIELDS: countdown -->
**Required** — `targetDate` (string), `timezone` (string), `showDays` (bool), `showHours` (bool), `showMinutes` (bool), `showSeconds` (bool), `separator` (":" | "-" | " "), `digitFontSize` (int), `digitColor` (string), `labelColor` (string), `labelFontSize` (int), `digitBackgroundColor` (string), `labelDays` (string), `labelHours` (string), `labelMinutes` (string), `labelSeconds` (string), `expiredMessage` (string), `expiredImageUrl` (string), `hideOnExpiry` (bool).
**Optional** — `l10n` (object), `fontFamily` (string).
<!-- END GENERATED FIELDS: countdown -->

- `targetDate` is wall-clock time, `"YYYY-MM-DDTHH:mm"`, read in `timezone`;
  never add `Z` or an offset.
- `timezone` is an IANA timezone such as `"Europe/Berlin"`.
- `separator` is `":"`, `"-"` or `" "` between the displayed units.
- `digitBackgroundColor` is the background the image draws behind the digits;
  `styles.backgroundColor` is the block's cell around the image.
- `showDays`, `showHours`, `showMinutes` and `showSeconds` choose the units.
- `expiredMessage`, `expiredImageUrl` and `hideOnExpiry` need matching behavior
  in the image service; static email HTML cannot apply them after sending.

### html

Raw-HTML escape hatch. Prefer native blocks — `html` content is not visually
editable in the editor afterward, so use it only when no other block fits.
Its markup passes through MJML unchanged. Follow the [pass-through rules](rules.md#pass-through-html-and-css) and check [caniemail](https://www.caniemail.com/) before relying on an HTML/CSS feature.

<!-- BEGIN GENERATED FIELDS: html -->
**Required** — `content` (string).
**Optional** — `l10n` (object).
<!-- END GENERATED FIELDS: html -->

## Merge tags

Personalize any text with `{{contact.field_name}}` — e.g.
`{{contact.first_name}}`, `{{contact.email}}`. They're substituted with real
recipient data when the email is sent.
