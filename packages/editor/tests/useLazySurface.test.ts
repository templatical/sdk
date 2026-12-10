import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import {
  LOADING_SHELL_DELAY_MS,
  PANEL_SHELL_FALLBACK_MS,
  useLazyDialog,
  useLazyPanel,
} from "../src/composables/useLazySurface";
import { lazyChunk } from "../src/utils/lazyChunk";

function controllableChunk() {
  let resolve!: (value: object) => void;
  const loader = vi.fn(
    () =>
      new Promise<object>((res) => {
        resolve = res;
      }),
  );
  const chunk = lazyChunk(loader);
  return {
    chunk,
    loader,
    finish: async () => {
      resolve({ name: "Real" });
      await Promise.resolve();
      await Promise.resolve();
      await nextTick();
    },
  };
}

async function preloaded() {
  const chunk = lazyChunk(async () => ({ name: "Real" }));
  await chunk.load();
  return chunk;
}

function run<T>(fn: () => T): { result: T; stop: () => void } {
  const scope = effectScope();
  const result = scope.run(fn)!;
  return { result, stop: () => scope.stop() };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useLazyDialog", () => {
  it("opens a chunk already in memory straight away, with no shell", async () => {
    const chunk = await preloaded();
    const open = ref(false);
    const { result } = run(() => useLazyDialog(chunk, () => open.value));

    open.value = true;
    await nextTick();
    expect(result.showDialog.value).toBe(true);
    expect(result.showShell.value).toBe(false);
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS * 2);
    expect(result.showShell.value).toBe(false);
    expect(result.settled.value).toBe(false);
  });

  it("starts the download on open and shows nothing before the delay", async () => {
    const { chunk, loader } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyDialog(chunk, () => open.value));
    expect(loader).toHaveBeenCalledTimes(0);

    open.value = true;
    await nextTick();
    expect(loader).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS - 1);
    expect(result.showShell.value).toBe(false);
    expect(result.showDialog.value).toBe(false);
  });

  it("never shows the shell when the chunk lands inside the delay", async () => {
    const { chunk, finish } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyDialog(chunk, () => open.value));

    open.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS / 2);
    await finish();
    expect(result.showDialog.value).toBe(true);

    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await nextTick();
    expect(result.showShell.value).toBe(false);
    expect(result.settled.value).toBe(false);
  });

  it("shows the shell after the delay, then hands over to the dialog as settled", async () => {
    const { chunk, finish } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyDialog(chunk, () => open.value));

    open.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await nextTick();
    expect(result.showShell.value).toBe(true);
    expect(result.showDialog.value).toBe(false);
    expect(result.settled.value).toBe(true);

    await finish();
    expect(result.showShell.value).toBe(false);
    expect(result.showDialog.value).toBe(true);
    expect(result.settled.value).toBe(true);
  });

  it("closing resets the shell, the delay and settled", async () => {
    const { chunk } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyDialog(chunk, () => open.value));

    open.value = true;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await nextTick();
    expect(result.showShell.value).toBe(true);

    open.value = false;
    await nextTick();
    expect(result.showShell.value).toBe(false);
    expect(result.settled.value).toBe(false);

    // A reopen waits out the delay again rather than flashing the shell.
    open.value = true;
    await nextTick();
    expect(result.showShell.value).toBe(false);
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS);
    await nextTick();
    expect(result.showShell.value).toBe(true);
  });

  it("a close inside the delay cancels the pending shell", async () => {
    const { chunk } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyDialog(chunk, () => open.value));

    open.value = true;
    await nextTick();
    open.value = false;
    await nextTick();
    vi.advanceTimersByTime(LOADING_SHELL_DELAY_MS * 2);
    await nextTick();
    expect(result.showShell.value).toBe(false);
    expect(result.settled.value).toBe(false);
  });
});

describe("useLazyPanel", () => {
  it("opens a chunk already in memory straight away, animated", async () => {
    const chunk = await preloaded();
    const open = ref(false);
    const { result } = run(() => useLazyPanel(chunk, () => open.value));

    open.value = true;
    await nextTick();
    expect(result.showPanel.value).toBe(true);
    expect(result.showShell.value).toBe(false);
    expect(result.animate.value).toBe(true);
  });

  it("shows the shell at once while the chunk downloads", async () => {
    const { chunk, loader } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyPanel(chunk, () => open.value));

    open.value = true;
    await nextTick();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(result.showShell.value).toBe(true);
    expect(result.showPanel.value).toBe(false);
  });

  it("waits for the shell's slide before handing over, then swaps without animating", async () => {
    const { chunk, finish } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyPanel(chunk, () => open.value));

    open.value = true;
    await nextTick();
    await finish();
    // Loaded, but the shell is still sliding in.
    expect(result.showShell.value).toBe(true);
    expect(result.showPanel.value).toBe(false);

    result.onAfterEnter();
    // `animate` is already off when the swap renders.
    expect(result.animate.value).toBe(false);
    expect(result.showPanel.value).toBe(true);
    expect(result.showShell.value).toBe(false);

    // The panel's own (CSS-less, immediate) enter turns it back on.
    result.onAfterEnter();
    expect(result.animate.value).toBe(true);
  });

  it("turns the animation back on even when the swap reports no enter", async () => {
    const { chunk, finish } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyPanel(chunk, () => open.value));

    open.value = true;
    await nextTick();
    result.onAfterEnter();
    await finish();
    expect(result.showPanel.value).toBe(true);
    expect(result.animate.value).toBe(false);
    vi.advanceTimersByTime(50);
    expect(result.animate.value).toBe(true);
  });

  it("a chunk in memory at open never turns the animation off", async () => {
    const chunk = await preloaded();
    const open = ref(false);
    const { result } = run(() => useLazyPanel(chunk, () => open.value));
    open.value = true;
    await nextTick();
    result.onAfterEnter();
    expect(result.animate.value).toBe(true);
  });

  it("hands over as soon as the chunk lands when the slide already finished", async () => {
    const { chunk, finish } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyPanel(chunk, () => open.value));

    open.value = true;
    await nextTick();
    result.onAfterEnter();
    expect(result.showShell.value).toBe(true);

    await finish();
    expect(result.showPanel.value).toBe(true);
    expect(result.showShell.value).toBe(false);
  });

  it("hands over after the fallback when the slide never reports finishing", async () => {
    const { chunk, finish } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyPanel(chunk, () => open.value));

    open.value = true;
    await nextTick();
    await finish();
    vi.advanceTimersByTime(PANEL_SHELL_FALLBACK_MS - 1);
    expect(result.showPanel.value).toBe(false);
    vi.advanceTimersByTime(1);
    expect(result.showPanel.value).toBe(true);
  });

  it("closing hides both and the next open of a loaded chunk skips the shell", async () => {
    const { chunk, finish } = controllableChunk();
    const open = ref(false);
    const { result } = run(() => useLazyPanel(chunk, () => open.value));

    open.value = true;
    await nextTick();
    open.value = false;
    await nextTick();
    expect(result.showShell.value).toBe(false);
    expect(result.showPanel.value).toBe(false);

    await finish();
    open.value = true;
    await nextTick();
    expect(result.showShell.value).toBe(false);
    expect(result.showPanel.value).toBe(true);
  });
});
