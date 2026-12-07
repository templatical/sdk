import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test, expect } from "../fixtures/editor.fixture";
import { SELECTORS } from "../helpers/selectors";
import { animationsFinished } from "../helpers/motion";
import type { Page } from "@playwright/test";

/**
 * Saved blocks in the OSS editor, backed by the playground's always-on
 * `createLocalStorageSavedBlocksProvider()`.
 *
 * Seeding goes through `addInitScript` so the store is populated before any
 * page JS runs — the provider is read during the editor's mount, so setting
 * localStorage after `goto()` would race the initial load.
 */

const STORE_KEY = "templatical:saved-blocks:saved-blocks";

/** Padding matches what the block factories emit, so the canvas renders it. */
const PAD = { padding: { top: 10, right: 10, bottom: 10, left: 10 } };

const SEEDED = [
  {
    id: "seed-hero",
    name: "Hero Header",
    content: [
      {
        id: "stored-title-1",
        type: "title",
        content: "<p>Seeded hero</p>",
        level: 2,
        textAlign: "left",
        styles: PAD,
      },
      {
        id: "stored-para-1",
        type: "paragraph",
        content: "<p>Seeded paragraph</p>",
        styles: PAD,
      },
    ],
    // Distinct from Footer CTA so the relative-timestamp label has real data;
    // list order comes from this array, not from the timestamps.
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
  {
    id: "seed-footer",
    name: "Footer CTA",
    content: [
      {
        id: "stored-title-2",
        type: "title",
        content: "<p>Footer heading</p>",
        level: 3,
        textAlign: "center",
        styles: PAD,
      },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

async function seedSavedBlocks(page: Page, entries: unknown[]): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key as string, value as string);
    },
    [STORE_KEY, JSON.stringify(entries)] as const,
  );
}

/**
 * An empty library — written as `[]` rather than removing the key.
 *
 * The playground seeds a template's demo saved blocks when its key is *absent*,
 * so deleting the key would hand these tests three fixtures instead of nothing.
 * An explicit empty array is how a caller opts out of seeding.
 */
async function clearSavedBlocks(page: Page): Promise<void> {
  await page.addInitScript((key) => {
    localStorage.setItem(key as string, "[]");
  }, STORE_KEY);
}

