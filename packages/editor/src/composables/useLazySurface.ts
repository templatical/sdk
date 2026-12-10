import {
  computed,
  onScopeDispose,
  ref,
  watch,
  type ComputedRef,
  type Ref,
} from "vue";
import type { LazyChunk } from "../utils/lazyChunk";

/**
 * How long a dialog or a properties-panel tab waits for its chunk before
 * showing a loading shell. A chunk that arrives sooner renders as usual, so a
 * fast network never sees the shell flash. Side panels use no delay: see
 * `useLazyPanel`.
 */
export const LOADING_SHELL_DELAY_MS = 200;

export interface LazyDialogState {
  /** Render the real dialog. */
  showDialog: ComputedRef<boolean>;
  /** Render the loading shell. */
  showShell: ComputedRef<boolean>;
  /**
   * True once the shell has been on screen during this open, which is what
   * `MODAL_SETTLED_KEY` provides: the real dialog then skips its scale-in.
   */
  settled: Readonly<Ref<boolean>>;
}

/**
 * Open state for a dialog whose component downloads on first open.
 *
 * The chunk starts loading the moment the dialog opens. If it is not in
 * memory after {@link LOADING_SHELL_DELAY_MS}, the shell (backdrop and an empty
 * frame at the dialog's width) shows until it is, and the dialog then
 * replaces it in place.
 */
export function useLazyDialog(
  chunk: LazyChunk,
  isOpen: () => boolean,
  delay = LOADING_SHELL_DELAY_MS,
): LazyDialogState {
  const delayElapsed = ref(false);
  const settled = ref(false);
  let timer: ReturnType<typeof setTimeout> | null = null;

  function clearTimer(): void {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  watch(
    isOpen,
    (open) => {
      clearTimer();
      if (!open) {
        delayElapsed.value = false;
        settled.value = false;
        return;
      }
      if (chunk.loaded.value) return;
      chunk.prefetch();
      timer = setTimeout(() => {
        timer = null;
        delayElapsed.value = true;
      }, delay);
    },
    { immediate: true },
  );

  const showShell = computed(
    () => isOpen() && !chunk.loaded.value && delayElapsed.value,
  );
  watch(showShell, (shown) => {
    if (shown) settled.value = true;
  });

  onScopeDispose(clearTimer);

  return {
    showDialog: computed(() => isOpen() && chunk.loaded.value),
    showShell,
    settled,
  };
}

/**
 * Longest a side panel's shell waits for its slide to report finishing before
 * handing over anyway. Above the default `--tpl-panel-transition` (240ms).
 */
export const PANEL_SHELL_FALLBACK_MS = 600;

export interface LazyPanelState {
  /** Render the real panel. */
  showPanel: ComputedRef<boolean>;
  /** Render the loading shell. */
  showShell: ComputedRef<boolean>;
  /**
   * False while the shell hands over to the panel: the wrapper binds it to its
   * `<Transition :css>`, so the panel replaces the shell in place instead of
   * sliding in a second time.
   */
  animate: Readonly<Ref<boolean>>;
  /** Bind to the wrapper's `<Transition @after-enter>`. */
  onAfterEnter: () => void;
}

/**
 * Open state for a side panel whose component downloads on first open.
 *
 * Opening a side panel moves the properties panel and the canvas over at
 * once, so the shell shows with no delay: it slides into the space they made.
 * The panel replaces it once the chunk is in memory and the shell has finished
 * sliding in, so the motion is never cut short. A chunk already in memory (a
 * hover prefetched it) opens the panel directly, with its own slide.
 */
export function useLazyPanel(
  chunk: LazyChunk,
  isOpen: () => boolean,
): LazyPanelState {
  /** The shell is on screen and has finished its slide. */
  const shellSettled = ref(false);
  /** The shell was shown during this open. */
  const usedShell = ref(false);
  const animate = ref(true);
  // Backstop for a slide whose `after-enter` never fires (a host that
  // disables animations some other way): the handover still happens.
  let fallback: ReturnType<typeof setTimeout> | null = null;

  function clearFallback(): void {
    if (fallback !== null) {
      clearTimeout(fallback);
      fallback = null;
    }
  }

  function settleShell(): void {
    clearFallback();
    if (usedShell.value) shellSettled.value = true;
  }

  watch(
    isOpen,
    (open) => {
      clearFallback();
      if (!open) {
        usedShell.value = false;
        shellSettled.value = false;
        return;
      }
      if (chunk.loaded.value) return;
      usedShell.value = true;
      chunk.prefetch();
      fallback = setTimeout(settleShell, PANEL_SHELL_FALLBACK_MS);
    },
    { immediate: true },
  );
  onScopeDispose(clearFallback);

  const ready = computed(
    () => chunk.loaded.value && (!usedShell.value || shellSettled.value),
  );

  // The swap must render with `animate` false, so it is set synchronously
  // with `ready`, before the render that swaps. The panel's own `after-enter`
  // (immediate without CSS) turns it back on so a later close still slides
  // out; the timeout covers a transition that reports nothing.
  watch(
    ready,
    (isReady) => {
      if (!isReady || !usedShell.value || !isOpen()) return;
      animate.value = false;
      setTimeout(() => {
        animate.value = true;
      }, 50);
    },
    { flush: "sync" },
  );

  return {
    showPanel: computed(() => isOpen() && ready.value),
    showShell: computed(() => isOpen() && !ready.value),
    animate,
    onAfterEnter: () => {
      if (!animate.value) animate.value = true;
      else settleShell();
    },
  };
}
