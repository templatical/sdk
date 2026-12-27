import { describe, expect, it } from 'vitest';
import { createDefaultTemplateContent, createMenuBlock } from '@templatical/types';
import { renderBlock, renderToMjml } from '../src';
import { RenderContext } from '../src/render-context';

const ctx = new RenderContext({
  containerWidth: 600,
  customFonts: [],
  defaultFallback: 'Arial, sans-serif',
  allowHtmlBlocks: true,
});

describe('renderMenu', () => {
  it('renders menu items as anchor tags', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'Home', url: 'https://example.com', openInNewTab: false, bold: false, underline: false },
        { id: '2', text: 'About', url: 'https://example.com/about', openInNewTab: false, bold: false, underline: false },
      ],
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<a href="https://example.com"');
    expect(result).toContain('>Home</a>');
    expect(result).toContain('<a href="https://example.com/about"');
    expect(result).toContain('>About</a>');
  });

  it('returns empty for empty items', () => {
    const block = createMenuBlock({ items: [] });
    const result = renderBlock(block, ctx);
    expect(result).toBe('');
  });

  it('renders separator between items but not after the last', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'A', url: '/', openInNewTab: false, bold: false, underline: false },
        { id: '2', text: 'B', url: '/', openInNewTab: false, bold: false, underline: false },
        { id: '3', text: 'C', url: '/', openInNewTab: false, bold: false, underline: false },
      ],
      separator: '|',
      separatorColor: '#ccc',
    });
    const result = renderBlock(block, ctx);
    // Two separators for three items
    const separatorCount = (result.match(/color: #ccc/g) || []).length;
    expect(separatorCount).toBe(2);
  });

  it('applies per-item color override', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'Red', url: '/', openInNewTab: false, bold: false, underline: false, color: '#ff0000' },
      ],
      color: '#333333',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('color: #ff0000');
  });

  it('renders bold item with font-weight: bold', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'Bold', url: '/', openInNewTab: false, bold: true, underline: false },
      ],
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('font-weight: bold');
  });

  it('renders underline item with text-decoration: underline', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'Underlined', url: '/', openInNewTab: false, bold: false, underline: true },
      ],
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('text-decoration: underline');
  });

  it('renders bold and underline combo', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'BoldUnder', url: '/', openInNewTab: false, bold: true, underline: true },
      ],
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('font-weight: bold');
    expect(result).toContain('text-decoration: underline');
  });

  it('adds target="_blank" for openInNewTab', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'External', url: 'https://example.com', openInNewTab: true, bold: false, underline: false },
      ],
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('target="_blank"');
  });

  it('does not add target attribute when openInNewTab is false', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'Internal', url: '/', openInNewTab: false, bold: false, underline: false },
      ],
    });
    const result = renderBlock(block, ctx);
    expect(result).not.toContain('target=');
  });

  it('returns empty for hidden block', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'Hidden', url: '/', openInNewTab: false, bold: false, underline: false },
      ],
      visibility: { desktop: false, mobile: false },
    });
    const result = renderBlock(block, ctx);
    expect(result).toBe('');
  });

  describe('edge cases', () => {
    it('escapes HTML entities in item text', () => {
      const block = createMenuBlock({
        items: [
          { id: '1', text: 'A & B <script>', url: '/', openInNewTab: false, bold: false, underline: false },
        ],
      });
      const result = renderBlock(block, ctx);
      expect(result).toContain('A &amp; B &lt;script&gt;');
    });

    it('escapes special chars in URL', () => {
      const block = createMenuBlock({
        items: [
          { id: '1', text: 'Link', url: 'https://example.com/path?a=1&b="2"', openInNewTab: false, bold: false, underline: false },
        ],
      });
      const result = renderBlock(block, ctx);
      expect(result).toContain('href="https://example.com/path?a=1&amp;b=&quot;2&quot;"');
    });

    it('strips CSS property separators from separatorColor to prevent injection', () => {
      const block = createMenuBlock({
        items: [
          { id: '1', text: 'A', url: '/', openInNewTab: false, bold: false, underline: false },
          { id: '2', text: 'B', url: '/', openInNewTab: false, bold: false, underline: false },
        ],
        separator: '|',
        separatorColor: "red; background: url('http://attacker.example/log')",
      });
      const result = renderBlock(block, ctx);
      expect(result).not.toContain('; background');
      expect(result).not.toContain('red;');
    });

    it('strips CSS property separators from item.color to prevent injection', () => {
      const block = createMenuBlock({
        items: [
          {
            id: '1',
            text: 'A',
            url: '/',
            openInNewTab: false,
            bold: false,
            underline: false,
            color: "red; background: url('http://attacker.example/log')",
          },
        ],
      });
      const result = renderBlock(block, ctx);
      expect(result).not.toContain('; background');
      expect(result).not.toContain('red;');
    });

    it('single item has no separator', () => {
      const block = createMenuBlock({
        items: [
          { id: '1', text: 'Only', url: '/', openInNewTab: false, bold: false, underline: false },
        ],
        separator: '|',
      });
      const result = renderBlock(block, ctx);
      expect(result).toContain('>Only</a>');
      // Count separator occurrences — should be 0
      const separatorCount = (result.match(/\|/g) || []).length;
      expect(separatorCount).toBe(0);
    });
  });
});

