import { test, expect } from "../fixtures/editor.fixture";
import { SELECTORS } from "../helpers/selectors";
import { EditorPage } from "../pages/editor.page";
import { ScenePage } from "../pages/scene.page";

/** The header's Undo and Redo buttons, in a real browser and both DOM modes. */
test("undo and redo a deletion, and keep focus after the last step", async ({
  editorReady: { editorPage },
  page,
}) => {
  const undo = page.locator(SELECTORS.historyUndo);
  const redo = page.locator(SELECTORS.historyRedo);
  await expect(undo).toHaveAttribute("aria-disabled", "true");
  await expect(redo).toHaveAttribute("aria-disabled", "true");

  const before = await editorPage.getBlockCount();
  await editorPage.selectBlock(0);
  await editorPage.deleteSelectedBlock();
  await expect.poll(() => editorPage.getBlockCount()).toBeLessThan(before);

  await undo.click();
  await expect.poll(() => editorPage.getBlockCount()).toBe(before);
  while ((await undo.getAttribute("aria-disabled")) === "false")
    await undo.click();
  await expect(undo).toBeFocused();

  await expect(redo).toHaveAttribute("aria-disabled", "false");
  await redo.click();
  await expect.poll(() => editorPage.getBlockCount()).toBeLessThan(before);
});

test("Ctrl+Y redoes", async ({ editorReady: { editorPage }, page }) => {
  const before = await editorPage.getBlockCount();
  await editorPage.selectBlock(0);
  await editorPage.deleteSelectedBlock();
  await expect.poll(() => editorPage.getBlockCount()).toBeLessThan(before);
  const after = await editorPage.getBlockCount();
  await page.locator(SELECTORS.historyUndo).click();
  await expect.poll(() => editorPage.getBlockCount()).toBe(before);

  await page.keyboard.press("Control+y");
  await expect.poll(() => editorPage.getBlockCount()).toBe(after);
});

test("a click while a paragraph is open closes it and undoes the typing", async ({
  editorPage,
  openSharedContent,
}) => {
  const { createDefaultTemplateContent, createParagraphBlock } =
    await import("@templatical/types");
  const content = createDefaultTemplateContent();
  content.blocks = [createParagraphBlock({ content: "<p>Before</p>" })];
  await openSharedContent("history-open-text", content);
  const page = editorPage.page;
  const paragraph = page.locator('[data-block-type="paragraph"]').first();

  await paragraph.dblclick();
  await editorPage.focusTextEditableAtEnd("paragraph");
  await page.keyboard.type(" and after");
  await expect(paragraph).toContainText("Before and after");

  await page.locator(SELECTORS.historyUndo).click();
  await expect(paragraph.locator('[contenteditable="true"]')).toHaveCount(0);
  await expect(paragraph).toHaveText("Before");

  await page.locator(SELECTORS.historyRedo).click();
  await expect(paragraph).toHaveText("Before and after");
});

test("a version preview turns both off and gives the steps back", async ({
  page,
  shadowDom,
  editorPage,
}) => {
  await new ScenePage(page, { shadowDom }).goto("version-history");
  await editorPage.waitForReady();
  await editorPage.dismissOverlays();
  const start = await editorPage.getBlockCount();
  for (let saved = 1; saved <= 2; saved++) {
    await editorPage.selectBlock(0);
    await editorPage.duplicateSelectedBlock();
    await page.locator(SELECTORS.templateSave).click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            JSON.parse(
              localStorage.getItem("templatical:versions:version-history") ??
                "[]",
            ).length,
        ),
      )
      .toBe(saved);
  }
  const undo = page.locator(SELECTORS.historyUndo);
  await expect(undo).toHaveAttribute("aria-disabled", "false");

  await page.locator(SELECTORS.versionHistoryToggle).click();
  // The store lists the newest first, so the older save is the last one.
  const firstSave = await page.evaluate(
    () =>
      JSON.parse(
        localStorage.getItem("templatical:versions:version-history")!,
      ).at(-1).id as string,
  );
  await page.locator(`[data-version-id="${firstSave}"]`).click();
  await expect(page.locator(SELECTORS.versionPreviewBanner)).toBeVisible();
  await expect.poll(() => editorPage.getBlockCount()).toBe(start + 1);
  await expect(undo).toHaveAttribute("aria-disabled", "true");
  // A raw click: Playwright's own waits for an `aria-disabled` button to enable.
  const box = (await undo.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.press("ControlOrMeta+z");
  expect(await editorPage.getBlockCount()).toBe(start + 1);

  await page.locator(SELECTORS.versionPreviewCancel).click();
  await expect.poll(() => editorPage.getBlockCount()).toBe(start + 2);
  await expect(undo).toHaveAttribute("aria-disabled", "false");
  await undo.click();
  await expect.poll(() => editorPage.getBlockCount()).toBe(start + 1);
});

test("with collaboration, undo takes back this tab's edit in both tabs", async ({
  context,
  shadowDom,
}) => {
  const tabs = [];
  for (const user of [undefined, "grace"]) {
    const page = await context.newPage();
    const editor = new EditorPage(page);
    await new ScenePage(page, { shadowDom }).goto(
      "collaboration",
      user ? { user } : {},
    );
    await editor.waitForReady();
    await editor.dismissOverlays();
    tabs.push({ page, editor });
  }
  const [ada, grace] = tabs;
  const before = await ada.editor.getBlockCount();
  await ada.page.bringToFront();
  await ada.editor.selectBlock(0);
  await ada.editor.duplicateSelectedBlock();
  await expect.poll(() => grace.editor.getBlockCount()).toBe(before + 1);
  await expect(grace.page.locator(SELECTORS.historyUndo)).toHaveAttribute(
    "aria-disabled",
    "true",
  );

  await ada.page.locator(SELECTORS.historyUndo).click();
  await expect.poll(() => ada.editor.getBlockCount()).toBe(before);
  await expect.poll(() => grace.editor.getBlockCount()).toBe(before);
});