test.describe("saved blocks", () => {
  /**
   * Inverted deliberately: the rail entry used to be gated on the loaded count,
   * so it appeared only once the provider's `list()` resolved — a slow endpoint
   * shifted the rail mid-session, and an empty library hid the feature so a user
   * could never find it. It is now gated on availability alone, and an empty
   * library opens to the empty state that explains how to fill it.
   */
  test("shows the browser rail with an empty library, opening to the empty state", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await clearSavedBlocks(page);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    await expect(page.locator(SELECTORS.sidebarRail)).toBeVisible();
    const rail = page.locator(SELECTORS.savedBlocksRailBtn);
    await expect(rail).toBeVisible();

    await rail.click();
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeVisible();
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(0);
    await expect(page.locator(SELECTORS.savedBlocksBrowser)).toContainText(
      "No saved blocks yet",
    );
  });

  test("carries no count badge on the rail entry", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    // Two entries are seeded, but the rail never renders the number — it would
    // read 0 and then pop once the list landed.
    const rail = page.locator(SELECTORS.savedBlocksRailBtn);
    await expect(rail).toBeVisible();
    await expect(rail).not.toContainText("2");
  });

  test("lists saved blocks and inserts one with fresh block ids", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    // Rail appears once the provider's list resolves.
    const rail = page.locator(SELECTORS.savedBlocksRailBtn);
    await expect(rail).toBeVisible();

    const idsBefore = await editorPage.getTopLevelBlockIds();
    const countBefore = idsBefore.length;

    await rail.click();

    // The browser modal is a lazily-loaded chunk; wait for its heading.
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeVisible();

    const cards = page.locator(SELECTORS.savedBlocksCard);
    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText("Hero Header");
    await expect(cards.first()).toContainText("2 blocks");

    // Select "Hero Header" and insert it at the beginning.
    await cards.first().click();
    await page
      .locator(SELECTORS.savedBlocksBrowser)
      .locator("select")
      .selectOption("beginning");
    await page
      .locator(SELECTORS.savedBlocksBrowser)
      .getByRole("button", { name: "Insert", exact: true })
      .click();

    // Modal closes and the two stored blocks land on the canvas.
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeHidden();
    await expect
      .poll(() => editorPage.getTopLevelBlockIds().then((ids) => ids.length))
      .toBe(countBefore + 2);

    const idsAfter = await editorPage.getTopLevelBlockIds();
    const added = idsAfter.filter((id) => !idsBefore.includes(id));
    expect(added).toHaveLength(2);

    // Fresh ids: the stored copy's ids must never reach the canvas, or a second
    // insert of the same entry would collide.
    expect(added).not.toContain("stored-title-1");
    expect(added).not.toContain("stored-para-1");

    // Inserted at the beginning, in stored order.
    const types = await editorPage.getTopLevelBlockTypes();
    expect(types.slice(0, 2)).toEqual(["title", "paragraph"]);

    // The store itself is untouched by an insert.
    const stored = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key as string) ?? "[]"),
      STORE_KEY,
    );
    expect(stored).toHaveLength(2);
    expect(stored[0].content.map((b: { id: string }) => b.id)).toEqual([
      "stored-title-1",
      "stored-para-1",
    ]);
  });

  test("renames a saved block through the provider", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeVisible();

    await page
      .locator(SELECTORS.savedBlocksBrowser)
      .locator(SELECTORS.savedBlocksRenameBtn)
      .first()
      .click();

    const input = page
      .locator(SELECTORS.savedBlocksBrowser)
      .locator('input[aria-label="Rename"]');
    await expect(input).toBeVisible();
    await input.fill("Renamed Hero");
    await input.press("Enter");

    // The card reflects the new name...
    await expect(page.locator(SELECTORS.savedBlocksCard).first()).toContainText(
      "Renamed Hero",
    );

    // ...and the provider persisted it.
    await expect
      .poll(async () => {
        const stored = await page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key as string) ?? "[]"),
          STORE_KEY,
        );
        return stored.find((e: { id: string }) => e.id === "seed-hero")?.name;
      })
      .toBe("Renamed Hero");
  });

  test("deletes a saved block after confirmation", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeVisible();
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);

    // Scoped and looked up the way an integrator's test would: the card by its
    // text, its actions by role and exact name inside it.
    const card = page.locator(SELECTORS.savedBlocksCard, {
      hasText: "Hero Header",
    });

    // First click arms the confirmation; only the second deletes.
    await card.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);

    await card
      .getByRole("button", { name: "Delete this saved block?", exact: true })
      .click();

    await expect(card).toHaveCount(0);
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(1);
    await expect
      .poll(async () => {
        const stored = await page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key as string) ?? "[]"),
          STORE_KEY,
        );
        return stored.map((e: { id: string }) => e.id);
      })
      .toEqual(["seed-footer"]);
  });

  /**
   * A card holds Rename, Delete and the inline confirm, so it cannot itself be
   * a button: a button may not contain controls. A screen reader announces a
   * control inside a control, and the button's accessible name absorbs theirs.
   * The rule #738 applied to merge-tag fields.
   */
  test("a card nests no control inside another", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await page.locator(SELECTORS.savedBlocksRailBtn).click();

    const browser = page.locator(SELECTORS.savedBlocksBrowser);
    const card = page.locator(SELECTORS.savedBlocksCard, {
      hasText: "Hero Header",
    });
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);
    await expect(card.locator(SELECTORS.savedBlocksDeleteBtn)).toHaveCount(1);
    await expect(browser.locator("button button")).toHaveCount(0);

    // The select button is named by the entry alone, not by its actions.
    await expect(
      card.getByRole("button", { name: "Hero Header 2 blocks", exact: true }),
    ).toHaveAttribute("aria-pressed", "false");

    await card.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(
      card.getByRole("button", {
        name: "Delete this saved block?",
        exact: true,
      }),
    ).toBeVisible();
    await expect(browser.locator("button button")).toHaveCount(0);
  });

  /**
   * The ring belongs to the entry, not to the select button inside it: that
   * button covers only the name rows, so it paints the ring on an overlay
   * spanning the card instead of on itself.
   */
  test("keyboard focus rings the whole card and Space selects it", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await page.locator(SELECTORS.savedBlocksRailBtn).click();

    const browser = page.locator(SELECTORS.savedBlocksBrowser);
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);
    const select = page
      .locator(SELECTORS.savedBlocksCard, { hasText: "Hero Header" })
      .getByRole("button", { name: "Hero Header 2 blocks", exact: true });

    // Tab from the search box, so focus is keyboard focus (:focus-visible).
    // SEEDED has no categories, so no filter sits between it and the card.
    await browser.locator('input[type="text"]').focus();
    await page.keyboard.press("Tab");
    await expect(select).toBeFocused();

    const ring = await select.evaluate((el) => {
      const overlay = getComputedStyle(el, "::after");
      const card = el.closest(
        '[data-testid="saved-block-card"]',
      ) as HTMLElement;
      return {
        own: getComputedStyle(el).boxShadow,
        overlay: overlay.boxShadow,
        top: overlay.top,
        left: overlay.left,
        width: Math.round(parseFloat(overlay.width)),
        height: Math.round(parseFloat(overlay.height)),
        radius: overlay.borderRadius,
        cardWidth: card.offsetWidth,
        cardHeight: card.offsetHeight,
        cardRadius: getComputedStyle(card).borderRadius,
      };
    });
    // One ring, not two: the button's own is suppressed.
    expect(ring.own).toBe("none");
    expect(ring.overlay).toContain("0px 0px 0px 3px");
    // The overlay spans the card's border box: its padding box, out by the
    // 1px border on each side.
    expect(ring.top).toBe("-1px");
    expect(ring.left).toBe("-1px");
    expect(ring.width).toBe(ring.cardWidth);
    expect(ring.height).toBe(ring.cardHeight);
    // …and takes its corners: card and overlay both read --tpl-radius-sm, so
    // the ring follows the card's outline. An unresolved token computes 0px.
    expect(ring.cardRadius).toBe("7px");
    expect(ring.radius).toBe("7px");

    await page.keyboard.press("Space");
    await expect(select).toHaveAttribute("aria-pressed", "true");
  });
});

/**
 * The delete confirm shares a card's bottom row with up to five type icons, an
 * overflow count and the timestamp. The full question, "Delete this saved
 * block?", can't fit a crowded row: it wrapped onto two lines, grew the card
 * and squeezed the icons. So the confirm shows a short label, keeps the full
 * question as its accessible name, and the timestamp is the only item that
 * gives way.
 */
