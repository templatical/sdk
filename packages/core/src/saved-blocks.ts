import type {
  Block,
  SavedBlock,
  SavedBlockPatch,
  SavedBlocksListParams,
  SavedBlocksProvider,
} from "@templatical/types";
import { CURRENT_SCHEMA_VERSION, SdkError } from "@templatical/types";
import { migrateBlocks } from "@templatical/types/internal";
import { computed, ref, type ComputedRef, type Ref } from "@vue/reactivity";
import { notifyHandler } from "./error-reporting";

export interface UseSavedBlocksOptions {
  /**
   * Storage backend supplied via `init({ savedBlocks })`. This composable is
   * transport-agnostic and never talks to a network itself.
   */
  provider: SavedBlocksProvider;
  onError?: (error: Error) => void;
}

export interface UseSavedBlocksReturn {
  /** In-memory mirror of the provider's list, kept in sync after each call. */
  savedBlocks: Ref<SavedBlock[]>;
  isLoading: Ref<boolean>;
  /**
   * Distinct categories across the loaded entries, alphabetically sorted.
   *
   * Derived rather than stored: a category exists exactly as long as an entry
   * carries it. Sorting here is not a violation of "the editor never re-sorts"
   * — that rule protects the provider's ordering of *entries*, whereas these
   * are strings with no given order.
   */
  categories: ComputedRef<string[]>;
  /** Whether the provider supplies an authoritative category list. */
  hasCategoryList: ComputedRef<boolean>;
  /** Use the host list until a fetch fails, then resume only after success. */
  usesCategoryList: ComputedRef<boolean>;
  /** Normalized host categories, or `null` until the first successful fetch. */
  categoryList: Ref<string[] | null>;
  /** Progress of the latest category-list fetch. */
  categoryListStatus: Ref<"idle" | "loading" | "ready" | "failed">;
  /** Fetch and normalize host categories; reports and rethrows failures. */
  loadCategories: () => Promise<void>;
  /**
   * Whether the provider supplied each mutation at all — `false` on the
   * provider means the capability does not exist for this user, and the UI
   * hides the corresponding affordance entirely.
   *
   * Constant for the provider's lifetime, but exposed as computed refs so
   * consumers can bind them the same way as everything else here.
   */
  canCreate: ComputedRef<boolean>;
  canUpdate: ComputedRef<boolean>;
  canDelete: ComputedRef<boolean>;
  /**
   * Whether a *particular* entry may be edited / deleted: the capability must
   * exist AND the entry must not opt out via `canUpdate` / `canDelete`.
   *
   * Use these rather than reading the flags directly, so every surface asks the
   * question the same way and the "absent means allowed" default lives in one
   * place.
   */
  canUpdateBlock: (block: SavedBlock) => boolean;
  canDeleteBlock: (block: SavedBlock) => boolean;
  /**
   * Re-read from the provider. The editor always calls this bare and filters
   * in memory; `params` exists for headless callers that want the provider to
   * filter instead (see {@link SavedBlocksListParams}).
   */
  load: (params?: SavedBlocksListParams) => Promise<void>;
  /** Rejects with an {@link SdkError} when the provider disabled `create`. */
  create: (
    name: string,
    content: Block[],
    category?: string,
  ) => Promise<SavedBlock>;
  /** Rejects when `update` is disabled or the entry opts out of editing. */
  update: (id: string, patch: SavedBlockPatch) => Promise<SavedBlock>;
  /** Rejects when `delete` is disabled or the entry opts out of deletion. */
  delete: (id: string) => Promise<void>;
}

/**
 * Reactive state over a {@link SavedBlocksProvider}.
 *
 * Owns the list, the loading flag, and the local mutations that keep the list
 * consistent after each successful call, so a provider only has to implement
 * four promise-returning methods. Errors are reported through `onError` and
 * re-thrown, leaving the local list untouched on failure.
 */
