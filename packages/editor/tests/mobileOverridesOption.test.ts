// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { nextTick } from "vue";
import {
  createDefaultTemplateContent,
  createTitleBlock,
  type TemplateContent,
} from "@templatical/types";
import { renderToMjml } from "@templatical/renderer";
import Editor from "../src/Editor.vue";
import { useFonts } from "../src/composables";
import { loadTranslations } from "../src/i18n";

function template(): TemplateContent {
  const content = createDefaultTemplateContent();
  content.blocks = [
    createTitleBlock({ id: "ticket-title", content: "Ticket" }),
  ];
  return content;
}

async function mountEditor(
  config: Record<string, unknown>,
  content = template(),
) {
  const translations = await loadTranslations("en");
  const wrapper = mount(Editor, {
    props: {
      config: { container: document.createElement("div"), content, ...config },
      translations,
      fontsManager: useFonts(undefined),
    } as never,
    global: { stubs: { teleport: true } },
  });
  await nextTick();
  await vi.dynamicImportSettled();
  await flushPromises();
  await wrapper.get('[data-block-id="ticket-title"]').trigger("click");
  await nextTick();
  await vi.dynamicImportSettled();
  await flushPromises();
  return wrapper;
}

describe("mobileOverrides config reaches the selected block panel", () => {
  it("hides Mobile when false", async () => {
    const wrapper = await mountEditor({ chrome: { mobileOverrides: false } });
    expect(wrapper.find('[data-testid="block-settings-mobile"]').exists()).toBe(
      false,
    );
  });

  it("shows Mobile when omitted", async () => {
    const wrapper = await mountEditor({});
    expect(wrapper.find('[data-testid="block-settings-mobile"]').exists()).toBe(
      true,
    );
  });

  it("shows Mobile when true", async () => {
    const wrapper = await mountEditor({ chrome: { mobileOverrides: true } });
    expect(wrapper.find('[data-testid="block-settings-mobile"]').exists()).toBe(
      true,
    );
  });

  it("keeps Mobile when only the header viewport toggle is hidden", async () => {
    const wrapper = await mountEditor({ header: { viewportToggle: false } });
    expect(wrapper.find('[data-testid="block-settings-mobile"]').exists()).toBe(
      true,
    );
  });

  it("keeps stored mobile values in content and renderer output", async () => {
    const content = template();
    content.blocks[0].mobile = { fontSize: 22 };
    const wrapper = await mountEditor({ chrome: { mobileOverrides: false } }, content);
    const exposed = wrapper.vm as unknown as {
      getContent: () => TemplateContent;
    };
    const stored = exposed.getContent();
    expect(stored.blocks[0].mobile).toEqual({ fontSize: 22 });
    expect(stored).toEqual(content);
    const mjml = await renderToMjml(stored);
    expect(mjml).toContain(
      ".tpl-m-ticket-title * { font-size: 22px !important; }",
    );
  });
});
