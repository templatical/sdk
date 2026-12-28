// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, reactive, ref } from "vue";
import { flushPromises, mount } from "@vue/test-utils";
import { createSectionBlock, createTitleBlock } from "@templatical/types";
import type {
  Block,
  SavedBlock,
  SavedBlocksProvider,
} from "@templatical/types";
import {
  blockNormalizerFor,
  normalizeBlockForConfig,
} from "../src/utils/normalizeMergeTagMarkup";
import {
  useSavedBlocksFeature,
  type UseSavedBlocksFeatureReturn,
} from "../src/composables/useSavedBlocksFeature";

function createMockProvider(
  overrides: Partial<SavedBlocksProvider> = {},
): SavedBlocksProvider {
  return {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

/**
 * `useSavedBlocksFeature` calls provide(), so it must run inside setup().
 * Mount a throwaway component and hand the return value back out. `editor.state`
 * is reactive so the preview-mode watcher can be exercised.
 */
function withFeature(options: {
  provider?: SavedBlocksProvider;
  addBlock?: ReturnType<typeof vi.fn>;
  previewMode?: boolean;
  onError?: (error: Error) => void;
  normalizeBlock?: (block: Block) => Block;
}) {
  const content = ref<{ blocks: Block[] }>({ blocks: [] });
  const addBlock =
    options.addBlock ??
    vi.fn(
      (block: Block, _section?: string, _column?: number, index?: number) => {
        if (index === undefined) content.value.blocks.push(block);
        else content.value.blocks.splice(index, 0, block);
      },
    );
  const provider = options.provider ?? createMockProvider();
  const state = reactive({ previewMode: options.previewMode ?? false });
  let feature!: UseSavedBlocksFeatureReturn;

  const wrapper = mount(
    defineComponent({
      setup() {
        feature = useSavedBlocksFeature({
          provider,
          editor: { addBlock, state, content },
          onError: options.onError,
          normalizeBlock: options.normalizeBlock,
        });
        return () => h("div");
      },
    }),
  );

  return { feature, addBlock, content, provider, state, wrapper };
}

describe("useSavedBlocksFeature", () => {
  describe("pick session", () => {
    it("starts idle with nothing picked and no dialogs open", () => {
      const { feature } = withFeature({});

      expect(feature.isPicking.value).toBe(false);
      expect(feature.pickedCount.value).toBe(0);
      expect(feature.isSaveDialogOpen.value).toBe(false);
      expect(feature.isBrowserOpen.value).toBe(false);
    });

    it("startPicking enters the session seeded with that block", () => {
      const { feature } = withFeature({});

      feature.startPicking("block-1");

      expect(feature.isPicking.value).toBe(true);
      expect(feature.isPicked("block-1")).toBe(true);
      expect(feature.pickedCount.value).toBe(1);
      // Picking must not open the dialog — that's what confirm is for.
      expect(feature.isSaveDialogOpen.value).toBe(false);
    });

    it("togglePick adds and removes blocks", () => {
      const { feature } = withFeature({});
      feature.startPicking("a");

      feature.togglePick("b");
      expect(feature.pickedCount.value).toBe(2);
      expect(feature.isPicked("b")).toBe(true);

      feature.togglePick("b");
      expect(feature.pickedCount.value).toBe(1);
      expect(feature.isPicked("b")).toBe(false);
    });

    it("lets the seeding block be un-picked, down to an empty session", () => {
      const { feature } = withFeature({});
      feature.startPicking("a");

      feature.togglePick("a");

      expect(feature.pickedCount.value).toBe(0);
      // The session stays open — only Cancel/Save leave it.
      expect(feature.isPicking.value).toBe(true);
    });

    it("togglePick is inert outside a session", () => {
      const { feature } = withFeature({});

      feature.togglePick("a");

      expect(feature.pickedCount.value).toBe(0);
      expect(feature.isPicking.value).toBe(false);
    });

    it("confirmPicking leaves the session, opens the dialog, and keeps the picks", () => {
      const { feature } = withFeature({});
      feature.startPicking("a");
      feature.togglePick("b");

      feature.confirmPicking();

      expect(feature.isPicking.value).toBe(false);
      expect(feature.isSaveDialogOpen.value).toBe(true);
      // The dialog reads the set to know what it's saving.
      expect([...feature.pickedIds.value].sort()).toEqual(["a", "b"]);
    });

    it("confirmPicking is a no-op with nothing picked", () => {
      const { feature } = withFeature({});
      feature.startPicking("a");
      feature.togglePick("a");
      expect(feature.pickedCount.value).toBe(0);

      feature.confirmPicking();

      expect(feature.isSaveDialogOpen.value).toBe(false);
      expect(feature.isPicking.value).toBe(true);
    });

    it("cancelPicking exits and clears the picks", () => {
      const { feature } = withFeature({});
      feature.startPicking("a");
      feature.togglePick("b");

      feature.cancelPicking();

      expect(feature.isPicking.value).toBe(false);
      expect(feature.pickedCount.value).toBe(0);
      expect(feature.isSaveDialogOpen.value).toBe(false);
    });

    it("closing the save dialog clears the picks", () => {
      const { feature } = withFeature({});
      feature.startPicking("a");
      feature.confirmPicking();
      expect(feature.pickedCount.value).toBe(1);

      feature.closeSaveDialog();

      expect(feature.isSaveDialogOpen.value).toBe(false);
      expect(feature.pickedCount.value).toBe(0);
    });

    it("refuses to start in preview mode", () => {
      const { feature } = withFeature({ previewMode: true });

      feature.startPicking("a");

      expect(feature.isPicking.value).toBe(false);
      expect(feature.pickedCount.value).toBe(0);
    });

    it("cancels an active session when preview mode turns on", async () => {
      const { feature, state } = withFeature({});
      feature.startPicking("a");
      expect(feature.isPicking.value).toBe(true);

      state.previewMode = true;
      await nextTick();

      expect(feature.isPicking.value).toBe(false);
      expect(feature.pickedCount.value).toBe(0);
    });
  });

  describe("insert", () => {
    it("notifies after insert with fresh top-level ids in content order", () => {
      const onInserted = vi.fn();
      const a = createTitleBlock();
      const b = createTitleBlock();
      const saved: SavedBlock = { id: "saved", name: "Pair", content: [a, b] };
      const { feature, content } = withFeature({
        provider: createMockProvider({ onInserted }),
      });

      feature.insert(saved, 0);

      const blockIds = content.value.blocks.map((block) => block.id);
      expect(blockIds).toHaveLength(2);
      expect(blockIds[0]).not.toBe(a.id);
      expect(blockIds[1]).not.toBe(b.id);
      expect(onInserted).toHaveBeenCalledOnce();
      expect(onInserted).toHaveBeenCalledWith(saved, { blockIds });
    });

    it("reports inserted ids in their final canvas order", () => {
      const onInserted = vi.fn();
      const a = createTitleBlock();
      const b = createTitleBlock();
      let landed: Block[] = [];
      const addBlock = vi.fn((block: Block) => landed.unshift(block));
      const { feature, content } = withFeature({
        provider: createMockProvider({ onInserted }),
        addBlock,
      });
      landed = content.value.blocks;
      const saved: SavedBlock = { id: "saved", name: "Pair", content: [a, b] };

      feature.insert(saved, undefined);

      expect(content.value.blocks).toHaveLength(2);
      expect(onInserted).toHaveBeenCalledWith(saved, {
        blockIds: content.value.blocks.map((block) => block.id),
      });
    });

    it("excludes refused blocks and does not notify when none lands", () => {
      const onInserted = vi.fn();
      const a = createTitleBlock();
      const b = createTitleBlock();
      let landed: Block[] = [];
      const addBlock = vi.fn((block: Block) => {
        if (addBlock.mock.calls.length === 2) landed.push(block);
      });
      const { feature, content } = withFeature({
        provider: createMockProvider({ onInserted }),
        addBlock,
      });
      landed = content.value.blocks;
      const saved: SavedBlock = { id: "saved", name: "Pair", content: [a, b] };
      feature.insert(saved, undefined);
      expect(content.value.blocks).toHaveLength(1);
      expect(onInserted).toHaveBeenCalledWith(saved, {
        blockIds: [content.value.blocks[0].id],
      });

      content.value.blocks.splice(0);
      addBlock.mockImplementation(() => {});
      onInserted.mockClear();
      feature.insert(saved, undefined);
      expect(content.value.blocks).toHaveLength(0);
      expect(onInserted).not.toHaveBeenCalled();
    });

    it("reports a throwing insert handler without undoing the insert", () => {
      const error = new Error("analytics failed");
      const onError = vi.fn();
      const onInserted = vi.fn(() => {
        throw error;
      });
      const saved: SavedBlock = {
        id: "saved",
        name: "One",
        content: [createTitleBlock()],
      };
      const { feature, content } = withFeature({
        provider: createMockProvider({ onInserted }),
        onError,
      });

      feature.insert(saved, undefined);

      expect(content.value.blocks).toHaveLength(1);
      expect(onInserted).toHaveBeenCalledWith(saved, {
        blockIds: [content.value.blocks[0].id],
      });
      expect(onError).toHaveBeenCalledWith(error);
    });

    it("wraps a non-Error thrown by the insert handler before reporting it", () => {
      const onError = vi.fn();
      const onInserted = vi.fn(() => {
        throw "analytics offline";
      });
      const saved: SavedBlock = {
        id: "saved",
        name: "One",
        content: [createTitleBlock()],
      };
      const { feature } = withFeature({
        provider: createMockProvider({ onInserted }),
        onError,
      });

      feature.insert(saved, undefined);

      expect(onError).toHaveBeenCalledOnce();
      const reported = onError.mock.calls[0][0] as Error;
      expect(reported).toBeInstanceOf(Error);
      expect(reported.message).toBe("analytics offline");
      expect(reported.cause).toBe("analytics offline");
    });

    it("reports a rejection from an async insert handler", async () => {
      const error = new Error("tracking failed");
      const onError = vi.fn();
      const onInserted = vi.fn(async () => {
        throw error;
      });
      const saved: SavedBlock = {
        id: "saved",
        name: "One",
        content: [createTitleBlock()],
      };
      const { feature, content } = withFeature({
        provider: createMockProvider({ onInserted }),
        onError,
      });
      feature.openBrowser();

      feature.insert(saved, undefined);
      expect(feature.isBrowserOpen.value).toBe(false);
      await Promise.resolve();
      await Promise.resolve();

      expect(content.value.blocks).toHaveLength(1);
      expect(onError).toHaveBeenCalledWith(error);
    });

    it("reports a rejection from a thenable that is not a native promise", async () => {
      const error = new Error("frame tracking failed");
      const onError = vi.fn();
      const foreign = {
        then: (_resolve: unknown, reject: (reason: unknown) => void) =>
          reject(error),
      };
      const onInserted = vi.fn(() => foreign as unknown as void);
      const saved: SavedBlock = {
        id: "saved",
        name: "One",
        content: [createTitleBlock()],
      };
      const { feature } = withFeature({
        provider: createMockProvider({ onInserted }),
        onError,
      });

      feature.insert(saved, undefined);
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(onError).toHaveBeenCalledWith(error);
    });

    it("reports a rejection from a callable thenable", async () => {
      const error = new Error("callable tracking failed");
      const onError = vi.fn();
      const callable = Object.assign(() => {}, {
        then: (_resolve: unknown, reject: (reason: unknown) => void) =>
          reject(error),
      });
      const onInserted = vi.fn(() => callable as unknown as void);
      const saved: SavedBlock = {
        id: "saved",
        name: "One",
        content: [createTitleBlock()],
      };
      const { feature } = withFeature({
        provider: createMockProvider({ onInserted }),
        onError,
      });

      feature.insert(saved, undefined);
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(onError).toHaveBeenCalledWith(error);
    });

    it("reports a thrown value that cannot be converted to a string", () => {
      const bare = Object.create(null);
      const onError = vi.fn();
      const onInserted = vi.fn(() => {
        throw bare;
      });
      const saved: SavedBlock = {
        id: "saved",
        name: "One",
        content: [createTitleBlock()],
      };
      const { feature } = withFeature({
        provider: createMockProvider({ onInserted }),
        onError,
      });

      feature.insert(saved, undefined);

      const reported = onError.mock.calls[0][0] as Error;
      expect(reported).toBeInstanceOf(Error);
      expect(reported.message).toBe(
        "onInserted threw a value that is not an Error",
      );
      expect(reported.cause).toBe(bare);
    });

    it("closes the browser even when onError rethrows a handler error", () => {
      const onError = vi.fn(() => {
        throw new Error("reporter failed");
      });
      const onInserted = vi.fn(() => {
        throw new Error("analytics failed");
      });
      const saved: SavedBlock = {
        id: "saved",
        name: "One",
        content: [createTitleBlock()],
      };
      const { feature, content } = withFeature({
        provider: createMockProvider({ onInserted }),
        onError,
      });
      feature.openBrowser();
      expect(feature.isBrowserOpen.value).toBe(true);

      expect(() => feature.insert(saved, undefined)).toThrow("reporter failed");

      expect(content.value.blocks).toHaveLength(1);
      expect(feature.isBrowserOpen.value).toBe(false);
    });

    it("adds every block and regenerates their ids", () => {
      const { feature, addBlock } = withFeature({});
      const a = createTitleBlock();
      const b = createTitleBlock();
      const saved: SavedBlock = { id: "s1", name: "Pair", content: [a, b] };

      feature.insert(saved, undefined);

      expect(addBlock).toHaveBeenCalledTimes(2);
      const firstInserted = addBlock.mock.calls[0][0];
      const secondInserted = addBlock.mock.calls[1][0];
      // Fresh ids: never reuse the stored copy's, so repeated inserts of the
      // same saved block can't collide on the canvas.
      expect(firstInserted.id).not.toBe(a.id);
      expect(secondInserted.id).not.toBe(b.id);
      expect(firstInserted.id).not.toBe(secondInserted.id);
      expect(firstInserted.type).toBe("title");
    });

    it("normalizes the merge tags of a migrated saved block on insert", async () => {
      const stored = {
        id: "table-1",
        type: "table",
        rows: [
          {
            id: "r",
            cells: [
              { id: "c", content: "Fish & Chips {{ guest.first_name }}" },
            ],
          },
        ],
        styles: {},
      } as unknown as Block;
      const provider = createMockProvider({
        list: vi
          .fn()
          .mockResolvedValue([
            { id: "s1", name: "Legacy", content: [stored], schemaVersion: 0 },
          ]),
      });
      const { feature, addBlock } = withFeature({
        provider,
        normalizeBlock: (block) =>
          normalizeBlockForConfig(block, {
            tags: [{ label: "First name", value: "{{ guest.first_name }}" }],
          }),
      });
      feature.openBrowser();
      await flushPromises();
      const saved = feature.headless.savedBlocks.value[0];

      feature.insert(saved, undefined);

      const inserted = addBlock.mock.calls[0][0];
      expect(inserted.rows[0].cells[0].content).toBe(
        'Fish &amp; Chips <span data-merge-tag="{{ guest.first_name }}">First name</span>',
      );
      expect(saved.content[0]).toMatchObject({
        rows: [
          { cells: [{ content: "Fish &amp; Chips {{ guest.first_name }}" }] },
        ],
      });
    });

    it("blockNormalizerFor reads the merge-tag config on every call", () => {
      const config: { tags: { label: string; value: string }[] } = { tags: [] };
      const normalize = blockNormalizerFor(config);
      const paragraph = {
        id: "p1",
        type: "paragraph",
        content: "<p>Hi {{ guest.first_name }}</p>",
        styles: {},
      } as unknown as Block;
      config.tags = [{ label: "First name", value: "{{ guest.first_name }}" }];

      const result = normalize(paragraph) as unknown as { content: string };

      expect(result.content).toBe(
        '<p>Hi <span data-merge-tag="{{ guest.first_name }}">First name</span></p>',
      );
    });

    it("is wired in Editor.vue to the live merge tags a template load reads", () => {
      const source = readFileSync(
        resolve(import.meta.dirname, "../src/Editor.vue"),
        "utf8",
      );
      const call = source.slice(source.indexOf("useSavedBlocksFeature({"));
      expect(call.slice(0, call.indexOf("})"))).toContain(
        "normalizeBlock: blockNormalizerFor(liveMergeTags)",
      );
    });

    it("regenerates ids recursively for section children", () => {
      const { feature, addBlock } = withFeature({});
      const child = createTitleBlock();
      const section = createSectionBlock();
      section.children = [[child]];
      const saved: SavedBlock = {
        id: "s1",
        name: "Section",
        content: [section],
      };

      feature.insert(saved, undefined);

      const inserted = addBlock.mock.calls[0][0];
      expect(inserted.id).not.toBe(section.id);
      expect(inserted.children[0][0].id).not.toBe(child.id);
      expect(inserted.children[0][0].type).toBe("title");
    });

    it("appends when no index is given", () => {
      const { feature, addBlock } = withFeature({});
      const saved: SavedBlock = {
        id: "s1",
        name: "One",
        content: [createTitleBlock()],
      };

      feature.insert(saved, undefined);

      expect(addBlock).toHaveBeenCalledWith(expect.anything(), {
        index: undefined,
      });
    });

    it("offsets each subsequent block so order is preserved at an index", () => {
      const { feature, addBlock } = withFeature({});
      const saved: SavedBlock = {
        id: "s1",
        name: "Three",
        content: [createTitleBlock(), createTitleBlock(), createTitleBlock()],
      };

      feature.insert(saved, 2);

      expect(addBlock.mock.calls.map((c) => c[1].index)).toEqual([2, 3, 4]);
    });

    it("closes the browser after inserting", () => {
      const { feature } = withFeature({});
      feature.openBrowser();

      feature.insert(
        { id: "s1", name: "One", content: [createTitleBlock()] },
        undefined,
      );

      expect(feature.isBrowserOpen.value).toBe(false);
    });

    it("inserting an empty saved block adds nothing but still closes", () => {
      const { feature, addBlock } = withFeature({});
      feature.openBrowser();

      feature.insert({ id: "s1", name: "Empty", content: [] }, undefined);

      expect(addBlock).not.toHaveBeenCalled();
      expect(feature.isBrowserOpen.value).toBe(false);
    });
  });

  describe("availability", () => {
    it("fetches categories lazily on each browser and save-dialog open", async () => {
      const listCategories = vi.fn().mockResolvedValue(["Promos"]);
      const provider = createMockProvider({ listCategories });
      const { feature } = withFeature({ provider });
      await nextTick();
      expect(listCategories).not.toHaveBeenCalled();

      feature.openBrowser();
      await nextTick();
      expect(listCategories).toHaveBeenCalledTimes(1);
      feature.closeBrowser();
      feature.openBrowser();
      await nextTick();
      expect(listCategories).toHaveBeenCalledTimes(2);

      feature.startPicking("picked");
      feature.confirmPicking();
      await nextTick();
      expect(listCategories).toHaveBeenCalledTimes(3);
    });

    it("reports a category fetch failure without closing the browser", async () => {
      const error = new Error("category endpoint failed");
      const onError = vi.fn();
      const provider = createMockProvider({
        listCategories: vi.fn().mockRejectedValue(error),
      });
      const { feature } = withFeature({ provider, onError });

      feature.openBrowser();
      await nextTick();
      await flushPromises();

      expect(onError).toHaveBeenCalledWith(error);
      expect(feature.headless.categoryListStatus.value).toBe("failed");
      expect(feature.isBrowserOpen.value).toBe(true);
    });

    it("defaults to available", async () => {
      const provider = createMockProvider();
      const { feature } = withFeature({ provider });
      await nextTick();

      expect(feature.isAvailable.value).toBe(true);
    });

    /* Inverted deliberately: the feature used to load on mount (and again when
       availability flipped), which meant every editor boot fired a request for
       a feature most sessions never touch — and the rail, then gated on the
       loaded count, appeared only once that request answered. Nothing is
       fetched until the user opens a surface that shows the list. */
    it("fetches nothing at mount", async () => {
      const provider = createMockProvider();
      withFeature({ provider });
      await nextTick();
      await nextTick();

      expect(provider.list).not.toHaveBeenCalled();
    });

    it("loads when the browser opens", async () => {
      const provider = createMockProvider();
      const { feature } = withFeature({ provider });
      await nextTick();

      feature.openBrowser();
      await nextTick();

      expect(provider.list).toHaveBeenCalledTimes(1);
    });

    it("reloads on each browser open, to pick up other people’s changes", async () => {
      const provider = createMockProvider();
      const { feature } = withFeature({ provider });

      feature.openBrowser();
      feature.closeBrowser();
      feature.openBrowser();
      await nextTick();

      expect(provider.list).toHaveBeenCalledTimes(2);
    });

    /* The save dialog's category field suggests the categories already in use,
       and those derive from the loaded list. Without a load here they'd be empty
       for anyone who saves without ever opening the browser, and the derived
       categories would drift into near-duplicates. */
    it("loads when the save dialog opens, for the category suggestions", async () => {
      const provider = createMockProvider();
      const { feature } = withFeature({ provider });
      await nextTick();

      feature.startPicking("block-1");
      feature.confirmPicking();
      await nextTick();

      expect(feature.isSaveDialogOpen.value).toBe(true);
      expect(provider.list).toHaveBeenCalledTimes(1);
    });

    it("surfaces a load failure through onError without rejecting the caller", async () => {
      const onError = vi.fn();
      const error = new Error("boom");
      const provider = createMockProvider({
        list: vi.fn().mockRejectedValue(error),
      });
      let feature!: UseSavedBlocksFeatureReturn;
      mount(
        defineComponent({
          setup() {
            feature = useSavedBlocksFeature({
              provider,
              editor: {
                addBlock: vi.fn(),
                content: ref({ blocks: [] }),
                state: reactive({ previewMode: false }),
              },
              onError,
            });
            return () => h("div");
          },
        }),
      );
      feature.openBrowser();
      await nextTick();
      await nextTick();

      expect(onError).toHaveBeenCalledWith(error);
      expect(feature.count.value).toBe(0);
      // The browser stays open on a failed load — it shows the empty state
      // rather than vanishing under the user.
      expect(feature.isBrowserOpen.value).toBe(true);
    });
  });

  describe("capability", () => {
    it("exposes a reactive count of saved blocks", async () => {
      const stored: SavedBlock[] = [
        { id: "a", name: "A", content: [] },
        { id: "b", name: "B", content: [] },
      ];
      const provider = createMockProvider({
        list: vi.fn().mockResolvedValue(stored),
      });
      const { feature } = withFeature({ provider });
      // Zero until something actually loads — nothing is fetched at mount.
      expect(feature.count.value).toBe(0);

      feature.openBrowser();
      await nextTick();
      await nextTick();

      expect(feature.capability.count.value).toBe(2);
      expect(feature.count.value).toBe(2);
    });

    it("routes the capability through to the pick session", () => {
      const { feature } = withFeature({});

      feature.capability.startPicking("block-9");
      expect(feature.isPicking.value).toBe(true);
      expect(feature.capability.isPicked("block-9")).toBe(true);
      expect(feature.capability.isPicking.value).toBe(true);

      feature.capability.togglePick("block-10");
      expect(feature.pickedCount.value).toBe(2);

      feature.capability.confirmPicking();
      expect(feature.isSaveDialogOpen.value).toBe(true);
    });

    it("capability.cancelPicking exits the session", () => {
      const { feature } = withFeature({});
      feature.capability.startPicking("a");

      feature.capability.cancelPicking();

      expect(feature.isPicking.value).toBe(false);
      expect(feature.pickedCount.value).toBe(0);
    });

    it("mirrors availability onto the capability", () => {
      const { feature } = withFeature({});

      expect(feature.capability.isAvailable.value).toBe(true);
    });
  });

  describe("provider withheld create", () => {
    /* A read-only library: the bookmark is hidden, but the session entry point
       is guarded too so a programmatic caller can't strand the user in a mode
       whose dialog could never persist. */
    it("refuses to start a pick session", () => {
      const { feature } = withFeature({
        provider: createMockProvider({ create: false }),
      });

      feature.startPicking("block-1");

      expect(feature.isPicking.value).toBe(false);
      expect(feature.pickedCount.value).toBe(0);
    });

    it("reports the capability as unavailable to shared UI", () => {
      const { feature } = withFeature({
        provider: createMockProvider({ create: false }),
      });

      expect(feature.capability.canCreate.value).toBe(false);
      // The feature itself is still available — browsing and inserting work.
      expect(feature.capability.isAvailable.value).toBe(true);
    });

    it("still allows browsing and inserting", () => {
      const addBlock = vi.fn();
      const { feature } = withFeature({
        addBlock,
        provider: createMockProvider({ create: false }),
      });

      feature.openBrowser();
      expect(feature.isBrowserOpen.value).toBe(true);

      feature.insert(
        { id: "s1", name: "Saved", content: [createTitleBlock()] },
        undefined,
      );

      // Insertion never touches the provider, so withholding create can't stop it.
      expect(addBlock).toHaveBeenCalledTimes(1);
    });
  });

  describe("capability exposes the provider permissions", () => {
    it("passes all three through when the provider implements them", () => {
      const { feature } = withFeature({});

      expect(feature.capability.canCreate.value).toBe(true);
      expect(feature.capability.canUpdate.value).toBe(true);
      expect(feature.capability.canDelete.value).toBe(true);
    });

    it("reflects update and delete being withheld independently", () => {
      const { feature } = withFeature({
        provider: createMockProvider({ update: false }),
      });

      expect(feature.capability.canUpdate.value).toBe(false);
      expect(feature.capability.canCreate.value).toBe(true);
      expect(feature.capability.canDelete.value).toBe(true);
    });
  });
});
