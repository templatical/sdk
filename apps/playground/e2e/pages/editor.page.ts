import { expect, type Locator, type Page } from "@playwright/test";
import {
  SELECTORS,
  blockByType,
  issueRowByRule,
  paletteByType,
  themeOption,
} from "../helpers/selectors";

export class EditorPage {
  constructor(private page: Page) {}

  /**
   * Wait for the editor screen + SDK container to mount and hydrate.
   * Hydration = at least one block rendered OR the empty-state placeholder.
   */
  async waitForReady(): Promise<void> {
    await this.page.locator(SELECTORS.editorScreen).waitFor();
    await this.page.locator(SELECTORS.editorContainer).waitFor();
    await this.page
      .locator(`${SELECTORS.block}, ${SELECTORS.canvasEmpty}`)
      .first()
      .waitFor();
  }

  /**
   * Dismiss visible feature showcase and scene-note overlays.
   * Idempotent — safe to call multiple times.
   */
  async dismissOverlays(): Promise<void> {
    const featureClose = this.page.locator(SELECTORS.featureOverlayClose);
    if (await featureClose.isVisible()) {
      await featureClose.click();
      await this.page
        .locator(SELECTORS.featureOverlay)
        .waitFor({ state: "hidden" });
    }

    const notes = this.page.locator(SELECTORS.sceneNotes);
    if (await notes.isVisible()) {
      await this.page.locator(SELECTORS.sceneNotesClose).click();
      await notes.waitFor({ state: "hidden" });
    }
  }

  /** Close the snippet drawer if it is open. No-op when it is already closed. */
  async closeCodeDrawer(): Promise<void> {
    const drawer = this.page.locator(SELECTORS.codeDrawer);
    if (await drawer.isVisible()) {
      await this.page.locator(SELECTORS.codeDrawerClose).click();
      await expect(drawer).toHaveCount(0);
    }
  }

  // --- Block operations ---

  getBlocks(): Locator {
    return this.page.locator(SELECTORS.block);
  }

  getBlockByType(type: string): Locator {
    return this.page.locator(blockByType(type));
  }

  async getBlockCount(): Promise<number> {
    await this.page
      .locator(`${SELECTORS.canvasBody}, ${SELECTORS.canvasEmpty}`)
      .first()
      .waitFor();
    return this.getBlocks().count();
  }

