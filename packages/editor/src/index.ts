// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- ambient-module declaration must be loaded for cross-package typecheck (workspace path alias resolves to source)
/// <reference path="./virtual-modules.d.ts" />
import { createApp, h, ref, type App, type Ref } from "vue";
import type {
  AiProvider,
  Block,
  BlockDefaults,
  CollaborationProvider,
  ColorsConfig,
  CountdownProvider,
  CommentsProvider,
  CustomBlock,
  CustomBlockDefinition,
  DisplayConditionsConfig,
  EditorUser,
  FontsConfig,
  LogicTagsConfig,
  MediaProvider,
  MediaRequestOptions,
  MergeTag,
  MergeTagsConfig,
  RenderProvider,
  SavedBlocksProvider,
  TestEmailProvider,
  TranslationProvider,
  Template,
  TemplateContent,
  TemplateDefaults,
  TemplateSettingsConfig,
  TemplatesProvider,
  ThemeOverrides,
  VersionHistoryProvider,
  UiTheme,
  ResolvePreview,
} from "@templatical/types";
import {
  defaultLocaleOf,
  isLocaleTag,
  SdkError,
  createDefaultTemplateContent,
  safeClone,
  validateLayout,
} from "@templatical/types";
import {
  assertCollaborationLocks,
  assertNoSlotInContent,
  assertNoWrapperInContent,
} from "@templatical/types/internal";
import { resolveTemplateDefaults } from "./utils/resolveTemplateDefaults";

import Editor from "./Editor.vue";
import type { ResolveImageUrl } from "./composables/useImageUrlResolver";
import {
  getSupportedLocales,
  isLocaleSupported,
  loadTranslations,
} from "./i18n";
import { logger } from "./utils/logger";
import { useFonts, type UseFontsReturn } from "./composables";
import { stripStylesheetImports } from "./utils/stripStylesheetImports";
import { toMjmlForInstance } from "./utils/toMjml";
import {
  normalizeBlockForConfig,
  normalizeContentForConfig,
} from "./utils/normalizeMergeTagMarkup";
import {
  buildRenderPayload,
  createRenderMethods,
  resolveRenderFonts,
  type RenderMethods,
} from "./utils/renderProvider";
import type { PaletteEntry } from "./utils/resolvePaletteBlocks";
// Compiled-CSS-as-string for shadow root adoption. The `virtual:editor-css`
// module is owned by `scripts/inline-style-css-plugin.ts` — at build time it
// captures every emitted CSS asset (Tailwind utilities + every `.vue` SFC
// `<style>` block + `styles/index.css` rules) and replaces this import's
// runtime value with the full library CSS string. In dev/test the plugin
// returns `styles/index.css` source as a fallback.
//
// Separate concern from the side-effecting `import "./styles/index.css"` in
// `Editor.vue`, which injects styles into `document.head` for light-DOM mode and
// survives untouched.
//
// `ownedStyleRoots` tells the dev style mirror which `document.head` styles are
// the editor's when a host app compiles it from source (see
// `attachDevStyleMirror`).
//
// Ambient declaration for `virtual:editor-css` lives in `virtual-modules.d.ts`
// referenced at the top of this file via triple-slash so it's visible to any
// consumer typechecking through the workspace path alias.
import editorStylesInline, { ownedStyleRoots } from "virtual:editor-css";

// ---------------------------------------------------------------------------
// OSS config + return types
// ---------------------------------------------------------------------------

export interface TemplaticalEditorConfig {
  /**
   * Enabled template languages. Versions are added by the author.
   * `languageNames` labels tags exactly as written; a missing or blank label keeps the default name.
   */
  localization?: {
    locales: string[];
    doNotTranslate?: string[];
    languageNames?: Record<string, string>;
  };
  /** Translation backend for enabled language versions. */
  translation?: TranslationProvider;
  onLocaleChange?: (locale: string) => void;
  /**
   * Where to mount the editor — a CSS selector or an `HTMLElement`.
   *
   * Layout caveat: do NOT apply `transform`, `filter`, `perspective`, or
   * `will-change` to an ancestor of this element. Each establishes a CSS
   * containing block for `position: fixed`, which offsets the editor's
   * floating UI (color pickers, rich-text toolbars) and its drag ghost away
   * from their anchor — even when the transform's computed value is `none`
   * (an active/animated transform still promotes the element). For a
   * scroll/entrance effect on a wrapper, animate `opacity` instead of
   * `transform`.
   */
  container: string | HTMLElement;
  content?: TemplateContent;

  /**
   * Embedder-owned email shell, applied as an overlay at preview and at
   * `toMjml()` / `toHtml()`. Never written into `getContent()`, save, history,
   * or the editing canvas.
   *
   * A Templatical JSON document with exactly one `slot` — top-level (header /
   * footer / mat) or inside a layout `wrapper` (the card around author
   * sections). Build it with `createSlotBlock()` / `createWrapperBlock()`.
   *
   * See the [Layout](https://docs.templatical.com/guide/layout) guide.
   */
  layout?: TemplateContent;

  /**
   * Whether the section toolbar offers Add wrapper. Defaults to on
   * (`!== false`). Set `false` to hide the control, including where a
   * wrapper is legal (sibling-slot layout, or no layout).
   *
   * Presentation only: hiding never strips `section.wrapper` from content
   * and does not refuse `updateBlock`. A section that already has a wrapper
   * still shows the panel so it can be turned off.
   *
   * Independent of {@link layout}. A sibling-slot layout still wants the
   * control; hiding is this flag, not inferred from a layout being set.
   */
  sectionWrapper?: boolean;

  /**
   * Mount the editor inside a Shadow DOM (open mode) for CSS isolation
   * from the host page. Defaults to `true` — host stylesheets cannot
   * cascade past the shadow boundary into editor elements (`p`, `a`,
   * `input`, etc.), and editor utility classes never collide with host
   * class names.
   *
   * Set to `false` to mount in light DOM. Opt out when:
   *  - Your host integration uses `document.querySelector` to reach
   *    editor internals (with shadow DOM, use `container.shadowRoot
   *    .querySelector(...)` instead).
   *  - You need to support Safari 15.4–16.3, which lacks the
   *    `adoptedStyleSheets` API the shadow path relies on. Both modes
   *    need Chrome/Edge 97+ and Firefox 104+ for the default editor.
   *
   * Light-mode consumers should keep this set to `false` explicitly so
   * future SDK changes don't silently flip the default again.
   *
   * @default true
   */
  shadowDom?: boolean;

  onChange?: (content: TemplateContent) => void;
  onError?: (error: Error) => void;

  /**
   * Called whenever the editor's unsaved-changes state flips — `true` on the
   * first edit after a save, `false` once a save completes.
   *
   * Works with or without a `templates` provider, because the editor's own
   * `beforeunload` guard cannot cover SPA route changes: an embedded editor's
   * consumer has to guard their router themselves, and this is what they guard
   * it with.
   */
  onDirtyChange?: (isDirty: boolean) => void;

  /**
   * Storage backend for **the template itself** — the save/load lifecycle around
   * whatever is on the canvas.
   *
   * The editor owns the header's name field, save button and save-status
   * indicator, the Cmd+S shortcut, autosave and the unsaved-changes guard; you
   * own persistence. Three methods:
   *
   * ```ts
   * const editor = await init({
   *   container,
   *   templates: {
   *     load: (id) => fetch(`/api/templates/${id}`).then((r) => r.json()),
   *     create: (input) =>
   *       fetch("/api/templates", {
   *         method: "POST",
   *         headers: { "Content-Type": "application/json" },
   *         body: JSON.stringify(input),
   *       }).then((r) => r.json()),
   *     save: (id, patch) =>
   *       fetch(`/api/templates/${id}`, {
   *         method: "PATCH",
   *         headers: { "Content-Type": "application/json" },
   *         body: JSON.stringify(patch),
   *       }).then((r) => r.json()),
   *   },
   * });
   *
   * await editor.load("tpl_123");
   * ```
   *
   * Autosave (`templates.autoSave`), the unsaved-changes guard
   * (`templates.unsavedChangesGuard`) and the header's inline name field
   * (`templates.nameField`) are configured on this same object — grouped here
   * because none of the three mean anything without somewhere to save to.
   *
   * **Omitted by default.** With no provider the feature is entirely off — no
   * name field, no save button, no status indicator — and `create()` / `load()` /
   * `save()` reject with an explanatory error. Persist the content yourself from
   * `onChange` instead; Cmd+S then flushes that notification immediately rather
   * than waiting out the debounce.
   *
   * Opening a template is deliberately imperative: there is no `templateId`
   * config key and no in-editor template browser, because choosing which
   * template to open belongs to your application.
   */
  templates?: TemplatesProvider;

