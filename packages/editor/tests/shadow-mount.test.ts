// @vitest-environment happy-dom
//
// Uses happy-dom (real Shadow DOM + CSSStyleSheet support) instead of the
// minimal dom-stubs other editor tests use — this spec genuinely exercises
// `attachShadow`, `adoptedStyleSheets`, and `container.shadowRoot`.

import { describe, expect, it, vi, beforeEach } from "vitest";

/**
 * Smoke test for the Shadow DOM mount infrastructure.
 *
 * Asserts that `init({ shadowDom: true })` (a) attaches an open shadow root
 * to the consumer's container, (b) adopts a non-empty stylesheet onto it,
 * (c) mounts Vue onto a fresh `<div class="tpl-editor-host">` inside the
 * shadow root, and (d) passes the shadow root to `Editor.vue` as a prop so
 * `useEditorCore` can provide `EDITOR_ROOT_KEY`.
 *
 * Also verifies the explicit-opt-out path (`shadowDom: false`) leaves the
 * container untouched and mounts Vue directly on it, and that omitting the
 * flag entirely defers to the SDK default (shadow DOM since Phase 7).
 *
 * Vue / Editor.vue / i18n are mocked the same way as `index-init.test.ts`
 * so the test exercises just the mount-resolver logic, not the editor's
 * full bootstrap.
 */

