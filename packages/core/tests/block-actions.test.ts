import { describe, expect, it, vi } from 'vitest';
import {
    createButtonBlock,
    createDefaultTemplateContent,
    createMenuBlock,
    createParagraphBlock,
    createSectionBlock,
    createSocialBlock,
    createTableBlock,
    createTitleBlock,
    type BlockDefaults,
    type MenuBlock,
    type SocialBlock,
    type TableBlock,
} from '@templatical/types';
import { ref } from '@vue/reactivity';
import { useBlockActions, useEditor } from '../src';

function createMockOptions() {
    return {
        addBlock: vi.fn(() => true),
        deleteBlock: vi.fn(),
        updateBlock: vi.fn(),
        selectBlock: vi.fn(),
    };
}

describe('useBlockActions', () => {
    it('creates and adds a block by type', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);

        const block = actions.createAndAddBlock('paragraph');
        expect(block.type).toBe('paragraph');
        expect(opts.addBlock).toHaveBeenCalledWith(block, undefined);
        expect(opts.selectBlock).toHaveBeenCalledWith(block.id);
    });

    it('creates block in a specific section column', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);

        actions.createAndAddBlock('image', { parent: { sectionId: 'section-1', column: 1 } });
        expect(opts.addBlock).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'image' }),
            { parent: { sectionId: 'section-1', column: 1 } },
        );
    });

    it('duplicates a block with new ID', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);
        const original = createParagraphBlock({ content: '<p>Test</p>' });

        const cloned = actions.duplicateBlock(original);
        expect(cloned.id).not.toBe(original.id);
        expect(cloned.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
        expect(cloned.type).toBe('paragraph');
        expect(opts.addBlock).toHaveBeenCalledWith(cloned);
        expect(opts.selectBlock).toHaveBeenCalledWith(cloned.id);
    });

    it('duplicates section with new child IDs', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);
        const child = createParagraphBlock();
        const section = createSectionBlock({ children: [[child]] });

        const cloned = actions.duplicateBlock(section);
        if (cloned.type === 'section') {
            expect(cloned.children[0][0].id).not.toBe(child.id);
            expect(cloned.children[0][0].id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
        }
    });

    it('deletes a block', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);

        actions.deleteBlock('block-1');
        expect(opts.deleteBlock).toHaveBeenCalledWith('block-1');
    });

    it('updates a single block property', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);

        actions.updateBlockProperty('block-1', 'type', 'paragraph');
        expect(opts.updateBlock).toHaveBeenCalledWith('block-1', { type: 'paragraph' });
    });

    it('duplicates section with empty columns preserving structure', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);
        const section = createSectionBlock({ children: [[], []] });

        const cloned = actions.duplicateBlock(section);
        expect(cloned.id).not.toBe(section.id);
        expect(cloned.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
        expect(cloned.type).toBe('section');
        if (cloned.type === 'section') {
            expect(cloned.children).toHaveLength(2);
            expect(cloned.children[0]).toEqual([]);
            expect(cloned.children[1]).toEqual([]);
        }
        expect(opts.addBlock).toHaveBeenCalledWith(cloned);
        expect(opts.selectBlock).toHaveBeenCalledWith(cloned.id);
    });

    it('duplicates section ensuring all child block IDs are unique', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);
        const child1 = createParagraphBlock({ content: '<p>A</p>' });
        const child2 = createParagraphBlock({ content: '<p>B</p>' });
        const child3 = createParagraphBlock({ content: '<p>C</p>' });
        const section = createSectionBlock({ children: [[child1, child2], [child3]] });

        const cloned = actions.duplicateBlock(section);
        expect(cloned.type).toBe('section');
        if (cloned.type === 'section' && section.type === 'section') {
            // Collect all original IDs
            const originalIds = new Set([
                section.id,
                child1.id,
                child2.id,
                child3.id,
            ]);
            // Collect all cloned IDs
            const clonedIds = [cloned.id];
            for (const col of cloned.children) {
                for (const block of col) {
                    clonedIds.push(block.id);
                }
            }
            // No cloned ID should match any original ID
            for (const id of clonedIds) {
                expect(originalIds.has(id)).toBe(false);
            }
            // All cloned IDs should be unique among themselves
            expect(new Set(clonedIds).size).toBe(clonedIds.length);
        }
    });

    it('duplicates a non-section block (simple block) with new ID', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);
        const original = createParagraphBlock({ content: '<p>Simple</p>' });

        const cloned = actions.duplicateBlock(original);
        expect(cloned.id).not.toBe(original.id);
        expect(cloned.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
        expect(cloned.type).toBe('paragraph');
        if (cloned.type === 'paragraph' && original.type === 'paragraph') {
            expect(cloned.content).toBe(original.content);
        }
        expect(opts.addBlock).toHaveBeenCalledWith(cloned);
        expect(opts.selectBlock).toHaveBeenCalledWith(cloned.id);
    });

    it('duplicateBlock does not modify the original block', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);
        const original = createParagraphBlock({ content: '<p>Original</p>' });
        const originalId = original.id;

        actions.duplicateBlock(original);
        expect(original.id).toBe(originalId);
    });

    it('duplicates table block with unique row and cell IDs', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);
        const original = createTableBlock();
        const sourceRowIds = original.rows.map((r) => r.id);
        const sourceCellIds = original.rows.flatMap((r) => r.cells.map((c) => c.id));

        const cloned = actions.duplicateBlock(original) as TableBlock;
        expect(cloned.type).toBe('table');

        const clonedRowIds = cloned.rows.map((r) => r.id);
        const clonedCellIds = cloned.rows.flatMap((r) => r.cells.map((c) => c.id));

        for (const id of clonedRowIds) {
            expect(sourceRowIds).not.toContain(id);
        }
        for (const id of clonedCellIds) {
            expect(sourceCellIds).not.toContain(id);
        }
        // Cloned IDs unique among themselves
        expect(new Set(clonedRowIds).size).toBe(clonedRowIds.length);
        expect(new Set(clonedCellIds).size).toBe(clonedCellIds.length);
        // Cell content preserved
        expect(cloned.rows[0].cells[0].content).toBe(original.rows[0].cells[0].content);
    });

    it('duplicates social icons block with unique icon IDs', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);
        const original = createSocialBlock({
            icons: [
                { id: 'icon-1', platform: 'twitter', url: 'https://twitter.com/x' },
                { id: 'icon-2', platform: 'facebook', url: 'https://facebook.com/x' },
            ],
        });

        const cloned = actions.duplicateBlock(original) as SocialBlock;
        expect(cloned.type).toBe('social');
        expect(cloned.icons).toHaveLength(2);

        expect(cloned.icons[0].id).not.toBe('icon-1');
        expect(cloned.icons[1].id).not.toBe('icon-2');
        expect(cloned.icons[0].id).not.toBe(cloned.icons[1].id);
        // Non-id fields preserved
        expect(cloned.icons[0].platform).toBe('twitter');
        expect(cloned.icons[1].url).toBe('https://facebook.com/x');
    });

    it('duplicates menu block with unique item IDs', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);
        const original = createMenuBlock({
            items: [
                { id: 'item-1', label: 'Home', url: 'https://example.com' },
                { id: 'item-2', label: 'About', url: 'https://example.com/about' },
            ],
        });

        const cloned = actions.duplicateBlock(original) as MenuBlock;
        expect(cloned.type).toBe('menu');
        expect(cloned.items).toHaveLength(2);

        expect(cloned.items[0].id).not.toBe('item-1');
        expect(cloned.items[1].id).not.toBe('item-2');
        expect(cloned.items[0].id).not.toBe(cloned.items[1].id);
        expect(cloned.items[0].label).toBe('Home');
        expect(cloned.items[1].label).toBe('About');
    });
});

