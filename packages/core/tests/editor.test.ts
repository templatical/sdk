import { describe, expect, it, vi } from 'vitest';
import { computed, ref } from '@vue/reactivity';
import {
    createDefaultTemplateContent,
    createParagraphBlock,
    createSectionBlock,
    createImageBlock,
    createSlotBlock,
    createWrapperBlock,
    type Block,
    type Template,
    type TemplateContent,
    type TemplatesProvider,
} from '@templatical/types';
import { useEditor, useHistory, useHistoryInterceptor } from '../src';

function createEditorWithContent() {
    const content = createDefaultTemplateContent();
    content.blocks = [
        createParagraphBlock({ content: '<p>Hello</p>' }),
        createSectionBlock({
            children: [[createImageBlock({ src: 'test.png' })]],
        }),
    ];
    return useEditor({ content });
}

describe('useEditor', () => {
    it('uses object placement for blocks and returns a nullable parent', () => {
        const editor = createEditorWithContent();
        const section = editor.state.content.blocks[1];
        const first = createParagraphBlock({ id: 'placed-first' });
        const second = createParagraphBlock({ id: 'placed-second' });
        editor.addBlock(first, { parent: { sectionId: section.id, column: 0 }, index: 0 });
        editor.addBlock(second, { index: 0 });
        expect(editor.findBlockLocation(first.id)).toEqual({ parent: { sectionId: section.id, column: 0 }, index: 0 });
        expect(editor.findBlockLocation(second.id)).toEqual({ parent: null, index: 0 });
        editor.moveBlock(second.id, { parent: { sectionId: section.id, column: 0 }, index: 1 });
        expect(editor.findBlockLocation(second.id)).toEqual({ parent: { sectionId: section.id, column: 0 }, index: 1 });
    });

    it('marks setContent dirty by default and accepts markDirty false', () => {
        const editor = useEditor({ content: createDefaultTemplateContent() });
        editor.setContent(createDefaultTemplateContent(), { markDirty: false });
        expect(editor.state.isDirty).toBe(false);
        editor.setContent(createDefaultTemplateContent());
        expect(editor.state.isDirty).toBe(true);
    });
    it('initializes with provided content', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        expect(editor.state.content.settings.width).toBe(600);
        expect(editor.state.content.blocks).toEqual([]);
    });

    it('tracks dirty state', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        expect(editor.state.isDirty).toBe(false);
        editor.markDirty();
        expect(editor.state.isDirty).toBe(true);
    });

    it('selects and deselects blocks', () => {
        const editor = createEditorWithContent();
        const blockId = editor.state.content.blocks[0].id;

        editor.selectBlock(blockId);
        expect(editor.state.selectedBlockId).toBe(blockId);
        expect(editor.selectedBlock.value?.type).toBe('paragraph');

        editor.selectBlock(null);
        expect(editor.state.selectedBlockId).toBeNull();
        expect(editor.selectedBlock.value).toBeNull();
    });

    it('updates viewport', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        editor.setViewport('mobile');
        expect(editor.state.viewport).toBe('mobile');
    });

    it('toggles dark preview', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        expect(editor.state.darkPreview).toBe(false);
        editor.setDarkPreview(true);
        expect(editor.state.darkPreview).toBe(true);
    });

    it('names the dark preview and block deletion by their 1.0 names only', () => {
        const editor = useEditor({ content: createDefaultTemplateContent() });
        expect(Object.keys(editor.state)).not.toContain('darkMode');
        expect(Object.keys(editor)).not.toContain('setDarkMode');
        expect(Object.keys(editor)).not.toContain('removeBlock');
        expect(typeof editor.deleteBlock).toBe('function');
    });

    it('defaults uiTheme to auto', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        expect(editor.state.uiTheme).toBe('auto');
    });

    it('sets uiTheme to light', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        editor.setUiTheme('light');
        expect(editor.state.uiTheme).toBe('light');
    });

    it('sets uiTheme to dark', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        editor.setUiTheme('dark');
        expect(editor.state.uiTheme).toBe('dark');
    });

    it('uiTheme is independent from darkPreview', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        editor.setUiTheme('dark');
        editor.setDarkPreview(false);
        expect(editor.state.uiTheme).toBe('dark');
        expect(editor.state.darkPreview).toBe(false);
    });

    it('toggles preview mode and clears selection', () => {
        const editor = createEditorWithContent();
        const blockId = editor.state.content.blocks[0].id;
        editor.selectBlock(blockId);

        editor.setPreviewMode(true);
        expect(editor.state.previewMode).toBe(true);
        expect(editor.state.selectedBlockId).toBeNull();
    });

    it('updates block properties', () => {
        const editor = createEditorWithContent();
        const blockId = editor.state.content.blocks[0].id;

        editor.updateBlock(blockId, { content: '<p>Updated</p>' } as Partial<any>);
        const block = editor.state.content.blocks[0];
        if (block.type === 'paragraph') {
            expect(block.content).toBe('<p>Updated</p>');
        }
        expect(editor.state.isDirty).toBe(true);
    });

    it('updates template settings', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });

        editor.updateSettings({ width: 700, backgroundColor: '#f0f0f0' });
        expect(editor.state.content.settings.width).toBe(700);
        expect(editor.state.content.settings.backgroundColor).toBe('#f0f0f0');
    });

    it('adds block at root level', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        const block = createParagraphBlock();

        editor.addBlock(block);
        expect(editor.state.content.blocks).toHaveLength(1);
        expect(editor.state.content.blocks[0].id).toBe(block.id);
    });

    it('reports whether addBlock inserted', () => {
        const editor = createEditorWithContent();
        const section = editor.state.content.blocks[1];
        const before = editor.state.content.blocks.length;

        expect(editor.addBlock(createParagraphBlock(), { parent: { sectionId: 'missing', column: 0 } })).toBe(false);
        expect(editor.addBlock(createSectionBlock(), { parent: { sectionId: section.id, column: 0 } })).toBe(false);
        expect(editor.state.content.blocks).toHaveLength(before);
        expect(editor.state.isDirty).toBe(false);

        expect(editor.addBlock(createParagraphBlock(), { parent: { sectionId: section.id, column: 0 } })).toBe(true);
        expect(editor.addBlock(createParagraphBlock())).toBe(true);
        expect(editor.state.content.blocks).toHaveLength(before + 1);
    });

    it('refuses a section column that is not a whole number or is negative', () => {
        const editor = createEditorWithContent();
        const section = editor.state.content.blocks[1];
        const children = JSON.stringify(section.type === 'section' ? section.children : null);

        expect(editor.addBlock(createParagraphBlock(), { parent: { sectionId: section.id, column: 0.5 } })).toBe(false);
        expect(editor.addBlock(createParagraphBlock(), { parent: { sectionId: section.id, column: -1 } })).toBe(false);
        expect(JSON.stringify(section.type === 'section' ? section.children : null)).toBe(children);
        expect(editor.state.isDirty).toBe(false);
    });

    it('keeps undo and redo when a fractional column is refused under history', () => {
        const editor = createEditorWithContent();
        const history = useHistory({
            content: computed(() => editor.state.content),
            setContent: editor.setContent,
        });
        useHistoryInterceptor(editor, history);
        const section = editor.state.content.blocks[1];
        editor.addBlock(createParagraphBlock());
        history.undo();
        const before = JSON.stringify(editor.state.content);
        expect(history.canRedo.value).toBe(true);

        expect(editor.addBlock(createParagraphBlock(), { parent: { sectionId: section.id, column: 0.5 } })).toBe(false);
        expect(JSON.stringify(editor.state.content)).toBe(before);
        expect(history.canRedo.value).toBe(true);
        expect(history.canUndo.value).toBe(false);
    });

    it('fills in missing column arrays so an inserted block can be found', () => {
        const content = createDefaultTemplateContent();
        const section = createSectionBlock({ columns: '3', children: [[]] });
        content.blocks = [section];
        const editor = useEditor({ content });
        const block = createParagraphBlock();

        expect(editor.addBlock(block, { parent: { sectionId: section.id, column: 2 } })).toBe(true);
        const stored = editor.state.content.blocks[0];
        expect(stored.type === 'section' ? stored.children.map((c) => c.length) : null).toEqual([0, 0, 1]);
        expect(editor.findBlockLocation(block.id)).toEqual({ parent: { sectionId: section.id, column: 2 }, index: 0 });
    });

    it('reads the placement once, for both the lock check and the write', () => {
        const editor = createEditorWithContent();
        const section = editor.state.content.blocks[1];
        let reads = 0;
        const placement = {
            get parent() {
                reads++;
                return { sectionId: section.id, column: 0 };
            },
        };

        expect(editor.addBlock(createParagraphBlock(), placement)).toBe(true);
        expect(reads).toBe(1);
    });

    it('adds block at specific index', () => {
        const editor = createEditorWithContent();
        const newBlock = createParagraphBlock({ content: '<p>Inserted</p>' });

        editor.addBlock(newBlock, { index: 0 });
        expect(editor.state.content.blocks[0].id).toBe(newBlock.id);
    });

    it('adds block inside section column', () => {
        const editor = createEditorWithContent();
        const section = editor.state.content.blocks[1];
        const newBlock = createParagraphBlock({ content: '<p>In column</p>' });

        editor.addBlock(newBlock, { parent: { sectionId: section.id, column: 0 } });
        if (section.type === 'section') {
            expect(section.children[0]).toHaveLength(2);
        }
    });

    it('removes block and clears selection', () => {
        const editor = createEditorWithContent();
        const blockId = editor.state.content.blocks[0].id;
        editor.selectBlock(blockId);

        editor.deleteBlock(blockId);
        expect(editor.state.content.blocks).toHaveLength(1);
        expect(editor.state.selectedBlockId).toBeNull();
    });

    it('clears selection when removing a section whose child is selected', () => {
        const content = createDefaultTemplateContent();
        const child = createParagraphBlock({ content: '<p>Child</p>' });
        const section = createSectionBlock({ children: [[child]] });
        content.blocks = [section];
        const editor = useEditor({ content });
        editor.selectBlock(child.id);
        expect(editor.state.selectedBlockId).toBe(child.id);

        editor.deleteBlock(section.id);
        expect(editor.state.content.blocks).toHaveLength(0);
        expect(editor.state.selectedBlockId).toBeNull();
    });

    it('clears selection when removing a deeply nested ancestor', () => {
        const content = createDefaultTemplateContent();
        const leaf = createParagraphBlock({ content: '<p>Leaf</p>' });
        const innerSection = createSectionBlock({ children: [[leaf]] });
        const outerSection = createSectionBlock({ children: [[innerSection]] });
        content.blocks = [outerSection];
        const editor = useEditor({ content });
        editor.selectBlock(leaf.id);

        editor.deleteBlock(outerSection.id);
        expect(editor.state.selectedBlockId).toBeNull();
    });

    it('does not clear selection when removing an unrelated block', () => {
        const content = createDefaultTemplateContent();
        const a = createParagraphBlock({ content: '<p>A</p>' });
        const b = createParagraphBlock({ content: '<p>B</p>' });
        content.blocks = [a, b];
        const editor = useEditor({ content });
        editor.selectBlock(a.id);

        editor.deleteBlock(b.id);
        expect(editor.state.selectedBlockId).toBe(a.id);
    });

    it('moves block to new position', () => {
        const content = createDefaultTemplateContent();
        const block1 = createParagraphBlock({ content: '<p>First</p>' });
        const block2 = createParagraphBlock({ content: '<p>Second</p>' });
        content.blocks = [block1, block2];
        const editor = useEditor({ content });

        editor.moveBlock(block2.id, { index: 0 });
        expect(editor.state.content.blocks[0].id).toBe(block2.id);
        expect(editor.state.content.blocks[1].id).toBe(block1.id);
    });

    it('sets content directly', () => {
        const editor = createEditorWithContent();
        const newContent = createDefaultTemplateContent();
        newContent.blocks = [createParagraphBlock({ content: '<p>New</p>' })];

        editor.setContent(newContent);
        expect(editor.state.content.blocks).toHaveLength(1);
        expect(editor.state.isDirty).toBe(true);
    });

    it('sets content without marking dirty', () => {
        const editor = createEditorWithContent();
        const newContent = createDefaultTemplateContent();

        editor.setContent(newContent, { markDirty: false });
        expect(editor.state.isDirty).toBe(false);
    });
});

