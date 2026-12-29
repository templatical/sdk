import type { BrowserContext, Locator, Page } from "@playwright/test";
import { test, expect } from "../fixtures/editor.fixture";
import { SELECTORS } from "../helpers/selectors";
import { EditorPage } from "../pages/editor.page";
import { ScenePage } from "../pages/scene.page";

/**
 * The Collaboration setup: tabs of one browser context share the playground's
 * SharedWorker backend (`src/host/collaboration/`), so this drives the public
 * `CollaborationProvider` contract end to end. Each
 * test gets a fresh context, and with it a fresh worker and template.
 */

interface Tab {
  page: Page;
  editor: EditorPage;
}

async function openTab(
  context: BrowserContext,
  shadowDom: boolean,
  user?: string,
  prepare?: (page: Page) => Promise<void>,
  query: Record<string, string> = {},
): Promise<Tab> {
  const page = await context.newPage();
  await prepare?.(page);
  const editor = new EditorPage(page);
  await new ScenePage(page, { shadowDom }).goto(
    "collaboration",
    user ? { user, ...query } : query,
  );
  await editor.waitForReady();
  await editor.dismissOverlays();
  return { page, editor };
}

const DIVIDER = '[data-block-type="divider"]';

function avatars(tab: Tab) {
  return tab.page.locator('[data-testid="collaborator-avatar"]');
}

function lockOn(tab: Tab, selector: string) {
  return tab.page
    .locator(selector)
    .first()
    .locator('[data-testid="block-lock"]');
}

/**
 * Remembers the tab's last lock request, so `lapseLock` can let the lock go
 * on the backend while the tab still believes it holds it, as happens to a
 * tab that stopped renewing.
 */
async function trackLock(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const post = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (
      this: MessagePort,
      ...args: unknown[]
    ) {
      const request = args[0] as { method?: string; args?: unknown[] };
      if (request?.method === "acquireLock") {
        (window as unknown as { lapse: () => void }).lapse = () =>
          post.call(this, {
            id: -1,
            method: "releaseLock",
            args: request.args,
          });
      }
      return (post as (...args: unknown[]) => void).apply(this, args);
    } as typeof post;
  });
}

function lapseLock(tab: Tab): Promise<void> {
  return tab.page.evaluate(() =>
    (window as unknown as { lapse: () => void }).lapse(),
  );
}

/** Drops an image file; Playwright's own drag can't carry one. */
async function dropImage(block: Locator): Promise<void> {
  await block.locator('[data-testid="image-drop-zone"]').evaluate((el) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(
      new File([new Uint8Array([137, 80, 78, 71])], "e2e.png", {
        type: "image/png",
      }),
    );
    for (const type of ["dragenter", "dragover", "drop"]) {
      el.dispatchEvent(
        new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }),
      );
    }
  });
}

function blockSelector(type: string): string {
  return `[data-block-type="${type}"]`;
}

/** The text editors a block opens: where to press, and how. */
const TEXT_EDITORS = [
  { type: "title", target: blockSelector("title"), clicks: 2 },
  { type: "paragraph", target: blockSelector("paragraph"), clicks: 2 },
  { type: "table", target: `${blockSelector("table")} td`, clicks: 1 },
] as const;

