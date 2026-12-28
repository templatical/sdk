import { computed, provide, ref, watch, type ComputedRef, type Ref } from "vue";
import {
  useSavedBlocks,
  type UseSavedBlocksReturn,
  type UseEditorReturn,
} from "@templatical/core";
import type {
  Block,
  SavedBlock,
  SavedBlocksProvider,
} from "@templatical/types";
import { cloneBlock } from "@templatical/types";
import { SAVED_BLOCKS_KEY } from "../keys";
import type { EditorCapabilities } from "../types/editor-capabilities";

/** Minimal slice of the editor this feature needs. */
interface SavedBlocksEditor {
  content: { readonly value: { readonly blocks: readonly Block[] } };
  addBlock: UseEditorReturn["addBlock"];
  /** Read reactively to cancel a pick session when preview mode turns on. */
  state: { previewMode: boolean };
}

export interface UseSavedBlocksFeatureOptions {
  /** Storage backend supplied by the consumer. */
  provider: SavedBlocksProvider;
  editor: SavedBlocksEditor;
  onError?: (error: Error) => void;
  /**
   * Brings a stored block's merge-tag markup to the shape a template load
   * gives it (`normalizeBlockForConfig`). A saved block is content arriving
   * from a store, so without it a bare token inserts as plain text.
   */
  normalizeBlock?: (block: Block) => Block;
}

export interface UseSavedBlocksFeatureReturn {
  headless: UseSavedBlocksReturn;

  // --- Pick session ---
  isPicking: ComputedRef<boolean>;
  pickedIds: Ref<Set<string>>;
  pickedCount: ComputedRef<number>;
  startPicking: (blockId: string) => void;
  togglePick: (blockId: string) => void;
  isPicked: (blockId: string) => boolean;
  confirmPicking: () => void;
  cancelPicking: () => void;

  // --- Dialogs ---
  isSaveDialogOpen: Ref<boolean>;
  closeSaveDialog: () => void;
  isBrowserOpen: Ref<boolean>;
  openBrowser: () => void;
  closeBrowser: () => void;

  /** Insert a saved block's content into the canvas, with fresh block IDs. */
  insert: (saved: SavedBlock, insertIndex: number | undefined) => void;
  /** Re-read the list from the provider (used after a successful save). */
  refresh: () => void;
  /** Capability object handed to `useEditorCore` so shared UI can light up. */
  capability: NonNullable<EditorCapabilities["savedBlocks"]>;
  count: ComputedRef<number>;
  isAvailable: ComputedRef<boolean>;
}

/**
 * Shared glue for the saved-blocks feature: reactive list, the canvas pick
 * session, the insert operation, and the capability object the shared UI gates
 * on.
 *
 * `Editor.vue` constructs this with the configured saved-blocks provider.
 * The provider is the feature's availability condition; this code does not
 * manage authentication or plans.
 *
 * **The pick session is deliberately local to this feature.** Choosing which
 * blocks to save happens on the canvas (the user's mental model is spatial),
 * but it does NOT touch `EditorState.selectedBlockId`: keeping it a transient
 * mode keeps selection and block locking independent, and steers clear of
 * Sortable multi-drag. Promote it to real multi-select only if a second
 * consumer needs it.
 *
 * Must be called from `setup()`: it `provide()`s the headless instance under
 * {@link SAVED_BLOCKS_KEY} for the dialogs to inject.
 */
/** `String()` throws for a value with no conversion (`Object.create(null)`). */
function describeThrown(value: unknown): string {
  try {
    return String(value);
  } catch {
    return "onInserted threw a value that is not an Error";
  }
}