describe('locked blocks', () => {
    function editorWithContainer(kind: 'section' | 'wrapper', locked: boolean) {
        const child = createParagraphBlock({ content: '<p>Held</p>' });
        const container =
            kind === 'section'
                ? createSectionBlock({ children: [[child]] })
                : createWrapperBlock({ children: [child] });
        const sibling = createParagraphBlock({ content: '<p>Free</p>' });
        const content = createDefaultTemplateContent();
        content.blocks = [container, sibling];
        const original = structuredClone(content.blocks);
        const originalContent = structuredClone(content);
        const lockedBlocks = ref(
            new Map(locked ? [[child.id, { id: 'peer' }]] : []),
        );
        const editor = useEditor({
            content:
                kind === 'wrapper' ? createDefaultTemplateContent() : content,
            lockedBlocks,
        });
        if (kind === 'wrapper') editor.content.value = content;
        return { editor, container, sibling, original, originalContent };
    }

    it.each(['section', 'wrapper'] as const)(
        'deleteBlock preserves a %s with a peer-locked descendant',
        (kind) => {
            const { editor, container, original } = editorWithContainer(
                kind,
                true,
            );
            editor.deleteBlock(container.id);
            expect(editor.state.content.blocks).toEqual(original);

            const unlocked = editorWithContainer(kind, false);
            unlocked.editor.deleteBlock(unlocked.container.id);
            expect(unlocked.editor.state.content.blocks).toEqual([
                unlocked.sibling,
            ]);
        },
    );

    it.each(['section', 'wrapper'] as const)(
        'moveBlock preserves a %s with a peer-locked descendant',
        (kind) => {
            const { editor, container, original } = editorWithContainer(
                kind,
                true,
            );
            editor.moveBlock(container.id, { index: 1 });
            expect(editor.state.content.blocks).toEqual(original);

            const unlocked = editorWithContainer(kind, false);
            unlocked.editor.moveBlock(unlocked.container.id, { index: 1 });
            expect(unlocked.editor.state.content.blocks).toEqual([
                unlocked.sibling,
                unlocked.container,
            ]);
        },
    );

    it('updateBlock preserves section children held by a peer', () => {
        const { editor, container, original } = editorWithContainer(
            'section',
            true,
        );
        editor.updateBlock(container.id, { children: [[]] } as Partial<Block>);
        expect(editor.state.content.blocks).toEqual(original);
    });

    it('updateBlock refuses a type change that hides a peer-locked descendant', () => {
        const { editor, container, originalContent } = editorWithContainer(
            'section',
            true,
        );

        editor.updateBlock(container.id, { type: 'paragraph' });

        expect(editor.state.content).toEqual(originalContent);
        expect(editor.state.isDirty).toBe(false);

        const unlocked = editorWithContainer('section', false);
        unlocked.editor.updateBlock(unlocked.container.id, { type: 'paragraph' });
        expect(unlocked.editor.state.content.blocks).toEqual([
            { ...unlocked.original[0], type: 'paragraph' },
            unlocked.original[1],
        ]);
        expect(unlocked.editor.state.isDirty).toBe(true);
    });

    it('updateBlock refuses a nested incoming child whose ID is peer-locked', () => {
        const held = createParagraphBlock({ id: 'held', content: '<p>Held</p>' });
        const target = createSectionBlock({ id: 'target', children: [[]] });
        const content = createDefaultTemplateContent();
        content.blocks = [target];
        const original = structuredClone(content);
        const lockedBlocks = ref(new Map([[held.id, { id: 'peer' }]]));
        const editor = useEditor({ content, lockedBlocks });

        editor.updateBlock(target.id, {
            children: [[createSectionBlock({
                id: 'incoming',
                children: [[{ ...held, content: '<p>Replacement</p>' }]],
            })]],
        });

        expect(editor.state.content).toEqual(original);
        expect(editor.state.isDirty).toBe(false);

        lockedBlocks.value = new Map();
        const fresh = createParagraphBlock({ id: 'fresh', content: '<p>Fresh</p>' });
        const nested = createSectionBlock({
            id: 'new-section',
            children: [[fresh]],
        });
        editor.updateBlock(target.id, { children: [[nested]] });
        expect(editor.state.content).toEqual({
            ...original,
            blocks: [{ ...original.blocks[0], children: [[nested]] }],
        });
        expect(editor.state.isDirty).toBe(true);
    });

    it('updateBlock refuses an incoming child ID already outside the target in a locale', () => {
        const existing = createParagraphBlock({ id: 'existing', content: '<p>Elsewhere</p>' });
        const target = createSectionBlock({ id: 'target', children: [[]] });
        const other = createSectionBlock({ id: 'other', children: [[existing]] });
        const content = createDefaultTemplateContent();
        content.settings.locales = ['de'];
        content.blocks = [target, other];
        const original = structuredClone(content);
        const editor = useEditor({ content });
        editor.setActiveLocale('de');

        editor.updateBlock(target.id, {
            children: [[{ ...existing, content: '<p>Duplicate</p>' }]],
        });

        expect(editor.state.content).toEqual(original);
        expect(editor.state.isDirty).toBe(false);
    });

    it('updateBlock refuses repeated new child IDs without changing content', () => {
        const target = createSectionBlock({ id: 'target', children: [[]] });
        const content = createDefaultTemplateContent();
        content.blocks = [target];
        const original = structuredClone(content);
        const editor = useEditor({ content });
        const first = createParagraphBlock({
            id: 'new-child',
            content: '<p>First</p>',
        });
        const second = createParagraphBlock({
            id: 'new-child',
            content: '<p>Second</p>',
        });

        editor.updateBlock(target.id, { children: [[first, second]] });

        expect(editor.state.content).toEqual(original);
        expect(editor.state.isDirty).toBe(false);
    });

    it('updateBlock refuses a same-id children payload that overwrites a peer-locked child', () => {
        const { editor, container, original } = editorWithContainer(
            'section',
            true,
        );
        if (container.type !== 'section') throw new Error('Expected section');
        const child = container.children[0][0];

        editor.updateBlock(container.id, {
            children: [[{ ...child, content: '<p>Overwritten</p>' }]],
        } as Partial<Block>);

        expect(editor.state.content.blocks).toEqual(original);
        expect(editor.state.isDirty).toBe(false);
    });

    it('updateBlock checks a descendant lock acquired after the editor was created', () => {
        const child = createParagraphBlock({ content: '<p>Held</p>' });
        const section = createSectionBlock({ children: [[child]] });
        const content = createDefaultTemplateContent();
        content.blocks = [section];
        const original = structuredClone(content.blocks);
        const lockedBlocks = ref(new Map<string, { id: string }>());
        const editor = useEditor({ content, lockedBlocks });

        lockedBlocks.value = new Map([[child.id, { id: 'peer' }]]);
        editor.updateBlock(section.id, {
            children: [[{ ...child, content: '<p>Overwritten</p>' }]],
        });

        expect(editor.state.content.blocks).toEqual(original);
        expect(editor.state.isDirty).toBe(false);

        lockedBlocks.value = new Map();
        editor.updateBlock(section.id, {
            children: [[{ ...child, content: '<p>Overwritten</p>' }]],
        });
        const updated = editor.state.content.blocks[0];
        if (updated.type !== 'section') throw new Error('Expected section');
        expect(updated.children[0][0]).toMatchObject({
            id: child.id,
            content: '<p>Overwritten</p>',
        });
        expect(editor.state.isDirty).toBe(true);
    });

    function createEditorWithLockedBlocks() {
        const content = createDefaultTemplateContent();
        content.blocks = [
            createParagraphBlock({ content: '<p>Locked</p>' }),
            createParagraphBlock({ content: '<p>Unlocked</p>' }),
        ];
        const lockedBlockId = content.blocks[0].id;
        const lockedBlocks = ref(new Map([[lockedBlockId, { id: 'other-user' }]]));
        const editor = useEditor({ content, lockedBlocks });
        return { editor, lockedBlockId, unlockedBlockId: content.blocks[1].id };
    }

    it('selectBlock does nothing when block is locked', () => {
        const { editor, lockedBlockId } = createEditorWithLockedBlocks();
        editor.selectBlock(lockedBlockId);
        expect(editor.state.selectedBlockId).toBeNull();
    });

    it('updateBlock does nothing when block is locked', () => {
        const { editor, lockedBlockId } = createEditorWithLockedBlocks();
        editor.updateBlock(lockedBlockId, { content: '<p>Changed</p>' } as any);
        const block = editor.state.content.blocks[0];
        expect((block as any).content).toBe('<p>Locked</p>');
    });

    it('deleteBlock does nothing when block is locked', () => {
        const { editor, lockedBlockId } = createEditorWithLockedBlocks();
        editor.deleteBlock(lockedBlockId);
        expect(editor.state.content.blocks).toHaveLength(2);
    });

    it('moveBlock does nothing when block is locked', () => {
        const { editor, lockedBlockId } = createEditorWithLockedBlocks();
        editor.moveBlock(lockedBlockId, { index: 1 });
        expect(editor.state.content.blocks[0].id).toBe(lockedBlockId);
        expect(editor.state.isDirty).toBe(false);
    });

    it('moveBlock does nothing when target section is locked', () => {
        const content = createDefaultTemplateContent();
        const lockedSection = createSectionBlock({ columns: '1' });
        const block = createParagraphBlock({ content: '<p>Move me</p>' });
        content.blocks = [block, lockedSection];
        const lockedBlocks = ref(new Map([[lockedSection.id, { id: 'other-user' }]]));
        const editor = useEditor({ content, lockedBlocks });

        editor.moveBlock(block.id, { parent: { sectionId: lockedSection.id, column: 0 }, index: 0 });

        expect(editor.state.content.blocks[0].id).toBe(block.id);
        expect((editor.state.content.blocks[1] as any).children[0]).toHaveLength(0);
        expect(editor.state.isDirty).toBe(false);
    });

    it('addBlock does nothing when target section is locked', () => {
        const content = createDefaultTemplateContent();
        const lockedSection = createSectionBlock({ columns: '1' });
        content.blocks = [lockedSection];
        const lockedBlocks = ref(new Map([[lockedSection.id, { id: 'other-user' }]]));
        const editor = useEditor({ content, lockedBlocks });
        const newBlock = createParagraphBlock({ content: '<p>New</p>' });

        editor.addBlock(newBlock, { parent: { sectionId: lockedSection.id, column: 0 } });

        expect((editor.state.content.blocks[0] as any).children[0]).toHaveLength(0);
        expect(editor.state.isDirty).toBe(false);
    });

    it('isBlockLocked returns true for locked blocks', () => {
        const { editor, lockedBlockId } = createEditorWithLockedBlocks();
        expect(editor.isBlockLocked(lockedBlockId)).toBe(true);
    });

    it('isBlockLocked returns false for unlocked blocks', () => {
        const { editor, unlockedBlockId } = createEditorWithLockedBlocks();
        expect(editor.isBlockLocked(unlockedBlockId)).toBe(false);
    });

    it('isBlockLocked returns false when no lockedBlocks provided', () => {
        const content = createDefaultTemplateContent();
        content.blocks = [createParagraphBlock()];
        const editor = useEditor({ content });
        expect(editor.isBlockLocked(content.blocks[0].id)).toBe(false);
    });
});

