import type { Block } from "./blocks";

/**
 * A reusable, user-authored group of blocks — saved from the canvas and
 * re-insertable into any template.
 *
 * Distinct from a *custom block* (`CustomBlockDefinition`), which is a
 * developer-defined block **type** with its own template and field schema.
 * A saved block is an instance-level snapshot of ordinary blocks.
 */
export interface SavedBlock {
  /**
   * Store-assigned identifier. Returned by {@link SavedBlocksProvider.create}
   * — the editor never generates it, so the store stays the authority on
   * identity (database primary key, storage slug, etc.).
   */
  id: string;
  name: string;
  /**
   * Top-level blocks captured in this saved block. A `section` carries its own
   * `children`, so a whole section-with-columns round-trips as one entry.
   *
   * Blocks are re-identified on insert (via `cloneBlock`), so the IDs stored
   * here never collide with the blocks already on a canvas.
   */
  content: Block[];
  /**
   * The stored-shape version `content` was saved in (see
   * `TemplateContent.schemaVersion`). The editor sends it with every create
   * and every content update; store it with the row and return it. An entry
   * without one is from before 1.0 and is read as version 0: `useSavedBlocks`
   * migrates it when the list loads.
   */
  schemaVersion: number;
  /**
   * Optional flat grouping, surfaced in the browser as a filter. The editor
   * offers free text unless the provider supplies a fixed category list.
   * The browser filter derives its categories from loaded entries in either
   * mode.
   */
  category?: string;
  /**
   * Per-entry permission carve-outs. **Absent means allowed** — the provider's
   * `update` / `delete` already say whether the capability exists at all, so
   * these exist only to forbid it on *particular* entries (a shared block a
   * viewer may insert but not edit, someone else's block, a locked entry).
   *
   * Return them from your API alongside the row, where the answer is already
   * known — the editor never second-guesses them and never computes its own.
   * When one is `false` the corresponding control is not rendered for that
   * entry.
   */
  canUpdate?: boolean;
  canDelete?: boolean;
  /**
   * Store-assigned timestamps, used for display only: the browser shows a
   * relative "5m ago" label per entry (preferring `updatedAt`, falling back to
   * `createdAt`) with the absolute date on hover.
   *
   * They do **not** affect ordering — the editor renders whatever order
   * `list()` returns and never re-sorts. Both are optional; omit them and the
   * label is simply not shown.
   */
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Parameters for {@link SavedBlocksProvider.list}. An object (rather than
 * positional arguments) so future filters can be added without breaking
 * existing provider implementations.
 *
 * **These are only sent by headless callers.** The editor's own browser calls
 * `list()` with no parameters and filters the loaded entries in memory — that
 * way a provider stays a dumb store and still gets a working search box and
 * category filter. They arrive only when you drive `useSavedBlocks`
 * yourself (see the guide's "Headless use"), so implement them if you want
 * server-side filtering for your own UI and ignore them otherwise.
 */
export interface SavedBlocksListParams {
  /** Free-text filter over the saved block's `name`. */
  search?: string;
  /** Exact-match filter over {@link SavedBlock.category}. */
  category?: string;
}

/** Payload for {@link SavedBlocksProvider.create}. */
export interface SavedBlockInput {
  name: string;
  content: Block[];
  /** The version `content` is in: always `CURRENT_SCHEMA_VERSION`. */
  schemaVersion: number;
  category?: string;
}

/**
 * Partial patch for {@link SavedBlocksProvider.update}. Only the keys present
 * are being changed — `category: ""` clears the category, whereas omitting the
 * key leaves it alone. A patch that carries `content` carries `schemaVersion`
 * with it.
 */
export type SavedBlockPatch = Partial<{
  name: string;
  content: Block[];
  schemaVersion: number;
  category: string;
}>;

/** Second argument of `SavedBlocksOptions.onInserted`. */
export interface SavedBlockInsertMeta {
  /**
   * Ids of the top-level blocks the insert placed on the canvas, in content
   * order. These are the fresh ids `cloneBlock` generated, not the ids stored
   * in `SavedBlock.content`.
   */
  blockIds: string[];
}

/**
 * Outward notifications for saved-block mutations. Every member is optional.
 *
 * Separate from storage methods. {@link SavedBlocksProvider} extends this
 * with methods for reading and writing entries.
 */
export interface SavedBlocksOptions {
  /** A saved block was created and prepended to the list. */
  onCreated?: (block: SavedBlock) => void;
  /** A saved block was updated and its list entry replaced. */
  onUpdated?: (block: SavedBlock) => void;
  /**
   * A saved block was deleted and filtered out of the list. `delete` resolves
   * to nothing, so this carries the entry the editor captured before removing
   * it — not an id.
   *
   * Fires only when the entry was present in the locally loaded list at the
   * time of the delete, since that capture is where the entry comes from.
   * Deleting an id that was never loaded — e.g. a headless caller acting on
   * an id from elsewhere — still deletes successfully; there is just nothing
   * to pass, so this does not fire.
   */
  onDeleted?: (block: SavedBlock) => void;
  /** A saved block's content was inserted into the canvas. */
  onInserted?: (block: SavedBlock, meta: SavedBlockInsertMeta) => void;
}

/**
 * Storage contract for saved blocks. Implement it to back the editor's saved
 * blocks UI with your own persistence — the editor owns the save dialog, the
 * browser, and insertion; you own the transport.
 *
 * Pass an implementation as `savedBlocks` to `init()`. When omitted, the
 * feature stays off entirely and none of its UI renders.
 *
 * Every method may reject; the editor surfaces the failure through the
 * editor's `onError` callback and leaves its in-memory list untouched.
 *
 * **Each mutation can be turned off by passing `false` instead of a function.**
 * The editor then hides the affordance rather than letting the user try and
 * fail. They are required rather than optional precisely so that disabling is a
 * decision you state, never something you get by forgetting a method. Setting
 * all three yields a **read-only library**: users still browse, preview and
 * insert, because insertion only touches the canvas and never your store.
 *
 * ```ts
 * const provider: SavedBlocksProvider = {
 *   list: ({ search } = {}) =>
 *     fetch(`/api/saved-blocks?search=${search ?? ""}`).then((r) => r.json()),
 *   create: (input) =>
 *     fetch("/api/saved-blocks", {
 *       method: "POST",
 *       headers: { "Content-Type": "application/json" },
 *       body: JSON.stringify(input),
 *     }).then((r) => r.json()),
 *   update: (id, patch) =>
 *     fetch(`/api/saved-blocks/${id}`, {
 *       method: "PUT",
 *       headers: { "Content-Type": "application/json" },
 *       body: JSON.stringify(patch),
 *     }).then((r) => r.json()),
 *   delete: (id) =>
 *     fetch(`/api/saved-blocks/${id}`, { method: "DELETE" }).then(() => undefined),
 * };
 * ```
 */
export interface SavedBlocksProvider extends SavedBlocksOptions {
  /**
   * Fetch saved blocks. The editor calls this with no arguments and expects
   * everything the current user may see — scoping the result per user, tenant
   * or permission is yours to do here. {@link SavedBlocksListParams} is only
   * populated by headless callers; honouring it is optional.
   *
   * The one method that cannot be disabled: without it the feature has nothing
   * to show.
   */
  list(params?: SavedBlocksListParams): Promise<SavedBlock[]>;
  /**
   * The complete set of categories a saved block may use. Optional.
   * When set, the category field in the save dialog and in rename is a select
   * of these values plus "No category", instead of free text.
   */
  listCategories?: () => Promise<string[]>;
  /**
   * Persist a new saved block and return it with its store-assigned `id`, or
   * `false` to disable saving entirely — the block chrome's bookmark action
   * disappears and no pick session can be started.
   */
  create: false | ((input: SavedBlockInput) => Promise<SavedBlock>);
  /**
   * Apply a partial update and return the stored result, or `false` to disable
   * editing entirely. Renaming is `update(id, { name })` and recategorising is
   * `update(id, { category })` — there are no separate methods for either.
   *
   * To allow editing in general but forbid it on particular entries, keep the
   * function and set {@link SavedBlock.canUpdate} to `false` on those.
   */
  update: false | ((id: string, patch: SavedBlockPatch) => Promise<SavedBlock>);
  /**
   * Remove a saved block, resolving once the store has applied the delete, or
   * `false` to disable deletion entirely. Per-entry exceptions go through
   * {@link SavedBlock.canDelete}.
   */
  delete: false | ((id: string) => Promise<void>);
}