test.describe("saved blocks — crowded card confirm", () => {
  const DAY = 86_400_000;

  /** The editor's locale files: a locale a contributor adds is measured too. */
  const LOCALES_DIR = join(
    dirname(fileURLToPath(import.meta.url)),
    "../../../../packages/editor/src/i18n/locales",
  );
  const EDITOR_LOCALES = readdirSync(LOCALES_DIR)
    .filter((name) => name.endsWith(".ts"))
    .map((name) => name.slice(0, -".ts".length))
    .sort();

  /** The strings this spec reads from a locale file. */
  interface LocaleStrings {
    savedBlocks: { deleteConfirmShort: string };
    time: {
      daysAgo: { one: string; few?: string; many?: string; other: string };
    };
  }

  /**
   * Seven block types, so the row shows five icons and "+2". Only each
   * block's type reaches the card, and the entry is never previewed.
   */
  function crowdedEntry(updatedAt: string) {
    return {
      id: "seed-crowded",
      name: "Kitchen Sink",
      content: [
        {
          id: "crowded-1",
          type: "title",
          content: "<p>Title</p>",
          level: 2,
          textAlign: "left",
          styles: PAD,
        },
        {
          id: "crowded-2",
          type: "paragraph",
          content: "<p>Paragraph</p>",
          styles: PAD,
        },
        { id: "crowded-3", type: "image", src: "", alt: "", styles: PAD },
        { id: "crowded-4", type: "button", text: "Go", url: "#", styles: PAD },
        { id: "crowded-5", type: "divider", styles: PAD },
        { id: "crowded-6", type: "spacer", height: 20, styles: PAD },
        { id: "crowded-7", type: "html", content: "<p>HTML</p>", styles: PAD },
      ],
      createdAt: updatedAt,
      updatedAt,
    };
  }

  test("keeps the armed confirm on one line inside the card, in every locale", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    // 280 days old: a three-digit day count, the widest timestamp a card shows
    // for most of a year.
    await seedSavedBlocks(page, [
      crowdedEntry(new Date(Date.now() - 280 * DAY).toISOString()),
    ]);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await page.locator(SELECTORS.savedBlocksRailBtn).click();

    const card = page.locator(SELECTORS.savedBlocksCard, {
      hasText: "Kitchen Sink",
    });
    await expect(card).toContainText("+2");
    // The dialog scales in, and geometry read mid-animation is scaled down.
    await animationsFinished(page.locator(SELECTORS.savedBlocksBrowser));

    await card.getByRole("button", { name: "Delete", exact: true }).click();
    const confirm = card.getByRole("button", {
      name: "Delete this saved block?",
      exact: true,
    });
    await expect(confirm).toBeVisible();

    /** The armed row's geometry, optionally after swapping in other text. */
    const measureRow = (text?: { label: string; stamp: string }) =>
      confirm.evaluate((button, text) => {
        const row = button.parentElement as HTMLElement;
        if (text) button.textContent = text.label;
        // The height this label gives the button on one line, measured with
        // wrapping off rather than summed from computed values: the button's
        // `line-height` is `normal` without a host reset, so the line box
        // follows the fonts the label uses (Japanese makes it 2px taller).
        button.style.whiteSpace = "nowrap";
        const oneLine = button.getBoundingClientRect().height;
        button.style.whiteSpace = "";
        if (text) {
          row.querySelector(
            '[data-testid="saved-block-updated"]',
          )!.textContent = text.stamp;
        }
        const box = button.getBoundingClientRect();
        return {
          height: box.height,
          oneLine,
          overflow: Math.round(box.right - row.getBoundingClientRect().right),
          icons: Array.from(
            row.querySelectorAll(":scope > svg"),
            (svg) => svg.getBoundingClientRect().width,
          ),
        };
      }, text);

    const en = await measureRow();
    expect(en.height).toBe(en.oneLine);
    expect(en.overflow).toBeLessThanOrEqual(0);
    expect(en.icons).toEqual([14, 14, 14, 14, 14]);

    // The scene renders English only, so each locale's label and timestamp
    // are measured in this same crowded row.
    for (const locale of EDITOR_LOCALES) {
      const { default: t } = (await import(
        pathToFileURL(join(LOCALES_DIR, `${locale}.ts`)).href
      )) as { default: LocaleStrings };
      const label = t.savedBlocks.deleteConfirmShort;
      expect(label, `${locale} label`).toBeTruthy();
      const form = new Intl.PluralRules(locale).select(280);
      const entry = t.time.daysAgo;
      const template =
        (entry as Record<string, string | undefined>)[form] ?? entry.other;

      const row = await measureRow({
        label,
        stamp: template.replace("{days}", "280"),
      });
      expect(row.height, `${locale} confirm height`).toBe(row.oneLine);
      expect(row.overflow, `${locale} overflow`).toBeLessThanOrEqual(0);
      expect(row.icons, `${locale} icons`).toEqual([14, 14, 14, 14, 14]);
    }
  });
});

/**
 * Arming a delete, deleting and closing a rename each unmount the element that
 * holds focus. Each hands focus on rather than dropping it to the page, which
 * would send a keyboard user back to the top.
 */
test.describe("saved blocks — keyboard focus", () => {
  test("arming focuses the confirm, Escape backs out, and a delete moves focus on", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await page.locator(SELECTORS.savedBlocksRailBtn).click();

    const browser = page.locator(SELECTORS.savedBlocksBrowser);
    const hero = page.locator(SELECTORS.savedBlocksCard, {
      hasText: "Hero Header",
    });
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);
    const trash = hero.getByRole("button", { name: "Delete", exact: true });
    const confirm = hero.getByRole("button", {
      name: "Delete this saved block?",
      exact: true,
    });

    await trash.focus();
    await page.keyboard.press("Enter");
    await expect(confirm).toBeFocused();

    // Escape at the confirm backs out to the trash, not out of the browser.
    await page.keyboard.press("Escape");
    await expect(confirm).toHaveCount(0);
    await expect(browser).toBeVisible();
    await expect(trash).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(confirm).toBeFocused();
    await page.keyboard.press("Enter");

    // The entry that moved into the deleted one's place takes focus.
    await expect(hero).toHaveCount(0);
    await expect(
      page
        .locator(SELECTORS.savedBlocksCard, { hasText: "Footer CTA" })
        .getByRole("button", { name: "Footer CTA 1 block", exact: true }),
    ).toBeFocused();
  });

  test("Enter and Escape in a rename hand focus back to Rename", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await page.locator(SELECTORS.savedBlocksRailBtn).click();

    const browser = page.locator(SELECTORS.savedBlocksBrowser);
    const hero = page.locator(SELECTORS.savedBlocksCard, {
      hasText: "Hero Header",
    });
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);
    const rename = hero.getByRole("button", { name: "Rename", exact: true });
    const input = browser.locator('input[aria-label="Rename"]');

    await rename.focus();
    await page.keyboard.press("Enter");
    await expect(input).toBeFocused();
    await input.fill("Hero Header v2");
    await page.keyboard.press("Enter");

    await expect(input).toHaveCount(0);
    await expect(hero).toContainText("Hero Header v2");
    await expect(rename).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(input).toBeFocused();
    await page.keyboard.press("Escape");

    await expect(input).toHaveCount(0);
    await expect(browser).toBeVisible();
    await expect(rename).toBeFocused();
  });
});