  /**
   * Rendering backend — how the template becomes MJML, and how MJML becomes the
   * HTML you send.
   *
   * Separate from `templates` on purpose: saving and rendering run at different
   * frequencies (autosave would compile MJML on every debounce tick) and fail in
   * different ways. Every method is optional, and `editor.toMjml()` /
   * `editor.toHtml()` resolve each one independently:
   *
   * | Call | Order |
   * |---|---|
   * | `toMjml()` | `render.toMjml` → the bundled `@templatical/renderer` → throw |
   * | `toHtml()` | `render.toHtml` → `toMjml()`'s result + `render.compileMjml` → throw |
   *
   * **Omitted by default**, in which case `toMjml()` renders locally and
   * `toHtml()` rejects — the SDK deliberately bundles no MJML compiler, so there
   * is no local HTML path. One endpoint is enough to close that gap:
   *
   * ```ts
   * init({
   *   container,
   *   render: {
   *     compileMjml: (mjml) =>
   *       fetch("/api/mjml", { method: "POST", body: mjml }).then((r) => r.text()),
   *   },
   * });
   * ```
   *
   * Provider methods receive a **render-complete** payload: custom blocks already
   * resolved to `renderedHtml`, and the editor's effective fonts. Both are things
   * a backend cannot reconstruct from the template JSON alone.
   */
  render?: RenderProvider;

  /**
   * Storage backend for the template's **version history** — the past states a
   * user can browse, preview and restore.
   *
   * The editor owns the header's history control, the preview banner and the
   * restore flow; you own the storage. `list` and `getContent` are the operations;
   * `create` and `restore` can each be turned off by passing `false` instead of
   * a function.
   *
   * ```ts
   * init({
   *   container,
   *   versionHistory: {
   *     list: (templateId) =>
   *       fetch(`/api/templates/${templateId}/versions`).then((r) => r.json()),
   *     getContent: (templateId, versionId) =>
   *       fetch(`/api/templates/${templateId}/versions/${versionId}`)
   *         .then((r) => r.json())
   *         .then((v) => v.content),
   *     create: false,
   *     restore: (templateId, versionId) =>
   *       fetch(`/api/templates/${templateId}/versions/${versionId}/restore`, {
   *         method: "POST",
   *       }).then((r) => r.json()),
   *   },
   * });
   * ```
   *
   * **Omitted by default** — the control does not render and none of its UI is
   * downloaded. It also stays hidden until a template is loaded, since a version
   * belongs to a template id.
   *
   * **The editor never records a version by itself.** Whichever
   * `TemplatesProvider.save` you supply decides whether a save also records one,
   * so throttling and retention stay with the side that pays for the storage.
   */
  versionHistory?: VersionHistoryProvider;

  /**
   * How long the editor waits after the last edit before it fires `onChange`
   * and, when `templates.autoSave` is on, saves.
   *
   * One timer drives both, so they cannot drift apart. Set it with no templates
   * provider to pace `onChange` alone.
   *
   * @default 2000
   */
  changeDebounce?: number;

  /**
   * Storage backend for the **media library** — the picker behind Browse on
   * image fields, video thumbnails, and custom-block image fields.
   *
   * The editor owns the modal, grid, crop and insertion; you own persistence.
   * `list` is required; every other method is `false | fn`. All mutations
   * `false` is a read-only library: browse, search and pick still work.
   *
   * Implement the methods of `MediaProvider` against your own API, or use
   * the bundled browser-local provider for demos and prototypes:
   *
   * ```ts
   * import { init, createLocalStorageMediaProvider } from "@templatical/editor";
   *
   * init({ container, media: createLocalStorageMediaProvider() });
   * ```
   *
   * **Omitted by default.** Image fields stay URL-only.
   *
   * `media` is either a {@link MediaProvider} (`list` is a function — the
   * library, uploads, folders) or `{ onRequest }` (a host widget). The editor
   * tells them apart by `typeof media.list === "function"`. `onRequest` wins
   * over the provider whenever it is set.
   */
  media?: MediaProvider | MediaRequestOptions;

  /**
   * Resolves the template for preview surfaces — typically evaluating logic
   * tags (`{% if %}` … `{% endif %}`) against real data on your backend.
   *
   * Called with `trigger: "open"` when a preview opens, `"recipient"` when the
   * test-email recipient changes, `"locale"` when the template language changes,
   * and `"refresh"` when the user clicks Refresh preview or calls
   * `refreshPreview()`. Recipient changes debounce; refresh runs immediately.
   * `surface` is `"preview"` for preview mode and `"test-email"` for the
   * test-email dialog; tell them apart by it, not by `recipient`, which the
   * dialog omits while its recipient field is empty.
   * Display-only: the result never reaches `getContent()`, a send or
   * an export. Rejecting is safe — the preview falls back to the unresolved
   * template and says so.
   *
   * Supersedes `MergeTag.sample` when configured: real data beats example data,
   * so the Sample/Label switch stops rendering.
   */
  resolvePreview?: ResolvePreview;

  /**
   * Display-only resolver for image `src` values. The canvas calls this to
   * obtain a preview URL for a src the user entered; the content model (and
   * `toMjml()` output) always keeps the canonical value. Return `null` — or
   * the input value — to use the src as-is.
   *
   * Use this when templates reference images by a value that isn't directly
   * displayable, e.g. plain file names resolved to ephemeral `blob:` URLs
   * from local storage:
   *
   * ```ts
   * resolveImageUrl: async (src) => {
   *   const file = await fileStore.lookup(src);
   *   return file ? URL.createObjectURL(file) : null;
   * }
   * ```
   *
   * The resolver is called once per committed src value (typing in the src
   * input is debounced, so partial values never reach it) and results are
   * cached per src for the editor's lifetime — including failures, which
   * fall back to displaying the src verbatim. Note the caching applies to
   * transient failures too: a src that failed to resolve stays unresolved
   * until the editor is re-initialized (a re-resolve hook may be added
   * later). Applies to image srcs, design-time placeholder previews, explicit
   * video thumbnails, and section and wrapper background images;
   * auto-derived provider thumbnails (YouTube/Vimeo) are already real URLs and
   * are never resolved, and a background image whose URL holds a merge tag is
   * neither resolved nor painted.
   */
  resolveImageUrl?: ResolveImageUrl;

  mergeTags?: MergeTagsConfig;
  /**
   * Standalone logic tags — control-flow tokens (`{% else %}`) and open/close
   * pairs (`{% if %}` … `{% endif %}`) inserted from a dedicated "Insert logic"
   * button. Separate from `mergeTags`; typed/pasted logic is highlighted
   * regardless of this config.
   */
  logicTags?: LogicTagsConfig;
  displayConditions?: DisplayConditionsConfig;
  customBlocks?: CustomBlockDefinition[];

  /**
   * Allowlist + order for the block palette. When non-empty, only the listed
   * block types appear in the sidebar palette, in exactly this order —
   * unlisted built-ins (e.g. `video`, `table`) are hidden. When omitted, the
   * full default palette is shown. An empty array (`[]`) shows no palette
   * entries at all, the same way `templateSettings.fields: []` exposes no
   * settings.
   *
   * Reference built-in blocks by their bare type (`'section'`, `'image'`, …)
   * and custom blocks by their `custom:`-prefixed type (`'custom:qrcode'`),
   * so they can be interleaved freely:
   *
   * ```ts
   * paletteBlocks: ['section', 'title', 'image', 'custom:qrcode', 'button']
   * ```
   *
   * `'hero'` is a shortcut, not a block type: it inserts a one-column section
   * in hero mode with starter content.
   *
   * Unknown entries — a typo, an unregistered custom block, or `countdown`
   * without a countdown provider (`countdown: { imageUrl }`) — are logged with
   * a warning and skipped. Filtering
   * the palette never affects rendering: existing content using a hidden
   * block type still renders correctly.
   */
  paletteBlocks?: PaletteEntry[];

  /**
   * Image URL provider for countdown blocks. Makes countdown insertable in the
   * palette, previews the image on the canvas, and renders it through the
   * bundled MJML renderer. The host owns the image endpoint.
   */
  countdown?: CountdownProvider;

  /**
   * Render each HTML block's raw content as a live preview in the editor
   * canvas instead of the static placeholder card. **Off by default.**
   *
   * ```ts
   * htmlBlockPreview: true
   * ```
   *
   * Visible markup is rendered inside a sandboxed `<iframe>`
   * (`sandbox="allow-same-origin"`, **no** `allow-scripts`): scripts and
   * inline event handlers never execute and styles can't bleed into the rest
   * of the editor. Tags matching the configured merge-tag syntax's `logic`
   * pattern that the editor shows as logic chips are omitted from the
   * preview. Other text stays intact, including value tokens, but
   * Sample mode can substitute configured tokens. A block with no visible
   * body content shows a compact logic placeholder. Base styles keep wide tables and images
   * inside the column, and the frame shrinks when its content gets shorter.
   * Content longer than 100,000 characters shows the static placeholder without
   * running syntax patterns or parsing HTML in the canvas.
   * Stored content is not modified. This is a preview-only setting — the
   * MJML/HTML export path renders HTML blocks regardless of it.
   *
   * @default false
   */
  htmlBlockPreview?: boolean;