describe('useBlockActions duplicate inserts after source', () => {
    it('places created and duplicated blocks where the placement object says', () => {
        const content = createDefaultTemplateContent();
        const original = createParagraphBlock({ id: 'source' });
        const section = createSectionBlock({ id: 'target', children: [[]] });
        content.blocks = [original, section];
        const editor = useEditor({ content });
        const actions = useBlockActions({
            addBlock: editor.addBlock,
            deleteBlock: editor.deleteBlock,
            updateBlock: editor.updateBlock,
            selectBlock: editor.selectBlock,
            findBlockLocation: editor.findBlockLocation,
        });

        const column = { sectionId: section.id, column: 0 };
        const created = actions.createAndAddBlock('image', { parent: column });
        const nestedCopy = actions.duplicateBlock(original, { parent: column, index: 0 });
        const rootCopy = actions.duplicateBlock(original, { index: 0 });

        expect(editor.findBlockLocation(nestedCopy.id)).toEqual({ parent: column, index: 0 });
        expect(editor.findBlockLocation(created.id)).toEqual({ parent: column, index: 1 });
        expect(editor.findBlockLocation(rootCopy.id)).toEqual({ parent: null, index: 0 });
        expect(editor.content.value.blocks.map((b) => b.id)).toEqual([rootCopy.id, 'source', 'target']);
    });

    it('does not select a created block that addBlock refused', () => {
        const content = createDefaultTemplateContent();
        const kept = createParagraphBlock({ id: 'kept' });
        const locked = createSectionBlock({ id: 'locked', children: [[]] });
        content.blocks = [kept, locked];
        const editor = useEditor({ content, lockedBlocks: ref(new Map([['locked', 'peer']])) });
        editor.selectBlock('kept');
        const actions = useBlockActions({
            addBlock: editor.addBlock,
            deleteBlock: editor.deleteBlock,
            updateBlock: editor.updateBlock,
            selectBlock: editor.selectBlock,
            findBlockLocation: editor.findBlockLocation,
        });

        const intoLocked = actions.createAndAddBlock('paragraph', { parent: { sectionId: 'locked', column: 0 } });
        const intoMissing = actions.createAndAddBlock('paragraph', { parent: { sectionId: 'missing', column: 0 } });

        expect(editor.findBlockLocation(intoLocked.id)).toBeNull();
        expect(editor.findBlockLocation(intoMissing.id)).toBeNull();
        expect(editor.state.selectedBlockId).toBe('kept');
        expect(editor.content.value.blocks.map((b) => b.id)).toEqual(['kept', 'locked']);

        const inserted = actions.createAndAddBlock('paragraph');
        expect(editor.state.selectedBlockId).toBe(inserted.id);
    });

    it('keeps the previous selection when addBlock refuses, without findBlockLocation', () => {
        const content = createDefaultTemplateContent();
        const kept = createParagraphBlock({ id: 'kept' });
        const locked = createSectionBlock({ id: 'locked', children: [[]] });
        content.blocks = [kept, locked];
        const editor = useEditor({ content, lockedBlocks: ref(new Map([['locked', 'peer']])) });
        editor.selectBlock('kept');
        // The docs' minimal wiring: no findBlockLocation.
        const actions = useBlockActions({
            addBlock: editor.addBlock,
            deleteBlock: editor.deleteBlock,
            updateBlock: editor.updateBlock,
            selectBlock: editor.selectBlock,
        });

        const refused = actions.createAndAddBlock('paragraph', { parent: { sectionId: 'locked', column: 0 } });
        expect(editor.findBlockLocation(refused.id)).toBeNull();
        expect(editor.state.selectedBlockId).toBe('kept');

        const landed = actions.createAndAddBlock('paragraph');
        expect(editor.state.selectedBlockId).toBe(landed.id);
    });

    it('does not select a duplicate a guard-less addBlock wrapper refused', () => {
        const content = createDefaultTemplateContent();
        const source = createParagraphBlock({ id: 'source' });
        const locked = createSectionBlock({ id: 'locked', children: [[]] });
        content.blocks = [source, locked];
        const editor = useEditor({ content, lockedBlocks: ref(new Map([['locked', 'peer']])) });
        editor.selectBlock('source');
        // A wrapper carries no guard metadata, so the pre-check passes and only
        // addBlock's own return value reports the refusal.
        const actions = useBlockActions({
            addBlock: (block, placement) => editor.addBlock(block, placement),
            deleteBlock: editor.deleteBlock,
            updateBlock: editor.updateBlock,
            selectBlock: editor.selectBlock,
        });

        const refused = actions.duplicateBlock(source, { parent: { sectionId: 'locked', column: 0 } });
        expect(editor.findBlockLocation(refused.id)).toBeNull();
        expect(editor.state.selectedBlockId).toBe('source');

        const landed = actions.duplicateBlock(source, {});
        expect(editor.state.selectedBlockId).toBe(landed.id);
    });

    it('refuses a duplicate placed in a column that is out of range or locked', () => {
        const content = createDefaultTemplateContent();
        const original = createParagraphBlock({ id: 'source' });
        const open = createSectionBlock({ id: 'open', children: [[]] });
        const locked = createSectionBlock({ id: 'locked', children: [[]] });
        content.blocks = [original, open, locked];
        const editor = useEditor({ content, lockedBlocks: ref(new Map([['locked', 'peer']])) });
        const actions = useBlockActions({
            addBlock: editor.addBlock,
            deleteBlock: editor.deleteBlock,
            updateBlock: editor.updateBlock,
            selectBlock: editor.selectBlock,
            findBlockLocation: editor.findBlockLocation,
        });

        const outOfRange = actions.duplicateBlock(original, { parent: { sectionId: 'open', column: 3 } });
        const intoLocked = actions.duplicateBlock(original, { parent: { sectionId: 'locked', column: 0 } });

        expect(editor.findBlockLocation(outOfRange.id)).toBeNull();
        expect(editor.findBlockLocation(intoLocked.id)).toBeNull();
        expect(editor.state.selectedBlockId).toBeNull();
        expect(editor.content.value.blocks.map((b) => b.id)).toEqual(['source', 'open', 'locked']);
    });

    it('inserts clone at sourceIndex + 1 in the canvas root', () => {
        const original = createParagraphBlock({ content: '<p>Mid</p>' });
        const opts = {
            ...createMockOptions(),
            findBlockLocation: vi.fn(() => ({
                parent: null,
                index: 2,
            })),
        };
        const actions = useBlockActions(opts);

        const cloned = actions.duplicateBlock(original);
        expect(opts.findBlockLocation).toHaveBeenCalledWith(original.id);
        expect(opts.addBlock).toHaveBeenCalledWith(cloned, { parent: undefined, index: 3 });
    });

    it('inserts clone at sourceIndex + 1 inside the source section column', () => {
        const child = createParagraphBlock({ content: '<p>Child</p>' });
        const opts = {
            ...createMockOptions(),
            findBlockLocation: vi.fn(() => ({
                parent: { sectionId: 'section-42', column: 1 },
                index: 0,
            })),
        };
        const actions = useBlockActions(opts);

        const cloned = actions.duplicateBlock(child);
        expect(opts.addBlock).toHaveBeenCalledWith(cloned, { parent: { sectionId: 'section-42', column: 1 }, index: 1 });
    });

    it('an explicit placement overrides the source-location lookup', () => {
        const original = createParagraphBlock();
        const opts = {
            ...createMockOptions(),
            findBlockLocation: vi.fn(() => ({
                parent: { sectionId: 'section-A', column: 0 },
                index: 5,
            })),
        };
        const actions = useBlockActions(opts);

        const placement = { parent: { sectionId: 'section-B', column: 2 }, index: 1 };
        const cloned = actions.duplicateBlock(original, placement);
        expect(opts.findBlockLocation).not.toHaveBeenCalled();
        expect(opts.addBlock).toHaveBeenCalledWith(cloned, placement);
    });

    it('honours an empty placement as "append at the top level"', () => {
        const child = createParagraphBlock();
        const opts = {
            ...createMockOptions(),
            findBlockLocation: vi.fn(() => ({
                parent: { sectionId: 'section-A', column: 0 },
                index: 0,
            })),
        };
        const actions = useBlockActions(opts);

        const cloned = actions.duplicateBlock(child, {});
        expect(opts.findBlockLocation).not.toHaveBeenCalled();
        expect(opts.addBlock).toHaveBeenCalledWith(cloned, {});
    });

    it('end-to-end with real editor: an empty placement appends a section child at the top level', () => {
        const content = createDefaultTemplateContent();
        const childA = createParagraphBlock({ id: 'a' });
        const childB = createParagraphBlock({ id: 'b' });
        const section = createSectionBlock({ id: 'sec', children: [[childA, childB]] });
        const after = createParagraphBlock({ id: 'after' });
        content.blocks = [section, after];
        const editor = useEditor({ content });
        const actions = useBlockActions({
            addBlock: editor.addBlock,
            deleteBlock: editor.deleteBlock,
            updateBlock: editor.updateBlock,
            selectBlock: editor.selectBlock,
            findBlockLocation: editor.findBlockLocation,
        });

        const fromEmpty = actions.duplicateBlock(childA, {});
        expect(editor.findBlockLocation(fromEmpty.id)).toEqual({ parent: null, index: 2 });
        expect(editor.content.value.blocks.map((b) => b.id)).toEqual(['sec', 'after', fromEmpty.id]);
        expect(editor.state.selectedBlockId).toBe(fromEmpty.id);

        const omitted = actions.duplicateBlock(childA);
        expect(editor.findBlockLocation(omitted.id)).toEqual({
            parent: { sectionId: 'sec', column: 0 },
            index: 1,
        });
        const sec = editor.content.value.blocks[0];
        expect(sec.type === 'section' && sec.children[0].map((b) => b.id)).toEqual(['a', omitted.id, 'b']);
    });

    it('falls back to appending at end when source location is null', () => {
        const original = createParagraphBlock();
        const opts = {
            ...createMockOptions(),
            findBlockLocation: vi.fn(() => null),
        };
        const actions = useBlockActions(opts);

        const cloned = actions.duplicateBlock(original);
        expect(opts.findBlockLocation).toHaveBeenCalledWith(original.id);
        expect(opts.addBlock).toHaveBeenCalledWith(cloned);
    });

    it('falls back to appending when findBlockLocation option is not provided', () => {
        const original = createParagraphBlock();
        const opts = createMockOptions();
        const actions = useBlockActions(opts);

        const cloned = actions.duplicateBlock(original);
        expect(opts.addBlock).toHaveBeenCalledWith(cloned);
    });

    it('end-to-end with real editor: clone of a section child lands inside same column', () => {
        // Integration-style: wire useBlockActions with a real editor's
        // addBlock + findBlockLocation. Asserts the duplicated child ends
        // up at index sourceIndex + 1 in the SAME section column.
        const content = createDefaultTemplateContent();
        const childA = createParagraphBlock({ content: '<p>A</p>' });
        const childB = createParagraphBlock({ content: '<p>B</p>' });
        const section = createSectionBlock({ children: [[childA, childB]] });
        content.blocks = [section];
        const editor = useEditor({ content });
        const actions = useBlockActions({
            addBlock: editor.addBlock,
            deleteBlock: editor.deleteBlock,
            updateBlock: editor.updateBlock,
            selectBlock: editor.selectBlock,
            findBlockLocation: editor.findBlockLocation,
        });

        const cloned = actions.duplicateBlock(childA);

        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            // Column 0 should now have A, A', B in that order.
            expect(sec.children[0]).toHaveLength(3);
            expect(sec.children[0][0].id).toBe(childA.id);
            expect(sec.children[0][1].id).toBe(cloned.id);
            expect(sec.children[0][2].id).toBe(childB.id);
        }
    });
});

