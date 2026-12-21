// @vitest-environment happy-dom
import "./dom-stubs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import type { FakeChunk } from "./helpers/fakeChunk";
import { mountEditor } from "./helpers/mount";

const chunks = vi.hoisted(() => ({}) as { chat: FakeChunk });

vi.mock("../src/lazyChunks", async () => {
  const { defineComponent, h } = await import("vue");
  const { fakeChunk } = await import("./helpers/fakeChunk");
  chunks.chat = fakeChunk(
    defineComponent({
      name: "AiChatPanelStub",
      props: { feature: Object },
      emits: ["close"],
      setup: () => () => h("div", { "data-testid": "ai-panel-chat" }),
    }),
  );
  return { aiChatPanelChunk: chunks.chat };
});

import AiPanels from "../src/components/ai/AiPanels.vue";
import type { UseAiFeatureReturn } from "../src/composables/useAiFeature";

describe("AiPanels while the chat chunk downloads", () => {
  beforeEach(() => chunks.chat.reset());

  function setup() {
    const panel = ref<string | null>(null);
    const close = vi.fn(() => {
      panel.value = null;
    });
    const feature = { panel, close } as unknown as UseAiFeatureReturn;
    const wrapper = mountEditor(AiPanels, {
      attachTo: document.body,
      props: { feature },
      global: { stubs: { transition: false } },
    } as never);
    return { wrapper, panel, close };
  }

  it("shows the chat panel's frame with its AI header and a loading status", async () => {
    const { wrapper, panel } = setup();
    panel.value = "chat";
    await flushPromises();

    expect(chunks.chat.prefetch).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[data-testid="ai-panel-chat"]').exists()).toBe(false);
    const frame = wrapper.get('[data-testid="ai-panel-loading"]');
    // The frame keeps the AI disclosure in its header (EU AI Act Art. 50).
    expect(frame.get('[data-testid="ai-panel-title"]').text()).toBe(
      "ai.chat.title",
    );
    expect(frame.get('[data-testid="ai-panel-subtitle"]').text()).toBe(
      "ai.chat.notice",
    );
    expect(frame.get('[role="status"]').attributes("aria-label")).toBe(
      "loading.status",
    );
  });

  it("closes from the frame's close button", async () => {
    const { wrapper, panel, close } = setup();
    panel.value = "chat";
    await flushPromises();

    await wrapper.get('[data-testid="ai-panel-close"]').trigger("click");
    expect(close).toHaveBeenCalledTimes(1);
    expect(panel.value).toBe(null);
  });

  it("replaces the frame with the chat once it lands", async () => {
    const { wrapper, panel } = setup();
    panel.value = "chat";
    await flushPromises();
    await chunks.chat.finish();

    await vi.waitFor(() =>
      expect(wrapper.find('[data-testid="ai-panel-chat"]').exists()).toBe(true),
    );
    expect(wrapper.find('[data-testid="ai-panel-loading"]').exists()).toBe(
      false,
    );
  });

  it("opens the chat directly when its chunk is already in memory", async () => {
    await chunks.chat.finish();
    const { wrapper, panel } = setup();
    panel.value = "chat";
    await flushPromises();

    expect(wrapper.find('[data-testid="ai-panel-chat"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="ai-panel-loading"]').exists()).toBe(
      false,
    );
  });
});
