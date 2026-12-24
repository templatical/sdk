import type { Block } from "@templatical/types";
import { HERO_PALETTE_TYPE } from "./heroShortcut";

/**
 * One palette allowlist entry: a built-in block type, the hero shortcut, or
 * a `custom:<type>` id. Derived from {@link Block}'s `type` plus the forms
 * the palette already accepts.
 */
export type PaletteEntry =
  Block["type"] | typeof HERO_PALETTE_TYPE | `custom:${string}`;

/**
 * Filters and reorders a candidate list of block-palette items against a
 * consumer-supplied `paletteBlocks` allowlist.
 *
 * Each `paletteBlocks` entry is a block-type key that must match a candidate's
 * `type`: a bare built-in type (e.g. `"image"`) or a prefixed custom type
 * (e.g. `"custom:qrcode"`). `"hero"` is a shortcut, not a block type: it
 * inserts a one-column section in hero mode with starter content. The
 * result's `items` contains exactly the candidates named in `paletteBlocks`, in
 * that order. Entries with no matching candidate (a typo, an unregistered
 * custom block, or `countdown` without an image URL provider) are
 * collected into `unknown` so the caller can warn and skip. A type listed more
 * than once is rendered once.
 *
 * When `paletteBlocks` is `undefined` the candidates are returned unchanged
 * (the default full palette). An empty array hides every entry, the same way
 * `templateSettings.fields: []` exposes no settings.
 */
export function resolvePaletteBlocks<T extends { type: string }>(
  candidates: T[],
  paletteBlocks: readonly PaletteEntry[] | undefined,
): { items: T[]; unknown: string[] } {
  if (paletteBlocks === undefined) {
    return { items: candidates, unknown: [] };
  }
  if (paletteBlocks.length === 0) {
    return { items: [], unknown: [] };
  }

  const byType = new Map(candidates.map((c) => [c.type, c]));
  const items: T[] = [];
  const unknown: string[] = [];
  const seen = new Set<string>();

  for (const entry of paletteBlocks) {
    if (seen.has(entry)) continue;
    seen.add(entry);

    const candidate = byType.get(entry);
    if (candidate) {
      items.push(candidate);
    } else {
      unknown.push(entry);
    }
  }

  return { items, unknown };
}