/**
 * The canvas pick session — the flow that replaced the save dialog's checklist.
 *
 * The checklist labelled rows `"${type} ${index + 1}"`, so with several same-type
 * blocks in a row you couldn't tell which row was which block. Picking happens on
 * the canvas instead, where the user's mental model already is.
 */
test.describe("saved blocks — pick session", () => {
  async function bootEmptyStore(page: Page): Promise<void> {
    await clearSavedBlocks(page);
  }

  /** An open code drawer shortens the canvas; pick-session clicks need room. */
  async function closeCodeDrawer(page: Page): Promise<void> {
    const drawer = page.locator(SELECTORS.codeDrawer);
    if (await drawer.isVisible()) {
      await page.getByRole("button", { name: "Code" }).click();
      await expect(drawer).toBeHidden();
    }
  }

  /** Select the first block and start a session from its bookmark action. */
  async function startSession(
    page: Page,
    editorPage: { selectBlock(i: number): Promise<void> },
  ): Promise<void> {
    await editorPage.selectBlock(0);
    await page.locator(SELECTORS.savedBlocksSaveAction).click();
    await expect(page.locator(SELECTORS.savedBlocksPickBar)).toBeVisible();
  }

  test("picks multiple blocks on the canvas and saves them", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await bootEmptyStore(page);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await closeCodeDrawer(page);

    // The rail entry is present from the start now, empty library or not — it's
    // gated on availability, not on how many entries happen to be loaded.
    await expect(page.locator(SELECTORS.savedBlocksRailBtn)).toBeVisible();

    await startSession(page, editorPage);
    await expect(page.locator(SELECTORS.savedBlocksPickCount)).toContainText(
      "1",
    );
    // The seeding block is marked, and the action bar steps aside for the mode.
    await expect(page.locator(SELECTORS.blockPicked)).toHaveCount(1);
    await expect(page.locator(SELECTORS.blockActions)).toHaveCount(0);

    // Pick two more by plain clicks — no modifier keys.
    const blocks = editorPage.getTopLevelBlocks();
    await blocks.nth(1).click({ position: { x: 5, y: 5 } });
    await blocks.nth(2).click({ position: { x: 5, y: 5 } });
    await expect(page.locator(SELECTORS.savedBlocksPickCount)).toContainText(
      "3",
    );
    await expect(page.locator(SELECTORS.blockPicked)).toHaveCount(3);

    // Clicking a picked block again removes it.
    await blocks.nth(2).click({ position: { x: 5, y: 5 } });
    await expect(page.locator(SELECTORS.savedBlocksPickCount)).toContainText(
      "2",
    );

    await page.locator(SELECTORS.savedBlocksPickConfirm).click();

    // Bar gives way to the name-only dialog, which reports what it's saving.
    await expect(page.locator(SELECTORS.savedBlocksPickBar)).toHaveCount(0);
    await expect(page.locator(SELECTORS.saveBlockDialogTitle)).toBeVisible();
    await expect(page.locator(SELECTORS.savedBlocksSaveSummary)).toContainText(
      "2",
    );
    // Everything below is scoped to the dialog: ToggleSwitch and text inputs are
    // used widely elsewhere in the editor, and "Save Block" also labels the pick
    // bar's confirm button.
    const dialog = page.locator('[role="dialog"]', {
      has: page.locator(SELECTORS.saveBlockDialogTitle),
    });
    // The checklist is gone for good.
    await expect(dialog.locator('button[role="switch"]')).toHaveCount(0);

    await dialog.locator(SELECTORS.savedBlocksNameInput).fill("Header group");
    await dialog
      .getByRole("button", { name: "Save Block", exact: true })
      .click();

    // Persisted with exactly the two picked blocks.
    await expect
      .poll(async () => {
        const stored = await page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key as string) ?? "[]"),
          STORE_KEY,
        );
        return stored.map((e: { name: string; content: unknown[] }) => [
          e.name,
          e.content.length,
        ]);
      })
      .toEqual([["Header group", 2]]);

    // The rail entry was already there and is unmoved by the save — no shift.
    await expect(page.locator(SELECTORS.savedBlocksRailBtn)).toBeVisible();
  });

  test("Cancel leaves the store and the canvas untouched", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await bootEmptyStore(page);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await closeCodeDrawer(page);

    const idsBefore = await editorPage.getTopLevelBlockIds();

    await startSession(page, editorPage);
    await editorPage
      .getTopLevelBlocks()
      .nth(1)
      .click({ position: { x: 5, y: 5 } });
    await expect(page.locator(SELECTORS.savedBlocksPickCount)).toContainText(
      "2",
    );

    await page.locator(SELECTORS.savedBlocksPickCancel).click();

    await expect(page.locator(SELECTORS.savedBlocksPickBar)).toHaveCount(0);
    await expect(page.locator(SELECTORS.blockPicked)).toHaveCount(0);
    await expect(page.locator(SELECTORS.saveBlockDialogTitle)).toHaveCount(0);
    // Nothing saved, nothing moved.
    const stored = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key as string) ?? "[]"),
      STORE_KEY,
    );
    expect(stored).toEqual([]);
    expect(await editorPage.getTopLevelBlockIds()).toEqual(idsBefore);
  });

  test("Escape cancels the session", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await bootEmptyStore(page);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await closeCodeDrawer(page);

    await startSession(page, editorPage);
    await page.keyboard.press("Escape");

    await expect(page.locator(SELECTORS.savedBlocksPickBar)).toHaveCount(0);
    await expect(page.locator(SELECTORS.blockPicked)).toHaveCount(0);
  });

  /**
   * The dialog previews the picks in the order they were picked — not canvas
   * order — and lets that order be dragged before saving.
   *
   * Sortable runs in force-fallback (pointer-event) mode, so `locator.dragTo`
   * can't drive it: the drag is mouse-stepped like `EditorPage.reorderBlock`.
   */
  test("previews picks in pick order and saves the dragged order", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await bootEmptyStore(page);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await closeCodeDrawer(page);

    const canvasIds = await editorPage.getTopLevelBlockIds();
    expect(canvasIds.length).toBeGreaterThanOrEqual(3);

    await startSession(page, editorPage);

    // Pick the THIRD block before the SECOND, so pick order and canvas order
    // disagree — that disagreement is the whole point of the assertion below.
    const blocks = editorPage.getTopLevelBlocks();
    await blocks.nth(2).click({ position: { x: 5, y: 5 } });
    await blocks.nth(1).click({ position: { x: 5, y: 5 } });
    await expect(page.locator(SELECTORS.savedBlocksPickCount)).toContainText(
      "3",
    );

    await page.locator(SELECTORS.savedBlocksPickConfirm).click();
    await expect(page.locator(SELECTORS.saveBlockDialogTitle)).toBeVisible();

    const dialog = page.locator('[role="dialog"]', {
      has: page.locator(SELECTORS.saveBlockDialogTitle),
    });
    const rows = dialog.locator(SELECTORS.savedBlocksReorderRow);
    await expect(rows).toHaveCount(3);

    const rowIds = () =>
      rows.evaluateAll((els) =>
        els.map((el) => el.getAttribute("data-block-id") ?? ""),
      );

    const pickOrder = [canvasIds[0], canvasIds[2], canvasIds[1]];
    expect(await rowIds()).toEqual(pickOrder);
    // Guard against a vacuous pass: pick order must differ from canvas order,
    // or this test would also pass with the old document-order derivation.
    expect(pickOrder).not.toEqual(canvasIds.slice(0, 3));

    // Drag the first row past the second, measured once the panel has
    // finished scaling in: mid-animation the rows sit higher than they settle.
    await animationsFinished(dialog);
    const handle = rows.nth(0).locator(SELECTORS.savedBlocksReorderHandle);
    const handleBox = await handle.boundingBox();
    const targetBox = await rows.nth(1).boundingBox();
    if (!handleBox || !targetBox) throw new Error("Drag bounds unavailable");

    const startX = handleBox.x + handleBox.width / 2;
    const startY = handleBox.y + handleBox.height / 2;
    const endX = targetBox.x + targetBox.width / 2;
    // Just past the target's midpoint — that's the threshold Sortable swaps on.
    // Aiming at the target's bottom edge instead overshoots: the list reflows
    // the moment the first swap lands, and the pointer ends up past the NEXT
    // row's midpoint too, producing a two-position move. Rows here are
    // block-sized and uneven, so the margin for that is small.
    const endY = targetBox.y + targetBox.height / 2 + 4;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    const steps = 20;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      await page.mouse.move(
        startX + (endX - startX) * t,
        startY + (endY - startY) * t,
      );
    }
    await page.mouse.up();

    const draggedOrder = [canvasIds[2], canvasIds[0], canvasIds[1]];
    await expect.poll(rowIds, { timeout: 5000 }).toEqual(draggedOrder);

    await dialog.locator(SELECTORS.savedBlocksNameInput).fill("Dragged group");
    await dialog
      .getByRole("button", { name: "Save Block", exact: true })
      .click();

    // Persisted in the dragged order, with the canvas block ids intact (the
    // provider stores content verbatim; ids are only regenerated on insert).
    await expect
      .poll(async () => {
        const stored = await page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key as string) ?? "[]"),
          STORE_KEY,
        );
        return stored.map((e: { name: string; content: { id: string }[] }) => [
          e.name,
          e.content.map((b) => b.id),
        ]);
      })
      .toEqual([["Dragged group", draggedOrder]]);
  });

  test("clicking inside a section picks the whole section, not the child", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await bootEmptyStore(page);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await closeCodeDrawer(page);

    await startSession(page, editorPage);

    // Click a block nested in a section column.
    const child = page
      .locator('[data-block-type="section"] .tpl-block-content .tpl-block')
      .first();
    await child.click({ position: { x: 5, y: 5 } });

    // Two picks: the seeding block plus the section — never the child itself.
    await expect(page.locator(SELECTORS.savedBlocksPickCount)).toContainText(
      "2",
    );
    // The section element itself carries the picked state — a stronger check
    // than looking for a marker somewhere inside it.
    await expect(
      page.locator(`[data-block-type="section"]${SELECTORS.blockPicked}`),
    ).toHaveCount(1);
  });
});

