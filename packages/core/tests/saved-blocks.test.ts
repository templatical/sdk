import { describe, expect, it, vi } from "vitest";
import { watch } from "vue";
import { useSavedBlocks } from "../src/saved-blocks";
import type { SavedBlock, SavedBlocksProvider } from "@templatical/types";

function createSavedBlock(id: string, name: string): SavedBlock {
  return {
    id,
    name,
    content: [],
    schemaVersion: 1,
    createdAt: "",
    updatedAt: "",
  };
}

/**
 * Minimal stub of the public provider contract. Every method is a vi.fn so
 * tests can assert the exact arguments the composable forwards.
 */
function createMockProvider(
  overrides: Partial<SavedBlocksProvider> = {},
): SavedBlocksProvider {
  return {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue(createSavedBlock("new", "New")),
    update: vi.fn().mockResolvedValue(createSavedBlock("new", "New")),
    delete: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("useSavedBlocks", () => {
  it("starts with an empty list and not loading", () => {
    const { savedBlocks, isLoading } = useSavedBlocks({
      provider: createMockProvider(),
    });

    expect(savedBlocks.value).toEqual([]);
    expect(isLoading.value).toBe(false);
  });

  describe("load", () => {
    it("loads saved blocks from the provider", async () => {
      const stored = [
        createSavedBlock("b1", "Header"),
        createSavedBlock("b2", "Footer"),
      ];
      const provider = createMockProvider({
        list: vi.fn().mockResolvedValue(stored),
      });

      const { savedBlocks, load } = useSavedBlocks({ provider });
      await load();

      expect(savedBlocks.value).toEqual(stored);
    });

    /* `load` forwards its params verbatim. The editor's own browser always
       calls it bare and filters in memory; these params only arrive from
       headless callers driving the composable themselves. */
    it("forwards a search term to the provider", async () => {
      const provider = createMockProvider();

      const { load } = useSavedBlocks({ provider });
      await load({ search: "header" });

      expect(provider.list).toHaveBeenCalledWith({ search: "header" });
    });

    it("forwards a category filter to the provider", async () => {
      const provider = createMockProvider();

      const { load } = useSavedBlocks({ provider });
      await load({ category: "Promos" });

      expect(provider.list).toHaveBeenCalledWith({ category: "Promos" });
    });

    it("forwards both filters together", async () => {
      const provider = createMockProvider();

      const { load } = useSavedBlocks({ provider });
      await load({ search: "header", category: "Promos" });

      expect(provider.list).toHaveBeenCalledWith({
        search: "header",
        category: "Promos",
      });
    });

    it("passes nothing through when called with no argument", async () => {
      const provider = createMockProvider();

      const { load } = useSavedBlocks({ provider });
      await load();

      // Bare, not `{ search: undefined }` — a provider inspecting its argument
      // sees "no filters requested" rather than an object of empty keys.
      expect(provider.list).toHaveBeenCalledWith(undefined);
    });

    it("sets isLoading during the fetch and clears it after", async () => {
      const provider = createMockProvider();

      const { isLoading, load } = useSavedBlocks({ provider });

      const promise = load();
      expect(isLoading.value).toBe(true);

      await promise;
      expect(isLoading.value).toBe(false);
    });

    it("clears isLoading even when the provider rejects", async () => {
      const provider = createMockProvider({
        list: vi.fn().mockRejectedValue(new Error("Network error")),
      });

      const { isLoading, load } = useSavedBlocks({ provider });

      await expect(load()).rejects.toThrow("Network error");
      expect(isLoading.value).toBe(false);
    });

    it("calls onError and rethrows on failure", async () => {
      const error = new Error("Network error");
      const provider = createMockProvider({
        list: vi.fn().mockRejectedValue(error),
      });
      const onError = vi.fn();

      const { load, savedBlocks } = useSavedBlocks({ provider, onError });

      await expect(load()).rejects.toThrow("Network error");
      expect(onError).toHaveBeenCalledWith(error);
      expect(savedBlocks.value).toEqual([]);
    });
  });

  describe("create", () => {
    it("prepends the created block to the list", async () => {
      const existing = createSavedBlock("b1", "Header");
      const created = createSavedBlock("b2", "Footer");
      const provider = createMockProvider({
        list: vi.fn().mockResolvedValue([existing]),
        create: vi.fn().mockResolvedValue(created),
      });

      const { savedBlocks, load, create } = useSavedBlocks({ provider });

      await load();
      const result = await create("Footer", []);

      expect(result).toEqual(created);
      expect(savedBlocks.value[0]).toEqual(created);
      expect(savedBlocks.value[1]).toEqual(existing);
    });

    it("forwards name and content to the provider", async () => {
      const provider = createMockProvider();

      const { create } = useSavedBlocks({ provider });
      await create("Hero", []);

      expect(provider.create).toHaveBeenCalledWith({
        name: "Hero",
        content: [],
        schemaVersion: 1,
      });
    });

    it("creates with an empty name string", async () => {
      const created = createSavedBlock("b1", "");
      const provider = createMockProvider({
        create: vi.fn().mockResolvedValue(created),
      });

      const { savedBlocks, create } = useSavedBlocks({ provider });
      const result = await create("", []);

      expect(result).toEqual(created);
      expect(savedBlocks.value[0].name).toBe("");
      expect(provider.create).toHaveBeenCalledWith({
        name: "",
        content: [],
        schemaVersion: 1,
      });
    });

    it("calls onError and rethrows on failure, leaving the list untouched", async () => {
      const error = new Error("Create failed");
      const provider = createMockProvider({
        create: vi.fn().mockRejectedValue(error),
      });
      const onError = vi.fn();

      const { create, savedBlocks } = useSavedBlocks({ provider, onError });

      await expect(create("Test", [])).rejects.toThrow("Create failed");
      expect(onError).toHaveBeenCalledWith(error);
      expect(savedBlocks.value).toEqual([]);
    });
  });

  describe("update", () => {
    it("replaces the matching block in the list", async () => {
      const b1 = createSavedBlock("b1", "Header");
      const b2 = createSavedBlock("b2", "Footer");
      const updated = createSavedBlock("b1", "Updated Header");
      const provider = createMockProvider({
        list: vi.fn().mockResolvedValue([b1, b2]),
        update: vi.fn().mockResolvedValue(updated),
      });

      const { savedBlocks, load, update } = useSavedBlocks({ provider });

      await load();
      await update("b1", { name: "Updated Header" });

      expect(savedBlocks.value[0]).toEqual(updated);
      expect(savedBlocks.value[1]).toEqual(b2);
    });

    it("forwards a rename as a name-only patch", async () => {
      const provider = createMockProvider();

      const { update } = useSavedBlocks({ provider });
      await update("b1", { name: "Renamed" });

      expect(provider.update).toHaveBeenCalledWith("b1", { name: "Renamed" });
    });

    it("leaves the list unchanged when the id is not present locally", async () => {
      const b1 = createSavedBlock("b1", "Header");
      const updated = createSavedBlock("nonexistent", "Updated");
      const provider = createMockProvider({
        list: vi.fn().mockResolvedValue([b1]),
        update: vi.fn().mockResolvedValue(updated),
      });

      const { savedBlocks, load, update } = useSavedBlocks({ provider });

      await load();
      const result = await update("nonexistent", { name: "Updated" });

      // The provider response is still returned to the caller...
      expect(result).toEqual(updated);
      // ...but the local list has no matching id, so it stays as-is.
      expect(savedBlocks.value).toHaveLength(1);
      expect(savedBlocks.value[0]).toEqual(b1);
    });

    it("calls onError and rethrows on failure", async () => {
      const error = new Error("Update failed");
      const provider = createMockProvider({
        update: vi.fn().mockRejectedValue(error),
      });
      const onError = vi.fn();

      const { update } = useSavedBlocks({ provider, onError });

      await expect(update("b1", { name: "x" })).rejects.toThrow(
        "Update failed",
      );
      expect(onError).toHaveBeenCalledWith(error);
    });
  });

  describe("delete", () => {
    it("removes the block from the list", async () => {
      const b1 = createSavedBlock("b1", "Header");
      const b2 = createSavedBlock("b2", "Footer");
      const provider = createMockProvider({
        list: vi.fn().mockResolvedValue([b1, b2]),
      });

      const saved = useSavedBlocks({ provider });
      const { savedBlocks, load, delete: deleteSavedBlock } = saved;

      await load();
      await deleteSavedBlock("b1");

      expect(Object.keys(saved)).not.toContain("remove");
      expect(savedBlocks.value).toEqual([b2]);
      expect(provider.delete).toHaveBeenCalledWith("b1");
    });

    it("calls onError and rethrows on failure, keeping the block in the list", async () => {
      const b1 = createSavedBlock("b1", "Header");
      const error = new Error("Delete failed");
      const provider = createMockProvider({
        list: vi.fn().mockResolvedValue([b1]),
        delete: vi.fn().mockRejectedValue(error),
      });
      const onError = vi.fn();

      const { savedBlocks, load, delete: deleteSavedBlock } = useSavedBlocks({
        provider,
        onError,
      });

      await load();
      await expect(deleteSavedBlock("b1")).rejects.toThrow("Delete failed");

      expect(onError).toHaveBeenCalledWith(error);
      expect(savedBlocks.value).toEqual([b1]);
    });

    it("rethrows without onError when none is provided", async () => {
      const provider = createMockProvider({
        delete: vi.fn().mockRejectedValue(new Error("Delete failed")),
      });

      const { delete: deleteSavedBlock } = useSavedBlocks({ provider });

      await expect(deleteSavedBlock("b1")).rejects.toThrow("Delete failed");
    });
  });
});

describe("useSavedBlocks categories", () => {
  function categorised(
    id: string,
    name: string,
    category?: string,
  ): SavedBlock {
    return {
      id,
      name,
      content: [],
      schemaVersion: 1,
      ...(category ? { category } : {}),
    };
  }

  /* Derived, never stored: a category exists exactly as long as some entry
     carries it, which is what lets the browser build its filter without a
     registry or a fifth provider method. */
  it("derives the distinct categories of the loaded entries", async () => {
    const provider = createMockProvider({
      list: vi
        .fn()
        .mockResolvedValue([
          categorised("a", "A", "Promos"),
          categorised("b", "B", "Headers"),
          categorised("c", "C", "Promos"),
        ]),
    });

    const { categories, load } = useSavedBlocks({ provider });
    await load();

    expect(categories.value).toEqual(["Headers", "Promos"]);
  });

  it("sorts alphabetically regardless of provider order", async () => {
    const provider = createMockProvider({
      list: vi
        .fn()
        .mockResolvedValue([
          categorised("a", "A", "Zeta"),
          categorised("b", "B", "alpha"),
          categorised("c", "C", "Mid"),
        ]),
    });

    const { categories, load } = useSavedBlocks({ provider });
    await load();

    // `localeCompare`, so case doesn't push lowercase to the end.
    expect(categories.value).toEqual(["alpha", "Mid", "Zeta"]);
  });

  it("ignores entries with no category, and blank ones", async () => {
    const provider = createMockProvider({
      list: vi
        .fn()
        .mockResolvedValue([
          categorised("a", "A"),
          categorised("b", "B", "   "),
          categorised("c", "C", "Real"),
        ]),
    });

    const { categories, load } = useSavedBlocks({ provider });
    await load();

    expect(categories.value).toEqual(["Real"]);
  });

  it("is empty when nothing is categorised", async () => {
    const provider = createMockProvider({
      list: vi.fn().mockResolvedValue([categorised("a", "A")]),
    });

    const { categories, load } = useSavedBlocks({ provider });
    await load();

    expect(categories.value).toEqual([]);
  });

  it("picks up a category introduced by a create", async () => {
    const provider = createMockProvider({
      create: vi.fn().mockResolvedValue(categorised("n", "New", "Fresh")),
    });

    const { categories, create } = useSavedBlocks({ provider });
    expect(categories.value).toEqual([]);

    await create("New", [], "Fresh");

    expect(categories.value).toEqual(["Fresh"]);
  });

  it("drops a category whose last entry was removed", async () => {
    const provider = createMockProvider({
      list: vi
        .fn()
        .mockResolvedValue([
          categorised("a", "A", "Solo"),
          categorised("b", "B", "Kept"),
        ]),
    });

    const { categories, load, delete: deleteSavedBlock } = useSavedBlocks({ provider });
    await load();
    expect(categories.value).toEqual(["Kept", "Solo"]);

    await deleteSavedBlock("a");

    expect(categories.value).toEqual(["Kept"]);
  });

  it("follows a recategorising update", async () => {
    const provider = createMockProvider({
      list: vi.fn().mockResolvedValue([categorised("a", "A", "Before")]),
      update: vi.fn().mockResolvedValue(categorised("a", "A", "After")),
    });

    const { categories, load, update } = useSavedBlocks({ provider });
    await load();
    expect(categories.value).toEqual(["Before"]);

    await update("a", { category: "After" });

    expect(categories.value).toEqual(["After"]);
  });
});

describe("useSavedBlocks create with category", () => {
  it("sends the category through to the provider", async () => {
    const provider = createMockProvider();

    const { create } = useSavedBlocks({ provider });
    await create("Hero", [], "Promos");

    expect(provider.create).toHaveBeenCalledWith({
      name: "Hero",
      content: [],
      schemaVersion: 1,
      category: "Promos",
    });
  });

  it("omits the key entirely when no category is given", async () => {
    const provider = createMockProvider();

    const { create } = useSavedBlocks({ provider });
    await create("Hero", []);

    // Not `{ category: undefined }` — a provider serialising this to JSON
    // should not receive a field the caller never set.
    expect(provider.create).toHaveBeenCalledWith({
      name: "Hero",
      content: [],
      schemaVersion: 1,
    });
    const [input] = (provider.create as ReturnType<typeof vi.fn>).mock.calls[0];
    expect("category" in input).toBe(false);
  });

  it("omits the key for an empty-string category", async () => {
    const provider = createMockProvider();

    const { create } = useSavedBlocks({ provider });
    await create("Hero", [], "");

    const [input] = (provider.create as ReturnType<typeof vi.fn>).mock.calls[0];
    expect("category" in input).toBe(false);
  });
});

describe("useSavedBlocks permissions", () => {
  function entry(
    id: string,
    flags: Partial<Pick<SavedBlock, "canUpdate" | "canDelete">> = {},
  ): SavedBlock {
    return { id, name: id, content: [], schemaVersion: 1, ...flags };
  }

  /* A provider passes `false` instead of a function to withhold a mutation.
     Required rather than optional so disabling is stated, never accidental. */
  describe("capability flags", () => {
    it("reports all three enabled for a fully implemented provider", () => {
      const { canCreate, canUpdate, canDelete } = useSavedBlocks({
        provider: createMockProvider(),
      });

      expect(canCreate.value).toBe(true);
      expect(canUpdate.value).toBe(true);
      expect(canDelete.value).toBe(true);
    });

    it("reports create disabled without affecting the others", () => {
      const { canCreate, canUpdate, canDelete } = useSavedBlocks({
        provider: createMockProvider({ create: false }),
      });

      expect(canCreate.value).toBe(false);
      expect(canUpdate.value).toBe(true);
      expect(canDelete.value).toBe(true);
    });

    it("reports update disabled without affecting the others", () => {
      const { canCreate, canUpdate, canDelete } = useSavedBlocks({
        provider: createMockProvider({ update: false }),
      });

      expect(canUpdate.value).toBe(false);
      expect(canCreate.value).toBe(true);
      expect(canDelete.value).toBe(true);
    });

    it("reports delete disabled without affecting the others", () => {
      const { canCreate, canUpdate, canDelete } = useSavedBlocks({
        provider: createMockProvider({ delete: false }),
      });

      expect(canDelete.value).toBe(false);
      expect(canCreate.value).toBe(true);
      expect(canUpdate.value).toBe(true);
    });

    // The read-only library: browse and insert still work, because inserting
    // never touches the store.
    it("supports a fully read-only provider that can still list", async () => {
      const stored = [entry("a")];
      const { canCreate, canUpdate, canDelete, savedBlocks, load } =
        useSavedBlocks({
          provider: createMockProvider({
            list: vi.fn().mockResolvedValue(stored),
            create: false,
            update: false,
            delete: false,
          }),
        });

      await load();

      expect([canCreate.value, canUpdate.value, canDelete.value]).toEqual([
        false,
        false,
        false,
      ]);
      expect(savedBlocks.value).toEqual(stored);
    });
  });

  describe("refusing disabled mutations", () => {
    /* The UI hides these, so arriving here means a programmatic caller went
       around it — reject rather than resolve, or the caller reads it as saved. */
    it("rejects create when the provider disabled it", async () => {
      const { create } = useSavedBlocks({
        provider: createMockProvider({ create: false }),
      });

      await expect(create("Hero", [])).rejects.toThrow(/create is disabled/);
    });

    it("rejects update when the provider disabled it", async () => {
      const { update } = useSavedBlocks({
        provider: createMockProvider({ update: false }),
      });

      await expect(update("a", { name: "x" })).rejects.toThrow(
        /update is disabled/,
      );
    });

    it("rejects delete when the provider disabled it", async () => {
      const { delete: deleteSavedBlock } = useSavedBlocks({
        provider: createMockProvider({ delete: false }),
      });

      await expect(deleteSavedBlock("a")).rejects.toThrow(/delete is disabled/);
    });

    it("leaves the list untouched when a mutation is refused", async () => {
      const stored = [entry("a")];
      const { savedBlocks, load, delete: deleteSavedBlock } = useSavedBlocks({
        provider: createMockProvider({
          list: vi.fn().mockResolvedValue(stored),
          delete: false,
        }),
      });
      await load();

      await expect(deleteSavedBlock("a")).rejects.toThrow();

      expect(savedBlocks.value).toEqual(stored);
    });

    it("never calls the provider for a refused mutation", async () => {
      const provider = createMockProvider({ create: false });

      const { create } = useSavedBlocks({ provider });
      await expect(create("Hero", [])).rejects.toThrow();

      // `list` is the only thing that should have been reachable.
      expect(provider.list).not.toHaveBeenCalled();
    });
  });

  describe("per-entry permissions", () => {
    /* Absent means allowed: the capability flags already say whether an action
       exists at all, so these exist purely to carve out exceptions. */
    it("allows an entry with no flags", async () => {
      const { canUpdateBlock, canDeleteBlock } = useSavedBlocks({
        provider: createMockProvider(),
      });
      const block = entry("a");

      expect(canUpdateBlock(block)).toBe(true);
      expect(canDeleteBlock(block)).toBe(true);
    });

    it("honours an explicit false per entry", () => {
      const { canUpdateBlock, canDeleteBlock } = useSavedBlocks({
        provider: createMockProvider(),
      });

      expect(canUpdateBlock(entry("a", { canUpdate: false }))).toBe(false);
      expect(canDeleteBlock(entry("a", { canDelete: false }))).toBe(false);
    });

    it("treats the two flags independently", () => {
      const { canUpdateBlock, canDeleteBlock } = useSavedBlocks({
        provider: createMockProvider(),
      });
      const block = entry("a", { canUpdate: false, canDelete: true });

      expect(canUpdateBlock(block)).toBe(false);
      expect(canDeleteBlock(block)).toBe(true);
    });

    it("an entry flag cannot re-enable a capability the provider withheld", () => {
      const { canUpdateBlock } = useSavedBlocks({
        provider: createMockProvider({ update: false }),
      });

      // `canUpdate: true` is not an override — the capability wins.
      expect(canUpdateBlock(entry("a", { canUpdate: true }))).toBe(false);
    });

    it("rejects updating a loaded entry that opted out", async () => {
      const { load, update } = useSavedBlocks({
        provider: createMockProvider({
          list: vi.fn().mockResolvedValue([entry("a", { canUpdate: false })]),
        }),
      });
      await load();

      await expect(update("a", { name: "x" })).rejects.toThrow(
        /not permitted for entry "a"/,
      );
    });

    it("rejects deleting a loaded entry that opted out", async () => {
      const { load, delete: deleteSavedBlock } = useSavedBlocks({
        provider: createMockProvider({
          list: vi.fn().mockResolvedValue([entry("a", { canDelete: false })]),
        }),
      });
      await load();

      await expect(deleteSavedBlock("a")).rejects.toThrow(/not permitted for entry "a"/);
    });

    it("still permits sibling entries that did not opt out", async () => {
      const provider = createMockProvider({
        list: vi
          .fn()
          .mockResolvedValue([
            entry("locked", { canDelete: false }),
            entry("free"),
          ]),
      });
      const { load, delete: deleteSavedBlock } = useSavedBlocks({ provider });
      await load();

      await deleteSavedBlock("free");

      expect(provider.delete).toHaveBeenCalledWith("free");
    });

    it("does not refuse an id that was never loaded", async () => {
      // A headless caller may legitimately patch something outside the list.
      const provider = createMockProvider();
      const { update } = useSavedBlocks({ provider });

      await update("never-loaded", { name: "x" });

      expect(provider.update).toHaveBeenCalledWith("never-loaded", {
        name: "x",
      });
    });
  });
});

describe("useSavedBlocks events", () => {
  it("fires onCreated once with the created block", async () => {
    const created = createSavedBlock("b2", "Footer");
    const onCreated = vi.fn();
    const provider = createMockProvider({
      create: vi.fn().mockResolvedValue(created),
      onCreated,
    });

    const { create } = useSavedBlocks({ provider });
    await create("Footer", []);

    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(onCreated).toHaveBeenCalledWith(created);
  });

  it("keeps create successful when onCreated throws, and reports through onError", async () => {
    const onError = vi.fn();
    const provider = createMockProvider({
      onCreated: () => {
        throw new Error("handler blew up");
      },
    });

    const { create } = useSavedBlocks({ provider, onError });

    await expect(create("Footer", [])).resolves.toMatchObject({ id: "new" });
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].message).toBe("handler blew up");
  });

  it("fires onUpdated once with the updated block", async () => {
    const updated = createSavedBlock("b1", "Updated Header");
    const onUpdated = vi.fn();
    const provider = createMockProvider({
      update: vi.fn().mockResolvedValue(updated),
      onUpdated,
    });

    const { update } = useSavedBlocks({ provider });
    await update("b1", { name: "Updated Header" });

    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(onUpdated).toHaveBeenCalledWith(updated);
  });

  it("keeps update successful when onUpdated throws, and reports through onError", async () => {
    const onError = vi.fn();
    const provider = createMockProvider({
      onUpdated: () => {
        throw new Error("handler blew up");
      },
    });

    const { update } = useSavedBlocks({ provider, onError });

    await expect(update("b1", { name: "x" })).resolves.toMatchObject({
      id: "new",
    });
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].message).toBe("handler blew up");
  });

  it("fires onDeleted with the removed block itself, not just its id", async () => {
    const b1 = createSavedBlock("b1", "Header");
    const onDeleted = vi.fn();
    const provider = createMockProvider({
      list: vi.fn().mockResolvedValue([b1]),
      onDeleted,
    });

    const { load, delete: deleteSavedBlock } = useSavedBlocks({ provider });
    await load();
    await deleteSavedBlock("b1");

    // An implementation passing just the id would satisfy a bare "was
    // called" check — asserting a property (and full equality) catches that.
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(onDeleted.mock.calls[0][0].name).toBe("Header");
    expect(onDeleted).toHaveBeenCalledWith(b1);
  });

  it("fires nothing when the deleted id was never loaded locally", async () => {
    const onDeleted = vi.fn();
    const provider = createMockProvider({ onDeleted });

    const { delete: deleteSavedBlock } = useSavedBlocks({ provider });
    await deleteSavedBlock("never-loaded");

    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("keeps delete successful when onDeleted throws, and reports through onError", async () => {
    const b1 = createSavedBlock("b1", "Header");
    const onError = vi.fn();
    const provider = createMockProvider({
      list: vi.fn().mockResolvedValue([b1]),
      onDeleted: () => {
        throw new Error("handler blew up");
      },
    });

    const { load, delete: deleteSavedBlock, savedBlocks } = useSavedBlocks({
      provider,
      onError,
    });
    await load();
    await deleteSavedBlock("b1");

    expect(savedBlocks.value).toEqual([]);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].message).toBe("handler blew up");
  });
});

