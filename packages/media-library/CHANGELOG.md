# @templatical/media-library

## 1.1.0

### Patch Changes

- Updated dependencies [7f7dde9]
  - @templatical/types@1.1.0

## 1.0.3

### Patch Changes

- @templatical/types@1.0.3

## 1.0.2

### Patch Changes

- @templatical/types@1.0.2

## 1.0.1

### Patch Changes

- @templatical/types@1.0.1

## 1.0.0

### Major Changes

- 2edc56a: Breaking changes:

  - `init({ locale })` → `init({ uiLocale })`, the name the editor's `init({ uiLocale })` uses for the UI language.
  - `init({ theme: { primaryColor, borderRadius } })` → `init({ themeOverrides: { primary, radius } })`, typed as the new exported `MediaThemeOverrides` (`Pick<ThemeOverrides, "primary" | "radius">`). `radius` is a CSS length string such as `"8px"`, not a number of pixels; the small and large radii follow it.
  - `instance.setTheme(theme)` → `instance.setThemeOverrides(overrides)`. It replaces the overrides it set before: a key left out goes back to the stock value. A host's own inline `--tpl-user-*` properties on the container are left alone.
  - `MediaLibraryModal` prop `locale` → `uiLocale`.
  - `MediaLibraryModal` prop `uiTheme: string` → `uiTheme: "light" | "dark"`, the resolved theme. A host with an `"auto"` setting resolves it before passing it.

- 2edc56a: Breaking changes:

  - `MediaProvider.importFromUrl(url, folderId?, templateId?)` → `importFromUrl(input)`, where `input` is the new `MediaImportInput` (`{ url: string; folderId?: string | null; templateId?: string }`), exported from `@templatical/types` and `@templatical/editor`. It matches `create`, which already takes `MediaCreateInput`; `false` still hides import. The library leaves `folderId` and `templateId` out when there is no open folder or loaded template, as it does for `create`.
  - `MediaFoldersProvider.move(ids, folderId)` → `MediaFoldersProvider.moveAssets(ids, folderId)`. It stays on the folders provider, so `folders: false` still drops it.

- 2edc56a: Breaking changes:

  - Primary tokens: `--tpl-primary-light` → `--tpl-primary-subtle`, `--tpl-chrome-primary-light` → `--tpl-chrome-primary-subtle`, `--tpl-user-primary-light` → `--tpl-user-primary-subtle`, `--tpl-user-dark-primary-light` → `--tpl-user-dark-primary-subtle`. The colour is unchanged.
  - Secondary tokens: `--tpl-secondary-light` → `--tpl-secondary-subtle`, `--tpl-user-secondary-light` → `--tpl-user-secondary-subtle`, `--tpl-user-dark-secondary-light` → `--tpl-user-dark-secondary-subtle`. Secondary has no `--tpl-chrome-*` alias.
  - Success tokens: `--tpl-success-light` → `--tpl-success-subtle`, `--tpl-user-success-light` → `--tpl-user-success-subtle`, `--tpl-user-dark-success-light` → `--tpl-user-dark-success-subtle`.
  - Warning tokens: `--tpl-warning-light` → `--tpl-warning-subtle`, `--tpl-user-warning-light` → `--tpl-user-warning-subtle`, `--tpl-user-dark-warning-light` → `--tpl-user-dark-warning-subtle`.
  - Danger tokens: `--tpl-danger-light` → `--tpl-danger-subtle`, `--tpl-user-danger-light` → `--tpl-user-danger-subtle`, `--tpl-user-dark-danger-light` → `--tpl-user-dark-danger-subtle`.
  - Border tokens: `--tpl-border-light` → `--tpl-border-subtle`, `--tpl-chrome-border-light` → `--tpl-chrome-border-subtle`, `--tpl-user-border-light` → `--tpl-user-border-subtle`, `--tpl-user-dark-border-light` → `--tpl-user-dark-border-subtle`.
  - `ThemeOverrides.primaryLight` → `primarySubtle`. Before: `{ primaryLight: "…" }`. After: `{ primarySubtle: "…" }`.
  - `ThemeOverrides.secondaryLight` → `secondarySubtle`. Before: `{ secondaryLight: "…" }`. After: `{ secondarySubtle: "…" }`.
  - `ThemeOverrides.successLight` → `successSubtle`. Before: `{ successLight: "…" }`. After: `{ successSubtle: "…" }`.
  - `ThemeOverrides.warningLight` → `warningSubtle`. Before: `{ warningLight: "…" }`. After: `{ warningSubtle: "…" }`.
  - `ThemeOverrides.dangerLight` → `dangerSubtle`. Before: `{ dangerLight: "…" }`. After: `{ dangerSubtle: "…" }`.
  - `ThemeOverrides.borderLight` → `borderSubtle`. Before: `{ borderLight: "…" }`. After: `{ borderSubtle: "…" }`.
  - `theme` → `themeOverrides` on `init()`. Before: `init({ theme: { primary: "…" } })`. After: `init({ themeOverrides: { primary: "…" } })`. The `uiTheme` config key is unchanged; the instance method `setTheme` is renamed to `setUiTheme` (see the editor-config changeset).
  - Newly overridable `ThemeOverrides` keys, each a `string`: `baseSize`, `fontFamily`, `onPrimary`, `overlay`, `panelTransition`, `radius`, `radiusLg`, `radiusSm`, `ring`, `shadow`, `shadowLg`, `shadowMd`, `shadowSm`, `shadowXl`, `transition`. Before: the colour and canvas keys only. After: every non-`dark-` `--tpl-user-*` hook the editor stylesheet reads. The seven with no dark variant (`baseSize`, `fontFamily`, `radius`, `radiusSm`, `radiusLg`, `transition`, `panelTransition`) apply their base value in both modes; a `dark` value replaces it in dark mode.
  - `--tpl-user-dark-on-primary`. Before: the dark block did not redeclare `--tpl-on-primary`, so `--tpl-user-on-primary` also painted dark mode. After: `.tpl[data-tpl-theme="dark"]` sets `--tpl-on-primary: var(--tpl-user-dark-on-primary, var(--tpl-bg))`. With neither variable set, dark mode still falls back to `var(--tpl-bg)` and renders as before. A light-only `--tpl-user-on-primary` no longer affects dark mode.

### Minor Changes

- 2edc56a: Each importer exports its root input type: `TopolDesign` from `@templatical/import-topol`, `ChamaileonDocument` from `@templatical/import-chamaileon`, and `EasyEmailProDocument` and `EasyEmailProPage` from `@templatical/import-easy-email-pro`, so you can type the JSON you pass to `convert…Template`. `@templatical/media-library` exports `MediaLibraryModalProps` (the props of `MediaLibraryModal`), `MediaLimits` (the `useMediaCategories` override), `MediaTranslations` (the `useI18n` override), and `UseI18nReturn` and `UseMediaPickerReturn`. All were already part of public signatures but couldn't be imported by name.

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

## 0.67.10

### Patch Changes

- Updated dependencies [b8a2401]
  - @templatical/types@0.67.10

## 0.67.9

### Patch Changes

- @templatical/types@0.67.9

## 0.67.8

### Patch Changes

- @templatical/types@0.67.8

## 0.67.7

### Patch Changes

- @templatical/types@0.67.7

## 0.67.6

### Patch Changes

- @templatical/types@0.67.6

## 0.67.5

### Patch Changes

- @templatical/types@0.67.5

## 0.67.4

### Patch Changes

- Updated dependencies [df11f89]
  - @templatical/types@0.67.4

## 0.67.3

### Patch Changes

- @templatical/types@0.67.3

## 0.67.2

### Patch Changes

- @templatical/types@0.67.2

## 0.67.1

### Patch Changes

- @templatical/types@0.67.1

## 0.67.0

### Patch Changes

- Updated dependencies [3a409bd]
  - @templatical/types@0.67.0

## 0.66.4

### Patch Changes

- @templatical/types@0.66.4

## 0.66.3

### Patch Changes

- @templatical/types@0.66.3

## 0.66.2

### Patch Changes

- @templatical/types@0.66.2

## 0.66.1

### Patch Changes

- @templatical/types@0.66.1

## 0.66.0

### Minor Changes

- eb1f3c5: Lazily loaded editor surfaces show a loading placeholder instead of a blank state while their code downloads.

  - The AI chat and comments panels slide in as their frame (header and close button) over skeleton rows, then the panel replaces it in place.
  - The test-email, save-block, saved-blocks browser, restore-version and media library dialogs show the backdrop and an empty frame at the dialog's size after 200ms. Escape or a backdrop click closes it. The dialog then replaces it without a second opening animation.
  - The properties panel's Content, Settings and Issues tabs, the countdown toolbar and the saved-block preview show skeleton rows after 200ms.
  - A title or paragraph keeps showing its text while the rich-text editor downloads, instead of going blank on double-click. A press outside the block or Escape cancels the pending edit.
  - Hovering or focusing the button that opens a surface starts its download early: the AI and Comments header buttons, Test email, the saved-blocks rail entry and every media Browse button. Selecting a title or paragraph starts the rich-text editor's download. A version preview starts the restore dialog's, and a pick session the save dialog's.

  `MediaLibraryModal` emits a new `ready` event once its locale's strings have loaded; from then on it renders whenever `visible` is true. Its new `skipEntrance` prop skips the panel's scale-in, for a host that showed its own loading frame first.