/**
 * Categories: optional free-text grouping. Filtering runs in the editor over
 * whatever `list()` returned, so the provider stays a dumb store.
 */
test.describe("saved blocks — categories", () => {
  const CATEGORISED = [
    {
      id: "seed-promo",
      name: "Spring promo",
      category: "Promos",
      content: [
        {
          id: "cat-title-1",
          type: "title",
          content: "<p>Promo</p>",
          level: 2,
          textAlign: "left",
          styles: PAD,
        },
      ],
    },
    {
      id: "seed-head",
      name: "Main header",
      category: "Headers",
      content: [
        {
          id: "cat-title-2",
          type: "title",
          content: "<p>Header</p>",
          level: 2,
          textAlign: "left",
          styles: PAD,
        },
      ],
    },
    {
      id: "seed-plain",
      name: "Uncategorised bit",
      content: [
        {
          id: "cat-title-3",
          type: "title",
          content: "<p>Plain</p>",
          level: 3,
          textAlign: "left",
          styles: PAD,
        },
      ],
    },
  ];

  async function openBrowser(
    page: Page,
    scenePage: {
      goto(id: string, query?: Record<string, string>): Promise<void>;
    },
    editorPage: {
      waitForReady(): Promise<void>;
      dismissOverlays(): Promise<void>;
    },
  ): Promise<void> {
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeVisible();
  }

  test("filters the browser by category and composes with search", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, CATEGORISED);
    await openBrowser(page, scenePage, editorPage);

    const cards = page.locator(SELECTORS.savedBlocksCard);
    await expect(cards).toHaveCount(3);

    // Options are derived from the entries, so exactly the used ones appear.
    const filter = page.locator(SELECTORS.savedBlocksCategoryFilter);
    await expect(filter.locator("option")).toHaveText([
      "All categories",
      "Headers",
      "Promos",
    ]);

    await filter.selectOption("Promos");
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("Spring promo");

    // Search narrows further, and the two compose rather than replacing.
    await page
      .locator(SELECTORS.savedBlocksBrowser)
      .locator('input[type="text"]')
      .fill("zzz");
    await expect(cards).toHaveCount(0);

    await page
      .locator(SELECTORS.savedBlocksBrowser)
      .locator('input[type="text"]')
      .fill("");
    await filter.selectOption("");
    await expect(cards).toHaveCount(3);
  });

  test("saves a new block with a category and filters by it", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await clearSavedBlocks(page);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    await editorPage.selectBlock(0);
    await page.locator(SELECTORS.savedBlocksSaveAction).click();
    await page.locator(SELECTORS.savedBlocksPickConfirm).click();

    const dialog = page.locator('[role="dialog"]', {
      has: page.locator(SELECTORS.saveBlockDialogTitle),
    });
    await dialog.locator(SELECTORS.savedBlocksNameInput).fill("Categorised");
    await dialog.locator(SELECTORS.savedBlocksCategoryInput).fill("Promos");
    await dialog
      .getByRole("button", { name: "Save Block", exact: true })
      .click();

    // Persisted with the category attached.
    await expect
      .poll(async () => {
        const stored = await page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key as string) ?? "[]"),
          STORE_KEY,
        );
        return stored.map((e: { name: string; category?: string }) => [
          e.name,
          e.category,
        ]);
      })
      .toEqual([["Categorised", "Promos"]]);

    // And it shows on the card in the browser.
    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksCategoryBadge)).toHaveText(
      "Promos",
    );
  });

  test("saves without a category when the field is left empty", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await clearSavedBlocks(page);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    await editorPage.selectBlock(0);
    await page.locator(SELECTORS.savedBlocksSaveAction).click();
    await page.locator(SELECTORS.savedBlocksPickConfirm).click();

    const dialog = page.locator('[role="dialog"]', {
      has: page.locator(SELECTORS.saveBlockDialogTitle),
    });
    await dialog.locator(SELECTORS.savedBlocksNameInput).fill("Plain");
    await dialog
      .getByRole("button", { name: "Save Block", exact: true })
      .click();

    await expect
      .poll(async () => {
        const stored = await page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key as string) ?? "[]"),
          STORE_KEY,
        );
        return stored.map((e: Record<string, unknown>) => "category" in e);
      })
      .toEqual([false]);

    // With nothing categorised, the filter isn't rendered at all.
    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeVisible();
    await expect(page.locator(SELECTORS.savedBlocksCategoryFilter)).toHaveCount(
      0,
    );
  });

  test("recategorises an existing block inline", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, CATEGORISED);
    await openBrowser(page, scenePage, editorPage);

    await page
      .locator(SELECTORS.savedBlocksBrowser)
      .locator(SELECTORS.savedBlocksRenameBtn)
      .first()
      .click();

    const categoryInput = page.locator(SELECTORS.savedBlocksEditCategory);
    await expect(categoryInput).toHaveValue("Promos");
    await categoryInput.fill("Footers");
    await categoryInput.press("Enter");

    await expect
      .poll(async () => {
        const stored = await page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key as string) ?? "[]"),
          STORE_KEY,
        );
        return stored.find((e: { id: string }) => e.id === "seed-promo")
          ?.category;
      })
      .toBe("Footers");

    // The filter options follow the change — "Promos" no longer exists.
    await expect(
      page.locator(SELECTORS.savedBlocksCategoryFilter).locator("option"),
    ).toHaveText(["All categories", "Footers", "Headers"]);
  });
});

