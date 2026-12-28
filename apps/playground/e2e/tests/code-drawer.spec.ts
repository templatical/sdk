import { test, expect } from "../fixtures/editor.fixture";
import { captureCopies, copiedText } from "../helpers/clipboard";
import { freezeMotion } from "../helpers/motion";
import { SELECTORS } from "../helpers/selectors";

const height = (el: Element) => Math.round(el.getBoundingClientRect().height);

test.describe("Code drawer", () => {
  test.beforeEach(async ({ scenePage, editorPage }) => {
    await scenePage.goto("fonts");
    await editorPage.waitForReady();
  });

  test("opens under the editor, not over it", async ({ page }) => {
    const code = page.locator(SELECTORS.toolbarCode);
    const drawer = page.locator(SELECTORS.codeDrawer);
    await expect(code).toHaveAttribute("aria-expanded", "false");

    await code.click();
    await expect(drawer).toContainText("builtIns");
    await expect(code).toHaveAttribute("aria-expanded", "true");
    // Both boxes from one frame: the drawer is still growing out of the
    // stage, so boxes read in two calls can come from different frames.
    const gap = await page.evaluate(
      ([stageSelector, drawerSelector]) =>
        document.querySelector(drawerSelector)!.getBoundingClientRect().top -
        document.querySelector(stageSelector)!.getBoundingClientRect().bottom,
      [SELECTORS.editorStage, SELECTORS.codeDrawer],
    );
    expect(gap).toBeGreaterThanOrEqual(0);

    await code.click();
    await expect(drawer).toHaveCount(0);
  });

  test("grows out of the stage instead of popping in", async ({ page }) => {
    const stage = page.locator(SELECTORS.editorStage);
    const slot = page.locator(".pg-code-drawer-slot");
    const before = await stage.evaluate(height);

    const resume = await freezeMotion(page);
    await page.locator(SELECTORS.toolbarCode).click();
    await expect(slot).toHaveCount(1);
    expect(await slot.evaluate(height)).toBe(0);
    expect(await stage.evaluate(height)).toBe(before);

    await resume();
    await expect.poll(() => slot.evaluate(height)).toBeGreaterThan(200);
    expect(await stage.evaluate(height)).toBeLessThan(before - 200);
  });

  test("stays open across a reload and a scene switch, and closed once closed", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    const drawer = page.locator(SELECTORS.codeDrawer);
    await page.locator(SELECTORS.toolbarCode).click();
    await expect(drawer).toContainText("builtIns");

    await page.reload();
    await editorPage.waitForReady();
    await expect(drawer).toContainText("builtIns");

    await scenePage.goto("theming");
    await editorPage.waitForReady();
    await expect(drawer).toContainText("themeOverrides:");

    await page.locator(SELECTORS.codeDrawerClose).click();
    await page.reload();
    await editorPage.waitForReady();
    await expect(drawer).toHaveCount(0);
  });

  test("Escape inside it closes it and returns focus to Code", async ({
    page,
  }) => {
    await page.locator(SELECTORS.toolbarCode).click();
    await page.locator(SELECTORS.codeDrawerCopy).focus();
    await page.keyboard.press("Escape");
    await expect(page.locator(SELECTORS.codeDrawer)).toHaveCount(0);
    await expect(page.locator(SELECTORS.toolbarCode)).toBeFocused();
  });

  test("Copy copies the whole snippet", async ({ page }) => {
    await captureCopies(page);
    const drawer = page.locator(SELECTORS.codeDrawer);
    await page.locator(SELECTORS.toolbarCode).click();
    await expect(drawer).toContainText("builtIns");
    const shown = (await drawer.locator(".cm-line").allTextContents()).join(
      "\n",
    );
    expect(shown).toContain('import { init } from "@templatical/editor";');

    await page.locator(SELECTORS.codeDrawerCopy).click();
    await expect.poll(() => copiedText(page)).toBe(shown);
  });
});
