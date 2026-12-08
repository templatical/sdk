// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { ref, shallowRef } from 'vue';
import type { Editor } from '@tiptap/core';
import TableCellEditor from '../src/components/blocks/TableCellEditor.vue';
import en from '../src/i18n/locales/en';
import { EDITOR_KEY, MERGE_TAGS_KEY, TRANSLATIONS_KEY } from '../src/keys';
import { mountEditor } from './helpers/mount';

/**
 * The cell editor through real TipTap: a cell is inline content with no
 * paragraph, Enter is a line break, and Tab, Shift+Tab and Escape leave the
 * cell. Nothing from TipTap is mocked.
 */

let wrapper: VueWrapper<any> | null = null;

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = '';
});

async function mountCell(content: string, tags = [{ label: 'First Name', value: '{{first_name}}' }]) {
  const stored = ref(content);
  const writes: string[] = [];
  const write = (html: string) => {
    writes.push(html);
    stored.value = html;
  };
  wrapper = mountEditor(TableCellEditor, {
    props: {
      content,
      toolbarPosition: { top: 0, left: 0 },
      write,
    },
    attachTo: document.body,
    provides: {
      [EDITOR_KEY]: { updateBlock: vi.fn() },
      [TRANSLATIONS_KEY]: en,
      [MERGE_TAGS_KEY]: shallowRef(tags),
    },
    global: { stubs: { ParagraphToolbar: true, RichTextLinkDialog: true } },
  });

  // Extensions load through dynamic imports; the first mount in a file pays
  // for cold module loads.
  const editor = await vi.waitFor(
    () => {
      const dom = wrapper!.find('.ProseMirror');
      const instance = dom.exists()
        ? (dom.element as Element & { editor?: Editor }).editor
        : undefined;
      if (!instance) throw new Error('TipTap editor not constructed yet');
      return instance;
    },
    { timeout: 15_000 },
  );
  return { editor, writes, stored };
}

function typeText(editor: Editor, text: string): void {
  const { view } = editor;
  const { from, to } = view.state.selection;
  const handled = view.someProp('handleTextInput', (f) =>
    f(view, from, to, text, () => view.state.tr.insertText(text, from, to)),
  );
  if (!handled) view.dispatch(view.state.tr.insertText(text, from, to));
}

function pressKey(editor: Editor, key: string, shiftKey = false): boolean {
  const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true });
  return (
    editor.view.someProp('handleKeyDown', (f) => f(editor.view, event)) ??
    false
  );
}

