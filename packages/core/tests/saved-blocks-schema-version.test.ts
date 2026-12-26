import { describe, expect, it, vi } from "vitest";
import { useSavedBlocks } from "../src/saved-blocks";
import type { SavedBlock, SavedBlocksProvider } from "@templatical/types";

const paragraph = { id: "p1", type: "paragraph", content: "<p>Hi</p>" };

function provider(
  overrides: Partial<SavedBlocksProvider> = {},
): SavedBlocksProvider {
  return {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn(async (input) => ({ id: "new", ...input })),
    update: vi.fn(async (id, patch) => ({
      id,
      name: "Header",
      content: [],
      schemaVersion: 1,
      ...patch,
    })),
    delete: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("useSavedBlocks and schemaVersion", () => {
  it("migrates an entry stored without a schemaVersion when the list loads", async () => {
    const stored = { id: "b1", name: "Header", content: [paragraph] };
    const saved = useSavedBlocks({
      provider: provider({
        list: vi.fn().mockResolvedValue([stored as unknown as SavedBlock]),
      }),
    });

    await saved.load();

    expect(saved.savedBlocks.value).toEqual([
      { id: "b1", name: "Header", content: [paragraph], schemaVersion: 1 },
    ]);
    expect(saved.savedBlocks.value[0].content).not.toBe(stored.content);
    expect("schemaVersion" in stored).toBe(false);
  });

  it("keeps a current entry as the provider returned it", async () => {
    const stored: SavedBlock = {
      id: "b1",
      name: "Header",
      content: [],
      schemaVersion: 1,
    };
    const saved = useSavedBlocks({
      provider: provider({ list: vi.fn().mockResolvedValue([stored]) }),
    });

    await saved.load();

    expect(saved.savedBlocks.value).toEqual([stored]);
  });

  it("leaves out an entry a newer SDK wrote, reports it, and keeps the rest", async () => {
    const onError = vi.fn();
    const newer = { id: "b1", name: "New", content: [], schemaVersion: 9 };
    const current = { id: "b2", name: "Old", content: [], schemaVersion: 1 };
    const saved = useSavedBlocks({
      provider: provider({ list: vi.fn().mockResolvedValue([newer, current]) }),
      onError,
    });

    await saved.load();

    expect(saved.savedBlocks.value.map((entry) => entry.id)).toEqual(["b2"]);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toMatchObject({
      code: "schema_version_unsupported",
      schemaVersion: 9,
    });
  });

  it("sends the current schemaVersion with every create", async () => {
    const stub = provider();
    const saved = useSavedBlocks({ provider: stub });

    await saved.create("Header", []);
    await saved.create("Footer", [], "Layout");

    expect(stub.create).toHaveBeenNthCalledWith(1, {
      name: "Header",
      content: [],
      schemaVersion: 1,
    });
    expect(stub.create).toHaveBeenNthCalledWith(2, {
      name: "Footer",
      content: [],
      schemaVersion: 1,
      category: "Layout",
    });
  });

  it("adds schemaVersion to an update that changes content, and only then", async () => {
    const stub = provider();
    const saved = useSavedBlocks({ provider: stub });

    await saved.update("b1", { name: "Renamed" });
    await saved.update("b1", { content: [] });

    expect(stub.update).toHaveBeenNthCalledWith(1, "b1", { name: "Renamed" });
    expect(stub.update).toHaveBeenNthCalledWith(2, "b1", {
      content: [],
      schemaVersion: 1,
    });
  });

  it("keeps the rest of the library when onError throws for one entry", async () => {
    const onError = vi.fn(() => {
      throw new Error("handler broke");
    });
    const saved = useSavedBlocks({
      provider: provider({
        list: vi.fn().mockResolvedValue([
          { id: "b1", name: "New", content: [], schemaVersion: 9 },
          { id: "b2", name: "Old", content: [], schemaVersion: 1 },
        ]),
      }),
      onError,
    });

    await saved.load();

    expect(saved.savedBlocks.value.map((entry) => entry.id)).toEqual(["b2"]);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("migrates the entry an update returns, so a rename keeps the loaded shape", async () => {
    const stored = { id: "b1", name: "Header", content: [paragraph] };
    const saved = useSavedBlocks({
      provider: provider({
        list: vi.fn().mockResolvedValue([stored]),
        update: vi.fn(async (_id, patch) => ({ ...stored, ...patch })),
      }),
    });
    await saved.load();

    const updated = await saved.update("b1", { name: "Renamed" });

    expect(updated).toEqual({
      id: "b1",
      name: "Renamed",
      content: [paragraph],
      schemaVersion: 1,
    });
    expect(saved.savedBlocks.value).toEqual([updated]);
  });
});