### Patch Changes

- @templatical/types@0.66.0

## 0.65.3

### Patch Changes

- @templatical/types@0.65.3

## 0.65.2

### Patch Changes

- Updated dependencies [cb6c212]
  - @templatical/types@0.65.2

## 0.65.1

### Patch Changes

- @templatical/types@0.65.1

## 0.65.0

### Patch Changes

- Updated dependencies [d59a757]
- Updated dependencies [c43b9f9]
  - @templatical/types@0.65.0

## 0.64.2

### Patch Changes

- @templatical/types@0.64.2

## 0.64.1

### Patch Changes

- 6155e8a: Fix `@templatical/media-library` defects found in a full review of the package (the editor embeds its media picker):

  - An upload batch stores every file in the folder and template selected when it started, even if you navigate away or the template changes while it waits; batches dropped while one runs are queued and run in order with their own progress; a finished upload appears in the list only while its folder is still shown; and nothing runs after the library is closed.
  - Standalone `init()` / `unmount()`: an instance's own `unmount()` tears down only that instance, and `unmount()` while `init()` is still loading cancels it, so the library doesn't mount after teardown.
  - Every button declares `type="button"`, so the library's buttons no longer submit a `<form>` the host mounted it in.
  - Enter or Space on a focused button inside a grid row, the edit dialog or the import dialog activates that button instead of the row's or dialog's shortcut.
  - The grid loads the next page when the end of the list stays visible after a short page. A failed page is retried when the end of the list scrolls out and back in, never in a loop.
  - The edit dialog recovers from a failed save instead of staying stuck, and after a file is replaced the submitted crop becomes the baseline, so a crop changed during the save is still sent on retry. A max size changed or cleared during that save makes the retry export again.
  - The replace dialog can't be closed while a replacement is running.

- Updated dependencies [a9a0166]
- Updated dependencies [7f72b89]
  - @templatical/types@0.64.1

## 0.64.0

### Minor Changes

- c81a556: Breaking changes:

  - In `@templatical/quality`, the `message` of `structure.duplicate-block-id` in `getStructureMessages`/`StructureMessageMap` and `deliverability.low-text` in `getDeliverabilityMessages`/`DeliverabilityMessageMap` changes from `string` to `PluralString`. Read the text through `formatStructureMessage(locale, ruleId, params)` or `formatDeliverabilityMessage(locale, ruleId, params)`, which return strings, or pass the entry to `plural()` from `@templatical/types`.

  `init({ locale })` accepts `pl`, `ro`, `ru` and `tr` (Polish, Romanian, Russian, Turkish), which fell back to English before. The editor, the media library and `@templatical/quality`'s issue messages and vague-text dictionaries ship all four. The new translations are machine-drafted and reviewed; native-speaker corrections are welcome.

  Counted strings in every locale follow that language's plural rules. The selection bar reads "1 block selected" / "2 blocks selected" instead of "2 block(s) selected", media usage reads "Used in 2 templates", French shows "0 réponse" for a thread with no replies, and German shows "vor 1 Tag".

  `@templatical/types` exports `PluralString` (`{ one, few?, many?, other }`) and `plural(entry, count, locale, params?)`, which picks a form with `Intl.PluralRules` and falls back to `other`.

### Patch Changes

- Updated dependencies [c81a556]
- Updated dependencies [842268a]
  - @templatical/types@0.64.0

## 0.63.5

### Patch Changes

- Updated dependencies [eb57dad]
- Updated dependencies [a0d6940]
  - @templatical/types@0.63.5

## 0.63.4

### Patch Changes

- @templatical/types@0.63.4

## 0.63.3

### Patch Changes

- @templatical/types@0.63.3

## 0.63.2

### Patch Changes

- Updated dependencies [f658642]
  - @templatical/types@0.63.2

## 0.63.1

### Patch Changes

- Updated dependencies [5bc6b4a]
  - @templatical/types@0.63.1

## 0.63.0

### Patch Changes

- Updated dependencies [08a36b4]
  - @templatical/types@0.63.0

## 0.62.2

### Patch Changes

- @templatical/types@0.62.2

## 0.62.1

### Patch Changes

- @templatical/types@0.62.1

## 0.62.0

### Minor Changes

- d21fbfb: All packages are now MIT-licensed. `@templatical/editor`, `@templatical/core` and `@templatical/media-library` move from FSL-1.1-MIT to MIT; earlier releases keep their FSL-1.1-MIT terms, which convert to MIT two years after each release.

### Patch Changes

- 451aa06: Remove the unreleased Templatical Cloud integration. The SDK is configured through `init()` alone: every storage feature is a provider you pass to it (`templates`, `comments`, `versionHistory`, `savedBlocks`, `media`, `testEmail`, `render`, `ai`, `collaboration`). This drops `initCloud()`, `getSupportedCloudLocales()`, the `@templatical/core/cloud` subpath and the Cloud wire types in `@templatical/types`, and `pusher-js` is no longer a peer dependency.
- Updated dependencies [451aa06]
  - @templatical/types@0.62.0

## 0.61.0

### Patch Changes

- @templatical/types@0.61.0

## 0.60.4

### Patch Changes

- @templatical/types@0.60.4

## 0.60.3

### Patch Changes

- @templatical/types@0.60.3

## 0.60.2

### Patch Changes

- @templatical/types@0.60.2

## 0.60.1

### Patch Changes

- Updated dependencies [314646d]
- Updated dependencies [314646d]
  - @templatical/types@0.60.1

## 0.60.0

### Patch Changes

- Updated dependencies [6f5fbb7]
- Updated dependencies [6f5fbb7]
- Updated dependencies [6f5fbb7]
  - @templatical/types@0.60.0

## 0.59.2

### Patch Changes

- Updated dependencies [0a6f8eb]
  - @templatical/types@0.59.2

## 0.59.1

### Patch Changes

- Updated dependencies [f1ef192]
  - @templatical/types@0.59.1

## 0.59.0

### Patch Changes

- Updated dependencies [4c545b1]
  - @templatical/types@0.59.0

## 0.58.0

### Patch Changes

- @templatical/types@0.58.0

## 0.57.2

### Patch Changes

- Updated dependencies [27eb4be]
  - @templatical/types@0.57.2

## 0.57.1

### Patch Changes

- Updated dependencies [36bc74f]
- Updated dependencies [c05e2a8]
  - @templatical/types@0.57.1

## 0.57.0

### Minor Changes

- 3e1b6a3: Add Danish editor and media library translations and localized recipient-facing content defaults.

### Patch Changes

- Updated dependencies [ad58b8e]
- Updated dependencies [0bdfeac]
- Updated dependencies [0511bb6]
- Updated dependencies [a2f3ed8]
  - @templatical/types@0.57.0

## 0.56.1

### Patch Changes

- @templatical/types@0.56.1

## 0.56.0

### Patch Changes

- Updated dependencies [5744da5]
- Updated dependencies [f9de817]
- Updated dependencies [2466654]
- Updated dependencies [be84dd0]
  - @templatical/types@0.56.0

## 0.55.0

### Patch Changes

- Updated dependencies [200ab00]
- Updated dependencies [9151730]
- Updated dependencies [e784e63]
  - @templatical/types@0.55.0

## 0.54.2

### Patch Changes

- Updated dependencies [a72fbd8]
  - @templatical/types@0.54.2

## 0.54.1

### Patch Changes

- @templatical/types@0.54.1

## 0.54.0

### Patch Changes

- @templatical/types@0.54.0

## 0.53.0

### Patch Changes

- Updated dependencies [cef9348]
  - @templatical/types@0.53.0

## 0.52.1

### Patch Changes

- Updated dependencies [2da7d6a]
  - @templatical/types@0.52.1

## 0.52.0

### Patch Changes

- Updated dependencies [9881028]
- Updated dependencies [72d142d]
  - @templatical/types@0.52.0

## 0.51.1

### Patch Changes

- @templatical/types@0.51.1

## 0.51.0

### Patch Changes

- @templatical/types@0.51.0

## 0.50.0

### Patch Changes

- Updated dependencies [61518b7]
- Updated dependencies [3af9072]
  - @templatical/types@0.50.0

## 0.49.0

### Patch Changes

- Updated dependencies [588b367]
  - @templatical/types@0.49.0

## 0.48.0

### Patch Changes

