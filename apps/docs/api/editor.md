---
title: Editor API
description: Complete reference for the init() function, TemplaticalEditorConfig, and TemplaticalEditor instance.
---

# Editor API

The main entry point is the `init()` function from `@templatical/editor`.

## `init(config)`

Creates and mounts the editor into a container element. Returns a promise that resolves when the editor is ready.

A container holds one editor. A later `init()` on the same container replaces the editor there, and keeps the container even when an earlier call has not resolved yet: that earlier call resolves with an editor that never mounts. A call whose `layout` or `content` is invalid rejects before it touches the container, so the editor there and any earlier call still pending are left as they were.

```ts
import { init } from "@templatical/editor";
import "@templatical/editor/style.css";

const editor = await init({
  container: "#editor",
  content: savedTemplate,
  onChange(content) {
    // Auto-save or update state
  },
});
```

**Returns:** [`TemplaticalEditor`](#templaticaleditor)

## `unmount()`

Call `unmount()` on the instance `init()` returned. There is no package-level `unmount()`.

```ts
import { init } from "@templatical/editor";

const editor = await init({ container: "#editor" });

editor.unmount();
```

## TemplaticalEditorConfig

| Property             | Type                                                                                       | Required | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `container`          | `string \| HTMLElement`                                                                    | Yes      | CSS selector or DOM element to mount the editor into. In default (shadow DOM) mode, must be an element that can host a Shadow DOM — `<div>` is recommended. See [Container element requirements](#container-element-requirements) below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `shadowDom`          | `boolean`                                                                                  | No       | Mount inside a Shadow DOM for CSS isolation from the host page. Defaults to `true`. Set to `false` to mount in light DOM instead (e.g. for `document.querySelector` access to editor internals or Safari 15.4–16.3 support). Chrome 97+, Edge 97+, and Firefox 104+ are required in both modes. See [Shadow DOM](/guide/shadow-dom) for trade-offs                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `content`            | `TemplateContent`                                                                          | No       | Initial template content. Defaults to empty template. The editor works on a copy, so edits never change the object you pass                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `layout`             | `TemplateContent`                                                                          | No       | Embedder-owned shell applied at preview and `toMjml()` / `toHtml()`. Never written into `getContent()`, save, history, or the editing canvas. A `TemplateContent` with exactly one `slot`. May carry its own `settings.locales`, block `l10n` and `settings.l10n`, including wrapper children; projected for the requested language with `missing: "default"`, falling back to the layout’s default. Throws if the slot sits in a wrapper and the template emits `mj-wrapper`. See [Layout](/guide/layout)                                                                                                                                                                                                                                                                               |
| `sectionWrapper`     | `boolean`                                                                                  | No       | Whether the section toolbar offers Add wrapper. Omitted / `true` is on. `false` hides the control, including where a wrapper is legal. Already-on wrappers stay reachable. Presentation only: hiding never strips `section.wrapper`. Independent of `layout`. See [Layout](/guide/layout)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `onChange`           | `(content: TemplateContent) => void`                                                       | No       | Called when template content changes (debounced)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `onError`            | `(error: Error) => void`                                                                   | No       | Called when an error occurs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `onDirtyChange`      | `(isDirty: boolean) => void`                                                               | No       | Called whenever the unsaved-changes state flips. Works with or without a `templates` provider — use it to guard a client-side router, which `beforeunload` cannot cover. See [Saving & Loading](/backend/templates#unsaved-changes)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `templates`          | `TemplatesProvider`                                                                        | No       | Storage backend for the template itself — the save/load lifecycle. The same object also carries `autoSave`, `unsavedChangesGuard` and `nameField` config, plus the `onSaved` / `onCreated` / `onLoaded` events — none of it means anything without somewhere to save to. The editor provides the name field, save button, save status and Cmd+S; you provide persistence. Omit `templates` and the feature is off entirely: no name field, no save button, no status indicator. See [Saving & Loading](/backend/templates)                                                                                                                                                                                                                                                               |
| `render`             | `RenderProvider`                                                                           | No       | Rendering backend for `toMjml()` / `toHtml()`. Every method (`toMjml`, `toHtml`, `compileMjml`) is independently optional and resolved separately. Omit and `toMjml()` renders locally while `toHtml()` rejects — the SDK bundles no MJML compiler. See [Rendering & Export](/backend/render)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `ai`                 | `AiProvider`                                                                               | No       | AI over your own backend: the AI assistant with Undo and attachments, **Import from screenshot or PDF**, rewrite and static localized chat starters. `chat`, `fixFinding`, `rewrite` and `altText` are functions or `false`. `chatAttachments` is a boolean flag with an effect only when `chat` is a function; entry points appear after `create()` or `load()`. Omit to disable the feature and its UI chunks. See [AI](/backend/ai).                                                                                                                                                                                                                                                                                                                                                  |
| `versionHistory`     | `VersionHistoryProvider`                                                                   | No       | Storage backend for the template's version history — the past states a user can browse, preview and restore. The editor provides the header control, preview banner and restore flow; you provide the storage. The same object also carries the `onCreated` and `onRestored` events. It never records a version itself: your `templates.save` decides that. Omit to disable the feature entirely. See [Version History](/backend/version-history)                                                                                                                                                                                                                                                                                                                                        |
| `comments`           | `CommentsProvider`                                                                         | No       | Storage backend for review comments — threads anchored to a block or the template. The same object also carries the `onCreated`, `onUpdated`, `onDeleted`, `onResolved` and `onUnresolved` events. The editor provides the sidebar, the composer, resolve/reply and the block indicators; you provide persistence. **Requires `user`**: without an identity the feature reports itself unavailable rather than writing anonymous comments. An optional `subscribe` pushes remote changes in. See [Comments](/backend/comments)                                                                                                                                                                                                                                                           |
| `collaboration`      | `CollaborationProvider`                                                                    | No       | Real-time collaboration over your backend: every edit is sent as a batch of [operations](/api/operations) through `submit`, other sessions' batches are applied in revision order, selecting a block takes its lock, the header shows who else is here, and undo sends inverse operations your backend can refuse. **Requires `templates`**, whose `load` returns the template's `revision`; `templates.save` then receives only renames. The three lock methods are optional together. See [Collaboration](/backend/collaboration)                                                                                                                                                                                                                                                      |
| `onRemoteChange`     | `(change: CollaborationRemoteChange) => void`                                              | No       | Called with `{ actor, ops }` after another session's batch is applied on the canvas. Not called for this editor's own edits, nor for a re-sync that reloads the template                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `user`               | `EditorUser`                                                                               | No       | Who is using the editor — `{ id, name }`. Needed by any feature that attributes work to a person: `comments`, and `collaboration`, whose header bar leaves this user's own sessions out. Not a security boundary: it identifies the user to the editor's UI, in the user's own browser. Attribute writes server-side from the session your backend already trusts                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `changeDebounce`     | `number`                                                                                   | No       | How long the editor waits after the last edit before `onChange` fires and, when `templates.autoSave` is on, before it saves. One timer drives both, so it paces `onChange` even with no `templates` provider configured. Defaults to `2000`. See [Saving & Loading](/backend/templates#autosave)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `onRequestMedia`     | `(context?: MediaRequestContext) => Promise<MediaResult \| null>`                          | No       | UI override for the media picker (Bynder, Cloudinary widget, a host modal). Wins over `media` when both are set. Return `{ url, alt?, width?, height? }` or `null`. See [Images](/guide/images) and [Media](/backend/media)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `resolveImageUrl`    | `(src: string) => string \| null \| Promise<string \| null>`                               | No       | Display-only resolver for image `src` values, and for the background image URLs of sections, section wrappers and layout wrapper bands (never for a merge-tag URL): maps a canonical src to a preview URL for the canvas. Content and `toMjml()` output keep the canonical value. Return `null` to use the src as-is. Called once per committed src (debounced), cached per src. See [Images](/guide/images#display-only-url-resolution)                                                                                                                                                                                                                                                                                                                                                 |
| `mergeTags`          | `MergeTagsConfig`                                                                          | No       | Merge tag configuration. Each tag may carry an optional `sample` — an example value previews render in its place. `showRawValue: false` keeps the raw token out of the authoring UI. See [Merge Tags](/guide/merge-tags)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `resolvePreview`     | `ResolvePreview`                                                                           | No       | Resolves the template for preview surfaces — typically evaluating logic tags against real data on your backend. Display-only: never in `getContent()`, a send or an export. See [Preview Rendering](/guide/preview-rendering)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `displayConditions`  | `DisplayConditionsConfig`                                                                  | No       | Display condition configuration. `onRequest` replaces the built-in list with the host's builder. See [Display Conditions](/guide/display-conditions)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `logicTags`          | `LogicTagsConfig`                                                                          | No       | Logic tag configuration — template-language control flow (conditionals, loops) inserted inline in rich text and text inputs. See [Logic Tags](/guide/logic-tags)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `customBlocks`       | `CustomBlockDefinition[]`                                                                  | No       | Custom block type definitions. See [Custom Blocks](/guide/custom-blocks)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `savedBlocks`        | `SavedBlocksProvider`                                                                      | No       | Storage backend for saved blocks — reusable block groups users save and re-insert. The editor provides the UI; you provide persistence. Optional `listCategories` supplies fixed categories for save and rename. The same object also carries the `onCreated`, `onUpdated`, `onDeleted` and `onInserted` events. Omit to disable the feature entirely. Use `createLocalStorageSavedBlocksProvider()` for a zero-backend option. See [Saved Blocks](/backend/saved-blocks)                                                                                                                                                                                                                                                                                                                |
| `media`              | `MediaProvider`                                                                            | No       | Storage backend for the media library — the picker behind Browse on image fields, video thumbnails and custom-block image fields. The editor provides the modal, grid, crop and insertion; you provide persistence. `list` is required; every other method is `false \| fn`. The same object also carries `onCreated` / `onUpdated` / `onDeleted`. Omit and image fields stay URL-only unless `onRequestMedia` is set. Use `createLocalStorageMediaProvider()` for a zero-backend option. See [Media](/backend/media)                                                                                                                                                                                                                                                                    |
| `testEmail`          | `TestEmailProvider`                                                                        | No       | Sending backend for test emails — lets users mail themselves the template they are editing. The editor provides the trigger, dialog, validation and states; you provide delivery. The same object also carries the `onSent` event. Omit to disable the feature entirely. `allowedRecipients` restricts the picker but is **not** a security boundary — validate server-side. See [Test Emails](/backend/test-email)                                                                                                                                                                                                                                                                                                                                                                      |
| `paletteBlocks`      | `string[]`                                                                                 | No       | Allowlist + order for the block palette. Only the listed types appear, in this order; unlisted built-ins are hidden. Built-ins use their bare type (`'image'`), custom blocks the `custom:`-prefixed type (`'custom:qrcode'`). See [Customizing the block palette](#customizing-the-block-palette)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `htmlBlockPreview`   | `boolean \| { enabled: boolean }`                                                          | No       | Render each HTML block's content as a live preview in the canvas — inside a sandboxed `<iframe>` with no script execution — instead of the static placeholder. Defaults to `false`. Preview-only; the MJML/HTML export renders HTML blocks regardless. See [Previewing HTML blocks](#previewing-html-blocks)                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `blockDefaults`      | `BlockDefaults`                                                                            | No       | Default property overrides for new blocks. See [Defaults](/guide/defaults)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `templateDefaults`   | `TemplateDefaults`                                                                         | No       | Default template settings for empty templates. See [Defaults](/guide/defaults)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `fonts`              | `FontsConfig`                                                                              | No       | Font configuration. See [Custom Fonts](/guide/fonts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `socialIconsBaseUrl` | `string`                                                                                   | No       | Base URL for the social-icon PNGs in exported MJML, forwarded to the renderer’s [`socialIconsBaseUrl`](/api/renderer-typescript#social-icons). Set it to self-host the icons, mirroring every folder, including the `{style}-{tone}` folders for an `iconTone` of `dark` or `light`; omit to use the version-pinned jsDelivr default. Applies to the local `toMjml()` / `toHtml()` (via `compileMjml`) path only — a `render.toMjml` provider passes the URL to its own `renderToMjml`                                                                                                                                                                                                                                                                                                   |
| `colors`             | `ColorsConfig`                                                                             | No       | Color-picker palette. `presets` render as a clickable grid in every picker; `allowCustom: false` locks authors to them. See [Preset colors](#preset-colors)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `templateSettings`   | `TemplateSettingsConfig`                                                                   | No       | Which template settings the Settings panel exposes. `fields` is an allowlist over `Exclude<keyof TemplateSettings, "locales" \| "l10n">`, or `false` for none (which removes the tab). Omit for every setting. See [Restricting the settings panel](#restricting-the-settings-panel)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `mobileOverrides`    | `boolean`                                                                                  | No       | Show the Mobile section in block properties. Defaults to `true`; `false` hides it and turns off `structure.mobile-override-ignored`. See [Hiding mobile overrides](#mobile-overrides).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `theme`              | `ThemeOverrides`                                                                           | No       | Color token overrides. Supports a `dark` key for dark mode overrides. See [Theming](/guide/theming)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `uiTheme`            | `'light' \| 'dark' \| 'auto'`                                                              | No       | UI color scheme. `'auto'` follows system preference. Defaults to `'auto'`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `localization`       | `{ locales: string[]; doNotTranslate?: string[]; languageNames?: Record<string, string> }` | No       | Enables template language versions. Omitted: no language UI; existing layers survive. Upgrade renderer, validator and collaboration backend first. See [Localized templates](/guide/localized-templates). `doNotTranslate` accepts at most 500 terms, each 1–100 characters after trimming; matching terms survive Translate byte for byte. Invalid lists reject with `SdkError`: `localization.doNotTranslate must be an array of at most 500 terms, each 1–100 characters.` `languageNames` sets a label per language tag exactly as written; a missing or blank label keeps the default name. An invalid map rejects with `SdkError`: `localization.languageNames must be an object that maps language tags to label strings.` See [masking](/backend/translation#provider-contract). |
| `translation`        | `TranslationProvider`                                                                      | No       | Translates eligible fields in an enabled non-default language view; requires `localization`. Omitted: no Translate UI. Independent of `ai`. A value that isn't an object with a `translate` function rejects `init()` with `SdkError`: `translation must be an object with a translate function.` See [Translation](/backend/translation).                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `onLocaleChange`     | `(locale: string) => void`                                                                 | No       | Called with the language the canvas shows (`getLocale()`) whenever it changes: selecting a version, falling back to the default, and a new default while the default is shown (Make default, its undo or redo, another session's `setDefaultLocale`, or a loaded or restored template whose default differs). Promoting the version on screen doesn't call it. Active language is view state and is not saved.                                                                                                                                                                                                                                                                                                                                                                           |
| `locale`             | `string`                                                                                   | No       | Locale code (e.g. `'en'`, `'de'`, `'pt-BR'`, `'es'`, `'ca'`, `'fr'`, `'nl'`, `'ja'`, `'da'`, `'pl'`, `'ro'`, `'ru'`, `'tr'`). Defaults to `'en'`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `branding`           | `boolean`                                                                                  | No       | Show the "Powered by Templatical" footer. Defaults to `true`. Set to `false` to hide it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `smallScreenNotice`  | `boolean`                                                                                  | No       | Show a "use a larger screen" notice instead of the editor on viewports narrower than ~768px. Defaults to `true`. The drag-and-drop editor is a desktop-class tool and can't lay out usably on a phone. Set to `false` to render the editor at any width if you handle small screens yourself                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `lint`               | `false \| EditorLintOptions`                                                               | No       | Template linter configuration. `@templatical/quality` is an optional dependency of the editor and installs by default. Leaving it out is supported: the editor works without it and hides the Issues tab. Unset, linting starts at editor mount. `lint: false` skips the import entirely and hides the sidebar tab and inline badges. See [Quality options](/quality/options)                                                                                                                                                                                                                                                                                                                                                                                                            |
| `header`             | `HeaderOptions`                                                                            | No       | Host-owned `actions?: HTMLElement` before Test email and Save; `darkModeToggle`, `previewToggle` and `viewportToggle` default to `true` and hide their controls when `false`. See [Header actions](#header-actions).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

### Container element requirements

The default (shadow DOM) mount calls `attachShadow()` on your container, and the HTML spec only allows shadow roots on a fixed set of elements. Use one of:

`<article>`, `<aside>`, `<blockquote>`, `<body>`, `<div>` (recommended), `<footer>`, `<h1>`–`<h6>`, `<header>`, `<main>`, `<nav>`, `<p>`, `<section>`, `<span>`, plus any custom element you've defined.

**Not allowed:** `<table>`, `<tr>`, `<td>`, `<form>`, `<input>`, `<button>`, `<select>`, list elements (`<ul>`, `<ol>`, `<li>`), `<iframe>`, replaced elements (`<img>`, `<video>`, etc.). Passing one of these throws a `DOMException` from `attachShadow()`.

If your integration must use an unsupported element (e.g. mounting into a `<form>` cell of a CMS layout), pass `shadowDom: false` — light-DOM mount accepts any element. The trade-off is the host-CSS isolation you give up.

### Header actions {#header-actions}

`header.actions` moves a host-owned `HTMLElement` into the header's right column, after AI and before Test email and Save. `header.darkModeToggle`, `header.previewToggle` and `header.viewportToggle` default to `true`; set any of them to `false` to hide that centre control for the entire editor session.

```ts
import { init } from "@templatical/editor";
import "@templatical/editor/style.css";

const actions = document.createElement("div");
actions.className = "my-header-actions";
actions.innerHTML =
  '<button type="button"><span class="label">Template</span> ▾</button>';

const editor = await init({
  container: document.getElementById("editor")!,
  header: { actions, previewToggle: false, darkModeToggle: false },
});
```

[Open in playground](https://play.templatical.com/scenes/header-actions)

The editor writes `data-tpl-compact="true" | "false"` and `data-tpl-theme="light" | "dark"` on `actions`. Style the compact state in CSS, such as `.my-header-actions[data-tpl-compact="true"] .label { display: none; }`. Do not read the attribute in JavaScript to rerender the controls: the header must measure their full width synchronously. The editor moves this element in the DOM, so create it outside any child tree your framework reconciles and render your framework root into it. The editor never clones, rewrites or removes its children. To measure the header's full width, it briefly removes `data-tpl-compact` and sets an inline `width: max-content` and `flex-shrink: 0` on the element, then restores both in the same task, before anything is painted. It removes the element on `editor.unmount()` and restores its previous `slot` attribute.

Portal menus to `document.body`, or position them `absolute` inside the action element. A `position: fixed` menu inside the header is clipped at the editor edge in Safari. The editor's `--tpl-*` tokens inherit into a slotted element, but only `--tpl-user-*` is public; use your own styles to match the host design.

Hiding Preview removes the only route to preview mode: the Sample/Label switch, display-condition filtering, the read-only preview and preview mode's `resolvePreview` call become unreachable. The Test email dialog still previews through `resolvePreview`. Hiding dark mode removes the canvas dark preview. Hiding the viewport switch removes mobile preview. There is no keyboard shortcut or instance method for these toggles.

**Check it:** Open the [Header actions playground scene](https://play.templatical.com/scenes/header-actions), click Template, and resize the editor until the label collapses while the menu still opens.

### Customizing the block palette

By default the sidebar palette lists every built-in block type. Pass `paletteBlocks` to restrict the palette to a specific set and control their order — useful for hiding block types you don't use (`video`, `table`, …) or promoting a frequently-used [custom block](/guide/custom-blocks) above the built-ins.

```ts
const editor = await init({
  container: "#editor",
  customBlocks: [qrCodeDefinition],
  paletteBlocks: [
    "section",
    "title",
    "paragraph",
    "image",
    "custom:qrcode", // a custom block, interleaved among built-ins
    "button",
  ],
});
```

- **Strict allowlist + order.** Only the listed types are shown, in exactly this order. Any built-in not listed (here `hero`, `divider`, `video`, `social`, `menu`, `table`, `spacer`, `html`) is hidden from the palette.
- **Reference built-ins by their bare type** (`"section"`, `"image"`, …) and **custom blocks by their `custom:`-prefixed type** (`"custom:qrcode"`), so the two can be interleaved freely.
- **`"hero"` is a shortcut, not a block type.** It inserts a one-column section in hero mode with a title, a paragraph and a button (see [Hero](/guide/sections-and-columns#hero)). List it like a built-in.
- **Unknown entries are skipped.** A typo, an unregistered custom block, or `countdown` is logged to the console with a warning and left out of the palette.
- **Filtering the palette never affects rendering.** Hiding a block type only removes it from the palette — existing content that already uses that type still renders correctly. `paletteBlocks` controls what users can _insert_, not what the editor can _display_.

Omit `paletteBlocks` (or pass an empty array) to show the full default palette.

### Previewing HTML blocks {#previewing-html-blocks}

By default, an HTML block shows a placeholder card in the canvas rather than rendering its markup — the content is only realized on export. Set `htmlBlockPreview` to render each HTML block's content live in the canvas instead:

```ts
const editor = await init({
  container: "#editor",
  htmlBlockPreview: true, // shorthand for { enabled: true }
});
```

- **Off by default.** Omit the option (or pass `false` / `{ enabled: false }`) to keep the static placeholder.
- **Content limit.** An HTML block with more than 100,000 characters shows the static placeholder without syntax matching or HTML parsing in the canvas.
- **Rendered in a sandboxed iframe.** Visible markup is shown inside an `<iframe sandbox="allow-same-origin">` with **no** `allow-scripts` — scripts and inline event handlers do not execute, and the fragment's styles stay inside the frame. Logic tags recognized by the configured merge-tag syntax, the same tokens the editor shows as logic chips, are omitted from the preview. All other text, including value tokens, stays intact, although Sample mode can replace configured value tokens with sample values. A block with no visible body content after stripping shows a compact logic placeholder. The frame's base styles cap wide tables and images at the email column, and the frame shrinks when its content gets shorter. Stored content and export are unchanged.
- **Preview-only.** This setting controls the editor canvas, not output — `renderToMjml()` / `editor.toMjml()` render HTML blocks regardless.

Check it: enable `htmlBlockPreview` with an HTML block containing `{% if enabled %}<table></table>{% endif %}`. The canvas shows the empty table without the logic tags; `editor.getContent()` still contains the original HTML.

### Preset colors {#preset-colors}

Every color picker in the editor — block toolbars, template settings, rich-text color, custom-block color fields — opens a popover with a color wheel and a hex input. Pass `colors` to add a row of preset colors to that popover, and optionally to remove the free-form controls. It is the baseline for every picker; a custom block's color field can narrow it for itself (see the last bullet):

```ts
const editor = await init({
  container: "#editor",
  colors: {
    presets: ["#0b5cff", "#111827", "#6b7280", "#ffffff"],
    allowCustom: false,
  },
});
```

- **`presets`** — hex strings rendered as a clickable grid. Clicking one applies it; the preset matching the current value is marked selected. Supplements the wheel and hex input. Each entry must be a `#rgb` or `#rrggbb` hex string — 4-/8-digit alpha hex and other formats are skipped with a console warning listing the offending entries.
- **`allowCustom`** — defaults to `true`. Set to `false` (together with `presets`) to hide the wheel and hex input so authors can only pick from the palette — useful when embedding the editor as a white-label / brand-kit tool. In this locked mode the palette leads with a "no colour" chip that restores the unset (inherit) state, since the hex field's clear button is hidden. Also in locked mode, the editor logs a development warning when any `blockDefaults` / `templateDefaults` colour falls outside `presets` — new blocks would otherwise start on a colour no picker can reselect, so set those defaults from the same palette. Ignored with a warning when no `presets` are configured, since that would leave the picker with no way to set a color.
- **Per-field narrowing.** A custom block's `color` field can carry its own `presets` / `allowCustom` — see [per-field color presets](/guide/custom-blocks#color). A field may swap in its own palette, or lock one field while the rest of the editor stays free-form; its `presets` replace this grid for that field rather than intersecting it, so a locked field can offer colors that appear nowhere in `presets` here. What a field can never do is unlock the editor: `allowCustom: false` here still locks every picker.

### Restricting the settings panel {#restricting-the-settings-panel}

The right sidebar's Settings tab exposes `Exclude<keyof TemplateSettings, "locales" | "l10n">`. Pass `templateSettings.fields` to narrow that to an allowlist — for settings your application owns rather than the author:

```ts
const editor = await init({
  container: "#editor",
  templateSettings: {
    fields: [
      "width",
      "backgroundColor",
      "textColor",
      "linkColor",
      "linkUnderline",
      "fontFamily",
    ],
  },
});
```

| Value                           | Result                                  |
| ------------------------------- | --------------------------------------- |
| omitted, or `fields: true`      | every setting is editable               |
| `fields: [...]`                 | only the listed settings                |
| `fields: false` or `fields: []` | none — the Settings tab does not render |

The fields are `width`, `backgroundColor`, `textColor`, `linkColor`, `linkUnderline`, `fontFamily`, `locale`, `direction` and `preheaderText`.

- **Cards follow their fields.** A card renders while at least one of its settings survives, so excluding both `locale` and `direction` removes the Language card and excluding `preheaderText` removes the Preheader card. `width` is the Layout card; the five colour and font settings are the Appearance card.
- **The list narrows, it never reorders.** Settings sit in fixed cards, so unlike [`paletteBlocks`](#customizing-the-block-palette) there is no order to express.
- **An unknown entry is skipped with a console warning.** TypeScript rejects one at compile time; a JavaScript caller's typo narrows the panel rather than silently restoring every setting.
- **Hiding a setting never changes its value.** Whatever the loaded content carries keeps rendering and keeps round-tripping through `getContent()` and the export. Set the ones you hide from the content you hand the editor — `init({ content })`, or the `templates` provider's own `load`, which is the seam for "this template's locale comes from my application". [`templateDefaults`](/guide/defaults) will not do it for a template you **load**: it applies only when no content is provided. For a _blank_ template it does, and `locale` has a shortcut there — `init({ locale })` seeds the content language when you set no `templateDefaults.locale`, so hiding the field still yields the right `<html lang>`.
- **Not a security boundary.** The allowlist lives in the user's browser, like every other client-side constraint. Validate what you persist.
- **Excluding `locale` also pins the language of new blocks.** A template's `locale` drives the recipient-facing defaults a newly inserted block starts with — a video's `alt`, a countdown's labels and expired message — so with the field gone, those follow whatever locale the loaded content carries and the author can no longer move them. That is usually the point, but it means the value you set matters for more than `<html lang>`.
- **Excluding `preheaderText` leaves one linter rule unactionable.** `a11y.missing-preheader` (severity `info`) reports a template with no preheader, and with the field gone the author cannot act on it. Either set a preheader in the content you load, or turn the rule off: `lint: { rules: { 'a11y.missing-preheader': 'off' } }`. No other rule reads a template setting.

::: tip Related restrictions
Other parts of the editor's chrome have their own keys: [`paletteBlocks`](#customizing-the-block-palette) for the block palette, [`mobileOverrides`](#mobile-overrides) for the Mobile section, [`fonts.builtIns`](/guide/fonts) for the font picker, [`colors.allowCustom`](#preset-colors) for free-form colours, and `templates.nameField` for the header's name field.
:::

### Hiding mobile overrides {#mobile-overrides}

Set `mobileOverrides: false` when the host has no phone viewport, such as a printed PDF ticket. This hides the Mobile section of every block's properties and turns off the editor lint rule `structure.mobile-override-ignored`.

Stored `block.mobile` values still render and round-trip through `getContent()`; hiding the controls never strips them. Clear those values from the content you load if you do not want them. This option is independent of `header.viewportToggle`: hide that control too when a phone preview means nothing for the host. This client-side setting is not a security boundary.

## Preview resolution types {#preview-resolution-types}

`resolvePreview` receives a required `surface` that identifies which preview is calling and a required `trigger` that identifies why the preview was resolved. `PreviewSurface`, `PreviewResolveTrigger` and `PreviewResolveContext` are exported by `@templatical/types` and `@templatical/editor`.

```ts
export type PreviewSurface = "preview" | "test-email";

export type PreviewResolveTrigger = "open" | "refresh" | "recipient" | "locale";

export interface PreviewResolveContext {
  content: TemplateContent;
  recipient?: string;
  surface: PreviewSurface;
  trigger: PreviewResolveTrigger;
}
```

See [Preview Rendering](/guide/preview-rendering) for the two surfaces, the four triggers and the resolver lifecycle.

## TemplaticalEditor

The object returned by `init()`.

### `getContent()`

Returns the current template content as a `TemplateContent` object.

```ts
const content = editor.getContent();
// { blocks: [...], settings: { width: 600, ... } }
```

### `setContent(content)`

Replaces the editor content with a copy of `content`; later changes to your object don't reach the editor.
This clears undo and redo history, as do `load(id)` and `create({ content })`.

```ts
import { createDefaultTemplateContent } from "@templatical/types";

editor.setContent(createDefaultTemplateContent());
```

### `refreshPreview()`

Re-runs `resolvePreview` immediately with `trigger: "refresh"` for the preview that is showing. If the test-email dialog is open, it targets that dialog only; otherwise it targets preview mode. The method silently does nothing when no preview is open, no resolver is configured, or the editor is unmounted. The Refresh preview button is available on both surfaces when a resolver is configured.

```ts
editor.refreshPreview();
```

### `insertBlock(block)`

Inserts a block where a click on a palette item would put it: below the selected block, in the same column when the selection is inside a section (a section lands after that section instead), or at the end when nothing is selected. The new block is selected and scrolled into view, so the next call inserts below it. Use it to insert from your own UI, such as a library of ready-made sections.

```ts
import type { Block } from "@templatical/types";

// A section from your own library, saved earlier as editor JSON
// (for example, a block taken from `editor.getContent().blocks`).
const footer: Block = librarySections.footer;

footerButton.addEventListener("click", () => {
  editor.insertBlock(footer);
});
```

**Parameter:** `block: Block`

**Returns:** `string | null`, the inserted block's id, or `null` when the instance was unmounted or replaced by a later `init()` on the same container, in preview mode (with a console warning), or when the block cannot be placed.

The block is inserted as given. A block from the palette is built with the editor's defaults: your `blockDefaults`, localized placeholder text, and right alignment for titles and tables in RTL templates. Those aren't applied here, which suits ready-made content but means a block fresh from `createTitleBlock()` can come out different from a palette one.

The editor inserts a copy with fresh ids, section children included, so the same block can be inserted any number of times. Look the block up by the returned id, not by `block.id`. Bare merge tags in its text are converted the same way `setContent` converts them. A slot or wrapper block throws, as it does in `setContent`.

### `setTheme(theme)`

Switches the UI color scheme at runtime without re-initializing the editor.

```ts
editor.setTheme("dark");
editor.setTheme("light");
editor.setTheme("auto"); // follow system preference
```

**Parameter:** `theme: 'light' | 'dark' | 'auto'`

### `setMergeTags(tags)`

Replaces the configured merge tags at runtime. The canvas, the sidebar fields and the built-in picker all read the same list, so they repaint together.

```ts
editor.setMergeTags([
  { label: "First Name", value: "{{first_name}}" },
  { label: "Plan", value: "{{plan_name}}" },
]);
```

**Parameter:** `tags: MergeTag[]`

Use it when tags are minted or renamed while the editor is open. Mutating the array passed to `init()` is not a supported substitute — it repaints nothing already on screen. See [Merge Tags](/guide/merge-tags) for the one autocomplete limitation.

### `unmount()`

Destroys this editor instance and no other. Once a later `init()` on the same container has replaced it, or kept it from mounting, the old instance's `unmount()` does nothing.

### `create(input?)` / `load(id)` / `save()`

The template save/load lifecycle, over the `templates` provider.

```ts
const template = await editor.create({ name: "Welcome email" });
await editor.load(template.id);
await editor.save();
```

- **`create(input?)`** persists the current content as a new template and adopts the result. Pass `content` to replace the editor's content first.
- **`load(id)`** fetches a template and makes it the editor's content, discarding local edits.
- **`save()`** persists the loaded template's name and content as one patch.

`load(id)` and `create({ content })` clear undo and redo history; `create()` and `create({ name })` keep it.

All three return a `Promise<Template>` and are always present on the type. They reject with an explanatory error when no `templates` provider is configured, when the provider withheld the relevant method (`create: false` / `save: false`), or — for `save()` — when nothing has been created or loaded yet. See [Saving & Loading](/backend/templates).

### `isDirty()`

Whether there are edits the editor knows aren't persisted. Cleared by a successful `save()`, `create()` or `load()`.

```ts
router.beforeEach((to, from, next) => {
  if (editor.isDirty() && !confirm("Discard unsaved changes?"))
    return next(false);
  next();
});
```

`onDirtyChange` is the push-based counterpart.

### `getLocale()` / `setLocale(locale)`

`getLocale(): string` returns the active template language, initially the default. `setLocale(locale: string): void` selects the default or an existing version with localization enabled; an unknown version throws `SdkError` with code `unknown_locale`. A stored version missing from `localization.locales` remains selectable but read-only (**Not enabled**), with edits and structure changes refused. See [Adding a language](/guide/localized-templates#adding-a-language).

`toMjml(options?: { locale?: string }): Promise<string>` and `toHtml(options?: { locale?: string }): Promise<string>` render the selected version, for example `editor.toMjml({ locale: "de" })`. Omit `locale` to render the default, independently of the active view. An unknown version rejects with `unknown_locale`. Render providers receive the projected content, with localization fields removed.

### `toMjml(options?)`

Renders the current content to MJML markup. Returns a `Promise<string>` because resolving custom blocks may require asynchronous work (the editor's liquid renderer is loaded on demand).

```ts
const mjml = await editor.toMjml();
```

Resolves `render.toMjml` first when a [`render` provider](/backend/render) supplies it, then the local `@templatical/renderer`. Rejects with a clear error when neither is available — the renderer is an optional peer dependency, so install it if you need local MJML export. See [Installation](/getting-started/installation).

### `toHtml(options?)`

Renders the current content to sending-ready HTML.

```ts
const html = await editor.toHtml();
```

Resolves `render.toHtml` first, then `toMjml()`'s output through `render.compileMjml`. **Requires one of the two**: the SDK bundles no MJML compiler, so with no `render` provider this always rejects, and the error names the method to add. See [Rendering & Export](/backend/render).

### `renderCustomBlock(block)`

Renders a single custom block to its HTML representation. Useful for headless callers that want to drive `@templatical/renderer`'s `renderCustomBlock` option from outside the editor instance — for example, when invoking the renderer directly with a custom configuration.

```ts
const html = await editor.renderCustomBlock(customBlock);
```

### `getCustomBlockStylesheet(customType)`

Returns the definition-level CSS registered for a custom block type, or `undefined` when the type is unknown or has no stylesheet. The companion to `renderCustomBlock()` for headless callers driving `@templatical/renderer`'s `getCustomBlockStylesheet` option themselves.

```ts
const css = editor.getCustomBlockStylesheet("qrcode");
```

## AI rule lists

`@templatical/editor` exports `AI_FIXABLE_RULES` and `AI_ALT_TEXT_RULES` as readonly string arrays (`readonly string[]`) of lint rule ids. `AI_FIXABLE_RULES` identifies rules for [Fix with AI](/backend/ai#fix-with-ai); `AI_ALT_TEXT_RULES` identifies image rules for alt text. The constant alone enables no alt-text UI. See [Quality](/quality/) for the findings.

## Core Composables

For advanced use cases, you can use the composables from `@templatical/core` directly. Install it with `@vue/reactivity` as described in [Headless core](/getting-started/installation#headless-core). Editor users already have core bundled and need nothing extra.

### `useEditor(options)`

The core composable that manages the entire editor state: the block tree, template settings, block selection, viewport mode, and all mutation methods. This is what `init()` uses internally. Use it directly if you're building a completely custom editor UI on top of the Templatical state engine.

```ts
import { useEditor } from "@templatical/core";

const editor = useEditor({ content: templateContent });

editor.selectBlock(blockId);
editor.updateBlock(blockId, { content: "New text" });
editor.setViewport("mobile");
```

### `useHistory(options)`

Tracks content snapshots and provides undo/redo. Connects to the editor's content ref and captures state after each mutation. Configurable max history size prevents unbounded memory growth.

```ts
import { useHistory } from "@templatical/core";

const history = useHistory({
  content: editor.content,
  setContent: editor.setContent,
  maxSize: 50,
});

history.undo();
history.redo();
```

When you wire `useEditor`, `useHistory`, and `useHistoryInterceptor` together, `load()` and `create({ content })` clear both stacks. The core `editor.setContent()` does not clear them because undo and redo use it to apply snapshots; call `history.clear()` when you replace content yourself.

### `useCollaboration(options)`

Runs a collaboration session over a [`CollaborationProvider`](/backend/collaboration): it sends the editor's changes as operation batches, applies other sessions' batches in revision order, takes the selected block's lock, tracks who is here, and keeps undo and redo as inverse batches. `init({ collaboration })` builds it for you; call it yourself only for an editor of your own on `useEditor`.

```ts
import { useCollaboration, useEditor } from "@templatical/core";

const collaboration = useCollaboration({
  provider: myCollaborationProvider,
  loadTemplate: (id) => myTemplatesProvider.load(id),
  onNotice: (notice) => showNotice(notice),
});
const editor = useEditor({
  content,
  templates: myTemplatesProvider,
  lockedBlocks: collaboration.locks,
});
collaboration.attach(editor);
await editor.load("tpl_123");

collaboration.undo();
await collaboration.settle(); // resolves once every batch is confirmed
```

### `useBlockActions(options)`

Higher-level convenience methods for common block operations: creating a block and inserting it in one step, duplicating an existing block (deep clone with new ID), and deleting with automatic selection cleanup.

```ts
import { useBlockActions } from "@templatical/core";

const actions = useBlockActions({
  addBlock: editor.addBlock,
  removeBlock: editor.removeBlock,
  updateBlock: editor.updateBlock,
  selectBlock: editor.selectBlock,
});

const newBlock = actions.createAndAddBlock("paragraph");
actions.duplicateBlock(existingBlock);
actions.deleteBlock(blockId);
actions.updateBlockProperty(blockId, "content", "<p>Updated</p>");
```

### `useAutoSave(options)`

Watches the editor content and calls your save callback with configurable debounce. Includes pause/resume for temporarily disabling saves (e.g., during bulk operations) and a `flush()` method for immediate saves.

```ts
import { useAutoSave } from "@templatical/core";

const autoSave = useAutoSave({
  content: editor.content,
  isDirty: () => editor.state.isDirty,
  onChange: (content) => saveToServer(content),
  debounce: 2000, // the default
  enabled: true, // boolean or () => boolean
});

autoSave.flush(); // Save immediately
autoSave.cancel(); // Cancel pending debounced save
autoSave.pause(); // Pause auto-save
autoSave.resume(); // Resume
autoSave.destroy(); // Stop watching and clean up
```

### `useConditionPreview()`

Manages preview state for display conditions in the editor. Allows toggling individual blocks on/off to simulate how conditional content looks when different conditions are met.

```ts
import { useConditionPreview } from "@templatical/core";

const preview = useConditionPreview(editor);

preview.isHidden(blockId); // Check if a block is hidden in preview
preview.toggleBlock(blockId); // Toggle a block's visibility
preview.reset(); // Reset all blocks to visible
preview.hasHiddenBlocks; // ComputedRef<boolean>
```

### `useDataSourceFetch(options)`

Handles fetching external data for custom blocks with data sources. Manages loading state and error handling for the `onFetch` callback.

```ts
import { useDataSourceFetch } from "@templatical/core";

const dataFetch = useDataSourceFetch({
  definition: computed(() => customBlockDefinition),
  block: computed(() => customBlock),
  onUpdate: (fieldValues, fetched) => {
    updateBlock(block.id, { fieldValues, dataSourceFetched: fetched });
  },
});

dataFetch.isFetching; // Ref<boolean>
dataFetch.fetchError; // Ref<boolean>
dataFetch.hasDataSource; // ComputedRef<boolean>
dataFetch.needsFetch; // ComputedRef<boolean>
await dataFetch.fetch(); // Trigger the fetch
```
