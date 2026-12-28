import { computed, inject, type ComputedRef } from "vue";
import { CAPABILITIES_KEY } from "../keys";

/**
 * Whether another collaborator holds the block's lock in the active language
 * view. A lock on another language doesn't count, and without collaboration
 * it is always false.
 */
export function useLockedByOther(blockId: () => string): ComputedRef<boolean> {
  const caps = inject(CAPABILITIES_KEY, null);
  return computed(() => caps?.collaboration?.lockOf(blockId()) != null);
}
