import { describe, expect, it } from "vitest";
import { resolveHtmlBlockPreview } from "../src/utils/resolveHtmlBlockPreview";

describe("resolveHtmlBlockPreview", () => {
  it("returns false when undefined (feature is off by default)", () => {
    expect(resolveHtmlBlockPreview(undefined)).toBe(false);
  });

  it("returns false for the boolean false", () => {
    expect(resolveHtmlBlockPreview(false)).toBe(false);
  });

  it("returns true only for the boolean true", () => {
    expect(resolveHtmlBlockPreview(true)).toBe(true);
  });

  it("stays off for the removed object form", () => {
    expect(resolveHtmlBlockPreview({ enabled: true } as never)).toBe(false);
    expect(resolveHtmlBlockPreview({ enabled: false } as never)).toBe(false);
  });
});