describe('renderMenu classic Outlook layout', () => {
  const item = (id: string, text: string) => ({
    id,
    text,
    url: `/${text}`,
    openInNewTab: false,
    bold: true,
    underline: false,
  });

  function menu(overrides: Parameters<typeof createMenuBlock>[0] = {}) {
    return createMenuBlock({
      items: [item('1', 'agenda'), item('2', 'contact')],
      separator: '|',
      separatorColor: '#cccccc',
      spacing: 30,
      fontSize: 16,
      textAlign: 'right',
      ...overrides,
    });
  }

  it('lays the items out in Outlook-only cells with the gap as cell padding', () => {
    const result = renderBlock(menu(), ctx);
    const cell = 'font-size:16px;mso-line-height-alt:24px;';
    expect(result).toContain(
      '<div style="mso-line-height-alt:24px">' +
        `<!--[if mso]><table role="presentation" border="0" cellpadding="0" cellspacing="0" align="right" dir="ltr"><tr><td style="${cell}"><![endif]-->` +
        '<a href="/agenda" style="text-decoration: none; font-weight: bold">agenda</a>' +
        `<!--[if mso]></td><td style="${cell}padding:0 30px;"><![endif]-->` +
        '<span style="color: #cccccc; padding: 0 30px;">|</span>' +
        `<!--[if mso]></td><td style="${cell}"><![endif]-->` +
        '<a href="/contact" style="text-decoration: none; font-weight: bold">contact</a>' +
        '<!--[if mso]></td></tr></table><![endif]-->' +
        '</div>',
    );
  });

  it('gives every gap its own padded cell', () => {
    const result = renderBlock(
      menu({ items: [item('1', 'a'), item('2', 'b'), item('3', 'c')], spacing: 12 }),
      ctx,
    );
    expect(result.match(/padding:0 12px;"><!\[endif\]-->/g)).toHaveLength(2);
    expect(result.match(/<!--\[if mso\]><table /g)).toHaveLength(1);
  });

  it('keeps a one-item menu free of Outlook markup', () => {
    const result = renderBlock(menu({ items: [item('1', 'only')] }), ctx);
    expect(result).not.toContain('[if mso]');
    expect(result).toContain('<div style="mso-line-height-alt:24px"><a href="/only"');
  });

  it("declares the block's own font and colour on each cell", () => {
    const result = renderBlock(menu({ fontFamily: 'Georgia', color: '#112233' }), ctx);
    expect(result).toContain(
      '<td style="font-family:Georgia, serif;font-size:16px;mso-line-height-alt:24px;color:#112233;">',
    );
  });

  it("declares the template's text defaults when the block sets none", async () => {
    const content = {
      ...createDefaultTemplateContent(),
      blocks: [menu()],
    };
    content.settings = { ...content.settings, fontFamily: 'Verdana', textColor: '#445566' };
    const mjml = await renderToMjml(content);
    expect(mjml).toContain(
      '<td style="font-family:Verdana, sans-serif;font-size:16px;mso-line-height-alt:24px;color:#445566;padding:0 30px;">',
    );
  });

  it('orders the cells right to left in an RTL email', () => {
    const rtl = new RenderContext({
      containerWidth: 600,
      customFonts: [],
      defaultFallback: 'Arial, sans-serif',
      allowHtmlBlocks: true,
      customBlockHtml: new Map(),
      blockRenderers: {},
      contentDirection: 'rtl',
    });
    expect(renderBlock(menu(), rtl)).toContain('align="right" dir="rtl"');
  });

  it('escapes cell values so nothing closes the conditional comment', () => {
    const result = renderBlock(menu({ color: 'red--><b>x' }), ctx);
    expect(result).toContain('color:red--&gt;&lt;b&gt;x;');
    expect(result).not.toContain('red--><b>');
  });
});
