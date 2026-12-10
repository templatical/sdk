import { vi } from "vitest";
import { nextTick, shallowRef, type Component } from "vue";
import type { LazyChunk } from "../../src/utils/lazyChunk";

/**
 * A `LazyChunk` whose download a test finishes by hand. `component` is the
 * already-resolved stub, because surfaces only render it once `loaded` is
 * true. `reset()` puts it back to "not downloaded" between tests, since the
 * real registry is module state.
 */
export function fakeChunk(component: Component) {
  const loaded = shallowRef(false);
  const chunk = {
    component,
    loaded,
    load: vi.fn(async () => component),
    prefetch: vi.fn(),
  } satisfies LazyChunk;
  return {
    ...chunk,
    async finish(): Promise<void> {
      loaded.value = true;
      await nextTick();
    },
    reset(): void {
      loaded.value = false;
      chunk.load.mockClear();
      chunk.prefetch.mockClear();
    },
  };
}

export type FakeChunk = ReturnType<typeof fakeChunk>;
