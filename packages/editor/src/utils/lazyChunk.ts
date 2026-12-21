import {
  defineAsyncComponent,
  shallowRef,
  type Component,
  type ShallowRef,
} from "vue";

type ChunkModule = Component | { default: Component };

export interface LazyChunk {
  /** The async component, for `<component :is>` or a template tag. */
  component: Component;
  /**
   * True once the chunk has downloaded. A surface renders its loading shell
   * while this is false, so an open panel or dialog is never blank.
   */
  loaded: Readonly<ShallowRef<boolean>>;
  /** Starts the download, or returns the one in flight. Rejects on failure. */
  load: () => Promise<ChunkModule>;
  /**
   * `load()` for intent signals (hover, focus, selection). A failure is
   * swallowed and forgotten, so the next call downloads again. Nothing
   * reports it: an open surface keeps its placeholder until closed.
   */
  prefetch: () => void;
}

/**
 * A lazily loaded component whose download state is observable and whose
 * download can start before it renders.
 *
 * One download is shared by every caller: a trigger's `prefetch()` and the
 * surface's render reach the same promise, so a chunk prefetched on hover is
 * `loaded` by the time the click opens it and no shell shows. A failed
 * download is forgotten, so the next `load()` tries again.
 *
 * Keep the loader a literal `() => import("…")`: the CDN chunk guard
 * (`tests/cdn-chunk-granularity.test.ts`) reads `lazyChunk(() => import(…))`
 * call sites from source to know which components must stay lazy.
 */
export function lazyChunk(loader: () => Promise<ChunkModule>): LazyChunk {
  const loaded = shallowRef(false);
  let pending: Promise<ChunkModule> | null = null;

  function load(): Promise<ChunkModule> {
    pending ??= loader().then(
      (module) => {
        loaded.value = true;
        return module;
      },
      (error: unknown) => {
        pending = null;
        throw error;
      },
    );
    return pending;
  }

  return {
    component: defineAsyncComponent(load),
    loaded,
    load,
    prefetch: () => {
      load().catch(() => {});
    },
  };
}