- 585c5ac: The standalone media library (`init()` and `MediaLibraryModal`) now renders as designed on host pages without a CSS reset. A reset such as Tailwind's preflight hid all of this. Inside the editor, the media library already rendered correctly.

  - **Grid and list:** file captions picked up browser margins. Grid cards were 15% taller and list rows 45% taller.
  - **Footer:** selecting a file grew the footer by 40px, taking that height from the file grid.
  - **Dialogs:** the delete, import and replace dialogs grew 40px wider than their size limit, and their titles and text picked up browser margins. The crop dialog's header was 28px taller.
  - **Folders:** folder names used the browser's 13.33px button font, the folder list scrolled sideways, and the expand chevron was squeezed to a sliver.
  - **Upload area and header:** 32px and 13px taller.
  - **Frame:** the library was 2px wider and taller than its container, so its right and bottom borders fell outside it.

  The library's stylesheet now carries the editor's reset, scoped to the media library, so it never touches the host page.

  `import '@templatical/media-library/style.css'` now resolves. The export pointed at a file the build never wrote, so npm installs had no way to load the stylesheet.

- Updated dependencies [10ca348]
- Updated dependencies [d329c13]
- Updated dependencies [d6641bc]
  - @templatical/types@0.48.0

## 0.47.0

### Patch Changes

- Updated dependencies [fb6c024]
- Updated dependencies [f8018d8]
- Updated dependencies [2797f5e]
- Updated dependencies [7afcadf]
- Updated dependencies [4d0870d]
  - @templatical/types@0.47.0

## 0.46.0

### Patch Changes

- Updated dependencies [9d97f4d]
- Updated dependencies [c395ecf]
- Updated dependencies [f24888a]
  - @templatical/types@0.46.0

## 0.45.0

### Patch Changes

- Updated dependencies [347c2b0]
  - @templatical/types@0.45.0

## 0.44.3

### Patch Changes

- @templatical/types@0.44.3

## 0.44.2

### Patch Changes

- @templatical/types@0.44.2

## 0.44.1

### Patch Changes

- @templatical/types@0.44.1

## 0.44.0

### Patch Changes

- Updated dependencies [841cb38]
  - @templatical/types@0.44.0

## 0.43.3

### Patch Changes

- @templatical/types@0.43.3

## 0.43.2

### Patch Changes

- cc55dce: Fix the media library's Edit dialog replacing the image with an 80% crop when only the alt text or filename changed (#834). The crop box now starts on the whole image, and Save sends a new file only after the crop moves or a max width or height shrinks the image.

  Other fixes on the same path:

  - A failed replace no longer saves the metadata anyway. Save keeps the dialog open and shows an error when the provider rejects the replace or the update, or when the edited image cannot be encoded. A retry after a replace that succeeded sends only the metadata.
  - The cropper is hidden when the provider has no `replace`, and for GIFs, whose animation a crop would flatten to one frame.
  - The upload zone's hint lists the categories and size cap from the provider's `mimeTypes` and `maxFileSize`, instead of a fixed "max 10MB".
  - Files the upload zone rejects for type or size are named under it, instead of disappearing.
  - The Replace dialog no longer promises that every reference updates, which is false for a provider that gives the new file a new URL.
  - File sizes on cards, in the preview panel and on the storage ring share one format: `2 KB`, `1.5 MB`, `3 GB`. Sizes past 1 GB no longer read as thousands of MB.
  - `useMediaLibrary().updateFile()` resolves to `true` on success and `false` when the update failed or the provider has none.

- @templatical/types@0.43.2

## 0.43.1

### Patch Changes

- @templatical/types@0.43.1

## 0.43.0

### Patch Changes

- Updated dependencies [be4ac17]
  - @templatical/types@0.43.0

## 0.42.1

### Patch Changes

- @templatical/types@0.42.1

## 0.42.0

### Patch Changes

- Updated dependencies [5758c24]
- Updated dependencies [cb82f7e]
  - @templatical/types@0.42.0

## 0.41.0

### Minor Changes

- 88fdfe4: Add Japanese editor and media library translations and localized recipient-facing content defaults.

### Patch Changes

- @templatical/types@0.41.0

## 0.40.0

### Patch Changes

- Updated dependencies [b7ff7d9]
  - @templatical/types@0.40.0

## 0.39.4

### Patch Changes

- 14531d2: Seed the edit dialog's filename and alt when it mounts already visible, so Save no longer no-ops on first open.
- @templatical/types@0.39.4

## 0.39.3

### Patch Changes

- @templatical/types@0.39.3

## 0.39.2

### Patch Changes

- a87e523: Match the editor's dialog contract, `--tpl-user-*` tokens, and button recipes in the media library. Signal Amber keeps the documented contrast exception (`--tpl-on-primary` on `--tpl-primary`). Overlay backdrops no longer redeclare `.tpl` when they inherit the editor popover root.
- @templatical/types@0.39.2

## 0.39.1

### Patch Changes

- @templatical/types@0.39.1

## 0.39.0

### Patch Changes

- Updated dependencies [a2b4cde]
  - @templatical/types@0.39.0

## 0.38.0

### Patch Changes

- Updated dependencies [67cd83d]
  - @templatical/types@0.38.0

## 0.37.0

### Patch Changes

- @templatical/types@0.37.0

## 0.36.0

### Minor Changes

