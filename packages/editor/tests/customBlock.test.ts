// @vitest-environment jsdom
import "./dom-stubs";
import { describe, expect, it, vi } from "vitest";
import { computed, nextTick, ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import { createCustomBlock } from "@templatical/types";
import type { CustomBlockDefinition } from "@templatical/types";
import CustomBlock from "../src/components/blocks/CustomBlock.vue";
import { collaboratorLock } from "./helpers/collaboratorLock";
import { mountEditor } from "./helpers/mount";
import {
  BLOCK_REGISTRY_KEY,
  MERGE_TAGS_KEY,
  TRANSLATIONS_KEY,
  USE_MERGE_TAG_SAMPLES_KEY,
} from "../src/keys";
import { useBlockRegistry } from "../src/composables/useBlockRegistry";
import en from "../src/i18n/locales/en";

function definition(
  overrides: Partial<CustomBlockDefinition> = {},
): CustomBlockDefinition {
  return {
    type: "hero",
    name: "Hero",
    template: "<div>{{ title }}</div>",
    fields: [{ key: "title", label: "Title", type: "text" }],
    ...overrides,
  };
}

function mountCustom(
  def: CustomBlockDefinition | undefined,
  opts: {
    fieldValues?: Record<string, unknown>;
    dataSourceFetched?: boolean;
    render?: (block: {
      fieldValues: Record<string, unknown>;
    }) => Promise<string>;
    useSamples?: boolean;
    mergeTags?: Array<{ value: string; sample?: string; label?: string }>;
    lock?: { locale: string | null } | null;
  } = {},
) {
  const block = createCustomBlock(def ?? definition());
  if (opts.fieldValues) {
    block.fieldValues = { ...block.fieldValues, ...opts.fieldValues };
  }
  if (opts.dataSourceFetched !== undefined) {
    block.dataSourceFetched = opts.dataSourceFetched;
  }

  const renderCustomBlockForCanvas = vi.fn(
    opts.render ??
      (async (b: { fieldValues: Record<string, unknown> }) =>
        `<p>${String(b.fieldValues.title ?? "")}</p>`),
  );

  const collaborator = collaboratorLock(block.id, opts.lock ?? null);
  const wrapper = mountEditor(CustomBlock, {
    props: { block, viewport: "desktop" },
    provides: {
      ...collaborator.provides,
      [TRANSLATIONS_KEY]: en,
      [BLOCK_REGISTRY_KEY]: {
        getDefinition: (type: string) =>
          def && type === def.type ? def : undefined,
        renderCustomBlockForCanvas,
      },
      [USE_MERGE_TAG_SAMPLES_KEY]: computed(() => opts.useSamples === true),
      [MERGE_TAGS_KEY]: ref(
        opts.mergeTags ?? [
          { value: "first_name", sample: "Ada", label: "First" },
        ],
      ),
    },
  });

  return { wrapper, block, renderCustomBlockForCanvas, ...collaborator };
}

describe("CustomBlock canvas", () => {
  it("shows the missing-definition state when the type is unknown", () => {
    const { wrapper } = mountCustom(undefined);
    expect(wrapper.text()).toContain(en.customBlocks.definitionNotFound);
  });

  it("renders the registry HTML", async () => {
    const { wrapper } = mountCustom(definition(), {
      fieldValues: { title: "Hello" },
    });
    await flushPromises();
    expect(wrapper.html()).toContain("<p>Hello</p>");
  });

  it("sanitizes raw field HTML at the canvas sink", async () => {
    const def = definition({ template: "<div>{{ title | raw }}</div>" });
    const registry = useBlockRegistry();
    registry.registerCustom(def, CustomBlock);
    const { wrapper } = mountCustom(def, {
      fieldValues: {
        title:
          '<img src="x" onerror="window.__x=1"><a href="javascript:alert(1)">Link</a>',
      },
      render: (block) =>
        registry.renderCustomBlockForCanvas({ ...createCustomBlock(def), ...block }),
    });
    await vi.waitFor(() => expect(wrapper.find("img").exists()).toBe(true));
    expect(wrapper.find("img").attributes()).toEqual({ src: "x" });
    expect(wrapper.find("a").attributes()).toEqual({});
    expect(wrapper.find("a").text()).toBe("Link");
    wrapper.unmount();
  });

  it("sanitizes a raw advisory field only on the canvas and keeps table and SVG markup", async () => {
    const payload =
      "<noscript><!--</noscript><img src=x onerror=window.fire(1)>--></noscript>";
    const def = definition({
      template:
        '<div><table><tbody><tr><td>Cell</td></tr></tbody></table><svg viewBox="0 0 10 10"><path d="M0 0L10 10"></path></svg>{{ title | raw }}</div>',
    });
    const registry = useBlockRegistry();
    registry.registerCustom(def, CustomBlock);
    const block = createCustomBlock(def);
    block.fieldValues.title = payload;
    expect(await registry.renderCustomBlock(block)).toContain(payload);

    const { wrapper } = mountCustom(def, {
      fieldValues: { title: payload },
      render: (value) =>
        registry.renderCustomBlockForCanvas({ ...createCustomBlock(def), ...value }),
    });
    await vi.waitFor(() =>
      expect(wrapper.find("table td").text()).toBe("Cell"),
    );
    expect(wrapper.find("img").exists()).toBe(false);
    expect(wrapper.html()).not.toContain("onerror");
    expect(wrapper.find("svg path").attributes("d")).toBe("M0 0L10 10");
    wrapper.unmount();
  });

  it("shows escaped field text as the literal value", async () => {
    const def = definition();
    const registry = useBlockRegistry();
    registry.registerCustom(def, CustomBlock);
    const title = '<script>alert(1)</script> & "quoted"';
    const { wrapper } = mountCustom(def, {
      fieldValues: { title },
      render: (block) =>
        registry.renderCustomBlockForCanvas({ ...createCustomBlock(def), ...block }),
    });
    await vi.waitFor(() => expect(wrapper.text()).toBe(title));
    expect(wrapper.find("script").exists()).toBe(false);
    expect(wrapper.findAll("div").at(-1)!.element.innerHTML).toBe(
      '&lt;script&gt;alert(1)&lt;/script&gt; &amp; "quoted"',
    );
    wrapper.unmount();
  });

  it("shows the render-error state when the renderer throws", async () => {
    const { wrapper } = mountCustom(definition(), {
      render: async () => {
        throw new Error("boom");
      },
    });
    await flushPromises();
    expect(wrapper.text()).toContain(en.customBlocks.renderError);
  });

  it("treats a liquid error string as a failed render", async () => {
    const { wrapper } = mountCustom(definition(), {
      render: async () => "Template render error: unknown filter",
    });
    await flushPromises();
    expect(wrapper.text()).toContain(en.customBlocks.renderError);
  });

  it("overlays a data-source fetch until the block is fetched", async () => {
    const onFetch = vi.fn(async () => ({ title: "from-api" }));
    const def = definition({
      dataSource: { label: en.customBlocks.dataSource.fetchButton, onFetch },
    });
    const { wrapper } = mountCustom(def, { dataSourceFetched: false });
    await nextTick();

    const cta = wrapper
      .findAll("button")
      .find((b) => b.text().includes(en.customBlocks.dataSource.fetchButton));
    expect(cta).toBeTruthy();
    await cta!.trigger("click");
    await nextTick();
    expect(onFetch).toHaveBeenCalled();
  });

  describe("fetching under another collaborator's lock", () => {
    function setup(lock: { locale: string | null } | null) {
      let finish!: (result: Record<string, unknown>) => void;
      const onFetch = vi.fn(
        () =>
          new Promise<Record<string, unknown>>((resolve) => (finish = resolve)),
      );
      const mounted = mountCustom(
        definition({ dataSource: { label: "Fetch", onFetch } }),
        { dataSourceFetched: false, lock },
      );
      return {
        ...mounted,
        onFetch,
        finish: (result: Record<string, unknown>) => finish(result),
      };
    }

    it("disables the button until the lock is gone", async () => {
      const { wrapper, heldLock, onFetch } = setup({ locale: null });
      const button = wrapper.get("button");
      expect(button.text()).toBe("Fetch");
      expect(button.attributes("disabled")).toBe("");
      await button.trigger("click");
      expect(onFetch).not.toHaveBeenCalled();

      heldLock.value = null;
      await nextTick();
      expect(button.attributes("disabled")).toBeUndefined();
      await button.trigger("click");
      expect(onFetch).toHaveBeenCalledTimes(1);
    });

    it("stays usable under a lock on another language, until that one is open", async () => {
      const { wrapper, activeLocale } = setup({ locale: "fr" });
      expect(wrapper.get("button").attributes("disabled")).toBeUndefined();

      activeLocale.value = "fr";
      await nextTick();
      expect(wrapper.get("button").attributes("disabled")).toBe("");
    });

    // The collaboration engine decides: it saves the result, or refuses it and
    // tells the user who holds the block. Dropping it here would say nothing.
    it("still submits a fetch that was running when the lock came", async () => {
      const { wrapper, heldLock, finish } = setup(null);
      await wrapper.get("button").trigger("click");
      heldLock.value = { locale: null };
      await nextTick();

      finish({ title: "from-api" });
      await flushPromises();
      expect(wrapper.emitted("fetchData")).toEqual([
        [{ fieldValues: { title: "from-api" }, dataSourceFetched: true }],
      ]);
    });
  });

  it("substitutes sample values into string fields for the renderer", async () => {
    const { renderCustomBlockForCanvas } = mountCustom(definition(), {
      fieldValues: { title: "{{first_name}}" },
      useSamples: true,
      mergeTags: [{ value: "{{first_name}}", sample: "Ada", label: "First" }],
    });
    await flushPromises();

    expect(renderCustomBlockForCanvas).toHaveBeenCalled();
    const handed = renderCustomBlockForCanvas.mock.calls[0][0];
    expect(handed.fieldValues.title).toBe("Ada");
  });

  it("renders the placeholder with field values and substitutes Sample mode values", async () => {
    const def = definition({
      template: '<img src="{{ title }}" alt="email">',
      placeholderTemplate: '<img src="https://example.test/{{ title }}.png" alt="sample">',
    });
    const registry = useBlockRegistry();
    registry.registerCustom(def, CustomBlock);
    const { wrapper } = mountCustom(def, {
      fieldValues: { title: "{{first_name}}" },
      useSamples: true,
      mergeTags: [{ value: "{{first_name}}", sample: "Ada", label: "First" }],
      render: (block) => registry.renderCustomBlockForCanvas({ ...createCustomBlock(def), ...block }),
    });
    await vi.waitFor(() => expect(wrapper.find("img").attributes("src")).toBe("https://example.test/Ada.png"));
    expect(wrapper.find("img").attributes("alt")).toBe("sample");
    wrapper.unmount();
  });
});
