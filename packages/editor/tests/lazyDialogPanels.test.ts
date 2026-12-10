// @vitest-environment happy-dom
import "./dom-stubs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import type { FakeChunk } from "./helpers/fakeChunk";
import { mountEditor } from "./helpers/mount";
import { POPOVER_ROOT_KEY } from "../src/keys";
import { LOADING_SHELL_DELAY_MS } from "../src/composables/useLazySurface";

const chunks = vi.hoisted(
  () => ({}) as { save: FakeChunk; browser: FakeChunk; restore: FakeChunk },
);

vi.mock("../src/lazyChunks", async () => {
  const { defineComponent, h } = await import("vue");
  const { fakeChunk } = await import("./helpers/fakeChunk");
  const dialog = (name: string, testid: string, emits: string[]) =>
    defineComponent({
      name,
      props: { visible: Boolean },
      emits,
      setup: () => () => h("div", { "data-testid": testid }),
    });
  chunks.save = fakeChunk(
    dialog("SaveBlockDialogStub", "save-dialog", ["close", "saved"]),
  );
  chunks.browser = fakeChunk(
    dialog("BrowserStub", "browser-dialog", ["close", "insert"]),
  );
  chunks.restore = fakeChunk(
    dialog("RestoreStub", "restore-dialog", [
      "cancel",
      "save-and-restore",
      "discard-and-restore",
    ]),
  );
  return {
    saveBlockDialogChunk: chunks.save,
    savedBlocksBrowserChunk: chunks.browser,
    restoreVersionDialogChunk: chunks.restore,
  };
});

import SavedBlocksPanels from "../src/components/SavedBlocksPanels.vue";
import VersionHistoryPanels from "../src/components/VersionHistoryPanels.vue";

const shellSelector = '[data-testid="dialog-loading"]';

function popoverRoot(): HTMLElement {
  const root = document.createElement("div");
  document.body.appendChild(root);
  return root;
}

async function passDelay(): Promise<void> {
  await nextTick();
  vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
  await nextTick();
}

let wrapper: VueWrapper<any> | null = null;

