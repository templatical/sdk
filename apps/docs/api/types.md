---
title: Types Reference
description: Complete reference for @templatical/types — shared TypeScript types, block factories, and utilities.
---

# Types Reference

`@templatical/types` provides all shared TypeScript types, block factory functions, and utilities. `@templatical/types/internal` serves Templatical's own packages and is not covered by semver.

::: code-group

```bash [npm]
npm install @templatical/types
```

```bash [pnpm]
pnpm add @templatical/types
```

```bash [yarn]
yarn add @templatical/types
```

```bash [bun]
bun add @templatical/types
```

:::

## Colours

Colour fields use `string`. Store opaque colours as lowercase six-digit hex (`#rrggbb`), and partial alpha as `rgba(r, g, b, a)` with integer channels and at most three alpha decimals. Use `"transparent"` to override an inherited colour with transparency. An unset optional colour is omitted; an unset required colour is stored as `""`. An older stored `""` also reads as unset. The editor core normalizes known colour fields on `updateBlock` and `updateSettings`. Other CSS colour syntax, such as `hsl()` and `currentColor`, is not normalized and may not be understood by lint rules. A value the parser cannot read is rendered as written.

`parseColor(input: unknown): ParsedColor` (since 1.1) reads a colour into the spelling the editor stores, so two colours can be compared whatever syntax each was written in. It reads hex, CSS `rgb()`/`rgba()` and named colours, and never throws.

| `kind` | Meaning |
|---|---|
| `"color"` | `value` is the canonical spelling: `#rrggbb`, or `rgba(r, g, b, a)` for partial alpha |
| `"transparent"` | `transparent`, or a colour with alpha 0 |
| `"unset"` | `undefined`, `null`, a blank string, `inherit`, `initial`, `unset`, `revert` or `none` |
| `"invalid"` | Anything else, such as `hsl()` or `currentColor`; `value` is the input unchanged |

```ts
import { parseColor } from "@templatical/types";

parseColor("RGB(255, 0, 0)"); // { kind: "color", value: "#ff0000" }
parseColor("#F00"); // { kind: "color", value: "#ff0000" }
```

Use `npx -y @templatical/template-tools validate <file>` to check a stored template and `lintStructure` to find unreadable or non-canonical colour values.

## Fonts

A font field holds a CSS `font-family` value. These functions (since 1.1) read and write one, for example to build `customFonts[].fallback` from a stored stack.

| Function | Returns |
|---|---|
| `parseFontFamilies(value: unknown): FontFamily[]` | The families in order, or `[]` when the value sets no font: it is blank or a CSS-wide keyword, or the list has an empty entry, a CSS-wide keyword or an unterminated quote |
| `formatFontFamilies(families: readonly FontFamily[]): string` | The `font-family` value, quoted families in single quotes |
| `isGenericFontFamily(family: FontFamily): boolean` | `true` for an unquoted generic keyword such as `sans-serif` or `system-ui` |

`FontFamily` is `{ name: string; quoted: boolean }`. Quoting matters for generic keywords: unquoted `serif` is the generic family, quoted `'serif'` names a font. The parser is no validator: it still returns an unquoted name that isn't valid CSS, such as `123`. It resolves backslash escapes in quoted names only.

```ts
import {
  formatFontFamilies,
  isGenericFontFamily,
  parseFontFamilies,
} from "@templatical/types";

const families = parseFontFamilies('"Open Sans", Arial, sans-serif');
// [{ name: "Open Sans", quoted: true }, { name: "Arial", quoted: false }, { name: "sans-serif", quoted: false }]

formatFontFamilies(families.filter((family) => !isGenericFontFamily(family)));
// "'Open Sans', Arial"
```

## Template Structure

### TemplateContent

The root type representing an email template. `schemaVersion` is the stored shape's version; see [Template versions](/api/template-versions).

```ts
interface TemplateContent {
  schemaVersion: number;
  blocks: Block[];
  settings: TemplateSettings;
}
```

### TemplateSettings

```ts
interface TemplateSettings {
  width: number;                  // Template width in pixels (default: 600)
  backgroundColor: string;        // Background color
  textColor: string;              // Default text color; text blocks inherit it (default #1a1a1a)
  linkColor?: string;             // Link color; links inherit the text color when unset
  linkUnderline: boolean;         // Underline body links (default true)
  fontFamily: string;             // Default font family
  preheaderText?: string;         // Email preheader text
  locale: string;                 // BCP-47 content language; <html lang> (default 'en')
  locales?: string[];             // Other language versions; the default is locale
  l10n?: Record<string, SettingsLocaleLayer>; // Per-language settings layers
  direction?: ContentDirection;   // 'ltr' | 'rtl'; unset follows the content language
}

type ContentDirection = 'ltr' | 'rtl';
```

### Block

A discriminated union of all block types:

```ts
type Block =
  | TitleBlock
  | ParagraphBlock
  | ImageBlock
  | ButtonBlock
  | SectionBlock
  | DividerBlock
  | VideoBlock
  | SpacerBlock
  | SocialBlock
  | MenuBlock
  | TableBlock
  | HtmlBlock
  | CountdownBlock
  | CustomBlock
  | SlotBlock
  | WrapperBlock;
```

### BlockType