/**
 * A provider that withholds its mutations by passing `false` instead of a
 * function. The editor hides every affordance that would need them, while
 * browsing, previewing and inserting keep working — insertion only touches the
 * canvas, never the store.
 */
test.describe("saved blocks — read-only library", () => {
  async function bootReadOnly(page: Page): Promise<void> {
    await seedSavedBlocks(page, SEEDED);
  }

  test("hides the save action so no pick session can start", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await bootReadOnly(page);
    await scenePage.goto("saved-blocks", { readonly: "1" });
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    await editorPage.selectBlock(0);

    // The bookmark is gone...
    await expect(page.locator(SELECTORS.savedBlocksSaveAction)).toHaveCount(0);
    // ...but the rest of the block chrome is intact, so this is a targeted gate.
    await expect(page.locator(SELECTORS.blockActions)).toHaveCount(1);
    await expect(page.locator(SELECTORS.savedBlocksPickBar)).toHaveCount(0);
  });

  test("browses and inserts, with no rename or delete controls", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await bootReadOnly(page);
    await scenePage.goto("saved-blocks", { readonly: "1" });
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    const idsBefore = await editorPage.getTopLevelBlockIds();

    // The rail still appears — there is something to browse.
    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeVisible();

    const browser = page.locator(SELECTORS.savedBlocksBrowser);
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);
    await expect(browser.locator(SELECTORS.savedBlocksRenameBtn)).toHaveCount(
      0,
    );
    await expect(browser.locator(SELECTORS.savedBlocksDeleteBtn)).toHaveCount(
      0,
    );

    // Insertion is unaffected: it never calls the provider.
    await page.locator(SELECTORS.savedBlocksCard).first().click();
    await browser.getByRole("button", { name: "Insert", exact: true }).click();

    await expect
      .poll(() => editorPage.getTopLevelBlockIds().then((ids) => ids.length))
      .toBe(idsBefore.length + 2);

    // And the store is untouched by the whole session.
    const stored = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key as string) ?? "[]"),
      STORE_KEY,
    );
    expect(stored).toHaveLength(2);
  });
});

