import { describe, expect, it } from 'vitest';
import type { ColumnLayout } from '@templatical/types';
import { getWidthPixels } from '../src/columns';
import * as renderer from '../src';

describe('public entry', () => {
  it('keeps the column helpers and the paragraph gap off the semver surface', () => {
    expect('getWidthPixels' in renderer).toBe(false);
    expect('getWidthPercentages' in renderer).toBe(false);
    expect('resolveParagraphGap' in renderer).toBe(false);
  });
});

describe('getWidthPixels', () => {
  it('returns full width for single column', () => {
    expect(getWidthPixels('1', 600)).toEqual([600]);
  });

  it('returns half widths for two columns', () => {
    expect(getWidthPixels('2', 600)).toEqual([300, 300]);
  });

  it('returns third widths for three columns', () => {
    expect(getWidthPixels('3', 600)).toEqual([200, 200, 200]);
  });

  it('returns quarter widths for four columns', () => {
    expect(getWidthPixels('4', 600)).toEqual([150, 150, 150, 150]);
  });

  it('returns 1/3 and 2/3 for 1-2 layout', () => {
    expect(getWidthPixels('1-2', 600)).toEqual([200, 400]);
  });

  it('returns 2/3 and 1/3 for 2-1 layout', () => {
    expect(getWidthPixels('2-1', 600)).toEqual([400, 200]);
  });

  it('returns 25/75 pixels for 1-3 layout', () => {
    expect(getWidthPixels('1-3', 600)).toEqual([150, 450]);
  });

  it('returns 75/25 pixels for 3-1 layout', () => {
    expect(getWidthPixels('3-1', 600)).toEqual([450, 150]);
  });

  it('returns 25/50/25 pixels for 1-2-1 layout', () => {
    expect(getWidthPixels('1-2-1', 600)).toEqual([150, 300, 150]);
  });

  it('returns the full container for an unknown layout stored at runtime', () => {
    expect(getWidthPixels('bogus' as ColumnLayout, 600)).toEqual([600]);
  });

  it.each(['constructor', 'toString', '__proto__'] as const)(
    'uses the unknown-layout fallback for %s',
    (layout) => {
      const containerWidth = 640;
      expect(getWidthPixels(layout as ColumnLayout, containerWidth)).toEqual([
        containerWidth,
      ]);
    },
  );
});