describe('edge cases', () => {
    it('addBlock to non-existent section does nothing', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        const block = createParagraphBlock();
        editor.addBlock(block, { parent: { sectionId: 'nonexistent-section', column: 0 } });
        expect(editor.state.content.blocks).toHaveLength(0);
    });

    it('deleteBlock with non-existent ID does nothing', () => {
        const editor = createEditorWithContent();
        const originalLength = editor.state.content.blocks.length;
        editor.deleteBlock('nonexistent-id');
        expect(editor.state.content.blocks).toHaveLength(originalLength);
    });

    it('updateBlock with non-existent ID does nothing', () => {
        const editor = createEditorWithContent();
        editor.updateBlock('nonexistent-id', { content: 'x' } as any);
        // Should not throw, just silently skip
        expect(editor.state.isDirty).toBe(false);
    });

    it('moveBlock with non-existent ID does nothing', () => {
        const editor = createEditorWithContent();
        editor.moveBlock('nonexistent-id', { index: 0 });
        expect(editor.state.content.blocks).toHaveLength(2);
    });

    it('selectedBlock returns null for non-existent selectedBlockId', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        // Force a bad ID through internal state
        (editor.state as any).selectedBlockId = 'nonexistent';
        expect(editor.selectedBlock.value).toBeNull();
    });

    it('findBlockById finds blocks inside section columns', () => {
        const editor = createEditorWithContent();
        const section = editor.state.content.blocks[1];
        if (section.type === 'section') {
            const imageBlock = section.children[0][0];
            editor.selectBlock(imageBlock.id);
            expect(editor.selectedBlock.value?.type).toBe('image');
        }
    });

    it('updateBlock with empty updates object still marks dirty', () => {
        const editor = createEditorWithContent();
        const blockId = editor.state.content.blocks[0].id;
        expect(editor.state.isDirty).toBe(false);

        editor.updateBlock(blockId, {});
        expect(editor.state.isDirty).toBe(true);
    });

    it('addBlock with index equal to array length appends', () => {
        const editor = createEditorWithContent();
        const originalLength = editor.state.content.blocks.length;
        const newBlock = createParagraphBlock({ content: '<p>Appended</p>' });

        editor.addBlock(newBlock, { index: originalLength });
        expect(editor.state.content.blocks).toHaveLength(originalLength + 1);
        expect(editor.state.content.blocks[originalLength].id).toBe(newBlock.id);
    });

    it('moveBlock to same position keeps block order', () => {
        const content = createDefaultTemplateContent();
        const block1 = createParagraphBlock({ content: '<p>First</p>' });
        const block2 = createParagraphBlock({ content: '<p>Second</p>' });
        content.blocks = [block1, block2];
        const editor = useEditor({ content });

        editor.moveBlock(block1.id, { index: 0 });
        expect(editor.state.content.blocks[0].id).toBe(block1.id);
        expect(editor.state.content.blocks[1].id).toBe(block2.id);
    });

    it('moveBlock to non-existent section is a no-op (block stays in source)', () => {
        const content = createDefaultTemplateContent();
        const block1 = createParagraphBlock({ content: '<p>First</p>' });
        const block2 = createParagraphBlock({ content: '<p>Second</p>' });
        content.blocks = [block1, block2];
        const editor = useEditor({ content });

        editor.moveBlock(block1.id, { parent: { sectionId: 'nonexistent-section', column: 0 }, index: 0 });

        expect(editor.state.content.blocks).toHaveLength(2);
        expect(editor.state.content.blocks[0].id).toBe(block1.id);
        expect(editor.state.content.blocks[1].id).toBe(block2.id);
        expect(editor.state.isDirty).toBe(false);
    });

    it('setContent with markDirty=false does not set isDirty', () => {
        const editor = createEditorWithContent();
        expect(editor.state.isDirty).toBe(false);
        const newContent = createDefaultTemplateContent();

        editor.setContent(newContent, { markDirty: false });
        expect(editor.state.isDirty).toBe(false);
    });

    it('setContent with markDirty=undefined defaults to marking dirty', () => {
        const editor = createEditorWithContent();
        expect(editor.state.isDirty).toBe(false);
        const newContent = createDefaultTemplateContent();

        editor.setContent(newContent);
        expect(editor.state.isDirty).toBe(true);
    });

    it('deleteBlock on non-existent blockId does not crash or change state', () => {
        const editor = createEditorWithContent();
        const originalLength = editor.state.content.blocks.length;
        const originalDirty = editor.state.isDirty;

        editor.deleteBlock('completely-fake-id');
        expect(editor.state.content.blocks).toHaveLength(originalLength);
        expect(editor.state.isDirty).toBe(originalDirty);
    });

    it('selectBlock with null clears selection', () => {
        const editor = createEditorWithContent();
        const blockId = editor.state.content.blocks[0].id;
        editor.selectBlock(blockId);
        expect(editor.state.selectedBlockId).toBe(blockId);

        editor.selectBlock(null);
        expect(editor.state.selectedBlockId).toBeNull();
    });
});

