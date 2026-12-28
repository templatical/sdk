import { describe, expect, it } from "vitest";
import { createParagraphBlock } from "@templatical/types";
import { renderBlock } from "../src";
// v1 exports `RenderContext` as a type only. The class stays constructable
// from its module for fragment callers inside this package.
import { RenderContext } from "../src/render-context";

describe("renderBlock without a document link policy", () => {
  it("leaves an unstyled link's decoration to the host stylesheet", async () => {
    const context = new RenderContext({
      containerWidth: 600,
      customFonts: [],
      defaultFallback: "Arial, sans-serif",
      allowHtmlBlocks: true,
    });
    const mjml = await renderBlock(
      createParagraphBlock({
        content: '<p>Read the <a href="https://example.com/">guide</a></p>',
      }),
      context,
    );

    expect(mjml).toContain('<a href="https://example.com/">guide</a>');
  });

  it("writes the decoration the caller's link policy names", async () => {
    const context = new RenderContext({
      containerWidth: 600,
      customFonts: [],
      defaultFallback: "Arial, sans-serif",
      allowHtmlBlocks: true,
      documentLink: { underline: false },
    });
    const mjml = await renderBlock(
      createParagraphBlock({
        content: '<p>Read the <a href="https://example.com/">guide</a></p>',
      }),
      context,
    );

    expect(mjml).toContain(
      '<a href="https://example.com/" style="text-decoration:none">guide</a>',
    );
  });
});
