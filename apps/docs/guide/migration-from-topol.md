---
title: Migrating from Topol
description: Convert Topol.io email templates to Templatical format using @templatical/import-topol.
---

# Migrating from Topol

This guide is for teams who've built email templates in [Topol.io](https://topol.io)'s drag-and-drop editor — directly, or through a product that embeds it — and want to move to Templatical's visual editor. **`@templatical/import-topol`** converts a Topol design into Templatical's `TemplateContent` format directly — install it, run it, and use the sections below to finish off anything it can't map on its own.

## Installation

::: code-group

```bash [npm]
npm install @templatical/import-topol
```

```bash [pnpm]
pnpm add @templatical/import-topol
```

```bash [yarn]
yarn add @templatical/import-topol
```

```bash [bun]
bun add @templatical/import-topol
```

:::

### Without a build step (CDN)

You can also load it from a CDN:

```html
<script type="module">
  import { convertTopolTemplate } from 'https://cdn.jsdelivr.net/npm/@templatical/import-topol/+esm';
  // ...then convert as shown in Usage below
</script>
```

## Usage {#usage}

```ts
import { convertTopolTemplate } from '@templatical/import-topol';

// Topol hands you the design directly from its editor's onSave callback.
// Fetched from its REST API instead, it sits under "definition" (the
// template endpoint) or "json" (the predefined-templates endpoint) — not
// the response object itself.
const res = await fetch('https://app.topol.io/api/templates/123').then((r) => r.json());

// Convert to Templatical format
const { content, report } = convertTopolTemplate(res.data.definition);

// Use in the editor
const editor = await init({
  container: '#editor',
  content,
});

// Check the conversion report for any issues
console.log(report);
```

