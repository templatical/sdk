// @vitest-environment happy-dom
import "./dom-stubs";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick } from "vue";
import { flushPromises, mount } from "@vue/test-utils";
import { lazyChunk } from "../src/utils/lazyChunk";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const Real = defineComponent({
  name: "Real",
  setup: () => () => h("p", { "data-testid": "real" }, "real"),
});

describe("lazyChunk", () => {
  it("is not loaded until the loader resolves, and does not call it up front", async () => {
    const gate = deferred<typeof Real>();
    const loader = vi.fn(() => gate.promise);
    const chunk = lazyChunk(loader);

    expect(loader).toHaveBeenCalledTimes(0);
    expect(chunk.loaded.value).toBe(false);

    chunk.prefetch();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(chunk.loaded.value).toBe(false);

    gate.resolve(Real);
    await flushPromises();
    expect(chunk.loaded.value).toBe(true);
  });

  it("shares one download between prefetch, load and the rendered component", async () => {
    const gate = deferred<typeof Real>();
    const loader = vi.fn(() => gate.promise);
    const chunk = lazyChunk(loader);

    chunk.prefetch();
    const pending = chunk.load();
    const wrapper = mount(
      defineComponent({ setup: () => () => h(chunk.component) }),
    );
    await nextTick();
    expect(wrapper.find('[data-testid="real"]').exists()).toBe(false);

    gate.resolve(Real);
    await expect(pending).resolves.toBe(Real);
    await flushPromises();

    expect(loader).toHaveBeenCalledTimes(1);
    expect(wrapper.get('[data-testid="real"]').text()).toBe("real");
  });

  it("forgets a failed download so the next load retries", async () => {
    const loader = vi
      .fn<() => Promise<typeof Real>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(Real);
    const chunk = lazyChunk(loader);

    await expect(chunk.load()).rejects.toThrow("offline");
    expect(chunk.loaded.value).toBe(false);

    await expect(chunk.load()).resolves.toBe(Real);
    expect(chunk.loaded.value).toBe(true);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("swallows a failed prefetch instead of leaving an unhandled rejection", async () => {
    const chunk = lazyChunk(() => Promise.reject(new Error("offline")));
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      chunk.prefetch();
      await flushPromises();
      await new Promise((resolve) => setTimeout(resolve, 0));
    } finally {
      process.off("unhandledRejection", unhandled);
    }
    expect(unhandled).toHaveBeenCalledTimes(0);
    expect(chunk.loaded.value).toBe(false);
  });
});
