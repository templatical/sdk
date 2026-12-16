import { test, expect } from "../fixtures/editor.fixture";

test("HTML preview keeps height-dependent content visible while shrinking", async ({
  page,
  scenePage,
  editorPage,
}) => {
  await scenePage.goto("example-sable-friday");
  await editorPage.waitForReady();
  await editorPage.dismissOverlays();

  const frame = page.locator('iframe[sandbox="allow-same-origin"][srcdoc]').first();
  await expect(frame).toBeVisible();
  await frame.locator("..").click();
  const content = page.locator('[data-locale-path="content"] textarea');
  await expect(content).toBeVisible();

  const markup = (height: number) =>
    `<style>@media(max-height:1px){p{display:none}}</style><p style="height:${height}px;margin:0">Visible</p>`;
  await content.fill(markup(140));
  await expect.poll(() => frame.evaluate((el) => el.getBoundingClientRect().height)).toBe(140);
  await content.fill(markup(48));
  await expect.poll(() => frame.evaluate((el) => el.getBoundingClientRect().height)).toBe(48);
  await expect(
    page.frameLocator('iframe[sandbox="allow-same-origin"][srcdoc]').first().getByText("Visible"),
  ).toBeVisible();
});
