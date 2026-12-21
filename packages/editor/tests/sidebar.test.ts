// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, nextTick, ref } from 'vue';
import { VueDraggable } from 'vue-draggable-plus';
import Sidebar from '../src/components/Sidebar.vue';
import { mountEditor } from './helpers/mount';
import {
  EDITOR_KEY,
  BLOCK_DEFAULTS_KEY,
  CUSTOM_BLOCK_DEFINITIONS_KEY,
  PALETTE_BLOCKS_KEY,
  CAPABILITIES_KEY,
  COUNTDOWN_PROVIDER_KEY,
} from '../src/keys';

// The scroll itself needs real layout, so the composable is stubbed here and
// asserted on; `tests/useScrollToBlock.test.ts` covers what it does, and the
// e2e covers that the canvas actually moves.
const scrollToBlock = vi.hoisted(() => vi.fn());
vi.mock('../src/composables/useScrollToBlock', () => ({
  useScrollToBlock: () => scrollToBlock,
}));

beforeEach(() => {
  scrollToBlock.mockClear();
});

type Location = {
  targetSectionId?: string;
  columnIndex?: number;
  index: number;
};

function makeEditor(
  options: {
    selectedBlockId?: string | null;
    locations?: Record<string, Location>;
    lockedIds?: string[];
  } = {},
) {
  const locations = { ...options.locations };
  // Records where the block went: the sidebar selects a block only once
  // `findBlockLocation` can see it landed.
  const addBlock = vi.fn((block: { id: string }) => {
    locations[block.id] = { index: 0 };
  });
  const selectBlock = vi.fn();
  const locked = new Set(options.lockedIds ?? []);
  const findBlockLocation = vi.fn(
    (blockId: string) => locations[blockId] ?? null,
  );
  const isBlockLocked = vi.fn((blockId: string) => locked.has(blockId));
  return {
    editor: {
      addBlock,
      selectBlock,
      findBlockLocation,
      isBlockLocked,
      state: { selectedBlockId: options.selectedBlockId ?? null },
    } as any,
    addBlock,
    selectBlock,
    findBlockLocation,
    isBlockLocked,
  };
}

function mountSidebar(
  overrides: Record<symbol, unknown> = {},
  // Focus tests need a document-attached tree: `.focus()` is a no-op on a
  // detached element, so `activeElement` never moves and the rail's
  // `:focus-visible` lookup can't see anything.
  options: { attachTo?: HTMLElement } = {},
) {
  return mountEditor(Sidebar, {
    provides: overrides,
    ...options,
  });
}