  fonts?: FontsConfig;

  /**
   * Editor-wide color-picker palette. `presets` appear as a clickable grid in
   * every color picker popover (block toolbars, template settings, rich-text
   * color, custom-block color fields) — clicking one applies it, and the preset
   * matching the current value is marked selected.
   *
   * ```ts
   * colors: {
   *   presets: ['#0b5cff', '#111827', '#6b7280', '#ffffff'],
   *   allowCustom: false, // lock authors to the presets above
   * }
   * ```
   *
   * `allowCustom` defaults to `true`. Set it to `false` (together with
   * `presets`) to hide the wheel and hex input so authors can only pick from the
   * palette — useful when embedding the editor as a white-label / brand-kit
   * tool. `allowCustom: false` is ignored, with a warning, when no `presets` are
   * configured, since that would leave the picker with no way to set a color.
   */
  colors?: ColorsConfig;

  /**
   * Which template settings the Settings panel exposes — an allowlist over the
   * members of `TemplateSettings`.
   *
   * ```ts
   * // Layout and Appearance only: no Language card, no Preheader card.
   * templateSettings: { fields: ['width', 'backgroundColor', 'fontFamily'] }
   *
   * templateSettings: { fields: false }   // no Settings tab at all
   * ```
   *
   * **Omitted by default**, in which case every setting is editable. The list
   * only narrows: a card renders while at least one of its settings survives,
   * and the tab itself stops rendering once none do. It never reorders —
   * settings sit in fixed cards, so unlike {@link paletteBlocks} there is no
   * order to express.
   *
   * Presentation only, and not a security boundary. Hiding a setting never
   * changes its value: whatever the loaded content carries keeps rendering and
   * keeps round-tripping through `getContent()`. Set the ones you hide from the
   * content you hand the editor — `init({ content })`, or the `templates`
   * provider's own `load`, which is the seam for "this template's locale comes
   * from my application, not from the author".
   *
   * Sibling restrictions live on their own keys: {@link paletteBlocks} for the
   * block palette, `fonts.builtIns` for the font picker, `colors.allowCustom`
   * for free-form colors, and `templates.nameField` for the header's name.
   */
  templateSettings?: TemplateSettingsConfig;

  /**
   * Storage backend for **saved blocks** — reusable groups of blocks a user
   * saves from the canvas and re-inserts into other templates.
   *
   * The editor owns the UI (a save action on each block, a searchable browser
   * with preview, insert-at-position, rename, delete); you own persistence.
   * Implement the four methods of `SavedBlocksProvider` against your own API,
   * or use the bundled browser-local provider for demos and prototypes:
   *
   * ```ts
   * import { init, createLocalStorageSavedBlocksProvider } from "@templatical/editor";
   *
   * init({ container, savedBlocks: createLocalStorageSavedBlocksProvider() });
   * ```
   *
   * **Omitted by default.** With no provider the feature is entirely off — no
   * save action, no sidebar entry, and none of its UI code is downloaded.
   *
   * Not to be confused with `customBlocks`, which registers developer-defined
   * block *types* with their own templates and field schemas.
   */
  savedBlocks?: SavedBlocksProvider;

  /**
   * Sending backend for **test emails** — letting a user mail themselves the
   * template they're editing.
   *
   * The editor owns the trigger, the dialog, recipient validation and the
   * sending/success/error states; you own delivery. One method is enough:
   *
   * ```ts
   * init({
   *   container,
   *   testEmail: {
   *     send: ({ recipient, content }) =>
   *       fetch("/api/test-email", {
   *         method: "POST",
   *         headers: { "Content-Type": "application/json" },
   *         body: JSON.stringify({ recipient, content }),
   *       }).then((r) => {
   *         if (!r.ok) throw new Error("Could not send the test email");
   *       }),
   *   },
   * });
   * ```
   *
   * **Omitted by default.** With no provider the feature is entirely off — no
   * button, and none of its UI code is downloaded.
   *
   * `allowedRecipients` restricts the picker but is **not** a security boundary:
   * it lives in the user's browser. Validate the recipient on your server.
   */
  testEmail?: TestEmailProvider;

  /**
   * Storage backend for **comments** — the review conversation on a template.
   *
   * The editor owns the panel, the threading, the resolve flow, the per-block
   * indicators and the jump-to-block affordance; you own persistence. Five
   * methods, each mutation turn-off-able by passing `false`:
   *
   * ```ts
   * init({
   *   container,
   *   user: { id: "u_7", name: "Ada" },
   *   comments: {
   *     list: (templateId) =>
   *       fetch(`/api/templates/${templateId}/comments`).then((r) => r.json()),
   *     create: (templateId, input) =>
   *       fetch(`/api/templates/${templateId}/comments`, {
   *         method: "POST",
   *         headers: { "Content-Type": "application/json" },
   *         body: JSON.stringify(input),
   *       }).then((r) => r.json()),
   *     update: (templateId, commentId, patch) =>
   *       fetch(`/api/templates/${templateId}/comments/${commentId}`, {
   *         method: "PATCH",
   *         headers: { "Content-Type": "application/json" },
   *         body: JSON.stringify(patch),
   *       }).then((r) => r.json()),
   *     delete: async (templateId, commentId) => {
   *       await fetch(`/api/templates/${templateId}/comments/${commentId}`, {
   *         method: "DELETE",
   *       });
   *     },
   *     setResolved: (templateId, commentId, resolved) =>
   *       fetch(`/api/templates/${templateId}/comments/${commentId}/resolve`, {
   *         method: "POST",
   *         headers: { "Content-Type": "application/json" },
   *         body: JSON.stringify({ resolved }),
   *       }).then((r) => r.json()),
   *   },
   * });
   * ```
   *
   * **Requires {@link user}** — with no identity the feature reports itself
   * unavailable and nothing renders, rather than writing anonymous comments.
   *
   * **Omitted by default**, and the panel also stays hidden until a template is
   * loaded, since a comment belongs to a template id.
   *
   * The same object also carries outward events — `onCreated`, `onUpdated`,
   * `onDeleted`, `onResolved`, `onUnresolved` — each called with the comment and
   * whether the change was made locally or arrived through `subscribe`. That's
   * the hook for a "3 new comments" badge outside the editor.
   *
   * Realtime is an optional `subscribe` on the provider, not a prerequisite:
   * without it comments work identically, you simply see a colleague's on the next
   * read rather than immediately.
   */
  comments?: CommentsProvider;

  /**
   * Real-time collaboration over your backend: ordered operations, presence and
   * block locks.
   *
   * ```ts
   * const editor = await init({
   *   container,
   *   templates,
   *   collaboration: {
   *     join: (templateId, session, handlers) => myRealtime.join(templateId, session, handlers),
   *     submit: (templateId, batch) => post(`/api/templates/${templateId}/operations`, batch),
   *     operationsAfter: (templateId, revision) =>
   *       get(`/api/templates/${templateId}/operations?after=${revision}`),
   *     locks: {
   *       acquire: ({ templateId, blockId }) => post(`/api/templates/${templateId}/locks`, { blockId }),
   *       renew: ({ templateId, blockId }) => put(`/api/templates/${templateId}/locks/${blockId}`),
   *       release: ({ templateId, blockId }) => del(`/api/templates/${templateId}/locks/${blockId}`),
   *     },
   *   },
   * });
   * await editor.load("tpl_123");
   * ```
   *
   * **Needs `templates`**: a session joins a loaded template, and `load` must
   * return the template's `revision`. With a collaboration provider, every edit
   * reaches your backend as an operation through `submit`, so `templates.save`
   * receives only renames, and undo and redo send inverse operations that your
   * backend can refuse. Selecting a block takes its lock; `locks: false` states
   * that your backend has no block locks. Apply operations on your server with
   * `applyOperations` from `@templatical/types`.
   *
   * **Omitted by default.** See the Collaboration page under Connect your backend.
   *
   * `collaboration.onRemoteChange` reports a batch another session made: who
   * (`actor`) and the operations. Not called for this editor's own edits, and
   * not for a re-sync that reloads the whole template.
   */
  collaboration?: CollaborationProvider;

