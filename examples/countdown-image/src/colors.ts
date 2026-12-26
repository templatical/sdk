/**
 * The colour spellings a Templatical editor stores, plus the shorter hex forms:
 * `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(r, g, b)`, `rgba(r, g, b, a)` and
 * `transparent`, case-insensitive. Channels are 0–255 and alpha 0–1, as the
 * SDK's `parseColor` reads them. The CSS text goes to the canvas unchanged.
 */
export type QueryColor = { css: string; alpha: number };

const HEX = /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i;
const NUMBER = /^(?:\d+(?:\.\d+)?|\.\d+)$/;

export function readColor(text: string): QueryColor | null {
  const value = text.trim().toLowerCase();
  if (value === "transparent") return { css: value, alpha: 0 };
  if (HEX.test(value))
    return {
      css: value,
      alpha: value.length === 9 ? parseInt(value.slice(7), 16) / 255 : 1,
    };
  const match = /^(rgba?)\(([^()]*)\)$/.exec(value);
  if (!match) return null;
  const parts = match[2].split(",").map((part) => part.trim());
  if (parts.length !== (match[1] === "rgba" ? 4 : 3)) return null;
  if (!parts.every((part) => NUMBER.test(part))) return null;
  const numbers = parts.map(Number);
  if (numbers.slice(0, 3).some((channel) => channel > 255)) return null;
  const alpha = numbers[3] ?? 1;
  if (alpha > 1) return null;
  return { css: value, alpha };
}
