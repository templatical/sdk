// @vitest-environment happy-dom
import "./dom-stubs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import type { FakeChunk } from "./helpers/fakeChunk";
import { mountEditor } from "./helpers/mount";
import { POPOVER_ROOT_KEY } from "../src/keys";
import { LOADING_SHELL_DELAY_MS } from "../src/composables/useLazySurface";

const chunks = vi.hoisted(
  () => ({}) as { testEmail: FakeChunk; media: FakeChunk },
);

vi.mock("../src/lazyChunks", async () => {
  const { defineComponent, h } = await import("vue");
  const { fakeChunk } = await import("./helpers/fakeChunk");
  const TplModal = (await import("../src/components/TplModal.vue")).default;
  // A real `TplModal` with a `tpl-scale-in` panel, like every dialog here.
  chunks.testEmail = fakeChunk(
    defineComponent({
      name: "TestEmailModalStub",
      props: { visible: Boolean },
      emits: ["close"],
      setup(props, { emit }) {
        return () =>
          h(
            TplModal,
            { visible: props.visible, onClose: () => emit("close") },
            () =>
              h("div", {
                class: "tpl-scale-in",
                "data-testid": "test-email-dialog",
              }),
          );
      },
    }),
  );
  chunks.media = fakeChunk(
    defineComponent({
      name: "MediaLibraryModalStub",
      props: {
        visible: Boolean,
        skipEntrance: Boolean,
        uiLocale: String,
        uiTheme: String,
      },
      emits: ["close", "ready", "select"],
      setup: () => () => h("div", { "data-testid": "media-library-modal" }),
    }),
  );
  return {
    testEmailModalChunk: chunks.testEmail,
    mediaLibraryModalChunk: chunks.media,
  };
});

import TestEmailPanel from "../src/components/TestEmailPanel.vue";
import MediaPanels from "../src/components/MediaPanels.vue";

function popoverRoot(): HTMLElement {
  const root = document.createElement("div");
  document.body.appendChild(root);
  return root;
}

const shellSelector = '[data-testid="dialog-loading"]';