[Open in playground](https://play.templatical.com/scenes/import-topol)

`convertTopolTemplate` is synchronous and returns an `ImportResult` with:
- `content` — the converted `TemplateContent` ready for the editor
- `report` — a conversion report with the status of each source node (`converted`, `approximated`, `html-fallback`, or `skipped`)

`ImportReportEntry.sourceTag` is now `sourceType`, and `templaticalBlockType` is now `blockType`. `customFonts` is required and is `[]`, because this importer does not read web fonts from the source. `ConversionStatus`, `ImportReportEntry`, `ImportReport` and `ImportResult` are defined in `@templatical/types` and re-exported by this package.

It also accepts the design serialized as a JSON string, for callers that store or transmit it that way.

::: tip
Pass the design object itself, not Topol's whole API response. Topol's editor hands it to you directly, as the first of four arguments to `onSave` — no envelope to unwrap there. Its REST APIs do wrap it, and which field holds the design depends on the endpoint: the template-retrieval endpoint returns `{ data: { id, name, screenshot_url, definition, html } }`, so use `.data.definition`; the predefined-templates endpoint returns the design under `json`, alongside `html`. Passing either envelope by mistake, as an object or as a JSON string, is recognised — the converter sees a `json` or `definition` key on a root with the wrong shape and names both fields in the error. A root with a different shape altogether — not an object, unparseable JSON, or an object with neither key — still throws, naming what it expected instead. The design is unwrapped explicitly rather than detected automatically, because guessing which field holds it risks importing an envelope's `html` string — output that belongs to `@templatical/import-html`, not this package.
:::

## Languages {#languages}

The `langs[]` entry with `primary: true` declares the default; otherwise the first entry does. Each source `uid` is mapped to a newly generated block id. `translations[uid].content` becomes text through the existing `mj-text`/`mj-button` conversion. When the primary key isn't a language tag and `defaultLocale` (or `"en"`) is used instead, that language's translations become the base fields, and other languages are measured against them. Image `attributes.alt` becomes text; `attributes.href` becomes button `set.url` or image `set.linkUrl`; image `attributes.src` becomes `set.src`.

`translations["mj-preview"].content` supplies the preheader, including the default entry's preview. `mj-subject` is dropped with a warning because the host owns the subject. Translations targeting a skipped block or an HTML fallback are dropped with warnings. Language-conditional section variants are not read.

The mappings follow [Topol's documented language structure](https://docs.topol.io/email-editor/guide/multilingual-templates.html), checked 2026-10-28. Fixtures are built from that documentation, not real multilingual exports.

Codes normalize `_` to `-` and must pass `isLocaleTag`. Unsupported tags are dropped with a warning naming the language. Text entries carry `{ value, sourceHash }`, hashed from the imported default. Enable `init({ localization: { locales } })` with the imported languages to show the Languages menu. Check the result with `template-tools validate imported.json --locale <tag>` and inspect `report.warnings`.

## Options {#options}

`convertTopolTemplate` accepts a second argument of type `ConvertTopolOptions`. `defaultLocale?: string` supplies `settings.locale` when the source declares no default language; the fallback is `"en"`. A declared default wins. Locale codes normalize `_` to `-`. A declared default or `defaultLocale` that still isn't a language tag, such as a templated <code v-pre>{{lang}}</code>, is ignored with a `report.warnings` entry naming it, and the next valid value or `"en"` applies.

```ts
export interface ConvertTopolOptions {
  defaultLocale?: string;
}
```

## Reading the report

Each `report.entries` item describes one source node:

| Status | Meaning |
|---|---|
| `converted` | Every attribute with a Templatical home was carried across. |
| `approximated` | Mapped to the right block, but a value was coerced to fit a closed range — `note` states what was coerced. |
| `html-fallback` | No block equivalent exists; the raw node is preserved as JSON inside an `HtmlBlock`. |
| `skipped` | Reserved for parity with the other `@templatical/import-*` packages — this converter does not currently produce it. |

```ts
console.log(report.summary);
// { total: 161, converted: 152, approximated: 9, htmlFallback: 0, skipped: 0 }

for (const entry of report.entries) {
  if (entry.status === 'approximated') {
    console.warn(`<${entry.sourceType}> approximated:`, entry.note);
  }
}
// <mj-social> approximated: Icon size 35px is not one of 24/32/48px; resolved to "medium".
```

A `note` on an `approximated` entry always names the value it replaced, so diffing `report.entries` between two runs shows exactly what a migration changed. `report.warnings` carries the handful of document-level drops that don't attach to a single entry — a dropped document line-height, for instance, covered under "Things that don't map automatically" below.

## Conversion model

Topol's own JSON tree already speaks in MJML-shaped tags — `mj-section`, `mj-column`, `mj-text`, `mj-button`, and so on — even though Topol is not MJML itself. Its root node is `mj-global-style`, not MJML's `<mjml>`/`<mj-body>` pair. The root's sections may sit under `mj-container` or `mj-body`; the importer accepts both. A few tags pack information differently: a single `mj-social` node carries every icon as `<platform>-href` attributes, rather than nesting child `mj-social-element`s the way hand-written MJML does. Rich content sits in a `content` field beside each node's `attributes`, not inside it.

- **Topol** stores a design as this tree of tag-shaped nodes, plus a root-level `attributes` object holding per-tag and per-selector style defaults — the same role MJML's `<mj-attributes>` plays, flattened onto the root instead of nested under `<mj-head>`.
- **Templatical** stores templates as a JSON tree of typed blocks (`SectionBlock`, `ParagraphBlock`, etc.) and renders that tree to MJML at export time.

`@templatical/import-topol` walks the Topol tree, resolves each node's own attributes against the root's per-tag and per-selector defaults, and constructs the equivalent Templatical block. The tag-mapping table below is what it implements.

## Path 1 — Rebuild visually using your Topol export as a reference

For a handful of templates, rebuilding by hand next to your Topol export is often faster than installing a package:

1. Open your Topol design — the editor itself, or the JSON export — in one window.
2. Open the Templatical editor (or [the playground](https://play.templatical.com)) side-by-side.
3. Use Topol's own preview, or the `html` field from its API response, as your visual target.
4. Drag in the equivalent Templatical blocks (see the [mapping table](#topol-tag-mapping) below).
5. Copy text content directly. Re-host images via your media library.
6. Reproduce styling using Templatical's [design tokens](/guide/theming) instead of Topol's attribute defaults.

Most Topol templates port in 10–20 minutes once you've done one or two. For a larger batch, run `@templatical/import-topol` first and use this path only to finish off what it left `approximated` or as an `html-fallback` block.

## Path 2 — Use Templatical's renderer to verify your work

Once you have a template in Templatical — imported or rebuilt by hand:

```ts
import { renderToMjml } from '@templatical/renderer';

const mjml = await renderToMjml(content);
// Compile with your own MJML library and compare the result against
// Topol's own `html` field, from the same API response that carries `json`.
```

A visual comparison catches what the report can't. Several of the losses below are never read by the importer at all, so nothing in `report.entries` points at them.

## Topol tag mapping {#topol-tag-mapping}

| Topol tag | Templatical block | Notes |
|---|---|---|
| `mj-section` (with `mj-column` children) | `SectionBlock` with `columns` | Column widths come from each column's `width`: a percentage, or a px width as a share of the section's inner box (the email width less the section's side padding). A column with no width is the email width divided by the column count, as `mj-column` draws it. A width list within 2 percentage points of a preset (`1`, `2`, `3`, `4`, `2-1`, `1-2`, `3-1`, `1-3`, `1-2-1`) keeps that preset; any other ratio of two to four columns sets `columnWidths` on the even layout of that count (see Column geometry under [Where the mapping is lossy](#where-the-mapping-is-lossy)). A column's room, the width an image is measured against, is its share of that inner box. `background-url` becomes `backgroundImage` (see [Background images](#background-images)). |
| `mj-column` | Section column | Holds a list of nested blocks. |
| `mj-text` | `TitleBlock` or `ParagraphBlock` | A single heading wrapping the whole content becomes a `TitleBlock`; anything else, two headings of one level included, becomes a `ParagraphBlock`. A node's `align` and `color` apply to a paragraph: `text-align` on its block elements (`justify` kept; an unknown value becomes `left`, `approximated`) and the colour on a `span` around each text run, without overriding a declaration the content already has. |
| `mj-button` | `ButtonBlock` | `href`, `background-color`, `color`, font, and `padding` as the block's outer spacing — its `margin` does not survive. `line-height` (the node's, else the `mj-button` or `button:` default) becomes `lineHeight`, a multiple of the label size: `150%` is `1.5`, a number or `em` length is itself, and a px length is over the button's `font-size`. `font-size` is a px length or a bare number, rounded to whole pixels; an unset one leaves the factory 15px, and any other value, or one that rounds to 0 or below, imports at 15px, `approximated`. `120%` (MJML's default), `normal` and a missing value stay unset. A value it can't read imports at 1.2, `approximated`. |
| `mj-image` | `ImageBlock` | `src`, `alt`, `href`, `width`, padding. `width` is `"full"` at `widthPercent` 100, when missing, or once it reaches the column less the image's side padding. |
| `mj-gif` | `ImageBlock` | Same fields as `mj-image` — Templatical has no dedicated GIF block. |
| `mj-divider` | `DividerBlock`, `SpacerBlock`, or no block | `border-color`, `border-width`, `border-style`, padding. An undrawn line becomes a spacer whose height is vertical padding plus transparent border width, `converted` with a height note; at 0px it is `skipped`. |
| `mj-spacer` | `SpacerBlock` | `height`. |
| `mj-social` | `SocialIconsBlock` | Each platform named in the node's `display` list with a matching `<platform>-href` becomes a `SocialIcon`. Topol packs every icon onto this one node's attributes, rather than nesting `mj-social-element` children the way hand-written MJML does. |
| Root `attributes` (plus the `background-color` of `mj-container` or `mj-body`) | Template `settings` | A bare `:color` / `a:color` sets the document's text/link colour; per-selector defaults (`h1:font-family` and similar) seed a heading's font when the heading sets none itself. A node's own attribute always wins over these. A font stack carries over whole, so its fallbacks survive. |
| Colours | — | A fully transparent `rgba()` is unset (a button fill becomes `transparent`); a partly transparent one keeps its `rgba()` string. |
| Anything else | `HtmlBlock` | No Templatical block exists for the tag; the raw node is preserved as JSON, flagged `html-fallback`. |

### Background images {#background-images}

`background-url` on an `mj-section` becomes the section's `backgroundImage`, with `background-size`, `background-position` (and `-x` / `-y`) and `background-repeat`. Topol renders through MJML, so an attribute the section leaves out takes MJML's default (`auto`, `top center`, `repeat`), and the image paints where it did.

A value with no exact Templatical keyword maps to the nearest one, and the section entry is `approximated` with a note. A size that fills a side (`100%`, `100% auto`, `auto 100%`, or a px width at least the email's) becomes `cover`, and any other length or percentage becomes `auto`. A percentage position snaps to the nearest of left, center and right (top, center and bottom), and a length to the left or top edge. `repeat-x`, `repeat-y`, `round` and `space` become `repeat`.

## Where the mapping is lossy

Every leaf tag in the mapping table above converts — Topol's own editor doesn't emit anything this importer treats as `html-fallback` in practice. Within that, a few conversions are approximations rather than exact matches, each recorded as an `approximated` entry with a `note` in `report.entries`:

- **Column geometry** — Templatical supports these column layouts (`1`, `2`, `3`, `4`, `2-1`, `1-2`, `3-1`, `1-3`, `1-2-1`). A width list within 2 percentage points of a preset keeps that preset. Two, three or four columns that fit none keep the even layout of that count and [`columnWidths`](/guide/sections-and-columns#custom-column-widths) scaled to 100: `20%` / `60%` / `20%` is `"3"` with `[20, 60, 20]`, `converted`. When the widths don't total 100 within 0.5 percentage points, scaling changes the source layout, so the section is `approximated` and the note names the source widths: `30%` / `40%` is `"2"` with `[42.86, 57.14]`. Scaled shares that equal a preset keep that preset with no `columnWidths`, so `45%` / `45%` is `"2"`, `approximated`; a list within 2 points of a preset that doesn't total 100 (`48%` / `48%`) is `approximated` the same way. A column with no `width` takes the email width divided by the column count, not the space the stated widths leave, so `70%` beside a missing width is 70 / 50, scaled. A width that is not above 0 keeps the even layout, `approximated`. When the section's side padding leaves no inner box, px widths are dropped and the section is `approximated`. Any column past the fourth folds its content into the last one, and the note names the four-column limit.
- **Background images** — a `background-size`, `background-position` or `background-repeat` with no exact keyword maps to the nearest one. See [Background images](#background-images).
- **GIFs** — `mj-gif` imports as an `ImageBlock`, the same block `mj-image` produces. Templatical has no dedicated GIF block.
- **Heading levels** — `TitleBlock` supports levels 1 through 4. An `mj-text` wrapping a sole `<h5>` or `<h6>` clamps to level 4.
- **The `google` platform** — `SocialPlatform` has no `google` member, so a `google-href` maps to `website` instead. This is the common case, not an edge case: Topol's own social widget still writes `google-href` for Google+, a network retired years ago.
- **Social icon sizes** — `SocialIconsBlock` supports three sizes (24px, 32px, 48px). An `icon-size` outside those three resolves to the nearest one — and Topol's own default is 35px, so this is the common case for social blocks, not the exception.
- **Block IDs** — every imported block gets a freshly generated ID. IDs never appear anywhere in a Topol design, so nothing that keys off one — a comment thread keyed by block id, for example — survives an import.

## Things that don't map automatically

- **`layout` and `vertical-align`** — `layout` on an `mj-section` and `vertical-align` on `mj-column` are never read, so nothing in `report.entries` points at them. `full-width="full-width"` on an `mj-section` moves that section's background colour and image onto `section.wrapper` with `fullWidth: true` and leaves the section background unset. With no background the attribute is ignored.
- **A button's margin** — `ButtonBlock`'s `styles.padding` is its only outer-spacing field. Topol writes both `padding` and `margin` on every `mj-button`; `padding` fills that field, and `margin` is dropped rather than folded in, which would double the vertical space. The button's inner label padding (`buttonPadding`) keeps Templatical's default too, since Topol has no separate attribute for it.
- **A paragraph's node-level font** — `ParagraphBlock` has no field for a node-level `font-family`; a paragraph keeps a font only where its `content` HTML carries one inline. A node's `align` and `color` are applied (see the tag mapping table). In the editor, alignment survives the first edit on a `<p>` and colour on a `span`; alignment set on a list, table cell or `div`, or colour set on another element, is dropped on that first edit, so a paragraph whose alignment lands on such an element is reported `approximated`.
- **Imported webfonts** — Templatical has no webfont-import concept. The design root's top-level `fonts` array lists the webfonts imported into the Topol project (one design measures `["\"Cabin\", sans-serif"]`; another carries two entries), and the array is dropped — text that depended on it renders in its fallback face, with no warning at runtime. This is a different field from `attributes.fonts`, a comma-separated fallback stack on the same root that the importer does read, feeding the template's default `fontFamily` when nothing more specific sets one.
- **Per-icon social details** — `SocialIcon` carries only `id`, `platform`, and `url`. A `mj-social` icon's per-platform `alt` text, `*-icon-color`, and `text-mode` have nowhere to go. The `alt` text is worth checking after import — it's the same accessibility gap as the images below, on a different block.
- **Document line-height** — Templatical has no document-level line-height setting. Topol's root-level default is dropped, and the importer pushes a note into `report.warnings` naming the value — the one loss on this list that surfaces at runtime.
- **Unrecognized tags** — a Topol node the importer doesn't handle explicitly becomes an `HtmlBlock` holding the raw node as JSON, not markup, since Topol nodes aren't markup. Every leaf tag Topol's own editor produces is handled explicitly, so this is a safety net for hand-edited or third-party JSON more than something a normal export triggers. Reimplement the tag as a [Templatical custom block](/guide/custom-blocks) for a native, editable equivalent.

::: tip
A freshly imported template commonly fails `@templatical/quality`'s accessibility rules on arrival, and the [Agent Skill](/guide/agent-skill)'s `validate` command exits non-zero on it. Images exported from Topol typically carry no `alt` text, and the importer copies that gap across faithfully — inventing a description would itself be an accessibility anti-pattern. Structural validation passes; the findings are about content. Add alt text to the imported images and the findings clear.
:::

## Further help

[Open a discussion](https://github.com/templatical/sdk/discussions) with a redacted snippet of your Topol design and what you're trying to achieve. We use these reports to improve `@templatical/import-topol`'s coverage.
