import { describe, expect, it } from "vitest";
import {
  RICH_TEXT_SPACING,
} from "../src";
import {
  resolveParagraphGap,
} from "../src/internal";

describe("resolveParagraphGap", () => {
  it("returns a stored finite gap, including 0 and fractions", () => {
    expect(resolveParagraphGap(20)).toBe(20);
    expect(resolveParagraphGap(0)).toBe(0);
    expect(resolveParagraphGap(4.5)).toBe(4.5);
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["a numeric string", "4"],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["an object", { gap: 4 }],
  ])("is the built-in gap for %s", (_label, value) => {
    expect(resolveParagraphGap(value)).toBe(RICH_TEXT_SPACING.paragraphGap);
  });
});