export function useSavedBlocksFeature(
  options: UseSavedBlocksFeatureOptions,
): UseSavedBlocksFeatureReturn {
  const { provider, editor } = options;

  const headless = useSavedBlocks({ provider, onError: options.onError });

  const isSaveDialogOpen = ref(false);
  const isBrowserOpen = ref(false);

  // --- Pick session ---
  const picking = ref(false);
  const pickedIds = ref<Set<string>>(new Set());
  const isPicking = computed(() => picking.value);
  const pickedCount = computed(() => pickedIds.value.size);

  function startPicking(blockId: string): void {
    // Nothing to pick *for* when the provider withheld `create` — the dialog at
    // the end of the session would have no way to persist. The bookmark action
    // is already hidden; this covers programmatic callers.
    if (!headless.canCreate.value) return;
    // Preview mode has no block chrome to pick with, and its click handlers are
    // suppressed — a session there could never be completed or cancelled.
    if (editor.state.previewMode) return;
    pickedIds.value = new Set([blockId]);
    picking.value = true;
  }

  function togglePick(blockId: string): void {
    if (!picking.value) return;
    const next = new Set(pickedIds.value);
    if (next.has(blockId)) {
      next.delete(blockId);
    } else {
      next.add(blockId);
    }
    pickedIds.value = next;
  }

  function isPicked(blockId: string): boolean {
    return pickedIds.value.has(blockId);
  }

  function cancelPicking(): void {
    picking.value = false;
    pickedIds.value = new Set();
  }

  function confirmPicking(): void {
    if (pickedCount.value === 0) return;
    // Leave pick mode but keep the set — the dialog reads it to know what it's
    // saving. `closeSaveDialog` is what clears it.
    picking.value = false;
    isSaveDialogOpen.value = true;
    // Both the saved entries and the optional host category list are read when
    // the save dialog opens.
    refresh();
    void headless.loadCategories().catch(() => {});
  }

  function closeSaveDialog(): void {
    isSaveDialogOpen.value = false;
    pickedIds.value = new Set();
  }

  // A session can't survive entering preview mode: the canvas stops responding
  // to selection there, so the bar would be the only way out.
  watch(
    () => editor.state.previewMode,
    (previewMode) => {
      if (previewMode && picking.value) cancelPicking();
    },
  );

  function openBrowser(): void {
    isBrowserOpen.value = true;
    refresh();
    void headless.loadCategories().catch(() => {});
  }

  function closeBrowser(): void {
    isBrowserOpen.value = false;
  }

  function insert(saved: SavedBlock, insertIndex: number | undefined): void {
    const clonedIds: string[] = [];
    for (let i = 0; i < saved.content.length; i++) {
      // cloneBlock regenerates ids (recursively for section children) so the
      // inserted copy never collides with the stored one, or with blocks
      // already on the canvas from a previous insert of the same entry.
      const stored = saved.content[i];
      const cloned = cloneBlock(options.normalizeBlock?.(stored) ?? stored);
      clonedIds.push(cloned.id);
      const position = insertIndex !== undefined ? insertIndex + i : undefined;
      editor.addBlock(cloned, { index: position });
    }
    // Closed before notifying, so a handler error that escapes through a
    // throwing `onError` cannot leave the browser open over a finished insert.
    isBrowserOpen.value = false;
    const cloned = new Set(clonedIds);
    const blockIds = editor.content.value.blocks
      .map((block) => block.id)
      .filter((id) => cloned.has(id));
    if (blockIds.length > 0) {
      const report = (error: unknown): void => {
        options.onError?.(
          error instanceof Error
            ? error
            : new Error(describeThrown(error), { cause: error }),
        );
      };
      try {
        // Typed as returning nothing, but an async handler returns a promise;
        // its rejection is reported like a synchronous throw. Promise.resolve
        // adopts any thenable, a promise from another realm included, and
        // resolves a plain return value harmlessly.
        const result: unknown = provider.onInserted?.(saved, { blockIds });
        Promise.resolve(result).catch(report);
      } catch (error) {
        report(error);
      }
    }
  }

  function refresh(): void {
    // Fire-and-forget: `useSavedBlocks` already routes failures to `onError`,
    // and a stale list is not worth blocking the dialog's close on.
    void headless.load().catch(() => {});
  }

  const count = computed(() => headless.savedBlocks.value.length);
  const isAvailable = computed(() => true);

  /**
   * Nothing is fetched at mount — the list loads when the browser or the save
   * dialog opens. So a consumer's `list()` latency can neither delay the editor
   * nor shift the sidebar: the rail entry is gated purely on availability,
   * never on whether anything happens to be saved.
   *
   * True only while there is *nothing to show*, which is what makes the browser
   * skeleton appear on a first open and stay away on a reopen — the previous
   * results render immediately while the refetch lands underneath. Without that
   * distinction the empty state would read "No saved blocks yet" for however
   * long the request takes, which is false rather than merely unhelpful.
   *
   * The browser modal derives that condition itself from the injected composable
   * — it is the only surface that displays the list, so there is no reason to
   * widen the capability with it.
   */

  provide(SAVED_BLOCKS_KEY, headless);

  return {
    headless,

    isPicking,
    pickedIds,
    pickedCount,
    startPicking,
    togglePick,
    isPicked,
    confirmPicking,
    cancelPicking,

    isSaveDialogOpen,
    closeSaveDialog,
    isBrowserOpen,
    openBrowser,
    closeBrowser,

    insert,
    refresh,
    capability: {
      startPicking,
      togglePick,
      isPicked,
      isPicking,
      confirmPicking,
      cancelPicking,
      openBrowser,
      count,
      isAvailable,
      canCreate: headless.canCreate,
      canUpdate: headless.canUpdate,
      canDelete: headless.canDelete,
    },
    count,
    isAvailable,
  };
}