describe('Sidebar', () => {
  it('renders a button for every built-in block type in expected order', () => {
    const { editor } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const buttons = wrapper.findAll('button[data-palette-type]');
    const types = buttons.map((b) => b.attributes('data-palette-type'));

    // Countdown has no image URL provider.
    expect(types).toEqual([
      'section',
      'hero',
      'image',
      'title',
      'paragraph',
      'button',
      'divider',
      'video',
      'social',
      'menu',
      'table',
      'spacer',
      'html',
    ]);
  });

  it('collapses the rail on drag-end, even after mouseleave was suppressed mid-drag', async () => {
    // Repro: hover expands the rail; a drag starts (choose); the cursor leaves
    // the rail mid-drag but the collapse is suppressed while dragging; on drop
    // (end) no fresh mouseleave fires because the cursor is out in the canvas.
    // handleDragEnd must collapse the rail itself, or it stays stuck open.
    const { editor } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const rail = wrapper.get('aside.tpl-sidebar-rail');
    const draggable = wrapper.findComponent(VueDraggable);

    await rail.trigger('mouseenter');
    expect(rail.attributes('style')).toContain('width: 200px');

    // Drag begins; leaving the rail mid-drag must NOT collapse it (the
    // getBoundingClientRect-during-collapse ghost bug this guards against).
    draggable.vm.$emit('choose');
    await rail.trigger('mouseleave');
    expect(rail.attributes('style')).toContain('width: 200px');

    // Drop with the pointer outside the rail: it collapses. happy-dom reports
    // `:hover` as false, which is this path — a canvas drop.
    draggable.vm.$emit('end');
    await wrapper.vm.$nextTick();
    expect(rail.attributes('style')).toContain('width: 48px');
  });

  it('keeps the rail open when a drag ends with the pointer still over it', async () => {
    // #818. A press that slips past the fallback tolerance and releases still
    // on the palette starts a drag, and the click is never dispatched.
    // Collapsing the rail under that pointer makes the next press the one
    // that opens it, and the 200ms width animation moves the button between
    // mousedown and mouseup, so that click is lost too. `:hover` is stubbed:
    // happy-dom never reports it, and the ghost has pointer-events: none so
    // the rail is what matches while the pointer is over a palette button.
    const { editor } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const rail = wrapper.get('aside.tpl-sidebar-rail');
    const draggable = wrapper.findComponent(VueDraggable);
    const matches = vi
      .spyOn(rail.element, 'matches')
      .mockImplementation((selector) => selector === ':hover');

    await rail.trigger('mouseenter');
    expect(rail.attributes('style')).toContain('width: 200px');

    draggable.vm.$emit('choose');
    draggable.vm.$emit('start');
    draggable.vm.$emit('end');
    await wrapper.vm.$nextTick();
    expect(rail.attributes('style')).toContain('width: 200px');

    matches.mockRestore();
  });

  it('keeps the rail open on focusout while the pointer is still over it', async () => {
    // #818. Inserting selects the new block and moves focus off the palette
    // button. `@focusout` used to collapse the rail under a pointer that had
    // not left, so the next press was the one that opened it.
    const { editor } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const rail = wrapper.get('aside.tpl-sidebar-rail');
    const matches = vi
      .spyOn(rail.element, 'matches')
      .mockImplementation((selector) => selector === ':hover');

    await rail.trigger('mouseenter');
    expect(rail.attributes('style')).toContain('width: 200px');

    await rail.trigger('focusout');
    expect(rail.attributes('style')).toContain('width: 200px');

    matches.mockRestore();
  });

  it('keeps the rail open when focus moves to another palette button', async () => {
    const { editor } = makeEditor();
    const wrapper = mountSidebar(
      { [EDITOR_KEY]: editor },
      { attachTo: document.body },
    );
    const rail = wrapper.get('aside.tpl-sidebar-rail');
    await rail.trigger('mouseenter');
    const next = wrapper.get('[data-palette-type="paragraph"]').element;

    rail.element.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true, relatedTarget: next }),
    );
    await wrapper.vm.$nextTick();
    expect(rail.attributes('style')).toContain('width: 200px');

    wrapper.unmount();
  });

  it('dispatches a click that clears the fallback swallow when a drag ends over the rail', async () => {
    // Sortable swallows the next click after a fallback drag. A slip that
    // stays on the palette never dispatches one, so the author's next press
    // is the click that gets swallowed. Drag-end fires a click on the
    // document to spend that swallow without inserting.
    const { editor } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const rail = wrapper.get('aside.tpl-sidebar-rail');
    const draggable = wrapper.findComponent(VueDraggable);
    const matches = vi
      .spyOn(rail.element, 'matches')
      .mockImplementation((selector) => selector === ':hover');
    const targets: Array<EventTarget | null> = [];
    const onClick = (event: Event) => {
      targets.push(event.target);
    };
    document.addEventListener('click', onClick, true);

    await rail.trigger('mouseenter');
    draggable.vm.$emit('end');

    document.removeEventListener('click', onClick, true);
    matches.mockRestore();
    expect(targets).toHaveLength(1);
    expect(targets[0]).toBe(document);
    expect(rail.attributes('style')).toContain('width: 200px');
  });

  it('does not latch the drag guard when a click ends with `unchoose` and no `end`', async () => {
    // Sortable dispatches `end` only once a drag actually started; a plain
    // click on a palette entry emits `choose` + `unchoose` and nothing else.
    // Verified against the bundled Sortable in a real browser, where a click
    // logged ["choose", "unchoose"] and a drag logged
    // ["choose", "clone", "start", "unchoose", "end"].
    //
    // With the guard cleared only on `end`, one click pinned the rail open for
    // the rest of the session — every later mouseleave bailed out, and only a
    // completed drag&drop could release it (#568 follow-up).
    const { editor } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const rail = wrapper.get('aside.tpl-sidebar-rail');
    const draggable = wrapper.findComponent(VueDraggable);

    await rail.trigger('mouseenter');
    expect(rail.attributes('style')).toContain('width: 200px');

    draggable.vm.$emit('choose');
    draggable.vm.$emit('unchoose');
    await rail.trigger('mouseleave');
    expect(rail.attributes('style')).toContain('width: 48px');

    // And the guard is genuinely clear, not merely bypassed once: a second
    // hover/click/leave cycle behaves the same.
    await rail.trigger('mouseenter');
    draggable.vm.$emit('choose');
    draggable.vm.$emit('unchoose');
    await rail.trigger('mouseleave');
    expect(rail.attributes('style')).toContain('width: 48px');
  });

  it('ignores the click that follows a real palette drag, then accepts the next one', async () => {
    // #817. The palette button is both the click-to-insert control and the
    // Sortable drag node. A fallback drag moves that node into the canvas,
    // Sortable clears its own click-swallow once the pointer enters the other
    // list, and the click dispatched after mouseup inserts a second block.
    // `start` means a drag actually began. `choose` + `unchoose` is a
    // stationary click and must keep inserting. The suppression has to
    // outlive `end`: that event runs inside mouseup, and the click is
    // dispatched later in the same turn, after microtasks.
    const { editor, addBlock } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const draggable = wrapper.findComponent(VueDraggable);
    const button = wrapper.find('button[data-palette-type="paragraph"]');

    draggable.vm.$emit('choose');
    draggable.vm.$emit('unchoose');
    await button.trigger('click');
    expect(addBlock).toHaveBeenCalledTimes(1);

    draggable.vm.$emit('start');
    await button.trigger('keydown', { key: 'Enter' });
    expect(addBlock).toHaveBeenCalledTimes(2);

    await button.trigger('click');
    expect(addBlock).toHaveBeenCalledTimes(2);

    draggable.vm.$emit('end');
    await nextTick();
    await button.trigger('click');
    expect(addBlock).toHaveBeenCalledTimes(2);

    await new Promise((resolve) => setTimeout(resolve, 0));
    await button.trigger('click');
    expect(addBlock).toHaveBeenCalledTimes(3);
  });

  it('stays expanded on mouseleave while a palette entry holds keyboard focus', async () => {
    // Collapsing to the 48px icon strip while the user is tabbing through the
    // palette hides the label of the entry they have focused. The guard reads
    // `:focus-visible`, so a mouse click — which also leaves the button
    // focused — still collapses on leave; that half is covered in Chromium by
    // `palette-insert-position.spec.ts`, since happy-dom resolves
    // `:focus-visible` as plain `:focus`.
    const { editor } = makeEditor();
    const wrapper = mountSidebar(
      { [EDITOR_KEY]: editor },
      { attachTo: document.body },
    );
    const rail = wrapper.get('aside.tpl-sidebar-rail');

    await rail.trigger('mouseenter');
    const entry = wrapper.get<HTMLButtonElement>(
      '[data-palette-type="divider"]',
    ).element;
    entry.focus();
    await rail.trigger('focusin');
    expect(document.activeElement).toBe(entry);
    expect(rail.attributes('style')).toContain('width: 200px');

    await rail.trigger('mouseleave');
    expect(rail.attributes('style')).toContain('width: 200px');

    // Focus leaving is what collapses it in that case.
    entry.blur();
    await rail.trigger('focusout');
    expect(rail.attributes('style')).toContain('width: 48px');

    wrapper.unmount();
  });

  it('palette list is a scroll region so tall block lists stay reachable on short viewports (#231)', () => {
    // The rail is `overflow-hidden` and anchored top-14..bottom-0, so it has
    // a bounded height. Without an inner scroll region the block-type list is
    // clipped on short viewports and the bottom items become unreachable
    // (issue #231). The palette must therefore scroll vertically while the
    // rail stays a flex column (so the list fills the space the modules
    // trigger leaves and the trigger stays pinned).
    const { editor } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });

    const rail = wrapper.get('aside.tpl-sidebar-rail');
    expect(rail.classes()).toContain('tpl:flex');
    expect(rail.classes()).toContain('tpl:flex-col');

    // The VueDraggable root wraps the palette buttons (v-for in its slot),
    // so a button's parent is the list container that must scroll.
    const list = wrapper.get('button[data-palette-type]').element
      .parentElement as HTMLElement;
    expect(list.className).toContain('tpl:overflow-y-auto');
    expect(list.className).toContain('tpl:flex-1');
    expect(list.className).toContain('tpl:min-h-0');

    // Each palette button must keep its fixed height: in the flex column a
    // shrinkable button would be compressed to fit the bounded list instead
    // of overflowing it, so `overflow-y-auto` would never engage.
    expect(wrapper.get('button[data-palette-type]').classes()).toContain(
      'tpl:shrink-0',
    );
  });

  it('does not offer countdown in the palette', () => {
    const { editor } = makeEditor();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
    });
    const types = wrapper
      .findAll('button[data-palette-type]')
      .map((b) => b.attributes('data-palette-type'));
    expect(types).not.toContain('countdown');
  });

  it('offers countdown with a provider and respects paletteBlocks', () => {
    const { editor } = makeEditor();
    const provider = { imageUrl: () => 'https://example.com/count.gif' };
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [COUNTDOWN_PROVIDER_KEY]: provider,
    });
    expect(wrapper.find('button[data-palette-type="countdown"]').exists()).toBe(true);

    const limited = mountSidebar({
      [EDITOR_KEY]: editor,
      [COUNTDOWN_PROVIDER_KEY]: provider,
      [PALETTE_BLOCKS_KEY]: ['countdown', 'section'],
    });
    expect(limited.findAll('button[data-palette-type]').map((b) =>
      b.attributes('data-palette-type'),
    )).toEqual(['countdown', 'section']);
  });

  it('clicking a palette item creates+inserts a block and selects it', async () => {
    const { editor, addBlock, selectBlock } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const titleButton = wrapper.find('button[data-palette-type="title"]');

    await titleButton.trigger('click');

    expect(addBlock).toHaveBeenCalledOnce();
    const inserted = addBlock.mock.calls[0][0];
    expect(inserted.type).toBe('title');
    expect(inserted.id).toBeTruthy();
    expect(selectBlock).toHaveBeenCalledWith(inserted.id);
  });

  it('inserts a hero-mode section from the Hero shortcut', async () => {
    const { editor, addBlock } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    await wrapper.find('button[data-palette-type="hero"]').trigger('click');
    expect(addBlock).toHaveBeenCalledTimes(1);
    expect(addBlock.mock.calls[0][0]).toMatchObject({
      type: 'section',
      columns: '1',
      hero: { height: 'image', verticalAlign: 'middle' },
    });
  });

  describe('localized placeholder text', () => {
    // The palette is the surface issue #673 was reported against: in a German
    // editor a dragged Button read "Click Here". It must read the provided ref
    // AT INSERT TIME, so a content-language change mid-session still lands.
    it('creates the block from the provided defaults ref', async () => {
      const { editor, addBlock } = makeEditor({ selectedBlockId: null });
      const wrapper = mountSidebar({
        [EDITOR_KEY]: editor,
        [BLOCK_DEFAULTS_KEY]: computed(() => ({
          button: { text: 'Hier klicken' },
        })),
      });

      await wrapper
        .find('button[data-palette-type="button"]')
        .trigger('click');

      const [block] = addBlock.mock.calls[0];
      expect(block.type).toBe('button');
      expect(block.text).toBe('Hier klicken');
    });

    it('picks up a defaults change without remounting', async () => {
      const { editor, addBlock } = makeEditor({ selectedBlockId: null });
      const locale = ref('en');
      const wrapper = mountSidebar({
        [EDITOR_KEY]: editor,
        [BLOCK_DEFAULTS_KEY]: computed(() => ({
          video: { alt: locale.value === 'fr' ? 'Vidéo' : 'Video' },
        })),
      });

      await wrapper.find('button[data-palette-type="video"]').trigger('click');
      expect(addBlock.mock.calls[0][0].alt).toBe('Video');

      locale.value = 'fr';
      await nextTick();
      await wrapper.find('button[data-palette-type="video"]').trigger('click');
      expect(addBlock.mock.calls[1][0].alt).toBe('Vidéo');
    });
  });

  describe('insert position', () => {
    // Issue #568: a palette click always appended, so on a long template the
    // new block landed far below the fold and the canvas never moved — the
    // click read as a no-op. Insertion now follows the selection, the same
    // rule `duplicateBlock` already uses.

    it('appends when nothing is selected', async () => {
      const { editor, addBlock } = makeEditor({ selectedBlockId: null });
      const wrapper = mountSidebar({ [EDITOR_KEY]: editor });

      await wrapper.find('button[data-palette-type="title"]').trigger('click');

      expect(addBlock).toHaveBeenCalledOnce();
      const [, targetSectionId, columnIndex, index] = addBlock.mock.calls[0];
      expect(targetSectionId).toBeUndefined();
      expect(columnIndex).toBeUndefined();
      expect(index).toBeUndefined();
    });

    it('inserts directly below a selected top-level block', async () => {
      const { editor, addBlock } = makeEditor({
        selectedBlockId: 'block-a',
        locations: { 'block-a': { index: 4 } },
      });
      const wrapper = mountSidebar({ [EDITOR_KEY]: editor });

      await wrapper
        .find('button[data-palette-type="divider"]')
        .trigger('click');

      expect(addBlock).toHaveBeenCalledOnce();
      const [, targetSectionId, columnIndex, index] = addBlock.mock.calls[0];
      expect(targetSectionId).toBeUndefined();
      expect(columnIndex).toBeUndefined();
      expect(index).toBe(5);
    });

    it('inserts into the same section column below a nested selection', async () => {
      const { editor, addBlock } = makeEditor({
        selectedBlockId: 'child',
        locations: {
          child: { targetSectionId: 'sec-1', columnIndex: 1, index: 2 },
        },
      });
      const wrapper = mountSidebar({ [EDITOR_KEY]: editor });

      await wrapper
        .find('button[data-palette-type="paragraph"]')
        .trigger('click');

      expect(addBlock).toHaveBeenCalledOnce();
      const [, targetSectionId, columnIndex, index] = addBlock.mock.calls[0];
      expect(targetSectionId).toBe('sec-1');
      expect(columnIndex).toBe(1);
      expect(index).toBe(3);
    });

    it('places a section beside the parent section when the selection is nested', async () => {
      // `addBlock` refuses a section inside a column, so targeting the column
      // would make this click do nothing at all.
      const { editor, addBlock } = makeEditor({
        selectedBlockId: 'child',
        locations: {
          child: { targetSectionId: 'sec-1', columnIndex: 0, index: 2 },
          'sec-1': { index: 6 },
        },
      });
      const wrapper = mountSidebar({ [EDITOR_KEY]: editor });

      await wrapper
        .find('button[data-palette-type="section"]')
        .trigger('click');

      expect(addBlock).toHaveBeenCalledOnce();
      const [, targetSectionId, columnIndex, index] = addBlock.mock.calls[0];
      expect(targetSectionId).toBeUndefined();
      expect(columnIndex).toBeUndefined();
      expect(index).toBe(7);
    });

    it('appends when the parent section is locked by a collaborator', async () => {
      const { editor, addBlock } = makeEditor({
        selectedBlockId: 'child',
        locations: {
          child: { targetSectionId: 'sec-1', columnIndex: 0, index: 2 },
        },
        lockedIds: ['sec-1'],
      });
      const wrapper = mountSidebar({ [EDITOR_KEY]: editor });

      await wrapper.find('button[data-palette-type="image"]').trigger('click');

      expect(addBlock).toHaveBeenCalledOnce();
      const [, targetSectionId, columnIndex, index] = addBlock.mock.calls[0];
      expect(targetSectionId).toBeUndefined();
      expect(columnIndex).toBeUndefined();
      expect(index).toBeUndefined();
    });

    it('applies the resolved position to a keyboard-activated insert too', async () => {
      // The keyboard path is the only way to insert without a pointer, so it
      // must not quietly keep the old append-at-end behaviour.
      const { editor, addBlock } = makeEditor({
        selectedBlockId: 'block-a',
        locations: { 'block-a': { index: 0 } },
      });
      const wrapper = mountSidebar({ [EDITOR_KEY]: editor });

      await wrapper
        .find('button[data-palette-type="title"]')
        .trigger('keydown', { key: 'Enter' });

      expect(addBlock).toHaveBeenCalledOnce();
      expect(addBlock.mock.calls[0][3]).toBe(1);
    });

    it('scrolls the inserted block into view', async () => {
      // Selecting the block is not enough to be visible: it can land far below
      // the fold with the canvas unmoved, which is the reported symptom.
      const { editor, addBlock } = makeEditor({ selectedBlockId: null });
      const wrapper = mountSidebar({ [EDITOR_KEY]: editor });

      await wrapper.find('button[data-palette-type="title"]').trigger('click');

      expect(scrollToBlock).toHaveBeenCalledOnce();
      expect(scrollToBlock).toHaveBeenCalledWith(addBlock.mock.calls[0][0].id);
    });

    it('does not scroll when there is no editor to insert into', async () => {
      const wrapper = mountSidebar({ [EDITOR_KEY]: null });

      await wrapper.find('button[data-palette-type="title"]').trigger('click');

      expect(scrollToBlock).not.toHaveBeenCalled();
    });
  });

  it('Enter key on a palette item inserts the block (keyboard accessibility)', async () => {
    const { editor, addBlock } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const imageButton = wrapper.find('button[data-palette-type="image"]');

    await imageButton.trigger('keydown', { key: 'Enter' });

    expect(addBlock).toHaveBeenCalledOnce();
    expect(addBlock.mock.calls[0][0].type).toBe('image');
  });

  it('Space key on a palette item inserts the block', async () => {
    const { editor, addBlock } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const paragraphButton = wrapper.find('button[data-palette-type="paragraph"]');

    await paragraphButton.trigger('keydown', { key: ' ' });

    expect(addBlock).toHaveBeenCalledOnce();
    expect(addBlock.mock.calls[0][0].type).toBe('paragraph');
  });

  it('non-activation keys do not insert blocks', async () => {
    const { editor, addBlock } = makeEditor();
    const wrapper = mountSidebar({ [EDITOR_KEY]: editor });
    const button = wrapper.find('button[data-palette-type="title"]');

    await button.trigger('keydown', { key: 'Tab' });
    await button.trigger('keydown', { key: 'a' });

    expect(addBlock).not.toHaveBeenCalled();
  });

  it('renders custom block buttons when customBlockDefinitions is provided', () => {
    const { editor } = makeEditor();
    const customDef = {
      type: 'callout',
      name: 'Callout',
      icon: 'Bell',
      fields: [],
      template: '',
    } as any;

    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [CUSTOM_BLOCK_DEFINITIONS_KEY]: [customDef],
    });

    expect(
      wrapper.find('button[data-palette-type="custom:callout"]').exists(),
    ).toBe(true);
  });

  it('every palette button declares the block type it inserts as data-drag-type', () => {
    // Section columns read this to refuse a section (#292, #1527).
    const { editor } = makeEditor();
    const customDef = {
      type: 'callout',
      name: 'Callout',
      icon: 'Bell',
      fields: [],
      template: '',
    } as any;

    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [CUSTOM_BLOCK_DEFINITIONS_KEY]: [customDef],
    });
    const dragTypes = Object.fromEntries(
      wrapper
        .findAll('button[data-palette-type]')
        .map((b) => [
          b.attributes('data-palette-type'),
          b.attributes('data-drag-type'),
        ]),
    );

    expect(dragTypes['section']).toBe('section');
    expect(dragTypes['hero']).toBe('section');
    expect(dragTypes['paragraph']).toBe('paragraph');
    expect(dragTypes['custom:callout']).toBe('custom');
    expect(Object.values(dragTypes).every((type) => Boolean(type))).toBe(true);
  });

  it('clicking a custom block creates a custom block via createCustomBlock', async () => {
    const { editor, addBlock } = makeEditor();
    const customDef = {
      type: 'callout',
      name: 'Callout',
      icon: 'Bell',
      fields: [{ type: 'text', key: 'message', label: 'Msg', default: 'Hi' }],
      template: '',
    } as any;

    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [CUSTOM_BLOCK_DEFINITIONS_KEY]: [customDef],
    });

    await wrapper.find('button[data-palette-type="custom:callout"]').trigger('click');

    expect(addBlock).toHaveBeenCalledOnce();
    const inserted = addBlock.mock.calls[0][0];
    expect(inserted.type).toBe('custom');
    expect(inserted.customType).toBe('callout');
    expect(inserted.fieldValues).toEqual({ message: 'Hi' });
  });

  it('insert is a no-op when no editor provider is present', async () => {
    const wrapper = mountSidebar({ [EDITOR_KEY]: null });
    const btn = wrapper.find('button[data-palette-type="title"]');
    await btn.trigger('click');
    // no throw
    expect(btn.exists()).toBe(true);
  });

  it('shows the saved blocks browser button when the capability is available with count > 0', async () => {
    const { editor } = makeEditor();
    const openBrowser = vi.fn();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [CAPABILITIES_KEY]: {
        savedBlocks: {
          count: { value: 3 },
          isAvailable: { value: true },
          openBrowser,
          openSaveDialog: vi.fn(),
        },
      } as any,
    });

    const btn = wrapper.find(
      'button[aria-label="sidebarNav.browseSavedBlocks"]',
    );
    expect(btn.exists()).toBe(true);

    await btn.trigger('click');
    expect(openBrowser).toHaveBeenCalledTimes(1);
  });

  /* Inverted deliberately: this used to require `count > 0`. Gating on the
     loaded count meant the entry only appeared once the consumer's `list()`
     resolved — a slow endpoint shifted the rail mid-session, and an empty
     library hid the feature so a user could never discover it or learn the
     save flow. The list is now fetched when the browser opens, so availability
     is the whole gate and an empty library opens to the empty state. */
  it('shows the saved blocks browser even when nothing is loaded yet', () => {
    const { editor } = makeEditor();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [CAPABILITIES_KEY]: {
        savedBlocks: {
          count: { value: 0 },
          isAvailable: { value: true },
          openBrowser: vi.fn(),
          openSaveDialog: vi.fn(),
        },
      } as any,
    });

    expect(
      wrapper
        .find('button[aria-label="sidebarNav.browseSavedBlocks"]')
        .exists(),
    ).toBe(true);
  });

  it('renders no count badge — it would pop in when the list lands', () => {
    const { editor } = makeEditor();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [CAPABILITIES_KEY]: {
        savedBlocks: {
          count: { value: 7 },
          isAvailable: { value: true },
          openBrowser: vi.fn(),
          openSaveDialog: vi.fn(),
        },
      } as any,
    });

    const btn = wrapper.find(
      'button[aria-label="sidebarNav.browseSavedBlocks"]',
    );
    expect(btn.exists()).toBe(true);
    // The count is still on the capability, just not rendered here.
    expect(btn.text()).not.toContain('7');
  });

  // Guards the dead-button class of bug: an unavailable capability renders nothing
  // even when the list happens to be non-empty.
  it('does NOT show the saved blocks browser when the feature is unavailable', () => {
    const { editor } = makeEditor();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [CAPABILITIES_KEY]: {
        savedBlocks: {
          count: { value: 3 },
          isAvailable: { value: false },
          openBrowser: vi.fn(),
          openSaveDialog: vi.fn(),
        },
      } as any,
    });

    expect(
      wrapper
        .find('button[aria-label="sidebarNav.browseSavedBlocks"]')
        .exists(),
    ).toBe(false);
  });

  it('does NOT show the saved blocks browser when no capability is provided', () => {
    const { editor } = makeEditor();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [CAPABILITIES_KEY]: {} as any,
    });

    expect(
      wrapper
        .find('button[aria-label="sidebarNav.browseSavedBlocks"]')
        .exists(),
    ).toBe(false);
  });
});

