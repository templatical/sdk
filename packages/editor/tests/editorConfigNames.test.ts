// @vitest-environment happy-dom
//
// Each renamed init() key has to cross Editor.vue's hand-built config literal.
// Omitting a key there is legal TypeScript and leaves the feature inert.
// These cases mount the real Editor.vue (or init(), which mounts it) and
// assert what the author sees.
import { afterEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import {
  createDefaultTemplateContent,
  createHtmlBlock,
  createImageBlock,
  createSocialBlock,
  createTitleBlock,
  type CollaborationHandlers,
  type CollaborationProvider,
  type TemplateContent,
} from "@templatical/types";
import { init } from "../src/index";
import Editor from "../src/Editor.vue";
import { useFonts } from "../src/composables";
import { loadTranslations } from "../src/i18n";

function stubMatchMedia(matches: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

async function mountEditor(config: Record<string, unknown> = {}) {
  const translations = await loadTranslations("en");
  return mount(Editor, {
    props: {
      config: {
        container: document.createElement("div"),
        content: createDefaultTemplateContent(),
        ...config,
      },
      translations,
      fontsManager: useFonts(undefined),
    } as never,
    global: { stubs: { teleport: true } },
  });
}

async function settle(): Promise<void> {
  await nextTick();
  await vi.dynamicImportSettled();
  await flushPromises();
}

const mounted: VueWrapper[] = [];
const containers: HTMLElement[] = [];

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  for (const container of containers.splice(0)) container.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("uiLocale reaches the chrome through init's config", () => {
  it("formats the header timestamp in uiLocale and leaves the template language alone", async () => {
    const iso = "2020-03-04T15:30:00.000Z";
    const content = createDefaultTemplateContent();
    const translations = await loadTranslations("de");
    const wrapper = mount(Editor, {
      props: {
        config: {
          container: document.createElement("div"),
          content,
          uiLocale: "de",
          templates: {
            load: async (id: string) => ({
              id,
              name: "Hallo",
              updatedAt: iso,
              content,
            }),
            create: false,
            save: false,
          },
        },
        translations,
        fontsManager: useFonts(undefined),
      } as never,
      global: { stubs: { teleport: true } },
    });
    mounted.push(wrapper);
    await (
      wrapper.vm as unknown as { load: (id: string) => Promise<unknown> }
    ).load("tpl-1");
    await settle();

    const stamp = wrapper.get('[data-testid="template-timestamp"]');
    expect(stamp.attributes("title")).toBe(new Date(iso).toLocaleString("de"));
    expect(stamp.text()).toContain("Aktualisiert");
    expect(
      (wrapper.vm as unknown as { getLocale: () => string }).getLocale(),
    ).toBe("en");
  });
});

describe("themeOverrides reaches the editor root through Editor.vue", () => {
  it("inlines primarySubtle as --tpl-primary-subtle", async () => {
    const wrapper = await mountEditor({
      themeOverrides: { primarySubtle: "rgb(255, 228, 230)" },
    });
    mounted.push(wrapper);
    await settle();

    expect(
      wrapper.get(".tpl").element.style.getPropertyValue("--tpl-primary-subtle"),
    ).toBe("rgb(255, 228, 230)");
  });
});

describe("setUiTheme on the real Editor.vue", () => {
  it("switches the rendered theme and is the exposed method", async () => {
    const wrapper = await mountEditor();
    mounted.push(wrapper);
    const api = wrapper.vm as unknown as {
      setUiTheme?: (uiTheme: "light" | "dark" | "auto") => void;
      setTheme?: (theme: string) => void;
    };
    expect(typeof api.setUiTheme).toBe("function");
    expect(api.setTheme).toBeUndefined();
    api.setUiTheme!("dark");
    await nextTick();
    expect(wrapper.get(".tpl").attributes("data-tpl-theme")).toBe("dark");
  });
});

describe("media.onRequest reaches Browse through init's config", () => {
  function imageContent(): TemplateContent {
    const content = createDefaultTemplateContent();
    content.blocks = [createImageBlock({ id: "photo", src: "" })];
    return content;
  }

  it("fills the image from media.onRequest and does not open the library", async () => {
    const onRequest = vi.fn(async () => ({
      url: "https://cdn.example/picked.png",
      alt: "Picked",
    }));
    const wrapper = await mountEditor({
      content: imageContent(),
      media: { onRequest },
    });
    mounted.push(wrapper);
    await settle();

    const browse = wrapper
      .findAll("button")
      .find((button) => button.text().includes("Browse Media"));
    expect(browse).toBeTruthy();
    await browse!.trigger("click");
    await settle();

    expect(onRequest).toHaveBeenCalledWith({ accept: ["images"] });
    expect(wrapper.get('[data-block-id="photo"] img').attributes("src")).toBe(
      "https://cdn.example/picked.png",
    );
    expect(wrapper.find('[data-testid="media-library-modal"]').exists()).toBe(
      false,
    );
  });

  it("lets media.onRequest win over a provider that can list", async () => {
    const onRequest = vi.fn(async () => ({
      url: "https://cdn.example/host.png",
      alt: "Host",
    }));
    const list = vi.fn(async () => ({ items: [] }));
    const wrapper = await mountEditor({
      content: imageContent(),
      media: {
        list,
        create: false,
        update: false,
        delete: false,
        folders: false,
        replace: false,
        importFromUrl: false,
        checkUsage: false,
        frequentlyUsed: false,
        storage: false,
        onRequest,
      },
    });
    mounted.push(wrapper);
    await settle();

    const browse = wrapper
      .findAll("button")
      .find((button) => button.text().includes("Browse Media"));
    await browse!.trigger("click");
    await settle();

    expect(onRequest).toHaveBeenCalledTimes(1);
    expect(list).not.toHaveBeenCalled();
    expect(wrapper.get('[data-block-id="photo"] img').attributes("src")).toBe(
      "https://cdn.example/host.png",
    );
  });
});

describe("collaboration.onRemoteChange reaches the canvas through init's config", () => {
  it("applies another session's edit and reports that batch", async () => {
    const content = createDefaultTemplateContent();
    content.blocks = [createTitleBlock({ id: "t1", content: "Hello" })];
    const onRemoteChange = vi.fn();
    let handlers: CollaborationHandlers | undefined;
    const collaboration: CollaborationProvider = {
      join: vi.fn(async (_templateId, _session, next) => {
        handlers = next;
        return { revision: 0, locks: [], members: [], leave: () => {} };
      }),
      submit: vi.fn(async () => ({ revision: 1 })),
      operationsAfter: vi.fn(async () => ({ revision: 0, batches: [] })),
      locks: false,
      onRemoteChange,
    };
    const wrapper = await mountEditor({
      content,
      user: { id: "u-1", name: "Ada" },
      templates: {
        load: async (id: string) => ({ id, revision: 0, content }),
        create: false,
        save: false,
      },
      collaboration,
    });
    mounted.push(wrapper);
    await (
      wrapper.vm as unknown as { load: (id: string) => Promise<unknown> }
    ).load("tpl-1");
    await settle();

    const actor = {
      type: "user" as const,
      id: "u-2",
      name: "Grace",
      sessionId: "s-grace",
    };
    const op = {
      op: "updateBlock" as const,
      blockId: "t1",
      set: { content: "Remote headline" },
    };
    handlers!.onBatch({
      revision: 1,
      batchId: "b-1",
      schemaVersion: content.schemaVersion,
      origin: "edit",
      actor,
      ops: [op],
    });
    await settle();

    expect(wrapper.get('[data-block-id="t1"]').text()).toContain(
      "Remote headline",
    );
    expect(onRemoteChange).toHaveBeenCalledWith({
      actor,
      locale: null,
      ops: [op],
    });
  });
});

describe("chrome reaches the editor through init's config", () => {
  it("hides the footer, the small-screen notice and Mobile together", async () => {
    stubMatchMedia(true);
    const content = createDefaultTemplateContent();
    content.blocks = [createTitleBlock({ id: "ticket-title", content: "Ticket" })];
    const wrapper = await mountEditor({
      content,
      chrome: {
        branding: false,
        smallScreenNotice: false,
        mobileOverrides: false,
      },
    });
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-block-id="ticket-title"]').trigger("click");
    await settle();

    expect(wrapper.text()).not.toContain("Powered by");
    expect(wrapper.find('[data-testid="small-screen-notice"]').exists()).toBe(
      false,
    );
    expect(wrapper.find('[data-testid="block-settings-mobile"]').exists()).toBe(
      false,
    );
  });

  it("shows the footer, the small-screen notice and Mobile when chrome is omitted", async () => {
    stubMatchMedia(true);
    const content = createDefaultTemplateContent();
    content.blocks = [createTitleBlock({ id: "ticket-title", content: "Ticket" })];
    const wrapper = await mountEditor({ content });
    mounted.push(wrapper);
    await settle();
    await wrapper.get('[data-block-id="ticket-title"]').trigger("click");
    await settle();

    expect(wrapper.text()).toContain("Powered by Templatical");
    expect(wrapper.find('[data-testid="small-screen-notice"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-testid="block-settings-mobile"]').exists()).toBe(
      true,
    );
  });
});

describe("render.socialIconsBaseUrl reaches exported MJML through init", () => {
  it("writes the host base URL into the social icon src", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    containers.push(container);
    const content = createDefaultTemplateContent();
    content.blocks = [
      createSocialBlock({
        id: "social-1",
        icons: [{ platform: "twitter", url: "https://x.com/templatical" }],
      }),
    ];
    const editor = await init({
      container,
      shadowDom: false,
      content,
      render: { socialIconsBaseUrl: "https://cdn.example.com/social" },
    });
    const mjml = await editor.toMjml();
    expect(mjml).toContain(
      "https://cdn.example.com/social/solid/twitter.png",
    );
    expect(mjml).not.toContain("cdn.jsdelivr.net");
    editor.unmount();
  });
});

