---
title: Custom Blocks
description: Define your own block types with custom fields, Liquid templates, and data sources in Templatical.
---

# Custom Blocks

Custom blocks let you extend Templatical with your own block types. Define a set of fields, write a Liquid template for rendering, and optionally connect a data source. Users interact with custom blocks through the same drag-and-drop interface as built-in blocks.

::: warning Shadow DOM and host-side queries
Custom blocks render inside the editor's Shadow DOM by default. If your custom block needs to be reached from host page code (e.g. to wire up a third-party widget by ID), `document.querySelector` calls into the editor will not find it — walk the shadow root via `container.shadowRoot.querySelector(...)` instead, or opt out with `shadowDom: false`. See the [Shadow DOM guide](./shadow-dom) for the full host-integration story.
:::

## Defining a custom block

Pass custom block definitions through the editor config. The example below creates a "Testimonial" block with a quote, author details, avatar, and star rating. Once registered, users can drag it from the block palette into their template and edit each field from the settings panel.

```ts
import { init } from '@templatical/editor';

const editor = await init({
  container: '#editor',
  customBlocks: [
    {
      type: 'testimonial',
      name: 'Testimonial',
      icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
      description: 'Customer quote with photo and rating',
      fields: [
        { key: 'quote', label: 'Quote', type: 'textarea' },
        { key: 'authorName', label: 'Author Name', type: 'text' },
        { key: 'authorTitle', label: 'Author Title', type: 'text' },
        { key: 'avatar', label: 'Avatar', type: 'image' },
        { key: 'rating', label: 'Rating (1-5)', type: 'number', min: 1, max: 5, step: 1, default: 5 },
        { key: 'showRating', label: 'Show Rating', type: 'boolean', default: true },
      ],
      template: `
        <table style="width: 100%; font-family: sans-serif;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding: 20px; background: #f9fafb; border-radius: 8px;">
              {% if showRating %}
                <p style="margin: 0 0 12px; font-size: 18px; letter-spacing: 2px;">
                  {% if rating >= 1 %}&#9733;{% else %}&#9734;{% endif %}
                  {% if rating >= 2 %}&#9733;{% else %}&#9734;{% endif %}
                  {% if rating >= 3 %}&#9733;{% else %}&#9734;{% endif %}
                  {% if rating >= 4 %}&#9733;{% else %}&#9734;{% endif %}
                  {% if rating >= 5 %}&#9733;{% else %}&#9734;{% endif %}
                </p>
              {% endif %}
              <p style="margin: 0 0 16px; font-size: 16px; font-style: italic;
                        color: #333; line-height: 1.5;">"{{ quote }}"</p>
              <table cellpadding="0" cellspacing="0">
                <tr>
                  {% if avatar != blank %}
                    <td style="vertical-align: middle; padding-right: 12px;">
                      <img src="{{ avatar }}" width="40" height="40"
                           style="border-radius: 50%; display: block;"
                           alt="{{ authorName }}" />
                    </td>
                  {% endif %}
                  <td style="vertical-align: middle;">
                    <p style="margin: 0; font-weight: 600; font-size: 14px;">
                      {{ authorName }}
                    </p>
                    {% if authorTitle != blank %}
                      <p style="margin: 2px 0 0; font-size: 13px; color: #666;">
                        {{ authorTitle }}
                      </p>
                    {% endif %}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      `,
    },
  ],
});
```

![Custom blocks overview](/images/custom-blocks-overview.png)

1. **Block palette** — The `name` and `icon` appear here. Users drag the block from the palette into their template.
2. **Settings panel** — Each entry in `fields` becomes a form control where users can edit the block's content.
3. **Editor canvas** — The Liquid `template` renders with HTML-escaped field values from the settings panel; the canvas sanitizes the result.

::: tip Reordering the palette
By default a custom block appears in the palette after all built-in blocks. To promote it — or to hide built-in types you don't use — pass the [`paletteBlocks`](/api/editor#customizing-the-block-palette) option and reference your custom block by its `custom:`-prefixed type (e.g. `"custom:testimonial"`).
:::

