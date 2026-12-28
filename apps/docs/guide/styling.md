---
title: Styling
description: Block styles, spacing, visibility, mobile overrides, and template-level settings in Templatical.
---

# Styling

Every block in Templatical carries a `styles` property for layout and appearance, plus `visibility` and `mobile` for per-viewport control.

## BlockStyles

The `BlockStyles` interface controls padding and background.

```ts
interface BlockStyles {
  padding: SpacingValue;
  backgroundColor?: string;
}
```

```ts
import { createParagraphBlock } from '@templatical/types';

const block = createParagraphBlock({
  content: '<p>Styled text</p>',
});

block.styles = {
  padding: { top: 16, right: 24, bottom: 16, left: 24 },
  backgroundColor: '#f0f9ff',
};
```

## SpacingValue

Padding uses the `SpacingValue` type with four directional values in pixels.

```ts
interface SpacingValue {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
```

All four properties are required. Use `0` for sides that need no spacing:

```ts
block.styles = {
  padding: { top: 0, right: 16, bottom: 0, left: 16 },
};
```

## Paragraph spacing

A paragraph block holding more than one `<p>` spaces them by `paragraphSpacing`, in px. Omit it for the built-in `8`; `0` butts the paragraphs together.

```ts
const block = createParagraphBlock({
  content: '<p>First.</p><p>Second.</p>',
  paragraphSpacing: 16,
});
```

The canvas and the exported email apply this identically, so the gap you see in the editor is the gap that ships. It only affects space *between* paragraphs inside one block — the space around the block is `styles.padding`, and a block with a single paragraph has no internal gap at all.

List spacing is not configurable: MJML resets nothing for `ul`/`ol`/`li`, so those values exist to pin down mail-client defaults rather than to be designed with.

## Block visibility

The `visibility` property on any block controls whether it renders at each breakpoint.

```ts
interface BlockVisibility {
  desktop: boolean;
  mobile: boolean;
}
```

Both default to `true`. Set a breakpoint to `false` to hide the block at that size:

```ts
// Show only on desktop
block.visibility = {
  desktop: true,
  mobile: false,
};
```

This is useful for showing different content at different screen sizes -- for example, a detailed table on desktop and a simplified list on mobile.

## Mobile overrides {#mobile-overrides}

`block.mobile` replaces a block's padding, font size or alignment on screens up to `MOBILE_BREAKPOINT_PX` (480px) wide. Desktop keeps the block's own values, and a field left out keeps them on phones too.

```ts
interface MobileOverrides {
  padding?: SpacingValue; // replaces styles.padding
  fontSize?: number; // px, every run of text in the block
  textAlign?: "left" | "center" | "right"; // replaces textAlign or align
}
```

```ts
import { createTitleBlock } from "@templatical/types";

// A heading that is smaller, tighter and centred on phones
const heading = createTitleBlock({
  content: "<p>Spring sale</p>",
  mobile: {
    fontSize: 26,
    padding: { top: 8, right: 16, bottom: 8, left: 16 },
    textAlign: "center",
  },
});
```

Which block types take which field is `MOBILE_OVERRIDE_FIELDS` in `@templatical/types/internal` (not covered by semver):

| Field | Block types |
|---|---|
| `padding` | title, paragraph, button, menu, table, image, social, video, section, divider, html, countdown, custom |
| `fontSize` | title, paragraph, button, menu, table |
| `textAlign` | title, paragraph, button, menu, table, image, social, video |

