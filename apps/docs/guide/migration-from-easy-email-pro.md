---
title: Migrating from Easy Email Pro
description: Convert Easy Email Pro email templates to Templatical format using @templatical/import-easy-email-pro.
---

# Migrating from Easy Email Pro

This guide is for teams who've built email templates in [Easy Email Pro](https://www.easyemail.pro) — in the hosted editor, or through a product that embeds it — and want to move to Templatical's visual editor. **`@templatical/import-easy-email-pro`** converts an Easy Email Pro persist page into Templatical's `TemplateContent` format. Install it, run it, and use the sections below to finish off anything it can't map on its own.

The input is the persist JSON — `{ subject, content }` with `content.type === "page"`, or a bare page element. It is not `EditorCore.toMJML()` and not the compiled HTML.

## Installation

::: code-group

```bash [npm]
npm install @templatical/import-easy-email-pro
```

```bash [pnpm]
pnpm add @templatical/import-easy-email-pro
```

```bash [yarn]
yarn add @templatical/import-easy-email-pro
```

```bash [bun]
bun add @templatical/import-easy-email-pro
```

:::

### Without a build step (CDN)

You can also load it from a CDN:

```html
<script type="module">
  import { convertEasyEmailProTemplate } from 'https://cdn.jsdelivr.net/npm/@templatical/import-easy-email-pro/+esm';
  // ...then convert as shown in Usage below
</script>
```

## Usage {#usage}

```ts
import { convertEasyEmailProTemplate } from '@templatical/import-easy-email-pro';

const { content, report } = convertEasyEmailProTemplate(emailTemplate);

const editor = await init({
  container: '#editor',
  content,
});

console.log(report);
```

