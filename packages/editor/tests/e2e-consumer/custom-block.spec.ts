import { test, expect } from "@playwright/test";

/**
 * Custom blocks render in a consumer's production build.
 *
 * The editor loads liquidjs with a dynamic import and hands the whole module
 * to `createCustomBlockLiquid`. The consumer fixture builds with Vite 6, whose
 * dynamic-import tree-shaking narrowed a minified `f(await import(x)).y` to
 * `const { y } = await import(x)`, so the factory got no `Liquid` constructor
 * and every custom block showed "Render error: <type>" on the canvas and in
 * the export. Only a production build shows it: Vitest and the dev server
 * never run Rollup. `playwright.consumer.config.ts` serves that build with
 * `vite preview`.
 */

type Editor = {
  getContent: () => { blocks: unknown[] };
  setContent: (content: unknown) => void;
  toMjml: () => Promise<string>;
  renderCustomBlock: (block: unknown) => Promise<string>;
};

const echoBlock = {
  id: "echo-block-id",
  type: "custom",
  customType: "echo",
  fieldValues: { x: "Rendered by liquidjs" },
  styles: { padding: { top: 10, right: 10, bottom: 10, left: 10 } },
};

test("a custom block renders its Liquid template on the canvas and in the export", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(`console.error: ${msg.text()}`);
  });

  await page.goto("/");
  await page.waitForFunction(
    () => typeof (window as unknown as { editor?: unknown }).editor === "object",
    null,
    { timeout: 30_000 },
  );

  const { rendered, mjml } = await page.evaluate(async (block) => {
    const ed = (window as unknown as { editor: Editor }).editor;
    ed.setContent({ ...ed.getContent(), blocks: [block] });
    return {
      rendered: await ed.renderCustomBlock(block),
      mjml: await ed.toMjml(),
    };
  }, echoBlock);

  expect(rendered).toBe("<div>Rendered by liquidjs</div>");
  expect(mjml).toContain("<div>Rendered by liquidjs</div>");
  expect(mjml).not.toContain("Render error");

  const canvasBlock = page
    .locator("#editor")
    .locator('[data-block-id="echo-block-id"]');
  await expect(canvasBlock).toContainText("Rendered by liquidjs");
  await expect(canvasBlock).not.toContainText("Render error");

  expect(consoleErrors).toEqual([]);
});
