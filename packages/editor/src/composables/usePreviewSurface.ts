import { computed, inject, type ComputedRef } from "vue";
import { EDITOR_KEY, READ_ONLY_SURFACE_KEY } from "../keys";

/**
 * Whether this component renders on a surface that shows the email as it will
 * be sent: the preview canvas, the test-email dialog or a saved-block preview.
 * Edit-only chrome (empty states, guides, placeholders) stays off there.
 *
 * Reads the surface's `READ_ONLY_SURFACE_KEY`, because the test-email dialog
 * and saved-block previews are previews while the editor itself is editing. An
 * editor's `previewMode` is the fallback where no surface provides the key.
 */
export function usePreviewSurface(): ComputedRef<boolean> {
  const readOnly = inject(READ_ONLY_SURFACE_KEY, null);
  const editor = inject(EDITOR_KEY, null);
  return computed(() => readOnly?.value ?? editor?.state.previewMode ?? false);
}