describe('useEditor with templateDefaults', () => {
    it('applies templateDefaults when no content is provided', () => {
        const editor = useEditor({
            content: undefined as any,
            templateDefaults: {
                width: 640,
                backgroundColor: '#f5f5f5',
            },
        });
        expect(editor.state.content.settings.width).toBe(640);
        expect(editor.state.content.settings.backgroundColor).toBe('#f5f5f5');
        expect(editor.state.content.settings.fontFamily).toBe('Arial');
    });

    it('applies templateDefaults with custom fontFamily', () => {
        const editor = useEditor({
            content: undefined as any,
            defaultFontFamily: 'Helvetica, sans-serif',
            templateDefaults: {
                width: 700,
            },
        });
        expect(editor.state.content.settings.width).toBe(700);
        expect(editor.state.content.settings.fontFamily).toBe('Helvetica, sans-serif');
    });

    it('templateDefaults fontFamily overrides defaultFontFamily', () => {
        const editor = useEditor({
            content: undefined as any,
            defaultFontFamily: 'Helvetica, sans-serif',
            templateDefaults: {
                fontFamily: 'Georgia, serif',
            },
        });
        expect(editor.state.content.settings.fontFamily).toBe('Georgia, serif');
    });

    it('content wins over templateDefaults when content is provided', () => {
        const content = createDefaultTemplateContent();
        content.settings.width = 800;
        content.settings.backgroundColor = '#000000';
        const editor = useEditor({
            content,
            templateDefaults: {
                width: 640,
                backgroundColor: '#f5f5f5',
            },
        });
        expect(editor.state.content.settings.width).toBe(800);
        expect(editor.state.content.settings.backgroundColor).toBe('#000000');
    });

    it('works without templateDefaults (backward compatible)', () => {
        const editor = useEditor({
            content: undefined as any,
        });
        expect(editor.state.content.settings.width).toBe(600);
        expect(editor.state.content.settings.backgroundColor).toBe('#ffffff');
        expect(editor.state.content.settings.fontFamily).toBe('Arial');
    });

    it('applies preheaderText from templateDefaults', () => {
        const editor = useEditor({
            content: undefined as any,
            templateDefaults: {
                preheaderText: 'Check out our latest deals!',
            },
        });
        expect(editor.state.content.settings.preheaderText).toBe('Check out our latest deals!');
    });
});

