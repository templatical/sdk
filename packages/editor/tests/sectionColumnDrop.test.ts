import { describe, expect, it } from "vitest";
import {
  canDropInSectionColumn,
  paletteDragType,
} from "../src/utils/sectionColumnDrop";

/**
 * The `put` predicate receives a Sortable drag element; only its `dataset`
 * matters here, so a minimal stand-in keeps the test free of a DOM env.
 */
function dragEl(dataset: Record<string, string>): HTMLElement {
  return { dataset } as unknown as HTMLElement;
}

describe("canDropInSectionColumn", () => {
  it("rejects an item declaring a section", () => {
    expect(canDropInSectionColumn(dragEl({ dragType: "section" }))).toBe(false);
  });

  it("allows an item declaring another block type", () => {
    expect(canDropInSectionColumn(dragEl({ dragType: "paragraph" }))).toBe(
      true,
    );
    expect(canDropInSectionColumn(dragEl({ dragType: "custom" }))).toBe(true);
  });

  it("rejects an item that declares no type", () => {
    expect(canDropInSectionColumn(dragEl({}))).toBe(false);
    expect(canDropInSectionColumn(dragEl({ dragType: "" }))).toBe(false);
  });

  it("reads only data-drag-type, not the block's own attributes", () => {
    // #1527: the canvas item carries no data-block-type (BlockWrapper inside
    // it does), so a guard reading that attribute never saw a section.
    expect(canDropInSectionColumn(dragEl({ blockType: "paragraph" }))).toBe(
      false,
    );
    expect(
      canDropInSectionColumn(
        dragEl({ blockType: "paragraph", dragType: "section" }),
      ),
    ).toBe(false);
  });
});

describe("paletteDragType", () => {
  it("maps a built-in entry to its own type", () => {
    expect(paletteDragType("image")).toBe("image");
    expect(paletteDragType("section")).toBe("section");
  });

  it("maps the Hero shortcut to a section", () => {
    expect(paletteDragType("hero")).toBe("section");
  });

  it("maps a custom block entry to custom", () => {
    expect(paletteDragType("custom:testimonial")).toBe("custom");
  });
});