beforeEach(() => {
  vi.useFakeTimers();
  chunks.save.reset();
  chunks.browser.reset();
  chunks.restore.reset();
});
afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("SavedBlocksPanels while its dialogs download", () => {
  function setup() {
    const root = popoverRoot();
    const isSaveDialogOpen = ref(false);
    const isBrowserOpen = ref(false);
    const isPicking = ref(false);
    const feature = {
      isSaveDialogOpen,
      isBrowserOpen,
      isPicking,
      pickedCount: ref(0),
      pickedIds: ref(new Set<string>()),
      closeSaveDialog: vi.fn(() => {
        isSaveDialogOpen.value = false;
      }),
      closeBrowser: vi.fn(() => {
        isBrowserOpen.value = false;
      }),
      confirmPicking: vi.fn(),
      cancelPicking: vi.fn(),
      refresh: vi.fn(),
      insert: vi.fn(),
    };
    wrapper = mountEditor(SavedBlocksPanels, {
      attachTo: document.body,
      props: { feature },
      provides: { [POPOVER_ROOT_KEY]: ref(root) },
      global: { stubs: { SavedBlocksPickBar: true } },
    } as never);
    return { root, feature };
  }

  it("prefetches the save dialog when a pick session starts", async () => {
    const { feature } = setup();
    expect(chunks.save.prefetch).toHaveBeenCalledTimes(0);
    feature.isPicking.value = true;
    await nextTick();
    expect(chunks.save.prefetch).toHaveBeenCalledTimes(1);
    feature.isPicking.value = false;
    await nextTick();
    expect(chunks.save.prefetch).toHaveBeenCalledTimes(1);
  });

  it("shows the save dialog's frame at its width, closes from it, then renders the dialog", async () => {
    const { root, feature } = setup();
    feature.isSaveDialogOpen.value = true;
    await passDelay();

    const frame = root.querySelector<HTMLElement>(shellSelector)!;
    expect(frame.classList.contains("tpl:max-w-2xl")).toBe(true);
    root
      .querySelector(".tpl-modal-settled")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(feature.closeSaveDialog).toHaveBeenCalledTimes(1);
    await flushPromises();
    expect(root.querySelector(shellSelector)).toBe(null);

    feature.isSaveDialogOpen.value = true;
    await passDelay();
    await chunks.save.finish();
    await flushPromises();
    expect(root.querySelector(shellSelector)).toBe(null);
    const dialog = wrapper!.findComponent({ name: "SaveBlockDialogStub" });
    dialog.vm.$emit("saved");
    dialog.vm.$emit("close");
    expect(feature.refresh).toHaveBeenCalledTimes(1);
    expect(feature.closeSaveDialog).toHaveBeenCalledTimes(2);
  });

  it("shows the browser's frame at its size, closes from it, then inserts from the browser", async () => {
    const { root, feature } = setup();
    feature.isBrowserOpen.value = true;
    await passDelay();

    const frame = root.querySelector<HTMLElement>(shellSelector)!;
    expect(frame.classList.contains("tpl:w-[1000px]")).toBe(true);
    expect(frame.classList.contains("tpl:h-[480px]")).toBe(true);
    root
      .querySelector(".tpl-modal-settled")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(feature.closeBrowser).toHaveBeenCalledTimes(1);

    feature.isBrowserOpen.value = true;
    await nextTick();
    await chunks.browser.finish();
    await flushPromises();
    const browser = wrapper!.findComponent({ name: "BrowserStub" });
    const saved = { id: "s1", name: "Hero", content: [] };
    browser.vm.$emit("insert", saved, 2);
    browser.vm.$emit("close");
    expect(feature.insert).toHaveBeenCalledWith(saved, 2);
    expect(feature.closeBrowser).toHaveBeenCalledTimes(2);
  });
});

describe("VersionHistoryPanels while the restore dialog downloads", () => {
  function setup() {
    const root = popoverRoot();
    const isConfirmingRestore = ref(false);
    const isPreviewing = ref(false);
    const feature = {
      isPreviewing,
      isConfirmingRestore,
      canRestore: ref(true),
      canSaveBeforeRestore: ref(true),
      isConfirmBusy: ref(false),
      cancelPreview: vi.fn(),
      cancelRestoreConfirm: vi.fn(() => {
        isConfirmingRestore.value = false;
      }),
      requestRestore: vi.fn(),
      saveAndRestore: vi.fn(),
      discardAndRestore: vi.fn(),
    };
    wrapper = mountEditor(VersionHistoryPanels, {
      attachTo: document.body,
      props: { feature },
      provides: { [POPOVER_ROOT_KEY]: ref(root) },
      global: { stubs: { VersionPreviewBanner: true } },
    } as never);
    return { root, feature };
  }

  it("prefetches the restore dialog when a preview starts", async () => {
    const { feature } = setup();
    expect(chunks.restore.prefetch).toHaveBeenCalledTimes(0);
    feature.isPreviewing.value = true;
    await nextTick();
    expect(chunks.restore.prefetch).toHaveBeenCalledTimes(1);
  });

  it("shows a two-row frame that cancels the confirm on Escape", async () => {
    const { root, feature } = setup();
    feature.isConfirmingRestore.value = true;
    await passDelay();

    const frame = root.querySelector<HTMLElement>(shellSelector)!;
    expect(frame.classList.contains("tpl:max-w-md")).toBe(true);
    expect(
      frame.querySelectorAll('[role="status"] > [aria-hidden="true"]').length,
    ).toBe(2);
    root
      .querySelector(".tpl-modal-settled")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(feature.cancelRestoreConfirm).toHaveBeenCalledTimes(1);
    await flushPromises();
    expect(root.querySelector(shellSelector)).toBe(null);
  });
});