  /**
   * Your AI backend: a chat that edits the template with Undo, rewrite in the
   * paragraph toolbar, static localized chat starters and
   * chat attachments. One member per feature; `false` leaves it out and the
   * editor hides its entry point:
   *
   * ```ts
   * import { createHttpAiProvider } from "@templatical/ai-kit/client";
   *
   * const editor = await init({
   *   container,
   *   templates,
   *   ai: createHttpAiProvider({ baseUrl: "/api/ai" }),
   * });
   * await editor.load("tpl_123");
   * ```
   *
   * **Needs a loaded template**: every AI request names it, so the entry
   * points show once `create()` or `load()` has resolved. With
   * `collaboration`, the AI's edits travel as this user's batches marked
   * `origin: "ai"`; without it they apply here. Either way a turn is one
   * Cmd/Ctrl+Z. Failures reach `onError`.
   *
   * **Omitted by default.** See AI under Connect your backend.
   */
  ai?: AiProvider;

  /**
   * Who is using the editor — needed by any feature that attributes work to a
   * person: {@link comments}, and the collaborator bar, which leaves this user's
   * own sessions out. It is a top-level key rather than part of either provider.
   *
   * ```ts
   * init({ container, user: { id: "u_7", name: "Ada Lovelace" } });
   * ```
   *
   * Not a security boundary — it identifies the user to the editor's UI, in the
   * user's own browser. Attribute writes server-side from the session your backend
   * already trusts.
   */
  user?: EditorUser;

  blockDefaults?: BlockDefaults;
  templateDefaults?: TemplateDefaults;

  /**
   * Inline `--tpl-*` overrides. `dark` applies only while the UI theme is
   * dark. Prefer `--tpl-user-*` on the container when the values are static.
   */
  themeOverrides?: ThemeOverrides;
  uiTheme?: UiTheme;
  /**
   * Language of the editor chrome (translations and Intl dates). Pairs with
   * {@link uiTheme}. Also seeds a blank template's content language when
   * `templateDefaults.locale` is omitted. `getLocale` / `setLocale` stay the
   * template's content language.
   */
  uiLocale?: string;

  /**
   * Footer, the small-screen notice, and the Mobile overrides section.
   * Each flag defaults to `true` when omitted. `header` stays its own object.
   */
  chrome?: ChromeOptions;

  /**
   * Header controls and view-toggle visibility. The editor moves your
   * `actions` element into the right column before Test email and Save.
   * Toggle flags are read once when the editor mounts.
   *
   * @example
   * const actions = document.createElement("div");
   * const editor = await init({ container, header: {
   *   actions, previewToggle: false,
   * } });
   */
  header?: HeaderOptions;

  /**
   * Template linter (`@templatical/quality`) configuration. Runs every
   * linter exported by the package.
   *
   * - When unset, linting starts after editor mount.
   * - When `lint: false`, the optional peer is never imported (saves the
   *   chunk download) and the sidebar tab + inline badges are suppressed.
   * - Top-level `rules` overrides full rule IDs; category objects hold thresholds
   *   and host lists.
   */
  lint?: false | EditorLintOptions;
}

/** Lint configuration supplied by the host; editor-owned fields are set by init. */
export type EditorLintOptions = Omit<
  import("@templatical/quality").LintOptions,
  | "messageLocale"
  | "contentLocale"
  | "customBlocks"
  | "mergeTagSyntax"
  | "disabled"
> & {
  /**
   * The "Learn more" link of each issue in the Issues panel. Unset, it
   * opens the issue's own `reference`.
   *
   * - `false` hides the link on every issue.
   * - A function returns the URL for one issue; `null` or `""` hides that
   *   issue's link. One that throws hides it too and reports to `onError`.
   */
  references?:
    | false
    | ((issue: import("@templatical/quality").LintIssue) => string | null);
};
export type {
  RuleId,
  LintCategory,
  LintIssue,
  LintPatch,
  LintPatchContext,
  ClientSupport,
  LintOptions,
  A11yLintOptions,
  StructureLintOptions,
  LinkLintOptions,
  DeliverabilityLintOptions,
  CompatLintOptions,
  LocalizationLintOptions,
  LintThresholds,
  DeliverabilityThresholds,
  CompatibilityThresholds,
  RuleOverrides,
  Severity,
} from "@templatical/quality";

/**
 * Footer, the small-screen notice, and the Mobile overrides section.
 * Each flag defaults to `true` when `chrome` or that flag is omitted.
 */
export interface ChromeOptions {
  /**
   * Show the "Powered by Templatical" footer. Defaults to `true`.
   * Set to `false` to hide the footer (no attribution required by the license).
   */
  branding?: boolean;
  /**
   * Show a "use a larger screen" notice instead of the editor chrome on
   * viewports narrower than ~768px. Defaults to `true`.
   *
   * The drag-and-drop editor is a desktop-class tool — the block palette,
   * canvas, and properties panel can't lay out usably on a phone, and touch
   * dragging is impractical. Rather than render a broken, cramped layout, the
   * editor shows a clear message below the breakpoint.
   *
   * Set to `false` if you handle small screens yourself (e.g. you embed the
   * editor in a deliberately narrow desktop pane). The check is viewport-based,
   * so it targets actual small devices, not narrow containers on a wide screen.
   *
   * @default true
   */
  smallScreenNotice?: boolean;
  /**
   * Whether the properties panel shows the Mobile section for block overrides.
   * Defaults to `true`. Set `false` for hosts without a phone viewport.
   * This also turns off `structure.mobile-override-ignored` in editor linting.
   * Stored `block.mobile` values remain in content and still render.
   */
  mobileOverrides?: boolean;
}

export interface HeaderOptions {
  /**
   * An element the host owns and renders into. The editor places it in the
   * header's right column before Test email and Save, and never clones,
   * rewrites or removes its children. It sets `data-tpl-compact` and
   * `data-tpl-theme` so the host can style it. To measure the header's full
   * width it briefly removes `data-tpl-compact` and sets an inline
   * `width: max-content` and `flex-shrink: 0`, restoring both in the same task.
   */
  actions?: HTMLElement;
  /** `false` hides the dark-mode preview toggle. Defaults to `true`. */
  darkPreviewToggle?: boolean;
  /**
   * `false` hides the undo and redo buttons. The keyboard shortcuts keep
   * working. Defaults to `true`. A compact header narrower than 600px leaves
   * them out.
   */
  historyButtons?: boolean;
  /** `false` hides the Preview toggle. Defaults to `true`. */
  previewToggle?: boolean;
  /** `false` hides the Desktop/Mobile viewport switch. Defaults to `true`. */
  viewportToggle?: boolean;
}

/**
 * The instance `init()` resolves with.
 *
 * After `unmount()` every other method throws (synchronous methods) or
 * rejects (methods that return a promise) an `SdkError` with `code`
 * `"unmounted"`. The same holds for a handle a later `init()` on the same
 * container replaced, or overtook before it mounted. `unmount()` itself can be
 * called any number of times.
 */
export interface TemplaticalEditor {
  getContent(): TemplateContent;
  getLocale(): string;
  setLocale(locale: string): void;
  setContent(content: TemplateContent): void;
  /**
   * Re-run `resolvePreview` for the preview that is showing, immediately and with
   * `trigger: "refresh"`. Targets the test-email dialog's preview while that dialog
   * is open, otherwise the editor's preview mode. Does nothing when no preview is
   * open or when `resolvePreview` isn't configured.
   */
  refreshPreview(): void;
  /**
   * Insert a block where a click on a palette item would put it: below the
   * selected block, in the same column when the selection is inside a section
   * (a section lands after that section instead), or at the end when nothing
   * usable is selected. The new block is selected and scrolled into view, so
   * repeated calls stack in order.
   *
   * The block is inserted as given: the editor defaults a palette block is
   * built with (`blockDefaults`, localized placeholder text, RTL alignment)
   * aren't applied, so insert ready-made content rather than fresh factory
   * blocks.
   *
   * Inserts a copy with fresh ids, so the same block can be inserted twice.
   * Bare merge tags are converted the same way `setContent` converts them.
   * Returns the inserted copy's id, or `null` before the editor is ready, in
   * preview mode (with a warning), or when the block could not be placed. A
   * slot or wrapper block throws, as it does in `setContent`.
   */
  insertBlock(block: Block): string | null;
  setUiTheme(uiTheme: UiTheme): void;
  /**
   * Replace the configured merge tags after `init()`.
   *
   * Everything that renders a tag reads the same list, so a replacement
   * repaints the canvas, the sidebar fields and the built-in picker together.
   * Use it when tags are minted or renamed while the editor is open — mutating
   * the array you passed to `init()` is not a supported substitute and will
   * not repaint anything already on screen.
   *
   * Type-ahead autocomplete is the one exception: whether it is active is
   * decided when a block opens for editing, so going from no tags to some
   * enables it for the next block opened, not one already being edited.
   */
  setMergeTags(tags: MergeTag[]): void;
  /**
   * Tear this editor down. It unmounts only this instance: once a later
   * `init()` on the same container has replaced it, or kept it from mounting,
   * calling `unmount()` here does nothing, so a stale handle never removes the
   * editor that replaced it. Calling it again after the teardown is also a
   * no-op. Every other method of an unmounted instance throws or rejects
   * `SdkError` `unmounted`.
   */
  unmount(): void;
  /**
   * Render the current template to MJML.
   *
   * Resolves `render.toMjml` first when a `render` provider supplies it, then the
   * bundled `@templatical/renderer` (which resolves custom blocks through the
   * editor's own registry). Rejects with a clear error when neither is available —
   * i.e. no provider method *and* the optional `@templatical/renderer` peer isn't
   * installed.
   */
  toMjml(options?: { locale?: string }): Promise<string>;
  /**
   * Render the current template to sending-ready HTML.
   *
   * Resolves `render.toHtml` first, then `toMjml()`'s output through
   * `render.compileMjml`. **Requires one of the two** — the SDK bundles no MJML
   * compiler, so with no `render` provider this always rejects, and the error says
   * which method to add.
   */
  toHtml(options?: { locale?: string }): Promise<string>;