describe("a lazily loaded dialog (TestEmailPanel)", () => {
  let wrapper: VueWrapper<any> | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    chunks.testEmail.reset();
  });
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  function setup() {
    const root = popoverRoot();
    const isModalOpen = ref(false);
    const close = vi.fn(() => {
      isModalOpen.value = false;
    });
    const feature = {
      isModalOpen,
      close,
      allowedRecipients: ref(undefined),
      defaultRecipient: ref(undefined),
      isSending: ref(false),
      justSent: ref(false),
      error: ref(null),
      send: vi.fn(),
    };
    wrapper = mountEditor(TestEmailPanel, {
      attachTo: document.body,
      props: { feature },
      provides: { [POPOVER_ROOT_KEY]: ref(root) },
    } as never);
    return { root, isModalOpen, close };
  }

  it("shows nothing before the delay, then a loading frame at the dialog's width", async () => {
    const { root, isModalOpen } = setup();
    isModalOpen.value = true;
    await nextTick();
    expect(chunks.testEmail.prefetch).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS - 1);
    await nextTick();
    expect(root.querySelector(shellSelector)).toBe(null);

    vi.advanceTimersByTime(1);
    await flushPromises();
    const frame = root.querySelector<HTMLElement>(shellSelector)!;
    expect(frame.getAttribute("role")).toBe("dialog");
    // It takes focus itself, so Escape on the backdrop reaches it.
    expect(document.activeElement).toBe(frame);
    expect(frame.classList.contains("tpl:w-3xl")).toBe(true);
    expect(
      frame.querySelector('[role="status"]')!.getAttribute("aria-label"),
    ).toBe("loading.status");
  });

  it("names the frame and keeps Tab and Shift+Tab inside it", async () => {
    const { root, isModalOpen } = setup();
    isModalOpen.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await nextTick();

    const frame = root.querySelector<HTMLElement>(shellSelector)!;
    expect(frame.getAttribute("aria-label")).toBe("loading.status");
    for (const shiftKey of [false, true]) {
      const tab = new KeyboardEvent("keydown", {
        key: "Tab",
        shiftKey,
        bubbles: true,
        cancelable: true,
      });
      frame.dispatchEvent(tab);
      expect(tab.defaultPrevented).toBe(true);
    }
    expect(document.activeElement).toBe(frame);
  });

  it("returns focus to the opener when the frame closes", async () => {
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();
    const { root, isModalOpen } = setup();
    isModalOpen.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await flushPromises();
    expect(document.activeElement).toBe(root.querySelector(shellSelector));

    isModalOpen.value = false;
    await flushPromises();
    expect(document.activeElement).toBe(opener);
  });

  it("returns focus to the opener when the dialog that replaced the frame closes", async () => {
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();
    const { root, isModalOpen } = setup();
    isModalOpen.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await flushPromises();
    expect(document.activeElement).toBe(root.querySelector(shellSelector));

    await chunks.testEmail.finish();
    await flushPromises();
    expect(root.querySelector(shellSelector)).toBe(null);
    expect(root.querySelector('[data-testid="test-email-dialog"]')).not.toBe(
      null,
    );

    isModalOpen.value = false;
    await flushPromises();
    expect(document.activeElement).toBe(opener);
  });

  it("keeps canvas shortcut keys from reaching the document, but lets Escape close", async () => {
    const shortcut = vi.fn();
    document.addEventListener("keydown", shortcut);
    const { root, isModalOpen, close } = setup();
    isModalOpen.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await flushPromises();
    const frame = root.querySelector<HTMLElement>(shellSelector)!;

    for (const key of ["Delete", "Backspace", "z"]) {
      frame.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    }
    expect(shortcut).toHaveBeenCalledTimes(0);
    expect(close).toHaveBeenCalledTimes(0);

    // Vue drops a bubbling event at a listener attached in the same
    // millisecond it was first handled; fake timers freeze `Date.now()`.
    vi.advanceTimersByTime(1);
    frame.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    expect(close).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", shortcut);
  });

  it("closes from the loading frame on Escape", async () => {
    const { root, isModalOpen, close } = setup();
    isModalOpen.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await nextTick();

    root
      .querySelector(".tpl-modal-settled, .tpl")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(close).toHaveBeenCalledTimes(1);
    await flushPromises();
    expect(root.querySelector(shellSelector)).toBe(null);
  });

  it("replaces the frame without replaying the scale-in", async () => {
    const { root, isModalOpen } = setup();
    isModalOpen.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await nextTick();
    // The frame plays its own scale-in: only its replacement skips it.
    expect(
      root.querySelector(shellSelector)!.closest(".tpl-modal-settled"),
    ).toBe(null);

    await chunks.testEmail.finish();
    await flushPromises();

    expect(root.querySelector(shellSelector)).toBe(null);
    const panel = root.querySelector('[data-testid="test-email-dialog"]')!;
    expect(panel.closest(".tpl-modal-settled")).not.toBe(null);
  });

  it("opens a dialog in memory as usual, with its scale-in", async () => {
    await chunks.testEmail.finish();
    const { root, isModalOpen } = setup();
    isModalOpen.value = true;
    await flushPromises();

    expect(root.querySelector(shellSelector)).toBe(null);
    const panel = root.querySelector('[data-testid="test-email-dialog"]')!;
    expect(panel.closest(".tpl-modal-settled")).toBe(null);
  });
});

