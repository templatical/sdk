import { describe, expect, it, vi } from 'vitest';
import type {
  CustomBlock,
  SectionBlock,
  TemplateContent,
  TitleBlock,
} from '@templatical/types';
import {
  createSectionBlock,
  createTitleBlock,
  createWrapperBlock,
} from '@templatical/types';
import { preRenderCustomBlocks } from '../src/utils/preRenderCustomBlocks';
import type { CustomBlockResolver } from '../src/utils/preRenderCustomBlocks';
import { useBlockRegistry } from '../src/composables/useBlockRegistry';
import { toMjmlForInstance } from '../src/utils/toMjml';
import { createCustomBlock, createDefaultTemplateContent } from '@templatical/types';

function createCustom(customType: string, id = 'c1'): CustomBlock {
  return {
    id,
    type: 'custom',
    customType,
    fieldValues: {},
    styles: {
      padding: { top: 0, right: 0, bottom: 0, left: 0 },
    },
  } as CustomBlock;
}

function content(blocks: any[]): TemplateContent {
  return { blocks, settings: {} } as TemplateContent;
}

function registry(
  renderFn: CustomBlockResolver['renderCustomBlock'],
  stylesheets: Record<string, string> = {},
): CustomBlockResolver {
  return {
    renderCustomBlock: renderFn,
    getCustomBlockStylesheet: (customType) => stylesheets[customType],
  };
}

describe('preRenderCustomBlocks', () => {
  it('stores email HTML and exports it without the canvas placeholder', async () => {
    const def = {
      type: 'sample', name: 'Sample',
      fields: [{ key: 'name', label: 'Name', type: 'text' as const }],
      template: '<p>email {{ name }}</p>',
      placeholderTemplate: '<p>canvas {{ name }}</p>',
    };
    const block = createCustomBlock(def);
    block.fieldValues.name = 'Ada';
    const registry = useBlockRegistry();
    registry.registerCustom(def, {} as never);
    const saved = createDefaultTemplateContent();
    saved.blocks = [block];
    await preRenderCustomBlocks(saved, {
      renderCustomBlock: registry.renderCustomBlock,
      getCustomBlockStylesheet: () => undefined,
    });
    expect(block.renderedHtml).toBe('<p>email Ada</p>');
    const mjml = await toMjmlForInstance({
      getContent: () => saved,
      renderCustomBlock: registry.renderCustomBlock,
    });
    expect(mjml).toContain('<p>email Ada</p>');
    expect(mjml).not.toContain('canvas Ada');
  });
  it("copies the definition's stylesheet onto each custom block, nested ones included", async () => {
    const top = createCustom('banner', 'top');
    const nested = createCustom('banner', 'nested');
    const plain = createCustom('plain', 'plain');
    const section = createSectionBlock({ columns: '1', children: [[nested, plain]] });
    const render = vi.fn().mockResolvedValue('<p>x</p>');

    await preRenderCustomBlocks(
      content([top, section]),
      registry(render, { banner: '.tplc-banner-a { color: red; }' }),
    );

    expect(top.renderedStylesheet).toBe('.tplc-banner-a { color: red; }');
    expect(nested.renderedStylesheet).toBe('.tplc-banner-a { color: red; }');
    expect('renderedStylesheet' in plain).toBe(false);
  });

  it('removes a stale copy when the definition has none, and skips whitespace-only CSS', async () => {
    const stale = { ...createCustom('banner', 'stale'), renderedStylesheet: '.old {}' };
    const blank = createCustom('blank', 'blank');
    const render = vi.fn().mockResolvedValue('<p>x</p>');

    await preRenderCustomBlocks(content([stale, blank]), registry(render, { blank: '  \n ' }));

    expect('renderedStylesheet' in stale).toBe(false);
    expect('renderedStylesheet' in blank).toBe(false);
  });

  it('populates renderedHtml on top-level custom blocks', async () => {
    const custom = createCustom('banner');
    const render = vi.fn().mockResolvedValue('<div>banner html</div>');

    await preRenderCustomBlocks(content([custom]), registry(render));

    expect(custom.renderedHtml).toBe('<div>banner html</div>');
    expect(render).toHaveBeenCalledWith(custom);
  });

  it('leaves non-custom blocks untouched', async () => {
    const title = createTitleBlock() as TitleBlock;
    const render = vi.fn();

    await preRenderCustomBlocks(content([title]), registry(render));

    expect(render).not.toHaveBeenCalled();
    expect('renderedHtml' in title).toBe(false);
  });

  it('swallows per-block render errors and stores a comment placeholder', async () => {
    const custom = createCustom('broken');
    const render = vi.fn().mockRejectedValue(new Error('boom'));

    await preRenderCustomBlocks(content([custom]), registry(render));

    expect(custom.renderedHtml).toBe(
      '<!-- Custom block render error -->',
    );
  });

  it('renders custom blocks nested inside section columns (recursion)', async () => {
    const nested = createCustom('nested', 'nested-1');
    const section = createSectionBlock() as SectionBlock;
    section.children = [[nested], []];
    const render = vi.fn().mockResolvedValue('<span>nested</span>');

    await preRenderCustomBlocks(content([section]), registry(render));

    expect(nested.renderedHtml).toBe('<span>nested</span>');
    expect(render).toHaveBeenCalledWith(nested);
  });

  it('renders custom blocks that are direct wrapper children', async () => {
    const nested = createCustom('in-wrapper', 'w-1');
    const wrapper = createWrapperBlock({ children: [nested] });
    const render = vi.fn().mockResolvedValue('<span>wrapped</span>');

    await preRenderCustomBlocks(content([wrapper]), registry(render));

    expect(nested.renderedHtml).toBe('<span>wrapped</span>');
    expect(render).toHaveBeenCalledWith(nested);
  });

  it('renders custom blocks nested in a section that is a wrapper child', async () => {
    const nested = createCustom('nested-card', 'nested-card-1');
    const section = createSectionBlock() as SectionBlock;
    section.children = [[nested], []];
    const wrapper = createWrapperBlock({ children: [section] });
    const render = vi.fn().mockResolvedValue('<span>card-nested</span>');

    await preRenderCustomBlocks(content([wrapper]), registry(render));

    expect(nested.renderedHtml).toBe('<span>card-nested</span>');
    expect(render).toHaveBeenCalledWith(nested);
  });

  it('continues rendering remaining blocks after one block fails', async () => {
    const good = createCustom('good', 'g1');
    const bad = createCustom('bad', 'b1');
    const render = vi
      .fn()
      .mockResolvedValueOnce('<p>good</p>')
      .mockRejectedValueOnce(new Error('fail'));

    await preRenderCustomBlocks(content([good, bad]), registry(render));

    expect(good.renderedHtml).toBe('<p>good</p>');
    expect(bad.renderedHtml).toBe('<!-- Custom block render error -->');
  });

  it('does not let an imported custom type escape the error comment', async () => {
    const custom = createCustom('x --><img src=x onerror=alert(1)><!--');
    await preRenderCustomBlocks(
      content([custom]),
      registry(async () => {
        throw new Error('render failed');
      }),
    );
    expect(custom.renderedHtml).toBe('<!-- Custom block render error -->');
  });

  it('handles empty content without errors', async () => {
    const render = vi.fn();
    await preRenderCustomBlocks(content([]), registry(render));
    expect(render).not.toHaveBeenCalled();
  });
});
