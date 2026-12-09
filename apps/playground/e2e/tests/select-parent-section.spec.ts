import type { Locator } from "@playwright/test";
import { test, expect } from "../fixtures/editor.fixture";
import { SELECTORS } from "../helpers/selectors";

/**
 * A section whose children fill it, as an HTML import produces, has no bare
 * area to click: every click selects a child. A child's action bar carries
 * Select section, which brings the section's own toolbar and actions back
 * (#1397).
 */

const CHILD_PADDING = { padding: { top: 12, right: 24, bottom: 12, left: 24 } };

const CONTENT = {
  settings: {
    width: 600,
    backgroundColor: "#ffffff",
    textColor: "#1a1a1a",
    fontFamily: "Arial",
    locale: "en",
  },
  blocks: [
    {
      id: "filled-section",
      type: "section",
      columns: "1",
      styles: { padding: { top: 0, right: 0, bottom: 0, left: 0 } },
      children: [
        [
          {
            id: "header-title",
            type: "title",
            level: 2,
            content: "<p>Header</p>",
            styles: CHILD_PADDING,
          },
          {
            id: "header-copy",
            type: "paragraph",
            content: "<p>Every pixel of this section belongs to a child.</p>",
            styles: CHILD_PADDING,
          },
        ],
      ],
    },
  ],
};

/** The topmost element at `button`'s centre is the button itself. */
function isOnTop(button: Locator): Promise<boolean> {
  return button.evaluate((element) => {
    const root = element.getRootNode() as Document | ShadowRoot;
    const box = element.getBoundingClientRect();
    const hit = root.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2,
    );
    return !!hit && element.contains(hit);
  });
}

test.describe("select section from a nested block", () => {
  test("a click inside a filled section selects a child, never the section", async ({
    openSharedContent,
    page,
  }) => {
    await openSharedContent("select-parent-section", CONTENT);
    const section = page.locator('[data-block-id="filled-section"]');

    await page.locator('[data-block-id="header-copy"]').click();

    await expect(section).not.toHaveClass(/tpl-block--selected/);
    await expect(
      page.locator('[data-block-id="header-copy"]'),
    ).toHaveClass(/tpl-block--selected/);
  });

  test("Select section selects the section and shows its own actions", async ({
    openSharedContent,
    page,
  }) => {
    await openSharedContent("select-parent-section", CONTENT);
    const section = page.locator('[data-block-id="filled-section"]');
    await page.locator('[data-block-id="header-copy"]').click();

    const selectSection = page.locator(SELECTORS.blockSelectParent);
    await expect(selectSection).toHaveCount(1);
    expect(await isOnTop(selectSection)).toBe(true);
    await selectSection.click();

    await expect(section).toHaveClass(/tpl-block--selected/);
    await expect(page.locator(SELECTORS.blockSelectParent)).toHaveCount(0);
    await expect(page.locator(SELECTORS.blockToolbar)).toBeVisible();
    // Focus stays in the editor: on the section's grip.
    await expect(
      section.locator("> .tpl-block-actions .tpl-block-btn"),
    ).toBeFocused();
  });

  test("the selected section duplicates as a whole", async ({
    openSharedContent,
    page,
  }) => {
    await openSharedContent("select-parent-section", CONTENT);
    await page.locator('[data-block-id="header-title"]').click();
    await page.locator(SELECTORS.blockSelectParent).click();

    await page
      .locator(
        '[data-block-id="filled-section"] > .tpl-block-actions button[aria-label="Duplicate block"]',
      )
      .click();

    await expect(page.locator('[data-block-type="section"]')).toHaveCount(2);
    const copy = page.locator(
      '[data-block-type="section"]:not([data-block-id="filled-section"])',
    );
    await expect(copy.locator('[data-block-type="title"]')).toHaveCount(1);
    await expect(copy.locator('[data-block-type="paragraph"]')).toHaveCount(1);
  });
});