/**
 * The reason the rail is gated on availability rather than the loaded count, and
 * the reason the browser needs a skeleton: with a slow `list()`, the old design
 * left the rail empty and then shifted it mid-session, and a naive fix would
 * have shown "No saved blocks yet" for the whole request instead.
 */
test.describe("saved blocks — slow list()", () => {
  const DELAY_MS = 2000;

  /** Pauses the page's timers, so a `list()` started after this stays pending. */
  async function holdTimers(page: Page): Promise<void> {
    await page.clock.install();
    // The clock keeps running until the pause lands, so a target read before
    // the call can be in the past by then ("Cannot fast-forward to the past").
    // A slow round trip retries with a fresh reading instead of failing.
    for (let attempt = 1; ; attempt++) {
      const now = await page.evaluate(() => Date.now());
      try {
        await page.clock.pauseAt(now + 1000);
        return;
      } catch (error) {
        const past = String(error).includes("Cannot fast-forward to the past");
        if (!past || attempt === 5) throw error;
      }
    }
  }

  /**
   * Waits for a fully opaque dialog before anything inside it is checked:
   * Playwright counts an `opacity-0` element (the modal's enter state) as
   * visible, so `toBeVisible()` alone can pass on a transparent dialog.
   */
  async function settleModal(page: Page): Promise<void> {
    await expect
      .poll(() =>
        page.locator(SELECTORS.savedBlocksBrowser).evaluate((el) => {
          let opacity = 1;
          let node: Element | null = el;
          while (node) {
            opacity *= Number(getComputedStyle(node).opacity);
            const parent: Node | null = node.parentNode;
            node =
              parent instanceof ShadowRoot
                ? parent.host
                : parent instanceof Element
                  ? parent
                  : null;
          }
          return opacity;
        }),
      )
      .toBe(1);
  }

  test("rail is immediate; the browser shows a skeleton, never a false empty state", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks", { delay: String(DELAY_MS) });
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    // Present straight away, with `list()` still unanswered — the whole point.
    await expect(page.locator(SELECTORS.savedBlocksRailBtn)).toBeVisible();

    // `list()` waits on a setTimeout that starts at this click. A paused clock
    // keeps it in flight until `resume()`, so a slow chunk load can't let the
    // entries land before the loading state is checked.
    await holdTimers(page);
    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await settleModal(page);

    const browser = page.locator(SELECTORS.savedBlocksBrowser);
    const skeleton = page.locator(SELECTORS.savedBlocksLoading);

    // Skeleton while in flight, and crucially NOT the empty state, which would
    // be false for two seconds.
    await expect(skeleton).toBeVisible();
    await expect(browser).not.toContainText("No saved blocks yet");
    await expect(browser.locator('input[type="text"]')).toBeDisabled();

    // Then the entries land and the skeleton goes.
    await page.clock.resume();
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);
    await expect(skeleton).toBeHidden();
    await expect(browser.locator('input[type="text"]')).toBeEnabled();
  });

  test("a reopen shows the previous entries instead of the skeleton", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks", { delay: String(DELAY_MS) });
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    // First open pays the wait.
    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);
    await page.locator(SELECTORS.savedBlocksBrowserClose).click();
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeHidden();

    // Reopen: the refetch is in flight again, but there are entries in hand, so
    // they render immediately rather than being flashed away by a skeleton.
    // The paused clock holds the refetch, or it could answer first and the
    // assertions would pass without testing the in-flight state.
    await holdTimers(page);
    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await settleModal(page);
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);
    await expect(page.locator(SELECTORS.savedBlocksLoading)).toHaveCount(0);
  });
});

/**
 * The dialog used to be sized by its own contents (`w-full` resolving against a
 * shrink-to-fit parent), so selecting a block inflated it from 523px to 965px —
 * an ~85% jump on a single click. Its width is pinned now.
 */
