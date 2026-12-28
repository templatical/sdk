import { describe, expect, it } from "vitest";
import {
  createDefaultTemplateContent,
  createParagraphBlock,
  createSectionBlock,
  createImageBlock,
  createTitleBlock,
  createWrapperBlock,
} from "@templatical/types";
import type { Block } from "@templatical/types";
import { walkBlocks } from "../src/walk";
import type { WalkContext } from "../src/types";

function visited(content: ReturnType<typeof createDefaultTemplateContent>) {
  const calls: { id: string; type: string; ctx: WalkContext }[] = [];
  walkBlocks(content, (block: Block, ctx) => {
    calls.push({ id: block.id, type: block.type, ctx });
  });
  return calls;
}

describe("walkBlocks", () => {
  it("visits top-level blocks in document order", () => {
    const content = createDefaultTemplateContent();
    const a = createParagraphBlock({ id: "a" });
    const b = createParagraphBlock({ id: "b" });
    content.blocks = [a, b];
    const calls = visited(content);
    expect(calls.map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("descends into section columns and tracks section/column", () => {
    const content = createDefaultTemplateContent();
    const inner1 = createParagraphBlock({ id: "p1" });
    const inner2 = createParagraphBlock({ id: "p2" });
    const section = createSectionBlock({
      id: "s",
      columns: "2",
      children: [[inner1], [inner2]],
    });
    content.blocks = [section];

    const calls = visited(content);
    expect(calls.map((c) => c.id)).toEqual(["s", "p1", "p2"]);
    expect(calls[0].ctx.section).toBeNull();
    expect(calls[0].ctx.depth).toBe(0);
    expect(calls[1].ctx.section?.id).toBe("s");
    expect(calls[1].ctx.column).toBe(0);
    expect(calls[1].ctx.depth).toBe(1);
    expect(calls[2].ctx.column).toBe(1);
    expect(Object.keys(calls[1].ctx)).not.toContain("columnIndex");
  });

  it("descends into wrapper children and visits the wrapper and title", () => {
    const content = createDefaultTemplateContent();
    const title = createTitleBlock({ id: "t" });
    const wrapper = createWrapperBlock({ id: "w", children: [title] });
    content.blocks = [wrapper];

    const calls = visited(content);
    expect(calls.map((c) => c.type)).toEqual(["wrapper", "title"]);
    expect(calls.map((c) => c.id)).toEqual(["w", "t"]);
    expect(calls[0].ctx.parent).toBeNull();
    expect(calls[0].ctx.section).toBeNull();
    expect(calls[0].ctx.column).toBeNull();
    expect(calls[0].ctx.depth).toBe(0);
    expect(calls[1].ctx.parent?.id).toBe("w");
    expect(calls[1].ctx.section).toBeNull();
    expect(calls[1].ctx.column).toBeNull();
    expect(calls[1].ctx.depth).toBe(1);
  });

  it("propagates section background to children when opaque", () => {
    const content = createDefaultTemplateContent();
    const inner = createImageBlock({ id: "img", src: "x.png", alt: "x" });
    const section = createSectionBlock({
      id: "s",
      columns: "1",
      styles: {
        backgroundColor: "#112233",
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
      },
      children: [[inner]],
    });
    content.blocks = [section];

    const calls = visited(content);
    const innerCtx = calls.find((c) => c.id === "img")!.ctx;
    expect(innerCtx.resolvedBackgroundColor).toBe("#112233");
  });

  it("falls back to template background when section bg is missing", () => {
    const content = createDefaultTemplateContent();
    content.settings.backgroundColor = "#abcdef";
    const inner = createParagraphBlock({ id: "p" });
    const section = createSectionBlock({
      id: "s",
      columns: "1",
      children: [[inner]],
    });
    content.blocks = [section];

    const calls = visited(content);
    const innerCtx = calls.find((c) => c.id === "p")!.ctx;
    expect(innerCtx.resolvedBackgroundColor).toBe("#abcdef");
  });

  it("resolves to the block's own opaque bg when set, not the section/template bg", () => {
    const content = createDefaultTemplateContent();
    content.settings.backgroundColor = "#ffffff";
    const inner = createParagraphBlock({
      id: "p",
      styles: {
        backgroundColor: "#000000",
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
      },
    });
    content.blocks = [inner];

    const calls = visited(content);
    expect(calls[0].ctx.resolvedBackgroundColor).toBe("#000000");
  });

  it("falls back to white when template bg is not opaque hex", () => {
    const content = createDefaultTemplateContent();
    content.settings.backgroundColor = "transparent";
    const block = createParagraphBlock({ id: "p" });
    content.blocks = [block];

    const calls = visited(content);
    expect(calls[0].ctx.resolvedBackgroundColor).toBe("#ffffff");
  });
});
