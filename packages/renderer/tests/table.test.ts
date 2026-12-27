import { describe, expect, it } from 'vitest';
import { createDefaultTemplateContent, createParagraphBlock, createTableBlock } from '@templatical/types';
import mjml2html from 'mjml';
import type { TableRow } from '@templatical/types';
import { renderBlock, renderToMjml } from '../src';
import { RenderContext } from '../src/render-context';

const ctx = new RenderContext({
  containerWidth: 600,
  customFonts: [],
  defaultFallback: 'Arial, sans-serif',
  allowHtmlBlocks: true,
});

function makeRows(data: string[][]): TableRow[] {
  return data.map((cells, ri) => ({
    id: `row-${ri}`,
    cells: cells.map((content, ci) => ({
      id: `cell-${ri}-${ci}`,
      content,
    })),
  }));
}

describe('renderTable', () => {
  it('renders a table with rows and cells', () => {
    const block = createTableBlock({
      rows: makeRows([
        ['Name', 'Age'],
        ['Alice', '30'],
      ]),
      hasHeaderRow: false,
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<table');
    expect(result).toContain('<tr>');
    expect(result).toContain('Alice');
    expect(result).toContain('30');
  });

  it('returns empty for empty rows', () => {
    const block = createTableBlock({ rows: [] });
    const result = renderBlock(block, ctx);
    expect(result).toBe('');
  });

  it('renders header row with th tags', () => {
    const block = createTableBlock({
      rows: makeRows([
        ['Header1', 'Header2'],
        ['Data1', 'Data2'],
      ]),
      hasHeaderRow: true,
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<th');
    expect(result).toContain('Header1');
    expect(result).toContain('Header2');
  });

  it('applies header background color', () => {
    const block = createTableBlock({
      rows: makeRows([
        ['H1', 'H2'],
        ['D1', 'D2'],
      ]),
      hasHeaderRow: true,
      headerBackgroundColor: '#eeeeee',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('background-color: #eeeeee');
  });

  it('renders non-header rows with td tags', () => {
    const block = createTableBlock({
      rows: makeRows([
        ['H1'],
        ['D1'],
      ]),
      hasHeaderRow: true,
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('<td');
    expect(result).toContain('D1');
  });

  it('applies border styling from block properties', () => {
    const block = createTableBlock({
      rows: makeRows([['A']]),
      hasHeaderRow: false,
      borderColor: '#ff0000',
      borderWidth: 2,
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('border: 2px solid #ff0000');
  });

  it('strips CSS property separators from borderColor to prevent injection', () => {
    const block = createTableBlock({
      rows: makeRows([['A']]),
      hasHeaderRow: false,
      borderColor: "red; background: url('http://attacker.example/log')",
      borderWidth: 1,
    });
    const result = renderBlock(block, ctx);
    // The injected `;` must not survive — without it the rest of the
    // attacker payload becomes a malformed CSS value that browsers reject.
    expect(result).not.toContain('; background');
    expect(result).not.toContain('red;');
  });

  it('strips CSS property separators from headerBackgroundColor to prevent injection', () => {
    const block = createTableBlock({
      rows: makeRows([
        ['H'],
        ['D'],
      ]),
      hasHeaderRow: true,
      headerBackgroundColor: '#eee; visibility: hidden',
    });
    const result = renderBlock(block, ctx);
    expect(result).not.toContain('; visibility');
    expect(result).not.toContain('#eee;');
  });

  it('applies cell padding from block properties', () => {
    const block = createTableBlock({
      rows: makeRows([['A']]),
      hasHeaderRow: false,
      cellPadding: 12,
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('padding: 12px');
  });

  it('converts merge tags in cell content and the tag survives escaping', () => {
    const block = createTableBlock({
      rows: makeRows([
        ['Hi <span data-merge-tag="{{name}}">Name</span>'],
      ]),
      hasHeaderRow: false,
    });
    const result = renderBlock(block, ctx);
    // Merge-tag spans are resolved before escaping, and `{`/`}` are not
    // escaped, so the `{{name}}` placeholder passes through intact.
    expect(result).toContain('Hi {{name}}');
    expect(result).not.toContain('data-merge-tag');
    expect(result).not.toContain('&lt;span');
  });

  it('returns empty for hidden block', () => {
    const block = createTableBlock({
      visibility: { desktop: false, mobile: false },
    });
    const result = renderBlock(block, ctx);
    expect(result).toBe('');
  });

  it('sets font-size and color from block properties', () => {
    const block = createTableBlock({
      rows: makeRows([['X']]),
      hasHeaderRow: false,
      fontSize: 18,
      color: '#111111',
    });
    const result = renderBlock(block, ctx);
    expect(result).toContain('font-size="18px"');
    expect(result).toContain('color="#111111"');
  });

  describe('edge cases', () => {
    it('keeps escaped characters in cell content escaped', () => {
      const block = createTableBlock({
        rows: makeRows([['Price: $10 &amp; &lt;free&gt;']]),
        hasHeaderRow: false,
      });
      const result = renderBlock(block, ctx);
      expect(result).toContain('<td style="');
      expect(result).toContain('>Price: $10 &amp; &lt;free&gt;</td>');
    });

    it('renders inline markup in cell content as markup', () => {
      const block = createTableBlock({
        rows: makeRows([['<b>Weight</b><br>kg']]),
        hasHeaderRow: false,
      });
      const result = renderBlock(block, ctx);
      expect(result).toContain('><b>Weight</b><br>kg</td>');
    });

    it('expands a custom font named inside a cell to its fallback stack', async () => {
      const template = createDefaultTemplateContent();
      const block = createTableBlock({
        rows: makeRows([['<span style="font-family: Montserrat">x</span>']]),
        hasHeaderRow: false,
      });
      const mjml = await renderToMjml(
        { ...template, blocks: [block] },
        {
          customFonts: [
            { name: 'Montserrat', url: 'https://fonts.example.com/m.css', fallback: 'Arial, sans-serif' },
          ],
        },
      );
      expect(mjml).toContain(
        `<span style="font-family: 'Montserrat', Arial, sans-serif">x</span>`,
      );
    });

    it('renders single-cell table', () => {
      const block = createTableBlock({
        rows: makeRows([['Only cell']]),
        hasHeaderRow: false,
      });
      const result = renderBlock(block, ctx);
      expect(result).toContain('<td');
      expect(result).toContain('Only cell');
    });

    it('renders header row even with single row', () => {
      const block = createTableBlock({
        rows: makeRows([['Header']]),
        hasHeaderRow: true,
      });
      const result = renderBlock(block, ctx);
      expect(result).toContain('<th');
    });

    it('borderWidth zero produces no visible border', () => {
      const block = createTableBlock({
        rows: makeRows([['A']]),
        hasHeaderRow: false,
        borderWidth: 0,
      });
      const result = renderBlock(block, ctx);
      expect(result).toContain('border: 0px solid');
    });
  });
});

describe('merge-tag values in a table cell', () => {
  const imgSpan =
    '<span data-merge-tag="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;">x</span>';
  const mjImageSpan =
    '<span data-logic-merge-tag="&lt;/mj-text&gt;&lt;mj-image src=&quot;https://evil.test/x&quot; /&gt;">IF</span>';

  function cellMjml(content: string): string {
    return renderBlock(createTableBlock({ rows: makeRows([[content]]) }), ctx);
  }

  it('escapes a value that decodes to an element', () => {
    const mjml = cellMjml(imgSpan);
    expect(mjml).toContain('"&gt;&lt;img src=x onerror=alert(1)&gt;</th>');
    expect(mjml).not.toContain('<img');
  });

  it('escapes a logic value that would close the mj-text', () => {
    const mjml = cellMjml(mjImageSpan);
    expect(mjml).toContain(
      '&lt;/mj-text&gt;&lt;mj-image src="https://evil.test/x" /&gt;</th>',
    );
    expect(mjml).not.toContain('<mj-image');
  });

  it('keeps a plain token and a quoted default raw', () => {
    const mjml = cellMjml(
      '<span data-merge-tag="{{ email }}">Email</span> <span data-merge-tag="{{ x|default(\'y\') }}">X</span>',
    );
    expect(mjml).toContain(">{{ email }} {{ x|default('y') }}</th>");
  });

  it('leaves a paragraph with the same span unescaped', () => {
    const mjml = renderBlock(createParagraphBlock({ content: `<p>${imgSpan}</p>` }), ctx);
    expect(mjml).toContain('"><img src=x onerror=alert(1)>');
  });

  it('compiles the hostile cell to text, not an element', async () => {
    const content = {
      ...createDefaultTemplateContent(),
      blocks: [createTableBlock({ rows: makeRows([[imgSpan, mjImageSpan]]) })],
    };
    const result = await mjml2html(await renderToMjml(content));
    expect(result.errors).toEqual([]);
    expect(result.html).not.toContain('<img src=x');
    expect(result.html).not.toMatch(/<img[^>]*evil\.test/);
    expect(result.html).toContain('&lt;/mj-text&gt;&lt;mj-image src=');
    expect(result.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });
});
