import type { Page } from "@playwright/test";
import { test, expect } from "../fixtures/editor.fixture";
import { SELECTORS, blockByType } from "../helpers/selectors";

/**
 * Lazily loaded surfaces are never blank while their chunk downloads. Each
 * test holds one module request open (the playground compiles the editor from
 * source, so a chunk is its `.vue` file here), checks what the user sees,
 * then lets it through and checks the real surface replaces the placeholder.
 */

/** Holds every request for `pattern` until `release()`. */
async function holdModule(page: Page, pattern: string) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let held = 0;
  await page.route(pattern, async (route) => {
    held += 1;
    await gate;
    await route.continue();
  });
  return { release, held: () => held };
}

test.describe("loading placeholders on a slow network", () => {
  test("the AI panel slides in as a frame, then the chat replaces it", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const chat = await holdModule(page, "**/components/ai/AiChatPanel.vue*");
    await scenePage.goto("ai");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    const root = page.locator(SELECTORS.editorContainer);

    await root.locator('[data-testid="ai-menu-trigger"]').click();
    const frame = root.locator('[data-testid="ai-panel-loading"]');
    await expect(frame).toBeVisible();
    await expect(frame.getByRole("status")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    // The frame fills the space the properties panel made for the panel.
    await expect
      .poll(() => frame.evaluate((el) => el.getBoundingClientRect().width))
      .toBe(360);
    await expect.poll(() => chat.held()).toBeGreaterThan(0);

    chat.release();
    await expect(root.locator('[data-testid="ai-panel-chat"]')).toBeVisible();
    await expect(frame).toHaveCount(0);
  });

  test("the comments panel shows its header over skeleton rows, and closes", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const sidebar = await holdModule(
      page,
      "**/components/CommentsSidebar.vue*",
    );
    await scenePage.goto("comments");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    const root = page.locator(SELECTORS.editorContainer);
    const trigger = root.locator('[data-testid="comments-trigger"]');

    await trigger.click();
    const frame = root.locator('[data-testid="comments-sidebar-loading"]');
    await expect(frame).toBeVisible();
    await expect(frame.getByRole("status")).toBeVisible();

    // Its close button works before the panel exists.
    await frame.getByRole("button").click();
    await expect(frame).toHaveCount(0);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    sidebar.release();
    await trigger.click();
    await expect(root.locator('[data-testid="comments-sidebar"]')).toBeVisible();
    await expect(frame).toHaveCount(0);
  });

  test("a dialog answers the click with a frame, and Escape closes it", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    const modal = await holdModule(page, "**/components/TestEmailModal.vue*");
    await scenePage.goto("test-email");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    const root = page.locator(SELECTORS.editorContainer);
    const frame = root.locator('[data-testid="dialog-loading"]');

    await page.locator(SELECTORS.testEmailTrigger).click();
    await expect(frame).toBeVisible();
    await expect(frame.getByRole("status")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(frame).toHaveCount(0);

    await page.locator(SELECTORS.testEmailTrigger).click();
    await expect(frame).toBeVisible();
    const width = (el: Element) => el.getBoundingClientRect().width;
    // The frame is sized like the dialog, not collapsed to its padding.
    await expect.poll(() => frame.evaluate(width)).toBeGreaterThan(600);
    const frameWidth = await frame.evaluate(width);
    modal.release();
    const dialog = root.getByRole("dialog", { name: /test/i });
    await expect(dialog).toBeVisible();
    await expect(frame).toHaveCount(0);
    // The dialog sizes to its content under the same cap, so it lands close
    // to the frame's width rather than on it.
    await expect
      .poll(async () => Math.abs((await dialog.evaluate(width)) - frameWidth))
      .toBeLessThan(frameWidth * 0.05);
  });

  test("the media library replaces its frame, and closing it returns focus to Browse", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    const modalModule = await holdModule(
      page,
      "**/media-library/src/components/MediaLibraryModal.vue*",
    );
    await scenePage.goto("media");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    const root = page.locator(SELECTORS.editorContainer);
    await editorPage.clickPaletteItem("image");
    const browse = page
      .locator(blockByType("image"))
      .first()
      .locator(SELECTORS.imageBrowseMedia);

    await browse.click();
    const frame = root.locator('[data-testid="dialog-loading"]');
    await expect(frame).toBeVisible();
    await expect.poll(() => modalModule.held()).toBeGreaterThan(0);

    modalModule.release();
    const modal = page.locator(SELECTORS.mediaLibraryModal);
    await expect(modal).toBeVisible();
    await expect(frame).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
    await expect(browse).toBeFocused();
  });

  test("a paragraph keeps its text while its editor downloads", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    const editorModule = await holdModule(
      page,
      "**/components/blocks/ParagraphEditor.vue*",
    );
    await scenePage.goto("fonts");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    const block = editorPage.getBlockByType("paragraph").first();
    const text = (
      (await block.locator(".tpl-text-content").textContent()) ?? ""
    ).trim();
    expect(text.length).toBeGreaterThan(0);

    await block.dblclick();
    const content = block.locator("[aria-busy='true']");
    await expect(content).toHaveCount(1);
    await expect(block.locator(".tpl-text-content")).toHaveText(text);
    await expect(block.locator('[contenteditable="true"]')).toHaveCount(0);

    editorModule.release();
    await expect(block.locator('[contenteditable="true"]')).toBeVisible();
    await expect(block.locator('[contenteditable="true"]')).toContainText(
      text.slice(0, 8),
    );
  });
});
