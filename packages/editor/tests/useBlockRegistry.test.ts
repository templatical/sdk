import { describe, expect, it, vi } from 'vitest';
import { useBlockRegistry } from '../src/composables/useBlockRegistry';
import type { Block, CustomBlockDefinition } from '@templatical/types';
import { defineComponent } from 'vue';

const DummyComponent = defineComponent({ template: '<div>test</div>' });

function createMockBlock(type: string, id = 'b1'): Block {
  return { id, type } as Block;
}

function createCustomBlockDef(
  type: string,
  name: string,
): CustomBlockDefinition {
  return {
    type,
    name,
    template: '<div>{{title}}</div>',
    fields: [{ key: 'title', type: 'text', label: 'Title', default: '' }],
  } as CustomBlockDefinition;
}

describe('useBlockRegistry', () => {
  describe('registerBuiltIn', () => {
    it('registers a built-in block type', () => {
      const registry = useBlockRegistry();

      registry.registerBuiltIn('text', {
        component: DummyComponent,
        createBlock: () => createMockBlock('text'),
      });

      expect(registry.isRegistered('text')).toBe(true);
    });

    it('supports multiple sequential registrations without data loss', () => {
      const registry = useBlockRegistry();
      const types = ['text', 'image', 'button', 'divider', 'spacer'];

      for (const type of types) {
        registry.registerBuiltIn(type, {
          component: DummyComponent,
          createBlock: () => createMockBlock(type),
        });
      }

      for (const type of types) {
        expect(registry.isRegistered(type)).toBe(true);
      }
    });

    it('getComponent returns the registered component', () => {
      const registry = useBlockRegistry();

      registry.registerBuiltIn('image', {
        component: DummyComponent,
        createBlock: () => createMockBlock('image'),
      });

      const component = registry.getComponent(createMockBlock('image'));
      expect(component).toBe(DummyComponent);
    });

    it('createBlock returns a new block instance', () => {
      const registry = useBlockRegistry();

      registry.registerBuiltIn('text', {
        component: DummyComponent,
        createBlock: () => createMockBlock('text', 'new-id'),
      });

      const block = registry.createBlock('text');
      expect(block).not.toBeNull();
      expect(block!.type).toBe('text');
      expect(block!.id).toBe('new-id');
    });
  });

  describe('registerCustom', () => {
    it('registers a custom block with custom: prefix', () => {
      const registry = useBlockRegistry();
      const def = createCustomBlockDef('hero', 'Hero Banner');

      registry.registerCustom(def, DummyComponent);

      expect(registry.isRegistered('custom:hero')).toBe(true);
      expect(registry.isRegistered('hero')).toBe(false);
    });

    it('getComponent resolves custom blocks via customType', () => {
      const registry = useBlockRegistry();
      const def = createCustomBlockDef('hero', 'Hero Banner');

      registry.registerCustom(def, DummyComponent);

      const block = { id: 'b1', type: 'custom', customType: 'hero' } as any;
      expect(registry.getComponent(block)).toBe(DummyComponent);
    });

    it('getDefinition returns the original definition', () => {
      const registry = useBlockRegistry();
      const def = createCustomBlockDef('hero', 'Hero Banner');

      registry.registerCustom(def, DummyComponent);

      const retrieved = registry.getDefinition('hero');
      expect(retrieved).toBe(def);
    });

    it('getDefinition preserves name, icon, and description metadata', () => {
      const registry = useBlockRegistry();
      const def = createCustomBlockDef('hero', 'Hero Banner');
      def.icon = '🎯';
      def.description = 'A hero banner';

      registry.registerCustom(def, DummyComponent);

      const retrieved = registry.getDefinition('hero');
      expect(retrieved).not.toBeUndefined();
      expect(retrieved!.name).toBe('Hero Banner');
      expect(retrieved!.icon).toBe('🎯');
      expect(retrieved!.description).toBe('A hero banner');
    });
  });

  describe('edge cases', () => {
    it('isRegistered returns false for unknown type', () => {
      const registry = useBlockRegistry();
      expect(registry.isRegistered('unknown')).toBe(false);
    });

    it('getComponent returns undefined for unknown block', () => {
      const registry = useBlockRegistry();
      expect(registry.getComponent(createMockBlock('unknown'))).toBeUndefined();
    });

    it('createBlock returns undefined for unknown type', () => {
      const registry = useBlockRegistry();
      expect(registry.createBlock('unknown')).toBeUndefined();
    });

    it('getDefinition returns undefined for unknown custom type', () => {
      const registry = useBlockRegistry();
      expect(registry.getDefinition('unknown')).toBeUndefined();
    });
  });

  describe('renderCustomBlock', () => {
    it('uses the placeholder only for the canvas and falls back on empty sources', async () => {
      const registry = useBlockRegistry();
      const def = { ...createCustomBlockDef('hero', 'Hero'), template: '<p>email {{ title }}</p>', placeholderTemplate: '<p>canvas {{ title }}</p>' };
      registry.registerCustom(def, DummyComponent);
      const block = { type: 'custom', customType: 'hero', fieldValues: { title: 'Ada' } } as any;
      expect(await registry.renderCustomBlock(block)).toBe('<p>email Ada</p>');
      expect(await registry.renderCustomBlockForCanvas(block)).toBe('<p>canvas Ada</p>');
      for (const placeholderTemplate of [undefined, '', '  \n ']) {
        registry.registerCustom({ ...def, placeholderTemplate }, DummyComponent);
        expect(await registry.renderCustomBlockForCanvas(block)).toBe('<p>email Ada</p>');
      }
    });
    it('returns fallback HTML when definition not found', async () => {
      const registry = useBlockRegistry();
      const block = {
        id: 'b1',
        type: 'custom',
        customType: 'nonexistent',
        fieldValues: {},
      } as any;

      const html = await registry.renderCustomBlock(block);
      expect(html).toContain('Block definition not found');
    });

    it('renders template with field values', async () => {
      const registry = useBlockRegistry();
      const def = createCustomBlockDef('hero', 'Hero');

      registry.registerCustom(def, DummyComponent);

      const block = {
        id: 'b1',
        type: 'custom',
        customType: 'hero',
        fieldValues: { title: 'Hello World' },
      } as any;

      const html = await registry.renderCustomBlock(block);
      expect(html).toContain('Hello World');
    });

    it.each([
      ['script text', '<p>{{ title }}</p>', { title: '<script>alert(1)</script>' }, '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'],
      ['quoted attribute', '<a href="{{ title }}">Link</a>', { title: 'x" onmouseover="alert(1)' }, '<a href="x&#34; onmouseover=&#34;alert(1)">Link</a>'],
      ['escape set', '{{ title }}', { title: '&<>"\'' }, '&amp;&lt;&gt;&#34;&#39;'],
      ['raw HTML', '{{ title | raw }}', { title: '<strong>Body</strong>' }, '<strong>Body</strong>'],
      ['echo tag', '{% echo title %}', { title: '<script>x</script>' }, '&lt;script&gt;x&lt;/script&gt;'],
      ['repeatable items', '{% for item in items %}<p>{{ item.title }}</p>{% endfor %}', { items: [{ title: '<em>One & two</em>' }] }, '<p>&lt;em&gt;One &amp; two&lt;/em&gt;</p>'],
      ['numbers and conditions', '{% if enabled %}{{ count }}:{{ enabled }}{% else %}off{% endif %}', { count: 42, enabled: true }, '42:true'],
      ['false condition', '{% if enabled %}{{ count }}{% else %}{{ enabled }}:off{% endif %}', { count: 0, enabled: false }, 'false:off'],
      ['template style', '<style>.card { color: red; }</style><p>{{ title }}</p>', { title: 'Body' }, '<style>.card { color: red; }</style><p>Body</p>'],
    ])('renders %s with the block output contract', async (_name, template, fieldValues, expected) => {
      const registry = useBlockRegistry();
      const def: CustomBlockDefinition = {
        type: 'escaping', name: 'Escaping', template,
        fields: [
          { key: 'title', type: 'text', label: 'Title' },
          { key: 'items', type: 'repeatable', label: 'Items', fields: [{ key: 'title', type: 'text', label: 'Title' }] },
          { key: 'count', type: 'number', label: 'Count' },
          { key: 'enabled', type: 'boolean', label: 'Enabled' },
        ],
      };
      registry.registerCustom(def, DummyComponent);
      const block = registry.createBlock('custom:escaping')!;
      expect(await registry.renderCustomBlock({ ...block, type: 'custom', customType: 'escaping', fieldValues })).toBe(expected);
    });

    it('returns error HTML when Liquid rendering throws', async () => {
      const registry = useBlockRegistry();
      const def: CustomBlockDefinition = {
        type: 'broken',
        name: 'Broken Block',
        // Invalid Liquid syntax to trigger a parse error
        template: '{% invalid_tag_that_does_not_exist %}',
        fields: [],
      } as CustomBlockDefinition;

      registry.registerCustom(def, DummyComponent);

      const block = {
        id: 'b1',
        type: 'custom',
        customType: 'broken',
        fieldValues: {},
      } as any;

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const html = await registry.renderCustomBlock(block);

      expect(html).toContain('Render error: broken');
      expect(html).toContain('border: 1px dashed');
      expect(consoleSpy).toHaveBeenCalledTimes(1);
      expect(consoleSpy.mock.calls[0][0]).toBe('[Templatical]');
      expect(consoleSpy.mock.calls[0][1]).toContain('Failed to render custom block "broken"');

      consoleSpy.mockRestore();
    });

    it('returns error HTML when Liquid import fails', async () => {
      const registry = useBlockRegistry();
      const def = createCustomBlockDef('widget', 'Widget');

      registry.registerCustom(def, DummyComponent);

      const block = {
        id: 'b1',
        type: 'custom',
        customType: 'widget',
        fieldValues: {},
      } as any;

      // Mock liquidjs to throw on import
      vi.doMock('liquidjs', () => {
        throw new Error('Module not found');
      });

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      const html = await registry.renderCustomBlock(block);
      expect(html).toContain('Render error: widget');

      consoleSpy.mockRestore();
      vi.doUnmock('liquidjs');
    });
  });

  describe('overwriting registrations', () => {
    it('overwrites existing built-in registration', () => {
      const registry = useBlockRegistry();

      const OtherComponent = defineComponent({ template: '<span>other</span>' });

      registry.registerBuiltIn('text', {
        component: DummyComponent,
        createBlock: () => createMockBlock('text'),
      });

      registry.registerBuiltIn('text', {
        component: OtherComponent,
        createBlock: () => createMockBlock('text'),
      });

      expect(registry.isRegistered('text')).toBe(true);
      expect(registry.getComponent(createMockBlock('text'))).toBe(OtherComponent);
    });

    it('overwrites existing custom registration', () => {
      const registry = useBlockRegistry();

      const OtherComponent = defineComponent({ template: '<span>other</span>' });

      const def1 = createCustomBlockDef('hero', 'Hero v1');
      const def2 = createCustomBlockDef('hero', 'Hero v2');

      registry.registerCustom(def1, DummyComponent);
      registry.registerCustom(def2, OtherComponent);

      expect(registry.isRegistered('custom:hero')).toBe(true);
      const block = { id: 'b1', type: 'custom', customType: 'hero' } as any;
      expect(registry.getComponent(block)).toBe(OtherComponent);
      expect(registry.getDefinition('hero')?.name).toBe('Hero v2');
    });
  });

  describe('getDefinition (additional)', () => {
    it('returns undefined for built-in types', () => {
      const registry = useBlockRegistry();

      registry.registerBuiltIn('text', {
        component: DummyComponent,
        createBlock: () => createMockBlock('text'),
      });

      // getDefinition looks up "custom:text" which is not registered
      expect(registry.getDefinition('text')).toBeUndefined();
    });
  });

  describe('getComponent for custom blocks', () => {
    it('returns undefined for unregistered custom block type', () => {
      const registry = useBlockRegistry();
      const block = { id: 'b1', type: 'custom', customType: 'unknown' } as any;
      expect(registry.getComponent(block)).toBeUndefined();
    });
  });

  describe('createBlock from custom registration', () => {
    it('creates a custom block via registration key', () => {
      const registry = useBlockRegistry();
      const def = createCustomBlockDef('hero', 'Hero');

      registry.registerCustom(def, DummyComponent);

      const block = registry.createBlock('custom:hero');
      expect(block).not.toBeNull();
      expect(block!.type).toBe('custom');
      expect((block as any).customType).toBe('hero');
    });
  });
});