test.describe("collaboration over a BYO provider", () => {
  test("shows everyone else, a tab without a name as Guest", async ({
    context,
    shadowDom,
  }) => {
    const ada = await openTab(context, shadowDom, "Ada");
    const grace = await openTab(context, shadowDom, "Grace");

    await expect(avatars(ada)).toHaveCount(1);
    await expect(avatars(ada).first()).toHaveAttribute("title", "Grace");
    await expect(avatars(grace).first()).toHaveAttribute("title", "Ada");

    await openTab(context, shadowDom);
    await expect(avatars(ada)).toHaveCount(2);
    await expect(avatars(ada).nth(1)).toHaveAttribute("title", "Guest");
    await expect(avatars(ada).nth(1)).toHaveAttribute(
      "data-person-type",
      "guest",
    );
  });

  test("sends edits both ways", async ({ context, shadowDom }) => {
    const ada = await openTab(context, shadowDom, "Ada");
    const grace = await openTab(context, shadowDom, "Grace");
    const count = await ada.editor.getBlockCount();

    await ada.editor.clickPaletteItem("divider");
    await expect.poll(() => grace.editor.getBlockCount()).toBe(count + 1);
    // The new block is Ada's selection, so Ada holds it until letting go.
    await ada.editor.deselectBlock();
    await expect(lockOn(grace, DIVIDER)).toHaveCount(0);

    await grace.editor.selectBlockByType("divider");
    await grace.editor.deleteSelectedBlock();
    await expect.poll(() => ada.editor.getBlockCount()).toBe(count);
  });

  test("shows another tab's text edit on the canvas", async ({
    context,
    shadowDom,
  }) => {
    // A remote updateBlock lands in place on the canvas's reactive content;
    // asserting the rendered text, not the model, is what catches a write
    // the reactive proxy never sees.
    const ada = await openTab(context, shadowDom, "Ada");
    const grace = await openTab(context, shadowDom, "Grace");
    const paragraph = grace.page
      .locator('[data-block-type="paragraph"]')
      .first();
    await expect(paragraph).toContainText("Three releases landed this month.");

    await ada.editor.doubleClickBlock("paragraph");
    await ada.editor.focusTextEditableAtEnd("paragraph");
    await ada.page.keyboard.type(" Edited by Ada.");

    await expect(paragraph).toContainText(
      "what it means for your team. Edited by Ada.",
    );
  });

  test("outlines a block another tab is editing, and won't select it", async ({
    context,
    shadowDom,
  }) => {
    const ada = await openTab(context, shadowDom, "Ada");
    const grace = await openTab(context, shadowDom, "Grace");

    await ada.editor.selectBlock(0);
    const lock = lockOn(grace, SELECTORS.block);
    await expect(lock).toBeVisible();
    await expect(lock).toContainText("Ada is editing");

    await grace.editor.getBlocks().first().click();
    await expect(grace.page.locator(SELECTORS.blockSelected)).toHaveCount(0);

    await ada.editor.deselectBlock();
    await expect(lock).toHaveCount(0);
  });

  for (const { type, target, clicks } of TEXT_EDITORS) {
    test(`opens no ${type} editor while another tab holds the block, and closes an open one`, async ({
      context,
      shadowDom,
    }) => {
      const ada = await openTab(context, shadowDom, "Ada", trackLock);
      const grace = await openTab(context, shadowDom, "Grace");
      const block = blockSelector(type);
      const editable = `${block} [contenteditable="true"]`;
      const open = (tab: Tab) =>
        tab.page.locator(target).first().click({ clickCount: clicks });

      if (type === "table") {
        await ada.editor.clickPaletteItem("table");
        // The hovered rail stays open over the table's first cell.
        await ada.editor.movePointerOffSidebar();
        await ada.editor.deselectBlock();
        await expect(grace.page.locator(block)).toHaveCount(1);
        await expect(lockOn(grace, block)).toHaveCount(0);
      }

      await open(ada);
      await expect(ada.page.locator(editable)).toBeVisible();
      await expect(lockOn(grace, block)).toContainText("Ada is editing");

      await open(grace);
      await expect(grace.page.locator(SELECTORS.blockSelected)).toHaveCount(0);
      await expect(grace.page.locator(editable)).toHaveCount(0);
      await expect(grace.editor.getTextToolbar()).toHaveCount(0);

      await lapseLock(ada);
      await expect(lockOn(grace, block)).toHaveCount(0);
      await expect(ada.page.locator(editable)).toBeVisible();
      await open(grace);

      await expect(grace.page.locator(editable)).toBeVisible();
      await expect(lockOn(ada, block)).toContainText("Grace is editing");
      await expect(ada.page.locator(editable)).toHaveCount(0);
      await expect(ada.editor.getTextToolbar()).toHaveCount(0);
    });
  }

  for (const type of ["image", "custom"]) {
    test(`disables the ${type} block's request button while another tab holds the block`, async ({
      context,
      shadowDom,
    }) => {
      const query = { requests: "1" };
      const ada = await openTab(context, shadowDom, "Ada", undefined, query);
      const grace = await openTab(
        context,
        shadowDom,
        "Grace",
        undefined,
        query,
      );
      const block = grace.page.locator(blockSelector(type)).first();
      const button = block.getByRole("button", {
        name: type === "image" ? "Browse Media" : "Change article",
      });
      await expect(button).toBeEnabled();

      // The corner: the middle of the block is the button.
      await ada.page
        .locator(blockSelector(type))
        .first()
        .click({ position: { x: 5, y: 5 } });
      await expect(lockOn(grace, blockSelector(type))).toContainText(
        "Ada is editing",
      );
      await expect(button).toBeDisabled();
      if (type === "image") {
        await dropImage(block);
        await expect(block.locator("img")).toHaveCount(0);
      }

      await ada.editor.deselectBlock();
      await expect(button).toBeEnabled();
      if (type === "image") {
        await dropImage(block);
        await expect(block.locator("img")).toHaveAttribute(
          "src",
          /^data:image\/png/,
        );
      } else {
        await button.click();
        await expect(grace.page.getByRole("dialog")).toBeVisible();
      }
      // Nothing was sent for the locked block, so nothing was refused.
      await expect(
        grace.page.locator('[data-testid="collaboration-notice"]'),
      ).toHaveCount(0);
    });
  }

  test("keeps saved typing and says the unsaved rest was refused when another tab takes the block", async ({
    context,
    shadowDom,
  }) => {
    const ada = await openTab(context, shadowDom, "Ada", async (page) => {
      await trackLock(page);
      await page.clock.install();
    });
    const grace = await openTab(context, shadowDom, "Grace");
    const paragraph = blockSelector("paragraph");
    await ada.editor.doubleClickBlock("paragraph");
    await ada.editor.focusTextEditableAtEnd("paragraph");
    await ada.page.keyboard.type(" Saved.");
    await expect(grace.page.locator(paragraph).first()).toContainText("Saved.");

    // A stopped clock holds the typing pause that would send this.
    await ada.page.clock.pauseAt(
      await ada.page.evaluate(() => Date.now() + 1000),
    );
    await ada.page.keyboard.type(" Unsent.");
    await expect(ada.page.locator(paragraph).first()).toContainText("Unsent.");
    await lapseLock(ada);
    await expect(lockOn(grace, paragraph)).toHaveCount(0);
    await grace.page.locator(paragraph).first().dblclick();

    await expect(
      ada.page.locator('[data-testid="collaboration-notice"]'),
    ).toContainText("Your change wasn't saved: Grace is editing that block.");
    for (const tab of [ada, grace]) {
      await expect(tab.page.locator(paragraph).first()).toContainText(
        "your team. Saved.",
      );
      await expect(tab.page.locator(paragraph).first()).not.toContainText(
        "Unsent.",
      );
    }
  });

  test("skips an undo step the other tab overtook, and says so", async ({
    context,
    shadowDom,
  }) => {
    const ada = await openTab(context, shadowDom, "Ada");
    const grace = await openTab(context, shadowDom, "Grace");
    const count = await ada.editor.getBlockCount();

    await ada.editor.clickPaletteItem("divider");
    await ada.editor.deselectBlock();
    await expect.poll(() => grace.editor.getBlockCount()).toBe(count + 1);
    await expect(lockOn(grace, DIVIDER)).toHaveCount(0);
    await grace.editor.selectBlockByType("divider");
    await grace.editor.deleteSelectedBlock();
    await expect.poll(() => ada.editor.getBlockCount()).toBe(count);

    // Ada's undo would delete the divider Grace already deleted.
    await ada.page.keyboard.press("Meta+z");

    await expect(
      ada.page.locator(
        '[data-testid="collaboration-notice"][data-kind="undoSkipped"]',
      ),
    ).toContainText("Couldn't undo that step");
    await expect.poll(() => ada.editor.getBlockCount()).toBe(count);
    await expect.poll(() => grace.editor.getBlockCount()).toBe(count);
  });
});