describe('TableCellEditor', () => {
  it('reads and writes inline HTML with no paragraph', async () => {
    const { editor, writes } = await mountCell(
      '<strong>Weight</strong> a &amp; b',
    );
    expect(editor.getHTML()).toBe('<strong>Weight</strong> a &amp; b');

    editor.commands.focus('end');
    typeText(editor, '!');
    await flushPromises();

    expect(writes.at(-1)).toBe('<strong>Weight</strong> a &amp; b!');
  });

  it('turns block markup into inline content', async () => {
    const { editor } = await mountCell('<p>One</p><p>Two</p>');
    expect(editor.getHTML()).not.toContain('<p>');
    expect(editor.state.doc.textContent).toBe('OneTwo');
  });

  it('writes an empty cell as an empty string', async () => {
    const { editor, writes } = await mountCell('x');
    editor.commands.clearContent(true);
    await flushPromises();
    expect(writes.at(-1)).toBe('');
  });

  it('inserts a line break on Enter', async () => {
    const { editor, writes } = await mountCell('One');
    editor.commands.focus('end');
    expect(pressKey(editor, 'Enter')).toBe(true);
    typeText(editor, 'Two');
    await flushPromises();
    expect(writes.at(-1)).toBe('One<br>Two');
  });

  it('moves to the next cell on Tab and the previous on Shift+Tab', async () => {
    const { editor } = await mountCell('x');
    expect(pressKey(editor, 'Tab')).toBe(true);
    expect(pressKey(editor, 'Tab', true)).toBe(true);
    expect(wrapper!.emitted('move')).toEqual([[1], [-1]]);
  });

  it('finishes on Escape', async () => {
    const { editor } = await mountCell('x');
    expect(pressKey(editor, 'Escape')).toBe(true);
    expect(wrapper!.emitted('done')).toEqual([[]]);
  });

  it('selects the whole cell on Mod-a', async () => {
    const { editor } = await mountCell('One <em>two</em>');
    editor.commands.focus('start');
    // `Mod` is Ctrl or Cmd depending on the platform the DOM reports.
    const handled = [{ ctrlKey: true }, { metaKey: true }].some((mod) =>
      editor.view.someProp('handleKeyDown', (f) =>
        f(editor.view, new KeyboardEvent('keydown', { key: 'a', ...mod })),
      ),
    );
    expect(handled).toBe(true);
    const { from, to } = editor.state.selection;
    expect(editor.state.doc.textBetween(from, to)).toBe('One two');
  });

  it.each([
    ['registers', [{ label: 'First Name', value: '{{first_name}}' }], true],
    ['registers no', [], false],
  ])('%s merge-tag suggestion for the configured tags', async (_name, tags, expected) => {
    const { editor } = await mountCell('x', tags);
    expect(
      editor.extensionManager.extensions.some(
        (extension) => extension.name === 'mergeTagSuggestion',
      ),
    ).toBe(expected);
  });

  it('finishes on a click outside the cell', async () => {
    await mountCell('x');
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(wrapper!.emitted('done')).toEqual([[]]);
  });

  it('keeps the link dialog fields in sync', async () => {
    await mountCell('x');
    const dialog = wrapper!.findComponent({ name: 'RichTextLinkDialog' });
    dialog.vm.$emit('update:linkUrl', 'https://example.com');
    dialog.vm.$emit('update:linkColor', '#ff0000');
    dialog.vm.$emit('update:dialogRef', null);
    await flushPromises();
    expect(dialog.props('linkUrl')).toBe('https://example.com');
    expect(dialog.props('linkColor')).toBe('#ff0000');
  });

  it('keeps line breaks in pasted plain text', async () => {
    const { editor, writes } = await mountCell('A');
    editor.commands.focus('end');
    const event = {
      clipboardData: {
        types: ['text/plain'],
        getData: (type: string) => (type === 'text/plain' ? 'One\r\nTwo\n\nThree' : ''),
      },
    } as unknown as ClipboardEvent;
    const handled = editor.view.someProp('handlePaste', (f) =>
      f(editor.view, event, editor.state.doc.slice(0, 0)),
    );
    await flushPromises();
    expect(handled).toBe(true);
    expect(writes.at(-1)).toBe('AOne<br>Two<br><br>Three');
  });

  it.each([
    ['single-line text', { types: ['text/plain'], text: 'One' }],
    ['HTML', { types: ['text/html', 'text/plain'], text: 'One\nTwo' }],
  ])('leaves a paste of %s to the default handling', async (_name, data) => {
    const { editor } = await mountCell('A');
    const event = {
      clipboardData: { types: data.types, getData: () => data.text },
    } as unknown as ClipboardEvent;
    expect(
      editor.view.someProp('handlePaste', (f) =>
        f(editor.view, event, editor.state.doc.slice(0, 0)),
      ),
    ).toBeFalsy();
  });

  it('gives pasted lines the formatting at the caret', async () => {
    const { editor, writes } = await mountCell('<strong>AB</strong>');
    editor.commands.setTextSelection(1);
    const event = {
      clipboardData: {
        types: ['text/plain'],
        getData: (type: string) => (type === 'text/plain' ? 'x\ny' : ''),
      },
    } as unknown as ClipboardEvent;
    editor.view.someProp('handlePaste', (f) =>
      f(editor.view, event, editor.state.doc.slice(0, 0)),
    );
    await flushPromises();
    expect(writes.at(-1)).toBe('<strong>Ax<br>yB</strong>');
  });

  it('brings pasted HTML to what a cell holds', async () => {
    const { editor } = await mountCell('A');
    expect(
      editor.view.someProp('transformPastedHTML', (f) =>
        f('<p>One</p><p><b>Two</b></p>', editor.view),
      ),
    ).toBe('One<br><b>Two</b>');
  });

  it('turns a typed merge tag into a chip in the stored cell', async () => {
    const { editor, writes } = await mountCell('Hi {{first_name}');
    editor.commands.focus('end');
    typeText(editor, '}');
    await flushPromises();

    const host = document.createElement('div');
    host.innerHTML = writes.at(-1)!;
    const tags = host.querySelectorAll('span[data-merge-tag]');
    expect(tags).toHaveLength(1);
    expect(tags[0].getAttribute('data-merge-tag')).toBe('{{first_name}}');
    expect(host.textContent?.startsWith('Hi ')).toBe(true);
  });
});