describe('content computed setter', () => {
    it('setting content.value marks editor dirty', () => {
        const content = createDefaultTemplateContent();
        const editor = useEditor({ content });
        expect(editor.state.isDirty).toBe(false);

        const newContent = createDefaultTemplateContent();
        newContent.blocks = [createParagraphBlock({ content: '<p>Via setter</p>' })];
        editor.content.value = newContent;

        expect(editor.state.isDirty).toBe(true);
        expect(editor.state.content.blocks).toHaveLength(1);
        expect(editor.state.content.blocks[0].type).toBe('paragraph');
    });

    it('setting content.value replaces entire content', () => {
        const editor = createEditorWithContent();
        const newContent = createDefaultTemplateContent();
        newContent.settings.width = 999;
        newContent.blocks = [];

        editor.content.value = newContent;

        expect(editor.state.content.settings.width).toBe(999);
        expect(editor.state.content.blocks).toHaveLength(0);
    });
});

describe('addBlock to section column at specific index', () => {
    it('inserts block at index 0 in section column', () => {
        const content = createDefaultTemplateContent();
        const block1 = createParagraphBlock({ content: '<p>First</p>' });
        const block2 = createParagraphBlock({ content: '<p>Second</p>' });
        const section = createSectionBlock({
            children: [[block1, block2]],
        });
        content.blocks = [section];
        const editor = useEditor({ content });

        const inserted = createImageBlock({ src: 'inserted.png' });
        editor.addBlock(inserted, { parent: { sectionId: section.id, column: 0 }, index: 0 });

        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            expect(sec.children[0]).toHaveLength(3);
            expect(sec.children[0][0].id).toBe(inserted.id);
            expect(sec.children[0][1].id).toBe(block1.id);
            expect(sec.children[0][2].id).toBe(block2.id);
        }
    });

    it('inserts block at middle index in section column', () => {
        const content = createDefaultTemplateContent();
        const block1 = createParagraphBlock({ content: '<p>First</p>' });
        const block2 = createParagraphBlock({ content: '<p>Second</p>' });
        const section = createSectionBlock({
            children: [[block1, block2]],
        });
        content.blocks = [section];
        const editor = useEditor({ content });

        const inserted = createImageBlock({ src: 'middle.png' });
        editor.addBlock(inserted, { parent: { sectionId: section.id, column: 0 }, index: 1 });

        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            expect(sec.children[0]).toHaveLength(3);
            expect(sec.children[0][0].id).toBe(block1.id);
            expect(sec.children[0][1].id).toBe(inserted.id);
            expect(sec.children[0][2].id).toBe(block2.id);
        }
    });
});