```ts
type BlockType =
  | 'title' | 'paragraph' | 'image' | 'button' | 'section'
  | 'divider' | 'video' | 'spacer' | 'social'
  | 'menu' | 'table' | 'html' | 'countdown' | 'custom'
  | 'slot' | 'wrapper';
```

## Localization {#localization}

Language versions add optional `BaseBlock.l10n`, `TemplateSettings.locales` and `TemplateSettings.l10n`. The public declarations below are from `@templatical/types`; `definitions` defaults to `[]` for custom text-field discovery.

<<< @/snippets/localization-contract.ts

`readPath` resolves array elements by id and returns `undefined` for an unresolved path. `writePath` clones the value, treats `null` as property deletion and returns `false` when the parent cannot resolve; on a block, an absent `IMPLIED_LOCALE_DEFAULTS` parent is created from its default first. `isSafePath` rejects empty and prototype-key segments. `isLocaleTag` accepts a 2–3 letter language followed by optional 2–8 character alphanumeric subtags. `defaultLocaleOf` returns `settings.locale`, falling back to `en`.

`TRANSLATABLE_FIELDS` lists each block type's text path patterns, where `*` is an element id or, for custom blocks, a field key: title, paragraph and HTML `content`, image and video `alt`, button `text`, countdown labels and `expiredMessage`, menu `items.*.text`, social `icons.*.alt` (a custom icon's alt text), table `rows.*.cells.*.content` and custom `fieldValues.*`. `SETTINGS_TRANSLATABLE_FIELDS` is `["preheaderText"]`. `translatableFields(block, definitions)` expands one block's patterns into concrete paths and keeps only custom fields whose definition type is `text` or `textarea`. A locale `text` entry must name one of these paths; every other override goes in `set`.

`IMPLIED_LOCALE_DEFAULTS` lists the block fields whose absence renders like one whole object: `visibility` → `{ desktop: true, mobile: true }`. A layer may override a leaf of one while the base leaves the field out. `withImpliedLocaleDefaults(target, base = target)` returns a copy of a block with those fields filled where both `target` and `base` leave them out, for comparing and resolving layer paths; it returns the input unchanged when nothing is filled or `target` isn't a block. `pruneLocaleOrphans(block: Block): Block` recursively removes text paths that no longer resolve and set paths whose parent no longer resolves; an `IMPLIED_LOCALE_DEFAULTS` parent always resolves. `pruneSettingsLocaleOrphans(settings: TemplateSettings): TemplateSettings` applies the same rule to settings. Both are pure and omit empty localization members. `isStructuralLocalePath(block: Block, path: string, value?: unknown): boolean` identifies section columns, whole built-in lists and element ids that locale overrides must not replace. Pass the proposed `set` value to check a whole-element replacement: its id must stay unchanged, and a table row must retain its cell ids in the same order. Custom `fieldValues.*` overrides are exempt.

`elementIdIssues(content: TemplateContent): { path: string; id: string }[]` reports menu item, social icon, table row and table cell ids containing `.` or `/`, depth first, including section columns and layout wrappers. It is pure; paths use array indices, for example `blocks[2].items[0].id`. `validateTemplate` reports each issue as `<path>: Element id "<id>" must not contain "." or "/".`; `addBlock`, `updateBlock` and `setContent` refuse any such id in what they write (the new block, the updated block, the new content) with `invalid_operation` and the carrying block's `blockId`, including one the block already held.

`sourceHash` is FNV-1a 32-bit over UTF-8 bytes, as eight lowercase hex digits: `""` → `811c9dc5`, `"a"` → `e40c292c`, `"foobar"` → `bf9cf968`. `localizeBlock` projects one block without recursing or filtering hidden blocks. `resolveLocale(content, locale, options?: { missing?: "throw" | "default" })` projects a complete template or layout, including wrapper children, drops hidden blocks recursively and strips localization fields. Omitted `missing` or `missing: "throw"` throws `unknown_locale` for a version the document lacks. With `missing: "default"`, an unknown version projects the document's default and keeps its default `settings.locale`. Known versions are unaffected. Both helpers are pure.

`localeCoverage` returns field ids (`<blockId>/<path>` or `settings/<path>`) in document order, settings last. Missing nonempty defaults go in `missing`; text with a changed `sourceHash` goes in `stale`; current text goes in `translated`. Hidden blocks and their descendants are excluded. Pass custom definitions to discover `text` and `textarea` fields. Use coverage for a non-default version; it does not project or validate a locale for you.

`addLocale`, `removeLocale`, `setDefaultLocale`, `updateBlockLocale` and `updateSettingsLocale` join `Operation`. `addLocale.position` defaults to the end; removal can guard the complete layer with `expect`. Updates apply `unset`, `text`, `set`, then block `hidden`, and use the nested `LocaleLayerExpect` shape. See [Localized templates](/guide/localized-templates) for editing, field paths, fallback and the upgrade-first rule.