  /**
   * Persist the current content as a new template through the configured
   * `templates` provider, and make the result the editor's template — unless
   * a newer `create()` or `load()` landed first, which keeps its template.
   * Without `input.content`, it also stays unattached when a load or a create
   * with content replaced the editor's content while it ran: it stored the
   * content from before.
   *
   * `input.content`, when given, is stored instead of the editor's content and
   * replaces it once the provider has created the template. Always present on
   * the type; rejects with an explanatory error when no provider is configured
   * or when the provider set `create: false` — the same convention as
   * {@link toMjml}.
   */
  create(input?: {
    name?: string;
    content?: TemplateContent;
  }): Promise<Template>;
  /**
   * Load a template by id and make it the editor's content — unless a newer
   * `create()` or `load()` landed first, which keeps its template.
   */
  load(templateId: string): Promise<Template>;
  /**
   * Persist the loaded template — name and content, as one patch. Rejects when
   * no provider is configured, when the provider set `save: false`, or when no
   * template has been created or loaded yet.
   */
  save(): Promise<Template>;
  /**
   * Whether there are edits the editor knows aren't persisted. Cleared by a
   * successful `save()` / `create()` / `load()`.
   *
   * Read it in a router guard; `onDirtyChange` is the push-based counterpart.
   */
  isDirty(): boolean;
  /**
   * Render a single custom block to its HTML representation, using the
   * registered custom block definition's template and the block's current
   * field values. `toMjml()` wires this into the renderer automatically.
   * Headless callers with definitions pass them as `customBlocks` to
   * `@templatical/renderer`.
   */
  renderCustomBlock(block: CustomBlock): Promise<string>;
  /**
   * Look up the definition-level `stylesheet` for a registered custom block
   * type. Returns the raw CSS string, or `undefined` when the type is unknown
   * or the definition has no stylesheet. `toMjml()` wires this into the
   * renderer automatically. Headless callers pass their definitions as
   * `customBlocks` to `@templatical/renderer`.
   */
  getCustomBlockStylesheet(customType: string): string | undefined;
}

// ---------------------------------------------------------------------------
// Shadow root helpers
// ---------------------------------------------------------------------------

/**
 * Module-cached `CSSStyleSheet` built once from the inline editor CSS string.
 * `adoptedStyleSheets` accepts the same sheet object across multiple shadow
 * roots — sharing one sheet costs zero per-instance memory, regardless of
 * how many editors mount.
 */
let cachedEditorStyleSheet: CSSStyleSheet | null = null;

function getEditorStyleSheet(): CSSStyleSheet {
  if (cachedEditorStyleSheet === null) {
    const sheet = new CSSStyleSheet();
    // The one `@import` in the editor's CSS loads Geist. The document-level
    // stylesheet (`style.css`, or `editor.css` from the CDN) imports it too,
    // and font faces loaded there reach the shadow tree, so stripping it
    // here loses nothing and keeps `replaceSync` from warning.
    sheet.replaceSync(stripStylesheetImports(editorStylesInline));
    cachedEditorStyleSheet = sheet;
  }
  return cachedEditorStyleSheet;
}

interface MountTarget {
  target: Element;
  shadowRoot: ShadowRoot | null;
  /**
   * Disposer for any dev-mode side effects attached to the shadow root
   * (currently: the document.head `<style>` mirror's MutationObserver).
   * Always safe to call — no-op when no side effects were registered.
   */
  cleanup: () => void;
}

/**
 * Whether the dev mirror copies one `document.head` style. Vite tags each
 * style it injects with `data-vite-dev-id`, the source path, so with
 * `ownedStyleRoots` set only the editor's styles and the third-party CSS it
 * imports pass. An untagged style was injected at runtime (TipTap's
 * `<style data-tiptap-style>`) and stays mirrored: in production it never
 * reaches the shadow root, and that gap is #869, which waits on an upstream
 * TipTap fix.
 */
function isMirroredStyle(el: HTMLStyleElement): boolean {
  if (!ownedStyleRoots) return true;
  const devId = el.getAttribute("data-vite-dev-id");
  if (devId === null) return true;
  const path = devId.replace(/\\/g, "/");
  return (
    ownedStyleRoots.some((root) => path.startsWith(root)) ||
    path.includes("/node_modules/")
  );
}

/**
 * Dev-only: mirror every `<style>` tag in `document.head` into the
 * shadow root's `adoptedStyleSheets`, and observe `document.head` so
 * Vite's HMR-injected style updates flow through to the shadow root
 * automatically.
 *
 * Background: Vite dev injects each `.vue` `<style scoped>` block as a
 * separate `<style>` element in `document.head` via HMR. Those don't
 * cross the shadow boundary, so a shadow-mounted editor in dev would
 * render with only the bundled `styles/index.css` rules — every SFC
 * scoped style (block selection outlines, sidebar layout, etc.) missing.
 *
 * In production builds, `inline-style-css-plugin.ts` captures every
 * emitted CSS asset at `generateBundle` time and inlines the full
 * library CSS as a single string adopted by the shadow root. This
 * dev-only mirror does the same thing at runtime by observing whatever
 * Vite ends up injecting.
 *
 * The dead-code-elimination on `import.meta.env.DEV` ensures the
 * observer + filter logic is stripped from production bundles entirely.
 *
 * Caveats:
 *   - A host app that compiles the editor from source has its own styles
 *     in `document.head` too. It passes `ownedRoots` to the CSS plugin,
 *     and then only the editor's styles are mirrored (`isMirroredStyle`).
 *     Without that option, the host's page-level styles are adopted as
 *     well. That's harmless when consumers install the editor from npm
 *     dist (the dev branch is dead-coded out).
 *   - A constructed sheet cannot hold `@import`: `replaceSync` drops each
 *     such rule and logs a warning, so they are stripped before the call.
 */
function attachDevStyleMirror(shadowRoot: ShadowRoot): () => void {
  if (!import.meta.env?.DEV) return () => {};

  function buildSheets(): CSSStyleSheet[] {
    const sheets: CSSStyleSheet[] = [];
    // shadow-ok: dev-only HMR style mirror (production path is plugin-driven via adoptedStyleSheets)
    document.head.querySelectorAll("style").forEach((el) => {
      if (!isMirroredStyle(el)) return;
      const text = el.textContent;
      if (!text) return;
      try {
        const sheet = new CSSStyleSheet();
        // These are document styles, so the document has loaded their
        // imports already.
        sheet.replaceSync(stripStylesheetImports(text));
        sheets.push(sheet);
      } catch {
        // Skip a style the CSSOM refuses to parse.
      }
    });
    return sheets;
  }

  function refresh(): void {
    // Keep the editor's primary (bundled) sheet first so its declarations
    // are the cascade fallback; dev sheets adopted after may override them
    // — same precedence model as production where everything ends up in
    // one stylesheet anyway.
    shadowRoot.adoptedStyleSheets = [getEditorStyleSheet(), ...buildSheets()];
  }

  refresh();

  const observer = new MutationObserver(() => refresh());
  // childList catches new/removed <style> tags; characterData + subtree
  // catches Vite HMR mutating an existing style's textContent in place.
  // shadow-ok: dev-only HMR style mirror observer
  observer.observe(document.head, {
    childList: true,
    characterData: true,
    subtree: true,
  });

  return () => observer.disconnect();
}