describe('moveBlock into section column', () => {
    it('moves root block into section column', () => {
        const content = createDefaultTemplateContent();
        const rootBlock = createParagraphBlock({ content: '<p>Root</p>' });
        const sectionChild = createImageBlock({ src: 'child.png' });
        const section = createSectionBlock({
            children: [[sectionChild]],
        });
        content.blocks = [rootBlock, section];
        const editor = useEditor({ content });

        editor.moveBlock(rootBlock.id, { parent: { sectionId: section.id, column: 0 }, index: 0 });

        // Root block removed from root
        expect(editor.state.content.blocks).toHaveLength(1);
        expect(editor.state.content.blocks[0].id).toBe(section.id);

        // Block inserted into section column at index 0
        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            expect(sec.children[0]).toHaveLength(2);
            expect(sec.children[0][0].id).toBe(rootBlock.id);
            expect(sec.children[0][1].id).toBe(sectionChild.id);
        }
    });

    it('moves root block into empty section column (initializes array)', () => {
        const content = createDefaultTemplateContent();
        const rootBlock = createParagraphBlock({ content: '<p>Root</p>' });
        const section = createSectionBlock({
            columns: '2',
            children: [[], []],
        });
        content.blocks = [rootBlock, section];
        const editor = useEditor({ content });
        // Hole after seed: moveBlock still initializes an undefined column.
        (section as any).children[1] = undefined;

        editor.moveBlock(rootBlock.id, { parent: { sectionId: section.id, column: 1 }, index: 0 });

        expect(editor.state.content.blocks).toHaveLength(1);
        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            expect(sec.children[1]).toHaveLength(1);
            expect(sec.children[1][0].id).toBe(rootBlock.id);
        }
    });
});

describe('prevents nesting a section inside a column (#292)', () => {
    it('addBlock refuses to nest a section into a section column', () => {
        const content = createDefaultTemplateContent();
        const existingChild = createParagraphBlock({ content: '<p>child</p>' });
        const section = createSectionBlock({ columns: '1', children: [[existingChild]] });
        content.blocks = [section];
        const editor = useEditor({ content });

        const nested = createSectionBlock({ columns: '1' });
        editor.addBlock(nested, { parent: { sectionId: section.id, column: 0 } });

        const sec = editor.state.content.blocks[0];
        expect(sec.type).toBe('section');
        if (sec.type === 'section') {
            // Column keeps only its original child; the section is refused.
            expect(sec.children[0]).toHaveLength(1);
            expect(sec.children[0][0].id).toBe(existingChild.id);
        }
        // Not silently appended at the top level either.
        expect(editor.state.content.blocks).toHaveLength(1);
    });

    it('addBlock still allows a section at the top level', () => {
        const content = createDefaultTemplateContent();
        content.blocks = [];
        const editor = useEditor({ content });

        const section = createSectionBlock({ columns: '1' });
        editor.addBlock(section);

        expect(editor.state.content.blocks).toHaveLength(1);
        expect(editor.state.content.blocks[0].id).toBe(section.id);
    });

    it('moveBlock refuses to move a section into a section column', () => {
        const content = createDefaultTemplateContent();
        const rootSection = createSectionBlock({ columns: '1' });
        const targetSection = createSectionBlock({ columns: '1', children: [[]] });
        content.blocks = [rootSection, targetSection];
        const editor = useEditor({ content });

        editor.moveBlock(rootSection.id, { parent: { sectionId: targetSection.id, column: 0 }, index: 0 });

        // Both sections stay at the top level; nothing nested.
        expect(editor.state.content.blocks).toHaveLength(2);
        const target = editor.state.content.blocks.find((b) => b.id === targetSection.id);
        expect(target?.type).toBe('section');
        if (target?.type === 'section') {
            expect(target.children[0]).toHaveLength(0);
        }
    });

    it('moveBlock still moves a non-section block into a section column', () => {
        const content = createDefaultTemplateContent();
        const rootBlock = createParagraphBlock({ content: '<p>Root</p>' });
        const targetSection = createSectionBlock({ columns: '1', children: [[]] });
        content.blocks = [rootBlock, targetSection];
        const editor = useEditor({ content });

        editor.moveBlock(rootBlock.id, { parent: { sectionId: targetSection.id, column: 0 }, index: 0 });

        expect(editor.state.content.blocks).toHaveLength(1);
        const target = editor.state.content.blocks[0];
        expect(target.type).toBe('section');
        if (target.type === 'section') {
            expect(target.children[0]).toHaveLength(1);
            expect(target.children[0][0].id).toBe(rootBlock.id);
        }
    });
});

