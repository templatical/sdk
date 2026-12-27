import { describe, expect, it, vi } from 'vitest';
import {
  createTitleBlock,
  createParagraphBlock,
  createImageBlock,
  createButtonBlock,
  createDividerBlock,
  createSpacerBlock,
  createHtmlBlock,
  createSocialBlock,
  createMenuBlock,
  createTableBlock,
  createSectionBlock,
  createCountdownBlock,
  createVideoBlock,
} from '@templatical/types';
import {
  HEADING_LEVEL_FONT_SIZE,
  TITLE_FONT_WEIGHT,
  TITLE_LINE_HEIGHT,
} from "@templatical/types/internal";
import type { Block, CustomBlock } from '@templatical/types';
import { renderBlock } from '../src';
import { RenderContext } from '../src/render-context';

const ctx = new RenderContext({
  containerWidth: 600,
  customFonts: [],
  defaultFallback: 'Arial, sans-serif',
  allowHtmlBlocks: true,
});

describe('renderBlock', () => {
  it('renders title block with heading tag and font size from level', () => {
    const block = createTitleBlock({ content: '<p>Hello</p>', level: 1, color: '#333', textAlign: 'center' });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-text');
    expect(result).toContain(`font-size="${HEADING_LEVEL_FONT_SIZE[1]}px"`);
    expect(result).toContain('color="#333"');
    expect(result).toContain('<h1');
    expect(result).toContain('Hello');
    expect(result).toContain('</h1>');
  });

  it('writes the shared title line height onto the mj-text', () => {
    const block = createTitleBlock({ content: '<p>Hello</p>', level: 2 });
    const result = renderBlock(block, ctx);
    expect(TITLE_LINE_HEIGHT).toBe(1.3);
    expect(result).toContain(`line-height="${TITLE_LINE_HEIGHT}"`);
  });

  it('writes the shared title font weight onto the heading', () => {
    const block = createTitleBlock({ content: '<p>Hello</p>', level: 2 });
    const result = renderBlock(block, ctx);
    expect(TITLE_FONT_WEIGHT).toBe(700);
    expect(result).toMatch(/<h2 style="[^"]*font-weight:700[^"]*">Hello<\/h2>/);
  });

  it('renders title block level 3 with correct font size', () => {
    const block = createTitleBlock({ content: '<p>Subheading</p>', level: 3 });
    const result = renderBlock(block, ctx);
    expect(result).toContain(`font-size="${HEADING_LEVEL_FONT_SIZE[3]}px"`);
    expect(result).toContain('<h3');
    expect(result).toContain('</h3>');
  });

  it('renders paragraph block with content pass-through', () => {
    const block = createParagraphBlock({ content: '<p>Hello</p>' });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-text');
    expect(result).toContain('<p style="mso-line-height-alt:21px">Hello</p>');
    // Paragraph does not have block-level font-size or color attributes
    expect(result).not.toContain('font-size=');
    expect(result).not.toContain('color=');
  });

  it('renders paragraph block with merge tags converted', () => {
    const block = createParagraphBlock({
      content: 'Hi <span data-merge-tag="{{name}}">Name</span>',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('Hi {{name}}');
    expect(result).not.toContain('data-merge-tag');
  });

  it('renders image block', () => {
    const block = createImageBlock({ src: 'https://example.com/img.png', alt: 'Test', width: 300 });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-image');
    expect(result).toContain('src="https://example.com/img.png"');
    expect(result).toContain('alt="Test"');
    expect(result).toContain('width="300px"');
  });

  it('renders image block with full width', () => {
    const block = createImageBlock({ src: 'https://example.com/img.png', width: 'full' });
    const result = renderBlock(block, ctx);
    expect(result).toContain('width="600px"');
  });

  // MJML's `height` is a Unit attribute accepting only px or `auto`; a bare
  // number fails validation and the attribute is dropped, so the px suffix is
  // load-bearing. Omitting the attribute entirely is what selects MJML's own
  // `auto`, which keeps the image's aspect ratio.
  it('renders image block with an explicit height in px', () => {
    const block = createImageBlock({ src: 'https://example.com/img.png', width: 300, height: 180 });
    const result = renderBlock(block, ctx);
    expect(result).toContain('height="180px"');
  });

  it('omits the height attribute on an image block with no height', () => {
    const block = createImageBlock({ src: 'https://example.com/img.png', width: 300 });
    const result = renderBlock(block, ctx);
    expect(result).not.toContain('height=');
  });

  it('renders image block with link', () => {
    const block = createImageBlock({
      src: 'https://example.com/img.png',
      linkUrl: 'https://example.com',
      linkOpenInNewTab: true,
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('href="https://example.com"');
    expect(result).toContain('target="_blank"');
  });

  it('renders button block', () => {
    const block = createButtonBlock({
      text: 'Click Me',
      url: 'https://example.com',
      backgroundColor: '#007bff',
      textColor: '#fff',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-button');
    expect(result).toContain('Click Me');
    expect(result).toContain('href="https://example.com"');
    expect(result).toContain('background-color="#007bff"');
    expect(result).toContain('color="#fff"');
  });

  it('writes the shared button line height onto mj-button', () => {
    const block = createButtonBlock({ text: 'Click Me', fontSize: 16 });
    const result = renderBlock(block, ctx);
    expect(result).toContain('font-size="16px"');
    expect(result).toContain('line-height="120%"');
  });

  it('writes a stored line height as a percentage rounded to two decimals', () => {
    const base = { text: 'Click Me', url: 'https://example.com', fontSize: 16 };
    const omitted = renderBlock(createButtonBlock(base), ctx);
    expect(omitted).toContain('line-height="120%"');
    expect(renderBlock(createButtonBlock({ ...base, lineHeight: 1.2 }), ctx)).toBe(
      omitted,
    );
    expect(renderBlock(createButtonBlock({ ...base, lineHeight: Number.NaN }), ctx)).toBe(
      omitted,
    );
    expect(renderBlock(createButtonBlock({ ...base, lineHeight: 0 }), ctx)).toBe(omitted);
    expect(renderBlock(createButtonBlock({ ...base, lineHeight: 2 }), ctx)).toContain(
      'line-height="200%"',
    );
    expect(renderBlock(createButtonBlock({ ...base, lineHeight: 1.25 }), ctx)).toContain(
      'line-height="125%"',
    );
    expect(renderBlock(createButtonBlock({ ...base, lineHeight: 1.255 }), ctx)).toContain(
      'line-height="125.5%"',
    );
  });

  it('renders a full-width button as width="100%"', () => {
    const block = createButtonBlock({ text: 'Click Me', width: 'full' });
    const result = renderBlock(block, ctx);
    expect(result).toContain('width="100%"');
  });

  it('renders a fixed-width button in px', () => {
    const block = createButtonBlock({ text: 'Click Me', width: 240 });
    const result = renderBlock(block, ctx);
    expect(result).toContain('width="240px"');
  });

  it('marks a full-width button with the tpl-button-full class', () => {
    const block = createButtonBlock({ text: 'Click Me', width: 'full' });
    expect(renderBlock(block, ctx)).toContain('css-class="tpl-button-full"');
  });

  it('merges tpl-button-full into the visibility css-class', () => {
    const block = createButtonBlock({
      text: 'Click Me',
      width: 'full',
      visibility: { desktop: true, mobile: false },
    });
    const result = renderBlock(block, ctx);
    // MJML keeps only one `css-class` per element — so visibility shares it.
    expect(result).toContain('css-class="tpl-hide-mobile tpl-button-full"');
    expect(result.match(/css-class=/g)).toHaveLength(1);
  });

  it.each([
    ['a px width', 240],
    ['no width', undefined],
  ] as const)('gives a button with %s no tpl-button-full class', (_label, width) => {
    const block = createButtonBlock({ text: 'Click Me', width });
    expect(renderBlock(block, ctx)).not.toContain('tpl-button-full');
  });

  it.each([
    ['40%', 'width="40%"'],
    ['33.33%', 'width="33.33%"'],
    ['100%', 'width="100%"'],
  ] as const)('writes a %s button width as that percentage and fills the link', (width, attr) => {
    const result = renderBlock(createButtonBlock({ text: 'Click Me', width }), ctx);
    expect(result).toContain(attr);
    expect(result).not.toContain(`${width}px`);
    expect(result).toContain('css-class="tpl-button-full"');
  });

  it.each(['0%', '150%', 'abc'] as const)(
    'emits no width and no tpl-button-full class for %s',
    (width) => {
      const result = renderBlock(createButtonBlock({ text: 'Click Me', width }), ctx);
      expect(result).not.toContain('width=');
      expect(result).not.toContain('tpl-button-full');
    },
  );

  it('keeps full, px and omitted button widths', () => {
    const full = renderBlock(createButtonBlock({ text: 'Click Me', width: 'full' }), ctx);
    expect(full).toContain('width="100%"');
    expect(full).toContain('css-class="tpl-button-full"');
    expect(full).not.toContain('width="full"');

    const px = renderBlock(createButtonBlock({ text: 'Click Me', width: 240 }), ctx);
    expect(px).toContain('width="240px"');
    expect(px).not.toContain('tpl-button-full');

    const fit = renderBlock(createButtonBlock({ text: 'Click Me' }), ctx);
    expect(fit).not.toContain('width=');
    expect(fit).not.toContain('tpl-button-full');
  });

  it('renders button alignment', () => {
    for (const align of ['left', 'center', 'right'] as const) {
      const block = createButtonBlock({ text: 'Click Me', align });
      expect(renderBlock(block, ctx)).toContain(`align="${align}"`);
    }
  });

  it('falls back to center for a button stored without align', () => {
    const block = createButtonBlock({ text: 'Click Me' });
    // Templates predating the field carry no `align` at all.
    delete (block as { align?: unknown }).align;
    expect(renderBlock(block, ctx)).toContain('align="center"');
  });

  it('renders divider block', () => {
    const block = createDividerBlock({ color: '#ccc', thickness: 2, lineStyle: 'dashed' });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-divider');
    expect(result).toContain('border-color="#ccc"');
    expect(result).toContain('border-width="2px"');
    expect(result).toContain('border-style="dashed"');
  });

  it('renders spacer block', () => {
    const block = createSpacerBlock({ height: 40 });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-spacer');
    expect(result).toContain('height="40px"');
  });

  it('renders html block', () => {
    const block = createHtmlBlock({ content: '<div>Custom HTML</div>' });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-text');
    expect(result).toContain('<div>Custom HTML</div>');
  });

  it('emits explicit padding on html block mj-text from block.styles.padding', () => {
    const block = createHtmlBlock({
      content: '<div>x</div>',
      styles: {
        padding: { top: 5, right: 10, bottom: 15, left: 20 },
      },
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('padding="5px 10px 15px 20px"');
  });

  it('emits container-background-color on html block when set', () => {
    const block = createHtmlBlock({
      content: '<div>x</div>',
      styles: {
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        backgroundColor: '#fafafa',
      },
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('container-background-color="#fafafa"');
  });

  it('returns empty for html block when not allowed', () => {
    const noHtmlCtx = new RenderContext({
      containerWidth: 600,
      customFonts: [],
      defaultFallback: 'Arial, sans-serif',
      allowHtmlBlocks: false,
    });
    const block = createHtmlBlock({ content: '<div>Custom</div>' });
    const result = renderBlock(block, noHtmlCtx);
    expect(result).toBe('');
  });

  it('renders social icons block', () => {
    const block = createSocialBlock({
      icons: [
        { id: '1', platform: 'facebook', url: 'https://facebook.com' },
        { id: '2', platform: 'twitter', url: 'https://twitter.com' },
      ],
      iconStyle: 'solid',
      iconSize: 'medium',
    });
    const result = renderBlock(block, ctx);
    // Smoke test: dispatch works — detail assertions in social.test.ts
    expect(result).toContain('<mj-social');
  });

  it('renders menu block', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'Home', url: '/', openInNewTab: false, bold: false, underline: false },
        { id: '2', text: 'About', url: '/about', openInNewTab: true, bold: true, underline: false },
      ],
      separator: '|',
      separatorColor: '#ccc',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-text');
    expect(result).toContain('Home');
    expect(result).toContain('About');
    expect(result).toContain('|');
    expect(result).toContain('target="_blank"');
  });

  it('renders table block', () => {
    const block = createTableBlock();
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-text');
    expect(result).toContain('<table');
    expect(result).toContain('<tr>');
    expect(result).toContain('<th');
  });

  it('returns empty for blocks hidden on all viewports', () => {
    const block = createParagraphBlock({
      visibility: { desktop: false, mobile: false },
    });
    const result = renderBlock(block, ctx);
    expect(result).toBe('');
  });

  it('adds visibility css classes alongside the rich-text class', () => {
    const block = createParagraphBlock({
      visibility: { desktop: false, mobile: true },
    });
    const result = renderBlock(block, ctx);
    // A paragraph always carries `tpl-rich-text` plus its per-gap class, and
    // MJML keeps only one `css-class` per element — so visibility shares it.
    expect(result).toContain(
      'css-class="tpl-hide-desktop tpl-rich-text tpl-rich-text-8"',
    );
  });

  it('renders section with columns', () => {
    const child = createParagraphBlock({ content: '<p>Column content</p>' });
    const block = createSectionBlock({
      columns: '2',
      children: [[child], []],
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-section');
    expect(result).toContain('<mj-column width="50%"');
    expect(result).toContain('Column content');
    expect(result).toContain('&nbsp;');
  });

  it('wraps columns in mj-group when stackOnMobile is false', () => {
    const block = createSectionBlock({
      columns: '2',
      stackOnMobile: false,
      children: [
        [createParagraphBlock({ content: '<p>Left</p>' })],
        [createParagraphBlock({ content: '<p>Right</p>' })],
      ],
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-group>');
    expect(result).toContain('</mj-group>');
    expect(result).toContain('<mj-column width="50%"');
    expect(result).toContain('Left');
    expect(result).toContain('Right');
  });

  it('does not wrap columns in mj-group when stackOnMobile is unset', () => {
    const block = createSectionBlock({
      columns: '2',
      children: [
        [createParagraphBlock({ content: '<p>Left</p>' })],
        [createParagraphBlock({ content: '<p>Right</p>' })],
      ],
    });
    const result = renderBlock(block, ctx);
    expect(result).not.toContain('<mj-group>');
    expect(result).toContain('<mj-column width="50%"');
  });

  it('does not wrap columns in mj-group when stackOnMobile is explicitly true', () => {
    const block = createSectionBlock({
      columns: '2',
      stackOnMobile: true,
      children: [[createParagraphBlock({ content: '<p>Left</p>' })], []],
    });
    expect(renderBlock(block, ctx)).not.toContain('<mj-group>');
  });

  it('does not emit mj-group for a single-column section even when stackOnMobile is false', () => {
    const block = createSectionBlock({
      columns: '1',
      stackOnMobile: false,
      children: [[createParagraphBlock({ content: '<p>Only</p>' })]],
    });
    expect(renderBlock(block, ctx)).not.toContain('<mj-group>');
  });

  it('renders empty string for empty menu', () => {
    const block = createMenuBlock({ items: [] });
    expect(renderBlock(block, ctx)).toBe('');
  });

  it('renders empty string for empty html content', () => {
    const block = createHtmlBlock({ content: '' });
    expect(renderBlock(block, ctx)).toBe('');
  });

  // Both cases below assert the marker rather than `''`: a block that silently
  // disappears reaches recipients as a gap in the email with nothing anywhere
  // explaining why. See `src/unrenderable.ts`.
  it('emits the unrenderable marker for a countdown block with no countdown image URL', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const block = createCountdownBlock();
    const result = renderBlock(block, ctx);
    expect(result).toBe(
      `<mj-raw><!-- templatical:unrenderable-block type="countdown" id="${block.id}" --></mj-raw>`,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('No renderer for block type "countdown"');
    warn.mockRestore();
  });

  it('emits the unrenderable marker for an unknown/invalid block type', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const block = {
      id: '1',
      type: 'nonexistent' as never,
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    } as Block;
    const result = renderBlock(block, ctx);
    expect(result).toBe(
      '<mj-raw><!-- templatical:unrenderable-block type="nonexistent" id="1" --></mj-raw>',
    );
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('renders nothing (and does not warn) for an unrenderable block hidden on every viewport', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const block = createCountdownBlock({
      visibility: { desktop: false, mobile: false },
    });
    expect(renderBlock(block, ctx)).toBe('');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('renders custom block with renderedHtml', () => {
    const block: CustomBlock = {
      id: '1',
      type: 'custom',
      customType: 'product-card',
      fieldValues: {},
      renderedHtml: '<div>Custom Content</div>',
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    };
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-text');
    expect(result).toContain('<div>Custom Content</div>');
  });

  it('returns empty string for custom block without renderedHtml', () => {
    const block: CustomBlock = {
      id: '1',
      type: 'custom',
      customType: 'product-card',
      fieldValues: {},
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    };
    const result = renderBlock(block, ctx);
    expect(result).toBe('');
  });

  it('returns empty string for custom block with empty renderedHtml', () => {
    const block: CustomBlock = {
      id: '1',
      type: 'custom',
      customType: 'product-card',
      fieldValues: {},
      renderedHtml: '',
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    };
    const result = renderBlock(block, ctx);
    expect(result).toBe('');
  });

  it('returns empty string for custom block hidden on all viewports', () => {
    const block: CustomBlock = {
      id: '1',
      type: 'custom',
      customType: 'product-card',
      fieldValues: {},
      renderedHtml: '<div>Content</div>',
      visibility: { desktop: false, mobile: false },
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    };
    const result = renderBlock(block, ctx);
    expect(result).toBe('');
  });

  it('adds visibility classes to custom block', () => {
    const block: CustomBlock = {
      id: '1',
      type: 'custom',
      customType: 'product-card',
      fieldValues: {},
      renderedHtml: '<div>Content</div>',
      visibility: { desktop: false, mobile: true },
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    };
    const result = renderBlock(block, ctx);
    expect(result).toContain('css-class="tpl-hide-desktop"');
  });

  it('emits explicit padding on custom block mj-text from block.styles.padding', () => {
    const block: CustomBlock = {
      id: '1',
      type: 'custom',
      customType: 'product-card',
      fieldValues: {},
      renderedHtml: '<div>Content</div>',
      styles: { padding: { top: 5, right: 10, bottom: 15, left: 20 } },
    };
    const result = renderBlock(block, ctx);
    expect(result).toContain('padding="5px 10px 15px 20px"');
  });

  it('emits zero padding on custom block mj-text when block.styles.padding is zeroed', () => {
    const block: CustomBlock = {
      id: '1',
      type: 'custom',
      customType: 'product-card',
      fieldValues: {},
      renderedHtml: '<div>Content</div>',
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    };
    const result = renderBlock(block, ctx);
    expect(result).toContain('padding="0px 0px 0px 0px"');
  });

  it('emits container-background-color on custom block when set', () => {
    const block: CustomBlock = {
      id: '1',
      type: 'custom',
      customType: 'product-card',
      fieldValues: {},
      renderedHtml: '<div>Content</div>',
      styles: {
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        backgroundColor: '#fafafa',
      },
    };
    const result = renderBlock(block, ctx);
    expect(result).toContain('container-background-color="#fafafa"');
  });

  it('renders video block with YouTube URL', () => {
    const block = createVideoBlock({
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      alt: 'Video',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<mj-image');
    expect(result).toContain('img.youtube.com/vi/dQw4w9WgXcQ');
    expect(result).toContain('href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"');
  });

  it('renders video block with custom thumbnail', () => {
    const block = createVideoBlock({
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      thumbnailUrl: 'https://example.com/thumb.jpg',
      alt: 'My Video',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('src="https://example.com/thumb.jpg"');
  });

  it('renders video block with an explicit height in px', () => {
    const block = createVideoBlock({
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      height: 220,
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('height="220px"');
  });

  it('omits the height attribute on a video block with no height', () => {
    const block = createVideoBlock({ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
    const result = renderBlock(block, ctx);
    expect(result).not.toContain('height=');
  });

  it('returns empty string for video block with no URL and no thumbnail', () => {
    const block = createVideoBlock({ url: '', thumbnailUrl: '' });
    const result = renderBlock(block, ctx);
    expect(result).toBe('');
  });

  it('returns empty for title block hidden on all viewports', () => {
    const block = createTitleBlock({
      content: '<p>Hidden</p>',
      visibility: { desktop: false, mobile: false },
    });
    expect(renderBlock(block, ctx)).toBe('');
  });

  it('returns empty for button block hidden on all viewports', () => {
    const block = createButtonBlock({
      visibility: { desktop: false, mobile: false },
    });
    expect(renderBlock(block, ctx)).toBe('');
  });

  it('returns empty for image block hidden on all viewports', () => {
    const block = createImageBlock({
      visibility: { desktop: false, mobile: false },
    });
    expect(renderBlock(block, ctx)).toBe('');
  });

  it('returns empty for spacer block hidden on all viewports', () => {
    const block = createSpacerBlock({
      visibility: { desktop: false, mobile: false },
    });
    expect(renderBlock(block, ctx)).toBe('');
  });

  it('returns empty for divider block hidden on all viewports', () => {
    const block = createDividerBlock({
      visibility: { desktop: false, mobile: false },
    });
    expect(renderBlock(block, ctx)).toBe('');
  });

  it('returns empty for html block hidden on all viewports', () => {
    const block = createHtmlBlock({
      content: '<div>Hidden</div>',
      visibility: { desktop: false, mobile: false },
    });
    expect(renderBlock(block, ctx)).toBe('');
  });

  it('returns empty for section block hidden on all viewports', () => {
    const child = createParagraphBlock({ content: '<p>Hidden</p>' });
    const block = createSectionBlock({
      children: [[child]],
      visibility: { desktop: false, mobile: false },
    });
    expect(renderBlock(block, ctx)).toBe('');
  });

  it('section filters out html blocks when html is not allowed', () => {
    const noHtmlCtx = new RenderContext({
      containerWidth: 600,
      customFonts: [],
      defaultFallback: 'Arial, sans-serif',
      allowHtmlBlocks: false,
    });
    const htmlChild = createHtmlBlock({ content: '<div>Custom</div>' });
    const textChild = createParagraphBlock({ content: '<p>Visible</p>' });
    const block = createSectionBlock({
      children: [[htmlChild, textChild]],
    });
    const result = renderBlock(block, noHtmlCtx);
    expect(result).toContain('Visible');
    expect(result).not.toContain('Custom');
  });

  it('title renders font-family when specified', () => {
    const block = createTitleBlock({
      content: '<p>Hello</p>',
      fontFamily: 'Georgia, serif',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('font-family="Georgia, serif"');
  });

  it('button renders font-family when specified', () => {
    const block = createButtonBlock({
      fontFamily: 'Verdana, sans-serif',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('font-family="Verdana, sans-serif"');
  });

  it('menu renders font-family when specified', () => {
    const block = createMenuBlock({
      items: [
        { id: '1', text: 'Home', url: '/', openInNewTab: false, bold: false, underline: false },
      ],
      fontFamily: 'Courier New, monospace',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('font-family="Courier New, monospace"');
  });

  it('table renders font-family when specified', () => {
    const block = createTableBlock({
      fontFamily: 'Times New Roman, serif',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('font-family="Times New Roman, serif"');
  });
});
