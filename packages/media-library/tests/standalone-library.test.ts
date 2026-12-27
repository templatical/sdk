// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import type { MediaAsset, MediaProvider } from "@templatical/types";
import MediaLibrary from "../src/standalone/MediaLibrary.vue";
import MediaMovePicker from "../src/components/media/MediaMovePicker.vue";
import MediaBreadcrumb from "../src/components/media/MediaBreadcrumb.vue";
import MediaFolderTree from "../src/components/media/MediaFolderTree.vue";
import en from "../src/i18n/locales/en";

const SRC = join(import.meta.dirname, "..", "src");

function readSrc(relPath: string): string {
  return readFileSync(join(SRC, relPath), "utf8");
}

function createAsset(
  id: string,
  overrides: Partial<MediaAsset> = {},
): MediaAsset {
  return {
    id,
    url: `https://cdn.example.com/${id}.jpg`,
    filename: `file-${id}.jpg`,
    mimeType: "image/jpeg",
    size: 1024,
    thumbnailUrl: `https://cdn.example.com/${id}-thumb.jpg`,
    ...overrides,
  };
}

function fakeProvider(overrides: Partial<MediaProvider> = {}): MediaProvider {
  return {
    list: vi.fn(async () => ({ items: [] })),
    create: vi.fn(async ({ file }) =>
      createAsset("uploaded", { url: `https://cdn.example/${file.name}` }),
    ),
    update: vi.fn(async (id) => createAsset(id)),
    delete: vi.fn(async () => {}),
    folders: {
      list: vi.fn(async () => []),
      create: vi.fn(async ({ name }) => ({ id: "f1", name })),
      update: vi.fn(async (id, { name }) => ({ id, name })),
      delete: vi.fn(async () => {}),
      moveAssets: vi.fn(async () => []),
    },
    replace: vi.fn(async (id) => createAsset(id)),
    importFromUrl: vi.fn(async ({ url }) => createAsset("imported", { url })),
    checkUsage: false,
    frequentlyUsed: false,
    storage: false,
    ...overrides,
  };
}

const wrappers: VueWrapper[] = [];

async function mountLibrary(
  provider: MediaProvider,
  extra: Record<string, unknown> = {},
): Promise<VueWrapper> {
  const wrapper = mount(MediaLibrary, {
    props: {
      provider,
      translations: en,
      ...extra,
    },
    attachTo: document.body,
  });
  wrappers.push(wrapper);
  await flushPromises();
  return wrapper;
}

afterEach(() => {
  while (wrappers.length) {
    wrappers.pop()?.unmount();
  }
  document.body.innerHTML = "";
});

describe("standalone MediaLibrary source", () => {
  it("takes a provider and derives chrome from typeof, not hardcoded true", () => {
    const shell = readSrc("standalone/MediaLibrary.vue");
    const chrome = readSrc("components/MediaLibraryChrome.vue");
    expect(shell).toContain("provider: MediaProvider");
    expect(shell).not.toContain("authManager");
    expect(shell).not.toContain("planConfig");
    expect(shell).not.toContain("projectId");
    expect(chrome).toMatch(/typeof props\.provider\.update === "function"/);
    expect(chrome).toMatch(/typeof props\.provider\.replace === "function"/);
    expect(chrome).toMatch(/typeof folders\.create === "function"/);
    expect(chrome).not.toMatch(/const canUpdate = true/);
    expect(chrome).not.toMatch(/const canReplace = true/);
    expect(shell).not.toContain("sortNewest");
  });

  it("declares provider as a required prop", () => {
    const props = MediaLibrary.props as Record<string, { required?: boolean }>;
    expect(Object.keys(props).sort()).toEqual([
      "accept",
      "onSelect",
      "provider",
      "translations",
      "uiLocale",
    ]);
    expect(props.provider.required).toBe(true);
    expect(props.translations.required).toBe(true);
  });
});

