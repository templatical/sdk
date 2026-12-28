import {
  fillEmptyParagraphs,
  resolveHtmlLogicMergeTagLabels,
  resolveHtmlMergeTagLabels,
  substituteHtmlMergeTagSamples,
  unwrapHtmlResolvedMergeTags,
} from "@templatical/types/internal";
import { useElementBounding, useEventListener } from "@vueuse/core";
import { computed, inject, ref, watch, type ComputedRef, type Ref } from "vue";
import {
  MERGE_TAGS_KEY,
  NO_MERGE_TAGS,
  READ_ONLY_SURFACE_KEY,
  SHOWS_RESOLVED_PREVIEW_KEY,
  USE_MERGE_TAG_SAMPLES_KEY,
} from "../keys";
import { useMergeTag } from "./useMergeTag";
import { useLockedByOther } from "./useLockedByOther";
import { usePopoverPosition } from "./usePopoverPosition";
import { sanitizeHtml } from "../utils/sanitizeHtml";
import type { LazyChunk } from "../utils/lazyChunk";

export interface UseEditableTextBlockReturn {
  isEditing: Ref<boolean>;
  /**
   * Render the rich-text editor: editing, and its chunk is in memory. Until
   * then the block keeps showing its text, so entering edit mode never blanks
   * it.
   */
  showEditor: ComputedRef<boolean>;
  /** Editing was asked for and the editor chunk is still downloading. */
  isLoadingEditor: ComputedRef<boolean>;
  blockRef: Ref<HTMLElement | null>;
  toolbarPosition: ComputedRef<{ top: number; left: number }>;
  resolvedContent: ComputedRef<string>;
  handleDoubleClick: () => void;
  handleEditorDone: () => void;
}

/**
 * `blockId` names the block whose lock refuses and ends the edit. A table cell
 * leaves it out: its table decides which cell is being edited.
 */
export function useEditableTextBlock(
  blockContent: () => string,
  editorChunk: LazyChunk,
  blockId?: () => string,
): UseEditableTextBlockReturn {
  const mergeTags = inject(MERGE_TAGS_KEY, NO_MERGE_TAGS);
  // Defaults to `false`, so any surface that doesn't opt in — the editing
  // canvas above all — keeps showing labels.
  const useSamples = inject(USE_MERGE_TAG_SAMPLES_KEY, null);
  // Defaults to `false` too: only a preview showing a resolver's answer opts in.
  const showsResolved = inject(SHOWS_RESOLVED_PREVIEW_KEY, null);
  const readOnly = inject(READ_ONLY_SURFACE_KEY, null);
  const { syntax } = useMergeTag();

  /**
   * Data merge tags resolve to either their sample or their label. Sample mode
   * drops the `<span>` wrapper too, so the value renders as ordinary text with
   * no highlight — which is the whole point of the mode.
   *
   * Logic tags are resolved to keywords in both modes: substitution can't
   * evaluate a branch, so they stay visible as badges either way.
   */
  const withResolvedDataTags = computed(() =>
    useSamples?.value
      ? substituteHtmlMergeTagSamples(blockContent(), mergeTags.value)
      : resolveHtmlMergeTagLabels(blockContent(), mergeTags.value),
  );

  /**
   * Content a resolver returned: a tag the host resolved in place carries its
   * value in the attribute, and renders as that value in plain text, the way
   * Sample view renders a sample. A logic tag it evaluated leaves no badge. A
   * tag still holding a token keeps its label or badge.
   */
  const withTagsShown = computed(() =>
    showsResolved?.value
      ? unwrapHtmlResolvedMergeTags(blockContent(), mergeTags.value, syntax)
      : resolveHtmlLogicMergeTagLabels(withResolvedDataTags.value, syntax),
  );

  // Sanitize before binding to `v-html`. TipTap-authored content is
  // already safe, but template JSON loaded from a consumer can carry
  // arbitrary HTML — including `<script>`, `<img onerror>`, or
  // `javascript:` anchors that would otherwise execute when the block
  // renders in the canvas.
  //
  // Blank lines are filled for display only, with the renderer's own helper,
  // so a blank line is one line tall here, in the edit surface and in the
  // email. The stored content keeps TipTap's `<p></p>`.
  const resolvedContent = computed(() =>
    fillEmptyParagraphs(sanitizeHtml(withTagsShown.value)),
  );

  const isEditing = ref(false);
  const lockedByOther = blockId ? useLockedByOther(blockId) : null;
  const editRefused = computed(
    () => !!readOnly?.value || !!lockedByOther?.value,
  );
  watch(editRefused, (refused) => {
    if (refused) isEditing.value = false;
  });
  const blockRef = ref<HTMLElement | null>(null);
  const { top: boundingTop, left: boundingLeft } = useElementBounding(blockRef);
  // The floating toolbar teleports into the popover root and positions itself
  // `absolute`; convert the block's viewport rect to popover-root-local coords
  // so a transformed ancestor of the editor doesn't offset it. Recomputes with
  // `boundingTop/Left` (which track scroll/resize), re-reading the root each
  // time so the toolbar stays glued to the block. See usePopoverPosition.
  const { toLocal } = usePopoverPosition();
  const toolbarPosition = computed(() =>
    toLocal({ top: boundingTop.value - 8, left: boundingLeft.value }),
  );

  const showEditor = computed(
    () => isEditing.value && editorChunk.loaded.value,
  );
  const isLoadingEditor = computed(
    () => isEditing.value && !editorChunk.loaded.value,
  );
  watch(isEditing, (editing) => {
    if (editing) editorChunk.prefetch();
  });

  // While the editor downloads, nothing on screen owns the block's edit state:
  // the editor's own click-outside and Escape handling are not mounted yet. A
  // press outside the block, or Escape, cancels the pending edit so the editor
  // does not open later on a block the user has moved on from. `composedPath`
  // sees into the editor's shadow root, where `event.target` is retargeted.
  useEventListener(
    () => (isLoadingEditor.value ? document : null),
    "pointerdown",
    (event: PointerEvent) => {
      const block = blockRef.value;
      if (block && event.composedPath().includes(block)) return;
      isEditing.value = false;
    },
    { capture: true },
  );
  useEventListener(
    () => (isLoadingEditor.value ? document : null),
    "keydown",
    (event: KeyboardEvent) => {
      if (event.key === "Escape") isEditing.value = false;
    },
  );

  function handleDoubleClick(): void {
    if (editRefused.value) return;
    isEditing.value = true;
  }

  function handleEditorDone(): void {
    isEditing.value = false;
  }

  return {
    isEditing,
    showEditor,
    isLoadingEditor,
    blockRef,
    toolbarPosition,
    resolvedContent,
    handleDoubleClick,
    handleEditorDone,
  };
}