describe("editor shadow mount (Phase 1.5)", () => {
  let initFn: typeof import("../src/index").init;
  let createAppMock: ReturnType<typeof vi.fn>;
  let mountedOn: Element | null;
  let editorPropsCaptured: Record<string, unknown> | null;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.resetModules();
    mountedOn = null;
    editorPropsCaptured = null;

    const fakeApp = {
      mount: vi.fn((el: Element) => {
        mountedOn = el;
      }),
      unmount: vi.fn(),
    };

    createAppMock = vi.fn((options: { setup: () => () => unknown }) => {
      // Invoke setup() then the returned render fn to capture the props
      // h() was called with for <Editor>. The mock h captures args below.
      const renderFn = options.setup();
      renderFn();
      return fakeApp;
    });

    vi.doMock("vue", async () => {
      const actual = await vi.importActual<typeof import("vue")>("vue");
      return {
        ...actual,
        createApp: createAppMock,
        h: vi.fn((_comp: unknown, props: Record<string, unknown>) => {
          editorPropsCaptured = props;
          return {};
        }),
      };
    });
    vi.doMock("../src/Editor.vue", () => ({ default: { name: "Editor" } }));
    vi.doMock("../src/i18n", () => ({
      loadTranslations: vi.fn(() =>
        Promise.resolve({} as Record<string, unknown>),
      ),
    }));
    vi.doMock("../src/composables", () => ({
      useFonts: vi.fn(() => ({ fonts: { value: [] } })),
    }));
    vi.doMock("../src/utils/toMjml", () => ({
      toMjmlForInstance: vi.fn(),
    }));

    const mod = await import("../src/index");
    initFn = mod.init;
  });

  it("`shadowDom: true` attaches an open shadow root, adopts a stylesheet, and mounts on the host div", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    await initFn({
      container,
      shadowDom: true,
    });

    expect(container.shadowRoot).not.toBeNull();
    expect(container.shadowRoot?.mode).toBe("open");

    const sheets = container.shadowRoot!.adoptedStyleSheets;
    expect(sheets.length).toBeGreaterThan(0);
    expect(sheets[0]).toBeInstanceOf(CSSStyleSheet);

    // Vue mounted onto the host div inside the shadow root.
    expect(mountedOn).not.toBeNull();
    expect(mountedOn).toBeInstanceOf(HTMLDivElement);
    expect((mountedOn as HTMLDivElement).className).toBe("tpl-editor-host");
    expect((mountedOn as HTMLDivElement).parentNode).toBe(container.shadowRoot);

    // Editor.vue received the shadow root as a prop (so useEditorCore can
    // provide EDITOR_ROOT_KEY).
    expect(editorPropsCaptured).not.toBeNull();
    expect(editorPropsCaptured!.shadowRoot).toBe(container.shadowRoot);
  });

  // A constructed sheet drops `@import` and warns "@import rules are not
  // allowed here" on the host page, so both sheets the mount builds must be
  // handed CSS with none left: the editor's own, and (in dev) each document
  // style the mirror copies.
  it("builds its shadow sheets from CSS with the @import rules stripped", async () => {
    vi.resetModules();
    vi.doMock("virtual:editor-css", () => ({
      default:
        '@import"https://fonts.bunny.net/css?family=geist:400,500,600";.tpl{color:red}',
      ownedStyleRoots: null,
    }));
    const pageStyle = document.createElement("style");
    pageStyle.textContent =
      '@import url("https://page.test/fonts.css");.page{color:blue}';
    document.head.appendChild(pageStyle);
    // Earlier mounts in this file left their mirrors observing <head>; let
    // them react to the new style before counting this mount's calls.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const replaceSync = vi.spyOn(CSSStyleSheet.prototype, "replaceSync");

    try {
      const { init } = await import("../src/index");
      const container = document.createElement("div");
      document.body.appendChild(container);
      await init({ container, shadowDom: true });

      expect(replaceSync.mock.calls.map(([css]) => css)).toEqual([
        ".tpl{color:red}",
        ".page{color:blue}",
      ]);
    } finally {
      replaceSync.mockRestore();
      pageStyle.remove();
      vi.doUnmock("virtual:editor-css");
    }
  });

  // A host that compiles the editor from source (the playground) also has its
  // own styles in <head>. Its Tailwind preflight, mirrored into the shadow
  // root, rendered canvas titles at 400 instead of the 700 real installs show.
  it("with owned roots, the dev mirror leaves the host's Vite styles out", async () => {
    vi.resetModules();
    vi.doMock("virtual:editor-css", () => ({
      default: ".tpl{color:red}",
      ownedStyleRoots: ["/repo/packages/editor/src/"],
    }));
    const styles = [
      [
        "/repo/packages/editor/src/components/Canvas.vue?vue&type=style&index=0&scoped=ab12&lang.css",
        ".tpl-canvas{color:green}",
      ],
      ["/repo/apps/playground/src/style.css", "h2{font-weight:inherit}"],
      [
        "/repo/node_modules/vue-advanced-cropper/dist/style.css",
        ".vue-advanced-cropper{position:relative}",
      ],
      // Injected at runtime, not by Vite: TipTap's base styles.
      [null, ".ProseMirror{white-space:pre-wrap}"],
    ].map(([devId, css]) => {
      const el = document.createElement("style");
      if (devId) el.setAttribute("data-vite-dev-id", devId);
      el.textContent = css;
      document.head.appendChild(el);
      return el;
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const replaceSync = vi.spyOn(CSSStyleSheet.prototype, "replaceSync");

    try {
      const { init } = await import("../src/index");
      const container = document.createElement("div");
      document.body.appendChild(container);
      await init({ container, shadowDom: true });

      expect(replaceSync.mock.calls.map(([css]) => css)).toEqual([
        ".tpl{color:red}",
        ".tpl-canvas{color:green}",
        ".vue-advanced-cropper{position:relative}",
        ".ProseMirror{white-space:pre-wrap}",
      ]);
      expect(container.shadowRoot!.adoptedStyleSheets).toHaveLength(4);
    } finally {
      replaceSync.mockRestore();
      styles.forEach((el) => el.remove());
      vi.doUnmock("virtual:editor-css");
    }
  });

  it("`shadowDom: false` mounts directly on container — no shadow root", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    await initFn({
      container,
      shadowDom: false,
    });

    expect(container.shadowRoot).toBeNull();
    expect(mountedOn).toBe(container);
    expect(editorPropsCaptured!.shadowRoot).toBeUndefined();
  });

  it("omitted `shadowDom` defaults to shadow DOM (Phase 7 default)", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    await initFn({
      container,
    });

    expect(container.shadowRoot).not.toBeNull();
    expect(container.shadowRoot?.mode).toBe("open");
    expect(mountedOn).toBeInstanceOf(HTMLDivElement);
    expect((mountedOn as HTMLDivElement).className).toBe("tpl-editor-host");
    expect((mountedOn as HTMLDivElement).parentNode).toBe(container.shadowRoot);
    expect(editorPropsCaptured!.shadowRoot).toBe(container.shadowRoot);
  });

  it("re-initializing on the same container reuses the existing shadow root and clears stale content", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    await initFn({
      container,
      shadowDom: true,
    });

    const firstShadow = container.shadowRoot!;
    expect(firstShadow).not.toBeNull();
    // Drop a marker element so we can verify it gets cleared on re-init.
    const marker = document.createElement("span");
    marker.id = "stale-marker";
    firstShadow.appendChild(marker);
    expect(firstShadow.querySelector("#stale-marker")).not.toBeNull();

    await initFn({
      container,
      shadowDom: true,
    });

    // Same shadow root — `attachShadow` would throw on a re-attach, so the
    // resolver MUST reuse the existing one.
    expect(container.shadowRoot).toBe(firstShadow);
    // The marker was cleared as part of the re-init.
    expect(firstShadow.querySelector("#stale-marker")).toBeNull();
    // The fresh tpl-editor-host div is present.
    expect(firstShadow.querySelector(".tpl-editor-host")).not.toBeNull();
  });

  it("reuses its own shadow root after the module is evaluated again (HMR, a second copy)", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    await initFn({ container, shadowDom: true });
    const firstShadow = container.shadowRoot!;

    vi.resetModules();
    const { init: freshInit } = await import("../src/index");
    await freshInit({ container, shadowDom: true });

    expect(container.shadowRoot).toBe(firstShadow);
    expect(firstShadow.querySelector(".tpl-editor-host")).not.toBeNull();
  });

  it("rejects a host-owned shadow root without changing its children or sheets", async () => {
    const container = document.createElement("div");
    const root = container.attachShadow({ mode: "open" });
    const child = document.createElement("span");
    child.textContent = "host content";
    root.append(child);
    const sheet = new CSSStyleSheet();
    root.adoptedStyleSheets = [sheet];

    await expect(initFn({ container })).rejects.toThrow(
      "[Templatical] Container shadow root is not owned by the editor.",
    );
    expect(root.firstChild).toBe(child);
    expect(root.adoptedStyleSheets).toEqual([sheet]);
    expect(mountedOn).toBeNull();
  });

  it("projects a light-DOM replacement after a shadow mount", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    await initFn({ container });
    const root = container.shadowRoot!;

    await initFn({ container, shadowDom: false });

    expect(mountedOn).toBe(container);
    expect(root.querySelector(".tpl-editor-host")).toBeNull();
    expect(root.querySelector("slot")).not.toBeNull();
    const lightContent = document.createElement("span");
    container.append(lightContent);
    expect(root.querySelector("slot")?.assignedNodes()).toContain(lightContent);
  });
});