describe('Sidebar — blocks (palette allowlist + order)', () => {
  function paletteTypes(wrapper: ReturnType<typeof mountSidebar>): (string | undefined)[] {
    return wrapper
      .findAll('button[data-palette-type]')
      .map((b) => b.attributes('data-palette-type'));
  }

  it('restricts the palette to the listed types, in the given order', () => {
    const { editor } = makeEditor();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [PALETTE_BLOCKS_KEY]: ['button', 'section', 'image'],
    });
    expect(paletteTypes(wrapper)).toEqual(['button', 'section', 'image']);
  });

  it('accepts "hero" in paletteBlocks', () => {
    const { editor } = makeEditor();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [PALETTE_BLOCKS_KEY]: ['hero', 'section'],
    });
    expect(paletteTypes(wrapper)).toEqual(['hero', 'section']);
  });

  it('treats an empty blocks array as the full default palette', () => {
    const { editor } = makeEditor();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [PALETTE_BLOCKS_KEY]: [],
    });
    expect(paletteTypes(wrapper)).toEqual([
      'section',
      'hero',
      'image',
      'title',
      'paragraph',
      'button',
      'divider',
      'video',
      'social',
      'menu',
      'table',
      'spacer',
      'html',
    ]);
  });

  it('interleaves a custom block among built-ins via the custom: prefix', () => {
    const { editor } = makeEditor();
    const customDef = {
      type: 'qrcode',
      name: 'QR Code',
      icon: 'QrCode',
      fields: [],
      template: '',
    } as any;
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [CUSTOM_BLOCK_DEFINITIONS_KEY]: [customDef],
      [PALETTE_BLOCKS_KEY]: ['section', 'custom:qrcode', 'button'],
    });
    expect(paletteTypes(wrapper)).toEqual(['section', 'custom:qrcode', 'button']);
  });

  it('warns once and skips an unknown blocks entry', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { editor } = makeEditor();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [PALETTE_BLOCKS_KEY]: ['section', 'nope', 'image'],
    });

    expect(paletteTypes(wrapper)).toEqual(['section', 'image']);

    const nopeWarns = warnSpy.mock.calls.filter((c) =>
      String(c[1]).includes('"nope"'),
    );
    expect(nopeWarns).toHaveLength(1);
    expect(nopeWarns[0][0]).toBe('[Templatical]');
    warnSpy.mockRestore();
  });

  it('skips and warns countdown when listed without an image URL provider', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { editor } = makeEditor();
    const wrapper = mountSidebar({
      [EDITOR_KEY]: editor,
      [PALETTE_BLOCKS_KEY]: ['section', 'countdown'],
    });

    expect(paletteTypes(wrapper)).toEqual(['section']);
    expect(
      warnSpy.mock.calls.some((c) => String(c[1]).includes('"countdown"')),
    ).toBe(true);
    warnSpy.mockRestore();
  });

});