[Open in playground](https://play.templatical.com/scenes/import-easy-email-pro)

`convertEasyEmailProTemplate` is synchronous and returns an `ImportResult` with:

- `content` — the converted `TemplateContent` ready for the editor
- `report` — a conversion report with the status of each produced block (`converted`, `approximated`, `html-fallback`, or `skipped`)

`ImportReportEntry.sourceTag` is now `sourceType`, and `templaticalBlockType` is now `blockType`. `customFonts` is required and is `[]`, because this importer does not read web fonts from the source. `ConversionStatus`, `ImportReportEntry`, `ImportReport` and `ImportResult` are defined in `@templatical/types` and re-exported by this package.

It accepts:

- the persist envelope `{ subject, content }` where `content.type === "page"`
- a bare page element `{ type: "page", children, attributes, data }`
- either shape serialized as a JSON string

Extra `html` / `mjml` / `thumbnail` / `id` keys on the envelope are ignored.

::: tip
Pass the persist page, not `EditorCore.toMJML()` output. `toMJML` is a compile path — MJML markup that belongs to [`@templatical/import-mjml`](/guide/migration-from-mjml), not this package. Compiled HTML belongs to [`@templatical/import-html`](/guide/migration-from-html). Guessing between the three would send markup through the wrong converter.

`$var(name)` is a design token, not a merge tag. Values resolve against the nearest table (widget `data.input` first, then page `data.variables[]`). Unresolved leftovers stay unset rather than being stored as recipient fields.

Open-source Easy Email is a different JSON (`type: "section"` / `"text"` without the `standard-` prefix). This package throws a dedicated error rather than mis-import it. Zalify ships `easyEmailToEasyEmailPro()` for that direction.
:::

## Options {#options}

`convertEasyEmailProTemplate` accepts a second argument of type `ConvertEasyEmailProOptions`. `defaultLocale?: string` supplies `settings.locale` when the source declares no default language; the fallback is `"en"`. A declared default wins. Locale codes normalize `_` to `-`. A declared default or `defaultLocale` that still isn't a language tag, such as a templated <code v-pre>{{lang}}</code>, is ignored with a `report.warnings` entry naming it, and the next valid value or `"en"` applies.

This JSON format supplies no default language to the importer. Pass the language configured by the host as `defaultLocale`.

```ts
export interface ConvertEasyEmailProOptions {
  defaultLocale?: string;
}
```

## Report

Each `report.entries` item describes one produced block:

| Status | Meaning |
|---|---|
| `converted` | Mapped to a Templatical block with no loss of fidelity. |
| `approximated` | Mapped to the right block, with a clamp or flatten — `note` states what changed. |
| `html-fallback` | No block equivalent exists; the raw node is preserved as JSON inside an `HtmlBlock`. |
| `skipped` | Empty `logic`, `standard-wrapper`, `page-header` or `page-footer` — there was nothing to convert. |

```ts
console.log(report.summary);
// { total: 24, converted: 18, approximated: 5, htmlFallback: 0, skipped: 1 }

for (const entry of report.entries) {
  if (entry.status === 'approximated') {
    console.warn(`${entry.sourceType} approximated:`, entry.note);
  }
}
```

A `note` on an `approximated` entry names the original value. `report.warnings` carries document-level drops that do not attach to a single entry — a non-empty `subject` or `fonts[]`, leftover `$var()` counts, and `mobileAttributes` when any node carried them.

## Document shape

Easy Email Pro stores a design as a tree of typed nodes under a `page`:

```
EmailTemplate { subject, content }
  content: page
    data: { globalAttributes, blockAttributes, categoryAttributes, fonts, preheader, variables[] }
    attributes: { width, background-color, content-background-color, link-color, … }
    children: standard-section | standard-wrapper | standard-hero | page-header | page-footer | *_widget | AMP_* | custom
      standard-section.children: standard-column | standard-group
        standard-group.children: standard-column
          standard-column.children: leaf | nested structure
```

Leaves in the documented element list: `standard-text`, `standard-paragraph`, `standard-h1`–`h4`, `standard-button`, `standard-image`, `standard-divider`, `standard-spacer`, `standard-navbar` + `standard-navbar-link`, `standard-social` + `standard-social-element`, `standard-table2`, `raw`, `marketing-countdown`, `placeholder`. Inline inside rich text: `line-break`, `html-block-node`, `html-node`, `mergetag`. `uid` / `id` / `thumbnail` are discarded — Templatical mints its own IDs. `placeholder` is editor chrome and is skipped.

- **Easy Email Pro** stores this persist tree, plus optional `variables[]` (design tokens) and page `data`.
- **Templatical** stores templates as a JSON tree of typed blocks (`SectionBlock`, `ParagraphBlock`, etc.) and renders that tree to MJML at export time.

`@templatical/import-easy-email-pro` walks `page.children`, flattens `standard-group` and widgets, and constructs the equivalent Templatical blocks. The mapping table below is what it implements.

## Visual rebuild

For a handful of templates, rebuilding by hand next to an Easy Email Pro preview is faster than installing a package:

1. Open the Easy Email Pro design — the editor itself, or a preview of its compiled HTML — in one window.
2. Open the Templatical editor (or [the playground](https://play.templatical.com)) side-by-side.
3. Use that preview as your visual target. Do not feed `EditorCore.toMJML()` into this converter.
4. Drag in the equivalent Templatical blocks (see the [mapping table](#easy-email-pro-node-mapping) below).
5. Copy text content directly. Re-host images via your media library.
6. Reproduce styling using Templatical's [design tokens](/guide/theming).

For a larger batch, run `@templatical/import-easy-email-pro` first and use this path only to finish off what it left `approximated`, `skipped`, or as an `html-fallback` block.

## Renderer verification

Once you have a template in Templatical — imported or rebuilt by hand:

```ts
import { renderToMjml } from '@templatical/renderer';

const mjml = await renderToMjml(content);
```

A visual comparison against Easy Email Pro's own preview catches what the report cannot. Several of the losses below — `mobileAttributes`, page `fonts[]` — are dropped at the site they are read, with a note when the converter has somewhere to attach one.

There is no round-trip oracle. Templatical does not render Easy Email Pro JSON, and this package does not consume `EditorCore.toMJML()`.

## Node mapping {#easy-email-pro-node-mapping}

| Easy Email Pro | Templatical block | Notes |
|---|---|---|
| `page` | Template `settings` | `width` → `settings.width`; `background-color` → `settings.backgroundColor` after `$var`; `globalAttributes["font-family"]` / `color` → `fontFamily` (the whole stack, so its fallbacks survive) / `textColor`; `link-color` → `linkColor` when set; `preheader` → `settings.preheaderText` when non-empty. `content-background-color` is the default section fill, not the page background. |
| `standard-section` | `SectionBlock` | Own `background-color` → `section.styles.backgroundColor`; else the page `content-background-color`. `padding-*` → padding. Direct `standard-column` children, or the columns inside a single `standard-group`. `background-url` with its size, position and repeat → `backgroundImage` (see [Background images](#background-images)). |
| `standard-column` | Section `columns` / `children[i]` | Easy Email Pro renders through MJML, so MJML's column rules apply. A percent width (`"50%"`, `"33.33%"`) is that share; a px width is a share of the section's inner box (the section less its side padding); a column with no width takes the section divided by the column count. A width list within 2 percentage points of a layout (`1`, `2`, `3`, `4`, `2-1`, `1-2`, `3-1`, `1-3`, `1-2-1`) keeps that layout. Any other ratio of two to four columns keeps the even layout of that count and sets [`columnWidths`](/guide/sections-and-columns#custom-column-widths) to the shares scaled to 100: `20%` / `60%` / `20%` is `"3"` with `[20, 60, 20]`, converted. When the widths don't total 100 within 0.5 percentage points, the section entry is `approximated` and names the source widths: `30%` / `40%` is `"2"` with `[42.86, 57.14]`. Scaled shares that equal a layout keep it with no `columnWidths`, so `45%` / `45%` is `"2"`, `approximated`. A width that is not above 0 keeps the even layout, `approximated`. When the section's side padding leaves no inner box, px widths are dropped and the section is `approximated`. No report entry of its own. |
| `standard-group` | Flattened columns; `stackOnMobile: false` | A group of columns on a section is that section's column structure. Nested group-in-column flattens, `approximated`. A section's sole group whose children are all columns, and which is narrower than the section, keeps the section's columns and is `approximated`, naming the group width. A percentage width under 100% counts as narrower; a px width counts only when the section's inner width is known (the content width less the section's side padding) and the px width is below it. Otherwise the width is ignored without a note. |
| `standard-wrapper` | Inner section(s) `wrapper` | Outer `background-color` / `background-url` / padding → `section.wrapper`. One inner section → converted. Several inners → wrapper copied onto each, `approximated`. |
| `standard-hero` | 1-col `SectionBlock` with `hero` | Children walk as h1 / paragraph / button. `background-color` onto the section, `background-url` onto its `backgroundImage`, behind the content. `mode`, `height`, `background-width` / `background-height` and `vertical-align` map onto `hero` as for an MJML `mj-hero`; a `fixed-height` hero without a `height` (Easy Email Pro's default) is a regular section with the background image. `inner-padding` and `inner-background-color` are dropped (see [Lossy conversions](#lossy-conversions)). |
| `page-header` / `page-footer` | Their content's sections, band as `section.wrapper` | `data.content` converts in order the way page children do; a bare leaf lands in a 1-col section. The band's `background-color` / `background-url` / padding → `section.wrapper` on each resulting section. Several sections → wrapper copied onto each, `approximated`. Empty → `skipped`. |
| `placeholder` | Skip | Editor chrome. No entry. |
| `standard-text` / `standard-paragraph` | `ParagraphBlock` | `standard-text` is the default text block; both map the same way, attribute cascade included. Content from Slate children. Stays a paragraph even at a large `font-size`. |
| `standard-h1`–`h4` | `TitleBlock` | `level` 1–4 from the type. |
| `standard-button` | `ButtonBlock` | Label from children, not `data.content`. `href` → `url`. `width`: missing → the button fits its label; `100%` → `"full"`; a percentage above 0 and below `100%` → that percentage to two decimals (`"40%"`), a share of the column less the button's padding, so the button shrinks with its column on a phone; above `100%` → `"full"`, `approximated`; `0%` or below → fits its label, `approximated`; px stays px. `font-size` becomes `fontSize` when it is a px length or a bare number, rounded to whole pixels; any other value, or one that rounds to 0 or below, imports at the factory 15px, `approximated`. `line-height` becomes `lineHeight`, a multiple of the label size: `150%` is `1.5`, a number or `em` length is itself, and a px length is over the button's font size (`font-size: 18px` with `line-height: 27px` is `1.5`); a percentage or `em` beside a `font-size` it can't read keeps its ratio to that 15px label; `120%`, `normal` and a missing value stay unset, and a value it can't read imports at 1.2, `approximated`. Unset fill plus `border-enabled` is outlined — fill becomes `#ffffff` (not the factory `#333333`), `approximated`. |
| `standard-image` | `ImageBlock` | `src`, `alt`; `href` → `linkUrl`. `width`: missing or `100%` → `"full"`; px stays px, and becomes `"full"` once it fills the column's content width less the image's padding; a percentage under `100%` becomes px of that room, `approximated`. |
| `standard-divider` | `DividerBlock`, `SpacerBlock`, or no block | `border-color` / `border-width` / `border-style`. `width`: missing or `100%` → `"full"`; another percentage stays a percentage, clamped to 0–100; px stays px, and becomes `"full"` once it fills the column's content width less the divider's padding. An undrawn line becomes a spacer whose height is vertical padding plus transparent border width, `converted` with a height note; at 0px it is `skipped`. |
| `standard-spacer` | `SpacerBlock` | Height from `height` px. |
| `standard-navbar` + `standard-navbar-link` | `MenuBlock` | Link text from children; `href` → `url`; `target === "_blank"` → `openInNewTab`. |
| `standard-social` + `standard-social-element` | `SocialIconsBlock` | Platform inferred from the `href` hostname, matched on whole domain labels (`notfacebook.example` is not Facebook), then the `src` path. An unrecognised icon with an image becomes a custom icon (its own image, link and alt) in the same social block. A recognised platform with a custom `src` stays that platform, and the entry is `approximated`. Without an image, an unrecognised icon becomes a `website` icon and is reported approximated. |
| `standard-table2` / `standard-table2-tr` / `standard-table2-td` | `TableBlock` | Converted. Plain `tr` / `td` rows are read too. Each cell keeps its inline markup; block elements become line breaks and other elements are dropped, reported `approximated`. |
| `raw` | `HtmlBlock` | `data.content` as is. Converted. |
| `line-break` | `<br>` | Inside the parent rich-text. No entry. |
| `html-block-node` | HTML fragment | Inside the parent rich-text. No entry. |
| `html-node` | Inline HTML element | Inside the parent rich-text: `<tagName>` with its string attributes; void tags (`br`, `img`, …) self-close. No entry. An `html-node` directly in a column is `html-fallback`. |
| `mergetag` | <code v-pre>{{ name }}</code> | Inside the parent rich-text, written as Easy Email Pro renders it; the editor turns the token into a merge tag. No entry. |
| `marketing-countdown` | Overlay text + `ImageBlock` of `src` | The GIF is the timer. Does not emit `type: "countdown"`: rendering needs a server-side GIF service the SDK does not ship. Overlay blocks take the countdown's visibility, so a desktop-only countdown has desktop-only overlays. `approximated`; with no `src` and no overlay text, `skipped`. |
| kit `common-video` | `VideoBlock` | Converted when a URL is present; otherwise `html-fallback`. |
| kit shopwindow / qr-code / countdown-v2 | `HtmlBlock` | `JSON.stringify(node)`, `html-fallback`. |
| `section_widget` / `wrapper_widget` | Children | `$var` from `data.input`; every produced entry `approximated`. |
| AMP_* | `HtmlBlock` | `JSON.stringify(node)`, `html-fallback`. |
| `logic` | Children, or skip | Empty → `skipped`. Non-empty → children convert as if the wrapper were not there; only `converted` entries become `approximated`. The expression is not mapped onto `displayCondition`. A leaf that declares a condition itself, at the top level or inside a column, keeps its content; only a `converted` entry becomes `approximated` with the dropped condition, while an unknown node keeps `html-fallback`. A column that declares a condition, in a section or a nested group, and a group that declares one directly in a section (one group or several), keep their content the same way: every entry inside them names the condition. These types count as empty without children: `standard-paragraph`, `standard-text`, `standard-h1`, `standard-h2`, `standard-h3`, `standard-h4`, `standard-button`, `standard-navbar`, `standard-social`, `standard-section`, `standard-column`, `standard-group`, `standard-wrapper`, `logic`, `page-header`, `page-footer`. At the top level, a conditional `page-header` or `page-footer` holds its content in `data.content`, so it counts as empty only when that list has no items. Any other conditional node, including an unknown type's HTML fallback, still converts. |
| Any other `type` | `HtmlBlock` | The raw node is preserved as JSON, flagged `html-fallback`. |

`visible: "desktop"` / `"mobile"` maps onto `visibility`. Absent when the key is missing.

### Background images {#background-images}

`background-url` on a `standard-section` becomes the section's `backgroundImage`, and on a `standard-wrapper` or a page header / footer band the `wrapper.backgroundImage` of each section it holds. `background-size`, `background-position` (and `-x` / `-y`) and `background-repeat` come along, read through the same attribute cascade as every other attribute; one the node leaves out takes MJML's default (`auto`, `top center`, `repeat`), which is what Easy Email Pro renders. `full-width="full-width"` on a `standard-section` moves that section's own background colour and image onto `section.wrapper` with `fullWidth: true` and leaves the section background unset. The page `content-background-color` stays on the section when the section states no colour of its own. The same attribute on a `standard-wrapper`, page header or page footer sets `wrapper.fullWidth`. A full-width section inside a wrapper that is not full width keeps its background on the section.

A value with no exact Templatical keyword maps to the nearest one, `approximated` with a note. A size that fills a side (`100%`, `100% auto`, `auto 100%`, or a px width at least the email's) becomes `cover`, and any other length or percentage becomes `auto`. A percentage position snaps to the nearest of left, center and right (top, center and bottom), and a length to the left or top edge. `repeat-x`, `repeat-y`, `round` and `space` become `repeat`.

A `standard-hero`'s `background-url` becomes its section's `backgroundImage`, painted `cover` and unrepeated behind the content.

## Lossy conversions

- **`$var` unresolved leftovers** — `$var(name)` resolves against widget `data.input`, then page `variables[]`. A replacement is made only while the attribute, with the text still after the reference, stays within 65,536 characters; a reference that would take it past that stays verbatim and counts as unresolved. Literal text in the attribute is never cut. A name with no value is unset (`""` / leftover `$var(…)` do not become merge tags). One document-level warning names how many values resolved and how many were left unresolved.
- **`mobileAttributes`** — a second attribute bag for the mobile viewport. The importer doesn't map it to `block.mobile` yet, so phones show the desktop values. Dropped. One document-level warning when any node carried them.
- **Outlined buttons** — `border-enabled: true` plus an unset fill has no Templatical equivalent. After `createButtonBlock`, fill is written `#ffffff` so the factory `#333333` does not turn a ghost button into a dark pill. The outline is dropped; the entry is `approximated`.
- **5+ columns** — Templatical supports these column layouts (`1`, `2`, `3`, `4`, `2-1`, `1-2`, `3-1`, `1-3`, `1-2-1`). Four equal columns stay `"4"`. A section of five or more columns folds onto `"4"`; overflow children append onto the last slot, `approximated`, and the note names the four-column limit.
- **Nested group flatten** — a `standard-group` inside a column cannot become a nested `SectionBlock`. Inner column children splice into the parent column in document order, `approximated`, note `"nested group flattened (N columns)"`. Leaves convert; geometry is the loss.
- **Custom social PNGs** — An unrecognised `standard-social-element` with a `src` becomes a custom icon and keeps that image, link and alt. A recognised platform's custom `src` is not its built-in glyph, so that image is dropped and the entry is `approximated`.
- **AMP** — `AMP_*` nodes have no Templatical equivalent. Preserved as JSON inside an `HtmlBlock`, `html-fallback`.
- **`logic`** — Pro `logic.condition` / `logic.iteration` compile to Liquid (or a custom engine) at `toMJML` time. They are not `displayCondition.{ before, after }`. Empty nodes `skipped`. Populated nodes convert their children and drop the branching.
- **Countdown as GIF** — `marketing-countdown` is overlay text plus an `ImageBlock` of `attributes.src`. Rendering Templatical's `countdown` block needs a server-side GIF service the SDK does not ship. A `blockRenderers.countdown` override can supply an image; otherwise the renderer emits a placeholder, so this package does not emit `countdown`. The GIF is a static image; the timer does not tick.
- **Header and footer lock** — `page-header` / `page-footer` content becomes ordinary sections. The fixed position and the `editable` flag have no Templatical equivalent.
- **Hero inner box** — a `standard-hero`'s `inner-padding` (and its `-top` / `-right` / `-bottom` / `-left` longhands) and `inner-background-color` frame its content in a padded, filled box. A hero section has no inner box, so they are dropped with a note naming each, and the entry is `approximated`; the hero's own `padding` and `background-color` still apply.

::: tip
Nested groups flatten because MJML forbids a section inside a column, and `addBlock` does too. Inventing a nested `SectionBlock` would fail to render. Hero children walk into the hero section, so editable CTAs survive with the image behind them. Empty logic skips rather than become one opaque `HtmlBlock`, so a populated branch of product rows stays as converted children. Countdown stays an image so an OSS renderer does not blank the block.
:::

## Unmapped fields

- **`subject`** — Templatical templates have no subject-line field. A non-empty value is named in `report.warnings`.
- **`fonts[]`** — no document-level font-file table. A non-empty array is named in `report.warnings`. Text that depended on it renders in the fallback face.
- **`headStyles`** — no document-level head-style table. A non-empty value is named in `report.warnings`.
- **`thumbnail` / `id`** — silent; they are not recipient-facing.
- **`classAttributes`** — skipped in v1. One warning when the object is non-empty.
- **`breakpoint`** — silent. Templatical mobile is 375 / MJML 480; this package does not invent a setting.

A freshly imported template commonly fails `@templatical/quality`'s accessibility rules on arrival, and the [Agent Skill](/guide/agent-skill)'s `validate` command exits non-zero on it. Images exported from Easy Email Pro typically carry no `alt` text, and the importer copies that gap across — inventing a description would itself be an accessibility anti-pattern. Structural validation passes; the findings are about content. Add alt text to the imported images and the findings clear.

## Further coverage

[Open a discussion](https://github.com/templatical/sdk/discussions) with a redacted snippet of your Easy Email Pro persist JSON and what you're trying to achieve. We use these reports to improve `@templatical/import-easy-email-pro`'s coverage.
