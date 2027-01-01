import type { UseHistoryReturn } from "@templatical/core";
import { computed, readonly, ref, type Ref } from "vue";

export interface PausableHistory extends UseHistoryReturn {
  /** Stop reading and writing steps until `resume()`. */
  pause: () => void;
  resume: () => void;
  /** True while `record` writes nothing. */
  isPaused: Readonly<Ref<boolean>>;
}

/**
 * The undo history belongs to the author's own document. While a version
 * preview is on the canvas, undo would put an old step of that document over
 * the preview and keep the previewed version as a redo step, and an edit made
 * on the preview would be recorded as a step of the document. Paused, the
 * history takes and gives nothing; `clear` still works, because a restore
 * clears it before the preview closes.
 */
export function pausableHistory(history: UseHistoryReturn): PausableHistory {
  const paused = ref(false);
  const unlessPaused =
    <Args extends unknown[]>(run: (...args: Args) => void) =>
    (...args: Args): void => {
      if (!paused.value) run(...args);
    };
  return {
    ...history,
    canUndo: computed(() => !paused.value && history.canUndo.value),
    canRedo: computed(() => !paused.value && history.canRedo.value),
    undo: unlessPaused(history.undo),
    redo: unlessPaused(history.redo),
    record: unlessPaused(history.record),
    recordDebounced: unlessPaused(history.recordDebounced),
    pause: () => {
      paused.value = true;
    },
    resume: () => {
      paused.value = false;
    },
    isPaused: readonly(paused),
  };
}