test.describe("saved blocks — browser modal width", () => {
  test("does not resize when a block is selected", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await seedSavedBlocks(page, SEEDED);
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeVisible();

    const modal = page.locator(SELECTORS.savedBlocksBrowser);
    // `offsetWidth`, not `boundingBox()`: the dialog animates in with
    // `tpl-scale-in`, and a transformed bounding rect reports the mid-animation
    // visual size (0.97 scale reads as 970px). Layout width is what's pinned.
    const widthOf = () =>
      modal.evaluate((el) => (el as HTMLElement).offsetWidth);

    const emptyWidth = await widthOf();

    await page.locator(SELECTORS.savedBlocksCard).first().click();
    // Wait for the preview to actually render, so the measurement isn't taken
    // before the pane has content that could have resized it.
    await expect(
      modal.locator(SELECTORS.savedBlocksPreviewCanvas),
    ).toBeVisible();
    const selectedWidth = await widthOf();

    expect(selectedWidth).toBe(emptyWidth);
  });
});

/**
 * The playground seeds a per-template demo library on first open, so the feature
 * is never shown against an empty rail. Each fixture set mixes one entry the
 * store locks (`canUpdate: false` / `canDelete: false`) with ordinary editable
 * ones — the locked entry is the floor that stops the library being emptied.
 *
 * These tests deliberately do NOT pre-write the storage key: an absent key is
 * exactly what triggers seeding.
 */
test.describe("saved blocks — playground demo defaults", () => {
  /**
   * Deliberately does NOT touch the saved-blocks key. Each Playwright test gets
   * a fresh context with empty storage, so the key is already absent and seeding
   * runs. Removing it here would be worse than redundant: `addInitScript` re-runs
   * on every navigation, so a reload would wipe the seeded library and re-seed
   * it, which is precisely what the persistence assertion below needs to rule
   * out.
   */
  test("seeds a library on first open, with the locked entry among them", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeVisible();

    const cards = page.locator(SELECTORS.savedBlocksCard);
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toContainText("Launch hero");

    // Categories came along with the fixtures, so the filter has real options.
    await expect(
      page.locator(SELECTORS.savedBlocksCategoryFilter).locator("option"),
    ).toHaveText(["All categories", "Calls to action", "Footers", "Headers"]);
  });

  test("locked entry has no rename or delete; siblings have both", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await page.locator(SELECTORS.savedBlocksRailBtn).click();

    const browser = page.locator(SELECTORS.savedBlocksBrowser);
    // Three entries, one of them locked → two pencils and two trashes.
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(3);
    await expect(browser.locator(SELECTORS.savedBlocksRenameBtn)).toHaveCount(
      2,
    );
    await expect(browser.locator(SELECTORS.savedBlocksDeleteBtn)).toHaveCount(
      2,
    );

    // And it's specifically the locked one that has neither.
    const locked = page.locator(SELECTORS.savedBlocksCard, {
      hasText: "Launch hero",
    });
    await expect(locked.locator(SELECTORS.savedBlocksRenameBtn)).toHaveCount(0);
    await expect(locked.locator(SELECTORS.savedBlocksDeleteBtn)).toHaveCount(0);
  });

  test("an editable default can be deleted, and the deletion sticks", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(3);

    const browser = page.locator(SELECTORS.savedBlocksBrowser);
    await browser.locator(SELECTORS.savedBlocksDeleteBtn).first().click();
    await browser
      .locator('button[aria-label="Delete this saved block?"]')
      .click();
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);

    // Persisted, and NOT re-seeded on the next visit — re-seeding would make
    // delete look broken in the demo built to show it working.
    await page.reload();
    await page.waitForSelector(
      '[data-testid="scene-host"][data-scene-ready="true"]',
    );
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksCard)).toHaveCount(2);
    // The locked entry is still there, so the library can't be emptied.
    await expect(
      page.locator(SELECTORS.savedBlocksCard, { hasText: "Launch hero" }),
    ).toHaveCount(1);
  });

  /**
   * Fixture integrity: every seeded entry must actually render. A fixture built
   * from a hand-written block literal rather than the factories can be missing a
   * field the block components read, which shows up as an empty preview pane
   * rather than a thrown error — so assert the preview paints for each one.
   */
  test("every seeded entry renders a preview", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();
    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    // The browser is a lazily-loaded chunk; wait for it before counting.
    await expect(page.locator(SELECTORS.savedBlocksBrowserTitle)).toBeVisible();

    const cards = page.locator(SELECTORS.savedBlocksCard);
    await expect(cards).toHaveCount(3);
    const count = await cards.count();

    for (let i = 0; i < count; i++) {
      await cards.nth(i).click();
      const canvas = page.locator(SELECTORS.savedBlocksPreviewCanvas);
      await expect(canvas).toBeVisible();
      // Non-empty: a fixture that renders no components would still mount the
      // frame, so assert the frame actually has painted content in it.
      const height = await canvas.evaluate(
        (el) => (el as HTMLElement).offsetHeight,
      );
      expect(height).toBeGreaterThan(10);
    }
  });

  test("each scene gets its own library", async ({
    page,
    scenePage,
    editorPage,
  }) => {
    await scenePage.goto("saved-blocks");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    await page.locator(SELECTORS.savedBlocksRailBtn).click();
    await expect(page.locator(SELECTORS.savedBlocksCard).first()).toContainText(
      "Launch hero",
    );

    await scenePage.goto("example-launchpad-launch");
    await editorPage.waitForReady();
    await editorPage.dismissOverlays();

    const keys = await page.evaluate(() =>
      Object.keys(localStorage).filter((k) =>
        k.startsWith("templatical:saved-blocks"),
      ),
    );
    expect(keys).toContain("templatical:saved-blocks:saved-blocks");
    expect(keys).toContain("templatical:saved-blocks:launchpad-launch");
  });
});
