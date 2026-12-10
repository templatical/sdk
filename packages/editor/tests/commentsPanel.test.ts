// @vitest-environment happy-dom
import "./dom-stubs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { flushPromises } from "@vue/test-utils";
import type { FakeChunk } from "./helpers/fakeChunk";
import { mountEditor } from "./helpers/mount";

const chunks = vi.hoisted(() => ({}) as { comments: FakeChunk });

vi.mock("../src/lazyChunks", async () => {
  const { defineComponent, h } = await import("vue");
  const { fakeChunk } = await import("./helpers/fakeChunk");
  chunks.comments = fakeChunk(
    defineComponent({
      name: "CommentsSidebarStub",
      props: { visible: Boolean, feature: Object },
      emits: ["close"],
      setup(props, { emit }) {
        return () =>
          h("div", {
            "data-testid": "comments-sidebar",
            "data-visible": String(props.visible),
            onClick: () => emit("close"),
          });
      },
    }),
  );
  return { commentsSidebarChunk: chunks.comments };
});

import CommentsPanel from "../src/components/CommentsPanel.vue";
import type { UseCommentsFeatureReturn } from "../src/composables/useCommentsFeature";

/**
 * The slide wraps the `v-if` that mounts the sidebar: inside the sidebar it
 * would mount already visible (no enter) and unmount with it (no leave). While
 * the sidebar's chunk downloads, its loading frame takes that slide instead.
 */
describe("CommentsPanel", () => {
  beforeEach(() => chunks.comments.reset());

  function setup() {
    const isOpen = ref(false);
    const close = vi.fn(() => {
      isOpen.value = false;
    });
    const feature = { isOpen, close } as unknown as UseCommentsFeatureReturn;
    const wrapper = mountEditor(CommentsPanel, {
      attachTo: document.body,
      props: { feature },
      global: { stubs: { transition: false } },
    } as never);
    // Vue drops the enter class once the (absent, in happy-dom) animation
    // ends, so record classes as nodes are inserted.
    const insertedWith = new Map<string, string[]>();
    const observer = new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes)
          if (node instanceof HTMLElement)
            insertedWith.set(node.dataset.testid ?? "", [...node.classList]);
    });
    observer.observe(wrapper.element.parentElement!, {
      childList: true,
      subtree: true,
    });
    return { wrapper, isOpen, close, insertedWith, observer };
  }

  const shell = '[data-testid="comments-sidebar-loading"]';
  const sidebar = '[data-testid="comments-sidebar"]';

  it("slides the sidebar itself in when its chunk is already in memory", async () => {
    await chunks.comments.finish();
    const { wrapper, isOpen, insertedWith, observer } = setup();
    expect(wrapper.find(sidebar).exists()).toBe(false);

    isOpen.value = true;
    await flushPromises();

    expect(wrapper.get(sidebar).attributes("data-visible")).toBe("true");
    expect(wrapper.find(shell).exists()).toBe(false);
    observer.disconnect();
    expect(insertedWith.get("comments-sidebar")).toContain(
      "tpl-panel-enter-active",
    );
  });

  it("slides the loading frame in while the chunk downloads, and fetches it", async () => {
    const { wrapper, isOpen, insertedWith, observer } = setup();

    isOpen.value = true;
    await flushPromises();

    expect(chunks.comments.prefetch).toHaveBeenCalledTimes(1);
    expect(wrapper.find(sidebar).exists()).toBe(false);
    const frame = wrapper.get(shell);
    expect(frame.attributes("aria-label")).toBe("comments.title");
    expect(frame.get('[role="status"]').attributes("aria-busy")).toBe("true");
    observer.disconnect();
    expect(insertedWith.get("comments-sidebar-loading")).toContain(
      "tpl-panel-enter-active",
    );
  });

  it("replaces the loading frame in place once the chunk lands", async () => {
    const { wrapper, isOpen, insertedWith, observer } = setup();
    isOpen.value = true;
    await flushPromises();
    // Let the frame's slide finish (it reports through `after-enter`).
    await vi.waitFor(() =>
      expect(
        wrapper.get(shell).classes().includes("tpl-panel-enter-active"),
      ).toBe(false),
    );

    await chunks.comments.finish();
    await flushPromises();

    expect(wrapper.find(shell).exists()).toBe(false);
    expect(wrapper.get(sidebar).attributes("data-visible")).toBe("true");
    observer.disconnect();
    // In place: no second slide.
    expect(insertedWith.get("comments-sidebar")).not.toContain(
      "tpl-panel-enter-active",
    );
  });

  it("closes the feature from the loading frame's close button", async () => {
    const { wrapper, isOpen, close } = setup();
    isOpen.value = true;
    await flushPromises();

    await wrapper
      .get(shell)
      .get('button[aria-label="comments.close"]')
      .trigger("click");

    expect(close).toHaveBeenCalledTimes(1);
    expect(isOpen.value).toBe(false);
  });

  it("closes the feature when the sidebar asks to close", async () => {
    await chunks.comments.finish();
    const { wrapper, isOpen, close } = setup();
    isOpen.value = true;
    await flushPromises();

    await wrapper.get(sidebar).trigger("click");

    expect(close).toHaveBeenCalledTimes(1);
    expect(isOpen.value).toBe(false);
  });
});
