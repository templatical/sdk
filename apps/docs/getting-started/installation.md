---
title: Installation
description: Install the Templatical email editor with quality checks enabled by default, or load it from a CDN.
---

# Installation

::: tip Versioning
From 1.0, Templatical follows [semantic versioning](/guide/versioning): only a major release makes a breaking change to the public API. Every `@templatical/*` package shares one version number, so install them at the same version. Upgrading from 0.x? Ask the [Agent Skill](/guide/agent-skill) to do it, or follow [Migrating from 0.x](/guide/migrating-to-1). Every release is listed in the [changelog](/changelog) and on [GitHub releases](https://github.com/templatical/sdk/releases).

Have a feature request or hit a rough edge? [Open a discussion](https://github.com/templatical/sdk/discussions) — feedback shapes the roadmap.
:::

## Requirements

- **Modern browser** -- these minimums cover the default editor, including Title and Paragraph rich-text editing:
  - **Default mode** (`shadowDom: true`, Shadow DOM) — Chrome 97+, Edge 97+, Firefox 104+, Safari 16.4+.
  - **Opt-out mode** (`shadowDom: false`, light DOM) — Chrome 97+, Edge 97+, Firefox 104+, Safari 15.4+. Use it for Safari 15.4–16.3 or light-DOM access to editor internals. Chrome and Firefox minimums are unchanged. See the [Shadow DOM guide](../guide/shadow-dom) for trade-offs.
  - The shared floor is driven by `Array.prototype.findLast` in the bundled rich-text editor and `Object.hasOwn`; default mode also needs `adoptedStyleSheets`.
- **Container element** -- must have a defined height (the editor fills its container). In default mode, must be an element type that can host a shadow root (e.g. `<div>`, `<section>`, `<article>`). See [container element requirements](../api/editor#container-element-requirements).
- **Build target** -- Published packages are ES2022 ESM. Set your app's bundler target (Vite: `build.target`) to cover every browser you support, and never below `es2021`. At the default-mode minimum, an unlowered `es2022` target is suitable. For opt-out mode supporting Safari 15.4–16.3, use `es2021` with esbuild 0.28.2 or newer so class static blocks are lowered. A target changes syntax, not built-in APIs such as `Object.hasOwn` and `Array.prototype.findLast`; the host can polyfill those APIs. See [Troubleshooting](./troubleshooting).
- **No `transform`, and no stacking context, on an ancestor of the container** -- `transform`, `filter`, `perspective`, `will-change`, `opacity` below `1`, `isolation`, `contain`, and positioned elements with a `z-index` each change where the editor's overlays are painted or positioned. These are plain CSS rules, not Templatical-specific limitations, and they affect any library that positions overlays with `position: fixed`. See [Embedding the editor](./embedding) for what each one breaks and how to work around it.
- **No required peer dependencies** -- Vue, TipTap, and all internal libraries are bundled into the editor. You don't need to install Vue or any framework runtime, regardless of which framework your app uses. `@templatical/quality` is an optional dependency of the editor and installs by default. Leaving it out is supported: the editor works without it and hides the Issues tab. It enables the Issues panel and lint badges; `@templatical/renderer` remains an optional peer. See [Optional peers](#optional-peers).

## Network requests

The editor makes **no** requests to Templatical. There is no license key, no client ID, no activation call, no entitlement check, and no telemetry. Nothing about the editor is enabled or disabled remotely, so an installed copy keeps working indefinitely.

It does make exactly one third-party request, and you should know about it before you deploy:

| Request | Made by | When |
| ------- | ------- | ---- |
| `https://fonts.bunny.net/css?family=geist:400,500,600` | A CSS `@import` at the top of the editor stylesheet | Whenever the stylesheet is parsed, in both DOM modes |

Geist is the editor's default UI font. If the request to load it is blocked or fails, the editor works normally — text falls back to the next family in the stack. Two cases where you might notice:

- **Strict Content Security Policy** — a policy such as `style-src 'self'` blocks the `@import`. Add `https://fonts.bunny.net` to `style-src` and `font-src`, or accept the fallback font.
- **Air-gapped or offline deployments** — the request fails and the fallback font is used.

To stop the editor depending on Geist, override the font token:

```css
.tpl,
#your-editor-container {
  --tpl-user-font-family: system-ui, sans-serif;
}
```

The `@import` is still present in the stylesheet, so the request is still attempted. To remove it outright, self-host Geist and strip the `@import` from your copy of `dist/style.css` as a build step. See [Theming](../guide/theming) for the full font token surface.

## The editor's container

The container you pass to `init()` has a few CSS constraints, and an ancestor with `transform`, `overflow: hidden`, or its own stacking context can misplace or clip the editor's dialogs.

See [Embedding the editor](./embedding) for what each property breaks and how to work around it.

## npm

::: code-group

```bash [npm]
npm install @templatical/editor
```

```bash [pnpm]
pnpm add @templatical/editor
```

```bash [yarn]
yarn add @templatical/editor
```

```bash [bun]
bun add @templatical/editor
```

:::

`@templatical/editor` is the visual editor. To convert templates to MJML, also install `@templatical/renderer`:

::: code-group

```bash [npm]
npm install @templatical/renderer
```

```bash [pnpm]
pnpm add @templatical/renderer
```

```bash [yarn]
yarn add @templatical/renderer
```

```bash [bun]
bun add @templatical/renderer
```

:::

The renderer is **optional**. Install it where you need MJML output:

- **Browser, with the editor** — when calling `editor.toMjml()` to export from the user's session.
- **Node.js / server** — when you only have stored template JSON and want to convert it to MJML server-side. You don't need the editor for this; install just the renderer.

If you call `editor.toMjml()` without the renderer installed, it throws a clear error naming the missing package.

## Package overview

| Package                        | Description                                                                                                                              | When to install                                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `@templatical/editor`          | Visual drag-and-drop editor and `init()` entry point. Self-contained — Vue, TipTap, and `@templatical/core`/`/types` are bundled inside. | Required                                                                                            |
| `@templatical/renderer`        | Converts templates to MJML for email sending.                                                                                            | Optional — install where you call `editor.toMjml()` (browser) or `renderToMjml()` (Node.js, server) |
| `@templatical/quality`         | Template linters (accessibility, structure, links, deliverability, compatibility) that drive the editor's Issues panel and a headless / CI check.                             | Optional dependency of the editor, installed by default                        |
| `@templatical/media-library`   | Standalone media SDK (`init()`, `useMediaLibrary`, `MediaLibraryModal` in a Vue app). The editor's Browse UI is bundled into `@templatical/editor`. | Optional — only for standalone use, not for `init({ media })` |
| `@templatical/types`           | Shared TypeScript types, block factory functions, type guards.                                                                           | Only if you build templates programmatically without the editor (e.g. server-side workflows)        |
| `@templatical/core`            | Framework-agnostic editor logic (state, history) for headless setups.                                                                    | Only for headless / non-editor consumers. Needs `@vue/reactivity` as a peer; see [Headless core](#headless-core). |
| `@templatical/template-tools`  | CLI and library for validating, rendering, editing, importing, and live-previewing templates outside the editor.                        | Optional — run via `npx`, nothing to install; for CI checks, scripts, or generating templates without a mounted editor |
| `@templatical/ai-kit`             | AI over your own backend: `createHttpAiProvider` for `init({ ai })`, plus a server kit and a test kit for your backend. MIT. | Optional — install where you use AI (client and server) |
| `@templatical/import-beefree`  | Converts Beefree JSON templates to Templatical format.                                                                                   | Optional                                                                                            |
| `@templatical/import-unlayer`  | Converts Unlayer JSON design templates to Templatical format.                                                                            | Optional                                                                                            |
| `@templatical/import-html`     | Converts existing HTML email templates (table-based) to Templatical format.                                                              | Optional                                                                                            |
| `@templatical/import-mjml`     | Converts MJML email templates to Templatical format.                                                                                     | Optional                                                                                            |
| `@templatical/import-topol`    | Converts Topol JSON templates to Templatical format.                                                                                     | Optional                                                                                            |
| `@templatical/import-stripo`   | Converts Stripo plugin HTML and compiled File→HTML exports to Templatical format.                                                        | Optional                                                                                            |
| `@templatical/import-chamaileon` | Converts Chamaileon `getDocument()` JSON to Templatical format.                                                                        | Optional                                                                                            |
| `@templatical/import-easy-email-pro` | Converts Easy Email Pro persist JSON to Templatical format.                                                                        | Optional                                                                                            |

`@templatical/editor` ships as a single self-contained ESM bundle: its required editor runtime (Vue, TipTap, vue-draggable-plus, `@templatical/core` and `@templatical/types`) is inlined. You do not install the bundled runtime separately. Quality installs its own `@templatical/types` dependency.

**Keep every `@templatical/*` package on the same version.** They release together under one version number, and a template saved by a newer editor can use fields an older renderer or validator doesn't know.

## Headless core

Skip this if you use `@templatical/editor` — core is already bundled, and editor users install nothing extra.

Install `@templatical/core` when you want the editor logic without the visual editor: a custom UI, a CLI, or a headless pipeline.

Core expects `@vue/reactivity` (`^3.5.0`) as a required peer. npm 7+ and pnpm 8+ install a required peer automatically; with Yarn 1 or an older pnpm, add `@vue/reactivity` yourself. A Vue app adds it too, at the version its `vue` uses, so Vue and core share one reactivity instance: Vue's own copy doesn't satisfy core's peer.

::: code-group

```bash [npm]
npm install @templatical/core @vue/reactivity
```

```bash [pnpm]
pnpm add @templatical/core @vue/reactivity
```

```bash [yarn]
yarn add @templatical/core @vue/reactivity
```

```bash [bun]
bun add @templatical/core @vue/reactivity
```

:::

## Optional peers

The editor lazy-loads optional packages via dynamic `import()`, gated by feature use. Quality installs by default; the renderer remains an optional peer:

| Peer                         | When loaded                     | Install if you                    |
| ---------------------------- | ------------------------------- | --------------------------------- |
| `@templatical/renderer`      | First call to `editor.toMjml()` | Need MJML export from the browser |
| `@templatical/quality`       | Editor mount (Issues panel)     | Optional dependency of the editor, installed by default |

`@templatical/quality` is an optional dependency of the editor and installs by default. Leaving it out is supported: the editor works without it and hides the Issues tab.

Without the renderer or a rendering provider, `editor.toMjml()` throws a clear error naming the missing package. Browse needs no extra package — the modal is a lazy chunk of the editor.

### A note on bundler output

Set the app's [build target](#requirements) before bundling the editor. Vite, esbuild, and Rolldown handle the optional dynamic imports silently. Rollup prints an `Unresolved dependencies` warning naming each uninstalled optional peer and leaves it external. Webpack 5 is slightly more verbose: it statically analyzes every `import()` and prints a harmless `Module not found` **warning** for each uninstalled optional peer. The build still succeeds and the editor runs correctly — these warnings are cosmetic only.

If you'd prefer a clean Webpack log, you can opt into silencing them with `ignoreWarnings`:

```js
// webpack.config.js — optional, only if the warnings bother you
module.exports = {
  ignoreWarnings: [
    {
      module: /@templatical[\\/]editor/,
      message:
        /Can't resolve '@templatical\/(quality|renderer)'/,
    },
  ],
};
```

## Framework integration

Templatical mounts into any DOM element. It creates its own isolated application internally, so it works with any framework — or no framework at all.

::: code-group

```ts [Vanilla JS]
import { init } from "@templatical/editor";
import "@templatical/editor/style.css";

const editor = await init({
  container: "#editor",
  onChange(content) {
    console.log("Content changed", content);
  },
});

// Later, when removing the editor:
editor.unmount();
```

```tsx [React]
import { useRef, useEffect } from "react";
import { init } from "@templatical/editor";
import "@templatical/editor/style.css";
import type { TemplaticalEditor } from "@templatical/editor";

export function EmailEditor() {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<TemplaticalEditor | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let instance: TemplaticalEditor | null = null;

    (async () => {
      const ed = await init({
        container,
        onChange(content) {
          console.log("Content changed", content);
        },
      });
      if (cancelled) {
        ed.unmount();
        return;
      }
      instance = ed;
      editorRef.current = ed;
    })();

    return () => {
      cancelled = true;
      instance?.unmount();
      editorRef.current = null;
    };
  }, []);

  return <div ref={containerRef} style={{ height: "100vh" }} />;
}
```

```vue [Vue]
<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { init } from "@templatical/editor";
import "@templatical/editor/style.css";
import type { TemplaticalEditor } from "@templatical/editor";

const container = ref<HTMLElement>();
let editor: TemplaticalEditor | null = null;
let unmounted = false;

onMounted(async () => {
  if (!container.value) return;

  const instance = await init({
    container: container.value,
    onChange(content) {
      console.log("Content changed", content);
    },
  });
  if (unmounted) {
    instance.unmount();
    return;
  }
  editor = instance;
});

onUnmounted(() => {
  unmounted = true;
  editor?.unmount();
});
</script>

<template>
  <div ref="container" style="height: 100vh" />
</template>
```

```svelte [Svelte]
<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { init } from '@templatical/editor';
  import '@templatical/editor/style.css';
  import type { TemplaticalEditor } from '@templatical/editor';

  let containerEl: HTMLElement;
  let editor: TemplaticalEditor | null = null;
  let destroyed = false;

  onMount(async () => {
    const instance = await init({
      container: containerEl,
      onChange(content) {
        console.log('Content changed', content);
      },
    });
    if (destroyed) {
      instance.unmount();
      return;
    }
    editor = instance;
  });

  onDestroy(() => {
    destroyed = true;
    editor?.unmount();
  });
</script>

<div bind:this={containerEl} style="height: 100vh;" />
```

```ts [Angular]
import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
} from "@angular/core";
import { init } from "@templatical/editor";
import "@templatical/editor/style.css";
import type { TemplaticalEditor } from "@templatical/editor";

@Component({
  selector: "app-email-editor",
  standalone: true,
  template: `<div #editorContainer style="height: 100vh"></div>`,
})
export class EmailEditorComponent implements OnInit, OnDestroy {
  @ViewChild("editorContainer", { static: true })
  containerRef!: ElementRef<HTMLElement>;

  private editor: TemplaticalEditor | null = null;
  private destroyed = false;

  async ngOnInit(): Promise<void> {
    const instance = await init({
      container: this.containerRef.nativeElement,
      onChange(content) {
        console.log("Content changed", content);
      },
    });
    if (this.destroyed) {
      instance.unmount();
      return;
    }
    this.editor = instance;
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.editor?.unmount();
  }
}
```

:::

A component can unmount while `init()` is pending, on a route change or a conditional render. That call still mounts its editor when it resolves, after the component's cleanup has run, so each framework snippet sets a flag in its cleanup (`cancelled`, `unmounted` or `destroyed`) and unmounts the editor that arrives late.

::: warning Important
Always call `unmount()` when removing the editor from the page. This cleans up event listeners, timers, and DOM elements. This is especially important in single-page applications where components mount and unmount during navigation.
:::

Runnable example apps, tested in CI against every SDK change: [React (Vite)](/frameworks/react), [Next.js](/frameworks/nextjs), [React Router](/frameworks/react-router), [Nuxt](/frameworks/nuxt) and [SvelteKit](/frameworks/sveltekit).

## TypeScript support

All packages ship with full TypeScript type definitions. Configuration options, callback payloads, block types, and instance methods are fully typed. `@templatical/editor` exports every type its configuration, its instance and the template content use, so an editor-only install never needs `@templatical/types` for types:

```ts
import { init } from "@templatical/editor";
import type {
  Block,
  FontsConfig,
  TemplateContent,
  TemplaticalEditor,
  TemplaticalEditorConfig,
  ThemeOverrides,
} from "@templatical/editor";
```

## Release tarballs

Every GitHub release carries the same tarballs that go to npm, one per package. Install from those when a build can't reach the registry, or when your dependencies have to come from URLs you vet yourself.

```json
{
  "dependencies": {
    "@templatical/renderer": "https://github.com/templatical/sdk/releases/download/v<version>/templatical-renderer-<version>.tgz"
  }
}
```

`<version>` is the package version and the tag is the same with a `v` in front — every published version has one on the [releases page](https://github.com/templatical/sdk/releases). The file is the one npm would have served you, so nothing about the package behaves differently.

Three things to know:

**Pin the Templatical packages you depend on indirectly, too.** A tarball refers to its siblings by version number, so your package manager still goes looking for that version on the registry. A default install of `@templatical/editor` pulls in `@templatical/quality`, which depends on `@templatical/types`. `@templatical/core`, `@templatical/renderer`, `@templatical/media-library` and the importers also depend on `@templatical/types`. Point each package you pull in at its versioned release tarball; for the editor's default install, pin both quality and types:

```yaml
# pnpm-workspace.yaml
overrides:
  '@templatical/quality': https://github.com/templatical/sdk/releases/download/v<version>/templatical-quality-<version>.tgz
  '@templatical/types': https://github.com/templatical/sdk/releases/download/v<version>/templatical-types-<version>.tgz
```

npm and Yarn do the same thing with `overrides` and `resolutions` in `package.json`.

**Third-party dependencies still come from a registry.** `@templatical/types`, `@templatical/renderer`, `@templatical/import-beefree`, `@templatical/import-unlayer`, `@templatical/import-topol`, `@templatical/import-chamaileon` and `@templatical/import-easy-email-pro` install with nothing else at runtime. The rest pull packages that aren't ours: `@templatical/core` expects `@vue/reactivity` as a peer, `@templatical/quality` needs `htmlparser2`, `@templatical/import-html`, `@templatical/import-mjml` and `@templatical/import-stripo` need `cheerio` and `domhandler`, and `@templatical/media-library` needs `@lucide/vue`, `@vueuse/core` and `vue-advanced-cropper`. Installing those without a registry needs a mirror for them too.

**The source archives on that page are not a substitute.** "Source code (zip)" and "Source code (tar.gz)" are snapshots of the repository, as is a `github:templatical/sdk` dependency. Neither contains a built `dist/`, and both refer to sibling packages as `workspace:*`, which resolves to nothing outside this repo.

## CDN

If you prefer not to use a package manager, load the editor directly via script tags:

```html
<link
  rel="stylesheet"
  href="https://unpkg.com/@templatical/editor/dist/cdn/editor.css"
/>
<script type="module">
  import { init } from "https://unpkg.com/@templatical/editor/dist/cdn/editor.js";

  const editor = await init({
    container: "#editor",
  });
</script>

<div id="editor" style="height: 100vh;"></div>
```

The CDN build is fully self-contained — all dependencies are bundled. Heavy libraries (TipTap, Vue, and the rest) are code-split into separate chunks and loaded on demand.

### Pinning a version

The example above is unversioned on purpose: unpkg resolves a URL with no version segment to the latest published release on every request, which is convenient for trying the editor but means the exact code your page loads can change with no corresponding change on your end. Pin an exact version for production, loading it from jsDelivr rather than unpkg:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@templatical/editor@<version>/dist/cdn/editor.css"
/>
<script type="module">
  import { init } from "https://cdn.jsdelivr.net/npm/@templatical/editor@<version>/dist/cdn/editor.js";

  const editor = await init({
    container: "#editor",
  });
</script>
```

**The host changes along with the URL shape, not just the version number.** The CDN build code-splits into hashed chunk files that the entry loads on demand, so the entry and every chunk it pulls in must resolve to the same published version — unpkg's redirect from an unversioned URL keeps that consistent, but requesting an already-pinned version's chunks from unpkg has intermittently served them with the wrong content type and a failing CORS preflight. jsDelivr serves a pinned version's chunks reliably, so keep pinned URLs there and the unversioned form on unpkg.