describe('column index validation', () => {
    it('addBlock rejects out-of-range columnIndex for "1" layout section', () => {
        const content = createDefaultTemplateContent();
        const section = createSectionBlock({ columns: '1', children: [[]] });
        content.blocks = [section];
        const editor = useEditor({ content });

        const added = createParagraphBlock({ content: '<p>X</p>' });
        editor.addBlock(added, { parent: { sectionId: section.id, column: 5 } });

        const sec = editor.state.content.blocks[0];
        expect(sec.type).toBe('section');
        if (sec.type === 'section') {
            expect(sec.children.length).toBe(1);
        }
    });

    it('addBlock rejects out-of-range columnIndex for "2" layout section', () => {
        const content = createDefaultTemplateContent();
        const section = createSectionBlock({ columns: '2', children: [[], []] });
        content.blocks = [section];
        const editor = useEditor({ content });

        const added = createParagraphBlock({ content: '<p>X</p>' });
        editor.addBlock(added, { parent: { sectionId: section.id, column: 2 } });

        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            expect(sec.children.length).toBe(2);
            expect(sec.children[0]).toHaveLength(0);
            expect(sec.children[1]).toHaveLength(0);
        }
    });

    it('addBlock accepts max valid columnIndex for "3" layout section', () => {
        const content = createDefaultTemplateContent();
        const section = createSectionBlock({
            columns: '3',
            children: [[], [], []],
        });
        content.blocks = [section];
        const editor = useEditor({ content });

        const added = createParagraphBlock({ content: '<p>X</p>' });
        editor.addBlock(added, { parent: { sectionId: section.id, column: 2 } });

        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            expect(sec.children[2]).toHaveLength(1);
            expect(sec.children[2][0].id).toBe(added.id);
        }
    });


    it('addBlock accepts columnIndex 3 for a "4" layout section', () => {
        const content = createDefaultTemplateContent();
        const section = createSectionBlock({
            columns: '4',
            children: [[], [], [], []],
        });
        content.blocks = [section];
        const editor = useEditor({ content });

        const added = createParagraphBlock({ content: '<p>X</p>' });
        editor.addBlock(added, { parent: { sectionId: section.id, column: 3 } });

        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            expect(sec.children).toHaveLength(4);
            expect(sec.children[3]).toHaveLength(1);
            expect(sec.children[3][0].id).toBe(added.id);
        }
    });

    it('addBlock rejects columnIndex 4 for a "4" layout section', () => {
        const content = createDefaultTemplateContent();
        const section = createSectionBlock({
            columns: '4',
            children: [[], [], [], []],
        });
        content.blocks = [section];
        const editor = useEditor({ content });

        editor.addBlock(createParagraphBlock({ content: '<p>X</p>' }), { parent: { sectionId: section.id, column: 4 } });

        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            expect(sec.children.every((column) => column.length === 0)).toBe(true);
        }
    });

    it('addBlock accepts columnIndex 2 for a "1-2-1" layout section', () => {
        const content = createDefaultTemplateContent();
        const section = createSectionBlock({
            columns: '1-2-1',
            children: [[], [], []],
        });
        content.blocks = [section];
        const editor = useEditor({ content });

        const added = createParagraphBlock({ content: '<p>X</p>' });
        editor.addBlock(added, { parent: { sectionId: section.id, column: 2 } });

        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            expect(sec.children[2][0].id).toBe(added.id);
        }
    });

    it('addBlock accepts columnIndex 1 for "2-1" layout section', () => {
        const content = createDefaultTemplateContent();
        const section = createSectionBlock({
            columns: '2-1',
            children: [[], []],
        });
        content.blocks = [section];
        const editor = useEditor({ content });

        const added = createParagraphBlock({ content: '<p>X</p>' });
        editor.addBlock(added, { parent: { sectionId: section.id, column: 1 } });

        const sec = editor.state.content.blocks[0];
        if (sec.type === 'section') {
            expect(sec.children.length).toBe(2);
            expect(sec.children[1]).toHaveLength(1);
        }
    });

    it('moveBlock rejects out-of-range columnIndex and leaves source intact', () => {
        const content = createDefaultTemplateContent();
        const rootBlock = createParagraphBlock({ content: '<p>Root</p>' });
        const section = createSectionBlock({ columns: '2', children: [[], []] });
        content.blocks = [rootBlock, section];
        const editor = useEditor({ content });

        editor.moveBlock(rootBlock.id, { parent: { sectionId: section.id, column: 7 }, index: 0 });

        expect(editor.state.content.blocks).toHaveLength(2);
        expect(editor.state.content.blocks[0].id).toBe(rootBlock.id);
        const sec = editor.state.content.blocks[1];
        if (sec.type === 'section') {
            expect(sec.children.length).toBe(2);
            expect(sec.children[0]).toHaveLength(0);
            expect(sec.children[1]).toHaveLength(0);
        }
    });
});

describe('findBlockLocation', () => {
    it('returns location for a top-level block with no section parent', () => {
        const content = createDefaultTemplateContent();
        const blockA = createParagraphBlock({ content: '<p>A</p>' });
        const blockB = createParagraphBlock({ content: '<p>B</p>' });
        const blockC = createParagraphBlock({ content: '<p>C</p>' });
        content.blocks = [blockA, blockB, blockC];
        const editor = useEditor({ content });

        const location = editor.findBlockLocation(blockB.id);
        expect(location).toEqual({
            parent: null,
            index: 1,
        });
    });

    it('returns location for a block inside a section column', () => {
        const content = createDefaultTemplateContent();
        const childA = createParagraphBlock({ content: '<p>A</p>' });
        const childB = createParagraphBlock({ content: '<p>B</p>' });
        const section = createSectionBlock({ children: [[childA, childB]] });
        content.blocks = [section];
        const editor = useEditor({ content });

        const location = editor.findBlockLocation(childB.id);
        expect(location).toEqual({
            parent: { sectionId: section.id, column: 0 },
            index: 1,
        });
    });

    it('distinguishes column index for blocks in different columns', () => {
        const content = createDefaultTemplateContent();
        const left = createParagraphBlock({ content: '<p>L</p>' });
        const right = createParagraphBlock({ content: '<p>R</p>' });
        const section = createSectionBlock({ children: [[left], [right]] });
        content.blocks = [section];
        const editor = useEditor({ content });

        expect(editor.findBlockLocation(left.id)?.parent?.column).toBe(0);
        expect(editor.findBlockLocation(right.id)?.parent?.column).toBe(1);
    });

    it('returns null for an unknown block id', () => {
        const content = createDefaultTemplateContent();
        content.blocks = [createParagraphBlock({ content: '<p>X</p>' })];
        const editor = useEditor({ content });

        expect(editor.findBlockLocation('does-not-exist')).toBeNull();
    });
});

const SLOT_IN_CONTENT = '[Templatical] slot is not a valid content block';
const WRAPPER_IN_CONTENT = '[Templatical] wrapper is not a valid content block';

function contentWithBlocks(blocks: Block[]): TemplateContent {
    const content = createDefaultTemplateContent();
    content.blocks = blocks;
    return content;
}

function storedTemplate(content: TemplateContent): Template {
    return { id: 'tpl_1', name: 'Stored', content };
}

function loadProvider(content: TemplateContent): TemplatesProvider {
    return {
        load: vi.fn().mockResolvedValue(storedTemplate(content)),
        create: false,
        save: false,
    };
}