describe('useBlockActions with blockDefaults', () => {
    it('creates block with blockDefaults applied', () => {
        const defaults: BlockDefaults = {
            title: { color: '#000000' },
        };
        const opts = { ...createMockOptions(), blockDefaults: defaults };
        const actions = useBlockActions(opts);

        const block = actions.createAndAddBlock('title');
        expect(block.type).toBe('title');
        if (block.type === 'title') {
            expect(block.color).toBe('#000000');
        }
    });

    it('applies correct defaults per block type', () => {
        const defaults: BlockDefaults = {
            title: { color: '#ff0000' },
            button: { backgroundColor: '#ff0000' },
        };
        const opts = { ...createMockOptions(), blockDefaults: defaults };
        const actions = useBlockActions(opts);

        const titleBlock = actions.createAndAddBlock('title');
        const buttonBlock = actions.createAndAddBlock('button');
        if (titleBlock.type === 'title') {
            expect(titleBlock.color).toBe('#ff0000');
        }
        if (buttonBlock.type === 'button') {
            expect(buttonBlock.backgroundColor).toBe('#ff0000');
            expect(buttonBlock.textColor).toBe('#ffffff');
        }
    });

    it('does not apply blockDefaults for mismatched types', () => {
        const defaults: BlockDefaults = {
            title: { color: '#ff0000' },
        };
        const opts = { ...createMockOptions(), blockDefaults: defaults };
        const actions = useBlockActions(opts);

        const block = actions.createAndAddBlock('button');
        if (block.type === 'button') {
            expect(block.fontSize).toBe(15);
        }
    });

    it('duplicateBlock ignores blockDefaults', () => {
        const defaults: BlockDefaults = {
            title: { color: '#ff0000' },
        };
        const opts = { ...createMockOptions(), blockDefaults: defaults };
        const actions = useBlockActions(opts);

        const original = createTitleBlock({ color: '#00ff00' });
        const cloned = actions.duplicateBlock(original);
        if (cloned.type === 'title') {
            expect(cloned.color).toBe('#00ff00');
        }
    });

    it('works without blockDefaults (backward compatible)', () => {
        const opts = createMockOptions();
        const actions = useBlockActions(opts);

        const block = actions.createAndAddBlock('title');
        if (block.type === 'title') {
            // No baked-in color default — a title inherits the document textColor.
            expect(block.color).toBeUndefined();
            expect(block.level).toBe(2);
        }
    });

    it('applies deep-merged styles via blockDefaults', () => {
        const defaults: BlockDefaults = {
            paragraph: { styles: { padding: { top: 30 } } },
        };
        const opts = { ...createMockOptions(), blockDefaults: defaults };
        const actions = useBlockActions(opts);

        const block = actions.createAndAddBlock('paragraph');
        if (block.type === 'paragraph') {
            expect(block.styles.padding.top).toBe(30);
            expect(block.styles.padding.right).toBe(10);
        }
    });

    it('accepts a getter and applies what it returns', () => {
        const opts = {
            ...createMockOptions(),
            blockDefaults: (): BlockDefaults => ({
                button: { text: 'Hier klicken' },
            }),
        };
        const actions = useBlockActions(opts);

        const block = actions.createAndAddBlock('button');
        if (block.type === 'button') {
            expect(block.text).toBe('Hier klicken');
        }
    });

    // The editor passes a getter precisely so a mid-session change to the
    // template's content language reaches the next inserted block. Reading it
    // once at setup would pin every later insert to the value at mount.
    it('re-reads the getter on every insert', () => {
        let text = 'Click Here';
        const opts = {
            ...createMockOptions(),
            blockDefaults: (): BlockDefaults => ({ button: { text } }),
        };
        const actions = useBlockActions(opts);

        const first = actions.createAndAddBlock('button');
        text = 'Hier klicken';
        const second = actions.createAndAddBlock('button');

        if (first.type === 'button') expect(first.text).toBe('Click Here');
        if (second.type === 'button') expect(second.text).toBe('Hier klicken');
    });

    // One defaults object seeds every insert, so each block must get its own
    // copy of the nested values — editing one block's padding must not reach
    // the config or the next block inserted.
    it('gives every inserted block its own copy of nested defaults', () => {
        const blockDefaults: BlockDefaults = {
            button: { buttonPadding: { top: 20, right: 30, bottom: 20, left: 30 } },
            section: { wrapper: { backgroundColor: '#f4f4f4' } },
        };
        const opts = { ...createMockOptions(), blockDefaults: () => blockDefaults };
        const actions = useBlockActions(opts);

        const first = actions.createAndAddBlock('button');
        const second = actions.createAndAddBlock('button');
        const section = actions.createAndAddBlock('section');
        if (first.type !== 'button' || second.type !== 'button') throw new Error('expected buttons');
        if (section.type !== 'section') throw new Error('expected a section');

        expect(first.buttonPadding).not.toBe(second.buttonPadding);
        first.buttonPadding.top = 0;
        section.wrapper!.backgroundColor = '#000000';

        expect(second.buttonPadding).toEqual({ top: 20, right: 30, bottom: 20, left: 30 });
        expect(blockDefaults).toEqual({
            button: { buttonPadding: { top: 20, right: 30, bottom: 20, left: 30 } },
            section: { wrapper: { backgroundColor: '#f4f4f4' } },
        });
    });

    it('ignores the getter when duplicating, same as a plain object', () => {
        const opts = {
            ...createMockOptions(),
            blockDefaults: (): BlockDefaults => ({
                button: { text: 'Hier klicken' },
            }),
        };
        const actions = useBlockActions(opts);
        const source = createButtonBlock({ text: 'Buy now' });

        const cloned = actions.duplicateBlock(source);
        if (cloned.type === 'button') {
            expect(cloned.text).toBe('Buy now');
        }
    });
});
