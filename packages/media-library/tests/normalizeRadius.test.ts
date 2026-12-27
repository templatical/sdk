import { describe, expect, it } from "vitest";
import { normalizeRadius } from "../src/utils/normalizeRadius";
import { expectLinear } from "./helpers/expectLinear";

describe("normalizeRadius", () => {
  it.each(["0", "00", "0.", "0.00", ".0", "+0", "-0.0"])(
    "gives the unitless zero %s a unit",
    (radius) => {
      expect(normalizeRadius(radius)).toBe("0px");
    },
  );

  it.each(["0px", "0.5", "10px", "0.0.0", ".", "", "var(--radius)"])(
    "leaves %j as written",
    (radius) => {
      expect(normalizeRadius(radius)).toBe(radius);
    },
  );

  it("reads a long run of zeros in linear time", () => {
    const long = `${"0".repeat(100_000)}x`;
    expect(normalizeRadius(long)).toBe(long);
    expectLinear((n) => {
      const input = `${"0".repeat(n)}x`;
      return () => normalizeRadius(input);
    }, 4000);
  });
});