describe("useSavedBlocks category list", () => {
  function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (reason: Error) => void;
    const promise = new Promise<T>((done, fail) => {
      resolve = done;
      reject = fail;
    });
    return { promise, resolve, reject };
  }

  it("does nothing when the provider has no category list", async () => {
    const provider = createMockProvider();
    const state = useSavedBlocks({ provider });

    expect(state.hasCategoryList.value).toBe(false);
    expect(state.usesCategoryList.value).toBe(false);
    expect(state.categoryList.value).toBe(null);
    expect(state.categoryListStatus.value).toBe("idle");
    await state.loadCategories();
    expect(state.categoryList.value).toBe(null);
    expect(state.categoryListStatus.value).toBe("idle");
    expect(provider.list).not.toHaveBeenCalled();
  });

  it("trims and deduplicates host categories while keeping host order", async () => {
    let resolve!: (value: string[]) => void;
    const listCategories = vi.fn().mockImplementation(
      () =>
        new Promise<string[]>((done) => {
          resolve = done;
        }),
    );
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
    });

    expect(state.hasCategoryList.value).toBe(true);
    const pending = state.loadCategories();
    expect(state.categoryListStatus.value).toBe("loading");
    expect(state.categoryList.value).toBe(null);
    resolve([" Promos ", "", "Headers", "Promos", "  ", "Zeta"]);
    await pending;

    expect(listCategories).toHaveBeenCalledTimes(1);
    expect(state.categoryList.value).toEqual(["Promos", "Headers", "Zeta"]);
    expect(state.categoryListStatus.value).toBe("ready");
  });

  it("treats a non-array category response as a failed fetch", async () => {
    const listCategories = vi
      .fn()
      .mockResolvedValueOnce(["Previous"])
      .mockResolvedValueOnce("abc");
    const onError = vi.fn();
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
      onError,
    });
    await state.loadCategories();

    const failing = state.loadCategories();
    await expect(failing).rejects.toThrow(/listCategories/);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toBeInstanceOf(TypeError);
    expect(state.categoryList.value).toEqual(["Previous"]);
    expect(state.categoryListStatus.value).toBe("failed");
    expect(state.usesCategoryList.value).toBe(false);
  });

  it("skips non-string category entries and normalizes the strings", async () => {
    const listCategories = vi.fn().mockResolvedValue(["A", 3, null, " B "]);
    const onError = vi.fn();
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
      onError,
    });

    await state.loadCategories();

    expect(state.categoryList.value).toEqual(["A", "B"]);
    expect(state.categoryListStatus.value).toBe("ready");
    expect(onError).not.toHaveBeenCalled();
  });

  it("reports failure, retains the previous list, and recovers on a later fetch", async () => {
    const error = new Error("categories unavailable");
    const listCategories = vi
      .fn()
      .mockResolvedValueOnce(["Promos", "Headers"])
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(["Footers"]);
    const onError = vi.fn();
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
      onError,
    });

    await state.loadCategories();
    const failing = state.loadCategories();
    expect(state.categoryListStatus.value).toBe("loading");
    expect(state.categoryList.value).toEqual(["Promos", "Headers"]);
    await expect(failing).rejects.toThrow("categories unavailable");
    expect(onError).toHaveBeenCalledWith(error);
    expect(state.categoryListStatus.value).toBe("failed");
    expect(state.categoryList.value).toEqual(["Promos", "Headers"]);

    await state.loadCategories();
    expect(state.categoryListStatus.value).toBe("ready");
    expect(state.categoryList.value).toEqual(["Footers"]);
  });

  it("keeps the newer category list when an older request resolves last", async () => {
    const older = deferred<string[]>();
    const newer = deferred<string[]>();
    const listCategories = vi
      .fn()
      .mockImplementationOnce(() => older.promise)
      .mockImplementationOnce(() => newer.promise);
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
    });

    const first = state.loadCategories();
    const second = state.loadCategories();
    newer.resolve(["Newer", "Promos"]);
    await second;
    older.resolve(["Older"]);
    await first;

    expect(listCategories).toHaveBeenCalledTimes(2);
    expect(state.categoryList.value).toEqual(["Newer", "Promos"]);
    expect(state.categoryListStatus.value).toBe("ready");
  });

  it("leaves the status to a newer request started by a watcher on the list", async () => {
    const first = deferred<string[]>();
    const second = deferred<string[]>();
    const listCategories = vi
      .fn()
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
    });
    let started: Promise<void> | null = null;
    watch(
      state.categoryList,
      () => {
        if (!started) started = state.loadCategories();
      },
      { flush: "sync" },
    );

    const pending = state.loadCategories();
    first.resolve(["Promos"]);
    await pending;

    expect(listCategories).toHaveBeenCalledTimes(2);
    expect(state.categoryListStatus.value).toBe("loading");
    second.resolve(["Headers"]);
    await started;
    expect(state.categoryListStatus.value).toBe("ready");
    expect(state.categoryList.value).toEqual(["Headers"]);
  });

  it("keeps the failure from a request a status watcher starts on ready", async () => {
    const error = new Error("categories down");
    const listCategories = vi
      .fn()
      .mockImplementationOnce(async () => ["Promos"])
      .mockImplementationOnce(() => {
        throw error;
      });
    const onError = vi.fn();
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
      onError,
    });
    let started: Promise<void> | null = null;
    watch(
      state.categoryListStatus,
      (status) => {
        if (status === "ready" && !started)
          started = state.loadCategories().catch(() => {});
      },
      { flush: "sync" },
    );

    await state.loadCategories();
    await started;

    expect(listCategories).toHaveBeenCalledTimes(2);
    expect(state.categoryListStatus.value).toBe("failed");
    expect(state.usesCategoryList.value).toBe(false);
    expect(onError).toHaveBeenCalledWith(error);
  });

  it("keeps the failure from a request a usesCategoryList watcher starts", async () => {
    const error = new Error("categories down");
    const listCategories = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error("first down");
      })
      .mockImplementationOnce(async () => ["Promos"])
      .mockImplementationOnce(() => {
        throw error;
      });
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
      onError: () => {},
    });
    await state.loadCategories().catch(() => {});
    expect(state.usesCategoryList.value).toBe(false);
    let started: Promise<void> | null = null;
    watch(
      state.usesCategoryList,
      (uses) => {
        if (uses && !started) started = state.loadCategories().catch(() => {});
      },
      { flush: "sync" },
    );

    await state.loadCategories();
    await started;

    expect(listCategories).toHaveBeenCalledTimes(3);
    expect(state.categoryListStatus.value).toBe("failed");
    expect(state.usesCategoryList.value).toBe(false);
  });

  it("stays in free-text mode while a retry started on failure is pending", async () => {
    const first = new Error("first down");
    const retry = deferred<string[]>();
    const listCategories = vi
      .fn()
      .mockImplementationOnce(async () => {
        throw first;
      })
      .mockImplementationOnce(() => retry.promise);
    const onError = vi.fn();
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
      onError,
    });
    let started: Promise<void> | null = null;
    watch(
      state.categoryListStatus,
      (status) => {
        if (status === "failed" && !started) started = state.loadCategories();
      },
      { flush: "sync" },
    );

    await state.loadCategories().catch(() => {});

    expect(listCategories).toHaveBeenCalledTimes(2);
    expect(state.usesCategoryList.value).toBe(false);
    expect(onError).toHaveBeenCalledWith(first);
    retry.resolve(["Promos"]);
    await started;
    expect(state.usesCategoryList.value).toBe(true);
    expect(state.categoryListStatus.value).toBe("ready");
  });

  it("reports only the newer failure when a status watcher retries and it fails at once", async () => {
    const older = new Error("older down");
    const newer = new Error("newer down");
    const listCategories = vi
      .fn()
      .mockImplementationOnce(async () => {
        throw older;
      })
      .mockImplementationOnce(() => {
        throw newer;
      });
    const onError = vi.fn();
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
      onError,
    });
    let started: Promise<void> | null = null;
    watch(
      state.usesCategoryList,
      (value) => {
        if (value === false && !started)
          started = state.loadCategories().catch(() => {});
      },
      { flush: "sync" },
    );

    await state.loadCategories().catch(() => {});
    await started;

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(newer);
    expect(state.categoryListStatus.value).toBe("failed");
  });

  it("ignores an older rejection after a newer success but rethrows to its caller", async () => {
    const older = deferred<string[]>();
    const newer = deferred<string[]>();
    const onError = vi.fn();
    const error = new Error("stale endpoint failure");
    const listCategories = vi
      .fn()
      .mockImplementationOnce(() => older.promise)
      .mockImplementationOnce(() => newer.promise);
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
      onError,
    });

    const first = state.loadCategories();
    const second = state.loadCategories();
    newer.resolve(["Current"]);
    await second;
    older.reject(error);
    await expect(first).rejects.toBe(error);

    expect(state.categoryList.value).toEqual(["Current"]);
    expect(state.categoryListStatus.value).toBe("ready");
    expect(onError).not.toHaveBeenCalled();
  });

  it("keeps free-text mode through a retry until the category fetch succeeds", async () => {
    const first = deferred<string[]>();
    const retry = deferred<string[]>();
    const onError = vi.fn();
    const error = new Error("offline");
    const listCategories = vi
      .fn()
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => retry.promise);
    const state = useSavedBlocks({
      provider: createMockProvider({ listCategories }),
      onError,
    });

    expect(state.usesCategoryList.value).toBe(true);
    const firstLoad = state.loadCategories();
    expect(state.usesCategoryList.value).toBe(true);
    first.reject(error);
    await expect(firstLoad).rejects.toBe(error);
    expect(onError).toHaveBeenCalledWith(error);
    expect(state.usesCategoryList.value).toBe(false);

    const retryLoad = state.loadCategories();
    expect(state.categoryListStatus.value).toBe("loading");
    expect(state.usesCategoryList.value).toBe(false);
    retry.resolve(["Headers"]);
    await retryLoad;
    expect(state.categoryList.value).toEqual(["Headers"]);
    expect(state.usesCategoryList.value).toBe(true);
  });
});
