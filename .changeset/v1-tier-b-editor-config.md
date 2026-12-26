---
"@templatical/editor": major
"@templatical/types": major
---

Breaking changes:

- `locale` → `uiLocale`. Before: `init({ locale: "de" })`. After: `init({ uiLocale: "de" })`. `getLocale` / `setLocale` stay the template's content language.
- `setTheme(theme)` → `setUiTheme(uiTheme)`. Before: `editor.setTheme("dark")`. After: `editor.setUiTheme("dark")`. The `uiTheme` config key is unchanged; the `theme` config key is renamed to `themeOverrides` (see the theme-token changeset).
- `onRequestMedia` → `media.onRequest`. Before: `init({ onRequestMedia })`. After: `init({ media: { onRequest } })`. A provider is an object whose `list` is a function; `{ onRequest }` alone never mounts the library, and `onRequest` wins when both are set.
- `onRemoteChange` → `collaboration.onRemoteChange`. Before: `init({ onRemoteChange })`. After: `init({ collaboration: { onRemoteChange } })`.
- `branding`, `smallScreenNotice` and `mobileOverrides` → `chrome`. Before: `init({ branding: false, smallScreenNotice: false, mobileOverrides: false })`. After: `init({ chrome: { branding: false, smallScreenNotice: false, mobileOverrides: false } })`. Each stays on unless `false`. `header` stays separate.
- `socialIconsBaseUrl` → `render.socialIconsBaseUrl`. Before: `init({ socialIconsBaseUrl })`. After: `init({ render: { socialIconsBaseUrl } })`.
- `htmlBlockPreview` is a boolean only. Before: `init({ htmlBlockPreview: { enabled: true } })`. After: `init({ htmlBlockPreview: true })`. The `HtmlBlockPreviewConfig` type is removed; annotate with `boolean`.
- `paletteBlocks: []` shows no palette entries. Before, an empty array fell back to the full palette. After: `init({ paletteBlocks: [] })` shows none; omitting the key still shows the full palette. `paletteBlocks` is typed `PaletteEntry[]` (a block type, `"hero"` or `` `custom:${string}` ``) instead of `string[]`; an array annotated `string[]` needs the new type.