/**
 * Resolve where Vue should mount: directly on the consumer's container
 * (light-DOM mode) or on a fresh `<div>` inside a newly-attached open
 * shadow root (shadow mode). In shadow mode, also attaches the editor's
 * cached `CSSStyleSheet` to the root so chrome renders with the right
 * styles inside the boundary, plus a dev-only mirror that observes
 * `document.head` (see `attachDevStyleMirror`).
 *
 * A second call may reuse only a shadow root this SDK created.
 */
// Ownership is marked on the shadow root itself under a registry symbol, so
// it survives this module being evaluated again (Vite HMR, two copies of the
// SDK on one page). A module-level set would start empty and reject the
// editor's own root.
const OWNED_SHADOW_ROOT = Symbol.for("templatical.editor.shadowRoot");

function ownsShadowRoot(root: ShadowRoot): boolean {
  return (
    (root as unknown as Record<symbol, unknown>)[OWNED_SHADOW_ROOT] === true
  );
}

function resolveMountTarget(
  container: Element,
  shadowDom: boolean | undefined,
): MountTarget {
  if (!shadowDom) {
    // A shadow root cannot be detached. Project the light-DOM editor through
    // a slot when this container previously held our shadow-mode editor.
    if (container.shadowRoot && ownsShadowRoot(container.shadowRoot)) {
      container.shadowRoot.replaceChildren(document.createElement("slot"));
    }
    return { target: container, shadowRoot: null, cleanup: () => {} };
  }

  if (container.shadowRoot && !ownsShadowRoot(container.shadowRoot)) {
    throw new SdkError(
      "[Templatical] Container shadow root is not owned by the editor.",
      { code: "invalid_operation" },
    );
  }
  const shadowRoot =
    container.shadowRoot ?? container.attachShadow({ mode: "open" });
  (shadowRoot as unknown as Record<symbol, unknown>)[OWNED_SHADOW_ROOT] = true;

  // Adopt the editor stylesheet. Idempotent — repeated assignment of the
  // same sheet is fine. Dev mirror (below) will overwrite this with the
  // primary sheet + mirrored sheets, then keep them in sync.
  shadowRoot.adoptedStyleSheets = [getEditorStyleSheet()];

  // Clear stale content from a prior mount (re-init on same container).
  while (shadowRoot.firstChild) {
    shadowRoot.removeChild(shadowRoot.firstChild);
  }

  const host = document.createElement("div");
  host.className = "tpl-editor-host";
  // Match the container's layout. Without an explicit size the host is a
  // default block element (height: auto) and the editor's `tpl:h-full`
  // template root collapses to content height because the height-100% chain
  // breaks at the shadow boundary. `width: 100%` is redundant for block
  // elements but harmless and explicit.
  host.style.cssText = "display:block;height:100%;width:100%;";
  shadowRoot.appendChild(host);

  const cleanup = attachDevStyleMirror(shadowRoot);

  return { target: host, shadowRoot, cleanup };
}

// ---------------------------------------------------------------------------
// OSS init — sync
// ---------------------------------------------------------------------------

interface OssEntry {
  app: App;
  editorRef: Ref<InstanceType<typeof Editor> | null>;
  /** Tear down dev-mode side effects (style mirror observer, etc.). */
  cleanup: () => void;
}

// Per-container registry so two `init()` calls with different containers
// produce independent editor instances (multi-instance support). Re-init
// on the same container still auto-unmounts the previous instance.
const ossEntries = new Map<Element, OssEntry>();
const unmountedEditorRefs = new WeakSet<OssEntry["editorRef"]>();

// Which call may take a container over. Every `init()` whose
// `layout` and `content` pass `prepareLayoutAndContent` claims its container
// before its first await, and mounts only if its claim is still the latest once
// its awaits settle. Calls on one container settle in whatever
// order their awaits finish (under React StrictMode's dev double effect, the
// cancelled first call can settle after the second one mounted), so the order
// the calls were made in decides which editor the container keeps. A WeakMap,
// so a container that leaves the page takes its claim with it.
let lastClaimToken = 0;
const containerClaims = new WeakMap<Element, number>();

interface ContainerClaim {
  container: Element;
  token: number;
}

/**
 * Resolve the configured container and claim it for this call. Runs before
 * the first await of `init()`, so claims follow call order.
 */
function claimContainer(target: string | HTMLElement): ContainerClaim {
  const container =
    typeof target === "string" ? document.querySelector(target) : target;

  if (!container) {
    throw new SdkError(`[Templatical] Container element not found: ${target}`, {
      code: "container_not_found",
    });
  }

  const token = ++lastClaimToken;
  containerClaims.set(container, token);
  return { container, token };
}

// Tears down whatever app the container holds, or with `onlyApp` just that app:
// an instance unmounts only itself. A StrictMode double-mount can call a
// superseded instance's `unmount()` after its replacement mounted on the same
// container, and a container-scoped teardown there removes the replacement and
// leaves a blank editor. `mountEditor`'s auto-unmount passes no `onlyApp`:
// it means "whatever this container holds now".
function unmountOssContainer(container: Element, onlyApp?: App): void {
  const entry = ossEntries.get(container);
  if (!entry) return;
  if (onlyApp && entry.app !== onlyApp) return;
  entry.cleanup();
  entry.app.unmount();
  entry.editorRef.value = null;
  unmountedEditorRefs.add(entry.editorRef);
  ossEntries.delete(container);
}

/**
 * Normalize the merge tags in `layout` and `content`, then refuse an illegal
 * tree. `init()` runs this when called, before it
 * claims the container. A call that throws here rejects at once: it supersedes
 * no earlier call, and the container and the editor it shows stay exactly as
 * they were.
 *
 * Merge tags reach us in one of two shapes, and only one of them behaves like
 * a tag. Anything typed or pasted is already a `<span data-merge-tag>`, since
 * `MergeTagNode`'s input rules convert it on the spot; content that arrived
 * any other way — a consumer's stored JSON, an `@templatical/import-*`
 * conversion — still holds bare `{{tokens}}` that render as plain text.
 * Normalizing here, before the seed reaches `Editor.vue`, means core is
 * handed content that is already correct and never observes a mutation, so
 * nothing is marked dirty and no autosave tick fires for a load.
 *
 * This is one of four places content enters. The other three:
 * `instance.setContent` and `instance.create` below, and the `templates`
 * provider's `load`, wrapped in `Editor.vue` where it reaches core.
 * Overlay chrome is not seed content: merge tags in the shell, then refuse
 * an illegal tree.
 */
function prepareLayoutAndContent(
  config: Pick<TemplaticalEditorConfig, "layout" | "content" | "mergeTags">,
): void {
  if (config.layout) {
    config.layout = normalizeContentForConfig(config.layout, config.mergeTags);
    validateLayout(config.layout);
  }
  if (config.content) {
    config.content = normalizeContentForConfig(
      config.content,
      config.mergeTags,
    );
    assertNoSlotInContent(config.content);
    assertNoWrapperInContent(config.content);
  }
}

export async function init(
  config: TemplaticalEditorConfig,
): Promise<TemplaticalEditor> {
  // A copy: the editor never writes to the caller's
  // config, which may be frozen. A key reassigned on that object after this call
  // does not reach the editor.
  const prepared = { ...config };
  // Checked before mounting so an unmigrated provider rejects init() itself.
  if (prepared.collaboration) assertCollaborationLocks(prepared.collaboration);
  if (
    prepared.translation !== undefined &&
    (prepared.translation === null ||
      typeof prepared.translation !== "object" ||
      typeof prepared.translation.translate !== "function")
  )
    throw new SdkError(
      "translation must be an object with a translate function.",
      { code: "invalid_config" },
    );
  for (const locale of prepared.localization?.locales ?? []) {
    if (!isLocaleTag(locale))
      throw new SdkError(`Invalid localization locale "${locale}".`, {
        code: "invalid_config",
      });
  }
  const terms = prepared.localization?.doNotTranslate;
  if (
    terms !== undefined &&
    (!Array.isArray(terms) ||
      terms.length > 500 ||
      terms.some(
        (term) =>
          typeof term !== "string" ||
          term.trim().length < 1 ||
          term.trim().length > 100,
      ))
  )
    throw new SdkError(
      "localization.doNotTranslate must be an array of at most 500 terms, each 1–100 characters.",
      { code: "invalid_config" },
    );
  const languageNames = prepared.localization?.languageNames;
  if (
    languageNames !== undefined &&
    (languageNames === null ||
      typeof languageNames !== "object" ||
      Array.isArray(languageNames) ||
      Reflect.ownKeys(languageNames).some(
        (key) =>
          typeof (languageNames as Record<PropertyKey, unknown>)[key] !==
          "string",
      ))
  )
    throw new SdkError(
      "localization.languageNames must be an object that maps language tags to label strings.",
      { code: "invalid_config" },
    );
  prepareLayoutAndContent(prepared);
  return mountEditor(prepared, claimContainer(prepared.container));
}