describe("the media library's loading frame (MediaPanels)", () => {
  let wrapper: VueWrapper<any> | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    chunks.media.reset();
  });
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  function setup(extraProps: Record<string, unknown> = {}) {
    const root = popoverRoot();
    const isModalOpen = ref(false);
    const feature = {
      isModalOpen,
      close: vi.fn(() => {
        isModalOpen.value = false;
      }),
      accept: ref(undefined),
      templateId: ref(undefined),
      select: vi.fn(),
    };
    wrapper = mountEditor(MediaPanels, {
      attachTo: document.body,
      props: { feature, provider: {}, popoverTarget: root, ...extraProps },
      provides: { [POPOVER_ROOT_KEY]: ref(root) },
    } as never);
    return { root, isModalOpen };
  }

  function shellVisible(root: HTMLElement): boolean {
    return root.querySelector(shellSelector) !== null;
  }

  it("keeps the frame up after the chunk lands until the modal reports ready", async () => {
    const { root, isModalOpen } = setup();
    isModalOpen.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await nextTick();
    expect(shellVisible(root)).toBe(true);

    // The chunk is in, but its strings are not: the modal renders nothing yet.
    await chunks.media.finish();
    await flushPromises();
    expect(wrapper!.find('[data-testid="media-library-modal"]').exists()).toBe(
      true,
    );
    expect(shellVisible(root)).toBe(true);

    const modal = wrapper!.findComponent({ name: "MediaLibraryModalStub" });
    expect(modal.props("skipEntrance")).toBe(true);
    modal.vm.$emit("ready");
    await nextTick();
    vi.advanceTimersByTime(500);
    await flushPromises();
    expect(shellVisible(root)).toBe(false);
  });

  it("forwards uiLocale and uiTheme to the modal", async () => {
    const { isModalOpen } = setup({ uiLocale: "de", uiTheme: "dark" });
    isModalOpen.value = true;
    await nextTick();
    await chunks.media.finish();
    await flushPromises();

    const modal = wrapper!.findComponent({ name: "MediaLibraryModalStub" });
    expect(modal.props("uiLocale")).toBe("de");
    expect(modal.props("uiTheme")).toBe("dark");
  });

  it("returns focus to the opener when the modal that replaced the frame closes", async () => {
    const opener = document.createElement("button");
    document.body.appendChild(opener);
    opener.focus();
    const { isModalOpen } = setup();
    isModalOpen.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await flushPromises();
    await chunks.media.finish();
    await flushPromises();
    wrapper!.findComponent({ name: "MediaLibraryModalStub" }).vm.$emit("ready");
    await flushPromises();
    // The modal's trap recorded the frame, which is gone by close.
    (document.activeElement as HTMLElement | null)?.blur();

    isModalOpen.value = false;
    await flushPromises();
    expect(document.activeElement).toBe(opener);
  });

  it("shows the frame for a prefetched chunk while the modal's strings load", async () => {
    await chunks.media.finish();
    const { root, isModalOpen } = setup();
    isModalOpen.value = true;
    await flushPromises();
    expect(shellVisible(root)).toBe(false);

    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await flushPromises();
    expect(shellVisible(root)).toBe(true);
  });

  it("shows no frame when the modal arrives inside the delay", async () => {
    const { root, isModalOpen } = setup();
    isModalOpen.value = true;
    await nextTick();
    await chunks.media.finish();
    await flushPromises();
    const modal = wrapper!.findComponent({ name: "MediaLibraryModalStub" });
    modal.vm.$emit("ready");
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS * 2);
    await flushPromises();
    expect(shellVisible(root)).toBe(false);
    expect(modal.props("skipEntrance")).toBe(false);
  });
});

describe("every lazily loaded dialog has a loading frame", () => {
  const read = (rel: string) =>
    readFileSync(join(import.meta.dirname, "../src", rel), "utf8");

  it.each([
    ["components/TestEmailPanel.vue", 1],
    ["components/SavedBlocksPanels.vue", 2],
    ["components/VersionHistoryPanels.vue", 1],
    ["components/MediaPanels.vue", 1],
  ])("%s renders DialogLoading for each dialog", (file, count) => {
    const source = read(file);
    expect(source.match(/<DialogLoading\b/g)?.length ?? 0).toBe(count);
    expect(source).toContain("useLazyDialog(");
  });

  it.each([
    "components/TestEmailPanel.vue",
    "components/SavedBlocksPanels.vue",
    "components/VersionHistoryPanels.vue",
  ])(
    "%s provides MODAL_SETTLED_KEY so the dialog skips its scale-in",
    (file) => {
      expect(read(file)).toMatch(/provide\(\s*MODAL_SETTLED_KEY/);
    },
  );
});