describe("standalone MediaLibrary chrome", () => {
  it("formats the upload hint in the uiLocale it is given", async () => {
    const mimeTypes = {
      images: ["image/png"],
      documents: ["application/pdf"],
      videos: ["video/mp4"],
    };
    const hint = async (extra: Record<string, unknown>) =>
      (await mountLibrary(fakeProvider({ mimeTypes }), extra))
        .find('[data-testid="media-upload-zone"]')
        .text();

    // Narrow conjunction lists: `、` in Japanese, `, ` in English.
    expect(await hint({ uiLocale: "ja" })).toContain("Images、Documents、Videos");
    expect(await hint({ uiLocale: "en" })).toContain("Images, Documents, Videos");
  });

  it("emits ready even when the first browse rejects", async () => {
    const wrapper = await mountLibrary(
      fakeProvider({
        list: vi.fn(async () => {
          throw new Error("offline");
        }),
      }),
    );

    expect(wrapper.emitted("ready")).toHaveLength(1);
    expect(wrapper.find('[data-testid="media-upload-zone"]').exists()).toBe(true);
  });

  it("keeps chrome actions from submitting a host form", async () => {
    const form = document.createElement("form");
    document.body.appendChild(form);
    const submit = vi.fn((event: Event) => event.preventDefault());
    form.addEventListener("submit", submit);
    const asset = createAsset("hero");
    const wrapper = mount(MediaLibrary, {
      props: {
        provider: fakeProvider({ list: vi.fn(async () => ({ items: [asset] })) }),
        translations: en,
        onSelect: vi.fn(),
      },
      attachTo: form,
    });
    wrappers.push(wrapper);
    await flushPromises();

    const importButton = form.querySelector<HTMLButtonElement>(
      '[data-testid="media-import-url"]',
    )!;
    expect(importButton.type).toBe("button");
    importButton.click();
    await flushPromises();
    expect(submit).not.toHaveBeenCalled();

    form.querySelector<HTMLElement>(".tpl-media-item")!.click();
    await flushPromises();
    const action = (label: string) =>
      Array.from(form.querySelectorAll<HTMLButtonElement>("button")).find(
        (button) => button.textContent?.trim() === label,
      )!;
    for (const label of ["Copy URL", "Move", "Delete", "Select File"]) {
      expect(action(label).type, label).toBe("button");
    }

    action("Delete").click();
    await flushPromises();
    const dialog = form.querySelector(
      '[aria-labelledby="tpl-media-delete-title"]',
    )!;
    for (const button of dialog.querySelectorAll<HTMLButtonElement>("button")) {
      expect(button.type, button.textContent?.trim()).toBe("button");
    }

    const folders = [
      {
        id: "parent",
        name: "Parent",
        parentId: null,
        children: [
          { id: "child", name: "Child", parentId: "parent", children: [] },
        ],
      },
    ];
    const controls = [
      mount(MediaMovePicker, {
        props: { folders, currentFolderId: "child" },
        attachTo: form,
      }),
      mount(MediaBreadcrumb, {
        props: { folders, currentFolderId: "child" },
        attachTo: form,
      }),
      mount(MediaFolderTree, {
        props: {
          folders,
          currentFolderId: "child",
          viewMode: "files",
          hasFrequentlyUsed: true,
          canCreateFolder: true,
        },
        attachTo: form,
      }),
    ];
    wrappers.push(...controls);
    for (const control of controls) {
      for (const button of control.findAll("button")) {
        expect((button.element as HTMLButtonElement).type).toBe("button");
        if (!(button.element as HTMLButtonElement).disabled) {
          (button.element as HTMLButtonElement).click();
        }
      }
    }
    expect(submit).not.toHaveBeenCalled();
  });

  it("hides the upload zone when create is false", async () => {
    await mountLibrary(fakeProvider());
    expect(
      document.querySelector('[data-testid="media-upload-zone"]'),
    ).not.toBeNull();

    wrappers.pop()?.unmount();
    document.body.innerHTML = "";

    await mountLibrary(fakeProvider({ create: false }));
    expect(
      document.querySelector('[data-testid="media-upload-zone"]'),
    ).toBeNull();
  });

  it("hides the folder tree and toggle when folders is false", async () => {
    await mountLibrary(fakeProvider());
    expect(
      document.querySelector('[data-testid="media-folder-toggle"]'),
    ).not.toBeNull();

    wrappers.pop()?.unmount();
    document.body.innerHTML = "";

    await mountLibrary(fakeProvider({ folders: false }));
    expect(
      document.querySelector('[data-testid="media-folder-toggle"]'),
    ).toBeNull();
    expect(
      document.querySelector('[data-testid="media-folder-tree"]'),
    ).toBeNull();
  });

  it("hides import when importFromUrl is false", async () => {
    await mountLibrary(fakeProvider());
    expect(
      document.querySelector('[data-testid="media-import-url"]'),
    ).not.toBeNull();

    wrappers.pop()?.unmount();
    document.body.innerHTML = "";

    await mountLibrary(fakeProvider({ importFromUrl: false }));
    expect(
      document.querySelector('[data-testid="media-import-url"]'),
    ).toBeNull();
  });

  it("hides edit and replace when those methods are false", async () => {
    const asset = createAsset("hero");
    await mountLibrary(
      fakeProvider({
        list: vi.fn(async () => ({ items: [asset] })),
      }),
    );
    expect(document.querySelector('[data-testid="media-edit"]')).not.toBeNull();
    expect(
      document.querySelector('[data-testid="media-replace"]'),
    ).not.toBeNull();

    wrappers.pop()?.unmount();
    document.body.innerHTML = "";

    await mountLibrary(
      fakeProvider({
        list: vi.fn(async () => ({ items: [asset] })),
        update: false,
        replace: false,
      }),
    );
    expect(document.querySelector('[data-testid="media-edit"]')).toBeNull();
    expect(document.querySelector('[data-testid="media-replace"]')).toBeNull();
  });

  it("hides delete when delete is false", async () => {
    const asset = createAsset("hero");
    await mountLibrary(
      fakeProvider({
        list: vi.fn(async () => ({ items: [asset] })),
        delete: false,
      }),
    );
    document
      .querySelector<HTMLElement>(".tpl-media-item")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await flushPromises();
    expect(document.querySelector('[data-testid="media-delete"]')).toBeNull();
  });

  it("hides the quota ring when storage is false", async () => {
    await mountLibrary(
      fakeProvider({
        storage: vi.fn(async () => ({ usedBytes: 10, limitBytes: 100 })),
      }),
    );
    expect(
      document.querySelector('[data-testid="media-storage-ring"]'),
    ).not.toBeNull();

    wrappers.pop()?.unmount();
    document.body.innerHTML = "";

    await mountLibrary(fakeProvider({ storage: false }));
    expect(
      document.querySelector('[data-testid="media-storage-ring"]'),
    ).toBeNull();
  });

  it("hides the frequently-used tab when frequentlyUsed is false", async () => {
    await mountLibrary(
      fakeProvider({
        frequentlyUsed: vi.fn(async () => [createAsset("freq")]),
      }),
    );
    document
      .querySelector<HTMLElement>('[data-testid="media-folder-toggle"]')!
      .click();
    await flushPromises();
    expect(
      document.querySelector('[data-testid="media-frequently-used"]'),
    ).not.toBeNull();

    wrappers.pop()?.unmount();
    document.body.innerHTML = "";

    await mountLibrary(fakeProvider({ frequentlyUsed: false }));
    document
      .querySelector<HTMLElement>('[data-testid="media-folder-toggle"]')!
      .click();
    await flushPromises();
    expect(
      document.querySelector('[data-testid="media-frequently-used"]'),
    ).toBeNull();
  });

  it("lists with category when accept has a single entry", async () => {
    const list = vi.fn(async () => ({ items: [] }));
    await mountLibrary(fakeProvider({ list }), { accept: ["images"] });

    expect(list).toHaveBeenCalledWith({ category: "images" });
  });

  it("keeps the root's border inside its inline 100% size", async () => {
    // The chrome reset matches descendants of `.tpl` only, so the root sizes
    // itself. Content-box made it 2px larger than its container on a host
    // without a reset. The bare-page e2e measures the geometry.
    const wrapper = await mountLibrary(fakeProvider());
    const root = wrapper.element as HTMLElement;

    expect(root.classList.contains("tpl")).toBe(true);
    expect(root.classList.contains("tpl:box-border")).toBe(true);
    expect(root.style.width).toBe("100%");
    expect(root.style.height).toBe("100%");
    // happy-dom misparses a `border` shorthand holding `var()`, and Vue writes
    // the style through it, so read the authored value from the source.
    expect(readSrc("standalone/MediaLibrary.vue")).toContain(
      "border: 1px solid var(--tpl-border);",
    );
  });

  it("omits Select unless onSelect is passed, then emits the preview asset", async () => {
    const asset = createAsset("hero");
    const onSelect = vi.fn();
    await mountLibrary(
      fakeProvider({
        list: vi.fn(async () => ({ items: [asset] })),
      }),
    );
    expect(document.querySelector('[data-testid="media-select"]')).toBeNull();

    wrappers.pop()?.unmount();
    document.body.innerHTML = "";

    await mountLibrary(
      fakeProvider({
        list: vi.fn(async () => ({ items: [asset] })),
      }),
      { onSelect },
    );

    const select = document.querySelector<HTMLButtonElement>(
      '[data-testid="media-select"]',
    );
    expect(select).not.toBeNull();
    expect(select!.disabled).toBe(true);

    document
      .querySelector<HTMLElement>(".tpl-media-item")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await flushPromises();
    expect(select!.disabled).toBe(false);

    select!.click();
    await flushPromises();
    expect(onSelect).toHaveBeenCalledWith(asset);
  });
});
