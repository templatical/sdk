import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "../fixtures/editor.fixture";
import { captureCopies, copiedText } from "../helpers/clipboard";
import { SELECTORS } from "../helpers/selectors";
import { readBuildInfo } from "../../scripts/build-info";

// The dev server bakes in the same values, from the same repo and env.
const BUILD = readBuildInfo(join(import.meta.dirname, "../../../.."));

test.describe("Export preview", () => {
  test.beforeEach(async ({ scenePage, editorPage }) => {
    await scenePage.goto("example-launchpad-launch");
    await editorPage.waitForReady();
    await editorPage.closeCodeDrawer();
  });

  test("opens on Preview and renders the compiled email in the frame", async ({
    editorPage,
    page,
  }) => {
    await editorPage.openExport();
    await expect(page.locator(SELECTORS.exportTabPreview)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const frame = page.locator(SELECTORS.exportPreviewFrame);
    await expect(frame).toHaveAttribute("srcdoc", /^<!doctype html>/i);
    await expect(
      page
        .frameLocator(SELECTORS.exportPreviewFrame)
        .getByText("Introducing Launchpad v2.0", { exact: true }),
    ).toBeVisible();
  });

  test("the frame is sandboxed without scripts or the playground's origin", async ({
    editorPage,
    page,
  }) => {
    await editorPage.openExport();
    const sandbox = await page
      .locator(SELECTORS.exportPreviewFrame)
      .getAttribute("sandbox");
    expect(sandbox?.split(/\s+/).sort()).toEqual([
      "allow-popups",
      "allow-popups-to-escape-sandbox",
    ]);
  });

  test("Mobile narrows the frame below MJML's breakpoint", async ({
    editorPage,
    page,
  }) => {
    await editorPage.openExport();
    const frame = page.locator(SELECTORS.exportPreviewFrame);
    const viewportWidth = () =>
      page
        .frameLocator(SELECTORS.exportPreviewFrame)
        .locator("body")
        .evaluate(() => window.innerWidth);

    await expect(
      page.locator(SELECTORS.exportPreviewDesktop).getByRole("radio"),
    ).toBeChecked();
    expect(await viewportWidth()).toBeGreaterThan(480);

    await page.locator(SELECTORS.exportPreviewMobile).click();
    await expect(
      page.locator(SELECTORS.exportPreviewMobile).getByRole("radio"),
    ).toBeChecked();
    await expect.poll(async () => (await frame.boundingBox())?.width).toBe(375);
    await expect.poll(viewportWidth).toBe(375);
  });

  test("reopening starts on Preview at desktop width", async ({
    editorPage,
    page,
  }) => {
    await editorPage.openExport();
    await page.locator(SELECTORS.exportPreviewMobile).click();
    await page.locator(SELECTORS.exportTabMjml).click();
    await page.locator(SELECTORS.exportModalClose).click();
    await expect(page.locator(SELECTORS.exportModal)).toHaveCount(0);

    await editorPage.openExport();
    await expect(page.locator(SELECTORS.exportTabPreview)).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(
      page.locator(SELECTORS.exportPreviewDesktop).getByRole("radio"),
    ).toBeChecked();
  });

  test("Copy on Preview copies the HTML the frame renders", async ({
    editorPage,
    page,
  }) => {
    await captureCopies(page);
    await editorPage.openExport();
    const frame = page.locator(SELECTORS.exportPreviewFrame);
    await expect(frame).toHaveAttribute("srcdoc", /^<!doctype html>/i);
    const srcdoc = await frame.getAttribute("srcdoc");

    await page.locator(SELECTORS.exportCopyBtn).click();
    await expect.poll(() => copiedText(page)).toBe(srcdoc);
  });

  test("Download on Preview saves the HTML", async ({ editorPage, page }) => {
    await editorPage.openExport();
    await expect(page.locator(SELECTORS.exportDownloadBtn)).toBeEnabled();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator(SELECTORS.exportDownloadBtn).click(),
    ]);
    expect(download.suggestedFilename()).toBe("email-template.html");
  });
});

test.describe("Build info", () => {
  async function expectBuildInfo(scope: Locator): Promise<void> {
    const info = scope.locator(SELECTORS.buildInfo);
    await expect(info).toContainText(`SDK ${BUILD.version}`);
    const link = scope.locator(SELECTORS.buildInfoCommit);
    if (BUILD.commit) {
      await expect(link).toHaveText(BUILD.commit.slice(0, 7));
      await expect(link).toHaveAttribute(
        "href",
        `https://github.com/templatical/sdk/compare/v${BUILD.version}...${BUILD.commit}`,
      );
    } else {
      await expect(link).toHaveCount(0);
    }
  }

  test.beforeEach(async ({ scenePage, editorPage }) => {
    await scenePage.goto("example-launchpad-launch");
    await editorPage.waitForReady();
    await editorPage.closeCodeDrawer();
  });

  test("shows in the Export dialog", async ({ editorPage, page }) => {
    await editorPage.openExport();
    await expectBuildInfo(page.locator(SELECTORS.exportModal));
  });

  test("shows in the settings menu", async ({ page }) => {
    await page.locator(SELECTORS.hostSettings).click();
    await expectBuildInfo(page.locator(SELECTORS.hostSettingsPanel));
  });
});

test.describe("Export code tabs", () => {
  test.beforeEach(async ({ scenePage, editorPage }) => {
    await scenePage.goto("example-launchpad-launch");
    await editorPage.waitForReady();
    await editorPage.closeCodeDrawer();
  });

  /** The tab's code editor, and its first line once scrolled to the top. */
  function codeEditor(page: Page) {
    const modal = page.locator(SELECTORS.exportModal);
    const content = modal.locator(".cm-content");
    return {
      content,
      firstLine: content.locator(".cm-line").first(),
      lines: content.locator(".cm-line"),
    };
  }

  test("Undo on JSON never brings back an edit made on MJML, even with identical text", async ({
    editorPage,
    page,
  }) => {
    await captureCopies(page);
    await editorPage.openExport();
    const code = codeEditor(page);

    // The JSON tab's exact text, from its Copy button (the editor renders
    // only the lines in view).
    await page.locator(SELECTORS.exportTabJson).click();
    await expect(code.firstLine).toHaveText("{");
    await page.locator(SELECTORS.exportCopyBtn).click();
    await expect.poll(() => copiedText(page)).toMatch(/^\{\n/);
    const json = (await copiedText(page))!;

    // Replace the MJML with exactly that text. The JSON tab then receives a
    // value equal to the document, so nothing replaces it on the switch.
    await page.locator(SELECTORS.exportTabMjml).click();
    await expect(code.firstLine).toHaveText(/^<mjml/);
    await code.content.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.insertText(json);
    await page.keyboard.press("ControlOrMeta+Home");
    await expect(code.firstLine).toHaveText("{");

    await page.locator(SELECTORS.exportTabJson).click();
    await code.content.click();
    await page.keyboard.press("ControlOrMeta+z");
    await page.keyboard.press("ControlOrMeta+Home");

    await expect(code.firstLine).toHaveText("{");
    await expect(code.lines.filter({ hasText: "<mj" })).toHaveCount(0);
  });
});
