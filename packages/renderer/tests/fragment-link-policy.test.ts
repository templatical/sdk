import { describe, expect, it } from "vitest";
import { createParagraphBlock } from "@templatical/types";
import { renderBlock, RenderContext } from "../src";

describe("renderBlock without a document link policy", () => {
  it("leaves an unstyled link's decoration to the host stylesheet", async () => {
    const context = new RenderContext(600, [], "Arial, sans-serif", true);
    const mjml = await renderBlock(
      createParagraphBlock({
        content: '<p>Read the <a href="https://example.com/">guide</a></p>',
      }),
      context,
    );

    expect(mjml).toContain('<a href="https://example.com/">guide</a>');
  });

  it("writes the decoration the caller's link policy names", async () => {
    const context = new RenderContext(
      600,
      [],
      "Arial, sans-serif",
      true,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { underline: false },
    );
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
