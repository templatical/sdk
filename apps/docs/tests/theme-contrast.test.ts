import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  join(import.meta.dirname, "../.vitepress/theme/custom.css"),
  "utf8",
);

type Rgb = readonly [number, number, number];

/** A `--vp-c-brand-N` value from the given block, as sRGB. */
function brand(block: ":root" | ".dark", n: 1 | 2 | 3): Rgb {
  const start = css.indexOf(`${block} {`);
  const body = css.slice(start, css.indexOf("}", start));
  const match = new RegExp(
    `--vp-c-brand-${n}: oklch\\(([\\d.]+)% ([\\d.]+) ([\\d.]+)\\)`,
  ).exec(body);
  if (start === -1 || !match) throw new Error(`no ${block} brand-${n}`);
  return oklchToSrgb(
    Number(match[1]) / 100,
    Number(match[2]),
    Number(match[3]),
  );
}

function oklchToSrgb(L: number, C: number, h: number): Rgb {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return linear.map((c) => {
    const v = Math.min(1, Math.max(0, c));
    return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  }) as unknown as Rgb;
}

const hex = (value: string): Rgb =>
  [1, 3, 5].map(
    (i) => parseInt(value.slice(i, i + 2), 16) / 255,
  ) as unknown as Rgb;

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// VitePress's own backgrounds and button text (theme-default vars.css).
const WHITE = hex("#ffffff");
const DARK_BG = hex("#1b1b1f");

describe("docs theme contrast", () => {
  it.each([1, 2] as const)(
    "light brand-%i holds 4.5:1 as link text on white",
    (n) => {
      expect(contrast(brand(":root", n), WHITE)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each([2, 3] as const)(
    "light brand-%i holds 4.5:1 under white button text",
    (n) => {
      expect(contrast(brand(":root", n), WHITE)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each([1, 2] as const)(
    "dark brand-%i holds 4.5:1 as link text on the dark background",
    (n) => {
      expect(contrast(brand(".dark", n), DARK_BG)).toBeGreaterThanOrEqual(4.5);
    },
  );

  // Brand buttons fill with brand-3, brand-2 on hover and brand-1 when active.
  it.each(["text", "hover-text", "active-text"] as const)(
    "dark --vp-button-brand-%s holds 4.5:1 on every brand fill",
    (key) => {
      const block = css.slice(css.indexOf(".dark {"));
      const match = block.match(
        new RegExp(`--vp-button-brand-${key}: (#[0-9a-f]{6});`),
      );
      if (!match) throw new Error(`no dark --vp-button-brand-${key}`);
      for (const n of [1, 2, 3] as const) {
        expect(
          contrast(hex(match[1]), brand(".dark", n)),
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});