  /** Collect all block IDs currently rendered on the canvas. */
  async getBlockIds(): Promise<string[]> {
    const blocks = this.getBlocks();
    const count = await blocks.count();
    const ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const id = await blocks.nth(i).getAttribute("data-block-id");
      if (id) ids.push(id);
    }
    return ids;
  }

  /**
   * Click a palette entry to insert a block — the keyboard-reachable path that
   * exists alongside dragging. Self-verifies that a block actually landed.
   */
  async clickPaletteItem(blockType: string): Promise<void> {
    const before = await this.getBlocks().count();
    await this.page
      .locator(SELECTORS.sidebarRail)
      .locator(paletteByType(blockType))
      .click();
    await expect
      .poll(() => this.getBlocks().count(), { timeout: 5000 })
      .toBe(before + 1);
  }

  /**
   * Whether a block's box currently overlaps the scrolling canvas viewport.
   *
   * The selector has to pierce the shadow root in `chromium-shadow`, and the
   * lookup is inlined because `page.evaluate` serializes its callback and
   * cannot close over a module-level helper.
   */
  async isBlockVisibleInCanvas(blockId: string): Promise<boolean> {
    return this.page.evaluate((id) => {
      const selector = `[data-block-id="${id}"]`;
      let el: Element | null = document.querySelector(selector);
      if (!el) {
        for (const host of Array.from(document.querySelectorAll("*"))) {
          const inside = host.shadowRoot?.querySelector(selector);
          if (inside) {
            el = inside;
            break;
          }
        }
      }
      if (!el) return false;
      const body = el.closest(".tpl-body");
      if (!body) return false;
      const b = el.getBoundingClientRect();
      const v = body.getBoundingClientRect();
      return b.bottom > v.top && b.top < v.bottom;
    }, blockId);
  }

  /** The canvas scroll offset, or -1 when the scroll container isn't found. */
  async getCanvasScrollTop(): Promise<number> {
    return this.page.evaluate(() => {
      let body: Element | null = document.querySelector(".tpl-body");
      if (!body) {
        for (const host of Array.from(document.querySelectorAll("*"))) {
          const inside = host.shadowRoot?.querySelector(".tpl-body");
          if (inside) {
            body = inside;
            break;
          }
        }
      }
      return body ? body.scrollTop : -1;
    });
  }

  async selectBlock(index: number): Promise<void> {
    await this.getBlocks().nth(index).click();
    await this.page.locator(SELECTORS.blockSelected).waitFor();
    // Toolbar is `defineAsyncComponent` — selection chrome is up before
    // the properties panel hydrates. Callers that snapshot the panel
    // (`count()`, `innerHTML`) would otherwise read the empty tabpanel.
    await this.page.locator(SELECTORS.blockToolbar).waitFor();
  }

  async selectBlockByType(type: string): Promise<void> {
    await this.getBlockByType(type).first().click();
    await this.page.locator(SELECTORS.blockSelected).waitFor();
    await this.page.locator(SELECTORS.blockToolbar).waitFor();
  }

  async deselectBlock(): Promise<void> {
    await this.page.keyboard.press("Escape");
    await expect(this.page.locator(SELECTORS.blockSelected)).toHaveCount(0);
    await expect(this.page.locator(SELECTORS.blockToolbar)).toHaveCount(0);
  }

  /** Duplicate the selected block and wait for the copy to render. */
  async duplicateSelectedBlock(): Promise<void> {
    const before = await this.getBlocks().count();
    const actions = this.page.locator(SELECTORS.blockActions);
    await actions.getByRole("button", { name: /duplicate/i }).click();
    // A section's copy brings its children, so the count can grow by more.
    await expect
      .poll(() => this.getBlocks().count(), { timeout: 5000 })
      .toBeGreaterThan(before);
  }

  /** Delete the selected block and wait for it to leave the canvas. */
  async deleteSelectedBlock(): Promise<void> {
    const id = await this.page
      .locator(SELECTORS.blockSelected)
      .getAttribute("data-block-id");
    if (!id) throw new Error("The selected block has no data-block-id");
    await this.page.locator(SELECTORS.blockDeleteBtn).click();
    await expect(
      this.page.locator(`${SELECTORS.block}[data-block-id="${id}"]`),
    ).toHaveCount(0);
  }

  /** Open a title or paragraph for editing and wait for its editable. */
  async doubleClickBlock(type: string): Promise<void> {
    const block = this.getBlockByType(type).first();
    await block.dblclick();
    await block.locator('[contenteditable="true"]').waitFor();
  }

  // --- Text editing ---

  getTextToolbar(): Locator {
    return this.page.locator(SELECTORS.textToolbar);
  }

  /**
   * Every `href` currently rendered on the canvas, in document order.
   *
   * Reads the attribute rather than the `href` property: the property
   * resolves against the document base, so a merge-tag URL comes back as an
   * absolute `http://localhost:…/{{tag}}` and the assertion this exists for
   * — that no scheme was prepended — cannot be made.
   */
  async getCanvasLinkHrefs(): Promise<string[]> {
    return this.page
      .locator(`${SELECTORS.canvas} a`)
      .evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
  }

  /**
   * Return the editable TipTap contenteditable inside a block of the given
   * type. Clicking this element focuses the ProseMirror editor so keyboard
   * input (select-all, typing) lands in the document — clicking the outer
   * wrapper sometimes doesn't propagate focus.
   */
  getEditableFor(blockType: string): Locator {
    return this.page
      .locator(
        `${blockByType(blockType)} [contenteditable="true"], ${blockByType(blockType)} .tiptap`,
      )
      .first();
  }

  /**
   * Click the block's text editable and collapse the caret to the end of its
   * content — programmatically, never via the native End key.
   *
   * The dblclick that opened the edit session plus this click form a
   * triple-click chain in Chromium's input state. A native End pressed on a
   * triple-click selection puts Blink's selection into a state where the next
   * typed character natively smooth-scrolls the canvas scroller (.tpl-body)
   * to its very bottom, dragging the caret — and any caret-anchored popup —
   * out of the viewport. Verified on Chromium 140–151 including stable
   * Chrome, with a framework-free contenteditable, so this is a browser bug,
   * not editor behavior. The taint decays with the multi-click timer
   * (~500ms), which is exactly why tests that type immediately flaked while
   * humans rarely hit it. A programmatic range collapse yields the same caret
   * without arming that state.
   */
  async focusTextEditableAtEnd(blockType: string): Promise<Locator> {
    const editable = this.getEditableFor(blockType);
    await editable.click();
    await editable.evaluate((el) => {
      const doc = el.ownerDocument;
      const range = doc.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      // Resolve the selection from the element's own root: in shadow mode
      // Chromium clamps document-level ranges at the shadow boundary, so
      // the caret must be set through ShadowRoot.getSelection() (a
      // Chromium-only API — these e2e projects are Chromium-only).
      const root = el.getRootNode() as (Document | ShadowRoot) & {
        getSelection?: () => Selection | null;
      };
      const selection =
        typeof root.getSelection === "function"
          ? root.getSelection()
          : doc.defaultView?.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    });
    // Self-verify: the caret is collapsed inside this editable before the
    // caller starts typing.
    await expect
      .poll(() =>
        editable.evaluate((el) => {
          const root = el.getRootNode() as (Document | ShadowRoot) & {
            getSelection?: () => Selection | null;
          };
          const selection =
            typeof root.getSelection === "function"
              ? root.getSelection()
              : el.ownerDocument.defaultView?.getSelection();
          return (
            !!selection &&
            selection.isCollapsed &&
            !!selection.anchorNode &&
            el.contains(selection.anchorNode)
          );
        }),
      )
      .toBe(true);
    return editable;
  }

  // --- Sidebar ---

  /** Current rendered width of the auto-hiding rail: 48px collapsed, 200px expanded. */
  async getSidebarRailWidth(): Promise<number> {
    return this.page
      .locator(SELECTORS.sidebarRail)
      .evaluate((el) => (el as HTMLElement).getBoundingClientRect().width);
  }

  /**
   * The rail's *declared* width. It flips the instant the expanded state
   * changes, where the rendered width animates over 200ms — so this is what
   * distinguishes "stayed open" from "is collapsing" without waiting on a
   * transition.
   */
  async getSidebarRailDeclaredWidth(): Promise<string> {
    return this.page
      .locator(SELECTORS.sidebarRail)
      .evaluate((el) => (el as HTMLElement).style.width);
  }

  async isSidebarHovered(): Promise<boolean> {
    return this.page
      .locator(SELECTORS.sidebarRail)
      .evaluate((el) => el.matches(":hover"));
  }

  /** Whether some entry in the rail currently has keyboard-visible focus. */
  async sidebarHasKeyboardFocus(): Promise<boolean> {
    return this.page
      .locator(SELECTORS.sidebarRail)
      .evaluate((el) => el.querySelector(":focus-visible") != null);
  }

  /**
   * A canvas point clear of the rail. The expanded rail is 200px and overlays
   * the canvas (`.tpl-body` starts at the collapsed 48px), so the canvas box's
   * own top-left is under it whenever the rail is open.
   */
  private async canvasCenter(): Promise<{ x: number; y: number }> {
    const canvas = await this.page.locator(SELECTORS.canvasBody).boundingBox();
    if (!canvas) throw new Error("Canvas body not found");
    return {
      x: canvas.x + canvas.width / 2,
      y: canvas.y + canvas.height / 2,
    };
  }

  /**
   * Move the pointer off the rail and onto the canvas, which is what fires the
   * `mouseleave` that collapses it. Deliberately does not click: the point is
   * the pointer leaving, not a new selection.
   */
  async movePointerOffSidebar(): Promise<void> {
    const { x, y } = await this.canvasCenter();
    await this.page.mouse.move(x, y);
  }

  /** Click on the canvas, clear of the rail — moves focus out of the rail too. */
  async clickCanvasAwayFromSidebar(): Promise<void> {
    const { x, y } = await this.canvasCenter();
    await this.page.mouse.click(x, y);
  }

  async hoverSidebar(): Promise<void> {
    await this.dismissOverlays();
    const rail = this.page.locator(SELECTORS.sidebarRail);
    await rail.hover();
    await expect(rail).toBeVisible();
    // The rail width transition is 200ms (`Sidebar.vue` inline style).
    // `rail.hover()` resolves on hover, NOT on transition completion, so
    // a subsequent `boundingBox()` on a palette item can return a position
    // mid-transition (rail width = ~113px while still growing from 48px to
    // 200px). Drag handlers that mousedown using that box land on stale
    // coordinates and the drop misses entirely. Poll until the rail
    // settles at its full expanded width before returning.
    await expect
      .poll(
        () =>
          rail.evaluate(
            (el) => (el as HTMLElement).getBoundingClientRect().width,
          ),
        { timeout: 1000 },
      )
      .toBeGreaterThan(180);
  }

  /**
   * Mouse-step drag from a palette button to an arbitrary target. Used
   * for ALL sidebar→canvas / sidebar→section flows.
   *
   * Why mouse-step instead of Playwright's `dragTo`: every `<VueDraggable>`
   * in the editor runs with `:force-fallback="true"`. Sortable in
   * fallback mode listens to pointer events and ignores native HTML5
   * `dragstart`/`drop`, which is what `dragTo` emits. Driving the mouse
   * manually with interpolated moves matches how a real user interacts
   * and gives Sortable's pointermove polling enough frames to register
   * the drag-start, the dragover hit-tests, and the drop.
   */
  private async pointerDriveFromPalette(
    blockType: string,
    target: { x: number; y: number },
    /**
     * Which side the final segment approaches the target from. Must match the
     * insertion the caller wants: descending into a target reads as "after",
     * ascending into it reads as "before". Aiming at a block's top zone while
     * descending from above fights the test's own intent.
     */
    approachFrom: "above" | "below" = "above",
  ): Promise<void> {
    const sidebarItem = this.page
      .locator(SELECTORS.sidebarRail)
      .locator(paletteByType(blockType));
    await sidebarItem.scrollIntoViewIfNeeded();
    const fromBox = await sidebarItem.boundingBox();
    if (!fromBox) throw new Error(`Palette item ${blockType} not found`);

    const startX = fromBox.x + fromBox.width / 2;
    const startY = fromBox.y + fromBox.height / 2;

    await this.page.mouse.move(startX, startY);
    await this.page.mouse.down();
    // Sortable starts a fallback drag when movement is not strictly below
    // `fallbackTolerance`. The sidebar's is `PALETTE_DRAG_TOLERANCE_PX` (4),
    // so this nudge has to stay at least 4 — a smaller one returns early and
    // the drag never starts if the rest of the path is also under the
    // threshold. The long move below is not, but the nudge is what the
    // threshold check was written to clear.
    await this.page.mouse.move(startX + 4, startY + 4);
    // Approach the target from clearly above it, then descend.
    //
    // A straight diagonal from the palette to the target breaks down when the
    // two happen to sit at nearly the same y: the move becomes an almost
    // horizontal slide that ends on the target's midpoint, where Sortable's
    // fallback `_onDragOver` has no unambiguous insertion direction to compute
    // and the drop is dropped. That made palette drags depend on which item was
    // grabbed and on viewport height — adding one row to the sidebar was enough
    // to push an item into the dead zone. Staging the approach so the final
    // segment is always a descent gives direction=1 (insert after) every time,
    // whatever the item's position.
    const approachY = approachFrom === "above" ? target.y - 30 : target.y + 30;
    await this.page.mouse.move(target.x, approachY, { steps: 20 });
    await this.page.mouse.move(target.x, target.y, { steps: 10 });
    // Settle frames so Sortable's 50ms `_emulateDragOver` interval has a
    // chance to resolve the drop target before mouseup commits.
    await this.page.mouse.move(target.x, target.y);
    await this.page.mouse.move(target.x, target.y);
    await this.page.mouse.up();
  }

  /**
   * Drag a block from the sidebar palette onto the canvas (appends to end).
   * Resolves when the canvas block count increases by one.
   */
  async dragBlockFromSidebar(blockType: string): Promise<void> {
    await this.hoverSidebar();
    const countBefore = await this.getBlocks().count();

    // Aim at the last existing top-level block's bottom edge. The canvas
    // can extend below the viewport on long templates, so picking a
    // bottom-of-canvas coord risks landing offscreen where
    // `document.elementFromPoint` can't find the canvas Sortable (drop
    // never registers). Targeting the last in-viewport block guarantees
    // a valid hit-test and uses Sortable's `invertSwap` zone on the
    // existing block to position the new block right after it. On an
    // empty canvas, fall back to the canvas's `.tpl-canvas-empty`
    // dashed-box container which is guaranteed in viewport.
    const topLevelBlocks = this.getTopLevelBlocks();
    const topLevelCount = await topLevelBlocks.count();

    if (topLevelCount === 0) {
      const empty = this.page.locator(SELECTORS.canvasEmpty);
      await empty.scrollIntoViewIfNeeded();
      const emptyBox = await empty.boundingBox();
      if (!emptyBox) throw new Error("Empty canvas bounds unavailable");
      await this.pointerDriveFromPalette(blockType, {
        x: emptyBox.x + emptyBox.width / 2,
        y: emptyBox.y + emptyBox.height / 2,
      });
    } else {
      // Aim at the last block's center. Sortable's force-fallback
      // `_onDragOver` for a cross-list drop computes direction from
      // cursor Y relative to the target's midpoint — bottom half means
      // direction=1 (insert AFTER). Center is the most stable target
      // because aiming at edges interacts with `invertSwap`/
      // `invertedSwapThreshold` in non-obvious ways. The drop lands
      // either AT the last block's position (swap) or right AFTER it,
      // both of which keep the dragged block at top-level (not absorbed
      // into a section). Callers asserting strict "appears at end"
      // semantics should verify either the new last position OR the
      // second-to-last (Sortable behavior varies by item geometry).
      const lastBlock = topLevelBlocks.last();
      await lastBlock.scrollIntoViewIfNeeded();
      const lastBox = await lastBlock.boundingBox();
      if (!lastBox) throw new Error("Last top-level block bounds unavailable");
      await this.pointerDriveFromPalette(blockType, {
        x: lastBox.x + lastBox.width / 2,
        y: lastBox.y + lastBox.height / 2,
      });
    }

    await expect
      .poll(() => this.getBlocks().count(), { timeout: 5000 })
      .toBe(countBefore + 1);
  }

  /**
   * Drag a block from sidebar to before/after a specific existing block.
   * Resolves when the canvas block count increases by one.
   */
  async dragBlockFromSidebarToPosition(
    blockType: string,
    targetBlockIndex: number,
    position: "before" | "after",
  ): Promise<void> {
    await this.hoverSidebar();
    const countBefore = await this.getBlocks().count();
    const targetBlock = this.getBlocks().nth(targetBlockIndex);
    // Long templates can push the target out of viewport. The mouse-drive
    // hit-test uses `document.elementFromPoint`, which only matches
    // viewport-visible coordinates — so scroll the target into view first.
    await targetBlock.scrollIntoViewIfNeeded();
    const targetBox = await targetBlock.boundingBox();
    if (!targetBox)
      throw new Error(`Target block #${targetBlockIndex} not found`);

    // Sortable's `invertSwap: true` + `invertedSwapThreshold: 0.65` means
    // swap zones are the outer ~17.5% of each item — aim into that zone.
    const targetY =
      position === "before"
        ? targetBox.y + Math.max(4, targetBox.height * 0.1)
        : targetBox.y + targetBox.height - Math.max(4, targetBox.height * 0.1);

    await this.pointerDriveFromPalette(
      blockType,
      { x: targetBox.x + targetBox.width / 2, y: targetY },
      // "before" aims at the target's top zone, so the cursor must arrive
      // going up; arriving from above would read as an "after" insertion.
      position === "before" ? "below" : "above",
    );

    await expect
      .poll(() => this.getBlocks().count(), { timeout: 5000 })
      .toBe(countBefore + 1);
  }

  /** Drag a block from sidebar into a section column. */
  async dragBlockFromSidebarToSection(
    blockType: string,
    sectionIndex: number,
    colIndex: number = 0,
  ): Promise<void> {
    await this.hoverSidebar();
    const target = this.getSectionColumn(sectionIndex, colIndex);

    const existingBlocks = this.getSectionColumnBlocks(sectionIndex, colIndex);
    const existingCount = await existingBlocks.count();
    let targetPoint: { x: number; y: number };
    if (existingCount > 0) {
      // Aim at the last existing item's center-50% — far enough from
      // top/bottom edges that Sortable's `invertSwap` zones treat this
      // as a clear "drop on this item, append after it" rather than a
      // potentially-ambiguous edge swap. The `pull/put: true` cross-
      // container path takes a different route than within-list swap
      // anyway: when the source comes from outside this list, Sortable's
      // `_onDragOver` calls `_insertion` directly based on
      // `emptyInsertThreshold` + the item's `closest` lookup, not the
      // invert-swap thresholds. Center-50% guarantees the elementFromPoint
      // lands on the item, not on a neighboring item or whitespace.
      const lastBlock = existingBlocks.last();
      await lastBlock.scrollIntoViewIfNeeded();
      const lastBox = await lastBlock.boundingBox();
      if (!lastBox)
        throw new Error(
          `Section ${sectionIndex} col ${colIndex} last block bounds unavailable`,
        );
      targetPoint = {
        x: lastBox.x + lastBox.width / 2,
        y: lastBox.y + lastBox.height / 2,
      };
    } else {
      // Empty column — aim at center where `emptyInsertThreshold` applies.
      await target.scrollIntoViewIfNeeded();
      const targetBox = await target.boundingBox();
      if (!targetBox)
        throw new Error(
          `Section ${sectionIndex} col ${colIndex} bounds unavailable`,
        );
      targetPoint = {
        x: targetBox.x + targetBox.width / 2,
        y: targetBox.y + targetBox.height / 2,
      };
    }

    await this.pointerDriveFromPalette(blockType, targetPoint);
    // Counted in the requested column: a drop that lands in a sibling column
    // grows the section by one too.
    await expect
      .poll(() => existingBlocks.count(), { timeout: 5000 })
      .toBe(existingCount + 1);
  }

  /**
   * Move the block at `fromIndex` (in `getBlockIds()` order) beside the block
   * at `toIndex`: after it when moving down, before it when moving up. Drives
   * `dragBlockByGrip` with id-based locators, so the drop line shifting the
   * layout mid-drag can't retarget either block.
   */
  async reorderBlock(fromIndex: number, toIndex: number): Promise<void> {
    const ids = await this.getBlockIds();
    const fromId = ids[fromIndex];
    const toId = ids[toIndex];
    if (!fromId || !toId)
      throw new Error(`No block at index ${!fromId ? fromIndex : toIndex}`);

    await this.dragBlockByGrip(
      this.page.locator(`${SELECTORS.block}[data-block-id="${fromId}"]`),
      this.page.locator(`${SELECTORS.block}[data-block-id="${toId}"]`),
      toIndex > fromIndex ? "after" : "before",
    );

    await expect
      .poll(async () => (await this.getBlockIds()).indexOf(fromId), {
        timeout: 5000,
      })
      .toBe(toIndex);
  }

  /**
   * Top-level blocks on the canvas (excludes section children). The
   * `.tpl-block` selector matches recursively, but the canvas's draggable
   * wraps each top-level item in `div > div.tpl:relative > .tpl-block`, so
   * the grandchild path under `.tpl-canvas-blocks` yields the top-level set
   * exclusively.
   */
  getTopLevelBlocks(): Locator {
    return this.page.locator(
      `${SELECTORS.canvasBlocks} > div > div > ${SELECTORS.block}`,
    );
  }

  /** Block IDs of top-level canvas blocks, in order. */
  async getTopLevelBlockIds(): Promise<string[]> {
    const blocks = this.getTopLevelBlocks();
    const count = await blocks.count();
    const ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const id = await blocks.nth(i).getAttribute("data-block-id");
      if (id) ids.push(id);
    }
    return ids;
  }

  /** Block types of top-level canvas blocks, in order. */
  async getTopLevelBlockTypes(): Promise<string[]> {
    const blocks = this.getTopLevelBlocks();
    const count = await blocks.count();
    const types: string[] = [];
    for (let i = 0; i < count; i++) {
      const type = await blocks.nth(i).getAttribute("data-block-type");
      if (type) types.push(type);
    }
    return types;
  }

  /**
   * Locate a column container of a section block: a direct flex child of the
   * section's `tpl:flex tpl:gap-0` row, sized by an inline `width` style.
   */
  getSectionColumn(sectionIndex: number, colIndex: number): Locator {
    // Columns are direct flex grandchildren of the section root: the
    // `section.tpl:w-full > div.tpl:flex.tpl:gap-0 > div` path. Anchoring on
    // the flex container's `>` direct-child relation excludes nested
    // sections' own columns, which a recursive `[class*="tpl:min-h-"]`
    // descendant query would also match.
    return this.page
      .locator(blockByType("section"))
      .nth(sectionIndex)
      .locator('div[class*="tpl:flex"][class*="tpl:gap-0"] > div')
      .nth(colIndex);
  }

  /** Direct child blocks of a single column (excludes deeper nesting). */
  getSectionColumnBlocks(sectionIndex: number, colIndex: number): Locator {
    return this.getSectionColumn(sectionIndex, colIndex).locator(
      SELECTORS.block,
    );
  }

  /** Block IDs in a single section column, in order. */
  async getSectionColumnBlockIds(
    sectionIndex: number,
    colIndex: number,
  ): Promise<string[]> {
    const blocks = this.getSectionColumnBlocks(sectionIndex, colIndex);
    const count = await blocks.count();
    const ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const id = await blocks.nth(i).getAttribute("data-block-id");
      if (id) ids.push(id);
    }
    return ids;
  }

  /**
   * Drag `block` by its grip and drop it before or after `target`, a block in
   * any list: the canvas, a section column, or the block's own list.
   *
   * The canvas and every section column start a drag only from
   * `.tpl-block-btn`, the grip on a selected block's action bar, so the block
   * is selected first. Pressing anywhere else on a block starts no drag.
   *
   * The aim is closed-loop. Once the drag starts, the source becomes the drop
   * line (`.tpl-ghost`: zero height, 12px margins and a 2px border), and every
   * list the line enters or leaves grows or shrinks by its 26px. Blocks shift
   * under the pointer mid-drag, so a point measured once can land on the
   * wrong side of the target. Instead the pointer re-aims at the target's
   * current box until the drop line sits on the requested side of it, which is
   * where Sortable inserts the block on mouseup.
   *
   * `beforeDrop` runs at that moment, with the block still held: the place to
   * measure mid-drag layout.
   */
  async dragBlockByGrip(
    block: Locator,
    target: Locator,
    position: "before" | "after",
    options: { beforeDrop?: () => Promise<void> } = {},
  ): Promise<void> {
    // Its corner, not its middle: a section's middle selects a block inside it.
    await block.click({ position: { x: 2, y: 2 } });
    await expect(block).toHaveClass(/\btpl-block--selected\b/);
    const grip = block.locator(SELECTORS.blockDragHandle).first();
    await grip.waitFor();
    const gripBox = await grip.boundingBox();
    if (!gripBox) throw new Error("Drag grip bounds unavailable");
    const startX = gripBox.x + gripBox.width / 2;
    const startY = gripBox.y + gripBox.height / 2;
    const blockId = await block.getAttribute("data-block-id");
    if (!blockId) throw new Error("Dragged block has no data-block-id");

    // The canvas and section columns both run `invertSwap` with
    // `invertedSwapThreshold: 0.65`, which makes the outer 32.5% at each end
    // of a block its insertion zones. 10% and 90% sit well inside them.
    const aim = async () => {
      const box = await target.boundingBox();
      if (!box) throw new Error("Drop target bounds unavailable");
      return {
        x: box.x + box.width / 2,
        y: box.y + box.height * (position === "before" ? 0.1 : 0.9),
      };
    };

    await this.page.mouse.move(startX, startY);
    await this.page.mouse.down();
    // Sortable has no cancel gesture, so a failed aim still releases (and
    // commits wherever the line is) rather than leaving the button held for
    // the next step on this page.
    try {
      // Clears Sortable's drag-start threshold.
      await this.page.mouse.move(startX + 4, startY + 4);
      const first = await aim();
      await this.page.mouse.move(first.x, first.y, { steps: 30 });
      await expect(async () => {
        const point = await aim();
        await this.page.mouse.move(point.x, point.y, { steps: 5 });
        expect(
          await this.dropLineSide(target),
          "drop line beside the target",
        ).toBe(position);
      }).toPass({ timeout: 5000 });

      await options.beforeDrop?.();
    } finally {
      await this.page.mouse.up();
    }

    await expect
      .poll(() => this.blockSide(target, blockId), { timeout: 5000 })
      .toBe(position);
  }

  /**
   * Which side of `target` the block `id` sits on, when the two are adjacent
   * items of one list (the canvas or a section column); otherwise null.
   */
  private async blockSide(
    target: Locator,
    id: string,
  ): Promise<"before" | "after" | null> {
    return target.evaluate((el, sourceId) => {
      const targetId = el.getAttribute("data-block-id");
      const idOf = (item: Element) =>
        item.hasAttribute("data-block-id")
          ? item.getAttribute("data-block-id")
          : (item
              .querySelector("[data-block-id]")
              ?.getAttribute("data-block-id") ?? null);
      // Climb from the target through the items named by it; the first list
      // that also holds the source as an item is the one to read.
      for (
        let item: Element | null = el;
        item?.parentElement && idOf(item) === targetId;
        item = item.parentElement
      ) {
        const order = Array.from(item.parentElement.children)
          .filter((child) => !child.classList.contains("sortable-fallback"))
          .map(idOf);
        const at = order.indexOf(targetId);
        const from = order.indexOf(sourceId);
        if (from < 0) continue;
        if (from === at - 1) return "before";
        if (from === at + 1) return "after";
        return null;
      }
      return null;
    }, id);
  }

  /**
   * Which side of `target` the drop line is on, or null while the line is in
   * a different list. The line's own list sets the level: each of its items is
   * named by the first block inside it, so a section item reads as the section,
   * never as one of its column children.
   */
  private async dropLineSide(
    target: Locator,
  ): Promise<"before" | "after" | null> {
    return target.evaluate((el) => {
      const line = (el.getRootNode() as ParentNode).querySelector(".tpl-ghost");
      if (!line?.parentElement) return null;
      const LINE = Symbol("drop line");
      const order = Array.from(line.parentElement.children)
        // Sortable's floating copy of the dragged block, not a list item.
        .filter((item) => !item.classList.contains("sortable-fallback"))
        .map((item) =>
          item === line
            ? LINE
            : item
                .querySelector("[data-block-id]")
                ?.getAttribute("data-block-id"),
        );
      const at = order.indexOf(el.getAttribute("data-block-id"));
      if (at < 0) return null;
      if (order[at - 1] === LINE) return "before";
      if (order[at + 1] === LINE) return "after";
      return null;
    });
  }

  /** Ordered list of block types currently on the canvas. */
  async getBlockTypes(): Promise<string[]> {
    const blocks = this.getBlocks();
    const count = await blocks.count();
    const types: string[] = [];
    for (let i = 0; i < count; i++) {
      const type = await blocks.nth(i).getAttribute("data-block-type");
      if (type) types.push(type);
    }
    return types;
  }

  /** Block type at a specific index. */
  async getBlockTypeAt(index: number): Promise<string | null> {
    return this.getBlocks().nth(index).getAttribute("data-block-type");
  }

  // --- Viewport & toggles ---

  async switchViewport(name: "Desktop" | "Mobile"): Promise<void> {
    const radio = this.page.locator(
      name === "Desktop" ? SELECTORS.viewportDesktop : SELECTORS.viewportMobile,
    );
    // Already there: nothing animates, so there is nothing to wait for.
    if ((await radio.getAttribute("aria-checked")) === "true") return;

    await radio.click();
    await expect(radio).toHaveAttribute("aria-checked", "true");
    // Canvas.vue animates `width` with a 300ms spring-bounce curve, so a
    // "width changed" poll fires mid-flight on an overshoot value. Settled
    // means the computed width is within one layout unit (1/64px, Chromium's
    // LayoutUnit) of the inline target width and no transition is running:
    // a fractional `settings.width` reads back rounded to that unit. That also holds at once when both viewports give
    // the template the same width and nothing animates. The wrapper lives in
    // the editor's shadow root when shadowDom is enabled, so look through
    // every open shadow root before falling back to the document.
    await expect
      .poll(() =>
        this.page.evaluate((testId) => {
          const selector = `[data-testid="${testId}"]`;
          let el: Element | null = document.querySelector(selector);
          if (!el) {
            for (const host of Array.from(document.querySelectorAll("*"))) {
              const inside = host.shadowRoot?.querySelector(selector);
              if (inside) {
                el = inside;
                break;
              }
            }
          }
          if (!(el instanceof HTMLElement)) return false;
          // Read the computed style first: the recalc it forces starts a
          // pending transition, which getAnimations() then reports.
          const width = parseFloat(getComputedStyle(el).width);
          const target = parseFloat(el.style.width);
          return (
            el.getAnimations().length === 0 &&
            Math.abs(width - target) <= 1 / 64
          );
        }, "canvas-wrapper"),
      )
      .toBe(true);
  }

  async toggleDarkMode(): Promise<void> {
    await this.clickPressedToggle(SELECTORS.darkModeToggle);
  }

  async togglePreview(): Promise<void> {
    await this.clickPressedToggle(SELECTORS.previewToggle);
  }

  /** Click an `aria-pressed` toggle and wait for it to report the flip. */
  private async clickPressedToggle(selector: string): Promise<void> {
    const toggle = this.page.locator(selector);
    const pressed = await toggle.getAttribute("aria-pressed");
    await toggle.click();
    await expect(toggle).toHaveAttribute(
      "aria-pressed",
      pressed === "true" ? "false" : "true",
    );
  }

  async getCanvasWrapperWidth(): Promise<number> {
    const wrapper = this.page.locator(SELECTORS.canvasWrapper);
    const box = await wrapper.boundingBox();
    return box?.width ?? 0;
  }

  // --- Toolbar actions ---

  async clickBack(): Promise<void> {
    await this.page.locator(SELECTORS.backButton).click();
    await this.page.locator(SELECTORS.catalogScreen).waitFor();
  }

  /** Pick a playground theme through the header's settings menu. */
  async chooseTheme(theme: "auto" | "light" | "dark"): Promise<void> {
    await this.page.locator(SELECTORS.hostSettings).click();
    await this.page.locator(themeOption(theme)).click();
    await this.page.keyboard.press("Escape");
    await expect(this.page.locator(SELECTORS.hostSettingsPanel)).toHaveCount(0);
  }

  async openExport(): Promise<void> {
    await this.page.locator(SELECTORS.exportButton).click();
    await this.page.locator(SELECTORS.exportModal).waitFor();
  }

  getEditorContainer(): Locator {
    return this.page.locator(SELECTORS.editorContainer);
  }

  // --- Issues panel (lint) ---

  /**
   * Open the right-sidebar Issues tab. Waits for the tab button to be
   * visible (it appears only when the lint composable initializes — quality
   * package is an optional peer).
   */
  async openIssuesTab(): Promise<void> {
    const tab = this.page.locator(SELECTORS.rightTabIssues);
    await tab.waitFor();
    await tab.click();
    await this.page.locator(SELECTORS.rightPanelIssues).waitFor();
  }

  /**
   * Open the right-sidebar Settings tab. Waits for TemplateSettings to
   * hydrate — the tabpanel shell is visible immediately, the async chunk
   * is not.
   */
  async openSettingsTab(): Promise<void> {
    const tab = this.page.locator(SELECTORS.rightTabSettings);
    await tab.waitFor();
    await tab.click();
    await this.page.locator(SELECTORS.templateSettings).waitFor();
  }

  /**
   * Locator for an issue row in the panel, keyed by rule ID. Each rule ID
   * is rendered as monospace `<p>` text below the message.
   */
  getIssueRow(ruleId: string): Locator {
    return this.page.locator(issueRowByRule(ruleId));
  }

  /** Locator for the Fix button inside an issue row. */
  getFixButtonForRule(ruleId: string): Locator {
    return this.getIssueRow(ruleId).getByRole("button", { name: "Fix" });
  }
}