/**
 * Mount the editor after preparing `layout` and `content` and claiming the
 * container.
 */
async function mountEditor(
  config: TemplaticalEditorConfig,
  { container, token }: ContainerClaim,
): Promise<TemplaticalEditor> {
  // An unusable `uiLocale` fell back to English in silence, so a typo — "gr" for
  // Greek (the country code, not the language code "el"), or "english" — was
  // indistinguishable from the option being ignored. Regions and stray
  // whitespace are NOT typos: they resolve to a base language by design.
  // `paletteBlocks` and `colors` both warn on input they cannot use; this makes
  // the third config option behave the same.
  if (config.uiLocale !== undefined && !isLocaleSupported(config.uiLocale)) {
    logger.warn(
      `config.uiLocale: "${config.uiLocale}" has no translations — falling back ` +
        `to English. Supported: ${getSupportedLocales().sort().join(", ")}.`,
    );
  }

  // Load translations before mounting so child components can use useI18n synchronously
  const translations = await loadTranslations(config.uiLocale ?? "en");

  // Create fonts manager to pass to Editor
  const fontsManager = useFonts(config.fonts);

  // A later `init()` on this container was made while this
  // one awaited, so the container is that call's. Mounting here would replace
  // its editor whenever this call settles last: under React StrictMode, with a
  // cancelled effect's editor, which that effect then unmounts, leaving the
  // container empty. So this call leaves the container alone and resolves
  // never mounted, like an instance a later `init()` replaced: its
  // `unmount()` is a no-op.
  if (containerClaims.get(container) !== token) {
    return createEditorInstance({
      config,
      editorRef: ref(null),
      fontsManager,
      unmount: () => {},
      superseded: true,
    }).instance;
  }

  // Auto-unmount any prior instance on the SAME container *after* awaits
  // — checking before the await would let two concurrent init() calls
  // both pass the guard and orphan the first-mounted app on this
  // container.
  unmountOssContainer(container);

  const mount = resolveMountTarget(container, config.shadowDom ?? true);
  const editorRef: Ref<InstanceType<typeof Editor> | null> = ref(null);

  const app = createApp({
    setup() {
      return () =>
        h(Editor, {
          config,
          translations,
          fontsManager,
          shadowRoot: mount.shadowRoot ?? undefined,
          // The test-email dialog's `includeMjml` payload comes off the same
          // ladder as `editor.toMjml()`, so a consumer's `render.toMjml` is what
          // a test carries when they configured one. The callbacks read the
          // render methods created before mount when a consumer invokes them.
          renderMjml: (options?: { locale?: string }) => render.toMjml(options),
          renderHtml: () => render.toHtml(),
          canRenderHtml: () => render.canRenderHtml(),
          usesLocalRenderer: () => render.usesLocalRenderer(),
          ref: editorRef,
        });
    },
  });

  const { instance, render } = createEditorInstance({
    config,
    editorRef,
    fontsManager,
    // This instance's own app: once a later `init()` replaced it on the
    // container, this call must leave the replacement mounted.
    unmount: () => unmountOssContainer(container, app),
  });

  app.mount(mount.target);

  ossEntries.set(container, { app, editorRef, cleanup: mount.cleanup });

  return instance;
}

/**
 * The object `init()` resolves with. It reaches the editor
 * through `editorRef`, which is `null` before the editor mounts and after it
 * unmounts.
 *
 * One rule once the instance is gone: every method but `unmount()` throws
 * (sync) or rejects (async) `SdkError` `unmounted`. "Gone" covers this
 * handle's own `unmount()`, a later `init()` that replaced it on its container,
 * and a `superseded` handle: a call a later `init()` on the same container
 * overtook before it mounted. That handle never mounts, so `not_ready` would
 * tell its caller to wait for something that cannot happen.
 */
function createEditorInstance({
  config,
  editorRef,
  fontsManager,
  unmount,
  superseded = false,
}: {
  config: TemplaticalEditorConfig;
  editorRef: Ref<InstanceType<typeof Editor> | null>;
  fontsManager: UseFontsReturn;
  unmount: () => void;
  superseded?: boolean;
}): { instance: TemplaticalEditor; render: RenderMethods } {
  let didUnmount = false;
  const isGone = () =>
    superseded || didUnmount || unmountedEditorRefs.has(editorRef);
  const unmountedError = () =>
    new SdkError("[Templatical] Editor was unmounted", { code: "unmounted" });
  const unavailable = () =>
    isGone()
      ? unmountedError()
      : new SdkError("[Templatical] Editor not ready", { code: "not_ready" });
  // Sync methods call this first; async ones reject through `rejectIfGone`.
  const assertLive = () => {
    if (isGone()) throw unmountedError();
  };
  const rejectIfGone = <T>(run: () => Promise<T>): Promise<T> =>
    isGone() ? Promise.reject(unmountedError()) : run();
  const instance: TemplaticalEditor = {
    getContent() {
      assertLive();
      // safeClone (not a naked JSON.stringify): a drag inside a section can
      // leave a Sortable expando cycle reachable from live content, which a
      // plain stringify chokes on (#203). The clone drops the back-ref.
      if (editorRef.value) {
        return safeClone(editorRef.value.getContent());
      }
      // Same defaults the mounted editor would have used, `locale` included:
      // a caller reading content before mount must not get a different
      // template than the one about to render.
      return safeClone(
        config.content ??
          createDefaultTemplateContent(
            config.fonts?.defaultFont,
            resolveTemplateDefaults(config),
          ),
      );
    },
    getLocale() {
      assertLive();
      return (
        editorRef.value?.getLocale() ?? defaultLocaleOf(instance.getContent())
      );
    },
    setLocale(locale: string) {
      assertLive();
      const content = instance.getContent();
      if (
        locale !== defaultLocaleOf(content) &&
        (!config.localization || !content.settings.locales?.includes(locale))
      ) {
        throw new SdkError(`This template has no "${locale}" version.`, {
          code: "unknown_locale",
        });
      }
      editorRef.value?.setLocale(locale);
    },
    setContent(content: TemplateContent) {
      assertLive();
      // Normalized once and used for both writes: `getContent()` falls back to
      // `config.content` before mount, so a raw write-back here would hand back
      // different content than the mounted editor holds.
      const normalized = normalizeContentForConfig(content, config.mergeTags);
      if (editorRef.value) {
        editorRef.value.setContent(normalized);
      }
      config.content = normalized;
    },
    refreshPreview() {
      assertLive();
      editorRef.value?.refreshPreview();
    },
    insertBlock(block: Block) {
      assertLive();
      // Before the mount and preview checks, so the mistake surfaces on every
      // path, not only once core's `addBlock` is reached. The asserts read
      // only `blocks`.
      const candidate = { blocks: [block] } as TemplateContent;
      assertNoSlotInContent(candidate);
      assertNoWrapperInContent(candidate);
      if (!editorRef.value) return null;
      // Consumer content arriving in, so it is normalized like `setContent`.
      return editorRef.value.insertBlock(
        normalizeBlockForConfig(block, config.mergeTags),
      );
    },
    setUiTheme(uiTheme: UiTheme) {
      assertLive();
      if (editorRef.value) {
        editorRef.value.setUiTheme(uiTheme);
      }
    },
    setMergeTags(tags: MergeTag[]) {
      assertLive();
      config.mergeTags = { ...config.mergeTags, tags };
      editorRef.value?.setMergeTags(tags);
    },
    unmount() {
      didUnmount = true;
      unmount();
    },
    create(input?: { name?: string; content?: TemplateContent }) {
      if (!editorRef.value) {
        return Promise.reject(unavailable());
      }
      // Supplied content goes to the provider and becomes editor state once the
      // template exists, so it is consumer content arriving in and gets the
      // same treatment as `setContent`. A contentless create is forwarded
      // as-is — core then persists the state it already holds, which is
      // normalized already.
      return editorRef.value.create(
        input?.content
          ? {
              ...input,
              content: normalizeContentForConfig(
                input.content,
                config.mergeTags,
              ),
            }
          : input,
      );
    },
    load(templateId: string) {
      if (!editorRef.value) {
        return Promise.reject(unavailable());
      }
      return editorRef.value.load(templateId);
    },
    save() {
      if (!editorRef.value) {
        return Promise.reject(unavailable());
      }
      return editorRef.value.save();
    },
    isDirty() {
      assertLive();
      // Pre-mount there is nothing the editor could have changed, so the honest
      // answer is "no unsaved edits" rather than a throw.
      return editorRef.value?.isDirty() ?? false;
    },
    renderCustomBlock(block: CustomBlock) {
      if (!editorRef.value) {
        return Promise.reject(unavailable());
      }
      return editorRef.value.renderCustomBlock(block);
    },
    getCustomBlockStylesheet(customType: string) {
      assertLive();
      // Pre-mount: registry is empty, so no definition has a stylesheet to
      // resolve. Returning undefined here matches the "unknown type" branch
      // and keeps the renderer's `getCustomBlockStylesheet` resolver total.
      if (!editorRef.value) {
        return undefined;
      }
      return editorRef.value.getCustomBlockStylesheet(customType);
    },
    toMjml: (options) => rejectIfGone(() => render.toMjml(options)),
    toHtml: (options) => rejectIfGone(() => render.toHtml(options)),
  };

  // Both methods resolve per call, so a provider added later in the config — or a
  // provider that implements only one method — behaves the same as one that
  // implements all three. `instance` is captured lazily, which is what lets the
  // payload builder read the editor's live content.
  const render = createRenderMethods({
    provider: config.render,
    buildPayload: (options) =>
      buildRenderPayload(
        {
          getContent: () => instance.getContent(),
          renderCustomBlock: (block: CustomBlock) =>
            instance.renderCustomBlock(block),
          getCustomBlockStylesheet: (customType: string) =>
            instance.getCustomBlockStylesheet(customType),
          getFonts: () => resolveRenderFonts(fontsManager),
          getLayout: () => config.layout,
        },
        options,
      ),
    renderLocalMjml: (options) =>
      toMjmlForInstance(
        {
          getContent: () => instance.getContent(),
          renderCustomBlock: (block: CustomBlock) =>
            instance.renderCustomBlock(block),
          getCustomBlockStylesheet: (customType: string) =>
            instance.getCustomBlockStylesheet(customType),
          getFonts: () => resolveRenderFonts(fontsManager),
          socialIconsBaseUrl: config.render?.socialIconsBaseUrl,
          countdown: config.countdown,
          getLayout: () => config.layout,
        },
        ...(options ? ([options] as const) : []),
      ),
  });

  return { instance, render };
}

