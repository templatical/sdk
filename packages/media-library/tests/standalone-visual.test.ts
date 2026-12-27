import { describe, expect, it, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { MediaProvider } from "@templatical/types";

const SRC = join(import.meta.dirname, "..", "src");

function readSrc(relPath: string): string {
  return readFileSync(join(SRC, relPath), "utf8");
}

function fakeProvider(): MediaProvider {
  return {
    list: vi.fn(async () => ({ items: [] })),
    create: false,
    update: false,
    delete: false,
    folders: false,
    replace: false,
    importFromUrl: false,
    checkUsage: false,
    frequentlyUsed: false,
    storage: false,
  };
}

// Minimal DOM stubs before Vue is imported — this file mocks `vue` wholesale.
if (typeof globalThis.document === "undefined") {
  (globalThis as any).document = {
    createElement: (tag?: string) => {
      const style: Record<string, string> = {};
      return {
        nodeType: 1,
        tagName: (tag || "DIV").toUpperCase(),
        style: {
          setProperty: (key: string, value: string) => {
            style[key] = value;
          },
          getPropertyValue: (key: string) => style[key] || "",
          removeProperty: (key: string) => {
            delete style[key];
          },
        },
        setAttribute: () => {},
        getAttribute: () => null,
        appendChild: (c: any) => c,
        removeChild: (c: any) => c,
        querySelector: () => null,
      };
    },
    querySelector: () => null,
    createTextNode: (t: string) => ({ nodeType: 3, textContent: t }),
    createComment: (t: string) => ({ nodeType: 8, textContent: t }),
  };
}
if (typeof globalThis.window === "undefined") {
  (globalThis as any).window = globalThis;
}

vi.mock("../src/i18n", () => ({
  loadMediaTranslations: vi.fn(),
}));

vi.mock("vue", () => {
  const refFn = vi.fn((val: any) => ({ value: val }));
  return {
    createApp: vi.fn(),
    h: vi.fn(),
    ref: refFn,
  };
});

vi.mock("../src/styles/index.css", () => ({}));

vi.mock("../src/standalone/MediaLibrary.vue", () => ({
  default: { name: "MediaLibrary" },
}));

describe("standalone config type", () => {
  it("requires provider and does not mention auth", () => {
    const source = readSrc("standalone/types.ts");
    expect(source).toMatch(/provider:\s*MediaProvider/);
    expect(source).not.toMatch(/\bauth\s*:/);
    expect(source).not.toContain("SdkAuthConfig");
    expect(source).not.toContain("@templatical/core");
  });
});

describe("standalone visual source", () => {
  it("does not construct auth or fetch plan config", () => {
    const source = readSrc("standalone/visual.ts");
    expect(source).not.toContain("createSdkAuthManager");
    expect(source).not.toContain("ApiClient");
    expect(source).not.toContain("fetchConfig");
    expect(source).not.toContain("authManager");
    expect(source).not.toMatch(/\bauth\s*:/);
    expect(source).toContain("config.provider");
  });

  it("disposes the prior app after translations load", () => {
    const source = readSrc("standalone/visual.ts");
    const awaitIndex = source.indexOf("await loadMediaTranslations");
    const unmountGuard = source.indexOf("disposeCurrent();");
    expect(awaitIndex).toBeGreaterThan(0);
    expect(unmountGuard).toBeGreaterThan(awaitIndex);
  });
});

describe("standalone visual", () => {
  let initFn: typeof import("../src/standalone/visual").init;
  let unmountFn: typeof import("../src/standalone/visual").unmount;
  let capturedProps: Record<string, unknown> | undefined;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.resetModules();
    capturedProps = undefined;

    vi.doMock("../src/i18n", () => ({
      loadMediaTranslations: vi.fn(),
    }));

    vi.doMock("vue", () => {
      const refFn = vi.fn((val: any) => ({ value: val }));
      return {
        createApp: vi.fn(),
        h: vi.fn(),
        ref: refFn,
      };
    });

    vi.doMock("../src/styles/index.css", () => ({}));
    vi.doMock("../src/standalone/MediaLibrary.vue", () => ({
      default: { name: "MediaLibrary" },
    }));

    const mod = await import("../src/standalone/visual");
    initFn = mod.init;
    unmountFn = mod.unmount;
  });

  async function mockTranslations(
    impl?: () => Promise<unknown>,
  ): Promise<ReturnType<typeof vi.fn>> {
    const { loadMediaTranslations } = await import("../src/i18n");
    const mocked = vi.mocked(loadMediaTranslations);
    mocked.mockImplementation((impl as never) ?? (async () => ({}) as never));
    return mocked;
  }

  async function mockApp(options?: {
    onMount?: (app: {
      mount: ReturnType<typeof vi.fn>;
      unmount: ReturnType<typeof vi.fn>;
    }) => void;
    apps?: Array<{
      mount: ReturnType<typeof vi.fn>;
      unmount: ReturnType<typeof vi.fn>;
    }>;
    throwOnMount?: Error;
    onBeforeReady?: () => void;
  }) {
    const { h: mockH, createApp: mockCreateApp } = await import("vue");
    vi.mocked(mockH).mockImplementation(
      (_component: unknown, props: unknown) => {
        capturedProps = props as Record<string, unknown>;
        return { __vnode: true } as never;
      },
    );

    let callCount = 0;
    vi.mocked(mockCreateApp).mockImplementation((...args: unknown[]) => {
      const component = args[0] as { setup?: () => () => unknown };
      const render = component?.setup?.();
      render?.();
      const app = {
        mount: vi.fn(() => {
          if (options?.throwOnMount) {
            throw options.throwOnMount;
          }
          options?.onBeforeReady?.();
          (capturedProps?.onReady as (() => void) | undefined)?.();
        }),
        unmount: vi.fn(),
      };
      options?.apps?.push(app);
      options?.onMount?.(app);
      callCount += 1;
      if (options?.apps) {
        return options.apps[callCount - 1] as never;
      }
      return app as never;
    });
  }

  it("throws when container element is not found (string selector)", async () => {
    await expect(
      initFn({
        container: "#nonexistent",
        provider: fakeProvider(),
      }),
    ).rejects.toThrow("Container element not found");
  });

  it("throws when container is null element", async () => {
    await expect(
      initFn({
        container: null as never,
        provider: fakeProvider(),
      }),
    ).rejects.toThrow();
  });

  it("unmount before init does not prevent a later mount", async () => {
    unmountFn();
    await mockTranslations();
    await mockApp();
    const container = document.createElement("div");
    await initFn({ container, provider: fakeProvider() });
    const { createApp: mockCreateApp } = await import("vue");
    expect(mockCreateApp).toHaveBeenCalledTimes(1);
  });

  it("loads translations, mounts with provider, and does not fetch a plan", async () => {
    const load = await mockTranslations();
    await mockApp();
    const container = document.createElement("div");
    const provider = fakeProvider();

    await initFn({
      container,
      provider,
      accept: ["images"],
      onSelect: vi.fn(),
    });

    expect(load).toHaveBeenCalledWith("en");
    const { createApp: mockCreateApp } = await import("vue");
    expect(mockCreateApp).toHaveBeenCalled();
    expect(capturedProps?.provider).toBe(provider);
    expect(capturedProps?.accept).toEqual(["images"]);
    expect(capturedProps?.onSelect).toEqual(expect.any(Function));
    expect(capturedProps).not.toHaveProperty("authManager");
    expect(capturedProps).not.toHaveProperty("planConfig");
    expect(capturedProps).not.toHaveProperty("projectId");
  });

  it("unmount after init calls app.unmount", async () => {
    await mockTranslations();
    const apps: Array<{
      mount: ReturnType<typeof vi.fn>;
      unmount: ReturnType<typeof vi.fn>;
    }> = [];
    await mockApp({ apps });
    const container = document.createElement("div");

    await initFn({ container, provider: fakeProvider() });
    unmountFn();
    expect(apps[0].unmount).toHaveBeenCalledTimes(1);
  });

  it("rejects an init unmounted during mount even if a late ready event arrives", async () => {
    await mockTranslations();
    let mountedApp!: {
      mount: ReturnType<typeof vi.fn>;
      unmount: ReturnType<typeof vi.fn>;
    };
    await mockApp({
      onMount: (app) => {
        mountedApp = app;
      },
      onBeforeReady: () => unmountFn(),
    });
    const container = document.createElement("div");

    await expect(
      initFn({ container, provider: fakeProvider() }),
    ).rejects.toThrow("Media library init cancelled");
    expect(mountedApp.unmount).toHaveBeenCalledTimes(1);
  });

  it("unmount is idempotent after first call", async () => {
    await mockTranslations();
    const apps: Array<{
      mount: ReturnType<typeof vi.fn>;
      unmount: ReturnType<typeof vi.fn>;
    }> = [];
    await mockApp({ apps });
    const container = document.createElement("div");

    await initFn({ container, provider: fakeProvider() });
    unmountFn();
    unmountFn();
    expect(apps[0].unmount).toHaveBeenCalledTimes(1);
  });

  it("re-init unmounts previous app before creating new one", async () => {
    await mockTranslations();
    const apps: Array<{
      mount: ReturnType<typeof vi.fn>;
      unmount: ReturnType<typeof vi.fn>;
    }> = [];
    await mockApp({ apps });
    const container = document.createElement("div");

    await initFn({ container, provider: fakeProvider() });
    await initFn({ container, provider: fakeProvider() });

    expect(apps[0].unmount).toHaveBeenCalled();
    expect(apps[1].mount).toHaveBeenCalledWith(container);
  });

  it("keeps the latest init when translations finish out of order", async () => {
    let resolveFirst!: (v: unknown) => void;
    let resolveSecond!: (v: unknown) => void;
    const firstTranslations = new Promise((r) => {
      resolveFirst = r;
    });
    const secondTranslations = new Promise((r) => {
      resolveSecond = r;
    });

    const { loadMediaTranslations } = await import("../src/i18n");
    vi.mocked(loadMediaTranslations)
      .mockImplementationOnce(() => firstTranslations as never)
      .mockImplementationOnce(() => secondTranslations as never);

    const apps: Array<{
      mount: ReturnType<typeof vi.fn>;
      unmount: ReturnType<typeof vi.fn>;
    }> = [];
    await mockApp({ apps });
    const container = document.createElement("div");

    const firstInit = initFn({ container, provider: fakeProvider() });
    const secondInit = initFn({ container, provider: fakeProvider() });

    resolveSecond({});
    await secondInit;
    resolveFirst({});
    await expect(firstInit).rejects.toThrow("cancelled");

    expect(apps).toHaveLength(1);
    expect(apps[0].mount).toHaveBeenCalledWith(container);
    expect(apps[0].unmount).not.toHaveBeenCalled();
  });

  it("an old instance cannot unmount its replacement", async () => {
    await mockTranslations();
    const apps: Array<{
      mount: ReturnType<typeof vi.fn>;
      unmount: ReturnType<typeof vi.fn>;
    }> = [];
    await mockApp({ apps });
    const container = document.createElement("div");

    const first = await initFn({ container, provider: fakeProvider() });
    const second = await initFn({ container, provider: fakeProvider() });
    first.unmount();

    expect(apps[0].unmount).toHaveBeenCalledTimes(1);
    expect(apps[1].unmount).not.toHaveBeenCalled();
    second.unmount();
    expect(apps[1].unmount).toHaveBeenCalledTimes(1);
  });

  it("public unmount cancels an init waiting for translations", async () => {
    let resolveTranslations!: (value: unknown) => void;
    await mockTranslations(
      () =>
        new Promise((resolve) => {
          resolveTranslations = resolve;
        }),
    );
    await mockApp();
    const container = document.createElement("div");

    const pending = initFn({ container, provider: fakeProvider() });
    unmountFn();
    await expect(pending).rejects.toThrow("cancelled");
    resolveTranslations({});
    await Promise.resolve();
    const { createApp } = await import("vue");
    expect(createApp).not.toHaveBeenCalled();
  });

  it("resolves with an instance whose setThemeOverrides applies CSS variables to the container", async () => {
    await mockTranslations();
    await mockApp();
    const container = document.createElement("div");

    const instance = await initFn({
      container,
      provider: fakeProvider(),
    });

    expect(typeof instance.setThemeOverrides).toBe("function");
    expect(typeof instance.unmount).toBe("function");

    instance.setThemeOverrides({ primary: "#abc", radius: "5px" });

    expect(container.style.getPropertyValue("--tpl-user-primary")).toBe("#abc");
    expect(container.style.getPropertyValue("--tpl-user-radius")).toBe("5px");
    expect(container.style.getPropertyValue("--tpl-user-radius-sm")).toBe(
      "max(0px, 5px - 3px)",
    );
    expect(container.style.getPropertyValue("--tpl-user-radius-lg")).toBe(
      "calc(5px + 4px)",
    );
  });

  it("applies themeOverrides from the config at init", async () => {
    await mockTranslations();
    await mockApp();
    const container = document.createElement("div");

    await initFn({
      container,
      provider: fakeProvider(),
      themeOverrides: { primary: "#ff6600" },
    });

    expect(container.style.getPropertyValue("--tpl-user-primary")).toBe(
      "#ff6600",
    );
    expect(container.style.getPropertyValue("--tpl-user-radius")).toBe("");
  });

  it("setThemeOverrides replaces its own earlier values and keeps the host's", async () => {
    await mockTranslations();
    await mockApp();
    const container = document.createElement("div");
    container.style.setProperty("--tpl-user-bg", "#fafafa");

    const instance = await initFn({
      container,
      provider: fakeProvider(),
      themeOverrides: { primary: "#abc", radius: "8px" },
    });
    instance.setThemeOverrides({ radius: "2px" });

    expect(container.style.getPropertyValue("--tpl-user-primary")).toBe("");
    expect(container.style.getPropertyValue("--tpl-user-radius")).toBe("2px");
    expect(container.style.getPropertyValue("--tpl-user-bg")).toBe("#fafafa");

    instance.setThemeOverrides({});

    expect(container.style.getPropertyValue("--tpl-user-radius")).toBe("");
    expect(container.style.getPropertyValue("--tpl-user-radius-sm")).toBe("");
    expect(container.style.getPropertyValue("--tpl-user-bg")).toBe("#fafafa");
  });

  it("writes a unitless zero radius as 0px so the derived radii stay valid CSS", async () => {
    await mockTranslations();
    await mockApp();
    const container = document.createElement("div");

    await initFn({
      container,
      provider: fakeProvider(),
      themeOverrides: { radius: "0" },
    });

    expect(container.style.getPropertyValue("--tpl-user-radius")).toBe("0px");
    expect(container.style.getPropertyValue("--tpl-user-radius-sm")).toBe(
      "max(0px, 0px - 3px)",
    );
    expect(container.style.getPropertyValue("--tpl-user-radius-lg")).toBe(
      "calc(0px + 4px)",
    );
  });

  it("keeps a value the host wrote over one of its own properties", async () => {
    await mockTranslations();
    await mockApp();
    const container = document.createElement("div");

    const instance = await initFn({
      container,
      provider: fakeProvider(),
      themeOverrides: { primary: "#abc", radius: "6px" },
    });
    container.style.setProperty("--tpl-user-primary", "#123456");
    instance.setThemeOverrides({});

    expect(container.style.getPropertyValue("--tpl-user-primary")).toBe(
      "#123456",
    );
    expect(container.style.getPropertyValue("--tpl-user-radius")).toBe("");
  });

  it("leaves a host's inline theme property alone when no overrides are set", async () => {
    await mockTranslations();
    await mockApp();
    const container = document.createElement("div");
    container.style.setProperty("--tpl-user-primary", "#123456");

    await initFn({ container, provider: fakeProvider() });

    expect(container.style.getPropertyValue("--tpl-user-primary")).toBe(
      "#123456",
    );
  });

  it("rejects when createApp/mount throws", async () => {
    await mockTranslations();
    const mountError = new Error("mount blew up");
    await mockApp({ throwOnMount: mountError });
    const container = document.createElement("div");

    await expect(initFn({ container, provider: fakeProvider() })).rejects.toBe(
      mountError,
    );
  });

  it("rejects when createApp itself throws", async () => {
    await mockTranslations();
    const createError = new Error("createApp blew up");
    const { createApp: mockCreateApp } = await import("vue");
    vi.mocked(mockCreateApp).mockImplementation(() => {
      throw createError;
    });
    const container = document.createElement("div");

    await expect(initFn({ container, provider: fakeProvider() })).rejects.toBe(
      createError,
    );
  });

  it("passes uiLocale to loadMediaTranslations", async () => {
    const load = await mockTranslations();
    await mockApp();
    const container = document.createElement("div");

    await initFn({
      container,
      provider: fakeProvider(),
      uiLocale: "de",
    });

    expect(load).toHaveBeenCalledWith("de");
    expect(capturedProps?.uiLocale).toBe("de");
  });

  it("defaults uiLocale to en when not specified", async () => {
    const load = await mockTranslations();
    await mockApp();
    const container = document.createElement("div");

    await initFn({ container, provider: fakeProvider() });

    expect(load).toHaveBeenCalledWith("en");
  });
});
