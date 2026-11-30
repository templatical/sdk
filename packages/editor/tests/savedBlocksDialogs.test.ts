// @vitest-environment happy-dom
import './dom-stubs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, ref, nextTick } from 'vue';
import { flushPromises } from '@vue/test-utils';
import SaveBlockDialog from '../src/components/SaveBlockDialog.vue';
import SavedBlocksBrowserModal from '../src/components/SavedBlocksBrowserModal.vue';
import { mountEditor } from './helpers/mount';
import {
  EDITOR_KEY,
  SAVED_BLOCKS_KEY,
  POPOVER_ROOT_KEY,
  CUSTOM_BLOCK_DEFINITIONS_KEY,
  TRANSLATIONS_KEY,
} from '../src/keys';
import en from '../src/i18n/locales/en';
import {
  createTitleBlock,
  createButtonBlock,
  createCustomBlock,
} from '@templatical/types';
import type {
  Block,
  CustomBlockDefinition,
  SavedBlock,
} from '@templatical/types';

/**
 * Both dialogs wrap TplModal, which teleports into the injected popover root —
 * so the rendered subtree lives outside `wrapper.element` and assertions query
 * the popover root directly (same approach as `tplModal.test.ts`).
 */
let popoverRootEl: HTMLElement;

beforeEach(() => {
  popoverRootEl = document.createElement('div');
  popoverRootEl.className = 'tpl-popover-root';
  document.body.appendChild(popoverRootEl);
});

afterEach(() => {
  popoverRootEl.remove();
});

function q<T extends Element = HTMLElement>(sel: string): T | null {
  return popoverRootEl.querySelector<T>(sel);
}

function qAll<T extends Element = HTMLElement>(sel: string): T[] {
  return Array.from(popoverRootEl.querySelectorAll<T>(sel));
}

function get<T extends Element = HTMLElement>(sel: string): T {
  const el = q<T>(sel);
  if (!el) throw new Error(`Not found in popover root: ${sel}`);
  return el;
}

/** Buttons carry stubbed translation keys as text (see helpers/translations). */
function buttonByText(text: string): HTMLButtonElement {
  const match = qAll<HTMLButtonElement>('button').find(
    (b) => b.textContent?.trim() === text,
  );
  if (!match) throw new Error(`No button with text "${text}"`);
  return match;
}

async function click(el: Element): Promise<void> {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await nextTick();
}

async function setValue(
  el: HTMLInputElement | HTMLSelectElement,
  value: string,
): Promise<void> {
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  await nextTick();
}

async function keydown(el: Element, key: string): Promise<void> {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  await nextTick();
}

function makeEditor(blocks: Block[], selectedBlockId: string | null = null) {
  return {
    content: ref({ blocks, settings: {} }),
    state: { selectedBlockId },
    addBlock: vi.fn(),
    selectBlock: vi.fn(),
  } as any;
}

/**
 * `permissions` overrides the provider-level capability flags; per-entry
 * `canUpdate` / `canDelete` come from the fixtures themselves.
 */
function makeHeadless(
  saved: SavedBlock[] = [],
  permissions: { create?: boolean; update?: boolean; delete?: boolean } = {},
  fixedCategories?: { values: string[] | null; status: 'idle' | 'loading' | 'ready' | 'failed' },
) {
  const savedBlocks = ref(saved);
  const canCreate = computed(() => permissions.create !== false);
  const canUpdate = computed(() => permissions.update !== false);
  const canDelete = computed(() => permissions.delete !== false);
  return {
    savedBlocks,
    isLoading: ref(false),
    hasCategoryList: computed(() => fixedCategories !== undefined),
    usesCategoryList: ref(fixedCategories !== undefined && fixedCategories.status !== 'failed'),
    categoryList: ref(fixedCategories?.values ?? null),
    categoryListStatus: ref(fixedCategories?.status ?? 'idle'),
    canCreate,
    canUpdate,
    canDelete,
    // Mirrors core: capability AND the entry not opting out, absent = allowed.
    canUpdateBlock: (b: SavedBlock) =>
      canUpdate.value && b.canUpdate !== false,
    canDeleteBlock: (b: SavedBlock) =>
      canDelete.value && b.canDelete !== false,
    // Mirrors the real derivation so the dialogs' category UI sees what the
    // composable would actually give them.
    categories: computed(() =>
      [
        ...new Set(
          savedBlocks.value.map((b) => b.category?.trim()).filter(Boolean),
        ),
      ].sort() as string[],
    ),
    load: vi.fn().mockResolvedValue(undefined),
    loadCategories: vi.fn().mockResolvedValue(undefined),
    create: vi.fn().mockResolvedValue({ id: 'new', name: 'New', content: [] }),
    update: vi
      .fn()
      .mockResolvedValue({ id: 'a', name: 'Renamed', content: [] }),
    remove: vi.fn().mockResolvedValue(undefined),
  };
}