// ---------------------------------------------------------------------------
// Re-exports
// ---------------------------------------------------------------------------

export type {
  BlockDefaults,
  TemplateContent,
  TemplateDefaults,
  ThemeOverrides,
  UiTheme,
  MergeTagsConfig,
  LogicTagsConfig,
  LogicTag,
  LogicPair,
  DisplayConditionRequestContext,
  DisplayConditionsConfig,
  CustomBlockDefinition,
  ViewportSize,
  ColorsConfig,
  CustomFont,
  FontsConfig,
  RenderPayload,
  RenderProvider,
  SavedBlock,
  SavedBlockInsertMeta,
  SavedBlocksListParams,
  SavedBlocksProvider,
  Template,
  TemplatePatch,
  TemplatesOptions,
  TemplateSaveTrigger,
  TemplateSettingsConfig,
  TemplatesProvider,
  TestEmailPayload,
  TestEmailProvider,
  MediaAsset,
  MediaOptions,
  MediaProvider,
  MediaRequestContext,
  MediaRequestOptions,
  OnRequestMedia,
  PreviewResolveContext,
  PreviewResolveTrigger,
  PreviewSurface,
  ResolvePreview,
  SdkErrorCode,
  SdkErrorOptions,
  BlockLock,
  BatchOrigin,
  ActorType,
  BlockLockHolder,
  BlockLockTarget,
  BlockParent,
  CollaborationActor,
  CollaborationConflictCode,
  CollaborationHandlers,
  CollaborationLocks,
  CollaborationMember,
  CollaborationProvider,
  CollaborationRemoteChange,
  Operation,
  OperationBatch,
  OperationsAfterResult,
  RevisionedBatch,
  AiChatMessage,
  AiChatRequest,
  AiAltTextRequest,
  AiConversationListParams,
  AiConversationListResult,
  AiConversationProvider,
  AiChatAttachment,
  AiFixFinding,
  AiMergeTags,
  AiProvider,
  SavedBlocksOptions,
  TestEmailOptions,
  VersionHistoryOptions,
  CommentsOptions,
  CommentEventMeta,
  CollaborationConnectionState,
  CollaborationJoin,
  CollaborationJoinSession,
  AiAppliedBatch,
  AiFeatureName,
  AiFixRequest,
  AiMessageBatch,
  AiOperationsResult,
  AiReplay,
  AiReplayContext,
  AiReplayOutcome,
  AiRequestBase,
  AiRewriteRequest,
  AiTurnHandlers,
  AiTurnResult,
  CommentsProvider,
  Comment,
  CommentAuthor,
  CommentChange,
  CommentInput,
  CommentPatch,
  CommentsListParams,
  CountdownProvider,
  EditorUser,
  MergeTag,
  MergeTagRequestContext,
  SyntaxPreset,
  SyntaxPresetName,
  TranslationProvider,
  TranslationRequest,
  TranslationResult,
  TranslationField,
  VersionHistoryProvider,
  VersionHistoryListParams,
  VersionHistoryListResult,
  TemplateVersion,
  MediaAssetPatch,
  MediaCategory,
  MediaCreateInput,
  MediaFolder,
  MediaFolderInput,
  MediaFoldersProvider,
  MediaImportInput,
  MediaListPage,
  MediaListParams,
  MediaResult,
  MediaStorageInfo,
  MediaUsageInfo,
  SavedBlockInput,
  SavedBlockPatch,
  DataSourceConfig,
  DataSourceFetchContext,
  CustomBlockField,
  CustomBlockFieldBase,
  CustomBlockBooleanField,
  CustomBlockColorField,
  CustomBlockImageField,
  CustomBlockNumberField,
  CustomBlockRepeatableField,
  CustomBlockSelectField,
  CustomBlockTextareaField,
  CustomBlockTextField,
  SelectOption,
  AiMergeTag,
  AiMergeTagSyntax,
  AiMessageKind,
  AiRewriteHandlers,
  AiRewritePreset,
  OperationErrorCode,
  AddBlockOperation,
  AddLocaleOperation,
  DeleteBlockOperation,
  MoveBlockOperation,
  RemoveLocaleOperation,
  SetContentOperation,
  SetDefaultLocaleOperation,
  UpdateBlockLocaleOperation,
  UpdateBlockOperation,
  UpdateSettingsLocaleOperation,
  UpdateSettingsOperation,
  LocaleLayerExpect,
  Block,
  BaseBlock,
  ButtonBlock,
  CountdownBlock,
  CustomBlock,
  DividerBlock,
  HtmlBlock,
  ImageBlock,
  MenuBlock,
  ParagraphBlock,
  SectionBlock,
  SlotBlock,
  SocialBlock,
  SpacerBlock,
  TableBlock,
  TitleBlock,
  VideoBlock,
  WrapperBlock,
  TemplateSettings,
  BackgroundImage,
  BackgroundPositionX,
  BackgroundPositionY,
  BackgroundSize,
  BlockLocaleLayer,
  BlockStyles,
  BlockVisibility,
  BorderCorner,
  BorderRadiusValue,
  BorderSideValue,
  BorderStyle,
  BorderValue,
  BuiltInSocialIcon,
  BuiltInSocialPlatform,
  ColumnLayout,
  ContentDirection,
  CornerRadius,
  CustomSocialIcon,
  DisplayCondition,
  HeadingLevel,
  HeroVerticalAlign,
  LocalizedText,
  MenuItem,
  MobileOverrides,
  PercentWidth,
  SectionHero,
  SectionWrapper,
  SettingsLocaleLayer,
  SocialIcon,
  SocialIconSize,
  SocialIconStyle,
  SocialIconTone,
  SocialPlatform,
  SpacingValue,
  TableCell,
  TableRow,
  BlockDefaultsFor,
} from "@templatical/types";

// Bundled browser-local saved-blocks / media providers. Re-exported here
// (rather than leaving them to `@templatical/core`) because consumers
// install only this package — core is bundled inline and isn't resolvable
// on their side.
export { createLocalStorageSavedBlocksProvider } from "@templatical/core";
export type { LocalStorageSavedBlocksOptions } from "@templatical/core";
export { createLocalStorageMediaProvider } from "@templatical/core";
export type { LocalStorageMediaProviderOptions } from "@templatical/core";

export type { ResolveImageUrl } from "./composables/useImageUrlResolver";
export type { PaletteEntry } from "./utils/resolvePaletteBlocks";
export { SdkError } from "@templatical/types";

export {
  applyLayout,
  validateLayout,
  createSlotBlock,
  createWrapperBlock,
  createParagraphBlock,
  createDefaultTemplateContent,
  isSlot,
  isWrapper,
  layoutWrapsSlot,
} from "@templatical/types";

export { getSupportedLocales, isLocaleSupported, getBaseLocale } from "./i18n";

export { AI_FIXABLE_RULES, AI_ALT_TEXT_RULES } from "./utils/aiFixableRules";
