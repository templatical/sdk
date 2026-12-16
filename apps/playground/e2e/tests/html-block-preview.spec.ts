import { test, expect } from "../fixtures/editor.fixture";

test("HTML preview keeps height-dependent content visible while shrinking", async ({
  page,
  scenePage,
  editorPage,
}) => {
  await scenePage.goto("example-sable-friday");
  await editorPage.waitForReady();
  await editorPage.dismissOverlays();

  await page.evaluate(() => {
    const decoy = document.createElement("iframe");
    decoy.setAttribute("sandbox", "allow-same-origin");
    decoy.srcdoc = "<p>Wrong preview</p>";
    decoy.style.display = "none";
    document.body.prepend(decoy);
  });
  const frame = page.locator(
    '[data-block-type="html"] iframe[sandbox="allow-same-origin"][srcdoc]',
  );
  await expect(frame).toBeVisible();
  await frame.locator("..").click();
  const content = page.locator('[data-locale-path="content"] textarea');
  await expect(content).toBeVisible();

  const markup = (height: number) =>
    `<style>@media(max-height:1px){p{display:none}}</style><p style="height:${height}px;margin:0">Visible</p>`;
  await content.fill(markup(140));
  await expect
    .poll(() => frame.evaluate((el) => el.getBoundingClientRect().height))
    .toBe(140);
  await content.fill(markup(48));
  await expect
    .poll(() => frame.evaluate((el) => el.getBoundingClientRect().height))
    .toBe(48);
  await expect(
    page
      .frameLocator(
        '[data-block-type="html"] iframe[sandbox="allow-same-origin"][srcdoc]',
      )
      .getByText("Visible"),
  ).toBeVisible();

  await content.fill(
    '<style>html{padding-top:5px}@media(max-height:30px){p{display:none}}</style><p style="height:20px;margin:0">Offset content</p>',
  );
  await expect(
    page
      .frameLocator(
        '[data-block-type="html"] iframe[sandbox="allow-same-origin"][srcdoc]',
      )
      .getByText("Offset content"),
  ).toBeVisible();
  await expect
    .poll(() => frame.evaluate((el) => el.getBoundingClientRect().height))
    .toBe(60);
});

test("HTML preview includes default paragraph margins after shrinking", async ({
  page,
  scenePage,
  editorPage,
}) => {
  await scenePage.goto("example-sable-friday");
  await editorPage.waitForReady();
  await editorPage.dismissOverlays();

  const frame = page.locator(
    '[data-block-type="html"] iframe[sandbox="allow-same-origin"][srcdoc]',
  );
  await frame.locator("..").click();
  const content = page.locator('[data-locale-path="content"] textarea');
  await expect(content).toBeVisible();
  await content.fill('<p style="height:140px;margin:0">Visible</p>');
  await expect
    .poll(() => frame.evaluate((el) => el.getBoundingClientRect().height))
    .toBe(140);
  await content.fill("<p>Short content</p>");
  // One poll, one settled state: the replacement document is loaded, the frame
  // is sized to it (paragraph bottom plus its margin, so not the reset height),
  // and it has shrunk below the previous 140px.
  await expect
    .poll(() =>
      frame.evaluate((el) => {
        const iframe = el as HTMLIFrameElement;
        const paragraph = iframe.contentDocument?.querySelector("p");
        if (paragraph?.textContent !== "Short content") return false;
        const bottom =
          paragraph.getBoundingClientRect().bottom +
          parseFloat(
            iframe.contentWindow!.getComputedStyle(paragraph).marginBottom,
          );
        const height = iframe.getBoundingClientRect().height;
        return height < 140 && height >= bottom && height - bottom <= 1;
      }),
    )
    .toBe(true);
});