- **Font size covers every run of text.** On a title or paragraph it also replaces sizes set inline in the rich text, so a paragraph that mixes sizes renders all of it at the mobile size on phones. A run whose inline `font-size` is marked `!important` keeps its own size, because an inline `!important` declaration beats the `@media` rule.
- **One value for every language.** `mobile` is shared by all languages of a template; a language layer can't override it (`invalid_operation` from the operations engine, an error from `template-tools validate`).
- **In the editor.** The properties panel has a Mobile section that edits `mobile`: padding, font size and alignment, whichever the block type takes. The rest of the panel edits the block's own values in both viewports, and the Mobile viewport shows the result. A field with a mobile value shows a Mobile marker and a reset button that removes it. An unset field shows the desktop padding, or is empty for font size and alignment. A section shown as a hero has no mobile padding field, and a block hidden on mobile has no Mobile section.
  Hosts without a phone viewport can [hide the Mobile section](/api/editor#mobile-overrides).
- **What is ignored.** A field the block type doesn't take, an unusable value (a `fontSize` that isn't a finite number above 0, a `textAlign` other than `left`, `center` or `right`, a `padding` without four finite numbers), the padding of a section shown as a hero, and every override on a block hidden on mobile. The renderer leaves them out, and the `structure` linter reports them as [`structure.mobile-override-ignored`](/quality/structure/rule-catalog#mobile-overrides), one warning per block naming the fields that share the first reason it finds (fix those and lint again to see the rest). It doesn't report a block hidden on mobile.
- **Where it doesn't apply.** The renderer writes the overrides as `@media` rules with `!important`. A client that ignores `@media` (Outlook on Windows) or strips `<style>` (Gmail with a non-Google account) shows the desktop values. A mobile padding doesn't change whether an image fills the phone's column: that is decided from the desktop padding.

### Check it

Render the template with `renderToMjml`, compile it, and open the HTML in a browser window 375px wide: each block that renders an element and has at least one override that applies (see what is ignored above) carries a `tpl-m-*` class, and its values apply at 480px and below and not above. A countdown with no image URL and an empty custom block render no element, so they carry none. `template-tools validate` reports a value the schema rejects (a `fontSize` of 0 or less, a `textAlign` other than `left`, `center` or `right`, a `padding` missing a side) as a schema error, and the other ignored overrides as `structure.mobile-override-ignored` warnings.

## Template-level settings

Beyond individual block styles, the template itself has global settings that affect the overall layout.

| Setting | Type | Description |
|---------|------|-------------|
| `width` | `number` | Template content width in px (typically 600) |
| `backgroundColor` | `string` | Outer background color behind the template |
| `textColor` | `string` | Default text color, inherited by every text block (Title, Paragraph, Menu, Table) unless the block sets its own color or an inline text-color mark. Defaults to `#1a1a1a`. |
| `linkColor` | `string` | Document-level link color applied to every link (rich-text and menu). Optional — when unset, links inherit the surrounding text color. A per-block or per-item color still overrides. |
| `linkUnderline` | `boolean` | Whether body (rich-text) links are underlined. Defaults to `true`. Buttons and menu items keep their own text-decoration. |
| `fontFamily` | `string` | Default font family for all blocks |
| `locale` | `string` | BCP-47 content language (`<html lang>`). Defaults to `en` on a blank template |
| `direction` | `'ltr' \| 'rtl'` | Writing direction. Unset follows the content language |
| `preheaderText` | `string` | Inbox preview line |

These are configured through the editor's `init()` config or by modifying the template JSON directly:

```ts
import { init } from '@templatical/editor';

const editor = await init({
  container: '#editor',
  content: {
    settings: {
      width: 640,
      backgroundColor: '#f8fafc',
      textColor: '#1a1a1a',
      linkUnderline: true,
      locale: 'en',
      fontFamily: 'Inter, system-ui, sans-serif',
    },
    blocks: [],
  },
});
```

Individual blocks can override the template-level `fontFamily` by setting their own `fontFamily` property. When a block does not specify a font family, it inherits from the template settings.

Text color works the same way: text blocks (Title, Paragraph, Menu, Table) inherit `textColor` from the template settings, and any block that sets its own color overrides it. Customize the document default through `init({ templateDefaults: { textColor } })`.

Links follow the same cascade: set a document `linkColor` to apply one color to every link (rich-text and menu), or leave it unset so links inherit the surrounding text color. `linkUnderline` (on by default) underlines body links — buttons and menu items keep their own text-decoration. A per-block or per-item color (e.g. a Menu item's color) still overrides the document link color. Individual rich-text links can also be given their own color in the link dialog, which overrides the document link color — and because the color sits on the link itself, its underline matches.