describe('SaveBlockDialog', () => {
  /**
   * The dialog names the picked blocks and previews them in a reorderable
   * list — which blocks are in it was settled by the canvas pick session.
   *
   * `BlockPreviewCanvas` is stubbed: the rows' own structure (handle,
   * order, count) is what's under test, not the block components it renders.
   */
  function mountDialog(
    blocks: Block[],
    pickedIds: string[],
    headless = makeHeadless(),
  ) {
    const wrapper = mountEditor(SaveBlockDialog, {
      props: { visible: true, pickedIds },
      attachTo: document.body,
      provides: {
        [EDITOR_KEY]: makeEditor(blocks),
        [SAVED_BLOCKS_KEY]: headless,
        [POPOVER_ROOT_KEY]: ref<HTMLElement | null>(popoverRootEl),
      },
      global: { stubs: { BlockPreviewCanvas: true } },
    } as never);
    return { wrapper, headless };
  }

  /** Preview rows in render order, identified by the block each one shows. */
  function rowBlockIds(): string[] {
    return qAll('[data-testid="saved-blocks-reorder-row"]').map(
      (row) => row.getAttribute('data-block-id') ?? '',
    );
  }

  function handles(): HTMLButtonElement[] {
    return qAll<HTMLButtonElement>(
      '[data-testid="saved-blocks-reorder-handle"]',
    );
  }

  async function fillAndSave(name: string): Promise<void> {
    await setValue(get<HTMLInputElement>('input[type="text"]'), name);
    await click(buttonByText('savedBlocks.save'));
    await nextTick();
  }

  it('has no block checklist — picking happened on the canvas', async () => {
    const a = createTitleBlock();
    mountDialog([a, createButtonBlock()], [a.id]);
    await nextTick();

    expect(qAll('button[role="switch"]')).toHaveLength(0);
  });

  it('saves exactly the picked blocks', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    const { headless } = mountDialog([a, b], [b.id]);
    await nextTick();

    await fillAndSave('My Footer');

    expect(headless.create).toHaveBeenCalledTimes(1);
    const [name, content] = headless.create.mock.calls[0];
    expect(name).toBe('My Footer');
    expect(content).toHaveLength(1);
    expect(content[0].id).toBe(b.id);
  });

  /**
   * Selection order, NOT document order. The order the user picks in is the
   * order they mean, and the dialog's list makes it visible and editable —
   * silently re-deriving it from the canvas would discard that intent.
   * `pickedIds` carries it: the session's `Set` iterates in insertion order.
   */
  it('saves in pick order, not document order', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    const c = createTitleBlock();
    // Picked last-to-first; the pick order is what must win.
    const { headless } = mountDialog([a, b, c], [c.id, a.id]);
    await nextTick();

    await fillAndSave('Pair');

    const content = headless.create.mock.calls[0][1];
    expect(content.map((x: { id: string }) => x.id)).toEqual([c.id, a.id]);
  });

  it('renders one preview row per picked block, in pick order', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    const c = createTitleBlock();
    mountDialog([a, b, c], [c.id, a.id, b.id]);
    await nextTick();

    expect(rowBlockIds()).toEqual([c.id, a.id, b.id]);
  });

  it('renders no row for an id that no longer resolves', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    mountDialog([a, b], [a.id, 'deleted-mid-session', b.id]);
    await nextTick();

    expect(rowBlockIds()).toEqual([a.id, b.id]);
  });

  /**
   * Sortable is pointer-event driven (force-fallback) and can't be driven in
   * jsdom/happy-dom, so the keyboard path — which exists for accessibility
   * parity with the canvas — is also how reordering is covered here.
   */
  it('arrow-down on a handle moves that block later in the saved order', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    const c = createTitleBlock();
    const { headless } = mountDialog([a, b, c], [a.id, b.id, c.id]);
    await nextTick();

    await keydown(handles()[0], 'ArrowDown');

    expect(rowBlockIds()).toEqual([b.id, a.id, c.id]);

    await fillAndSave('Reordered');

    const content = headless.create.mock.calls[0][1];
    expect(content.map((x: { id: string }) => x.id)).toEqual([b.id, a.id, c.id]);
  });

  it('arrow-up on a handle moves that block earlier in the saved order', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    const { headless } = mountDialog([a, b], [a.id, b.id]);
    await nextTick();

    await keydown(handles()[1], 'ArrowUp');

    expect(rowBlockIds()).toEqual([b.id, a.id]);

    await fillAndSave('Swapped');

    expect(
      headless.create.mock.calls[0][1].map((x: { id: string }) => x.id),
    ).toEqual([b.id, a.id]);
  });

  it('refuses to move the first row up or the last row down', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    mountDialog([a, b], [a.id, b.id]);
    await nextTick();

    await keydown(handles()[0], 'ArrowUp');
    expect(rowBlockIds()).toEqual([a.id, b.id]);

    await keydown(handles()[1], 'ArrowDown');
    expect(rowBlockIds()).toEqual([a.id, b.id]);

    // Positive control: the same handles DO move when the move is in range.
    await keydown(handles()[0], 'ArrowDown');
    expect(rowBlockIds()).toEqual([b.id, a.id]);
  });

  it('announces a keyboard move in the live region', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    mountDialog([a, b], [a.id, b.id]);
    await nextTick();

    const live = get('[role="status"]');
    expect(live.textContent?.trim()).toBe('');

    await keydown(handles()[0], 'ArrowDown');

    // Stub translations echo key paths, so the wording is never hard-coded
    // here — only that the announcement resolves through the i18n key.
    expect(live.textContent).toContain('savedBlocks.reorderAnnouncement');
  });

  it('announces nothing for a refused move', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    mountDialog([a, b], [a.id, b.id]);
    await nextTick();

    await keydown(handles()[0], 'ArrowUp');

    expect(get('[role="status"]').textContent?.trim()).toBe('');
  });

  it('reordering never leaks a Sortable back-ref into the saved payload', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    const { wrapper, headless } = mountDialog([a, b], [a.id, b.id]);
    await nextTick();

    // What vue-draggable-plus emits: the reordered entries, each potentially
    // carrying a Sortable `el` expando. The dialog reads ids off them and
    // re-resolves from editor state, so the expando can't reach the provider.
    const emitted = [
      { ...b, el: document.createElement('div') },
      { ...a, el: document.createElement('div') },
    ];
    (wrapper.vm as any).orderedBlocks = emitted;
    await nextTick();

    await fillAndSave('Clean');

    const content = headless.create.mock.calls[0][1];
    expect(content.map((x: { id: string }) => x.id)).toEqual([b.id, a.id]);
    expect(content[0]).not.toHaveProperty('el');
    expect(content[1]).not.toHaveProperty('el');
  });

  /* `translations.blocks` has no `custom` key, so a type-only lookup rendered
     every custom block as the literal word "custom" — identical rows for two
     different blocks, in the one dialog whose job is telling them apart. */
  describe('custom block labels', () => {
    const featuredArticle = {
      type: 'featured-article',
      name: 'Featured Article',
      fields: [],
      template: '',
    } as CustomBlockDefinition;

    /**
     * Uses the REAL `en` translations, not the key-path stubs: the labels here
     * are interpolated through `format()`, and the stub proxy swallows the
     * substituted values (it returns a dot-path for `.replace`), so the block
     * name would never reach the rendered string.
     */
    function mountWithDefinitions(
      blocks: Block[],
      pickedIds: string[],
      definitions: CustomBlockDefinition[],
    ) {
      return mountEditor(SaveBlockDialog, {
        props: { visible: true, pickedIds },
        attachTo: document.body,
        provides: {
          [EDITOR_KEY]: makeEditor(blocks),
          [SAVED_BLOCKS_KEY]: makeHeadless(),
          [POPOVER_ROOT_KEY]: ref<HTMLElement | null>(popoverRootEl),
          [CUSTOM_BLOCK_DEFINITIONS_KEY]: definitions,
          [TRANSLATIONS_KEY]: en,
        },
        global: { stubs: { BlockPreviewCanvas: true } },
      } as never);
    }

    it("names a custom block by the consumer's definition, not its type", async () => {
      const custom = createCustomBlock(featuredArticle);
      mountWithDefinitions([custom], [custom.id], [featuredArticle]);
      await nextTick();

      const summary = get('[data-testid="saved-blocks-save-summary"]');
      expect(summary.textContent).toContain('Featured Article');
      expect(summary.textContent).not.toContain('custom');
    });

    it("labels the drag handle with the custom block's name", async () => {
      const custom = createCustomBlock(featuredArticle);
      mountWithDefinitions([custom], [custom.id], [featuredArticle]);
      await nextTick();

      const handle = get('[data-testid="saved-blocks-reorder-handle"]');
      expect(handle.getAttribute('aria-label')).toContain('Featured Article');
    });

    it('falls back to the customType slug when no definition is provided', async () => {
      const custom = createCustomBlock(featuredArticle);
      mountWithDefinitions([custom], [custom.id], []);
      await nextTick();

      const summary = get('[data-testid="saved-blocks-save-summary"]');
      // Still specific to the block, and never the bare word "custom".
      expect(summary.textContent).toContain('featured-article');
    });

    it('keeps built-in labels working alongside a custom block', async () => {
      const custom = createCustomBlock(featuredArticle);
      const title = createTitleBlock();
      mountWithDefinitions(
        [custom, title],
        [custom.id, title.id],
        [featuredArticle],
      );
      await nextTick();

      const summary = get('[data-testid="saved-blocks-save-summary"]');
      expect(summary.textContent).toContain('Featured Article');
      expect(summary.textContent).toContain('Title');
    });
  });


  describe('category', () => {
    it('shows the fixed host list in order and omits an empty selection from create', async () => {
      const a = createTitleBlock();
      const headless = makeHeadless([], {}, { values: ['Promos', 'Headers'], status: 'ready' });
      mountDialog([a], [a.id], headless);
      await nextTick();
      await flushPromises();

      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-category-select"]');
      expect(Array.from(select.options).map((option) => [option.value, option.textContent?.trim()])).toEqual([
        ['', 'savedBlocks.noCategory'], ['Promos', 'Promos'], ['Headers', 'Headers'],
      ]);
      expect(select.value).toBe('');
      await fillAndSave('Hero');
      expect(headless.create).toHaveBeenCalledWith('Hero', [a], undefined);
    });

    it('sends the chosen fixed category to create', async () => {
      const a = createTitleBlock();
      const headless = makeHeadless([], {}, { values: ['Promos', 'Headers'], status: 'ready' });
      mountDialog([a], [a.id], headless);
      await nextTick();
      await flushPromises();

      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-category-select"]');
      await setValue(select, 'Headers');
      expect(select.value).toBe('Headers');
      await fillAndSave('Hero');
      expect(headless.create).toHaveBeenCalledWith('Hero', [a], 'Headers');
    });

    it('disables the select until the first category fetch resolves', async () => {
      const a = createTitleBlock();
      const headless = makeHeadless([], {}, { values: null, status: 'loading' });
      mountDialog([a], [a.id], headless);
      await nextTick();
      await flushPromises();

      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-category-select"]');
      expect(select.disabled).toBe(true);
      expect(Array.from(select.options).map((option) => option.value)).toEqual(['']);
      headless.categoryList.value = ['Promos'];
      headless.categoryListStatus.value = 'ready';
      await nextTick();
      expect(select.disabled).toBe(false);
      expect(Array.from(select.options).map((option) => option.value)).toEqual(['', 'Promos']);
    });

    it('falls back to free text when the category fetch fails', async () => {
      const a = createTitleBlock();
      const headless = makeHeadless([
        { id: 'entry', name: 'Entry', content: [], category: 'Derived' },
      ], {}, { values: ['Promos'], status: 'failed' });
      mountDialog([a], [a.id], headless);
      await nextTick();
      await flushPromises();

      expect(q('[data-testid="saved-blocks-category-select"]')).toBe(null);
      expect(get<HTMLInputElement>('[data-testid="saved-blocks-category-input"]').value).toBe('');
      expect(qAll<HTMLOptionElement>('#tpl-saved-block-categories option').map((option) => option.value)).toEqual(['Derived']);
    });

    it('keeps free text during a retry and switches to the select only on success', async () => {
      const a = createTitleBlock();
      const headless = makeHeadless([], {}, { values: null, status: 'failed' });
      mountDialog([a], [a.id], headless);
      await nextTick();
      await flushPromises();

      expect(qAll('[data-testid="saved-blocks-category-input"]')).toHaveLength(1);
      headless.categoryListStatus.value = 'loading';
      await nextTick();
      expect(qAll('[data-testid="saved-blocks-category-input"]')).toHaveLength(1);
      expect(qAll('[data-testid="saved-blocks-category-select"]')).toHaveLength(0);

      headless.categoryList.value = ['Promos'];
      headless.categoryListStatus.value = 'ready';
      headless.usesCategoryList.value = true;
      await nextTick();
      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-category-select"]');
      expect(select.disabled).toBe(false);
      expect(Array.from(select.options).map((option) => option.value)).toEqual(['', 'Promos']);
    });

    it('clears an off-list free-text category when a fixed list recovers', async () => {
      const a = createTitleBlock();
      const headless = makeHeadless([], {}, { values: null, status: 'failed' });
      mountDialog([a], [a.id], headless);
      await nextTick();
      await flushPromises();
      await setValue(
        get<HTMLInputElement>('[data-testid="saved-blocks-category-input"]'),
        'Typed',
      );

      headless.categoryListStatus.value = 'loading';
      await nextTick();
      expect(get<HTMLInputElement>('[data-testid="saved-blocks-category-input"]').value).toBe('Typed');
      headless.categoryList.value = ['A'];
      headless.categoryListStatus.value = 'ready';
      headless.usesCategoryList.value = true;
      await nextTick();

      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-category-select"]');
      expect(select.value).toBe('');
      await fillAndSave('Recovered');
      expect(headless.create).toHaveBeenCalledWith('Recovered', [a], undefined);
    });

    it('sends the typed category to create', async () => {
      const a = createTitleBlock();
      const { headless } = mountDialog([a], [a.id]);
      await nextTick();

      await setValue(
        get<HTMLInputElement>('[data-testid="saved-blocks-category-input"]'),
        'Promos',
      );
      await fillAndSave('Hero');

      expect(headless.create).toHaveBeenCalledWith('Hero', [a], 'Promos');
    });

    it('sends undefined when the category is left blank', async () => {
      const a = createTitleBlock();
      const { headless } = mountDialog([a], [a.id]);
      await nextTick();

      await fillAndSave('Hero');

      // An entry is either categorised or it is not — "" would surface as a
      // nameless option in the browser's filter.
      expect(headless.create).toHaveBeenCalledWith('Hero', [a], undefined);
    });

    it('sends undefined for a whitespace-only category', async () => {
      const a = createTitleBlock();
      const { headless } = mountDialog([a], [a.id]);
      await nextTick();

      await setValue(
        get<HTMLInputElement>('[data-testid="saved-blocks-category-input"]'),
        '   ',
      );
      await fillAndSave('Hero');

      expect(headless.create.mock.calls[0][2]).toBe(undefined);
    });

    it('trims the category before saving', async () => {
      const a = createTitleBlock();
      const { headless } = mountDialog([a], [a.id]);
      await nextTick();

      await setValue(
        get<HTMLInputElement>('[data-testid="saved-blocks-category-input"]'),
        '  Promos  ',
      );
      await fillAndSave('Hero');

      expect(headless.create.mock.calls[0][2]).toBe('Promos');
    });

    it('offers the already-used categories as datalist suggestions', async () => {
      const a = createTitleBlock();
      const headless = makeHeadless([
        { id: 'x', name: 'X', content: [], category: 'Promos' },
        { id: 'y', name: 'Y', content: [], category: 'Headers' },
      ]);
      mountDialog([a], [a.id], headless);
      await nextTick();

      const options = qAll<HTMLOptionElement>(
        '#tpl-saved-block-categories option',
      );
      expect(options.map((o) => o.value)).toEqual(['Headers', 'Promos']);
    });

    it('resets the category when the dialog reopens', async () => {
      const a = createTitleBlock();
      const { wrapper } = mountDialog([a], [a.id]);
      await nextTick();

      const input = get<HTMLInputElement>(
        '[data-testid="saved-blocks-category-input"]',
      );
      await setValue(input, 'Promos');

      await wrapper.setProps({ visible: false });
      await wrapper.setProps({ visible: true });
      await nextTick();

      expect(
        get<HTMLInputElement>('[data-testid="saved-blocks-category-input"]')
          .value,
      ).toBe('');
    });
  });

  it('shows a read-only summary of what is being saved', async () => {
    const a = createTitleBlock();
    const b = createButtonBlock();
    mountDialog([a, b], [a.id, b.id]);
    await nextTick();

    const summary = get('[data-testid="saved-blocks-save-summary"]');
    // Stub translations echo key paths; the count is interpolated by format().
    expect(summary.textContent).toContain('savedBlocks.savingCount');
    expect(summary.textContent).toContain('blocks.title');
    expect(summary.textContent).toContain('blocks.button');
  });

  it('trims the name before saving', async () => {
    const a = createTitleBlock();
    const { headless } = mountDialog([a], [a.id]);
    await nextTick();

    await fillAndSave('   Padded   ');

    expect(headless.create.mock.calls[0][0]).toBe('Padded');
  });

  it('does not save when the name is blank', async () => {
    const a = createTitleBlock();
    const { headless } = mountDialog([a], [a.id]);
    await nextTick();

    await fillAndSave('   ');

    expect(headless.create).not.toHaveBeenCalled();
  });

  it('emits saved + close on success', async () => {
    const a = createTitleBlock();
    const { wrapper } = mountDialog([a], [a.id]);
    await nextTick();

    await fillAndSave('Named');

    expect(wrapper.emitted('saved')).toHaveLength(1);
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('shows the provider error and stays open when create rejects', async () => {
    const a = createTitleBlock();
    const headless = makeHeadless();
    headless.create = vi.fn().mockRejectedValue(new Error('Quota exceeded'));
    const { wrapper } = mountDialog([a], [a.id], headless);
    await nextTick();

    await fillAndSave('Named');
    await nextTick();

    expect(get('[role="alert"]').textContent?.trim()).toBe('Quota exceeded');
    expect(wrapper.emitted('close')).toBeUndefined();
  });

  // Defence in depth: ids that no longer resolve must never produce an empty
  // saved block (it would list as "0 block(s)" and insert nothing).
  it('never creates a saved block from ids that no longer resolve', async () => {
    const a = createTitleBlock();
    const { headless } = mountDialog([a], ['deleted-mid-session']);
    await nextTick();

    await fillAndSave('Named');

    expect(headless.create).not.toHaveBeenCalled();
  });

  it('drops unresolvable ids but still saves the ones that resolve', async () => {
    const a = createTitleBlock();
    const { headless } = mountDialog([a], [a.id, 'deleted-mid-session']);
    await nextTick();

    await fillAndSave('Named');

    const content = headless.create.mock.calls[0][1];
    expect(content).toHaveLength(1);
    expect(content[0].id).toBe(a.id);
  });
});