`SetDefaultLocaleOperation.customTextFields?: Record<string, string[]>` carries registered custom `text`/`textarea` paths by block id. Build it with `createSetDefaultLocaleOperation(content: TemplateContent, locale: string, definitions?: readonly CustomBlockDefinition[]): SetDefaultLocaleOperation` (`definitions` defaults to `[]`) and send that operation unchanged to collaborators. See [Default language](/api/operations#default-language) for validation and fallback when definitions are omitted.

## Translation {#translation}

`TranslationProvider` is the independent `init({ translation })` contract. `TranslationRequest`, `TranslationField`, `TranslationResult`, `TranslationErrorCode` and `LocaleString`, plus the pure helpers and call bounds, are exported from `@templatical/types`:

<<< @/snippets/translation-contract.ts

`TRANSLATION_MAX_FIELDS = 50` and `TRANSLATION_MAX_CHARS = 20_000` cap each call. `TRANSLATABLE_HTML_FIELDS` is `{ title: ["content"], paragraph: ["content"], table: ["rows.*.cells.*.content"] }`, path patterns where `*` is an element id, so match a concrete path segment by segment rather than with `includes`; every other eligible field is `text`. HTML blocks remain manually translatable and are excluded from `localeStrings`.

`maskTags(text, syntax, format, options?: { doNotTranslate?: readonly string[] })` masks chips whole only in HTML and raw value/logic tags in either format. Text tokens are `<x id="n"/>`; attribute tokens are `__xn__`, sharing source-order ids from 1 per field. `unmaskTags(text, tokens)` restores original bytes only for the exact id multiset, otherwise `null`.

Pass the same `doNotTranslate?: readonly string[]` to `maskTags`, `localeStrings` and `applyLocaleStrings` to protect configured terms in text and HTML attribute values. Terms are trimmed, case-sensitive whole words (Unicode letters, numbers and `_` are word characters), matched longest first without overlaps; tags and chips take precedence. Terms share the tags’ id sequence, and the exact check restores each occurrence byte for byte or rejects it as `tags_changed`. The option defaults to no terms. See [translation masking](/backend/translation#provider-contract) for limits and the editor configuration.

`localeStrings` requires `only: "gaps" | "all"` explicitly; the editor defaults to gaps. It skips empty defaults, covering `set` overrides and hidden blocks. `blockId` limits selection to that block. Existing translations are masked with source ids. Coverage alone selects gaps (missing and stale) or all fields (also current). If stored tags or protected terms cannot be masked with the current source's tokens, the field still includes its masked current default and `sourceHash`, with `text` omitted; translation starts from that current default. It returns extraction-time `sourceHash` values from unmasked defaults, and `targets`: each string's stored translation at extraction (`{ value, sourceHash }`, or `null` when there was none), keyed by `id`. `targets` is plain JSON, so it survives a round trip with the strings.

`applyLocaleStrings` returns operations without applying them: one `updateBlockLocale` per block and at most one `updateSettingsLocale`. It stamps each translation with the supplied extraction hash, never a hash recomputed at apply time, so an out-of-date entry from `localeStrings`, whose `text` is its stored translation, becomes current when applied unchanged. Overlapping `set` overrides project shallowest path first, so deeper paths take precedence. Pass the extraction's `targets` as an option and a field whose stored translation changed since extraction (a manual edit while the provider worked) is rejected as `target_changed` instead of overwritten; each operation also carries an `expect.text` precondition on the values it replaces. Without `targets`, there is no extraction-time comparison. Rejections are `tags_changed`, `unknown_field`, `not_translatable` or `target_changed`. These helpers do not sanitize HTML. See [the JSON round trip](/guide/localized-templates#translating) and [the provider contract](/backend/translation).

## HTML URL policy

`SAFE_LINK_SCHEMES` lists the schemes accepted by the editor. `DANGEROUS_SCRIPT_SCHEMES` lists the script-capable or arbitrary-payload schemes reported by the link linter. `normalizeUrlForSchemeCheck(value: string): string` removes tab, LF and CR, leading U+0000–U+0020 characters and trailing whitespace. `extractUrlScheme(value: string): string | null` returns the normalized lower-case scheme, or `null` for a relative URL or fragment. `DATA_IMAGE_SRC_PATTERN` matches the image data MIME types accepted in `src`. `isSafeHtmlUrl(value: string, attribute: string): boolean` applies this shared URL-value policy.

`isSafeUrlAttribute(name: string, value: string): boolean` applies `isSafeHtmlUrl` to `HTML_URL_ATTRIBUTES`, the editor sanitizer hook's shared set: `href`, `xlink:href`, `background`, `poster` and `src`. Pass the value with character references decoded, as a browser reads it; attribute names are case-insensitive. After normalization, these attributes accept an empty value, a URL without a scheme, a `#` fragment or the schemes `http`, `https`, `mailto`, `tel`, `ftp`, `ftps`, `sms`, `xmpp` and `cid`. Only `src` also accepts a `data:image/` URL of type `png`, `jpeg`, `jpg`, `gif`, `webp` or `svg+xml` followed by `;`. Other schemes return `false`. The sanitizer config's shared `HTML_FORBIDDEN_ATTRIBUTES` set (`srcdoc`, `ping`, `formaction` and `action`) always returns `false`, including for empty or HTTPS values. Other attributes return `true`. The editor's DOMPurify sanitizer and `template-tools strings import` use this shared policy; the helper does not validate tags, `on*` handlers or other DOMPurify rules, which callers must check separately.

## Base Types

### BaseBlock

All blocks extend this interface.

```ts
interface BaseBlock {
  id: string;
  type: string;
  styles: BlockStyles;
  visibility?: BlockVisibility;
  displayCondition?: DisplayCondition;
  l10n?: Record<string, BlockLocaleLayer>;
}
```

### BlockStyles

```ts
interface BlockStyles {
  padding: SpacingValue;
  backgroundColor?: string;
}
```

### SpacingValue

```ts
interface SpacingValue {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
```

### BorderValue

A border described per side, like `SpacingValue`: each side has its own width, style and color, and a width of `0` leaves that side undrawn. Sections, images and buttons accept one.

```ts
interface BorderSideValue {
  width: number;   // px; 0 = side not drawn
  style: 'solid' | 'dashed' | 'dotted';
  color: string;
}

interface BorderValue {
  top: BorderSideValue;
  right: BorderSideValue;
  bottom: BorderSideValue;
  left: BorderSideValue;
}
```

### BorderRadiusValue

A corner radius in px: one number for all corners, or one per corner. Sections, section wrappers, images and buttons accept it.

```ts
type BorderRadiusValue =
  | number
  | { topLeft: number; topRight: number; bottomRight: number; bottomLeft: number };
```

### BlockVisibility

Controls on which viewports a block is visible.

```ts
interface BlockVisibility {
  desktop: boolean;
  mobile: boolean;
}
```

## Block Types

See [Blocks Guide](/guide/blocks) for detailed descriptions of each block type.

### TitleBlock

```ts
interface TitleBlock extends BaseBlock {
  type: 'title';
  content: string;
  level: HeadingLevel;
  color?: string;
  textAlign: 'left' | 'center' | 'right';
  fontFamily?: string;
}

type HeadingLevel = 1 | 2 | 3 | 4;
```

### ParagraphBlock

```ts
interface ParagraphBlock extends BaseBlock {
  type: 'paragraph';
  content: string;
  paragraphSpacing?: number;
}
```

### ImageBlock

```ts
interface ImageBlock extends BaseBlock {
  type: 'image';
  src: string;
  alt: string;
  width: number | 'full';
  /** Absent derives the height from the width, keeping the aspect ratio. */
  height?: number;
  /** The image file's own size, for the aspect-ratio lock. Never rendered. */
  naturalWidth?: number;
  naturalHeight?: number;
  align: 'left' | 'center' | 'right';
  /** Corner radius in px. Omitted/0 = square corners. */
  borderRadius?: BorderRadiusValue;
  /** Omitted = no border. */
  border?: BorderValue;
  linkUrl?: string;
  linkOpenInNewTab?: boolean;
  placeholderUrl?: string;
  decorative?: boolean;
  /**
   * Full width on a phone. Absent: fluid only when the image fills its column
   * on desktop. `true` always emits MJML `fluid-on-mobile`; `false` never does.
   * Video thumbnails have no equivalent.
   */
  fluidOnMobile?: boolean;
}
```

### ButtonBlock

```ts
interface ButtonBlock extends BaseBlock {
  type: 'button';
  text: string;
  url: string;
  backgroundColor: string;
  textColor: string;
  borderRadius: BorderRadiusValue;
  /** Outline button: backgroundColor 'transparent' (the keyword), plus a textColor. An empty fill exports as that keyword. */
  border?: BorderValue;
  fontSize: number;
  /** Label line height as a multiple of `fontSize`. Omitted is `BUTTON_LINE_HEIGHT` (1.2), so a stored button renders as today. It applies to every line of a wrapped label. A value that is not a finite number above 0 is ignored and renders as omitted. */
  lineHeight?: number;
  buttonPadding: SpacingValue;
  fontFamily?: string;
  /** Label weight. `'regular'` is 400, `'medium'` is 500 and `'bold'` is 700. Omitted renders bold, which is what a button with no weight renders. */
  fontWeight?: 'regular' | 'medium' | 'bold';
  openInNewTab?: boolean;
  /** Omitted fits the label. A number is px. `'full'` spans the column. A percentage is a share of the column's content box (the column less the button's side padding), rendered natively by MJML, so the button shrinks with its column on a phone. */
  width?: number | 'full' | PercentWidth;
  /** Placement within the column. No visible effect when `width` is `'full'`. A percentage width still uses `align`. */
  align: 'left' | 'center' | 'right';
}

/** The label line height to draw and render. A stored value that is not a finite number above 0 is `BUTTON_LINE_HEIGHT` (1.2). */
function buttonLineHeight(block: Pick<ButtonBlock, 'lineHeight'>): number;
```

### SectionBlock

Container for multi-column layouts.

```ts
interface SectionBlock extends BaseBlock {
  type: 'section';
  columns: ColumnLayout;
  children: Block[][];
  stackOnMobile?: boolean;
  borderRadius?: BorderRadiusValue;
  border?: BorderValue;
  backgroundImage?: BackgroundImage;
  hero?: SectionHero;
  /** Each column's share of the section as a percentage, one number per column of `columns`. Values are scaled so they total 100, so `[1, 1, 2]` means 25 / 25 / 50. It overrides the preset's split, and `columns` still sets the column count. Ignored when its length differs from that count, or when a value is not a finite number above 0: the preset's split renders, and `structure.column-widths-ignored` names the reason. Absent keeps the preset's split. */
  columnWidths?: number[];
  wrapper?: SectionWrapper;
}

interface SectionWrapper {
  backgroundColor?: string;
  padding?: SpacingValue;
  borderRadius?: BorderRadiusValue; // ignored while fullWidth is on; the stored value stays
  backgroundImage?: BackgroundImage;
  fullWidth?: boolean; // true: band spans the recipient's window; section stays at settings.width
}

type ColumnLayout = '1' | '2' | '3' | '4' | '2-1' | '1-2' | '3-1' | '1-3' | '1-2-1';

interface BackgroundImage {
  url: string;
  size: 'cover' | 'contain' | 'auto';
  position: {
    x: 'left' | 'center' | 'right';
    y: 'top' | 'center' | 'bottom';
  };
  repeat: boolean; // false: painted once
  naturalWidth?: number;   // the image file's own size in px; a hero's 'image' height keeps this shape
  naturalHeight?: number;
}

interface SectionHero {
  height: 'image' | number; // 'image': as tall as the image across the desktop box; a number: fixed px, padding included
  verticalAlign: 'top' | 'center' | 'bottom';
}
```

### DividerBlock

```ts
/** "0%" to "100%" */
type PercentWidth = `${number}%`;

/** The number when `value` is a PercentWidth string above 0 and at most 100. Otherwise null. */
function parsePercentWidth(value: unknown): number | null;

/** Two decimal places. `0.145` is `0.15` and `1.005` is `1.01`. */
function roundHundredths(value: number): number;

/** Preset column shares, in percent. `"3"` is `[33.33, 33.33, 33.34]`, `"1-2"` is `[33.33, 66.67]`, `"2-1"` is `[66.67, 33.33]`. */
const COLUMN_LAYOUT_PERCENTS: Readonly<Record<ColumnLayout, readonly number[]>>;

/** `"count"` when `columnWidths.length` differs from the layout's column count, `"value"` when a share is not a finite number above 0, `null` when `columnWidths` is absent or usable. */
function columnWidthsIssue(
  section: Pick<SectionBlock, 'columns' | 'columnWidths'>,
): 'count' | 'value' | null;

/** The preset row when there is no usable override. Otherwise the shares scaled to 100 in hundredths: each column is at least 0.01, leftover hundredths go to the largest fractional remainders, and a tie goes to the earlier column. An unknown layout is `[100]`. */
function sectionColumnPercents(
  section: Pick<SectionBlock, 'columns' | 'columnWidths'>,
): number[];

interface DividerBlock extends BaseBlock {
  type: 'divider';
  lineStyle: 'solid' | 'dashed' | 'dotted';
  color: string;
  thickness: number;
  width: number | 'full' | PercentWidth;
}
```

### VideoBlock

Renders as a linked thumbnail image -- email clients do not support embedded playback.

```ts
interface VideoBlock extends BaseBlock {
  type: 'video';
  url: string;
  openInNewTab?: boolean;
  thumbnailUrl: string;   // Auto-derived from a YouTube/Vimeo url when empty
  alt: string;
  width: number | 'full';
  /** Absent derives the height from the width, keeping the aspect ratio. */
  height?: number;
  align: 'left' | 'center' | 'right';
  placeholderUrl?: string;
}

interface VideoUrlInfo {
  platform: 'youtube' | 'vimeo' | 'unknown';
  videoId: string | null;
  thumbnailUrl: string | null;
}

/** The platform, ID and public thumbnail of a YouTube (`youtube.com`, `youtu.be`, `youtube-nocookie.com`) or Vimeo (`vimeo.com`) URL, subdomains included. Hosts match case-insensitively; a look-alike host such as `notyoutube.com` is `unknown`. */
function parseVideoUrl(url: string | null | undefined): VideoUrlInfo;

/** The image the email draws: `customThumbnail` when set, otherwise the platform thumbnail of `url`. `null` means the renderer leaves the video out. */
function getVideoThumbnail(
  url: string | null | undefined,
  customThumbnail?: string | null,
): string | null;
```

### SpacerBlock

```ts
interface SpacerBlock extends BaseBlock {
  type: 'spacer';
  height: number;
}
```

### SocialBlock

```ts
interface SocialBlock extends BaseBlock {
  type: 'social';
  icons: SocialIcon[];
  iconStyle: SocialIconStyle;
  iconTone?: SocialIconTone; // absent means 'brand'
  iconSize: SocialIconSize;
  spacing: number;
  align: 'left' | 'center' | 'right';
}

type SocialIcon = BuiltInSocialIcon | CustomSocialIcon;

interface BuiltInSocialIcon {
  id: string;
  platform: BuiltInSocialPlatform;
  url: string;
}

// Drawn from its own image, as wide as the icon size, keeping its
// proportions. iconStyle and iconTone don't apply to it.
interface CustomSocialIcon {
  id: string;
  platform: 'custom';
  url: string;
  imageUrl: string;
  alt?: string;
}

type SocialPlatform =
  | 'facebook' | 'twitter' | 'instagram' | 'linkedin' | 'xing'
  | 'youtube' | 'tiktok' | 'pinterest' | 'email'
  | 'whatsapp' | 'telegram' | 'discord' | 'snapchat'
  | 'reddit' | 'github' | 'dribbble' | 'behance'
  | 'website' | 'custom';

type BuiltInSocialPlatform = Exclude<SocialPlatform, 'custom'>;


type SocialIconStyle =
  | 'solid' | 'outlined' | 'rounded' | 'square' | 'circle' | 'plain';
type SocialIconTone = 'brand' | 'dark' | 'light';
type SocialIconSize = 'small' | 'medium' | 'large';
```

### MenuBlock

```ts
interface MenuBlock extends BaseBlock {
  type: 'menu';
  items: MenuItem[];
  fontSize: number;
  fontFamily?: string;
  color: string;
  linkColor?: string;
  textAlign: 'left' | 'center' | 'right';
  separator: string;
  separatorColor: string;
  spacing: number;
}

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

### TableBlock

```ts
interface TableBlock extends BaseBlock {
  type: 'table';
  rows: TableRow[];
  hasHeaderRow: boolean;
  headerBackgroundColor?: string;
  borderColor: string;
  borderWidth: number;
  cellPadding: number;
  fontSize: number;
  fontFamily?: string;
  color: string;
  textAlign: 'left' | 'center' | 'right';
}

interface TableRow {
  id: string;
  cells: TableCell[];
}

interface TableCell {
  id: string;
  content: string;
}
```

### HtmlBlock

```ts
interface HtmlBlock extends BaseBlock {
  type: 'html';
  content: string;          // Raw HTML
}
```

### CountdownBlock

In the editor, renders as an `<mj-image>` whose `src` is the URL `init({ countdown: { imageUrl } })` returns; the SDK ships no GIF server. A headless `renderToMjml` call needs `blockRenderers.countdown` (with `renderCountdownImage`); without it, or with an empty URL, `@templatical/renderer` emits a `templatical:unrenderable-block` marker. See [Countdown](/guide/countdown) and [Blocks with no renderer](/backend/render#blocks-with-no-renderer).

```ts
interface CountdownBlock extends BaseBlock {
  type: 'countdown';
  targetDate: string;       // Local date/time, 'YYYY-MM-DDTHH:mm'
  timezone: string;         // IANA name the target is read in, e.g. 'Europe/Berlin'
  showDays: boolean;
  showHours: boolean;
  showMinutes: boolean;
  showSeconds: boolean;
  separator: ':' | '-' | ' ';
  digitFontSize: number;
  digitColor: string;
  labelColor: string;
  labelFontSize: number;
  digitBackgroundColor: string; // drawn behind the digits; styles.backgroundColor is the block's cell
  fontFamily?: string;
  labelDays: string;
  labelHours: string;
  labelMinutes: string;
  labelSeconds: string;
  expiredMessage: string;
  expiredImageUrl: string;  // Shown instead of the timer once expired
  hideOnExpiry: boolean;
}
```

### CustomBlock

```ts
interface CustomBlock extends BaseBlock {
  type: 'custom';
  customType: string;
  fieldValues: Record<string, unknown>;
  renderedHtml?: string;
  renderedStylesheet?: string;
  dataSourceFetched?: boolean;
}

interface SlotBlock extends BaseBlock {
  type: 'slot';
}

interface WrapperBlock extends BaseBlock {
  type: 'wrapper';
  children: Block[];
  borderRadius?: BorderRadiusValue; // ignored while fullWidth is on; the stored value stays
  backgroundImage?: BackgroundImage;
  fullWidth?: boolean; // true: band spans the recipient's window; children stay at settings.width
}
```

`slot` and `wrapper` are layout markers. The skill never emits them. See [Layout](/guide/layout).

## Configuration Types

### MergeTag

```ts
interface MergeTag {
  label: string;
  value: string;
  group?: string;        // picker-only grouping label
  description?: string;  // picker-only helper text
  sample?: string;       // preview-only example value; never written to MJML
}

interface MergeTagRequestContext {
  reason: 'insert' | 'edit';
  current?: MergeTag;    // on edit, when the token matches tags
}
```

### MergeTagsConfig

```ts
interface MergeTagsConfig {
  syntax?: SyntaxPresetName | SyntaxPreset;
  tags?: MergeTag[];
  onRequest?: (context?: MergeTagRequestContext) => Promise<MergeTag | null>;
  showRawValue?: boolean;   // reveal raw token in tooltip (default true)
  autocomplete?: boolean;   // typing-based autocomplete (default true)
}

type SyntaxPresetName = 'liquid' | 'handlebars' | 'mailchimp' | 'ampscript';
```

### DisplayCondition

```ts
interface DisplayCondition {
  label: string;
  before: string;
  after: string;
  group?: string;
  description?: string;
  data?: unknown; // opaque host state; must survive JSON.stringify
}
```

### DisplayConditionRequestContext

```ts
interface DisplayConditionRequestContext {
  current?: DisplayCondition; // copy of the block's condition, when one is set
  block: Block;               // copy of the block
}
```

### DisplayConditionsConfig

```ts
interface DisplayConditionsConfig {
  conditions?: DisplayCondition[];
  allowCustom?: boolean;
  onRequest?: (
    context: DisplayConditionRequestContext,
  ) => Promise<DisplayCondition | null>;
}
```

### CustomBlockDefinition

```ts
interface CustomBlockDefinition {
  type: string;
  name: string;
  icon?: string;
  description?: string;
  fields: CustomBlockField[];
  template: string;                       // Liquid template
  dataSource?: DataSourceConfig;
  defaultStyles?: Partial<BlockStyles>;   // styles applied to new instances
  stylesheet?: string;                    // CSS emitted once into mj-head
}
```

See [Custom Blocks](/guide/custom-blocks) for field type details.

### ThemeOverrides

```ts
interface ThemeOverrides {
  baseSize?: string;
  bg?: string;
  bgElevated?: string;
  bgHover?: string;
  bgActive?: string;
  border?: string;
  borderSubtle?: string;
  text?: string;
  textMuted?: string;
  textDim?: string;
  primary?: string;
  primaryHover?: string;
  primarySubtle?: string;
  onPrimary?: string;
  secondary?: string;
  secondaryHover?: string;
  secondarySubtle?: string;
  success?: string;
  successSubtle?: string;
  warning?: string;
  warningSubtle?: string;
  danger?: string;
  dangerSubtle?: string;
  canvasBg?: string;
  radius?: string;
  radiusSm?: string;
  radiusLg?: string;
  fontFamily?: string;
  shadowSm?: string;
  shadow?: string;
  shadowMd?: string;
  shadowLg?: string;
  shadowXl?: string;
  overlay?: string;
  ring?: string;
  transition?: string;
  panelTransition?: string;
  dark?: Omit<ThemeOverrides, 'dark'>;
}
```

### FontsConfig

```ts
interface FontsConfig {
  defaultFallback?: string;
  defaultFont?: string;
  customFonts?: CustomFont[];
  builtIns?: boolean | string[];  // true/omitted: all seven; false: none; string[]: allowlist — see /guide/fonts
}

interface CustomFont {
  name: string;
  url: string;
  fallback?: string;
}
```

### ViewportSize

```ts
type ViewportSize = 'desktop' | 'mobile';
```

## Factory Functions

The block factory functions below accept an optional partial override object and return a complete block with a generated ID. `createCustomBlockLiquid(liquidjs)` is also exported for headless custom-block rendering; see the [Custom blocks guide](/guide/custom-blocks) for its contract and optional liquidjs peer.

The factory's public module shape has no declaration dependency on `liquidjs`. Passing the actual module preserves its `Liquid` instance type:

```ts
export interface CustomBlockLiquidModule {
  Liquid: new (...args: any[]) => any;
}

export declare function createCustomBlockLiquid<M extends CustomBlockLiquidModule>(module: M): InstanceType<M['Liquid']>;
export declare const CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT: 10000000;
export declare const CUSTOM_BLOCK_LIQUID_RENDER_LIMIT: 2000;
```

`CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT` counts Liquid allocations per render, such as range elements and the strings and arrays filters build. Literal HTML in the template isn't counted, so it doesn't cap total output size. `CUSTOM_BLOCK_LIQUID_RENDER_LIMIT` is a 2000 ms deadline that liquidjs checks before each template step, so a single slow filter can run past it without an error. Exceeding either rejects the render with a Liquid limit error. These options also apply to the editor, renderer, and template-tools custom-block engine; preview recipe rendering uses the same limits.

```ts
import {
  createTitleBlock,
  createParagraphBlock,
  createImageBlock,
  createButtonBlock,
  createSectionBlock,
  createBackgroundImage,
  createDividerBlock,
  createVideoBlock,
  createSpacerBlock,
  createSocialBlock,
  createMenuBlock,
  createTableBlock,
  createHtmlBlock,
  createCountdownBlock,
  createCustomBlock,
  createBlock,
  cloneBlock,
  createDefaultTemplateContent,
  generateId,
} from '@templatical/types';

// Countdown GIFs need a server-side GIF service the SDK does not ship. The renderer emits a placeholder unless `blockRenderers.countdown` supplies an image.

// Create with defaults
const paragraph = createParagraphBlock();

// Create with overrides
const heading = createTitleBlock({
  content: '<h1>Hello</h1>',
  level: 1,
});

// Create any block by type string
const block = createBlock('button');

// A section background image from its URL: centered, cover, not tiled
const section = createSectionBlock({
  backgroundImage: createBackgroundImage('https://cdn.example.com/hero.jpg'),
});

// Deep clone with new IDs, nested rows, items and icons included
const copy = cloneBlock(existingBlock);

// Empty template
const template = createDefaultTemplateContent();

// Generate a UUID
const id = generateId();
```

## Type Guards

```ts
import {
  isTitle, isParagraph, isImage, isButton, isSection,
  isDivider, isVideo, isSpacer, isSocial,
  isMenu, isTable, isHtml, isCountdown, isCustom,
} from '@templatical/types';

if (isTitle(block)) {
  console.log(block.level); // TypeScript knows this is TitleBlock
}
```

## EventEmitter

A typed event emitter for subscription patterns.

```ts
import { EventEmitter } from '@templatical/types';

type Events = {
  change: TemplateContent;
  select: string | null;
};

const emitter = new EventEmitter<Events>();

const unsubscribe = emitter.on('change', (content) => {
  console.log('Changed:', content);
});

emitter.emit('change', templateContent);
unsubscribe(); // Remove listener
```

### Methods

| Method | Description |
|--------|-------------|
| `on(event, handler)` | Subscribe. Returns unsubscribe function |
| `off(event, handler)` | Unsubscribe a specific handler |
| `emit(event, data)` | Emit an event |
| `removeAllListeners(event?)` | Remove all listeners, optionally for a specific event |
| `listenerCount(event)` | Number of listeners for an event |

## Storage contracts

`Template`, `TemplatePatch`, `SavedBlockInput`, `CommentsProvider`, `MediaProvider` and the rest of the BYO storage shapes live under [Connect your backend](/backend/). This page is the block model and editor config.

## Operations and collaboration

`Operation`, including the locale operations, `BlockParent`, `OperationErrorCode`, `OperationError`, `applyOperations`, `applyOperationsInPlace` and `getColumnCount` are described in the [Operations reference](/api/operations). `OperationError` extends `SdkError`, so `error instanceof SdkError` also catches engine refusals. The collaboration contract — `CollaborationProvider`, `CollaborationHandlers`, `OperationBatch`, `RevisionedBatch`, `BatchOrigin`, `CollaborationActor`, `CollaborationMember`, `BlockLock`, `BlockLockHolder`, `CollaborationConflict` and `CollaborationRemoteChange` — is on [Collaboration](/backend/collaboration). `Template` carries `revision` and `locks` for a collaborating store.

## AI

`AiProvider`, `AiConversationProvider`, the AI requests, handlers, results, `AiChatMessage` and `AiMergeTags` form the MIT provider contract in `@templatical/types`. [AI](/backend/ai#the-contract) describes the contract; the [AI API reference](/api/ai-kit) covers the HTTP client, server kit and wire.

## Import reports

`ConversionStatus`, `ImportReportEntry`, `ImportReport` and `ImportResult` live in `@templatical/types`. Every `@templatical/import-*` package re-exports them.

| Type | Shape |
| --- | --- |
| `ConversionStatus` | `"converted" \| "approximated" \| "html-fallback" \| "skipped"` |
| `ImportReportEntry` | `{ sourceType: string; blockType: string \| null; status: ConversionStatus; note?: string }` |
| `ImportReport` | `{ entries: ImportReportEntry[]; warnings: string[]; summary: { total: number; converted: number; approximated: number; htmlFallback: number; skipped: number } }` |
| `ImportResult` | `{ content: TemplateContent; report: ImportReport; customFonts: CustomFont[] }` |

`sourceType` is the source module, content type or tag. `blockType` is the block produced, or `null` when the item was skipped. `customFonts` is required. It is `[]` when the source names no web fonts. `convertBeeFreeTemplate` and `convertUnlayerTemplate` accept a JSON object or JSON text. Text that is not JSON throws `SdkError` with code `invalid_source`.

## SDK errors

`new SdkError(message: string, options?: SdkErrorOptions)` is available from `@templatical/types` and as a value from `@templatical/editor`. `SdkErrorOptions` is `{ code?: SdkErrorCode; statusCode?: number; details?: Readonly<Record<string, unknown>>; cause?: unknown }`. The `code`, `statusCode` and non-empty `details` are public fields; `cause` reaches `error.cause`. Empty `details` are omitted. `SdkErrorCode` also accepts provider-defined strings.

`isNotFound`, `isUnauthorized` and `isServerError` are removed. Compare `error.statusCode === 404`, `error.statusCode === 401` or `(error.statusCode ?? 0) >= 500` respectively. `ThrottledError(message, { retryAfterMs, code?, details?, cause? })` has status 429 and defaults to `rate_limited`.

| Code | When thrown |
|------|-------------|
| `limit_reached` | A provider reports that an allowance was exhausted. |
| `feature_unavailable` | A requested AI or translation feature is unavailable. |
| `not_found` | A requested conversation item or resource is missing. |
| `content_too_large` | AI or translation input exceeds a size limit. |
| `rate_limited` | A provider asks the caller to retry later. |
| `ai_turn_running` | An AI turn is already in progress. |
| `invalid_ai_output` | An AI answer fails validation. |
| `ai_provider_error` | An AI provider fails or returns an unusable answer. |
| `unknown_locale` | A requested template language version is unavailable. |
| `not_ready` | An operation needs a mounted editor or loaded template. |
| `unmounted` | An operation is called after the editor instance was unmounted. |
| `container_not_found` | The configured mount selector matches no element. |
| `render_unavailable` | The required renderer or HTML render provider is absent. |
| `provider_disabled` | A provider disabled the requested mutation. |
| `invalid_config` | An init option or required host identity is malformed. |
| `block_missing` | The AI target block is no longer present. |
| `invalid_operation` | An edit violates an operation constraint. |
| `translation_running` | A second translation starts during an active run. |
| `invalid_source` | An importer receives unreadable or wrong-format input. |
| `invalid_request` | ai-kit's `readAiRequest` refused the request; not sent over the wire. |
| `translation_failed` | A translation provider returns an unusable result. |
| `schema_version_unsupported` | Content was written by a newer SDK schema. |
| `invalid_schema_version` | Content declares an invalid schema version. |
| `invalid_template` | Template content has no readable blocks array. |
| `block_exists` | A collaboration operation would duplicate a block. |
| `anchor_missing` | A collaboration insertion anchor is missing. |
| `precondition_failed` | A collaboration operation no longer matches current content. |
| `block_locked` | Another session holds the requested lock. |
| `template_locked` | An operation touches a block locked by another session. |
| `lock_lost` | A collaboration session can no longer renew its lock. |

`invertOperations(content, ops)` returns a batch's guarded inverse; it lives in `@templatical/types` and is re-exported by `@templatical/core`.

`OperationBatch` and `RevisionedBatch` require `schemaVersion: number` (the operation payload version) and `origin: BatchOrigin` (`"edit" | "undo" | "redo" | "ai" | "migration"`). Backends echo both in broadcasts and catch-up batches.
