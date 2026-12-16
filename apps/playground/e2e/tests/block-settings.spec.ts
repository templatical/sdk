import { test, expect } from "../fixtures/editor.fixture";
import { SELECTORS } from "../helpers/selectors";

test.describe("Block-specific settings", () => {
  test("image block shows URL and alt text inputs", async ({
    editorReady: { editorPage },
    page,
  }) => {
    // Select an image block
    await editorPage.selectBlockByType("image");
    const panel = page.locator(SELECTORS.rightPanelContent);
    await expect(panel).toBeVisible();

    // MergeTagInput renders a plain <input>, or — once the value contains a
    // tag — a role="group" holding a button per tag plus Edit and Clear.
    const inputs = panel.locator('input, [role="group"]');
    await expect.poll(() => inputs.count()).toBeGreaterThanOrEqual(1);
  });

  test("image block shows width select", async ({
    editorReady: { editorPage },
    page,
  }) => {
    await editorPage.selectBlockByType("image");
    const panel = page.locator(SELECTORS.rightPanelContent);

    // Width select should exist
    const selects = panel.locator("select");
    await expect.poll(() => selects.count()).toBeGreaterThanOrEqual(1);
  });

  test("image block shows alignment options", async ({
    editorReady: { editorPage },
    page,
  }) => {
    await editorPage.selectBlockByType("image");
    const panel = page.locator(SELECTORS.rightPanelContent);

    // Alignment is a SlidingPillSelect with radio buttons: left, center and
    // right for the image itself, and the same three in the Mobile section.
    const mobile = panel.locator('[data-testid="mobile-settings"]');
    await expect(
      panel.locator('[role="radio"]:not([data-testid="mobile-settings"] *)'),
    ).toHaveCount(3);
    await expect(mobile.locator('[role="radio"]')).toHaveCount(3);
  });

  test("button block shows text and URL inputs", async ({
    editorReady: { editorPage },
    page,
  }) => {
    await editorPage.selectBlockByType("button");
    const panel = page.locator(SELECTORS.rightPanelContent);
    await expect(panel).toBeVisible();

    // Should have inputs for text and URL (see the note above on role="group")
    const inputs = panel.locator('input, [role="group"]');
    await expect.poll(() => inputs.count()).toBeGreaterThanOrEqual(2);
  });

  test("button block shows color pickers", async ({
    editorReady: { editorPage },
    page,
  }) => {
    await editorPage.selectBlockByType("button");
    const panel = page.locator(SELECTORS.rightPanelContent);

    // Color pickers use text inputs with # prefix for hex values
    // Look for inputs that have color-like values or color picker triggers
    const textInputs = panel.locator('input[type="text"]');
    await expect.poll(() => textInputs.count()).toBeGreaterThanOrEqual(2);
  });

  test("button block shows border radius and font size", async ({
    editorReady: { editorPage },
    page,
  }) => {
    await editorPage.selectBlockByType("button");
    const panel = page.locator(SELECTORS.rightPanelContent);

    // Number inputs for border radius and font size
    const numberInputs = panel.locator('input[type="number"]');
    await expect.poll(() => numberInputs.count()).toBeGreaterThanOrEqual(2);
  });

  test("changing button border radius updates value", async ({
    editorReady: { editorPage },
    page,
  }) => {
    await editorPage.selectBlockByType("button");
    const panel = page.locator(SELECTORS.rightPanelContent);

    const radiusInput = panel.locator('input[type="number"]').first();
    await radiusInput.fill("20");
    await radiusInput.press("Tab");

    await expect(radiusInput).toHaveValue("20");
  });

  test("selecting different block types shows different toolbars", async ({
    editorReady: { editorPage },
    page,
  }) => {
    const panel = page.locator(SELECTORS.rightPanelContent);

    // Capture a normalized snapshot of the toolbar fingerprint for each
    // block type — list of input/select/button names. This is resilient to
    // whitespace and dynamic IDs, unlike comparing innerHTML directly, but
    // still changes when the actual set of controls changes.
    await editorPage.selectBlockByType("image");
    const imageFingerprint = await panel.evaluate((el) =>
      Array.from(el.querySelectorAll("input, select, button"))
        .map((n) => `${n.tagName}:${(n as HTMLElement).getAttribute("type") ?? (n as HTMLElement).getAttribute("aria-label") ?? ""}`)
        .sort()
        .join("|"),
    );
    expect(imageFingerprint.length).toBeGreaterThan(0);

    await editorPage.selectBlockByType("button");
    const buttonFingerprint = await panel.evaluate((el) =>
      Array.from(el.querySelectorAll("input, select, button"))
        .map((n) => `${n.tagName}:${(n as HTMLElement).getAttribute("type") ?? (n as HTMLElement).getAttribute("aria-label") ?? ""}`)
        .sort()
        .join("|"),
    );
    expect(buttonFingerprint.length).toBeGreaterThan(0);
    expect(buttonFingerprint).not.toBe(imageFingerprint);
  });
});