describe("htmlBlockPreview is a boolean on the real Editor.vue", () => {
  function htmlContent(): TemplateContent {
    const content = createDefaultTemplateContent();
    content.blocks = [
      createHtmlBlock({ id: "html-1", content: "<p>Live preview</p>" }),
    ];
    return content;
  }

  it("renders the sandboxed iframe when the flag is true", async () => {
    const wrapper = await mountEditor({
      content: htmlContent(),
      htmlBlockPreview: true,
    });
    mounted.push(wrapper);
    await settle();
    const frame = wrapper.get('[data-block-id="html-1"] iframe');
    expect(frame.attributes("sandbox")).toBe("allow-same-origin");
    expect(frame.attributes("srcdoc")).toContain("Live preview");
  });

  it("keeps the placeholder when the flag is omitted", async () => {
    const wrapper = await mountEditor({ content: htmlContent() });
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-block-id="html-1"] iframe').exists()).toBe(
      false,
    );
    expect(wrapper.get('[data-block-id="html-1"]').text()).toContain(
      "Custom HTML block",
    );
  });

  it("ignores the removed object form", async () => {
    const wrapper = await mountEditor({
      content: htmlContent(),
      htmlBlockPreview: { enabled: true },
    });
    mounted.push(wrapper);
    await settle();
    expect(wrapper.find('[data-block-id="html-1"] iframe').exists()).toBe(
      false,
    );
  });
});

describe("paletteBlocks: [] reaches an empty palette through init's config", () => {
  it("renders no palette entries for an empty array", async () => {
    const wrapper = await mountEditor({ paletteBlocks: [] });
    mounted.push(wrapper);
    await settle();
    expect(wrapper.findAll("button[data-palette-type]")).toEqual([]);
  });

  it("renders the default palette when the key is omitted", async () => {
    const wrapper = await mountEditor();
    mounted.push(wrapper);
    await settle();
    const types = wrapper
      .findAll("button[data-palette-type]")
      .map((button) => button.attributes("data-palette-type"));
    expect(types).toContain("section");
    expect(types).toContain("image");
    expect(types).toContain("button");
  });
});