## CustomBlockDefinition

```ts
interface CustomBlockDefinition {
  type: string;
  name: string;
  icon?: string;
  description?: string;
  fields: CustomBlockField[];
  template: string;
  placeholderTemplate?: string;
  dataSource?: DataSourceConfig;
  defaultStyles?: Partial<BlockStyles>;
  stylesheet?: string;
}
```

| Property | Required | Description |
|----------|----------|-------------|
| `type` | Yes | Unique identifier (used as `customType` on block instances) |
| `name` | Yes | Display name in the block palette |
| `icon` | No | Inline SVG string, image URL, or base64 data URI for the palette icon |
| `description` | No | Tooltip or subtitle in the palette |
| `fields` | Yes | Array of field definitions |
| `template` | Yes | Liquid template string for rendering |
| `placeholderTemplate` | No | Liquid canvas placeholder with the same field values; never exported — see [Canvas placeholder](#canvas-placeholder) |
| `dataSource` | No | External data fetching configuration |
| `defaultStyles` | No | Default block styles (padding, backgroundColor) — see [Default styles](#default-styles) |
| `stylesheet` | No | Definition-level CSS emitted once into the rendered MJML's `<mj-head>` and mirrored in the editor canvas — see [Stylesheets](#stylesheets) |

## Field types

Each field defines a form control in the block settings panel.

```ts
interface CustomBlockFieldBase {
  key: string;
  label: string;
  required?: boolean;
  placeholder?: string;
  readOnly?: boolean;
}
```

All field types extend this base. The `key` is used as the variable name in your Liquid template. Additional properties depend on the field `type`:

| Property | Applies to | Description |
|----------|------------|-------------|
| `required` | All | Mark the field as required |
| `placeholder` | All | Placeholder text for the input |
| `readOnly` | All | Prevent user editing (useful with data sources) |
| `default` | All | Default value when the block is created |
| `min`, `max`, `step` | `number` | Numeric constraints |
| `options` | `select` | Array of `{ label, value }` choices |
| `fields` | `repeatable` | Sub-field definitions |
| `minItems`, `maxItems` | `repeatable` | Item count bounds |

### text

Single-line text input.

```ts
{
  key: 'title',
  label: 'Title',
  type: 'text',
  default: 'Untitled',
}
```

### textarea

Multi-line text input for longer content.

```ts
{
  key: 'body',
  label: 'Body Text',
  type: 'textarea',
}
```

### image

Image URL input with upload/browse integration.

```ts
{
  key: 'heroImage',
  label: 'Hero Image',
  type: 'image',
}
```

### color

Color picker input.

```ts
{
  key: 'accentColor',
  label: 'Accent Color',
  type: 'color',
  default: '#6366f1',
}
```

Scope a color field to a specific color role — or lock it to one — with `presets` and `allowCustom`. They take the same shape as the editor-wide [`colors`](/api/editor#preset-colors) config but apply to this field only, so one field can offer an accent/ink pair while every other color field keeps the global palette:

```ts
{
  key: 'buttonColor',
  label: 'Button Color',
  type: 'color',
  presets: ['#0b5cff', '#111827'],
  allowCustom: false, // authors pick only from the two brand colors
}
```

A field config refines the editor-wide one — it can restrict what authors may do, but never unlock what the editor locked:

- **Unset inherits.** A field that sets neither gets the editor's palette and its `allowCustom` setting.
- **`presets`** must be `#rgb` / `#rrggbb` hex, validated exactly like editor-level presets — invalid entries are skipped with a console warning naming the block and the field. An empty list (`presets: []`) or a list whose entries are all invalid narrows nothing, so the field falls back to the editor's palette (also warned).
- **`allowCustom: false`** locks this field to its palette even while the rest of the editor allows free-form entry. **`allowCustom: true` cannot unlock a field when the editor-wide `colors.allowCustom` is `false`** — that request is ignored with a warning.
- **Off-palette defaults are flagged.** When the field ends up locked, a `default` outside its effective palette is warned about: new blocks would start on a color the picker offers no chip for.

A field's `presets` **replace** the editor palette for that field rather than intersecting it, so a locked field can carry its own colors: with the editor locked to `['#0b5cff', '#111827']` and a field set to `presets: ['#e11d48']`, that field's picker offers `#e11d48` alone, plus the leading "no color" chip every locked picker renders. What a field restricts is the author's freedom, not the size or membership of the palette — a field may list more colors than the editor-wide grid, and what it can never do is unlock a locked editor.

Narrowing a palette on a template that already has saved content can leave a stored color unselectable in locked mode — the picker then shows no chip checked; clearing the value with the leading "no color" chip re-enters the palette.

### number

Numeric input with optional min, max, and step constraints.

```ts
{
  key: 'rating',
  label: 'Rating',
  type: 'number',
  min: 1,
  max: 5,
  step: 1,
}
```

### select

Dropdown with predefined options.

```ts
{
  key: 'size',
  label: 'Size',
  type: 'select',
  options: [
    { label: 'Small', value: 'sm' },
    { label: 'Medium', value: 'md' },
    { label: 'Large', value: 'lg' },
  ],
  default: 'md',
}
```

### boolean

Toggle switch.

```ts
{
  key: 'showBadge',
  label: 'Show Badge',
  type: 'boolean',
  default: true,
}
```

### repeatable

A repeatable group of sub-fields. Users can add or remove items within the configured bounds. Each entry in `fields` follows the same field configuration as top-level fields. `template-tools custom-block validate` rejects a `minItems` or `maxItems` above 100 (`field.items-limit`); the editor doesn't enforce that ceiling. Nested repeatables are not supported.

```ts
{
  key: 'features',
  label: 'Features',
  type: 'repeatable',
  minItems: 1,
  maxItems: 5,
  fields: [
    { key: 'icon', label: 'Icon', type: 'image' },
    { key: 'text', label: 'Text', type: 'text' },
  ],
}
```

## Default styles

Use `defaultStyles` to declare the block's default `padding` and `backgroundColor` alongside the rest of the definition. The value is a `Partial<BlockStyles>` — specify only the fields you want to override; everything else falls back to the built-in defaults (`10px` padding all around, no background).

```ts
{
  type: 'pricing-table',
  name: 'Pricing Table',
  fields: [/* … */],
  template: '<table>…</table>',
  defaultStyles: {
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
  },
}
```

`defaultStyles` applies the moment a user drags the block from the palette onto the canvas. Users can still adjust padding/background per block instance through the block settings — `defaultStyles` only controls where each new instance starts.

This is the recommended way to opt custom blocks out of the SDK's default wrapper padding when the block's Liquid template already manages its own spacing (e.g. hero sections, product cards, or anything authored as full table HTML).

::: warning Existing blocks don't retroactively pick up `defaultStyles` changes
`defaultStyles` is applied once, when a new block instance is created from the palette. Blocks already on the canvas — or in saved templates — keep the styles they were created with. To see a `defaultStyles` change reflected on an existing block, delete it and drag a fresh instance. This is intentional: it prevents per-instance spacing tweaks made by end-users from being silently overwritten when a developer edits the definition.
:::

## Stylesheets

The renderer wraps your `template` output in an `mj-text` cell, which means MJML's automatic responsive behavior — column stacking, fluid images, mobile-first padding — applies to the *outer* layout but **does not reach inside** your custom block's HTML. A two-column custom block with a `<table>` layout, for example, needs to opt into its own mobile stacking via a media query.

Use `stylesheet` on the definition for CSS that should apply to all instances of the block: media queries, hover states, custom-block-specific font declarations, anchor color overrides. The renderer collects every definition's `stylesheet` from the content tree, dedupes (per `customType` and again per trimmed content), and emits each unique stylesheet **once** as `<mj-style>` inside `<mj-head>` — regardless of how many instances of the block the template contains. The editor canvas mirrors the same CSS so authored responsive behavior previews live.

```ts
{
  type: 'image-text',
  name: 'Image + Text',
  fields: [
    { key: 'image', type: 'image', label: 'Image' },
    { key: 'heading', type: 'text', label: 'Heading' },
    { key: 'body', type: 'textarea', label: 'Body' },
  ],
  template: `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
      <tr>
        <td class="tplc-image-text-cell tplc-image-text-cell--media" style="width: 40%; vertical-align: top;">
          <img src="{{ image }}" width="200" style="display: block; max-width: 100%;" />
        </td>
        <td class="tplc-image-text-cell tplc-image-text-cell--body" style="width: 60%; padding-left: 20px; vertical-align: top;">
          <h3 style="margin: 0 0 8px;">{{ heading }}</h3>
          <p style="margin: 0;">{{ body }}</p>
        </td>
      </tr>
    </table>
  `,
  stylesheet: `
    @media (max-width: 480px) {
      .tplc-image-text-cell {
        display: block !important;
        width: 100% !important;
        padding-left: 0 !important;
      }
      .tplc-image-text-cell--body {
        padding-top: 16px !important;
      }
    }
  `,
}
```

::: tip Namespace your class names
The SDK does not scope `stylesheet` selectors automatically. Two definitions that use the same class name will collide in the emitted `<mj-head>`. Prefix your classes per definition — the `tplc-<type>-<element>` convention (`tplc-image-text-cell`, `tplc-product-card-button`, …) keeps each definition's CSS isolated without runtime work.
:::

::: warning Email client caveats apply
Like all CSS in an email, your `stylesheet` rules are subject to per-client support. Notably, **Outlook on Windows (2007–2021, Word rendering engine) ignores `@media` queries entirely** — your block keeps its desktop layout there. That's the expected fallback: Outlook desktop is a desktop client, so retaining the desktop styling is usually the right outcome. Mobile clients (iOS Mail, Apple Mail, Gmail, Outlook mobile) support media queries and apply your responsive rules normally.

Stick to widely-supported CSS for the best results: `display`, `width`, `padding`, `background-color`, `border`, simple media queries on `max-width`. Avoid `flex`, `grid`, `position`, CSS animations, and similar advanced features in email contexts.
:::

## Liquid templates

The `template` property uses [Liquid](https://liquidjs.com/) syntax. Field values are available as top-level variables matching their `key` property. Here are the most common patterns:

**Output a variable:**

```liquid
<p>{{ title }}</p>
```

**Conditionals:**

```liquid
{% if showBadge %}
  <span>New</span>
{% endif %}

{% if price > 100 %}
  <p>Premium item</p>
{% elsif price > 50 %}
  <p>Mid-range item</p>
{% else %}
  <p>Budget item</p>
{% endif %}
```

**Optional text and image fields:**

```liquid
{% if avatar != blank %}
  <img src="{{ avatar }}" alt="{{ authorName }}" width="40" />
{% endif %}
```

::: tip
Liquid treats an empty string as true, and a field the user cleared holds an empty string. Compare against `blank` so the condition also hides a cleared field: a bare `{% if avatar %}` renders an `<img>` with an empty `src`.
:::

**Loops** (for repeatable fields):

```liquid
{% for feature in features %}
  <p>{{ feature.text }}</p>
{% endfor %}
```

**Default values:**

```liquid
<p>{{ title | default: "Untitled" }}</p>
```

**String filters:**

```liquid
<p>{{ name | upcase }}</p>
<p>{{ description | truncate: 100 }}</p>
```

**Comparisons:** `==`, `!=`, `>`, `<`, `>=`, `<=`, `and`, `or`, `contains`

For the full syntax reference, see the [Liquid documentation](https://liquidjs.com/tags/overview.html).

### Liquid budgets

`CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT` is `1e7` Liquid allocation units per render. Liquid counts range elements and the strings and arrays filters build toward this limit; literal HTML in the template isn't counted. `CUSTOM_BLOCK_LIQUID_RENDER_LIMIT` is a 2000 ms deadline per render, checked before each template step, so a single slow filter can run past it. The same limits apply to custom-block templates and preview recipe URL and body rendering. An exceeded limit raises a Liquid error: the editor shows a render error, `renderToMjml` rejects, `custom-block validate` reports `liquid.render`, and a preview recipe returns `ok: false` before making a request.

### Output escaping

<code v-pre>{{ }}</code>, `{% echo %}`, `{% liquid %}` echo and `{% cycle %}` output is HTML-escaped by default, including repeatable item fields. Liquid uses these exact replacements:

| Character | Entity |
| --- | --- |
| `&` | `&amp;` |
| `<` | `&lt;` |
| `>` | `&gt;` |
| `"` | `&#34;` |
| `'` | `&#39;` |

For a field intended to contain HTML, use Liquid's built-in `raw` filter:

```liquid
<div>{{ body | raw }}</div>
```

An explicit `| escape` on ordinary output escapes the value twice. Remove it when the template already uses default escaping. A `{% capture %}` stores its rendered, already-escaped output; print the captured value with <code v-pre>{{ name | raw }}</code> to avoid escaping it again:

```liquid
{% capture name %}{{ body }}{% endcapture %}{{ name | raw }}
```

When a filter produces HTML, escape the field before that filter and put `raw` last. For example, <code v-pre>{{ field | escape | newline_to_br | raw }}</code> keeps field text escaped while allowing the filter's `<br />` markup. `raw` must be last so the engine does not escape the generated HTML after the filter runs.

Use `| raw` only for HTML you intend to render. Always quote attribute values, such as <code v-pre>&lt;a href="{{ url }}"&gt;</code>: escaping protects quoted attributes only. Escaping does not validate URL schemes; validate URL fields from untrusted sources in your integration before rendering email.

The editor canvas also sanitizes each rendered block. It removes `script`, `style`, `iframe`, `object`, `embed`, `link`, `meta`, `base` and `form` elements, all `on*` attributes, `srcdoc`, and unsafe URL schemes. This sanitization applies only to the canvas, including output marked `| raw`; email output keeps the template's HTML. Use the definition's `stylesheet` for CSS that must also appear on the canvas.

A merge tag whose text contains `"` or `'` reaches the output entity-encoded as `&#34;` or `&#39;`. If your ESP needs literal quotes in that field, use `| raw` for it.

**Check it:** Set a text field to `<b>Hello</b>` and render it with <code v-pre>{{ body }}</code>: the canvas shows the literal text `<b>Hello</b>`. Change the template to <code v-pre>{{ body | raw }}</code>: the canvas shows **Hello** in bold.

## Canvas placeholder

`placeholderTemplate` is an optional Liquid template rendered only on the editor canvas; exported MJML and HTML, `renderedHtml`, and headless or CLI renders use `template`. Use it when a field can contain a merge tag, such as a QR-code image URL that has no value on the canvas.

```ts
import type { CustomBlockDefinition } from '@templatical/types';

const qrCode: CustomBlockDefinition = {
  type: 'qr-code',
  name: 'QR code',
  fields: [{ key: 'qrUrl', label: 'QR URL', type: 'text', default: '{{ contact.qr_code_url }}' }],
  template: '{% if qrUrl != blank %}<img src="{{ qrUrl }}" width="150" alt="QR code">{% endif %}',
  placeholderTemplate: '<img src="https://placehold.co/150x150.png?text=QR" width="150" alt="QR code">',
};
```

The canvas uses `placeholderTemplate` whenever it contains non-whitespace content, including in Sample mode: the SDK cannot determine whether output depends on a merge tag. An empty or whitespace-only value falls back to `template`. Both templates receive the same `fieldValues`, including Sample-mode substitutions and values written by a data source. The editor sanitizes the canvas output from either template. This is the custom-block counterpart of `placeholderUrl` on image and video blocks.

**Check it:** Add the block with its default field value. The canvas shows the fixed sample image; `custom-block render` emits the `template` image with the merge tag and omits the sample URL.

## Data sources {#data-sources}

Custom blocks become even more powerful when backed by an API data source. Instead of manually filling in every field, a data source fetches external data and populates the block automatically. When the block is added to the canvas (or when the user triggers a refresh), the `onFetch` callback is called and the returned data populates the block's field values.

```ts
interface DataSourceConfig {
  label: string;
  onFetch: (context: DataSourceFetchContext) => Promise<Record<string, unknown> | null>;
}

interface DataSourceFetchContext {
  fieldValues: Record<string, unknown>;
  blockId: string;
}
```

[Open in playground](https://play.templatical.com/scenes/custom-blocks-data-source)

The `label` is displayed on the fetch button in the editor UI. The `onFetch` callback receives a context object with the block's current `fieldValues` and `blockId`. Return the fetched data as an object, or `null` if the fetch should be skipped.

```ts
{
  type: 'product-card',
  name: 'Product Card',
  fields: [
    { key: 'productId', label: 'Product ID', type: 'text', readOnly: true },
    { key: 'imageUrl', label: 'Image', type: 'image', readOnly: true },
    { key: 'name', label: 'Product Name', type: 'text' },
    { key: 'price', label: 'Price', type: 'text' },
  ],
  template: `
    <div style="text-align: center; font-family: sans-serif;">
      <img src="{{ imageUrl }}" alt="{{ name }}" style="max-width: 100%;" />
      <h2 style="margin: 16px 0 8px;">{{ name }}</h2>
      <p style="font-size: 24px; font-weight: bold;">{{ price }}</p>
    </div>
  `,
  dataSource: {
    label: 'Fetch Product',
    // Called when user clicks the "Fetch Product" button in the editor.
    // Use this to open a custom picker, call your API, or load data
    // from any external source. Return an object with keys matching
    // your field definitions to populate the block, or null to cancel.
    onFetch: async ({ fieldValues }) => {
      const product = await showMyProductPicker();
      if (!product) return null;
      return {
        productId: product.id,
        imageUrl: product.image_url,
        name: product.name,
        price: `$${product.price.toFixed(2)}`,
      };
    },
  },
}
```

The returned object is merged into the block's `fieldValues` — the keys in the returned object should match the `key` properties of your field definitions. The block's `dataSourceFetched` flag is then set to `true`.

::: warning Data is fetched once, not dynamically
Data fetching is a one-time operation to populate the fields from an external source. Once fetched, the values are saved directly into the template like any other field data. The data source is not called dynamically at render time — users can still manually edit the populated values afterward unless the field is marked as `readOnly`.
:::

## More examples

### Event card

An event invitation block with a schedule built using repeatable fields:

```ts
const eventCard: CustomBlockDefinition = {
  type: 'event-card',
  name: 'Event Card',
  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  description: 'Event details with schedule and RSVP',
  fields: [
    { key: 'eventName', label: 'Event Name', type: 'text', default: 'Untitled Event' },
    { key: 'date', label: 'Date', type: 'text', default: 'January 1, 2026' },
    { key: 'venue', label: 'Venue', type: 'text' },
    { key: 'venueAddress', label: 'Venue Address', type: 'text' },
    { key: 'accentColor', label: 'Accent Color', type: 'color', default: '#4f46e5' },
    { key: 'rsvpUrl', label: 'RSVP URL', type: 'text' },
    {
      key: 'schedule',
      label: 'Schedule',
      type: 'repeatable',
      minItems: 1,
      maxItems: 10,
      fields: [
        { key: 'time', label: 'Time', type: 'text' },
        { key: 'session', label: 'Session', type: 'text' },
      ],
    },
  ],
  template: `
    <div style="border-left: 4px solid {{ accentColor }}; padding: 16px 20px; font-family: sans-serif;">
      <h2 style="margin: 0 0 4px; font-size: 20px;">{{ eventName }}</h2>
      <p style="color: #666; margin: 0 0 12px; font-size: 14px;">{{ date }}{% if venue != blank %} &middot; {{ venue }}{% endif %}</p>
      {% if venueAddress != blank %}
        <p style="color: #999; margin: 0 0 16px; font-size: 13px;">{{ venueAddress }}</p>
      {% endif %}
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px;">
        {% for item in schedule %}
        <tr>
          <td style="padding: 6px 12px 6px 0; font-size: 13px; color: #666; white-space: nowrap; vertical-align: top;">{{ item.time }}</td>
          <td style="padding: 6px 0; font-size: 14px;{% unless forloop.last %} border-bottom: 1px solid #eee;{% endunless %}">{{ item.session }}</td>
        </tr>
        {% endfor %}
      </table>
      {% if rsvpUrl != blank %}
        <a href="{{ rsvpUrl }}" style="display: inline-block; padding: 10px 24px; background: {{ accentColor }}; color: #fff; text-decoration: none; border-radius: 6px; font-size: 14px;">RSVP Now</a>
      {% endif %}
    </div>
  `,
};
```

### Pricing tier

A pricing block with a feature list and CTA button:

```ts
const pricingTier: CustomBlockDefinition = {
  type: 'pricing-tier',
  name: 'Pricing Tier',
  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
  description: 'Pricing card with features list',
  fields: [
    { key: 'planName', label: 'Plan Name', type: 'text', default: 'Pro' },
    { key: 'price', label: 'Price', type: 'text', default: '$29/mo' },
    { key: 'highlighted', label: 'Highlighted', type: 'boolean', default: false },
    { key: 'accentColor', label: 'Accent Color', type: 'color', default: '#4f46e5' },
    { key: 'ctaLabel', label: 'Button Label', type: 'text', default: 'Get Started' },
    { key: 'ctaUrl', label: 'Button URL', type: 'text' },
    {
      key: 'features',
      label: 'Features',
      type: 'repeatable',
      minItems: 1,
      maxItems: 8,
      fields: [
        { key: 'text', label: 'Feature', type: 'text' },
      ],
    },
  ],
  template: `
    <div style="font-family: sans-serif; border: {% if highlighted %}2px solid {{ accentColor }}{% else %}1px solid #e5e7eb{% endif %}; border-radius: 8px; padding: 24px; text-align: center;">
      <h3 style="margin: 0 0 4px; font-size: 18px;">{{ planName }}</h3>
      <p style="font-size: 32px; font-weight: bold; margin: 8px 0 16px;">{{ price }}</p>
      <table style="width: 100%; text-align: left; margin-bottom: 20px;">
        {% for feature in features %}
        <tr>
          <td style="padding: 6px 0; font-size: 14px; color: #333;">&#10003; {{ feature.text }}</td>
        </tr>
        {% endfor %}
      </table>
      {% if ctaUrl != blank %}
        <a href="{{ ctaUrl }}" style="display: inline-block; padding: 10px 24px; background: {{ accentColor }}; color: #fff; text-decoration: none; border-radius: 6px; font-size: 14px;">{{ ctaLabel }}</a>
      {% endif %}
    </div>
  `,
};
```

## Email compatibility tips

Custom block templates produce email HTML with HTML-escaped field output by default. Use `| raw` for fields intended to supply HTML. Keep these guidelines in mind:

- **Use inline styles** -- Email clients strip `<style>` blocks. Put all styling in `style` attributes.
- **Use tables for layout** -- Flexbox and CSS Grid don't work in most email clients (especially Outlook). Use `<table>` for side-by-side layouts.
- **Avoid complex CSS** -- No `position`, `float`, `display: flex`, `box-shadow`, or CSS animations. Stick to `padding`, `margin`, `border`, `background-color`, `color`, `font-size`, and `text-align`.
- **Test in real clients** -- Outlook, Gmail, Apple Mail, and Yahoo all render HTML differently. Use an email testing tool to preview across clients.

## Error handling in data sources

The `onFetch` callback should handle errors gracefully. If the fetch fails, return an empty object or partial data -- the block will render with whatever field values are available:

```ts
dataSource: {
  label: 'Fetch Product',
  onFetch: async ({ fieldValues }) => {
    try {
      const res = await fetch(`/api/products/${fieldValues.productId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null; // Block renders with existing field values
    }
  },
},
```

## Rendering outside the editor

Render saved templates server-side with `renderToMjml(content, { customBlocks: definitions, liquidjs })`. Template JSON from `getContent()` or a `templates` provider's `save` holds field values, not HTML. `editor.toMjml()` and the editor's calls to a [`render` provider](/backend/render) already resolve every custom block to HTML and carry its stylesheet, so `renderToMjml(payload.content)` needs no options for that payload. Install `liquidjs` (`^10.30.1`) in the server project and pass its module as `liquidjs`:

```ts
import * as liquidjs from 'liquidjs';
import { renderToMjml } from '@templatical/renderer';
import type { CustomBlockDefinition, TemplateContent } from '@templatical/types';

export async function renderTemplate(content: TemplateContent, definitions: CustomBlockDefinition[]) {
  return renderToMjml(content, { customBlocks: definitions, liquidjs });
}
```

`customBlocks?: CustomBlockDefinition[]` renders each matching definition's `template` with the block's `fieldValues` and emits its `stylesheet` once per type. The last definition for a duplicate type wins. An unknown type uses the block's saved `renderedHtml` and `renderedStylesheet`; a listed definition without a stylesheet emits none. A Liquid template error rejects `renderToMjml`. Passing `customBlocks` with `renderCustomBlock` throws `TypeError: [Templatical] customBlocks cannot be combined with renderCustomBlock`; with `getCustomBlockStylesheet` it throws `TypeError: [Templatical] customBlocks cannot be combined with getCustomBlockStylesheet`. The renderer never imports `liquidjs` itself, so a bundler never tries to resolve it. With `customBlocks` set, it needs the module only when the content holds a custom block; without it, `renderToMjml` throws `TypeError: [Templatical] customBlocks requires the liquidjs option: import * as liquidjs from "liquidjs" and pass { customBlocks, liquidjs }.`

For a lower-level resolver, `createCustomBlockLiquid<M extends CustomBlockLiquidModule>(module: M): InstanceType<M['Liquid']>` creates the same engine and keeps the module's `Liquid` return type:

```ts
import * as liquidjs from 'liquidjs';
import { createCustomBlockLiquid } from '@templatical/types';
const liquid = createCustomBlockLiquid(liquidjs);
```

Its fixed options are `strictVariables: false`, `strictFilters: false`, `outputEscape: 'escape'`, `memoryLimit: CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT`, `renderLimit: CUSTOM_BLOCK_LIQUID_RENDER_LIMIT`, and `templates: {}`. The empty template map makes `{% include %}`, `{% render %}` and `{% layout %}` refuse partial loading from disk or the network. It HTML-escapes <code v-pre>{{ }}</code>, `{% echo %}`, `{% liquid %}` echo and `{% cycle %}` output, while a final `| raw` on an output, an echo value or a cycle candidate opts that value out. The optional `liquidjs` peer range is `^10.30.1`, the first release that applies `outputEscape` to `{% echo %}` and `{% cycle %}`; with 10.30.0 those two tags print their values unescaped. Run the factory's exact-output suite with `pnpm --filter @templatical/types exec vitest run tests/custom-block-liquid.test.ts`. `dataSource.onFetch` runs only in the editor; the server renders the saved field values.

## In the playground

The **Custom blocks** setup registers one block type, which appears on the palette next to the built-in ones.

[Open in playground](https://play.templatical.com/scenes/custom-blocks)

## With the Agent Skill

The [Agent Skill](/guide/agent-skill) defines a custom block from a description, previews it live and writes it into your codebase.

Custom block templates and stylesheets pass through the renderer. Check their HTML and CSS with `custom-block validate` and the [compatibility catalog](/quality/compatibility/rule-catalog); [caniemail](https://www.caniemail.com/) supplies the client-support facts.