describe('refuses slot and wrapper in content', () => {
    it('throws on seed content with a top-level slot', () => {
        expect(() =>
            useEditor({ content: contentWithBlocks([createSlotBlock()]) }),
        ).toThrow(SLOT_IN_CONTENT);
    });

    it('throws on seed content with a slot nested in a section', () => {
        const section = createSectionBlock({
            children: [[createSlotBlock()]],
        });
        expect(() => useEditor({ content: contentWithBlocks([section]) })).toThrow(
            SLOT_IN_CONTENT,
        );
    });

    it('throws on seed content with a wrapper', () => {
        expect(() =>
            useEditor({ content: contentWithBlocks([createWrapperBlock()]) }),
        ).toThrow(WRAPPER_IN_CONTENT);
    });

    it('setContent of a top-level slot throws and leaves blocks empty', () => {
        const editor = useEditor({ content: createDefaultTemplateContent() });

        expect(() =>
            editor.setContent(contentWithBlocks([createSlotBlock()])),
        ).toThrow(SLOT_IN_CONTENT);
        expect(editor.state.content.blocks).toEqual([]);
    });

    it('setContent of a slot nested in a section throws and leaves blocks empty', () => {
        const editor = useEditor({ content: createDefaultTemplateContent() });
        const section = createSectionBlock({
            children: [[createSlotBlock()]],
        });

        expect(() => editor.setContent(contentWithBlocks([section]))).toThrow(
            SLOT_IN_CONTENT,
        );
        expect(editor.state.content.blocks).toEqual([]);
    });

    it('setContent of a wrapper throws and keeps the author block', () => {
        const author = createParagraphBlock({ content: '<p>Author</p>' });
        const editor = useEditor({ content: contentWithBlocks([author]) });

        expect(() =>
            editor.setContent(contentWithBlocks([createWrapperBlock()])),
        ).toThrow(WRAPPER_IN_CONTENT);
        expect(editor.state.content.blocks).toHaveLength(1);
        expect(editor.state.content.blocks[0].id).toBe(author.id);
        expect(editor.state.content.blocks[0].type).toBe('paragraph');
    });

    it('addBlock of a top-level slot throws and leaves blocks empty', () => {
        const editor = useEditor({ content: createDefaultTemplateContent() });

        expect(() => editor.addBlock(createSlotBlock())).toThrow(SLOT_IN_CONTENT);
        expect(editor.state.content.blocks).toEqual([]);
    });

    it('addBlock of a section that contains a slot throws and leaves blocks empty', () => {
        const editor = useEditor({ content: createDefaultTemplateContent() });
        const section = createSectionBlock({
            children: [[createSlotBlock()]],
        });

        expect(() => editor.addBlock(section)).toThrow(SLOT_IN_CONTENT);
        expect(editor.state.content.blocks).toEqual([]);
    });

    it('addBlock of a slot into a section column throws and keeps the author section', () => {
        const child = createParagraphBlock({ content: '<p>child</p>' });
        const section = createSectionBlock({ children: [[child]] });
        const editor = useEditor({ content: contentWithBlocks([section]) });

        expect(() => editor.addBlock(createSlotBlock(), { parent: { sectionId: section.id, column: 0 } })).toThrow(
            SLOT_IN_CONTENT,
        );
        expect(editor.state.content.blocks).toHaveLength(1);
        expect(editor.state.content.blocks[0].id).toBe(section.id);
        const sec = editor.state.content.blocks[0];
        expect(sec.type).toBe('section');
        if (sec.type === 'section') {
            expect(sec.children[0]).toHaveLength(1);
            expect(sec.children[0][0].id).toBe(child.id);
        }
    });

    it('addBlock of a wrapper throws and leaves blocks empty', () => {
        const editor = useEditor({ content: createDefaultTemplateContent() });

        expect(() => editor.addBlock(createWrapperBlock())).toThrow(
            WRAPPER_IN_CONTENT,
        );
        expect(editor.state.content.blocks).toEqual([]);
    });

    it('load of a slot throws before assign and keeps the author block', async () => {
        const author = createParagraphBlock({ content: '<p>local</p>' });
        const editor = useEditor({
            content: contentWithBlocks([author]),
            templates: loadProvider(contentWithBlocks([createSlotBlock()])),
        });

        await expect(editor.load('tpl_1')).rejects.toThrow(SLOT_IN_CONTENT);
        expect(editor.state.content.blocks).toHaveLength(1);
        expect(editor.state.content.blocks[0].id).toBe(author.id);
        expect(editor.state.content.blocks[0].type).toBe('paragraph');
        expect(editor.state.template).toBeNull();
    });

    it('load of a wrapper throws before assign and keeps the author block', async () => {
        const author = createParagraphBlock({ content: '<p>local</p>' });
        const editor = useEditor({
            content: contentWithBlocks([author]),
            templates: loadProvider(contentWithBlocks([createWrapperBlock()])),
        });

        await expect(editor.load('tpl_1')).rejects.toThrow(WRAPPER_IN_CONTENT);
        expect(editor.state.content.blocks).toHaveLength(1);
        expect(editor.state.content.blocks[0].id).toBe(author.id);
        expect(editor.state.template).toBeNull();
    });
});

describe('guarded template loads', () => {
    it.each([false, true])(
        'commits a loaded template only when shouldApply returns %s',
        async (apply) => {
            const previous = storedTemplate(
                contentWithBlocks([
                    createParagraphBlock({
                        id: 'previous',
                        content: '<p>Previous</p>',
                    }),
                ]),
            );
            const incoming = {
                ...storedTemplate(
                    contentWithBlocks([
                        createParagraphBlock({
                            id: 'incoming',
                            content: '<p>Incoming</p>',
                        }),
                    ]),
                ),
                id: 'tpl_2',
            };
            let complete!: (template: Template) => void;
            const onLoaded = vi.fn();
            const editor = useEditor({
                content: createDefaultTemplateContent(),
                templates: {
                    ...loadProvider(previous.content),
                    load: vi
                        .fn()
                        .mockResolvedValueOnce(previous)
                        .mockImplementationOnce(
                            () =>
                                new Promise<Template>((resolve) => {
                                    complete = resolve;
                                }),
                        ),
                    onLoaded,
                },
            });
            await editor.load('tpl_1');
            editor.markDirty();
            const version = editor.loadVersion.value;
            const shouldApply = vi.fn(() => apply);
            const pending = editor.load('tpl_2', shouldApply);
            expect(editor.state.isLoading).toBe(true);
            complete(incoming);
            expect(await pending).toEqual(incoming);
            expect(shouldApply).toHaveBeenCalledExactlyOnceWith();
            expect(editor.state.template).toEqual(apply ? incoming : previous);
            expect(
                editor.content.value.blocks.map((block) => block.id),
            ).toEqual(apply ? ['incoming'] : ['previous']);
            expect(editor.state.isDirty).toBe(!apply);
            expect(editor.loadVersion.value).toBe(version + (apply ? 1 : 0));
            expect(editor.state.isLoading).toBe(false);
            expect(
                onLoaded.mock.calls.map(([template]) => template.id),
            ).toEqual(apply ? ['tpl_1', 'tpl_2'] : ['tpl_1']);
        },
    );
});
