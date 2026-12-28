import { test, expect } from "../fixtures/editor.fixture";

/**
 * Table cells hold inline HTML and are edited with the rich-text editor, in
 * both DOM modes. The content is stored without a schemaVersion, so it is
 * read as a template from before 1.0: its plain-text cells are escaped on
 * load and must show the text they always showed.
 */

const CONTENT = {
  settings: {
    width: 600,
    backgroundColor: "#ffffff",
    textColor: "#1a1a1a",
    fontFamily: "Arial, sans-serif",
    locale: "en",
  },
  blocks: [
    {
      id: "rich-table",
      type: "table",
      hasHeaderRow: false,
      borderColor: "#cccccc",
      borderWidth: 1,
      cellPadding: 8,
      fontSize: 14,
      textAlign: "left",
      styles: { padding: { top: 10, right: 10, bottom: 10, left: 10 } },
      rows: [
        {
          id: "r1",
          cells: [
            { id: "c1", content: "Weight & size" },
            { id: "c2", content: "1 < 2 <b>not bold</b>" },
          ],
        },
      ],
    },
  ],
};

test.describe("rich-text table cells", () => {
  test.beforeEach(async ({ openSharedContent }) => {
    await openSharedContent("rich-table-cells", CONTENT);
  });

  test("shows cells stored before 1.0 as the text they held", async ({
    page,
  }) => {
    const cells = page.locator('[data-block-id="rich-table"] td');
    await expect(cells).toHaveCount(2);
    await expect(cells.nth(0)).toHaveText("Weight & size");
    await expect(cells.nth(1)).toHaveText("1 < 2 <b>not bold</b>");
    await expect(cells.nth(1).locator("b")).toHaveCount(0);
  });

  test("edits a cell: a line break on Enter, Escape to finish", async ({
    page,
  }) => {
    const cell = page.locator('[data-block-id="rich-table"] td').first();
    await cell.click();
    const editable = cell.locator('[contenteditable="true"]');
    await expect(editable).toBeVisible();
    await expect(editable.locator("p")).toHaveCount(0);

    await editable.press("End");
    await page.keyboard.type(" kg");
    await page.keyboard.press("Enter");
    await page.keyboard.type("per unit");
    await page.keyboard.press("Escape");

    await expect(cell.locator('[contenteditable="true"]')).toHaveCount(0);
    await expect(cell.locator("br")).toHaveCount(1);
    await expect(cell).toHaveText("Weight & size kgper unit");
  });

  test("moves to the next cell on Tab", async ({ page }) => {
    const cells = page.locator('[data-block-id="rich-table"] td');
    await cells.first().click();
    await expect(
      cells.first().locator('[contenteditable="true"]'),
    ).toBeVisible();

    await page.keyboard.press("Tab");

    await expect(cells.first().locator('[contenteditable="true"]')).toHaveCount(
      0,
    );
    await expect(
      cells.nth(1).locator('[contenteditable="true"]'),
    ).toBeVisible();
  });

  test("bolds a cell's text from the toolbar", async ({ page }) => {
    const cell = page.locator('[data-block-id="rich-table"] td').first();
    await cell.click();
    const editable = cell.locator('[contenteditable="true"]');
    await expect(editable).toBeVisible();

    await editable.press("ControlOrMeta+a");
    await page.getByRole("button", { name: "Bold (Ctrl+B)" }).click();
    await page.keyboard.press("Escape");

    await expect(cell.locator("strong")).toHaveText("Weight & size");
  });

  test("merges a cell with the next one and splits it again", async ({
    page,
  }) => {
    const table = page.locator('[data-block-id="rich-table"]');
    const cells = table.locator("td");
    await cells.first().click();
    await expect(
      cells.first().locator('[contenteditable="true"]'),
    ).toBeVisible();

    const split = page.getByTestId("table-cell-split");
    await expect(split).toBeDisabled();
    await page.getByTestId("table-cell-merge-next").click();

    await expect(cells).toHaveCount(1);
    await expect(cells.first()).toHaveAttribute("colspan", "2");
    await expect(
      cells.first().locator('[contenteditable="true"]'),
    ).toBeVisible();
    await expect(page.getByTestId("table-cell-merge-next")).toBeDisabled();
    // The open editor holds the merged content, so typing keeps both texts.
    await expect(cells.first()).toContainText("1 < 2");
    await page.keyboard.type("!");
    await expect(cells.first()).toContainText("Weight & size");
    await expect(cells.first()).toContainText("not bold</b>!");

    await split.click();
    await expect(cells).toHaveCount(2);
    await expect(cells.first()).not.toHaveAttribute("colspan", /.*/);
    await page.keyboard.press("Escape");
    await expect(cells.nth(0)).toHaveText("Weight & size1 < 2 <b>not bold</b>!");
    await expect(cells.nth(1)).toHaveText("");
  });
});