- d8e38e4: Bring-your-own media library. Cloud is the adapter; `onRequestMedia` remains a UI override.

  The editor compiles the Browse modal into a lazy chunk of `@templatical/editor` — `init({ media })` and Cloud's store no longer need `@templatical/media-library` installed, and that install no longer pulls Vue into an editor consumer. The media-library package remains for standalone `init()` / `MediaLibraryModal` in a host Vue app (`vue` peer; `tailwindcss` is build-time only).

  The editor's image picker (Browse, drop, crop, folders, search) is now backed by a `MediaProvider` you implement — a CMS gallery, a DAM, or the bundled `createLocalStorageMediaProvider()`. Templatical Cloud is one adapter behind the same contract (`createCloudMediaProvider` from `@templatical/core/cloud`). `initCloud({ media })` omitted uses Cloud's store, `false` turns it off, an events-only object keeps Cloud plus your handlers, and a full provider is yours and not plan-gated.

  `onRequestMedia` stays as the UI override for a host widget (Bynder, Cloudinary, a modal of your own). It wins over `media` when both are set.

  Cloud HTTP is camelCase throughout: media, comments, version history, plan JWT (`aiGeneration`, `savedModules`, `testEmail`, `expiresAt`, `projectId`, `appKey`, …), collab/MCP operations (`addBlock`, `blockId`, `client-blockLocked`), websocket auth params, and AI request/response keys (`conversationId`, `currentContent`, `mergeTags`, `createdAt`).

  Origin: [#700](https://github.com/templatical/sdk/issues/700).

### Patch Changes

- Updated dependencies [d8e38e4]
  - @templatical/types@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [703193a]
  - @templatical/types@0.35.0
  - @templatical/core@0.35.0

## 0.34.3

### Patch Changes

- @templatical/core@0.34.3
  - @templatical/types@0.34.3

## 0.34.2

### Patch Changes

- @templatical/core@0.34.2
  - @templatical/types@0.34.2

## 0.34.1

### Patch Changes

- @templatical/core@0.34.1
  - @templatical/types@0.34.1

## 0.34.0

### Patch Changes

- @templatical/core@0.34.0
  - @templatical/types@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [d76c343]
  - @templatical/types@0.33.0
  - @templatical/core@0.33.0

## 0.32.0

### Minor Changes

- 2ef4f27: Localize the text new blocks start with, and stop the editor's locale being
  ignored by everything `Intl` formats.

  **New blocks carry localized placeholder text** (#673). A Button dragged into a
  German editor read "Click Here", a Paragraph "Enter your text here", and a Title
  "Enter your title". Which locale a default follows depends on who the text is
  for:

  - **Author-facing prompts** — Title, Paragraph and Button text — follow
    `init({ locale })`. They exist to be overwritten, so they match the interface
    around them.
  - **Recipient-facing text** — the video `alt`, and the countdown's unit labels
    and expired message — follows the template's own `settings.locale`, because it
    ships in the delivered email. A German-speaking author building an English
    campaign does not get German countdown labels.

  `blockDefaults` wins over both, and the merge is deep, so overriding
  `button.backgroundColor` keeps the translated label. With no locale configured
  the defaults are byte-identical to the factory values, so nothing changes for
  consumers who never set one.

  **A fresh template declares the editor's language.** `init({ locale: 'de' })`
  now seeds `settings.locale`, so a new template stops rendering
  `<mjml lang="en">` over German copy — an accessibility defect in the delivered
  email, not just the editor. A consumer's own `templateDefaults.locale` still
  wins, and a malformed tag is ignored rather than emitted into a `lang`
  attribute. Applies only when no `content` is supplied; supplied content owns the
  language it declares.

  **Absolute dates follow the editor's locale, not the browser's.** Version
  history entries, saved-block tooltips, the template write-time line, and the
  media library's date captions were formatted by `toLocaleString()` with no
  locale, so they read in the browser's language beside fully translated chrome.
  A malformed `locale` falls back instead of throwing.

  **The canvas declares the content language.** Every block-rendering surface now
  carries `settings.locale` as a `lang` attribute, so the browser's spellchecker
  and hyphenation judge the copy by the rules of the language it is written in
  rather than the host page's.

  **An unusable `locale` now warns.** `init({ locale: 'gr' })` fell back to
  English in silence, so a typo looked exactly like the option being ignored. It
  warns once and lists the locales that would have worked, matching what
  `paletteBlocks` and `colors` already do. The cloud chunk still falls back
  quietly — it ships fewer locales on purpose.

  `useBlockActions`' `blockDefaults` option also accepts a getter
  (`BlockDefaults | (() => BlockDefaults)`), re-read on each insert so a
  mid-session change to the content language reaches the next block. Passing a
  plain object behaves as before.

### Patch Changes

- Updated dependencies [2ef4f27]
  - @templatical/core@0.32.0
  - @templatical/types@0.32.0

## 0.31.0

### Patch Changes

- @templatical/core@0.31.0
  - @templatical/types@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [39c7c1e]
- Updated dependencies [e2790cc]
  - @templatical/types@0.30.0
  - @templatical/core@0.30.0

## 0.29.1

### Patch Changes

- @templatical/core@0.29.1
  - @templatical/types@0.29.1

## 0.29.0

### Patch Changes

- Updated dependencies [09f6136]
  - @templatical/types@0.29.0
  - @templatical/core@0.29.0

## 0.28.1

### Patch Changes

- @templatical/core@0.28.1
  - @templatical/types@0.28.1

## 0.28.0

### Patch Changes

- Updated dependencies [2cacdbc]
  - @templatical/types@0.28.0
  - @templatical/core@0.28.0

## 0.27.6

### Patch Changes

- de2d670: Dialogs no longer get clipped when the host page traps fixed positioning

  Reported on #575 as tall dialogs being cut off with no way to scroll to the buttons. The dialogs were already capped and internally scrollable — the cap was measuring the wrong box.

  `TplModal`'s backdrop is `fixed; inset: 0`, which covers the viewport only while nothing traps it. Any ancestor with `transform`, `filter`, `backdrop-filter`, `perspective`, `will-change: transform`, `contain: paint`, `container-type`, or a running transform animation becomes the containing block for fixed descendants, and the editor is a component mounted inside someone else's markup. When one of those sits above it, `inset: 0` resolves to that ancestor's box while a `vh` cap on the panel still resolves to the viewport. Measured in a 420px-tall host inside a 720px viewport: a 648px panel (90vh) clipped ~113px at the top and the bottom by the host's `overflow: hidden`, with the panel's own `overflow-y: visible` leaving no scrollbar to reach Send.

  Every panel now caps against the backdrop instead — `max-h-[90%]` / `max-h-[80%]`, the same proportions the `vh` values expressed, so an untrapped editor looks exactly as it did. Percentages need an unbroken chain of definite heights, so the bare wrapper `TplModal` put between the backdrop and the panel now spans the backdrop's height; it stays shrink-to-fit horizontally, which is what keeps shrink-to-fit dialogs (the collapsed test-email form) from inflating to their `max-w-*`. The gutter moved from each panel's `mx-4` onto the backdrop's padding, so it also acts as a floor when the host box is small enough for a percentage gutter to vanish.

  Applies to the test-email dialog, the save-block and saved-blocks-browser dialogs, the merge-tag and logic-tag pickers, the restore-version dialog, and the Cloud save gate. The two `100vw`/`92vw` width caps went the same way for the same reason. `RestoreVersionDialog` was uncapped entirely and now scrolls rather than clipping.

  `@templatical/media-library` had the same mismatch in all four of its modals — the library itself, and the edit / replace / import-URL dialogs — and it matters there for the same reason: `MediaLibraryModal` teleports into the editor's `popoverTarget`, so it lands inside a consumer's markup too. `MediaReplaceModal` and `MediaImportUrlModal` were uncapped entirely and now scroll. Separately, `MediaLibraryModal`'s overlay had no centring at all — a 900x650 panel as a plain block child of `fixed; inset: 0`, so it rendered pinned to the viewport's top-left corner. It is now centred, which is also what makes its percentage cap resolve.

  The rule is locked structurally by `overlay-height-scope.test.ts` (editor) and `overlay-height-scope-audit.test.ts` (media library), and behaviourally by `modal-height-clamp.spec.ts`, which arms a real fixed-position trap and asserts the panel and its Send button stay inside it.

- @templatical/types@0.27.6
  - @templatical/core@0.27.6

## 0.27.5

### Patch Changes

- @templatical/core@0.27.5
  - @templatical/types@0.27.5

## 0.27.4

### Patch Changes

- @templatical/core@0.27.4
  - @templatical/types@0.27.4

## 0.27.3

### Patch Changes

- @templatical/core@0.27.3
  - @templatical/types@0.27.3

## 0.27.2

### Patch Changes

- @templatical/core@0.27.2
  - @templatical/types@0.27.2

## 0.27.1

### Patch Changes

- 18f6b38: Fix: the media library could not mount at all on 0.27.0 — in either mount mode.

  0.27.0 moved `authManager` / `projectId` / `planConfig` to props and had `MediaLibraryModal` re-provide the plan config under `PLAN_CONFIG_KEY` for its descendants, while `useMediaCategories()` was given a named throw for the no-provider case. Both host shells then called `useMediaCategories()` with no argument — and **a component never sees its own `provide`**, because Vue resolves `inject` against the _parent_ chain. So the new throw fired in the very components that supplied the value:

  ```
  [Templatical] useMediaCategories() needs a plan config in scope.
  Render it under <MediaLibraryModal> (pass its `planConfig` prop) …
  ```

  This hit the editor path (`initCloud()`) **and** the standalone SDK, which had worked before 0.27.0 — its `useMediaCategories()` previously injected the bare string `"planConfig"` that `standalone/MediaLibrary.vue` provided. `useMediaCategories(planConfigOverride?)` now takes the value explicitly, which both shells pass; descendants inject exactly as before.

  Two further key-identity faults in the same file are fixed with it, both invisible until the modal could mount:

  - **Translations.** `useI18n()` injected the bare string `"translations"`, which never resolves the `Symbol` `@templatical/editor` provides under the same name — so a host-mounted modal got `undefined` and threw on its first of 28 `t.mediaLibrary.*` reads. Strings now cross the package boundary as a **`locale` prop** on `MediaLibraryModal`, which loads its own translations and provides them under a `Symbol`; `useI18n()` falls back to bundled English rather than asserting non-null.
  - **Dark mode.** Four components injected the bare string `"tplUiTheme"`, so `data-tpl-theme` was always `undefined` and the library rendered light inside a dark editor. `MediaLibraryModal` takes a `uiTheme` prop and provides it for the three sub-modals, which teleport out of its DOM.

  `initCloud()` consumers get all of this by upgrading — `CloudPanels` forwards `locale` and the resolved UI theme automatically.

  ### Breaking — only if you mount `MediaLibraryModal` yourself

  Both new props are optional, so nothing is required. Pass them to get the behaviour the editor gets:

  ```vue
  <MediaLibraryModal
    :visible="open"
    :locale="locale"
    :ui-theme="resolvedTheme"
    :auth-manager="authManager"
    :project-id="authManager.projectId"
    :plan-config="planConfig"
    @select="onSelect"
    @close="open = false"
  />
  ```

  Omit `locale` and it loads English; omit `uiTheme` and no `data-tpl-theme` is stamped. If you called `useMediaCategories()` from a component that _also_ provides `PLAN_CONFIG_KEY`, pass your value: `useMediaCategories(planConfig)`.

  The regression escaped because no test or e2e had ever mounted either shell — the standalone suite mocks Vue's `createApp` wholesale, and the plan-config audit exercised the composable through an app-level `provide`, the one topology where self-injection works. Both shells are now mounted in tests, and the package's injection audit bans _any_ bare-string `inject` rather than an enumerated list of names.

- Updated dependencies [18f6b38]
  - @templatical/types@0.27.1
  - @templatical/core@0.27.1

## 0.27.0

### Minor Changes

- d256b41: **The `initCloud()` collapse — heavily breaking.** `initCloud()` is now a thin adapter-wiring wrapper over `init()`: it authenticates, fetches the plan, builds Cloud's providers, and delegates. One `Editor.vue`, one `useEditor`, one header. Read every bullet below — `minor` is the breaking channel on a 0.x line, and it still under-states this.

  **`TemplaticalCloudEditor` is now `TemplaticalEditor`.** The two entry points return the same type, which is the proof the unification worked. Three cloud-only members went with it:

  - `create(content)` → `create({ name?, content? })`, matching `init()`.
  - `setThemeOverrides(overrides)` — **removed.** `config.theme` is applied at init on both entry points, and the entitlement that gated changing it later is gone.
  - `sendTestEmail(recipient)` — **removed.** The shared test-email dialog is the supported path.

  **`initCloud()` rejects on a failed bootstrap** instead of mounting an editor that shows an error overlay. Auth, the health check and the plan fetch now run _before_ the mount, so a session that cannot authenticate never produces an editor. Handle it like any other rejected promise. A session that dies _later_ — a token refresh that cannot renew — still surfaces as an overlay. The 30s "initialization timed out" rejection is gone with the post-mount readiness handshake.

  **Eleven of the sixteen `PlanFeatures` are deleted.** An entitlement is legitimate only when it meters a resource Cloud itself buys; a gate on editor capability that OSS gives away free is either backwards or inert. Removed: `custom_fonts`, `theme_customization`, `custom_blocks`, `auto_save`, `pluggable_media`, `media_folders`, `import_from_url`, `white_label`, `html_block`, `export_mjml`, `headless_sdk`. Surviving: `ai_generation`, `collaboration`, `commenting`, `saved_modules`, `test_email`, plus all four limits (`max_templates` + `template_count`, `storage_limit_bytes`, `max_file_size_mb`, `media_categories`), including the header's usage readout. Behavioural consequences: custom fonts, custom blocks and `theme` are applied on every plan; media folders and URL import render on every plan; `onRequestMedia` needs only to be configured; and Cloud's renderer no longer drops custom faces from the export payload.

  **Removed APIs**

  - `@templatical/core/cloud` no longer exports `useEditor` / `UseEditorOptions` / `UseEditorReturn`. There is one editor core, exported from `@templatical/core`. The Cloud core's last member over it, `savedBlockIds`, was always a comments dependency and now reaches `CommentsSidebar` through `capabilities.comments.isBlockSaved`.
  - `@templatical/types` no longer exports `EditorState`; the surviving definition is exported from `@templatical/core`.
  - `resolveExportFonts(fonts, allowCustomFonts)` → `resolveExportFonts(fonts)`.
  - `createCloudRenderProvider({ …, canUseCustomFonts })` → the option is gone.
  - `useFonts()` no longer returns `customFontsEnabled` / `setCustomFontsEnabled`, and `resolveRenderFonts` no longer reads them.
  - `useMediaLibraryUI({ …, canUseMediaFolders })` → the option is gone.
  - The duplicated `header.save` / `saving` / `saved` / `unsaved` / `saveFailed` keys are removed from the cloud i18n chunk; the OSS chunk's copies are the only ones. `header.templatesUsed` stays cloud-only.

  **Internal deletions** (not public API, listed because they were large): `cloud/CloudEditor.vue`, `cloud/components/CloudHeader.vue`, `cloud/composables/useCloudInitialization.ts`, `cloud/composables/useCloudLifecycle.ts` and `core/src/cloud/editor.ts`. Their content is `EditorHeader.vue` (one shared header, with three slots for Cloud's controls), `cloud/createCloudRuntime.ts` (bootstrap + adapters) and Cloud's decorated templates provider, which is where the websocket-connect-on-load choreography belongs.

  **New on `initCloud()`:** `onDirtyChange` and `unsavedChangesGuard`, the two keys `init()` already had. The `beforeunload` guard is on by default, so a Cloud session can no longer lose work on tab close; pass `unsavedChangesGuard: false` to own that prompt yourself.

  **Fixed along the way:** the OSS editor's drag ghost showed an English "Drop here" whatever the locale, and `init({ fonts: { defaultFont } })` never seeded a blank template's body font — both were wired only on the deleted Cloud side.

  **Preserved deliberately:** Cloud's lint save-gate. `TemplatesProvider` saves now route through an optional `SaveGate`, so the shared header's Save, `Cmd`+`S`, autosave and the version-restore confirmation all still honour the server's `accessibility.blockOnError` policy — autosave by skipping silently rather than raising a prompt on a debounce timer.

- d256b41: Fix: Cloud's media library was non-functional inside the editor.

  `MediaLibraryModal` reached for its host's state by injection under bare **string** keys — `inject("authManager")`, `inject("projectId")`, `inject("planConfig")`, all non-null-asserted — while `@templatical/editor` provides `Symbol("authManager")` and had no key at all for the other two. Vue matches injection keys by identity, so a string never resolves a Symbol: opening the media library through `initCloud()` received `undefined` for all three and nothing worked. Only the editor path was affected; the standalone media SDK (`init()` from `@templatical/media-library`) provided them correctly and is unchanged in behaviour.

  The three values now travel as **props**, so `@templatical/editor`'s typecheck fails if a binding is dropped rather than the browser silently breaking again.

  ### Breaking — only if you mount `MediaLibraryModal` yourself

  If you render `MediaLibraryModal` in your own Vue app, pass the three as props instead of providing them:

  ```vue
  <MediaLibraryModal
    :visible="open"
    :auth-manager="authManager"
    :project-id="authManager.projectId"
    :plan-config="planConfig"
    @select="onSelect"
    @close="open = false"
  />
  ```

  `planConfig` is a `UsePlanConfigReturn` (from `usePlanConfig(authManager)` in `@templatical/core/cloud`) — the same shape the modal read before. The modal re-provides it internally for the descendants that call `useMediaCategories`, so nothing below it changes.

  `useMediaCategories()` now throws a named error when no plan config is in scope, instead of failing several frames later on `undefined.config`.

### Patch Changes

- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
- Updated dependencies [d256b41]
  - @templatical/types@0.27.0
  - @templatical/core@0.27.0

## 0.26.3

### Patch Changes

- @templatical/core@0.26.3
  - @templatical/types@0.26.3

## 0.26.2

### Patch Changes

- Updated dependencies [4b976a8]
  - @templatical/types@0.26.2
  - @templatical/core@0.26.2

## 0.26.1

### Patch Changes

- Updated dependencies [a95274c]
  - @templatical/types@0.26.1
  - @templatical/core@0.26.1

## 0.26.0

### Patch Changes

- Updated dependencies [753262e]
  - @templatical/types@0.26.0
  - @templatical/core@0.26.0

## 0.25.2

### Patch Changes

- Updated dependencies [cff9e99]
  - @templatical/core@0.25.2
  - @templatical/types@0.25.2

## 0.25.1

### Patch Changes

- @templatical/types@0.25.1
- @templatical/core@0.25.1

## 0.25.0

### Patch Changes

- Updated dependencies [7c24a7c]
  - @templatical/types@0.25.0
  - @templatical/core@0.25.0

## 0.24.1

### Patch Changes

- @templatical/types@0.24.1
- @templatical/core@0.24.1

## 0.24.0

### Patch Changes

- Updated dependencies [c9b9eea]
  - @templatical/types@0.24.0
  - @templatical/core@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies [7d51750]
  - @templatical/types@0.23.0
  - @templatical/core@0.23.0

## 0.22.0

### Patch Changes

- @templatical/types@0.22.0
- @templatical/core@0.22.0

## 0.21.2

### Patch Changes

- Updated dependencies [635eb7e]
  - @templatical/types@0.21.2
  - @templatical/core@0.21.2

## 0.21.1

### Patch Changes

- @templatical/types@0.21.1
- @templatical/core@0.21.1

## 0.21.0

### Patch Changes

- Updated dependencies [fc545c2]
  - @templatical/types@0.21.0
  - @templatical/core@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [90f088e]
  - @templatical/types@0.20.0
  - @templatical/core@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [ef6deec]
- Updated dependencies [b8fbca0]
  - @templatical/types@0.19.0
  - @templatical/core@0.19.0

## 0.18.0

### Patch Changes

- @templatical/types@0.18.0
- @templatical/core@0.18.0

## 0.17.1

### Patch Changes

- @templatical/types@0.17.1
- @templatical/core@0.17.1

## 0.17.0

### Patch Changes

- @templatical/types@0.17.0
- @templatical/core@0.17.0

## 0.16.5

### Patch Changes

- @templatical/types@0.16.5
- @templatical/core@0.16.5

## 0.16.4

### Patch Changes

- Updated dependencies [1801876]
  - @templatical/types@0.16.4
  - @templatical/core@0.16.4

## 0.16.3

### Patch Changes

- @templatical/types@0.16.3
- @templatical/core@0.16.3

## 0.16.2

### Patch Changes

- @templatical/types@0.16.2
- @templatical/core@0.16.2

## 0.16.1

### Patch Changes

- @templatical/types@0.16.1
- @templatical/core@0.16.1

## 0.16.0

### Minor Changes

- 2805049: Add Spanish translations for the editor and media library.
- b8fe370: Add Catalan translations for the editor and media library.

### Patch Changes

- 3a42ea8: Fix `es` (Spanish) and `ca` (Catalan) translations not loading in the media library. The locale loader now auto-discovers every locale file via `import.meta.glob` (matching the editor) instead of a hardcoded supported-locales list that omitted them, so both languages resolve correctly instead of falling back to English.
- Updated dependencies [e5156a5]
- Updated dependencies [d35d36e]
  - @templatical/types@0.16.0
  - @templatical/core@0.16.0

## 0.15.1

### Patch Changes

- 88c44ae: Fix: editor primary buttons no longer render with a transparent background in bundled/CDN builds (#357)

  `@templatical/media-library`'s shared `.tpl` form-element reset authored its button reset as a bare `.tpl button { background: none; border: none }` (specificity 0,1,1). Because `@templatical/editor` bundles these styles and shares the `.tpl` scope class, that reset out-specified the editor's single-class button utilities such as `.tpl:bg-[var(--tpl-primary)]` (0,1,0) — rendering the Insert/Update Link dialog's primary action button with a transparent background (invisible on light backgrounds) and stripping button borders. It surfaced in the CDN bundle and in any app that bundles the editor from source (e.g. the deployed playground); the npm `dist` was unaffected because it externalizes media-library. The reset is now `:where(.tpl) button` (specificity 0,0,1), matching the editor's own reset, so per-button utilities always win.

- 88c44ae: Fix: media-library form controls size with `border-box` and show a keyboard focus ring

  This package's shared `.tpl` form-element reset diverged from the editor's in two ways. It omitted `box-sizing: border-box`, so — with Tailwind preflight disabled — a padded `tpl:w-full` input resolved to `width: 100%` + horizontal padding and could overflow its parent (the issue #115 class of bug). It also set `outline: none` unconditionally on every `.tpl button`, removing the keyboard focus ring entirely (an accessibility regression). The reset now matches the editor's: `box-sizing: border-box` on the form-control group, and `outline: none` scoped to `:where(.tpl) button:focus-visible` (plus input/select/textarea) paired with the existing `--tpl-ring` box-shadow so keyboard focus stays visible.
  - @templatical/types@0.15.1
  - @templatical/core@0.15.1

## 0.15.0

### Patch Changes

- Updated dependencies [7afeacb]
  - @templatical/types@0.15.0
  - @templatical/core@0.15.0

## 0.14.0

### Patch Changes

- Updated dependencies [a476576]
- Updated dependencies [710c9be]
- Updated dependencies [718d781]
  - @templatical/core@0.14.0
  - @templatical/types@0.14.0

## 0.13.0

### Minor Changes

- 7ad4adc: Add drag-and-drop image upload (#229). Drag an image file from your computer onto an image block (empty or filled to replace), the sidebar image field, or a custom block's image field to set it — the editor forwards the dropped `File` to your `onRequestMedia` handler via the new optional `MediaRequestContext.files`, exactly like the Browse Media path (upload it and return the URL). In Cloud editors the dropped file is uploaded to your media library automatically. A file dropped anywhere else on the editor is ignored instead of navigating the browser away.

### Patch Changes

- @templatical/types@0.13.0
- @templatical/core@0.13.0

## 0.12.1

### Patch Changes

- @templatical/types@0.12.1
- @templatical/core@0.12.1

## 0.12.0

### Patch Changes

- Updated dependencies [7b76e46]
- Updated dependencies [67f44fb]
- Updated dependencies [a209073]
  - @templatical/types@0.12.0
  - @templatical/core@0.12.0

## 0.11.1

### Patch Changes

- @templatical/types@0.11.1
- @templatical/core@0.11.1

## 0.11.0

### Patch Changes

- @templatical/types@0.11.0
- @templatical/core@0.11.0

## 0.10.4

### Patch Changes

- @templatical/types@0.10.4
- @templatical/core@0.10.4

## 0.10.3

### Patch Changes

- e5908e8: Make the editor and standalone media library independent of the host page's `html { font-size }` (#209).

  The UI's length scale (spacing, font sizes, border radii) is now anchored to a new `--tpl-user-base-size` token that defaults to a fixed `16px`, instead of `rem`. A `rem` always resolves against the document root — even inside the editor's shadow root — so a consumer design system that set e.g. `html { font-size: 8px }` previously shrank the entire editor. It no longer does.

  Consumers on a normal 16px root see identical sizing. To scale the whole UI, set `--tpl-user-base-size` on the editor container (or any ancestor): a px value to enlarge/compact (`18px`, `14px`), or a `rem` value such as `2rem` to deliberately track a custom root font-size. Email content on the canvas is unaffected — it uses the pixel sizes stored on each block.
  - @templatical/types@0.10.3
  - @templatical/core@0.10.3

## 0.10.2

### Patch Changes

- Updated dependencies [5676cb3]
  - @templatical/types@0.10.2
  - @templatical/core@0.10.2

## 0.10.1

### Patch Changes

- c7eb7ae: Fix a batch of correctness and data-loss bugs found during an audit

  Each fix ships with a regression test that fails without the change.
  - **`@templatical/editor` — rich-text URL sanitizer XSS bypass.** `isSafeUrl`
    only `.trim()`-ed the value before scheme matching, so payloads with embedded
    tab/newline/CR or leading control characters (e.g. `java\tscript:…`,
    `\x01javascript:…`) matched no scheme and were treated as safe, yet re-formed a
    live `javascript:` URL once rendered. The value is now normalized the way the
    WHATWG URL parser does (strip ASCII tab/LF/CR anywhere, strip leading
    C0-control/space) before the scheme check.
  - **`@templatical/core` (cloud) — `moveBlock` data loss.** The cloud editor
    spliced a block out of its parent before resolving the destination, so an
    invalid/stale `targetSectionId`, a non-section target, or an out-of-range
    `columnIndex` (all reachable via remote MCP/collaboration `move_block`
    payloads) dropped the block irrecoverably. It now resolves and validates the
    target before mutating the source, mirroring the OSS editor.
  - **`@templatical/core` (cloud) — collaboration broadcast positioning.** The
    `addBlock` broadcast wrapper dropped the 4th `index` argument, so duplicating a
    block or inserting a saved module at a position appended it to the end and
    desynced collaborators. The wrapper now forwards `index` and includes it in the
    broadcast payload.
  - **`@templatical/editor` — table cell edits clobbered in shadow DOM.** The
    `v-cell-content` guard compared `el.ownerDocument.activeElement`, which returns
    the shadow host (never the inner `<td>`) in the default shadow-DOM mount, so a
    concurrent external `update_block` overwrote in-progress keystrokes. It now
    resolves the focused element via `el.getRootNode().activeElement`.
  - **`@templatical/renderer` — display conditions dropped on nested blocks.**
    Blocks inside a section column never received their `{% if %}`/`{% endif %}`
    display-condition guards, so conditional content in a multi-column layout
    rendered unconditionally for every recipient. Display-condition wrapping is now
    applied to nested blocks too.
  - **`@templatical/editor` — snapshot restore failure left wrong content.** When a
    snapshot restore failed, the editor was left showing the previewed snapshot as
    the live document with the banner gone and the backup discarded. The content is
    now rolled back to the pre-preview state on failure, and the restore is no
    longer an unhandled promise rejection.
  - **`@templatical/media-library` — crop resize aspect-ratio distortion.**
    `resizeCanvas` injected a spurious factor when `maxWidth` was set but only
    `maxHeight` clamped, squishing the image horizontally and disagreeing with the
    on-screen preview. It now scales width by `maxHeight / targetHeight`.
  - **`@templatical/import-html` — wrapper-div content reordering.** Loose content
    appearing before a table inside a wrapping `<div>`/`<center>`/`<main>` was
    emitted after the table-derived sections, reordering the document. Pending loose
    content is now flushed before each nested table.
  - **`@templatical/import-html` — paragraph alignment dropped.** A container's
    `text-align` was lost when the inner `<p>` carried a non-style attribute
    (`class`/`id`/`dir`/…). Alignment is now applied with an attribute-tolerant
    matcher that merges into any existing `style`.
  - **`@templatical/import-beefree` — single-column row background dropped.** A
    single-column row's background color was discarded because only multi-column
    rows were wrapped in a section. Single-column rows with a non-transparent
    background are now wrapped in a one-column section carrying the background.

- Updated dependencies [c7eb7ae]
- Updated dependencies [2ed1b80]
  - @templatical/core@0.10.1
  - @templatical/types@0.10.1

## 0.10.0

### Patch Changes

- Updated dependencies [2d9779b]
- Updated dependencies [ac9eab8]
- Updated dependencies [5d961a3]
- Updated dependencies [4309923]
- Updated dependencies [af913bb]
- Updated dependencies [72e1e58]
  - @templatical/types@0.10.0
  - @templatical/core@0.10.0

## 0.9.1

### Patch Changes

- @templatical/types@0.9.1
- @templatical/core@0.9.1

## 0.9.0

### Patch Changes

- Updated dependencies [4dfe37e]
  - @templatical/types@0.9.0
  - @templatical/core@0.9.0

## 0.8.5

### Patch Changes

- 674571b: Harden HTML/regex hot paths against polynomial-ReDoS and incomplete-sanitization classes flagged by GitHub code scanning. All changes preserve existing public APIs.
  - `@templatical/types`: rewrite `resolveHtmlMergeTagLabels` / `resolveHtmlLogicMergeTagLabels` from a `<span[^>]*…[^>]*>` regex to a single-pass linear scanner. Adversarial inputs that used to take O(n²) now complete in O(n).
  - `@templatical/renderer`: same linear-scanner rewrite for `convertMergeTagsToValues`. Paragraph stripper changed `[^>]*` → `[^<>]*` so it fails fast on `<p<p<p…`-style inputs.
  - `@templatical/quality`: linear-time HTML-comment stripper in `hasNestedAnchors`. An unterminated `<!--` now drops the rest of the input rather than leaving the literal `<!--` behind (closes the incomplete-sanitization gap). The `link.javascript-protocol` rule now also flags `data:` and `vbscript:` URLs — both can encode executable script and were previously only flagged as the lower-severity `link.unsupported-protocol`. Rule ID unchanged; message gained a `{protocol}` placeholder. Severity overrides set against `link.javascript-protocol` continue to apply.
  - `@templatical/import-unlayer` / `@templatical/import-beefree`: replace `<p[^>]*>([\s\S]*?)</p>` paragraph-wrap regex with a linear scanner. Button-label sanitizer now drops unterminated `<script` fragments instead of leaving them in the imported JSON. `parsePxValue` collapses two whitespace quantifiers around an optional `px` so trailing whitespace can't trigger backtracking.
  - CI: every job in `.github/workflows/ci.yml` now runs under a least-privilege `permissions: contents: read` token. Closes the missing-workflow-permissions alerts.
  - Playground Cloudflare Worker: `generateId` switched from `bytes[i] % 62` (biased — indices 0..7 were ~25% more likely than 8..61) to rejection sampling for a uniform distribution over the alphabet.

  Regression coverage added: 13 new tests assert linear-time behavior on 10k–50k-char adversarial inputs (bounded at 500ms), plus correctness tests for the new dangerous-protocol coverage, nested-span rewriting, and button-label sanitization edge cases.

- Updated dependencies [674571b]
  - @templatical/types@0.8.5
  - @templatical/core@0.8.5

## 0.8.4

### Patch Changes

- @templatical/types@0.8.4
- @templatical/core@0.8.4

## 0.8.3

### Patch Changes

- @templatical/types@0.8.3
- @templatical/core@0.8.3

## 0.8.2

### Patch Changes

- @templatical/types@0.8.2
- @templatical/core@0.8.2

## 0.8.1

### Patch Changes

- @templatical/types@0.8.1
- @templatical/core@0.8.1

## 0.8.0

### Patch Changes

- @templatical/types@0.8.0
- @templatical/core@0.8.0

## 0.7.3

### Patch Changes

- Updated dependencies [507c5be]
  - @templatical/core@0.7.3
  - @templatical/types@0.7.3

## 0.7.2

### Patch Changes

- Updated dependencies [5d1b0c5]
  - @templatical/core@0.7.2
  - @templatical/types@0.7.2

## 0.7.1

### Patch Changes

- @templatical/types@0.7.1
- @templatical/core@0.7.1

## 0.7.0

### Patch Changes

- @templatical/types@0.7.0
- @templatical/core@0.7.0

## 0.6.7

### Patch Changes

- 2afaea1: Simplify locale resolution in `@templatical/editor` and `@templatical/media-library` and align behavior between the two. Both packages now share the same canonicalization step (trim, treat `_` as `-`, lowercase) so locales like `pt_BR` are accepted alongside `pt-BR`. The editor's exact-then-base fallback logic is deduplicated behind a single helper used by `resolveLocale`, `isLocaleSupported`, and `isCloudLocaleSupported`. `@templatical/editor` now re-exports `getSupportedLocales`, `getSupportedCloudLocales`, `isLocaleSupported`, `isCloudLocaleSupported`, and `getBaseLocale` from its public entry point so consumers can drive their own locale pickers without reaching into the i18n subpath. No behavior change for any existing locale input; this is purely cleanup and a small API surface addition.
  - @templatical/types@0.6.7
  - @templatical/core@0.6.7

## 0.6.6

### Patch Changes

- @templatical/types@0.6.6
- @templatical/core@0.6.6

## 0.6.5

### Patch Changes

- @templatical/types@0.6.5
- @templatical/core@0.6.5

## 0.6.4

### Patch Changes

- @templatical/types@0.6.4
- @templatical/core@0.6.4

## 0.6.3

### Patch Changes

- @templatical/types@0.6.3
- @templatical/core@0.6.3

## 0.6.2

### Patch Changes

- Updated dependencies [de4b0a3]
  - @templatical/core@0.6.2
  - @templatical/types@0.6.2

## 0.6.1

### Patch Changes

- @templatical/types@0.6.1
- @templatical/core@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [55002de]
  - @templatical/types@1.0.0
  - @templatical/core@1.0.0

## 0.5.1

### Patch Changes

- @templatical/types@0.5.1
- @templatical/core@0.5.1

## 0.5.0

### Patch Changes

- @templatical/types@1.0.0
- @templatical/core@1.0.0

## 0.4.0

### Minor Changes

- f5a94ab: Add new `@templatical/import-unlayer` package that converts Unlayer design JSON (the output of `editor.saveDesign(...)`) into Templatical's `TemplateContent` shape. Mirrors `@templatical/import-beefree`: maps `text`, `heading`, `image`, `button`, `divider`, `html`, `menu`, `social`, `video`; reports `timer` as html-fallback and `form` as skipped; flattens 4+ column rows; surfaces a per-content conversion report. MIT-licensed.

  The Unlayer migration guide (`/guide/migration-from-unlayer` and `/de/guide/migration-from-unlayer`) is rewritten around the importer. The playground replaces the BeeFree-only chooser button with a single "Import existing template" modal that exposes BeeFree and Unlayer as tabs. README, license FAQ, security policy, and contributing guide reflect the new package; cloud headless API reference adds the matching `templates/import/from-unlayer` route row.

### Patch Changes

- Updated dependencies [f5a94ab]
  - @templatical/types@1.0.0
  - @templatical/core@1.0.0

## 0.3.2

### Patch Changes

- @templatical/types@0.3.2
- @templatical/core@0.3.2

## 0.3.1

### Patch Changes

- @templatical/types@0.3.1
- @templatical/core@0.3.1

## 0.3.0

### Minor Changes

- d65bb0f: Merge tag autocomplete in rich text editors. Typing the syntax opener (e.g. `{{` for Liquid/Handlebars, `*|` for Mailchimp, `%%=` for AMPscript) inside a paragraph or title block surfaces a popup of matching merge tags. Selecting an item (mouse click, `Enter`, or `Tab`) inserts the tag as a styled node — same form as the toolbar picker.

  **`@templatical/types`**
  - New `getSyntaxTriggerChar(syntax)` helper that maps a `SyntaxPreset` to its trigger string (`"{{"`, `"*|"`, `"%%="`) or `null` for custom regex syntaxes.
  - `MergeTagsConfig` gains optional `autocomplete?: boolean` (default `true`). Set to `false` to disable the popup while keeping the toolbar picker available.

  **`@templatical/editor`**
  - New `MergeTagSuggestion` TipTap extension built on `@tiptap/suggestion`. Filters tags case-insensitively against `label` and `value`, capped at 10 results.
  - New `MergeTagSuggestionList.vue` popup component — keyboard navigable (`↑`/`↓`/`Enter`/`Tab`/`Esc`), ARIA combobox-compliant (`role="combobox"` + `aria-haspopup`/`aria-expanded`/`aria-controls`/`aria-activedescendant` on the contenteditable; `role="listbox"` + `role="option"` + stable per-option ids on the popup).
  - Wired into `ParagraphEditor.vue` and `TitleEditor.vue`. Autocomplete activates only when `tags` is non-empty AND `syntax` matches a built-in preset.
  - Popup mounts at the theme root (outside the Canvas's `filter`-induced containing block) so dark-mode positioning stays correct. Viewport-flip logic places the popup above the caret when there's not enough room below; constrained to `max-h: 50vh` with internal scrolling.
  - New i18n key `mergeTag.suggestionEmpty` (en + de).

  **Behavior**
  - Trigger fires regardless of preceding character (no whitespace requirement) — `.{{` opens the popup just like ` {{`.
  - Custom-regex syntaxes silently disable autocomplete since the trigger string can't be inferred.

  **Cloud editor**
  - Inherited transitively — `CloudEditor.vue` uses the same `ParagraphBlock`/`TitleBlock` components, so autocomplete works there as well with no extra wiring.

### Patch Changes

- Updated dependencies [d65bb0f]
  - @templatical/types@1.0.0
  - @templatical/core@1.0.0

## 0.2.1

### Patch Changes

- e526711: Fix a batch of bugs uncovered by a targeted audit:
  - **`@templatical/core` `useAutoSave`**: a save scheduled inside the debounce window no longer fires after `enabled` flips to `false` or `pause()` is called. The setTimeout callback now re-checks both gates.
  - **`@templatical/media-library` `init()`**: two rapid `init()` calls no longer orphan the first-mounted Vue app. The "unmount existing" guard moved after the awaits so the second call observes the first instance.
  - **`@templatical/core` `useEditor.moveBlock`**: passing an invalid `targetSectionId` no longer deletes the block. The target section is resolved before the source is mutated, so an invalid target is now a clean no-op.
  - **`@templatical/core` `useEditor` lock checks**: `addBlock` and `moveBlock` now respect `isBlockLocked` for the target section / moved block, matching the existing checks on `updateBlock` and `removeBlock`.
  - **`@templatical/editor` keyboard shortcuts**: `Cmd/Ctrl+S` now triggers save when Caps Lock is on. The handler matches `e.key.toLowerCase() === "s"` to mirror the `z` (undo/redo) handler.
  - **`@templatical/editor` `init()` and `initCloud()`**: same race fix as the media-library one — concurrent calls no longer orphan the first-mounted editor app.
  - **`@templatical/types` `resolveSyntax`**: passing an unknown preset name now falls back to `liquid` instead of returning `undefined` and crashing downstream callers.
  - **`@templatical/editor` `useFonts`**: a custom font that fails to load is now registered for cleanup, so its `<link>` tag is removed on editor unmount instead of leaking in `<head>`.
  - **`@templatical/core` `useHistoryInterceptor`**: history snapshots are no longer recorded for no-op mutations (e.g. updating a peer-locked block), preventing the undo button from becoming a silent no-op.
  - **`@templatical/editor` `useRichTextEditor`**: unmounting the host component while TipTap extensions are still loading no longer leaks a TipTap editor instance. A `destroyed` guard short-circuits and disposes any editor created across the await boundary.
  - **`@templatical/media-library` `useMediaLibrary.loadItems` / `loadMore`**: a stale `browseMedia` response from a previous folder no longer overwrites the current view. Each request carries a monotonic token and only the latest response commits to state.
  - **`@templatical/types` `isMergeTagValue`**: handlebars logic tags such as `{{#if x}}` and `{{/if}}` are no longer misclassified as value merge tags by the liberal handlebars value regex.

- Updated dependencies [e526711]
  - @templatical/types@0.2.1
  - @templatical/core@0.2.1

## 0.2.0

### Minor Changes

- 058dfff: This release bundles three changes: an OSS/Cloud locale split, a fix for missing custom blocks in MJML/JSON exports, and a fix for incorrect background-color attributes on inner MJML elements.

  ## OSS/Cloud locale split

  Split `@templatical/editor` translations into OSS and cloud chunks so external locale contributions only need to cover the open-source surface.

  **Editor i18n changes**
  - Added `packages/editor/src/i18n/locales/cloud/{en,de}.ts` containing strings used only by `initCloud()` features: AI chat / rewrite / menu, comments, collaboration, scoring, snapshots, plan limits (`header.*`), test email, saved modules, design reference, cloud loading/error overlays. These groups were removed from the OSS `locales/{en,de}.ts`.
  - New exports from `@templatical/editor`: `loadCloudTranslations(locale)`, `getSupportedCloudLocales()`, `isCloudLocaleSupported(locale)`, type `CloudTranslations`.
  - New injection key `CLOUD_TRANSLATIONS_KEY` and composables `useCloudI18n()` (returns `CloudTranslations | null` for shared components that conditionally render cloud UI) / `useCloudI18nStrict()` (throws if not provided, for cloud-only components).
  - `initCloud()` now loads OSS + cloud translation chunks in parallel and provides both. `init()` (OSS) loads only the OSS chunk — the cloud strings are tree-shaken from the OSS bundle.
  - Supported-locale lists are auto-derived via `import.meta.glob`. OSS and cloud locales are tracked separately, so an OSS-only contributor adding `locales/fr.ts` without `locales/cloud/fr.ts` ships a French OSS UI while the cloud chunk gracefully falls back to English at runtime.

  **Locale parity enforcement**
  - Type-driven: every non-`en` locale file is now annotated `: typeof en` so missing/extra/mistyped keys fail `pnpm run typecheck`.
  - Runtime: `tests/i18n.test.ts` discovers locale files via `import.meta.glob` and asserts nested-key parity plus per-key `{placeholder}` parity. OSS parity is hard-required; cloud parity is skip-if-absent (only enforced for cloud locales that exist on disk). Same pattern applied to `@templatical/media-library`.

  **Migration notes for embedders**
  - No public API removals. `Translations`, `useI18n()`, `loadTranslations()`, `getSupportedLocales()`, `isLocaleSupported()`, `TRANSLATIONS_KEY` keep their previous names and behavior — they just refer to the OSS surface now.
  - If you imported cloud-only string paths through `Translations` (e.g. `t.aiChat.title`), switch to `useCloudI18n()` / `useCloudI18nStrict()`. Within `initCloud()` the cloud strings are still available; they are no longer present on the OSS `Translations` type.
  - Existing locale overrides passed to `init()` / `initCloud()` continue to work. Cloud overrides are not yet a supported public input — only locale strings are.

  ## Custom blocks now appear in MJML/JSON exports

  Custom blocks were missing from MJML/JSON exports because their rendered HTML was never persisted from the editor's UI ref into the export pipeline. The fix moves custom-block resolution into the renderer itself as an explicit contract.

  **Renderer**
  - `renderToMjml(content, options?)` is now **async** (`Promise<string>`). Custom blocks may need async resolution.
  - New `RenderOptions.renderCustomBlock?: (block: CustomBlock) => Promise<string>` option. The renderer walks the tree, awaits all custom-block resolutions in parallel, then runs the existing sync render pass.
  - If no callback is provided, the renderer falls back to `block.renderedHtml` (if present) and otherwise omits the custom block from output.

  **Editor**
  - `editor.toMjml()` is now `Promise<string>` (was sync), always present (was optional). Wires the editor's internal block registry into the renderer's `renderCustomBlock` callback automatically.
  - If `@templatical/renderer` is not installed, `toMjml()` throws a clear error — the renderer remains an optional peer dependency.
  - New method `editor.renderCustomBlock(block): Promise<string>` for headless callers that want to drive the renderer directly while reusing the editor's registry.
  - The Cloud editor does **not** expose `toMjml()` — the cloud backend handles MJML conversion server-side with additional processing (signed image URLs, asset rewriting). Use the OSS `init()` if you want client-side export.

  **Migration**
  - Add `await` everywhere you call `editor.toMjml()` or `renderToMjml(content)`.
  - Drop any optional-chain (`editor.toMjml?.()`) — the method is always defined now.
  - Headless / Node.js consumers calling `renderToMjml` directly with custom blocks should pass a `renderCustomBlock` resolver (e.g. a Liquid engine running against `block.fieldValues`) — see the renderer README for the full pattern.

  ## MJML inner-element background colors now render correctly

  Inner MJML elements (`mj-text`, `mj-image`, `mj-table`, `mj-navbar`, `mj-video`) only support `container-background-color` per the MJML spec; passing `background-color` was silently dropped by MJML compilers, leaving the rendered email's `<td>` wrapper without a background. The renderer now emits the correct attribute. `mj-section` and `mj-button` continue to use the native `background-color` attribute they natively support.

  The rule is centralized in a new `bgAttr(color, "container" | "native")` helper so future renderers can't regress, and round-trip MJML→HTML compile tests (`tests/mjml-bg-roundtrip.test.ts`) catch the silent-drop class of bug.

### Patch Changes

- Updated dependencies [058dfff]
  - @templatical/types@0.2.0
  - @templatical/core@0.2.0

## 0.1.2

### Patch Changes

- @templatical/types@0.1.2
- @templatical/core@0.1.2

## 0.1.1

### Patch Changes

- Updated dependencies [bdb338b]
  - @templatical/core@0.1.1
  - @templatical/types@0.1.1

## 0.1.0

### Patch Changes

- @templatical/types@0.1.0
- @templatical/core@0.1.0

## 0.0.6

### Patch Changes

- @templatical/types@0.0.6
- @templatical/core@0.0.6

## 0.0.5

### Patch Changes

- @templatical/types@0.0.5
- @templatical/core@0.0.5

## 0.0.4

### Patch Changes

- 6f234f4: Fix CDN version of Editor + Style and animation fixes
  - @templatical/types@0.0.4
  - @templatical/core@0.0.4

## 0.0.3

### Patch Changes

- ce3297e: Test coverage and Media Library CDN build
  - @templatical/types@0.0.3
  - @templatical/core@0.0.3

## 0.0.2

### Patch Changes

- c1de323: Countdown block for cloud editor
- Updated dependencies [c1de323]
  - @templatical/core@0.0.2
  - @templatical/types@0.0.2
