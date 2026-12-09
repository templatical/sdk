import { nextTick } from "vue";
import { useEditorRoot } from "./useEditorRoot";

/**
 * Returns a function that brings a block into view on the canvas.
 *
 * Selecting a block is not by itself visible: on a long template the selected
 * block can sit far below the fold while the canvas stays exactly where it was,
 * so an insert or a jump reads as "nothing happened". This is what makes the
 * outcome visible at the user's position.
 *
 * Queries through `useEditorRoot()` rather than `document` — in the default
 * shadow-DOM mount the blocks live in the shadow tree, where a document-level
 * query matches nothing.
 *
 * Scrolling is deferred one tick so a block inserted in the same call has
 * rendered by the time it is looked up. `block: "nearest"` leaves an
 * already-visible block alone instead of yanking it to the top.
 *
 * `Editor.vue` passes `root` itself: it is the component that provides
 * `EDITOR_ROOT_KEY`, and a component never sees its own provides.
 */
export function useScrollToBlock(
  root: Document | ShadowRoot = useEditorRoot(),
): (blockId: string, behavior?: ScrollBehavior) => void {
  return (blockId: string, behavior?: ScrollBehavior) => {
    void nextTick(() => {
      const target = root.querySelector(`[data-block-id="${blockId}"]`);
      if (!target) return;
      scrollBlockElementIntoView(target, behavior);
    });
  };
}

/**
 * Brings an already-resolved block element into view. For callers that hold
 * the element itself: a lookup by id can find another editor's block, since
 * light-DOM editors on one page share `document` and can share block ids.
 */
export function scrollBlockElementIntoView(
  target: Element,
  behavior?: ScrollBehavior,
): void {
  target.scrollIntoView({
    block: "nearest",
    behavior: behavior ?? (prefersReducedMotion() ? "auto" : "smooth"),
  });
}

function prefersReducedMotion(): boolean {
  // Absent in some embedding contexts; a throw here would break the insert
  // that asked for the scroll, so treat "can't tell" as motion allowed.
  if (typeof matchMedia !== "function") return false;
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}