export function useSavedBlocks(
  options: UseSavedBlocksOptions,
): UseSavedBlocksReturn {
  const { provider } = options;

  const savedBlocks = ref<SavedBlock[]>([]);
  const isLoading = ref(false);
  const hasCategoryList = computed(
    () => typeof provider.listCategories === "function",
  );
  const categoryListFailed = ref(false);
  const usesCategoryList = computed(
    () => hasCategoryList.value && !categoryListFailed.value,
  );
  const categoryList = ref<string[] | null>(null);
  const categoryListStatus = ref<"idle" | "loading" | "ready" | "failed">(
    "idle",
  );
  let categoryRequestToken = 0;

  const categories = computed(() => {
    const seen = new Set<string>();
    for (const block of savedBlocks.value) {
      const category = block.category?.trim();
      if (category) seen.add(category);
    }
    return [...seen].sort((a, b) => a.localeCompare(b));
  });

  const canCreate = computed(() => typeof provider.create === "function");
  const canUpdate = computed(() => typeof provider.update === "function");
  const canDelete = computed(() => typeof provider.delete === "function");

  /** Absent flag means allowed — the flags exist only to forbid. */
  function canUpdateBlock(block: SavedBlock): boolean {
    return canUpdate.value && block.canUpdate !== false;
  }

  function canDeleteBlock(block: SavedBlock): boolean {
    return canDelete.value && block.canDelete !== false;
  }

  /**
   * The UI hides disabled actions, so reaching one of these means a programmatic
   * caller went around it. Fail loudly rather than silently no-op: a resolved
   * promise would read as "saved" to whoever awaited it.
   */
  function refuse(action: string, reason: string): never {
    throw new SdkError(
      `[Templatical] Saved blocks: ${action} is ${reason}. Check the capability before calling — the editor's own UI hides the action.`,
      { code: "provider_disabled" },
    );
  }

  /**
   * Run a consumer's event handler without letting it fail the operation.
   *
   * A handler that throws must not turn a completed write into a rejected one —
   * the UI would report a failure for a saved block that was created.
   */
  function notify(run: () => void): void {
    notifyHandler(options.onError, run);
  }

  /** An entry stored at an older `schemaVersion`, brought to the current one. */
  function readCurrent(entry: SavedBlock): SavedBlock {
    const content = migrateBlocks(entry.content, entry.schemaVersion);
    if (content === entry.content) return entry;
    return { ...entry, content, schemaVersion: CURRENT_SCHEMA_VERSION };
  }

  async function load(params?: SavedBlocksListParams): Promise<void> {
    isLoading.value = true;
    try {
      const listed = await provider.list(params);
      savedBlocks.value = listed.flatMap((entry) => {
        try {
          return [readCurrent(entry)];
        } catch (error) {
          // One entry a newer SDK wrote must not hide the rest of the library,
          // nor must a handler that throws while hearing about it.
          try {
            options.onError?.(error as Error);
          } catch {
            // The entry is left out either way.
          }
          return [];
        }
      });
    } catch (error) {
      options.onError?.(error as Error);
      throw error;
    } finally {
      isLoading.value = false;
    }
  }

  async function loadCategories(): Promise<void> {
    if (!provider.listCategories) return;
    const requestToken = ++categoryRequestToken;
    // Each write below can run a synchronous watcher (on the list, the status
    // or `usesCategoryList`) that starts a newer request. That request owns
    // the state from then on, so ownership is checked before every write.
    const owns = (): boolean => requestToken === categoryRequestToken;
    categoryListStatus.value = "loading";
    try {
      const values = await provider.listCategories();
      if (!Array.isArray(values)) {
        throw new TypeError(
          "[Templatical] Saved blocks: listCategories() must resolve to an array.",
        );
      }
      const seen = new Set<string>();
      for (const value of values) {
        if (typeof value !== "string") continue;
        const category = value.trim();
        if (category) seen.add(category);
      }
      if (!owns()) return;
      categoryList.value = [...seen];
      if (!owns()) return;
      categoryListFailed.value = false;
      if (!owns()) return;
      categoryListStatus.value = "ready";
    } catch (error) {
      // The fallback flag goes first, so a retry a watcher starts on
      // "failed" keeps free-text mode until it succeeds. The error is
      // reported before the status write that can start that retry, and only
      // while this request still owns the state, so the last report a host
      // sees is the current failure.
      if (owns()) categoryListFailed.value = true;
      if (owns()) options.onError?.(error as Error);
      if (owns()) categoryListStatus.value = "failed";
      throw error;
    }
  }

  async function create(
    name: string,
    content: Block[],
    category?: string,
  ): Promise<SavedBlock> {
    const { create: providerCreate } = provider;
    if (typeof providerCreate !== "function") {
      refuse("create", "disabled by the provider");
    }
    try {
      // Omit the key entirely when unset, rather than sending `undefined` —
      // a provider serialising the input to JSON would otherwise be handed an
      // explicit null-ish field it never asked for.
      const created = await providerCreate(
        category
          ? { name, content, schemaVersion: CURRENT_SCHEMA_VERSION, category }
          : { name, content, schemaVersion: CURRENT_SCHEMA_VERSION },
      );
      savedBlocks.value = [created, ...savedBlocks.value];
      notify(() => provider.onCreated?.(created));
      return created;
    } catch (error) {
      options.onError?.(error as Error);
      throw error;
    }
  }

  async function update(
    id: string,
    patch: SavedBlockPatch,
  ): Promise<SavedBlock> {
    const { update: providerUpdate } = provider;
    if (typeof providerUpdate !== "function") {
      refuse("update", "disabled by the provider");
    }
    // An id absent from the local list isn't refused — a headless caller may
    // legitimately patch something it never loaded. Only a loaded entry that
    // explicitly opted out is blocked.
    const local = savedBlocks.value.find((b) => b.id === id);
    if (local && local.canUpdate === false) {
      refuse("update", `not permitted for entry "${id}"`);
    }
    try {
      // Content is always written at the current version, so a patch that
      // changes it says so.
      // A rename returns the row as stored, which may predate the version
      // the list already migrated it to.
      const updated = readCurrent(
        await providerUpdate(
          id,
          patch.content === undefined
            ? patch
            : { ...patch, schemaVersion: CURRENT_SCHEMA_VERSION },
        ),
      );
      savedBlocks.value = savedBlocks.value.map((b) =>
        b.id === id ? updated : b,
      );
      notify(() => provider.onUpdated?.(updated));
      return updated;
    } catch (error) {
      options.onError?.(error as Error);
      throw error;
    }
  }

  async function deleteSavedBlock(id: string): Promise<void> {
    const { delete: providerDelete } = provider;
    if (typeof providerDelete !== "function") {
      refuse("delete", "disabled by the provider");
    }
    // Captured before the delete resolves: `onDeleted` carries the removed
    // entry itself, and there is nothing left to read once the list is
    // filtered.
    const removed = savedBlocks.value.find((b) => b.id === id) ?? null;
    if (removed && removed.canDelete === false) {
      refuse("delete", `not permitted for entry "${id}"`);
    }
    try {
      await providerDelete(id);
      savedBlocks.value = savedBlocks.value.filter((b) => b.id !== id);
      if (removed) {
        notify(() => provider.onDeleted?.(removed));
      }
    } catch (error) {
      options.onError?.(error as Error);
      throw error;
    }
  }

  return {
    savedBlocks,
    isLoading,
    categories,
    hasCategoryList,
    usesCategoryList,
    categoryList,
    categoryListStatus,
    loadCategories,
    canCreate,
    canUpdate,
    canDelete,
    canUpdateBlock,
    canDeleteBlock,
    load,
    create,
    update,
    delete: deleteSavedBlock,
  };
}
