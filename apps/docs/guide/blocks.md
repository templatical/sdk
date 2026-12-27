---
title: Block Types
description: Reference for every built-in block type in Templatical.
---

# Block Types

Blocks are the building units of every Templatical template. Each block represents a distinct piece of content -- a paragraph, an image, a button. Blocks can be placed directly in the template or inside sections for multi-column layouts. The editor renders them top-to-bottom in the order they appear.

Every block extends a common `Block` base with shared properties (`id`, `type`, `styles`, `displayCondition`, `visibility`), and each type adds its own specific properties.

To create blocks programmatically, see [Programmatic Templates](/guide/programmatic-templates). For default property values and how to customize them, see [Block & Template Defaults](/guide/defaults).

## Choosing the right block

| Need | Block | Notes |
|------|-------|-------|
| Headings, titles | [Title](#title) | Fixed-size headings (H1-H4) with block-level formatting |
| Body text, paragraphs | [Paragraph](#paragraph) | Rich text with inline formatting via TipTap |
| Photos, banners, logos | [Image](#image) | Optional link wrapping, responsive width |
| Call-to-action | [Button](#button) | Bulletproof buttons rendered through `mj-button` as HTML tables |
| Multi-column layout | [Section](#section) | The only block that holds other blocks |
| Visual separation | [Divider](#divider) | Horizontal line with style options |
| Vertical spacing | [Spacer](#spacer) | Empty space between blocks |
| Social links | [Social Icons](#social-icons) | Platform list and six icon styles (solid, outlined, rounded, square, circle, plain) |
| Navigation links | [Menu](#menu) | Horizontal link list with separators |
| Tabular data | [Table](#table) | Data table with optional header styling |
| Video preview | [Video](#video) | Clickable thumbnail (email clients don't support embedded video) |
| Countdown to a deadline | [Countdown](#countdown) | Animated image from `init({ countdown: { imageUrl } })`; [setup](/guide/countdown) |
| Raw markup | [HTML](#html) | Escape hatch for custom code |
| Domain-specific content | [Custom](#custom) | Your own block types with fields and Liquid templates |

## Title

A heading block with fixed size levels. Use titles for headings, section headers, and other prominent text.

Titles are bold (weight 700) on the canvas, while you edit them, and in the email. Inline bold inside a title asks for a heavier weight, which web-safe fonts such as Arial don't have, so it shows only in a font that does.

| Property | Type | Description |
|----------|------|-------------|
| `content` | `string` | HTML content |
| `level` | `1 \| 2 \| 3 \| 4` | Heading level (H1=36px, H2=28px, H3=22px, H4=18px) |
| `color` | `string` | Text color |
| `textAlign` | `'left' \| 'center' \| 'right'` | Horizontal alignment |
| `fontFamily` | `string` | Font family override |

## Paragraph

Body text rendered as HTML. The editor uses [Tiptap](https://tiptap.dev) for inline editing with formatting controls (bold, italic, links, alignment, font size, color, etc.). All formatting is applied inline -- there are no block-level formatting properties.

The export adds `mso-line-height-alt` to paragraph elements for classic Outlook for Windows, which rounds unitless line heights; bare text outside a paragraph element is not covered.

| Property | Type | Description |
|----------|------|-------------|
| `content` | `string` | HTML content |

## Image

Displays an image with optional link wrapping.

| Property | Type | Description |
|----------|------|-------------|
| `src` | `string` | Image URL |
| `alt` | `string` | Alt text |
| `width` | `number \| 'full'` | Display width in px, or `'full'` for 100%. See [Width on phones](/guide/images#width-on-phones) |
| `fluidOnMobile` | `boolean` | Omit for the automatic rule: full width on a phone only when the image fills its column on desktop. `true` always emits MJML `fluid-on-mobile`; `false` never does. See [Width on phones](/guide/images#width-on-phones) |
| `height` | `number` | Display height in px. Omit to derive it from the width and keep the aspect ratio |
| `align` | `'left' \| 'center' \| 'right'` | Horizontal alignment |
| `borderRadius` | `BorderRadiusValue` | Corner radius in px, or `{ topLeft, topRight, bottomRight, bottomLeft }` per corner. Omit or 0 for square corners |
| `border` | `BorderValue` | `{ top, right, bottom, left }`, each `{ width, style, color }`, drawn around the image. Width `0` leaves a side undrawn. Omit for no border |
| `decorative` | `boolean` | Hides the image from screen readers and sends an empty `alt` |
| `linkUrl` | `string` | Wraps image in a link |
| `linkOpenInNewTab` | `boolean` | Link target behavior |
| `placeholderUrl` | `string` | Placeholder shown in the editor when `src` uses a merge tag |
| `naturalWidth` / `naturalHeight` | `number` | The image file's own size, for the [aspect-ratio lock](/guide/images#aspect-ratio-lock). Never rendered |

## Button

A call-to-action button with customizable appearance.

| Property | Type | Description |
|----------|------|-------------|
| `text` | `string` | Button label |
| `url` | `string` | Link URL |
| `backgroundColor` | `string` | Button background color |
| `textColor` | `string` | Button text color |
| `borderRadius` | `BorderRadiusValue` | Corner radius in px, or one per corner |
| `border` | `BorderValue` | `{ top, right, bottom, left }`, each `{ width, style, color }`, drawn around the button (optional). For an outline button, set the background to the keyword `"transparent"` and set `textColor` too. A new button is `#333333` with white text. Clearing the fill exports `"transparent"`, because an omitted fill falls back to MJML's `#414141` |
| `fontSize` | `number` | Font size in px |
| `lineHeight` | `number` | Label line height as a multiple of `fontSize`. Omit for 1.2 (`BUTTON_LINE_HEIGHT`). It applies to every line of a wrapped label. A value that is not a finite number above 0 is ignored. `buttonLineHeight(block)` is the value the canvas and the email use. |
| `buttonPadding` | `SpacingValue` | Inner padding |
| `fontFamily` | `string` | Font family override |
| `fontWeight` | `'regular' \| 'medium' \| 'bold'` | Label weight: 400, 500 or 700. Omit for bold, which is how a button with no weight renders. |
| `openInNewTab` | `boolean` | Link target behavior |
| `width` | `number \| 'full' \| PercentWidth` | Omit to fit the label. A number is px. `'full'` spans the column. A percentage such as `'40%'` is a share of the column's content box (the column less the button's side padding). MJML renders it natively, so the button shrinks with its column on a phone. |
| `align` | `'left' \| 'center' \| 'right'` | Placement within the column. No visible effect when `width` is `'full'`. A percentage width still uses `align`. |

## Divider

A horizontal line separator.

| Property | Type | Description |
|----------|------|-------------|
| `lineStyle` | `'solid' \| 'dashed' \| 'dotted'` | Line style |
| `color` | `string` | Line color |
| `thickness` | `number` | Line thickness in px |
| `width` | `number \| 'full' \| '<n>%'` | Line width: pixels, `'full'` for the whole column, or a percentage of the column (`'50%'`) |

## Spacer

Empty vertical space.

| Property | Type | Description |
|----------|------|-------------|
| `height` | `number` | Height in px |

## HTML

Injects raw HTML into the template. Use this for content that cannot be expressed with other block types.

HTML block content passes through MJML without making it email-safe. Check client support on [caniemail](https://www.caniemail.com/) and run the [compatibility linter](/quality/compatibility/) for common failures, including inline SVG, forms and unsupported CSS.

The editor and the renderer output this markup unchanged; neither sanitizes it. If the HTML can come from untrusted sources, sanitize `content` on your server before saving or sending. To leave HTML blocks out of the rendered email entirely, pass [`allowHtmlBlocks: false`](/api/renderer-typescript) to `renderToMjml`.

| Property | Type | Description |
|----------|------|-------------|
| `content` | `string` | Raw HTML markup |

## Social Icons

A row of social media icons linking to platform profiles.

| Property | Type | Description |
|----------|------|-------------|
| `icons` | `SocialIcon[]` | List of social icons |
| `iconStyle` | `'solid' \| 'outlined' \| 'rounded' \| 'square' \| 'circle' \| 'plain'` | Shape. `plain` is the glyph alone, with no badge or outline |
| `iconTone` | `'brand' \| 'dark' \| 'light'` | Optional. Each platform's brand color (the default), or one tone for every icon. A filled shape draws the glyph in white on the tone, or near-black on `light` |
| `iconSize` | `'small' \| 'medium' \| 'large'` | Icon size |
| `spacing` | `number` | Space between icons in px |
| `align` | `'left' \| 'center' \| 'right'` | Horizontal alignment |

Email clients that switch to dark mode, such as the Gmail app and Outlook, change the background but leave images as they are. A dark `plain` or `outlined` icon therefore carries a faint white halo that is barely visible on light backgrounds and keeps the icon visible as an outline once the background turns dark. Light icons have no halo, so they stay clean on colored bands, but clients that turn a dark background light (the Gmail app on iOS, Outlook for Windows) can hide a light `plain` or `outlined` icon. A filled shape avoids both, since its badge brings its own contrast.

These platforms have built-in icons: Facebook, Twitter/X, Instagram, LinkedIn, XING, YouTube, TikTok, Pinterest, Email, Website, WhatsApp, Telegram, Discord, Snapchat, Reddit, GitHub, Dribbble, and Behance.

Each `SocialIcon` is a built-in icon or a custom icon:

```ts
type SocialIcon = BuiltInSocialIcon | CustomSocialIcon;

interface BuiltInSocialIcon {
  id: string;
  platform: BuiltInSocialPlatform; // every SocialPlatform except 'custom'
  url: string;
}

interface CustomSocialIcon {
  id: string;
  platform: 'custom';
  url: string;
  imageUrl: string; // the icon image
  alt?: string;     // read by screen readers in place of the icon
}
```

### Custom icons

A custom icon (`platform: 'custom'`) draws your own image in the row, for a network without a built-in icon or for your own artwork:

```json
{
  "id": "0193a1b2-7c4d-7e5f-8a9b-0c1d2e3f4a5b",
  "platform": "custom",
  "url": "https://www.artsy.net/partner/example-gallery",
  "imageUrl": "https://cdn.example.com/icons/artsy.png",
  "alt": "Artsy"
}
```

- It sits in the same row as the built-in icons, in its place in `icons`, and links to `url`.
- It is drawn as wide as the block's `iconSize` (24, 32 or 48px), and its height follows the image's proportions, so a square image lines up with the built-in icons.
- `iconStyle` and `iconTone` don't apply to it: the image is shown as it is, with no badge, tint or rounded corners.
- In the editor, choose **Custom icon** in an icon's platform list. The image field has the same Browse button and drag-and-drop upload as the image block, through your `media.onRequest` handler.
- The linter reports a custom icon with no image (`structure.social-icon-missing-image`, an error) and one with no alt text (`a11y.social-icon-missing-alt`, a warning).
- In a [localized template](./localized-templates.md), `alt` is translated per language like an image's alt text.

## Menu

A horizontal navigation menu with text links.

| Property | Type | Description |
|----------|------|-------------|
| `items` | `MenuItem[]` | Menu items |
| `fontSize` | `number` | Font size in px |
| `fontFamily` | `string` | Font family override |
| `color` | `string` | Text color |
| `linkColor` | `string` (optional) | Link color |
| `textAlign` | `'left' \| 'center' \| 'right'` | Alignment |
| `separator` | `string` | Character between items |
| `separatorColor` | `string` | Separator color |
| `spacing` | `number` | Space around separator |

Each `MenuItem` has:

```ts
interface MenuItem {
  id: string;
  text: string;
  url: string;
  openInNewTab: boolean;
  bold: boolean;
  underline: boolean;
  color?: string;
}
```

The export lays a menu with two or more items out a second time for classic Outlook on Windows, in a one-row table inside conditional comments, because Outlook ignores the separator's horizontal padding. The separator's cell carries `spacing` as padding. Other clients ignore that table. In Outlook a menu wider than its column wraps inside its cells rather than between items.

## Table

A data table with optional header row styling.

| Property | Type | Description |
|----------|------|-------------|
| `rows` | `TableRow[]` | Table rows |
| `hasHeaderRow` | `boolean` | Style first row as header |
| `headerBackgroundColor` | `string` (optional) | Header row background |
| `borderColor` | `string` | Border color |
| `borderWidth` | `number` | Border width in px |
| `cellPadding` | `number` | Cell padding in px |
| `fontSize` | `number` | Font size in px |
| `fontFamily` | `string` | Font family override |
| `color` | `string` | Text color |
| `textAlign` | `'left' \| 'center' \| 'right'` | Cell text alignment |

```ts
interface TableRow {
  id: string;
  cells: TableCell[];
}

interface TableCell {
  id: string;
  content: string;
  colSpan?: number; // integer 2–1000; absent means 1
}
```

A cell's `content` is inline HTML: text with `<strong>`, `<em>`, `<u>`, `<s>`, `<sub>`, `<sup>`, `<mark>`, `<a href>`, styled `<span>`s, merge-tag spans, and `<br>` for a line break. It holds no `<p>`, lists or headings. Escape `&`, `<` and `>` in text: a cell reading `a & b` is stored as `a &amp; b`. Cells stored before 1.0 held plain text and are escaped when they load ([Template versions](/api/template-versions#version-history)). A merge-tag or logic-tag value in a cell that contains `<` or `>` reaches the rendered HTML escaped (`&lt;`, `&gt;`), as in 0.x, so a send-time engine sees the escaped form; a value without them goes out raw.

In the editor, click a cell to edit it with the paragraph toolbar's inline controls. Enter adds a line break, Tab and Shift+Tab move to the next and previous cell, and Escape finishes.

### Column spans

A cell with `colSpan` spans that many columns and renders as `colspan` on its `<td>` or `<th>`. The cells it covers are left out of the row, as in HTML. A row's spans add up to its width, and the widest row is the table's column count, which `tableColumnCount(block)` from `@templatical/types` returns. A narrower row renders as written and ends before the table's right edge; `structure.table-row-span-mismatch` reports it as a warning. An integer `colSpan` above 1000 is read as 1000, and any other value that isn't an integer of at least 2 is read as 1. Cells span columns only: there is no row span.

```json
{
  "id": "r3",
  "cells": [
    { "id": "c7", "content": "<strong>Total</strong>", "colSpan": 2 },
    { "id": "c8", "content": "$18" }
  ]
}
```

In the editor, the cell toolbar's **Merge with next cell** joins a cell with the one after it in its row: the cell spans both, and the two contents go on separate lines. Merge is unavailable when the two cells together would span more than 1000 columns (`MAX_TABLE_COL_SPAN`). **Split cell** gives back the columns a cell spans: a cell with `colSpan` N becomes N cells, its content in the first and N − 1 empty cells after it. Removing the last column from the properties panel narrows a cell that spans into it. Spans are shared by every language of a [localized template](/guide/localized-templates): Merge and Split work from any language view that is enabled for authoring (a non-default version marked **Not enabled**, absent from `localization.locales`, is read-only and refuses them), and merging joins each language's own text, so no translation of the next cell is lost. The merged text is out of date when either cell's was out of date. Otherwise, when either cell still showed its untranslated, non-blank default, the merged text is out of date if it differs from the merged default and untranslated if it equals it. Headless, `changeTableSpan(block, rowId, cellId, "merge", defaultLocale)` (or `"split"`) from `@templatical/types` returns the changed block and leaves `block` as it was; it returns `null` when the change can't apply (no next cell, a cell with no span to split, or past 1000 columns). Or call `editor.changeTableSpan(blockId, rowId, cellId, change)` on `@templatical/core`'s `useEditor`.

Importing MJML keeps a cell's `colspan`. A `rowspan` other than 1 is dropped and the import report marks the table `approximated`.

## Video

Video blocks use a linked thumbnail rather than an embedded `<video>`; see [caniemail video support](https://www.caniemail.com/features/html-video/).

Displays a video thumbnail that links to the video URL.

::: tip Email client note
Email clients do not support embedded video playback. The renderer outputs a clickable thumbnail image that links to the video URL. Always provide a good `thumbnailUrl` -- it's the only thing recipients see in their inbox.
:::

| Property | Type | Description |
|----------|------|-------------|
| `url` | `string` | Video URL (YouTube, Vimeo, etc.) |
| `thumbnailUrl` | `string` | Thumbnail image URL |
| `alt` | `string` | Alt text for thumbnail |
| `width` | `number \| 'full'` | Display width in px, or `'full'` for 100%. See [Width on phones](/guide/images#width-on-phones) |
| `height` | `number` | Display height in px. Omit to derive it from the width and keep the aspect ratio |
| `align` | `'left' \| 'center' \| 'right'` | Horizontal alignment |
| `openInNewTab` | `boolean` | Link target behavior |
| `placeholderUrl` | `string` | Editor-only placeholder |

## Countdown

A live countdown to a deadline, rendered as an animated GIF.

Configure `init({ countdown: { imageUrl } })` to make the block insertable and render its image. Headless callers use `blockRenderers.countdown` with `renderCountdownImage`. The SDK ships no GIF server; without an image URL, rendering emits a `templatical:unrenderable-block` marker. See [Countdown setup](/guide/countdown) and [Blocks with no renderer](/backend/render#blocks-with-no-renderer).

| Property | Type | Description |
|----------|------|-------------|
| `targetDate` | `string` | Wall-clock date and time, `YYYY-MM-DDTHH:mm`, read in `timezone` |
| `timezone` | `string` | IANA timezone the target is interpreted in |
| `showDays` / `showHours` / `showMinutes` / `showSeconds` | `boolean` | Which units to display |
| `labelDays` / `labelHours` / `labelMinutes` / `labelSeconds` | `string` | Caption under each unit |
| `separator` | `':' \| '-' \| ' '` | Character between units |
| `digitFontSize` | `number` | Digit size in px |
| `digitColor` | `string` | Digit colour |
| `labelFontSize` | `number` | Caption size in px |
| `labelColor` | `string` | Caption colour |
| `digitBackgroundColor` | `string` | Background behind the digits, drawn by the countdown image (`styles.backgroundColor` is the block's cell) |
| `fontFamily` | `string` (optional) | Font family override |
| `expiredMessage` | `string` | Shown once the target has passed |
| `expiredImageUrl` | `string` | Image shown instead of the timer once expired |
| `hideOnExpiry` | `boolean` | Hide the block entirely after the target passes |

## Section

A layout container that holds one or more columns. See [Sections and Columns](/guide/sections-and-columns) for full details.

| Property | Type | Description |
|----------|------|-------------|
| `columns` | `ColumnLayout` | Column layout preset: `"1"`, `"2"`, `"3"`, `"4"`, `"1-2"`, `"2-1"`, `"1-3"`, `"3-1"`, `"1-2-1"`. Widths and column counts are in [Sections and Columns](/guide/sections-and-columns). |
| `children` | `Block[][]` | Array of block arrays, one per column |
| `stackOnMobile` | `boolean` | Omit or `true`: columns stack on mobile (MJML default). `false`: stay side by side (`mj-group`) |
| `borderRadius` | `BorderRadiusValue` | Corner radius in px, or one per corner (optional; omit or `0` for square corners) |
| `border` | `BorderValue` | `{ top, right, bottom, left }`, each `{ width, style, color }`, drawn around the section box (optional; omit for no border) |
| `backgroundImage` | `BackgroundImage` | Optional image behind the section — `{ url, size, position: { x, y }, repeat }` — rendered as `background-url` plus size, position and repeat on the `mj-section`. `size` is `"cover"`, `"contain"` or `"auto"`; `x` is `"left"`, `"center"` or `"right"`; `y` is `"top"`, `"center"` or `"bottom"`. `styles.backgroundColor` is its fallback. `naturalWidth` / `naturalHeight` (optional) are the image file's own size in px; a hero uses them to match its shape. |
| `hero` | `SectionHero` | Optional. Renders a one-column section with a background image as an `mj-hero`, the image filling the box behind the content: `{ height, verticalAlign }`. `height` is `"image"` (the box is as tall as the image drawn across its desktop width, from `backgroundImage.naturalWidth` / `naturalHeight`) or a fixed height in px, padding included; `verticalAlign` is `"top"`, `"center"` or `"bottom"`. The image always fills the box (`size` and `repeat` don't apply) and no `border` is drawn. With more than one column, no image, or `"image"` without the size, the section renders as a regular one, and the `structure.hero-not-applied` warning says why. |
| `wrapper` | `SectionWrapper` | Optional outer frame — `{ backgroundColor?, padding?, borderRadius?, backgroundImage?, fullWidth? }` — rendered as an `mj-wrapper` band around the section. `fullWidth: true` spans the recipient's window (`full-width` on `mj-wrapper`) while the section stays at `settings.width`; a corner radius is ignored while it is on. Absent or false keeps the band at the email width. An embedder-owned card around the authored sections is a [layout](/guide/layout) overlay. |

### Columns in clients without style support

In email clients that remove `<style>`, a multi-column section that stacks on phones still shows its columns side by side on a wide screen, and stacks them at their desktop widths on a narrow one. Nothing needs configuring.

[caniemail](https://www.caniemail.com/features/html-style/) lists these clients as having no `<style>` support:

- Gmail with a non-Google account (iOS and Android apps)
- Gmail's mobile webmail
- GMX and WEB.DE webmail, SFR, and LaPoste

Each column gets `css-class="tpl-col-<px>"`, its desktop width floored to whole pixels, as an inline `max-width`. A rule in the kept `<style>` sets `.tpl-col-<px>, … { max-width: 100% !important; }` inside `@media only screen and (max-width:479px)` and lifts the cap only on narrow screens. On desktop the cap stays on, so clients that read `<style>` but ignore media queries, such as Outlook on the web, keep columns side by side. In clients with media query support, the cap can leave under a pixel of slack per column. Outlook on Windows uses MJML's conditional tables. Widths are floored, so the caps never exceed the section.

A one-column section and a section with `stackOnMobile: false` (an `mj-group`, whose columns already carry inline widths) get no class.

::: tip Email client note: borders and corners in Outlook
- Outlook on Windows ignores `border-radius`, including the four-value (per-corner) form.
- Dashed and dotted borders compile, and Outlook's rendering engine often paints them solid.
- An image border is drawn on the `<img>`, and Outlook often drops it. Section and button borders sit on the `<td>`, which is the durable place for a border.
:::

::: tip Email client note: background images
- Set a background color as well. It shows while the image loads, when images are off, and in clients that don't support background images.
- A merge tag works as the URL (for example <code v-pre>{{ hero_url }}</code>). The canvas shows the fallback color for it, since there is no image to load yet. Quotes inside the tag are percent-encoded, so avoid quoted arguments (<code v-pre>{{ hero | default: 'x.jpg' }}</code>).
- Outlook on Windows draws the image with VML, where an image at its original size (`auto`) tiles from the top center whatever `position` and `repeat` say.
- In Outlook on Windows, a wrapper's background color paints over the section's background image, and an image on both the wrapper and the section breaks the layout. The `structure` linter warns about both.
:::

::: tip Email client note: heroes
- A hero always renders at a fixed height: classic Outlook on Windows ignores MJML's fluid height and would shrink the box to its content. **Match image** sets that height to the image's own height across the box, so on a phone the box keeps its desktop height and the image is cropped at the sides to cover it.
- Outlook on Windows draws the image with VML from the top of the box, at the box's width and the image's own height for that width, clipped to the box. A box shorter than the image shows the image's top, whatever `position` says.
- A merge-tag URL works with a fixed height. **Match image** needs the image's size, which a merge tag can't give until the email is sent. Without the size, Outlook on Windows stretches the image to the box's height.
:::

## Custom

A user-defined block type powered by field definitions and a Liquid template. See [Custom Blocks](/guide/custom-blocks) for full details.

| Property | Type | Description |
|----------|------|-------------|
| `customType` | `string` | Unique identifier for the custom block type |
| `fieldValues` | `Record<string, unknown>` | Current values for defined fields |
| `renderedHtml` | `string` | Cached rendered output |
| `renderedStylesheet` | `string` | The definition's `stylesheet`, copied in alongside `renderedHtml` |
| `dataSourceFetched` | `boolean` | Whether the data source has been fetched |