describe('SavedBlocksBrowserModal', () => {
  const savedA: SavedBlock = {
    id: 'a',
    name: 'Header',
    content: [createTitleBlock()],
  };
  const savedB: SavedBlock = {
    id: 'b',
    name: 'Footer',
    content: [createButtonBlock(), createTitleBlock()],
  };

  function mountBrowser(
    saved: SavedBlock[] = [savedA, savedB],
    blocks: Block[] = [createTitleBlock()],
    selectedBlockId: string | null = null,
    headless = makeHeadless(saved),
  ) {
    const wrapper = mountEditor(SavedBlocksBrowserModal, {
      props: { visible: true },
      attachTo: document.body,
      provides: {
        [EDITOR_KEY]: makeEditor(blocks, selectedBlockId),
        [SAVED_BLOCKS_KEY]: headless,
        [POPOVER_ROOT_KEY]: ref<HTMLElement | null>(popoverRootEl),
      },
      global: { stubs: { BlockPreviewCanvas: true } },
    } as any);
    return { wrapper, headless };
  }

  function cards(): HTMLButtonElement[] {
    return qAll<HTMLButtonElement>('button[aria-pressed]');
  }

  it('renders one card per saved block', async () => {
    mountBrowser();
    await nextTick();

    expect(cards()).toHaveLength(2);
  });

  it('filters by name, case-insensitively', async () => {
    mountBrowser();
    await nextTick();

    await setValue(get<HTMLInputElement>('input[type="text"]'), 'foot');

    const remaining = cards();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].textContent).toContain('Footer');
  });

  it('shows the no-results message when a search matches nothing', async () => {
    mountBrowser();
    await nextTick();

    await setValue(get<HTMLInputElement>('input[type="text"]'), 'zzz');

    expect(popoverRootEl.textContent).toContain('savedBlocks.noResults');
    expect(popoverRootEl.textContent).not.toContain('savedBlocks.emptyHint');
  });

  it('shows the empty state and hint when nothing is saved', async () => {
    mountBrowser([]);
    await nextTick();

    expect(popoverRootEl.textContent).toContain('savedBlocks.empty');
    expect(popoverRootEl.textContent).toContain('savedBlocks.emptyHint');
  });

  it('emits insert with undefined index when position is "end"', async () => {
    const { wrapper } = mountBrowser();
    await nextTick();

    await click(cards()[0]);
    await click(buttonByText('savedBlocks.insert'));

    const inserted = wrapper.emitted('insert');
    expect(inserted).toHaveLength(1);
    expect((inserted![0][0] as SavedBlock).id).toBe('a');
    expect(inserted![0][1]).toBe(undefined);
  });

  it('emits insert with index 0 for "beginning"', async () => {
    const { wrapper } = mountBrowser();
    await nextTick();

    await click(cards()[0]);
    await setValue(get<HTMLSelectElement>('select'), 'beginning');
    await click(buttonByText('savedBlocks.insert'));

    expect(wrapper.emitted('insert')![0][1]).toBe(0);
  });

  it('emits insert after the chosen block', async () => {
    const canvasBlock = createTitleBlock();
    const { wrapper } = mountBrowser([savedA], [canvasBlock]);
    await nextTick();

    await click(cards()[0]);
    await setValue(get<HTMLSelectElement>('select'), canvasBlock.id);
    await click(buttonByText('savedBlocks.insert'));

    // Inserting after canvas index 0 resolves to index 1.
    expect(wrapper.emitted('insert')![0][1]).toBe(1);
  });

  it('does not emit insert when nothing is selected', async () => {
    const { wrapper } = mountBrowser();
    await nextTick();

    await click(buttonByText('savedBlocks.insert'));

    expect(wrapper.emitted('insert')).toBeUndefined();
  });

  it('requires confirmation before deleting', async () => {
    const { headless } = mountBrowser();
    await nextTick();

    await click(get('button[aria-label="savedBlocks.delete"]'));
    expect(headless.remove).not.toHaveBeenCalled();

    await click(get('button[aria-label="savedBlocks.deleteConfirm"]'));
    expect(headless.remove).toHaveBeenCalledWith('a');
  });

  it('renames through update() with a name-only patch', async () => {
    const { headless } = mountBrowser();
    await nextTick();

    await click(get('button[aria-label="savedBlocks.rename"]'));
    const input = get<HTMLInputElement>('input[aria-label="savedBlocks.rename"]');
    await setValue(input, 'Renamed Header');
    await keydown(input, 'Enter');

    expect(headless.update).toHaveBeenCalledWith('a', {
      name: 'Renamed Header',
    });
  });

  it('skips the update when the name is unchanged', async () => {
    const { headless } = mountBrowser();
    await nextTick();

    await click(get('button[aria-label="savedBlocks.rename"]'));
    await keydown(
      get('input[aria-label="savedBlocks.rename"]'),
      'Enter',
    );

    expect(headless.update).not.toHaveBeenCalled();
  });

  it('skips the update when the name is blanked', async () => {
    const { headless } = mountBrowser();
    await nextTick();

    await click(get('button[aria-label="savedBlocks.rename"]'));
    const input = get<HTMLInputElement>('input[aria-label="savedBlocks.rename"]');
    await setValue(input, '   ');
    await keydown(input, 'Enter');

    expect(headless.update).not.toHaveBeenCalled();
  });

  it('escape cancels a rename without updating', async () => {
    const { headless } = mountBrowser();
    await nextTick();

    await click(get('button[aria-label="savedBlocks.rename"]'));
    const input = get<HTMLInputElement>('input[aria-label="savedBlocks.rename"]');
    await setValue(input, 'Discarded');
    await keydown(input, 'Escape');

    expect(headless.update).not.toHaveBeenCalled();
    // The row reverts to its card form.
    expect(cards()).toHaveLength(2);
  });

  /* A button may not contain interactive descendants: a screen reader announces
     a control inside a control, and the tab order reads as if focus stepped
     into the element it just landed on. A card holds Rename, Delete and the
     inline confirm, so the card is a plain wrapper and only its select button
     is a button — the rule #738 applied to merge-tag fields. */
  describe('card structure', () => {
    const CONTROL =
      'button, [role="button"], a[href], input, select, textarea, [tabindex]';

    const dated: SavedBlock = {
      id: 'd',
      name: 'Dated',
      content: [createTitleBlock()],
      category: 'Promos',
      updatedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    };

    /** Every control found inside another, as "outer > inner" labels. */
    function nestedControls(): string[] {
      const name = (el: Element) =>
        el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';
      return qAll('button, [role="button"]').flatMap((outer) =>
        Array.from(outer.querySelectorAll(CONTROL)).map(
          (inner) => `${name(outer)} > ${name(inner)}`,
        ),
      );
    }

    function cardEls(): HTMLElement[] {
      return qAll('[data-testid="saved-block-card"]');
    }

    function selectControl(card: HTMLElement): HTMLButtonElement {
      const controls =
        card.querySelectorAll<HTMLButtonElement>('[aria-pressed]');
      expect(controls).toHaveLength(1);
      return controls[0];
    }

    it('nests no control inside another at rest', async () => {
      mountBrowser();
      await nextTick();

      // The row actions the guard is about are really there.
      expect(qAll('button[aria-label="savedBlocks.rename"]')).toHaveLength(2);
      expect(qAll('button[aria-label="savedBlocks.delete"]')).toHaveLength(2);
      expect(nestedControls()).toEqual([]);
    });

    it('nests no control inside another while a delete awaits confirmation', async () => {
      mountBrowser();
      await nextTick();

      await click(get('button[aria-label="savedBlocks.delete"]'));

      expect(
        qAll('button[aria-label="savedBlocks.deleteConfirm"]'),
      ).toHaveLength(1);
      expect(nestedControls()).toEqual([]);
    });

    it('keeps the card wrapper itself out of the controls', async () => {
      mountBrowser([dated]);
      await nextTick();

      const [card] = cardEls();
      expect(card.tagName).toBe('DIV');
      expect(card.getAttribute('role')).toBe(null);
      // A focusable wrapper would add a tab stop that does nothing the select
      // button doesn't already do.
      expect(card.getAttribute('tabindex')).toBe(null);
    });

    it('gives each card one select button named by the entry alone', async () => {
      // Real `en` strings: the count goes through `format()`, which the stub
      // translations can't interpolate.
      mountEditor(SavedBlocksBrowserModal, {
        props: { visible: true },
        attachTo: document.body,
        provides: {
          [EDITOR_KEY]: makeEditor([createTitleBlock()]),
          [SAVED_BLOCKS_KEY]: makeHeadless([dated]),
          [POPOVER_ROOT_KEY]: ref<HTMLElement | null>(popoverRootEl),
          [TRANSLATIONS_KEY]: en,
        },
        global: { stubs: { BlockPreviewCanvas: true } },
      } as never);
      await nextTick();

      const select = selectControl(cardEls()[0]);
      expect(select.tagName).toBe('BUTTON');
      expect(select.getAttribute('type')).toBe('button');
      expect(select.getAttribute('aria-pressed')).toBe('false');
      // Its text is its accessible name: name, count and category, and not the
      // timestamp. (The actions staying out is the nesting guard's job.)
      const texts = Array.from(select.querySelectorAll('span'))
        .filter((span) => span.children.length === 0)
        .map((span) => span.textContent?.trim());
      expect(texts).toEqual(['Dated', '1 block(s)', 'Promos']);
      expect(
        cardEls()[0]
          .querySelector('[data-testid="saved-block-updated"]')
          ?.textContent?.trim(),
      ).toBe('5m ago');
    });

    it('keeps rename, delete and the confirm inside the card, beside the select button', async () => {
      mountBrowser([dated]);
      await nextTick();

      const card = cardEls()[0];
      const select = selectControl(card);
      const rename = get('button[aria-label="savedBlocks.rename"]');
      const remove = get('button[aria-label="savedBlocks.delete"]');
      expect(card.contains(rename)).toBe(true);
      expect(card.contains(remove)).toBe(true);
      expect(select.contains(rename)).toBe(false);
      expect(select.contains(remove)).toBe(false);

      await click(remove);
      const confirm = get('button[aria-label="savedBlocks.deleteConfirm"]');
      expect(card.contains(confirm)).toBe(true);
      expect(select.contains(confirm)).toBe(false);
    });

    it('selects when the card is clicked outside its select button', async () => {
      mountBrowser([dated]);
      await nextTick();

      await click(get('[data-testid="saved-block-updated"]'));

      expect(selectControl(cardEls()[0]).getAttribute('aria-pressed')).toBe(
        'true',
      );
    });

    it('selects through the select button itself, the keyboard route', async () => {
      mountBrowser([dated]);
      await nextTick();

      // Enter and Space on a focused button dispatch exactly this click.
      await click(selectControl(cardEls()[0]));

      expect(selectControl(cardEls()[0]).getAttribute('aria-pressed')).toBe(
        'true',
      );
    });

    it('arms the delete confirm without selecting the card', async () => {
      mountBrowser([dated]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.delete"]'));

      expect(
        qAll('button[aria-label="savedBlocks.deleteConfirm"]'),
      ).toHaveLength(1);
      expect(selectControl(cardEls()[0]).getAttribute('aria-pressed')).toBe(
        'false',
      );
    });

    it('opens rename without selecting the card', async () => {
      mountBrowser([dated]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.rename"]'));
      await keydown(get('input[aria-label="savedBlocks.rename"]'), 'Escape');

      expect(selectControl(cardEls()[0]).getAttribute('aria-pressed')).toBe(
        'false',
      );
    });
  });

  /* The confirm shares a card's bottom row with up to five type icons, the
     overflow count and the timestamp, where the full question can't fit. So
     it shows a short label and keeps the full question as its accessible
     name. The crowded row's geometry is measured by the playground e2e. */
  describe('delete confirm label', () => {
    it('shows the short label and keeps the full question as its name', async () => {
      // Real `en` strings: the label and the name are two different keys.
      mountEditor(SavedBlocksBrowserModal, {
        props: { visible: true },
        attachTo: document.body,
        provides: {
          [EDITOR_KEY]: makeEditor([createTitleBlock()]),
          [SAVED_BLOCKS_KEY]: makeHeadless([savedA]),
          [POPOVER_ROOT_KEY]: ref<HTMLElement | null>(popoverRootEl),
          [TRANSLATIONS_KEY]: en,
        },
        global: { stubs: { BlockPreviewCanvas: true } },
      } as never);
      await nextTick();

      await click(get('button[aria-label="Delete"]'));

      const confirm = get('button[aria-label="Delete this saved block?"]');
      expect(confirm.textContent?.trim()).toBe('Delete?');
    });

    /* WCAG 2.5.3, Label in Name: a speech-input user says what they see, so
       the visible label must be part of the accessible name. Compared the way
       assistive tech matches them, ignoring case and punctuation. */
    const locales = import.meta.glob<{ default: typeof en }>(
      '../src/i18n/locales/*.ts',
      { eager: true },
    );
    const normalize = (text: string) =>
      text
        .toLocaleLowerCase()
        .replace(/\p{P}/gu, '')
        .replace(/\s+/g, ' ')
        .trim();

    for (const [path, mod] of Object.entries(locales)) {
      const locale = path.slice(path.lastIndexOf('/') + 1, -'.ts'.length);

      it(`keeps the ${locale} label inside its accessible name`, () => {
        const { deleteConfirm, deleteConfirmShort } = mod.default.savedBlocks;
        expect(typeof deleteConfirmShort).toBe('string');
        // Punctuation alone would be "contained" in any name.
        expect(normalize(deleteConfirmShort)).not.toBe('');
        expect(normalize(deleteConfirm)).toContain(
          normalize(deleteConfirmShort),
        );
      });
    }
  });

  /* Each of these unmounts the element holding focus: arming swaps the trash
     for the confirm, a delete removes the card, and closing an inline rename
     removes its edit row. Without a hand-off, focus falls to the page and a
     keyboard user starts over from the top. */
  describe('keyboard focus', () => {
    const savedC: SavedBlock = {
      id: 'c',
      name: 'Promo',
      content: [createTitleBlock()],
    };

    /** A remove() that drops the entry, as the real composable does. */
    function removeForReal(headless: ReturnType<typeof makeHeadless>) {
      headless.remove.mockImplementation(async (id: string) => {
        headless.savedBlocks.value = headless.savedBlocks.value.filter(
          (b) => b.id !== id,
        );
      });
    }

    /**
     * The modal's focus trap moves focus to the search box a frame after it
     * opens, and schedules that frame only once the open has rendered. Let
     * both land before a test moves focus itself.
     */
    async function settleOpen(): Promise<void> {
      await nextTick();
      await flushPromises();
    }

    async function mountWithFocus(saved = [savedA, savedB, savedC]) {
      const mounted = mountBrowser(saved);
      removeForReal(mounted.headless);
      await settleOpen();
      return mounted;
    }

    /** Activates a control the way a keyboard user does: focused, then pressed. */
    async function activate(el: HTMLElement): Promise<void> {
      el.focus();
      await click(el);
      await flushPromises();
    }

    function cardOf(name: string): HTMLElement {
      const card = qAll('[data-testid="saved-block-card"]').find((el) =>
        el.textContent?.includes(name),
      );
      if (!card) throw new Error(`No card for "${name}"`);
      return card;
    }

    /** A control in a card, by its stubbed (key-path) aria-label. */
    function control(name: string, label: string): HTMLElement {
      const el = cardOf(name).querySelector<HTMLElement>(
        `button[aria-label="savedBlocks.${label}"]`,
      );
      if (!el) throw new Error(`No ${label} control on "${name}"`);
      return el;
    }

    function selectOf(name: string): HTMLElement {
      return cardOf(name).querySelector<HTMLElement>('[aria-pressed]')!;
    }

    async function arm(name: string): Promise<void> {
      await activate(control(name, 'delete'));
    }

    it('moves focus to the confirm when a delete is armed', async () => {
      await mountWithFocus();

      await arm('Footer');

      expect(document.activeElement).toBe(control('Footer', 'deleteConfirm'));
    });

    it('disarms on Escape at the confirm, keeps the browser open and refocuses Delete', async () => {
      const { wrapper } = await mountWithFocus();
      await arm('Footer');
      const confirm = control('Footer', 'deleteConfirm');
      confirm.focus();

      await keydown(confirm, 'Escape');
      await flushPromises();

      expect(
        qAll('button[aria-label="savedBlocks.deleteConfirm"]'),
      ).toHaveLength(0);
      expect(wrapper.emitted('close')).toBeUndefined();
      expect(document.activeElement).toBe(control('Footer', 'delete'));
    });

    it("hands focus to the entry that takes a deleted one's place", async () => {
      const { headless } = await mountWithFocus();
      await arm('Footer');

      await activate(control('Footer', 'deleteConfirm'));

      expect(headless.remove).toHaveBeenCalledWith('b');
      expect(document.activeElement).toBe(selectOf('Promo'));
    });

    it('hands focus to the previous entry when the last one is deleted', async () => {
      await mountWithFocus();
      await arm('Promo');

      await activate(control('Promo', 'deleteConfirm'));

      expect(document.activeElement).toBe(selectOf('Footer'));
    });

    it('hands focus to the search box when the library empties', async () => {
      await mountWithFocus([savedA]);
      await arm('Header');

      await activate(control('Header', 'deleteConfirm'));

      expect(cards()).toHaveLength(0);
      expect(document.activeElement).toBe(get('input[type="text"]'));
    });

    it('hands focus back to Delete when the delete fails', async () => {
      const errors: unknown[] = [];
      const headless = makeHeadless([savedA, savedB]);
      headless.remove.mockRejectedValueOnce(new Error('offline'));
      mountEditor(SavedBlocksBrowserModal, {
        props: { visible: true },
        attachTo: document.body,
        provides: {
          [EDITOR_KEY]: makeEditor([createTitleBlock()]),
          [SAVED_BLOCKS_KEY]: headless,
          [POPOVER_ROOT_KEY]: ref<HTMLElement | null>(popoverRootEl),
        },
        global: {
          stubs: { BlockPreviewCanvas: true },
          // The rejection still reaches Vue; collect it instead of failing.
          config: { errorHandler: (error: unknown) => errors.push(error) },
        },
      } as never);
      await settleOpen();
      await arm('Footer');

      await activate(control('Footer', 'deleteConfirm'));

      expect(errors).toEqual([new Error('offline')]);
      expect(cards()).toHaveLength(2);
      expect(document.activeElement).toBe(control('Footer', 'delete'));
    });

    it('returns focus to Rename after Enter commits a rename', async () => {
      const { headless } = await mountWithFocus();
      await activate(control('Footer', 'rename'));

      const input = get<HTMLInputElement>(
        'input[aria-label="savedBlocks.rename"]',
      );
      expect(document.activeElement).toBe(input);
      await setValue(input, 'Footer 2');
      await keydown(input, 'Enter');
      await flushPromises();

      expect(headless.update).toHaveBeenCalledWith('b', { name: 'Footer 2' });
      expect(document.activeElement).toBe(control('Footer', 'rename'));
    });

    it('returns focus to Rename after Escape cancels a rename', async () => {
      const { headless } = await mountWithFocus();
      await activate(control('Footer', 'rename'));

      await keydown(
        get('input[aria-label="savedBlocks.rename"]'),
        'Escape',
      );
      await flushPromises();

      expect(headless.update).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(control('Footer', 'rename'));
    });

    it('leaves focus where it went when a rename commits on focusout', async () => {
      await mountWithFocus();
      await activate(control('Footer', 'rename'));

      // Focus leaves the row for the search box, which fires the row's
      // focusout and commits.
      const search = get<HTMLInputElement>('input[type="text"]');
      search.focus();
      await flushPromises();

      expect(q('input[aria-label="savedBlocks.rename"]')).toBe(null);
      expect(document.activeElement).toBe(search);
    });
  });

  describe('provider order + timestamp label', () => {
    const iso = (min: number) =>
      new Date(Date.UTC(2026, 0, 1, 12, 0, 0) - min * 60_000).toISOString();

    function cardNames(): string[] {
      return cards().map(
        (c) =>
          c.querySelector('[data-testid="saved-block-name"]')?.textContent?.trim() ??
          '',
      );
    }

    // Ordering belongs to the provider: the modal must render `list()`'s order
    // verbatim, never re-sort — not by recency, not by name.
    it('renders entries in provider order, not sorted by timestamp', async () => {
      mountBrowser([
        {
          id: 'oldest',
          name: 'Oldest first',
          content: [createTitleBlock()],
          updatedAt: iso(5000),
        },
        {
          id: 'newest',
          name: 'Newest second',
          content: [createTitleBlock()],
          updatedAt: iso(1),
        },
      ]);
      await nextTick();

      // Provider put the older entry first — it stays first.
      expect(cardNames()).toEqual(['Oldest first', 'Newest second']);
    });

    it('preserves provider order when some entries have no timestamp', async () => {
      mountBrowser([
        { id: 'u1', name: 'Undated one', content: [createTitleBlock()] },
        {
          id: 'd1',
          name: 'Dated',
          content: [createTitleBlock()],
          updatedAt: iso(50),
        },
        { id: 'u2', name: 'Undated two', content: [createTitleBlock()] },
      ]);
      await nextTick();

      expect(cardNames()).toEqual([
        'Undated one',
        'Dated',
        'Undated two',
      ]);
    });

    it('preserves provider order while filtering by search', async () => {
      mountBrowser([
        { id: 'b', name: 'Beta match', content: [createTitleBlock()] },
        { id: 'a', name: 'Alpha match', content: [createTitleBlock()] },
        { id: 'c', name: 'Gamma other', content: [createTitleBlock()] },
      ]);
      await nextTick();

      await setValue(get<HTMLInputElement>('input[type="text"]'), 'match');

      // Filtered down, still in the provider's order (not alphabetized).
      expect(cardNames()).toEqual(['Beta match', 'Alpha match']);
    });

    it('renders a relative timestamp label with an absolute tooltip', async () => {
      mountBrowser([
        {
          id: 'a',
          name: 'Recent',
          content: [createTitleBlock()],
          updatedAt: iso(5),
        },
      ]);
      await nextTick();

      const label = q('[data-testid="saved-block-updated"]');
      expect(label).not.toBe(null);
      // Resolves through the shared time.* labels (stub translations return key
      // paths), so wording is never hard-coded in the component.
      expect(label!.textContent?.trim()).toContain('time.');
      expect(label!.getAttribute('title')).not.toBe('');
    });

    it('falls back to createdAt for the label when updatedAt is absent', async () => {
      mountBrowser([
        {
          id: 'a',
          name: 'Created only',
          content: [createTitleBlock()],
          createdAt: iso(30),
        },
      ]);
      await nextTick();

      expect(q('[data-testid="saved-block-updated"]')).not.toBe(null);
    });

    it('omits the timestamp label when no timestamp is available', async () => {
      mountBrowser([
        { id: 'a', name: 'No stamp', content: [createTitleBlock()] },
      ]);
      await nextTick();

      expect(qAll('[data-testid="saved-block-updated"]')).toHaveLength(0);
    });

    it('omits the timestamp label when the timestamp is unparseable', async () => {
      mountBrowser([
        {
          id: 'a',
          name: 'Bad stamp',
          content: [createTitleBlock()],
          updatedAt: 'not-a-date',
        },
      ]);
      await nextTick();

      expect(qAll('[data-testid="saved-block-updated"]')).toHaveLength(0);
    });
  });


  describe('category filtering', () => {
    const promoA: SavedBlock = {
      id: 'p1',
      name: 'Spring sale',
      content: [createTitleBlock()],
      category: 'Promos',
    };
    const promoB: SavedBlock = {
      id: 'p2',
      name: 'Winter sale',
      content: [createTitleBlock()],
      category: 'Promos',
    };
    const header: SavedBlock = {
      id: 'h1',
      name: 'Spring header',
      content: [createTitleBlock()],
      category: 'Headers',
    };
    const loose: SavedBlock = {
      id: 'u1',
      name: 'Uncategorised',
      content: [createTitleBlock()],
    };

    function categorySelect(): HTMLSelectElement {
      return get<HTMLSelectElement>(
        '[data-testid="saved-blocks-category-filter"]',
      );
    }

    function cardNames(): string[] {
      return cards().map(
        (c) =>
          c.querySelector('[data-testid="saved-block-name"]')?.textContent?.trim() ??
          '',
      );
    }

    /* Filtering runs in memory over the loaded entries. That is what keeps a
       BYO provider at four dumb methods, and it is the only reason the option
       list below can be derived at all — a provider-filtered response could
       not say which other categories exist. */
    it('narrows the list to the chosen category', async () => {
      mountBrowser([promoA, header, loose]);
      await nextTick();

      await setValue(categorySelect(), 'Promos');

      expect(cardNames()).toEqual(['Spring sale']);
    });

    it('shows everything again when the filter is cleared', async () => {
      mountBrowser([promoA, header, loose]);
      await nextTick();

      await setValue(categorySelect(), 'Promos');
      await setValue(categorySelect(), '');

      expect(cardNames()).toEqual([
        'Spring sale',
        'Spring header',
        'Uncategorised',
      ]);
    });

    it('composes with the search box', async () => {
      mountBrowser([promoA, promoB, header]);
      await nextTick();

      await setValue(categorySelect(), 'Promos');
      await setValue(get<HTMLInputElement>('input[type="text"]'), 'spring');

      // "Spring header" matches the search but not the category; "Winter sale"
      // matches the category but not the search.
      expect(cardNames()).toEqual(['Spring sale']);
    });

    it('excludes uncategorised entries from a category filter', async () => {
      mountBrowser([promoA, loose]);
      await nextTick();

      await setValue(categorySelect(), 'Promos');

      expect(cardNames()).toEqual(['Spring sale']);
    });

    it('preserves provider order while filtering', async () => {
      mountBrowser([promoB, header, promoA]);
      await nextTick();

      await setValue(categorySelect(), 'Promos');

      // Provider put Winter before Spring — filtering must not re-sort.
      expect(cardNames()).toEqual(['Winter sale', 'Spring sale']);
    });

    it('shows the no-results state when a filter matches nothing', async () => {
      mountBrowser([promoA]);
      await nextTick();

      await setValue(get<HTMLInputElement>('input[type="text"]'), 'zzz');

      expect(popoverRootEl.textContent).toContain('savedBlocks.noResults');
      expect(popoverRootEl.textContent).not.toContain('savedBlocks.emptyHint');
    });

    it('lists each category once, sorted, as filter options', async () => {
      mountBrowser([promoA, header, promoB, loose]);
      await nextTick();

      const values = Array.from(categorySelect().options).map((o) => o.value);
      expect(values).toEqual(['', 'Headers', 'Promos']);
    });

    it('hides the filter entirely when nothing is categorised', async () => {
      mountBrowser([loose]);
      await nextTick();

      expect(qAll('[data-testid="saved-blocks-category-filter"]')).toHaveLength(
        0,
      );
    });

    it('shows the category on the card, and omits it when absent', async () => {
      mountBrowser([promoA, loose]);
      await nextTick();

      const badges = qAll('[data-testid="saved-block-category"]');
      expect(badges).toHaveLength(1);
      expect(badges[0].textContent?.trim()).toBe('Promos');
    });

    it('resets the filter when the modal reopens', async () => {
      const { wrapper } = mountBrowser([promoA, header]);
      await nextTick();

      await setValue(categorySelect(), 'Promos');
      await wrapper.setProps({ visible: false });
      await wrapper.setProps({ visible: true });
      await nextTick();

      expect(categorySelect().value).toBe('');
      expect(cardNames()).toHaveLength(2);
    });
  });

  describe('inline category editing', () => {
    const entry: SavedBlock = {
      id: 'a',
      name: 'Header',
      content: [createTitleBlock()],
      category: 'Promos',
    };

    function editCategoryInput(): HTMLInputElement {
      return get<HTMLInputElement>('[data-testid="saved-blocks-edit-category"]');
    }

    it('keeps the focused name input and only one category control in fixed-list mode', async () => {
      const headless = makeHeadless([entry], {}, { values: ['Promos', 'Headers'], status: 'ready' });
      mountBrowser([entry], undefined, null, headless);
      await nextTick();
      await flushPromises();
      await click(get('button[aria-label="savedBlocks.rename"]'));

      const name = get<HTMLInputElement>('input[aria-label="savedBlocks.rename"]');
      expect(name.value).toBe('Header');
      expect(document.activeElement).toBe(name);
      expect(qAll('[data-testid="saved-blocks-edit-category-select"]')).toHaveLength(1);
      expect(qAll('[data-testid="saved-blocks-edit-category"]')).toHaveLength(0);
      expect(qAll('#tpl-saved-block-browser-categories')).toHaveLength(0);

      await setValue(name, 'Renamed Header');
      await keydown(name, 'Enter');
      expect(headless.update).toHaveBeenCalledWith('a', { name: 'Renamed Header' });
    });

    it('shows the stored category while the first fixed-list fetch is pending', async () => {
      const legacy = { ...entry, category: 'Legacy' };
      const headless = makeHeadless([legacy], {}, { values: null, status: 'loading' });
      mountBrowser([legacy], undefined, null, headless);
      await nextTick();
      await flushPromises();
      await click(get('button[aria-label="savedBlocks.rename"]'));

      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-edit-category-select"]');
      expect(select.disabled).toBe(true);
      expect(Array.from(select.options).map((option) => option.value)).toEqual(['', 'Legacy']);
      expect(select.value).toBe('Legacy');
    });

    it('keeps the name input and category suggestions in free-text mode', async () => {
      mountBrowser([entry]);
      await nextTick();
      await flushPromises();
      await click(get('button[aria-label="savedBlocks.rename"]'));

      expect(get<HTMLInputElement>('input[aria-label="savedBlocks.rename"]').value).toBe('Header');
      expect(editCategoryInput().value).toBe('Promos');
      expect(qAll('[data-testid="saved-blocks-edit-category-select"]')).toHaveLength(0);
      expect(qAll('#tpl-saved-block-browser-categories option')).toHaveLength(1);
    });

    it('keeps free text through a retry and uses the select after success', async () => {
      const headless = makeHeadless([entry], {}, { values: null, status: 'failed' });
      mountBrowser([entry], undefined, null, headless);
      await nextTick();
      await flushPromises();
      await click(get('button[aria-label="savedBlocks.rename"]'));

      expect(editCategoryInput().value).toBe('Promos');
      headless.categoryListStatus.value = 'loading';
      await nextTick();
      expect(editCategoryInput().value).toBe('Promos');
      expect(qAll('[data-testid="saved-blocks-edit-category-select"]')).toHaveLength(0);

      headless.categoryList.value = ['Promos', 'Headers'];
      headless.categoryListStatus.value = 'ready';
      headless.usesCategoryList.value = true;
      await nextTick();
      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-edit-category-select"]');
      expect(select.value).toBe('Promos');
      expect(qAll('[data-testid="saved-blocks-edit-category"]')).toHaveLength(0);
    });

    it('keeps an off-list category selected and clears it with No category', async () => {
      const headless = makeHeadless([entry], {}, { values: ['Headers', 'Footers'], status: 'ready' });
      mountBrowser([entry], undefined, null, headless);
      await nextTick();
      await flushPromises();
      await click(get('button[aria-label="savedBlocks.rename"]'));

      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-edit-category-select"]');
      expect(Array.from(select.options).map((option) => [option.value, option.textContent?.trim()])).toEqual([
        ['', 'savedBlocks.noCategory'], ['Headers', 'Headers'], ['Footers', 'Footers'], ['Promos', 'Promos'],
      ]);
      expect(select.value).toBe('Promos');
      await setValue(select, '');
      expect(select.value).toBe('');
      await keydown(select, 'Enter');
      expect(headless.update).toHaveBeenCalledWith('a', { category: '' });
    });

    it('keeps an off-list category with whitespace selected on rename', async () => {
      const padded = { ...entry, category: ' Legacy ' };
      const headless = makeHeadless([padded], {}, { values: ['Headers'], status: 'ready' });
      mountBrowser([padded], undefined, null, headless);
      await nextTick();
      await flushPromises();
      await click(get('button[aria-label="savedBlocks.rename"]'));

      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-edit-category-select"]');
      expect(Array.from(select.options).map((option) => option.value)).toEqual(['', 'Headers', ' Legacy ']);
      expect(select.value).toBe(' Legacy ');
      await keydown(select, 'Enter');
      expect(headless.update).not.toHaveBeenCalled();
    });

    it('sends a chosen fixed category and cancels with Escape', async () => {
      const headless = makeHeadless([entry], {}, { values: ['Promos', 'Headers'], status: 'ready' });
      mountBrowser([entry], undefined, null, headless);
      await nextTick();
      await flushPromises();
      await click(get('button[aria-label="savedBlocks.rename"]'));
      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-edit-category-select"]');
      expect(select.value).toBe('Promos');
      await setValue(select, 'Headers');
      await keydown(select, 'Escape');
      expect(headless.update).not.toHaveBeenCalled();
      await click(get('button[aria-label="savedBlocks.rename"]'));
      const reopened = get<HTMLSelectElement>('[data-testid="saved-blocks-edit-category-select"]');
      await setValue(reopened, 'Headers');
      await keydown(reopened, 'Enter');
      expect(headless.update).toHaveBeenCalledWith('a', { category: 'Headers' });
    });

    it('uses the free-text editor after a failed category fetch', async () => {
      const headless = makeHeadless([entry], {}, { values: ['Headers'], status: 'failed' });
      mountBrowser([entry], undefined, null, headless);
      await nextTick();
      await flushPromises();
      await click(get('button[aria-label="savedBlocks.rename"]'));
      expect(q('[data-testid="saved-blocks-edit-category-select"]')).toBe(null);
      expect(editCategoryInput().value).toBe('Promos');
    });

    it('drops a free-text rename draft the recovered list cannot show', async () => {
      const headless = makeHeadless([entry], {}, { values: null, status: 'failed' });
      mountBrowser([entry], undefined, null, headless);
      await nextTick();
      await flushPromises();
      await click(get('button[aria-label="savedBlocks.rename"]'));
      await setValue(editCategoryInput(), 'Typed');

      headless.categoryList.value = ['Headers'];
      headless.categoryListStatus.value = 'ready';
      headless.usesCategoryList.value = true;
      await nextTick();

      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-edit-category-select"]');
      expect(select.value).toBe('Promos');
      await keydown(select, 'Enter');
      expect(headless.update).not.toHaveBeenCalled();
    });

    it('keeps a free-text rename draft that the recovered list offers', async () => {
      const headless = makeHeadless([entry], {}, { values: null, status: 'failed' });
      mountBrowser([entry], undefined, null, headless);
      await nextTick();
      await flushPromises();
      await click(get('button[aria-label="savedBlocks.rename"]'));
      await setValue(editCategoryInput(), 'Headers');

      headless.categoryList.value = ['Headers'];
      headless.categoryListStatus.value = 'ready';
      headless.usesCategoryList.value = true;
      await nextTick();

      const select = get<HTMLSelectElement>('[data-testid="saved-blocks-edit-category-select"]');
      expect(select.value).toBe('Headers');
      await keydown(select, 'Enter');
      expect(headless.update).toHaveBeenCalledWith('a', { category: 'Headers' });
    });

    it('seeds the editor with the current category', async () => {
      mountBrowser([entry]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.rename"]'));

      expect(editCategoryInput().value).toBe('Promos');
    });

    it('patches only the category when only it changed', async () => {
      const { headless } = mountBrowser([entry]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.rename"]'));
      const input = editCategoryInput();
      await setValue(input, 'Footers');
      await keydown(input, 'Enter');

      expect(headless.update).toHaveBeenCalledWith('a', {
        category: 'Footers',
      });
    });

    it('clears the category with an empty value', async () => {
      const { headless } = mountBrowser([entry]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.rename"]'));
      const input = editCategoryInput();
      await setValue(input, '');
      await keydown(input, 'Enter');

      // "" is a real instruction here — it uncategorises the entry — unlike an
      // empty name, which falls back to the stored one.
      expect(headless.update).toHaveBeenCalledWith('a', { category: '' });
    });

    it('patches name and category together', async () => {
      const { headless } = mountBrowser([entry]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.rename"]'));
      await setValue(
        get<HTMLInputElement>('input[aria-label="savedBlocks.rename"]'),
        'Renamed',
      );
      const category = editCategoryInput();
      await setValue(category, 'Footers');
      await keydown(category, 'Enter');

      expect(headless.update).toHaveBeenCalledWith('a', {
        name: 'Renamed',
        category: 'Footers',
      });
    });

    it('skips the round-trip when neither field changed', async () => {
      const { headless } = mountBrowser([entry]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.rename"]'));
      await keydown(editCategoryInput(), 'Enter');

      expect(headless.update).not.toHaveBeenCalled();
    });

    it('keeps the stored name when the name field is blanked', async () => {
      const { headless } = mountBrowser([entry]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.rename"]'));
      await setValue(
        get<HTMLInputElement>('input[aria-label="savedBlocks.rename"]'),
        '   ',
      );
      const category = editCategoryInput();
      await setValue(category, 'Footers');
      await keydown(category, 'Enter');

      // Blanking the name must not wipe it — only the category is patched.
      expect(headless.update).toHaveBeenCalledWith('a', {
        category: 'Footers',
      });
    });

    it('escape discards both drafts', async () => {
      const { headless } = mountBrowser([entry]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.rename"]'));
      const input = editCategoryInput();
      await setValue(input, 'Discarded');
      await keydown(input, 'Escape');

      expect(headless.update).not.toHaveBeenCalled();
      expect(cards()).toHaveLength(1);
    });

    /* Two inputs in one row: a plain per-input blur handler would commit and
       unmount the row the moment focus moved from the name to the category. */
    it('does not commit when focus moves between the two inputs', async () => {
      const { headless } = mountBrowser([entry]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.rename"]'));
      const name = get<HTMLInputElement>(
        'input[aria-label="savedBlocks.rename"]',
      );
      const category = editCategoryInput();
      await setValue(name, 'Renamed');

      name.dispatchEvent(
        new FocusEvent('focusout', { bubbles: true, relatedTarget: category }),
      );
      await nextTick();

      expect(headless.update).not.toHaveBeenCalled();
      // Still editing — the row did not collapse back to a card.
      expect(qAll('[data-testid="saved-blocks-edit-category"]')).toHaveLength(1);
    });

    it('commits when focus leaves the row entirely', async () => {
      const { headless } = mountBrowser([entry]);
      await nextTick();

      await click(get('button[aria-label="savedBlocks.rename"]'));
      const category = editCategoryInput();
      await setValue(category, 'Footers');

      category.dispatchEvent(
        new FocusEvent('focusout', { bubbles: true, relatedTarget: null }),
      );
      await nextTick();

      expect(headless.update).toHaveBeenCalledWith('a', {
        category: 'Footers',
      });
    });
  });


  describe('permission gating', () => {
    const plain: SavedBlock = {
      id: 'a',
      name: 'Header',
      content: [createTitleBlock()],
    };

    function mountWithPermissions(
      saved: SavedBlock[],
      permissions: { update?: boolean; delete?: boolean } = {},
    ) {
      const headless = makeHeadless(saved, permissions);
      const wrapper = mountEditor(SavedBlocksBrowserModal, {
        props: { visible: true },
        attachTo: document.body,
        provides: {
          [EDITOR_KEY]: makeEditor([createTitleBlock()]),
          [SAVED_BLOCKS_KEY]: headless,
          [POPOVER_ROOT_KEY]: ref<HTMLElement | null>(popoverRootEl),
        },
        global: { stubs: { BlockPreviewCanvas: true } },
      } as never);
      return { wrapper, headless };
    }

    function pencils(): HTMLElement[] {
      return qAll('button[aria-label="savedBlocks.rename"]');
    }

    function trashes(): HTMLElement[] {
      return qAll('button[aria-label="savedBlocks.delete"]');
    }

    it('shows both row actions when everything is permitted', async () => {
      mountWithPermissions([plain]);
      await nextTick();

      expect(pencils()).toHaveLength(1);
      expect(trashes()).toHaveLength(1);
    });

    /* Hidden rather than disabled: an action the user cannot perform is better
       absent than greyed out. */
    it('hides every pencil when the provider withheld update', async () => {
      mountWithPermissions([plain, { ...plain, id: 'b' }], { update: false });
      await nextTick();

      expect(pencils()).toHaveLength(0);
      // Delete is unaffected — the two capabilities are independent.
      expect(trashes()).toHaveLength(2);
    });

    it('hides every trash when the provider withheld delete', async () => {
      mountWithPermissions([plain, { ...plain, id: 'b' }], { delete: false });
      await nextTick();

      expect(trashes()).toHaveLength(0);
      expect(pencils()).toHaveLength(2);
    });

    it('leaves a read-only library browsable with no row actions', async () => {
      mountWithPermissions([plain], { update: false, delete: false });
      await nextTick();

      expect(pencils()).toHaveLength(0);
      expect(trashes()).toHaveLength(0);
      // The entry itself still renders and can be selected for insertion.
      expect(cards()).toHaveLength(1);
    });

    it('hides the pencil only on the entry that opted out', async () => {
      mountWithPermissions([
        { ...plain, id: 'locked', canUpdate: false },
        { ...plain, id: 'free' },
      ]);
      await nextTick();

      // One of two rows keeps its pencil; both keep their trash.
      expect(pencils()).toHaveLength(1);
      expect(trashes()).toHaveLength(2);
    });

    it('hides the trash only on the entry that opted out', async () => {
      mountWithPermissions([
        { ...plain, id: 'locked', canDelete: false },
        { ...plain, id: 'free' },
      ]);
      await nextTick();

      expect(trashes()).toHaveLength(1);
      expect(pencils()).toHaveLength(2);
    });

    it('treats an explicit true per entry as allowed', async () => {
      mountWithPermissions([{ ...plain, canUpdate: true, canDelete: true }]);
      await nextTick();

      expect(pencils()).toHaveLength(1);
      expect(trashes()).toHaveLength(1);
    });

    it('does not open the editor for a row that cannot be updated', async () => {
      // Guards the programmatic path — the pencil is already gone.
      const { wrapper } = mountWithPermissions([
        { ...plain, canUpdate: false },
      ]);
      await nextTick();

      (wrapper.vm as any).startRename({ ...plain, canUpdate: false });
      await nextTick();

      expect(qAll('input[aria-label="savedBlocks.rename"]')).toHaveLength(0);
    });
  });


  describe('first-load skeleton', () => {
    const entry: SavedBlock = {
      id: 'a',
      name: 'Header',
      content: [createTitleBlock()],
    };

    /**
     * The list is fetched when this modal opens, not at editor mount, so a first
     * open can render before the provider answers. `isLoading` alone isn't the
     * condition — a *reopen* is also loading, but already has entries to show.
     */
    function mountLoading(saved: SavedBlock[], isLoading: boolean) {
      const headless = makeHeadless(saved);
      headless.isLoading = ref(isLoading) as never;
      return mountEditor(SavedBlocksBrowserModal, {
        props: { visible: true },
        attachTo: document.body,
        provides: {
          [EDITOR_KEY]: makeEditor([createTitleBlock()]),
          [SAVED_BLOCKS_KEY]: headless,
          [POPOVER_ROOT_KEY]: ref<HTMLElement | null>(popoverRootEl),
        },
        global: { stubs: { BlockPreviewCanvas: true } },
      } as never);
    }

    const SKELETON = '[data-testid="saved-blocks-loading"]';

    it('shows the skeleton while a first load is in flight', async () => {
      mountLoading([], true);
      await nextTick();

      expect(qAll(SKELETON)).toHaveLength(1);
      // Crucially NOT the empty state, which would be false for the duration.
      expect(popoverRootEl.textContent).not.toContain('savedBlocks.empty');
      expect(cards()).toHaveLength(0);
    });

    it('marks the skeleton region busy for assistive tech', async () => {
      mountLoading([], true);
      await nextTick();

      const region = get(SKELETON);
      expect(region.getAttribute('aria-busy')).toBe('true');
      expect(region.getAttribute('role')).toBe('status');
      expect(region.getAttribute('aria-label')).toBe('savedBlocks.loading');
    });

    it('renders the placeholder bars as decorative', async () => {
      mountLoading([], true);
      await nextTick();

      const bars = qAll(`${SKELETON} > div`);
      expect(bars).toHaveLength(3);
      for (const bar of bars) {
        expect(bar.getAttribute('aria-hidden')).toBe('true');
      }
    });

    it('disables the search box while loading, so it cannot filter nothing', async () => {
      mountLoading([], true);
      await nextTick();

      expect(
        get<HTMLInputElement>('input[type="text"]').disabled,
      ).toBe(true);
    });

    /* The reopen case: still loading, but the previous entries are in hand, so
       showing a skeleton would flash away perfectly good content. */
    it('shows the existing entries during a reload, not the skeleton', async () => {
      mountLoading([entry], true);
      await nextTick();

      expect(qAll(SKELETON)).toHaveLength(0);
      expect(cards()).toHaveLength(1);
      expect(get<HTMLInputElement>('input[type="text"]').disabled).toBe(false);
    });

    it('shows the empty state once a load finishes with nothing', async () => {
      mountLoading([], false);
      await nextTick();

      expect(qAll(SKELETON)).toHaveLength(0);
      expect(popoverRootEl.textContent).toContain('savedBlocks.empty');
      expect(popoverRootEl.textContent).toContain('savedBlocks.emptyHint');
    });

    it('shows entries once a load finishes with results', async () => {
      mountLoading([entry], false);
      await nextTick();

      expect(qAll(SKELETON)).toHaveLength(0);
      expect(cards()).toHaveLength(1);
    });
  });

  it('defaults the insert position to after the selected canvas block', async () => {
    const canvasBlock = createTitleBlock();
    mountBrowser([savedA], [canvasBlock], canvasBlock.id);
    await nextTick();

    expect(get<HTMLSelectElement>('select').value).toBe(canvasBlock.id);
  });
});
