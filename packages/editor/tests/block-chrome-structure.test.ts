import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Structural invariants for block chrome + canvas dark-mode preview.
 *
 * These rules govern how email content and editor chrome are separated so
 * the canvas dark-preview filter inverts the email visual without trapping
 * chrome (action bar, indicators) in a filtered stacking context. Each
 * invariant has a known regression path that does NOT show up in unit
 * tests — touching the wrong CSS selector or moving padding/bg between
 * `.tpl-block` and `.tpl-block-content` silently breaks dark-preview text
 * legibility, the action bar's theme, or the editor's shadow-DOM popover.
 *
 * If you intentionally change one of these, update the assertion in the
 * same PR — that paper trail is the point.
 */

const SRC = join(import.meta.dirname, "..", "src");

function read(relPath: string): string {
  return readFileSync(join(SRC, relPath), "utf8");
}

/** Where an opening tag that starts at `start` ends, skipping `>` in quotes. */
function openTagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ">") {
      return i;
    }
  }
  throw new Error("unterminated tag");
}

/**
 * Every `<VueDraggable>` in the `blocks` group, with the opening tag of the
 * element its `v-for` renders (the item Sortable drags).
 */
function blocksGroupLists(): { file: string; itemTag: string }[] {
  const lists: { file: string; itemTag: string }[] = [];
  const walk = (dir: string): string[] =>
    readdirSync(join(SRC, dir), { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? walk(`${dir}/${entry.name}`)
        : entry.name.endsWith(".vue")
          ? [`${dir}/${entry.name}`]
          : [],
    );
  for (const file of walk("components")) {
    const source = read(file);
    let from = 0;
    for (;;) {
      const open = source.indexOf("<VueDraggable", from);
      if (open < 0) break;
      const openEnd = openTagEnd(source, open);
      const close = source.indexOf("</VueDraggable>", openEnd);
      from = close;
      const draggable = source.slice(open, openEnd + 1);
      if (!/group="blocks"|name:\s*'blocks'/.test(draggable)) continue;
      const body = source.slice(openEnd + 1, close);
      const vFor = body.search(/\sv-for=/);
      if (vFor < 0) throw new Error(`${file}: blocks list without a v-for`);
      const tagStart = body.lastIndexOf("<", vFor);
      lists.push({
        file,
        itemTag: body.slice(tagStart, openTagEnd(body, tagStart) + 1),
      });
    }
  }
  return lists;
}

describe("block chrome structure", () => {
  const blockWrapper = read("components/blocks/BlockWrapper.vue");
  const canvas = read("components/Canvas.vue");
  const styles = read("styles/index.css");
  const wrapperBlock = read("components/blocks/WrapperBlock.vue");

  it("BlockWrapper wraps the slot in `.tpl-block-content`", () => {
    // The `.tpl-block-content` wrapper is the email surface the canvas dark
    // preview filters. If the slot is rendered directly (without wrapper),
    // dark preview stops inverting block content + section bg.
    expect(blockWrapper).toMatch(
      /<div\s+class="tpl-block-content[\s"][^>]*>\s*<slot\s*\/>\s*<\/div>/,
    );
  });

  it("every email surface carries the dark-preview root marker", () => {
    // The dark preview inverts the outermost `.tpl-email-surface`: the section
    // box, the section wrapper frame around it, or a layout band. A surface
    // without the marker sits outside the filter and stays light while the
    // email around it inverts — the wrapper frame and layout bands did.
    // Two branches without a full-width band, plus the email-width column
    // inside a full-width band. Each one still wraps the slot directly.
    expect(
      blockWrapper.match(/class="tpl-block-content tpl-email-surface"/g),
    ).toHaveLength(3);
    expect(blockWrapper).toMatch(
      /class="tpl-section-wrapper tpl-email-surface"/,
    );
    expect(wrapperBlock).toMatch(
      /data-testid="layout-wrapper"\s+class="[^"]*\btpl-email-surface\b/,
    );
  });

  it("`.tpl-block-content` gets every block style; `.tpl-block` carries no inline spacing", () => {
    // Block bg has to sit INSIDE the filter region — moving it back onto
    // `.tpl-block` makes the dark-preview filter invert text-only, leaving
    // inverted (white) text on an un-inverted (white) section bg = invisible.
    // `getBlockWrapperStyle` is what produces padding + backgroundColor (see
    // blockComponentResolver.test.ts); this is the binding that delivers them.
    // It may pass display-only options (the resolved background image URL) as
    // a second argument, but the whole result is still what `contentStyle` is.
    expect(blockWrapper).toMatch(
      /contentStyle\s*=\s*computed\(\(\)\s*=>\s*getBlockWrapperStyle\(\s*display\.value\s*[,)]/,
    );
    expect(blockWrapper).toMatch(
      /class="tpl-block-content[^"]*"\s+:style="contentStyle"/,
    );
    // Applied wholesale, never property-by-property. Copying a named list
    // across is how `--tpl-doc-paragraph-spacing` came to be computed and then
    // dropped: the control moved the number and the canvas never changed,
    // while the unit test on `getBlockWrapperStyle` still passed.
    expect(blockWrapper).not.toMatch(
      /const\s+style:\s*Record<string,\s*string>/,
    );
    // `.tpl-block` carries no inline style; spacing lives only on the content
    // layer. Guards against reintroducing a wrapper-level spacing style.
    expect(blockWrapper).not.toMatch(/wrapperStyle/);
  });

  it("Canvas renders `.tpl-canvas-bg` sibling with conditional invert filter", () => {
    // The bg layer carries the email backgroundColor + dark-preview filter.
    // Filter lives on this leaf div (no descendants) so it never creates a
    // containing block that would trap block chrome inside the wrapper.
    expect(canvas).toMatch(/class="tpl-canvas-bg/);
    expect(canvas).toMatch(
      /darkMode\s*\?\s*\{\s*filter:\s*'invert\(1\)\s+hue-rotate\(180deg\)'/,
    );
  });

  it("Canvas does NOT apply `filter` directly on `.tpl-canvas-wrapper`", () => {
    // Filter on canvas-wrapper traps fixed-positioned chrome (action bar)
    // inside a stacking context that the right sidebar's z-40 wins against,
    // AND forces a counter-filter on chrome that flickers on toggle.
    // The bg layer was introduced specifically to take this off the wrapper.
    const wrapperStyleBlock =
      canvas.match(/class="tpl-canvas-wrapper[\s\S]*?\}\s*"/)?.[0] ?? "";
    expect(wrapperStyleBlock).not.toMatch(/filter:/);
  });

  it("dark-preview filter targets only the outermost email surface (no nesting compound)", () => {
    // Surfaces nest: a section box inside its wrapper frame, child blocks
    // inside a section, a layout band around the whole email. Applying filter
    // to every level compounds (invert ∘ invert = identity) and leaves nested
    // content looking un-inverted. The `:not(...)` excludes nested surfaces.
    expect(canvas).toMatch(
      /\.tpl-canvas--dark-mode\s+:deep\(\.tpl-email-surface:not\(\.tpl-email-surface\s+\*\)\)\s*\{\s*filter:\s*invert\(1\)\s+hue-rotate\(180deg\)/,
    );
    // Images inside any surface take the counter-filter, whichever surface
    // carries the inversion.
    expect(canvas).toMatch(
      /\.tpl-canvas--dark-mode\s+:deep\(\.tpl-email-surface\s+img\)\s*\{\s*filter:\s*invert\(1\)\s+hue-rotate\(180deg\)/,
    );
    // The surface itself fades between modes.
    expect(canvas).toMatch(
      /:deep\(\.tpl-email-surface\)\s*\{\s*transition:\s*filter\s+300ms/,
    );
    expect(canvas).not.toMatch(/\.tpl-block-content:not\(/);
  });

  describe("dark-preview background photos", () => {
    // A background can't take its own counter-filter without un-inverting the
    // content painted over it, so in dark preview the photo moves to a
    // `::before` beneath that content, counter-inverted like an `img`.
    /** Every rule whose selector names a photo host, as [selector, body]. */
    const hostRules = [
      ...canvas.matchAll(/([^{}]*\.tpl-has-bg-image[^{}]*)\{([^}]*)\}/g),
    ].map((m) => [m[1].replace(/\/\*[\s\S]*?\*\//g, "").trim(), m[2]]);

    it("drops the host's own image and paints it on a counter-inverted ::before", () => {
      const host = hostRules.find(([sel]) => !sel.includes("::before"));
      const layer = hostRules.find(([sel]) => sel.includes("::before"));
      expect(host?.[1]).toMatch(/background-image:\s*none\s*!important/);
      expect(host?.[1]).toMatch(/isolation:\s*isolate/);
      expect(layer?.[1]).toMatch(
        /background:\s*var\(--tpl-block-bg-layer,\s*none\)/,
      );
      expect(layer?.[1]).toMatch(
        /filter:\s*invert\(1\)\s+hue-rotate\(180deg\)/,
      );
      expect(layer?.[1]).toMatch(/z-index:\s*-1/);
      expect(layer?.[1]).toMatch(/border-radius:\s*inherit/);
    });

    it("applies only in dark preview, and only on or inside an email surface", () => {
      // Light mode keeps painting the inline background. The selectors key on
      // the surface marker, so every host under the inversion — a surface
      // itself or anything inside one — gets the counter-inverted layer.
      expect(hostRules.length).toBe(2);
      for (const [selectorList] of hostRules) {
        for (const selector of selectorList.split(",")) {
          expect(selector.trim()).toMatch(
            /^\.tpl-canvas--dark-mode\s+:deep\(\.tpl-email-surface(\.|\s+\.)tpl-has-bg-image\)(::before)?$/,
          );
        }
      }
    });
  });

  it("light-theme variable override is scoped to `.tpl-block-content`, not `.tpl-canvas-wrapper`", () => {
    // Email content needs light-theme vars (designed for white bg), but
    // chrome (action bar, indicators) lives OUTSIDE `.tpl-block-content`
    // and must follow the editor's UI theme. Putting the override back on
    // `.tpl-canvas-wrapper` forces chrome to read as light even in dark UI.
    expect(styles).toMatch(
      /\.tpl\[data-tpl-theme="dark"\]\s+\.tpl-block-content\s*[,{]/,
    );
    expect(styles).not.toMatch(
      /\.tpl\[data-tpl-theme="dark"\]\s+\.tpl-canvas-wrapper\s*\{[^}]*--tpl-bg-elevated/,
    );
  });

  it("`.sortable-fallback` ghost has `transition: none` to track cursor 1:1", () => {
    // Sortable's force-fallback ghost is a clone of the drag source. The
    // sidebar palette buttons carry Tailwind's `transition-all
    // duration-120ms` so the cloned ghost inherits it — every
    // pointermove-driven `transform` update animates over 120ms instead
    // of jumping, and the ghost visibly lags behind a moving cursor.
    // The `.sortable-fallback` class is Sortable's default
    // `fallbackClass` applied to the ghost; this rule forces `transition`
    // and `animation` off so the ghost tracks 1:1.
    //
    // Regression: dropping !important from either declaration lets the
    // inherited `transition-property: all; transition-duration: 120ms`
    // from `.tpl\\:transition-all` win, and the ghost lags behind the
    // cursor by ~120ms (visible as a noticeable trail when dragging
    // fast). The `animation: none` covers a parallel case where the
    // source has a keyframe animation (e.g. `tpl-fade-in`) that would
    // also play on the cloned ghost.
    expect(styles).toMatch(
      /\.sortable-fallback\s*\{[^}]*transition:\s*none\s*!important/,
    );
    expect(styles).toMatch(
      /\.sortable-fallback\s*\{[^}]*animation:\s*none\s*!important/,
    );
  });

  it("no `.tpl-sidebar-rail .tpl-ghost` override exists (regression: #268 palette block vanished during drag)", () => {
    // The sidebar palette Sortable no longer sets `ghost-class="tpl-ghost"`
    // (see Sidebar.vue), so its `dragEl` keeps Sortable's default unstyled
    // `sortable-ghost` and stays visible in the palette during drag.
    //
    // The old code applied `tpl-ghost` to the palette `dragEl` and then hid
    // it with `.tpl-sidebar-rail .tpl-ghost { visibility: hidden }`, which
    // made the source palette button disappear mid-drag (#268).
    // Reintroducing ANY `.tpl-sidebar-rail .tpl-ghost` rule re-couples the
    // palette to that styling, so guard against it.
    expect(styles).not.toMatch(/\.tpl-sidebar-rail\s+\.tpl-ghost/);
  });

  it("`.tpl-popover-root` uses a LITERAL z-index (not `var(--z-modal)`)", () => {
    // `@theme inline` emits `--z-modal` on `:root`, which is unreachable
    // from inside a shadow root. Reverting to `var(--z-modal)` drops the
    // popover-root's stacking context in shadow-DOM mode and the tiptap
    // text toolbar disappears behind the right sidebar.
    const popoverBlock =
      styles.match(/\.tpl-popover-root\s*\{[^}]*\}/)?.[0] ?? "";
    expect(popoverBlock).toMatch(/z-index:\s*10000\s*;/);
    expect(popoverBlock).not.toMatch(/z-index:\s*var\(--z-modal\)/);
  });
});

describe("section drag + cycle defenses", () => {
  const sectionBlock = readFileSync(
    join(SRC, "components/blocks/SectionBlock.vue"),
    "utf8",
  );
  const canvas = readFileSync(join(SRC, "components/Canvas.vue"), "utf8");
  const sidebar = readFileSync(join(SRC, "components/Sidebar.vue"), "utf8");
  const blockWrapper = readFileSync(
    join(SRC, "components/blocks/BlockWrapper.vue"),
    "utf8",
  );
  const saveDialog = readFileSync(
    join(SRC, "components/SaveBlockDialog.vue"),
    "utf8",
  );

  it("all four Sortables use force-fallback", () => {
    // ALL FOUR Sortables (sidebar, canvas, section column, and the save
    // dialog's reorder list) MUST use `:force-fallback="true"`. Two reasons
    // compose:
    //   1. Chrome's HTML5 native-drag mode silently fails to initiate
    //      drag from a child block's grip inside a SECTION column
    //      (nested Sortable case). Sortable's `_prepareDragStart` runs
    //      and sets `dragEl.draggable = true`, but Chrome refuses to
    //      fire `dragstart`. Firefox fires it fine — presents as
    //      "works in FF, not Chrome". Removing every `draggable="false"`
    //      ancestor doesn't help; Chrome's refusal is independent and
    //      isolated to deeply nested HTML5-mode Sortable scenarios.
    //      Fallback mode bypasses native drag entirely.
    //   2. Sortable.js binds `dragover`/`dragenter` listeners on its
    //      `el` ONLY when `nativeDraggable=true` (HTML5 mode). Mixing
    //      modes (e.g. HTML5 sidebar + fallback canvas) breaks
    //      cross-list DROPS: the fallback target never receives drag-
    //      over events from the HTML5 source. The "Drop here"
    //      insertion indicator never appears and the block never lands.
    //      Putting ALL Sortables in fallback mode means they coordinate
    //      drag-over via Sortable's own pointer-event polling
    //      (`_emulateDragOver`), which works cross-instance regardless
    //      of which one is the source.
    //
    // Known visual quirk: in shadow-DOM mode the fallback ghost (a
    // cloned DOM element positioned via inline transforms) can appear
    // visually offset from the cursor for the SIDEBAR source. The drop
    // indicator and actual drop ARE registered correctly on the
    // target — the misalignment is cosmetic on the source side.
    // Trade-off accepted: functional cross-list drops beat perfect
    // ghost tracking. Switching the sidebar back to HTML5 fixes the
    // ghost but kills the drop coordination.
    //
    // Playwright trade-off: `dragTo` emits HTML5 drag events only and
    // cannot drive a fallback-mode Sortable. E2E tests that depend on
    // dragTo for drops are `test.fixme()`'d with a Playwright/Sortable
    // interop note.
    expect(canvas).toMatch(/:force-fallback="true"/);
    expect(sidebar).toMatch(/:force-fallback="true"/);
    expect(sectionBlock).toMatch(/:force-fallback="true"/);
    expect(saveDialog).toMatch(/:force-fallback="true"/);

    // Both canvas + section Sortables retain `handle=".tpl-block-btn"`.
    // In fallback mode the handle still gates drag initiation; without
    // it, accidental pointer-drags from non-grip clicks (text, images)
    // would also start a Sortable drag.
    expect(sectionBlock).toMatch(
      /<VueDraggable[\s\S]*?handle="\.tpl-block-btn"[\s\S]*?<\/VueDraggable>/,
    );
    expect(canvas).toMatch(
      /<VueDraggable[\s\S]*?handle="\.tpl-block-btn"[\s\S]*?<\/VueDraggable>/,
    );

    // Canvas's sortable items are its direct children except the
    // empty-state placeholder rendered inside the VueDraggable. The
    // selector names what to leave out rather than the canvas's own item
    // class: Sortable computes a cross-list drop's index in the receiving
    // list with the SENDING list's `draggable`, so a canvas-only class
    // matches nothing in a section column and every canvas→column drop
    // lands at the column's top. The `>` keeps the canvas's hit-testing on
    // its direct children. SectionBlock doesn't need this — its
    // VueDraggable has only sortable children.
    expect(canvas).toMatch(
      /:draggable="'>:not\(\.tpl-canvas-empty-content\)'"/,
    );
    expect(canvas).toMatch(
      /v-if="isEmptyCanvas"\s+class="tpl-canvas-empty-content /,
    );

    // No `draggable="false"` anywhere on BlockWrapper. With fallback
    // mode in use this attribute has no effect on Sortable drag
    // initiation, but historically it was the cause of multiple drag
    // regressions in Chrome. Keep it absent so future maintainers don't
    // reintroduce it on the assumption that it gates anything.
    expect(blockWrapper).not.toMatch(/draggable="false"/);
  });

  it("`setColumnBlocks` delegates insertion cloning to the structural list updater", () => {
    // Existing blocks move from the shared base tree; incoming display values
    // never replace them. New palette entries are serialized before insertion,
    // keeping Sortable's DOM back-references out of state and history.
    expect(sectionBlock).toMatch(
      /function setColumnBlocks[\s\S]*?updateBlockList\(editor, blocks, props\.block\.id, colIndex\)/,
    );
    expect(read("utils/updateBlockList.ts")).toMatch(
      /editor\.addBlock\(\s*JSON\.parse\(JSON\.stringify\(moved\)\)/,
    );
  });

  it("section's `put` predicate rejects nested section blocks (palette + canvas)", () => {
    // Section blocks must never accept another section as a child — a
    // nested section would create a column-inside-column layout that
    // MJML rejects (`mj-section` inside `mj-column`), so the renderer
    // drops it on export (#292), and core refuses the move, which snaps
    // the block back (#1527). The `put` callback delegates to
    // `canDropInSectionColumn`, which reads the dragged item's
    // `data-drag-type`; the next case holds every list to declaring it.
    // Behavioral coverage lives in tests/sectionColumnDrop.test.ts.
    // Don't change this without updating the renderer + history defenses.
    expect(sectionBlock).toMatch(
      /import\s*\{\s*canDropInSectionColumn\s*\}\s*from\s*["']\.\.\/\.\.\/utils\/sectionColumnDrop["']/,
    );
    expect(sectionBlock).toMatch(
      /put:\s*\([^)]*\)\s*=>\s*\n?\s*canDropInSectionColumn\(el\)/,
    );
  });

  it("every item of a `blocks`-group list declares `data-drag-type`", () => {
    // Sortable hands the column guard the list's own item, not the block
    // inside it. #1527: the canvas item had no type of its own, so the guard
    // saw nothing and every column accepted a dragged section. Walks every
    // component, so a list added later is held to the same rule.
    const lists = blocksGroupLists();
    expect(lists.map((list) => list.file).sort()).toEqual([
      "components/Canvas.vue",
      "components/Sidebar.vue",
      "components/blocks/SectionBlock.vue",
    ]);
    for (const { file, itemTag } of lists) {
      expect(itemTag, file).toMatch(/:data-drag-type="[^"]+"/);
    }
  });

  it('canvas + section Sortables wire `ghost-class="tpl-ghost"`; the source-only palette does NOT', () => {
    // Canvas + section-column Sortables share the `tpl-ghost`
    // drop-insertion indicator (`.tpl-ghost` dotted line + ::before
    // "Drop here" badge in `styles/index.css`). Diverging the class name
    // BETWEEN canvas and section would break their shared indicator, so
    // both must keep `tpl-ghost`.
    //
    // The sidebar palette is drag-source-only (`put: false`) and MUST NOT
    // wire `ghost-class="tpl-ghost"`. At drag start Sortable applies the
    // source ghostClass to `dragEl` — which, in the palette, IS the
    // palette button itself — and the old `.tpl-sidebar-rail .tpl-ghost
    // { visibility: hidden }` rule then hid that button mid-drag (#268).
    // Leaving the palette on Sortable's default unstyled `sortable-ghost`
    // keeps the button visible while dragging. The cross-list "Drop here"
    // indicator is unaffected: Sortable's `_onDragOver` swaps in the
    // TARGET list's ghostClass when `dragEl` is dragged over the
    // canvas/section, so that indicator comes from their class, not the
    // sidebar's.
    expect(canvas).toMatch(/ghost-class="tpl-ghost"/);
    expect(sectionBlock).toMatch(/ghost-class="tpl-ghost"/);
    expect(sidebar).not.toMatch(/ghost-class=/);
  });

  it("the save dialog's reorder list declares no `group`", () => {
    // The canvas and section-column Sortables share `group="blocks"`, which is
    // what lets a block move between them. The dialog's list reorders a
    // throwaway array of already-picked blocks and must never exchange items
    // with a live canvas list — a drop from the canvas into it would insert a
    // block the pick session never chose, and a drop out of it would put a
    // block on the canvas from inside a modal. Omitting `group` leaves Sortable
    // on a private auto-generated one, which cannot pair with any other list.
    const dialogSortable = saveDialog.match(
      /<VueDraggable[\s\S]*?>/,
    )?.[0] as string;
    expect(dialogSortable).toBeTypeOf("string");
    expect(dialogSortable).not.toMatch(/\bgroup=/);
  });

  it("the save dialog's reorder list drags only from its grip handle", () => {
    // Without a handle the whole row is a drag target, and the row is mostly a
    // live block preview — pointer-drags meant as clicks on the preview would
    // start reordering. The handle class must match the button that renders it.
    expect(saveDialog).toMatch(/handle="\.tpl-saved-block-reorder-handle"/);
    expect(
      readFileSync(join(SRC, "components/SavedBlockPreviewRow.vue"), "utf8"),
    ).toMatch(/class="tpl-saved-block-reorder-handle/);
  });
});

describe("saved blocks: picked state cannot be hidden by a block's own fill", () => {
  const blockWrapper = read("components/blocks/BlockWrapper.vue");

  /* Regression: the picked state was a background tint on `.tpl-block`. But each
     block paints its own background on the INNER `.tpl-block-content`
     (`getBlockWrapperStyle` → `backgroundColor || "transparent"`), which covers
     the parent. Blocks with a colour set showed no tint; transparent ones showed
     it — so picking looked different block to block within one template.

     `outline` and a non-inset `box-shadow` draw on `.tpl-block`'s border box,
     outside the content's paint area, so they're immune to the block's own fill.
     Anything conveying picked-ness must use those, never a fill. */
  function pickedRule(): string {
    const m = blockWrapper.match(/\.tpl-block--picked\s*\{([^}]*)\}/);
    expect(m).not.toBe(null);
    return m![1];
  }

  it("does NOT convey picked via background-color", () => {
    expect(pickedRule()).not.toMatch(/background(-color)?\s*:/);
  });

  it("conveys picked via outline + a non-inset box-shadow ring", () => {
    const rule = pickedRule();
    expect(rule).toMatch(/outline:\s*2px solid/);
    expect(rule).toContain("box-shadow:");
    // `inset` would paint inside the border box and be covered like a fill.
    expect(rule).not.toContain("inset");
  });

  it("stays distinguishable from idle by line style, not colour alone", () => {
    const idle = blockWrapper.match(/\.tpl-block--idle\s*\{([^}]*)\}/);
    expect(idle).not.toBe(null);
    // idle is dashed, picked is solid — a non-colour differentiator, so the
    // state survives without colour perception.
    expect(idle![1]).toMatch(/outline:\s*[\d.]+px dashed/);
    expect(pickedRule()).toMatch(/outline:\s*[\d.]+px solid/);
  });
});

describe("saved blocks: pick session stays lazily loaded", () => {
  const panels = read("components/SavedBlocksPanels.vue");
  const ossEditor = read("Editor.vue");

  /* Cost has to track usage: a consumer with no `SavedBlocksProvider` must
     download none of this. Both editors lazy-load `SavedBlocksPanels` behind a
     `v-if` on availability, and every piece of saved-blocks UI hangs off that
     wrapper — including the pick bar. Importing the bar directly from an editor
     would pull it into the main entry for everyone. */
  it("the pick bar is lazily imported by SavedBlocksPanels", () => {
    expect(panels).toMatch(
      /defineAsyncComponent\(\s*\(\) => import\("\.\/SavedBlocksPickBar\.vue"\)/,
    );
  });

  it("the editor never references the pick bar directly", () => {
    expect(ossEditor).not.toContain("SavedBlocksPickBar");
  });

  it("every saved-blocks surface is async and gated on its own state", () => {
    // The pick bar imports here; the two dialogs through the shared chunk
    // registry, which their triggers prefetch from.
    const chunks = read("lazyChunks.ts");
    expect(panels).toContain('import("./SavedBlocksPickBar.vue")');
    for (const name of ["SaveBlockDialog", "SavedBlocksBrowserModal"]) {
      expect(chunks).toContain(`import("./components/${name}.vue")`);
      expect(panels).not.toMatch(new RegExp(`import ${name}\\b`));
    }
    // Rendered only while a session runs / a dialog is open, so the chunk fetch
    // is deferred to first actual use (or a prefetch) rather than to mount.
    expect(panels).toContain('v-if="feature.isPicking.value"');
    expect(panels).toContain("() => props.feature.isSaveDialogOpen.value");
    expect(panels).toContain("() => props.feature.isBrowserOpen.value");
    expect(panels).toContain('v-if="saveDialog.showDialog.value"');
    expect(panels).toContain('v-if="browser.showDialog.value"');
  });

  /* The save dialog's preview rows pull in the block preview components, which
     is the heaviest thing saved blocks touch. They're allowed to ride along in
     the dialog's own async chunk, but nothing outside it may reference them —
     a static import from either editor would hoist the whole preview tree into
     the main entry for consumers who never configure a provider. */
  it("preview rows are reachable only through the async save dialog", () => {
    const saveDialog = read("components/SaveBlockDialog.vue");
    expect(saveDialog).toContain('from "./SavedBlockPreviewRow.vue"');

    for (const src of [ossEditor, panels]) {
      expect(src).not.toContain("SavedBlockPreviewRow");
      expect(src).not.toContain("BlockPreviewCanvas");
    }
  });
});

describe("chrome tokens survive the email-content override", () => {
  const styles = read("styles/index.css");
  const blockWrapper = read("components/blocks/BlockWrapper.vue");
  const sectionBlock = read("components/blocks/SectionBlock.vue");
  // The corner badges render in a block's slot, inside a section's content.
  const cornerBadges = [
    // The popover teleports out of the content override into the editor root.
    read("components/localization/LocaleStatusChip.vue").replace(
      /<Teleport\b[^>]*:to="popoverRoot"[^>]*>[\s\S]*?<\/Teleport>/g,
      "",
    ),
    read("components/canvas/BlockIssueBadge.vue"),
  ];

  /* `.tpl[data-tpl-theme="dark"] .tpl-block-content` re-declares these tokens so
     email content renders light. A section's children render INSIDE that
     wrapper, so chrome referencing the raw token inherits the light value and
     stops matching the dark editor UI (the near-white nested action bar). The
     `--tpl-chrome-*` aliases are declared on `.tpl`, where substitution happens,
     so a descendant redefinition cannot reach them. */
  const SHADOWED = [
    "bg-elevated",
    "border-subtle",
    "text-muted",
    "text-dim",
    "primary-subtle",
    "primary-hover",
  ];

  /**
   * The real rule — `indexOf` would match the selector inside a comment. Its
   * selector list starts with `.tpl-block-content` and may name more surfaces
   * that sit on the email's page.
   */
  function overrideRule(): { selectors: string[]; body: string } {
    const m = styles.match(
      /^(\.tpl\[data-tpl-theme="dark"\]\s+\.tpl-block-content\s*(?:,[^{]*)?)\{([^}]*)\}/m,
    );
    expect(m).not.toBe(null);
    return {
      selectors: m![1].split(",").map((selector) => selector.trim()),
      body: m![2],
    };
  }

  function overrideBody(): string {
    return overrideRule().body;
  }

  // The empty-canvas placeholder sits on the email's page, which renders
  // light in both themes, so it takes the same values as block content.
  it("gives the empty-canvas placeholder the email-content override", () => {
    expect(overrideRule().selectors).toEqual([
      '.tpl[data-tpl-theme="dark"] .tpl-block-content',
      '.tpl[data-tpl-theme="dark"] .tpl-canvas-empty',
    ]);
  });

  it("declares a chrome alias for every token the content override shadows", () => {
    const override = overrideBody();

    for (const name of [...SHADOWED, "text"]) {
      // Each token the override shadows...
      expect(override).toContain(`--tpl-${name}:`);
      // ...has a chrome alias pointing back at the un-shadowed source.
      expect(styles).toContain(`--tpl-chrome-${name}: var(--tpl-${name});`);
    }
  });

  it("declares the chrome aliases OUTSIDE the override (or they'd be shadowed too)", () => {
    // The whole mechanism depends on the aliases being substituted at `.tpl`.
    // Declaring one inside the override would defeat it.
    expect(overrideBody()).not.toContain("--tpl-chrome-");
    expect(styles).toContain(
      "--tpl-chrome-bg-elevated: var(--tpl-bg-elevated);",
    );
  });

  it("block chrome never references a shadowed token directly", () => {
    expect(cornerBadges[0]).toContain('data-testid="locale-chip"');
    // Every reference to these tokens inside BlockWrapper/SectionBlock and the
    // inline corner badges inherits the content override, so any raw usage
    // here is the regression. Teleported popovers use the editor's raw tokens.
    for (const src of [blockWrapper, sectionBlock, ...cornerBadges]) {
      for (const name of [...SHADOWED, "text"]) {
        expect(src).not.toContain(`var(--tpl-${name})`);
      }
    }
  });

  it("the action bar and nested placeholders use chrome tokens", () => {
    expect(blockWrapper).toContain("var(--tpl-chrome-bg-elevated)");
    expect(blockWrapper).toContain("var(--tpl-chrome-text-muted)");
    expect(sectionBlock).toContain("var(--tpl-chrome-text-dim)");
  });
});

describe("saved blocks: section children are not savable", () => {
  const blockWrapper = read("components/blocks/BlockWrapper.vue");
  const sectionBlock = read("components/blocks/SectionBlock.vue");

  // Regression: the bookmark rendered on section children too, but the save
  // dialog only lists top-level blocks — so the pre-selected id matched
  // nothing, Save still enabled, and it persisted an EMPTY saved block.
  // Insertion is top-level-only, so a nested block could never round-trip
  // back into its column anyway; save the whole section instead.
  it("SectionBlock marks its column children as `nested`", () => {
    const childWrapper = sectionBlock.slice(
      sectionBlock.indexOf("<BlockWrapper"),
      sectionBlock.indexOf(">", sectionBlock.indexOf("<BlockWrapper")),
    );
    expect(childWrapper).toContain(':block="childBlock"');
    expect(childWrapper).toMatch(/\bnested\b/);
  });

  it("BlockWrapper gates the save action on NOT being nested", () => {
    expect(blockWrapper).toContain("nested?: boolean");
    // The gate must include the nested check, not just capability presence.
    expect(blockWrapper).toMatch(
      /canSaveAsBlock = computed\(\s*\(\) =>\s*!props\.nested &&/,
    );
  });

  // #1397: a section whose children fill it has no bare area to click, so
  // its children carry the way back to it. Only nested blocks have a parent.
  it("BlockWrapper offers Select section only on nested blocks", () => {
    const button = blockWrapper.slice(
      blockWrapper.indexOf('data-testid="block-select-parent"') - 200,
      blockWrapper.indexOf('data-testid="block-select-parent"'),
    );
    expect(button).toMatch(/<button\s+v-if="nested"\s+type="button"\s*$/);
    expect(blockWrapper).toContain(
      ':aria-label="t.blockActions.selectSection"',
    );
  });

  it("SectionBlock selects itself when a child asks", () => {
    const childWrapper = sectionBlock.slice(
      sectionBlock.indexOf("<BlockWrapper"),
      sectionBlock.indexOf("</BlockWrapper>"),
    );
    expect(childWrapper).toContain(
      '@select-parent="handleSelectSection(childBlock.id)"',
    );
  });

  it("Canvas does NOT mark top-level blocks as nested", () => {
    const canvasSrc = read("components/Canvas.vue");
    const topWrapper = canvasSrc.slice(
      canvasSrc.indexOf("<BlockWrapper"),
      canvasSrc.indexOf(">", canvasSrc.indexOf("<BlockWrapper")),
    );
    expect(topWrapper).toContain(':block="block"');
    expect(topWrapper).not.toMatch(/\bnested\b/);
  });
});

describe("sidebar drag-during-collapse rect-capture defense", () => {
  const sidebar = readFileSync(join(SRC, "components/Sidebar.vue"), "utf8");

  it("declares an `isDragging` ref to guard mid-drag layout shifts", () => {
    // The auto-hide rail collapses 200px → 48px on `mouseleave`. Without
    // a guard, the cursor leaving the sidebar (toward the canvas) flips
    // `isExpanded` and the rail's width transition starts BEFORE
    // Sortable's `_appendGhost` reads `dragEl.getBoundingClientRect()`.
    // The captured rect is mid-transition → ghost initially stamped at
    // wrong width/position, visibly offset from the cursor. The
    // `isDragging` ref locks `isExpanded` while a drag is in flight.
    expect(sidebar).toMatch(/const\s+isDragging\s*=\s*ref\(false\)/);
  });

  it("`handleSidebarLeave` early-returns when `isDragging.value` is true", () => {
    // The `@mouseleave` is wired to `handleSidebarLeave` (not directly
    // to `isExpanded = false`) so the guard takes effect. Reverting to
    // `@mouseleave="isExpanded = false"` re-opens the rect-capture race.
    expect(sidebar).toMatch(
      /function\s+handleSidebarLeave\s*\([^)]*\)[^{]*\{\s*[^}]*if\s*\(\s*isDragging\.value\s*\)\s*return/,
    );
    expect(sidebar).toMatch(/@mouseleave="handleSidebarLeave"/);
  });

  it("keeps the rail open for keyboard focus via `:focus-visible`, not `:focus`", () => {
    // A mouse click leaves the clicked palette button focused, so a `:focus`
    // test would pin the rail open from the first click-to-insert onward —
    // the same user-visible symptom as the latched drag guard below, from a
    // different cause. `:focus-visible` is false for that click and true for
    // a tabbed entry, which is exactly the split this needs.
    expect(sidebar).toMatch(/querySelector\(":focus-visible"\)/);
    expect(sidebar).not.toMatch(/querySelector\(":focus"\)/);
    expect(sidebar).toMatch(
      /function\s+handleSidebarLeave\s*\([^)]*\)[^{]*\{[^}]*if\s*\(\s*hasKeyboardFocusInRail\(\)\s*\)\s*return/,
    );
  });

  it("VueDraggable wires `@choose` (NOT `@start`) to flip the drag guard", () => {
    // `choose` fires synchronously inside Sortable's `_onTapStart` on
    // pointerdown. `start` fires only after the threshold-move
    // dispatches `_dragStarted` — by which time the cursor has likely
    // already left the sidebar and `mouseleave` has fired. Hooking
    // `@start` re-opens the collapse race we're trying to close.
    // Don't swap to `@start`.
    expect(sidebar).toMatch(/@choose="handleDragChoose"/);
    expect(sidebar).toMatch(
      /function\s+handleDragChoose\s*\([^)]*\)[^{]*\{[^}]*isDragging\.value\s*=\s*true/,
    );
  });

  it("VueDraggable wires `@end` to clear `isDragging` and collapse the rail once the pointer has left it", () => {
    // `end` covers the completed-drag release, including a canvas drop, where
    // no mouseleave follows. Collapsing unconditionally also fires when the
    // pointer is still on the palette (#818): the rail animates shut under
    // the cursor and the next press is the one that opens it, so that click
    // never lands. `:hover` is the check — happy-dom reports it false, which
    // is why the canvas-drop unit case still expects 48px.
    expect(sidebar).toMatch(/@end="handleDragEnd"/);
    const end = sidebar.match(
      /function\s+handleDragEnd\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/,
    );
    expect(end?.[1]).toMatch(/isDragging\.value\s*=\s*false/);
    expect(end?.[1]).toMatch(
      /if\s*\(\s*railEl\.value\?\.matches\(":hover"\)\s*\)\s*\{\s*isExpanded\.value\s*=\s*true;\s*clearFallbackClickSwallow\(\);\s*\} else \{\s*isExpanded\.value\s*=\s*false;\s*\}/,
    );
    expect(sidebar).toMatch(/@focusout="handleRailFocusOut"/);
    expect(sidebar).not.toMatch(/@focusout="isExpanded = false"/);
    const focusOut = sidebar.match(
      /function\s+handleRailFocusOut\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/,
    );
    expect(focusOut?.[1]).toMatch(/railEl\.value\?\.contains\(next\)/);
    expect(focusOut?.[1]).toMatch(
      /if\s*\(\s*railEl\.value\?\.matches\(":hover"\)\s*\)\s*return/,
    );
    const clear = sidebar.match(
      /function\s+clearFallbackClickSwallow\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/,
    );
    expect(clear?.[1]).toMatch(/ownerDocument\.dispatchEvent/);
    expect(clear?.[1]).toMatch(/new MouseEvent\(\s*"click"/);
  });

  it("VueDraggable also wires `@unchoose` — `end` never fires for a plain click", () => {
    // `end` is NOT the counterpart of `choose`: Sortable gates its dispatch on
    // `Sortable.active`, which only `_dragStarted` sets. Clicking a palette
    // entry emits `choose` + `unchoose` and stops there, so clearing the guard
    // on `end` alone latched it true on the first click and the rail never
    // collapsed again (#568 follow-up). `unchoose` fires on every release, at
    // drop time — after `_appendGhost` captured its rect — so it cannot
    // re-open the race `@choose` guards, and it must not collapse the rail
    // either: after a click the cursor is still on the rail.
    expect(sidebar).toMatch(/@unchoose="handleDragUnchoose"/);
    const unchoose = sidebar.match(
      /function\s+handleDragUnchoose\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/,
    );
    expect(unchoose?.[1]).toMatch(/isDragging\.value\s*=\s*false/);
    expect(unchoose?.[1]).not.toMatch(/isExpanded\.value\s*=/);
    // A completed drag emits `unchoose` before `end`. Clearing the click
    // suppression here would let the post-mouseup click insert a second
    // block (#817).
    expect(unchoose?.[1]).not.toMatch(/suppressPaletteClick/);
  });

  it("palette drag tolerance and the post-drag click guard stay off the rail-width flag", () => {
    // #817. `fallbackTolerance` 0 starts a drag on any movement, and Sortable
    // clears `ignoreNextClick` once the pointer enters the canvas, so the
    // palette button's own click inserts a second block. The tolerance and
    // the `@start` flag are that fix. `@start` must not flip `isDragging`:
    // the rail-width guard has to run at `choose`, before mouseleave.
    expect(sidebar).toMatch(/const PALETTE_DRAG_TOLERANCE_PX = 4/);
    expect(sidebar).toMatch(/:fallback-tolerance="PALETTE_DRAG_TOLERANCE_PX"/);
    expect(sidebar).toMatch(/@start="handleDragStart"/);
    expect(sidebar).toMatch(/@click="handlePaletteClick\(blockType\)"/);

    const start = sidebar.match(
      /function\s+handleDragStart\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/,
    );
    expect(start?.[1]).toMatch(/suppressPaletteClick\s*=\s*true/);
    expect(start?.[1]).not.toMatch(/isDragging/);
    expect(start?.[1]).not.toMatch(/isExpanded/);

    const click = sidebar.match(
      /function\s+handlePaletteClick\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/,
    );
    expect(click?.[1]).toMatch(/if\s*\(\s*suppressPaletteClick\s*\)\s*return/);
    expect(click?.[1]).toMatch(/insertBlockFromItem\(item\)/);

    const end = sidebar.match(
      /function\s+handleDragEnd\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/,
    );
    expect(end?.[1]).toMatch(
      /window\.setTimeout\(\(\) => \{\s*suppressPaletteClick = false;\s*\}, 0\)/,
    );
    expect(end?.[1]).not.toMatch(/nextTick|queueMicrotask/);

    const keydown = sidebar.match(
      /function\s+handlePaletteKeydown\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/,
    );
    expect(keydown?.[1]).toMatch(/insertBlockFromItem\(item\)/);
    expect(keydown?.[1]).not.toMatch(/handlePaletteClick|suppressPaletteClick/);
  });
});

describe("preview-mode visibility gate", () => {
  const blockWrapper = readFileSync(
    join(SRC, "components/blocks/BlockWrapper.vue"),
    "utf8",
  );
  const sectionBlock = readFileSync(
    join(SRC, "components/blocks/SectionBlock.vue"),
    "utf8",
  );

  it("BlockWrapper gates its root on `isHiddenInPreview` (only previewMode hides)", () => {
    // The block must disappear in preview mode when hidden on the current
    // viewport (parity with exported MJML), but stay rendered + dimmed in
    // edit mode so it remains selectable. Behavior is covered by
    // blockWrapperVisibility.test.ts; this locks the wiring so the v-if
    // can't be dropped or rebound to `isHiddenOnViewport` (which would
    // also hide it mid-edit).
    expect(blockWrapper).toMatch(
      /const\s+isHiddenInPreview\s*=\s*computed\([\s\S]*?previewMode[\s\S]*?isHiddenOnViewport/,
    );
    expect(blockWrapper).toMatch(/v-if="!isHiddenInPreview"/);
  });

  it("SectionBlock forwards the surface's preview flag to child BlockWrappers", () => {
    // Section children only receive previewMode through this binding. Drop it
    // and nested blocks hidden on a viewport would still show in preview.
    expect(sectionBlock).toMatch(/:preview-mode="isPreviewSurface"/);
    // The surface decides (`READ_ONLY_SURFACE_KEY`): the test-email dialog is a
    // preview while the editor is in edit mode (#1432). The editor's flag is
    // only `usePreviewSurface`'s fallback for a surface that provides none.
    expect(sectionBlock).toMatch(
      /const\s+isPreviewSurface\s*=\s*usePreviewSurface\(\)/,
    );
    // Comments may name the editor's flag; code never reads it directly.
    const code = sectionBlock.replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/editor\.state\.previewMode/);
  });

  it("BlockPreviewCanvas puts its blocks under the preview-mode class", () => {
    // The `.tpl-preview-mode` rules hide outlines, action bars and lint badges
    // that stay mounted in preview, so a preview surface needs the class too.
    expect(read("components/BlockPreviewCanvas.vue")).toMatch(
      /data-testid="block-preview-canvas"\s+class="tpl-preview-mode"/,
    );
  });

  it("hides the lint issue badge with the rest of the block chrome", () => {
    // `.tpl-preview-mode` is the canvas class. The badge stays mounted in
    // preview (BlockIssueBadge has no preview v-if), so this rule is what
    // takes the warning and error icons off the email.
    const styles = read("styles/index.css");
    const match = styles.match(
      /^(\.tpl-preview-mode \.tpl-block-actions\s*(?:,[^{]*)?)\{([^}]*)\}/m,
    );
    expect(match).not.toBeNull();
    const selectors = match![1].split(",").map((selector) => selector.trim());
    expect(selectors).toEqual([
      ".tpl-preview-mode .tpl-block-actions",
      ".tpl-preview-mode .tpl-block-hidden-overlay",
      ".tpl-preview-mode .tpl-condition-toggle",
      ".tpl-preview-mode .tpl-comment-indicator",
      ".tpl-preview-mode .tpl-block-lock",
      ".tpl-preview-mode .tpl-block-issue-badge",
    ]);
    expect(match![2].trim()).toBe("display: none;");
    // A selector naming a class no component renders hides nothing: a
    // collaborator's lock outline showed in every preview that way.
    const components = [
      read("components/blocks/BlockWrapper.vue"),
      read("components/canvas/BlockIssueBadge.vue"),
    ].join("\n");
    for (const selector of selectors) {
      const className = selector.replace(".tpl-preview-mode .", "");
      expect(
        new RegExp(`class="[^"]*\\b${className}\\b`).test(components),
        className,
      ).toBe(true);
    }
  });
});

describe("a resolver owns the display-condition filter", () => {
  /**
   * The hand-toggled condition filter must step aside while a configured
   * `resolvePreview` owns the preview: the resolver evaluated each condition
   * against real data, so a manual hide layered on top vetoes the answer that
   * was asked for — and leaves the restore button asserting blocks are hidden
   * when the preview shows them.
   *
   * The rule lives in `useEditorCore` and is *injected* everywhere else. That
   * is the invariant with teeth: a component that re-derived it from
   * `previewMode` + `isConfigured` locally is exactly how the two halves drift
   * apart, which is the lesson already learned with `USE_MERGE_TAG_SAMPLES_KEY`.
   */
  const core = read("composables/useEditorCore.ts");
  const canvas = read("components/Canvas.vue");
  const sectionBlock = read("components/blocks/SectionBlock.vue");
  const editor = read("Editor.vue");
  const previewCanvas = read("components/BlockPreviewCanvas.vue");
  const testEmailModal = read("components/TestEmailModal.vue");

  it("useEditorCore owns the rule and folds in both halves", () => {
    expect(core).toMatch(
      /const\s+appliesConditionFilter\s*=\s*computed\([\s\S]{0,200}?previewMode[\s\S]{0,120}?previewResolution\.isConfigured/,
    );
    expect(core).toMatch(
      /provide\(APPLIES_CONDITION_FILTER_KEY,\s*appliesConditionFilter\)/,
    );
  });

  it("suppresses rather than resetting, so leaving the preview restores the simulation", () => {
    // `reset()` would discard the user's hand-hides on a mere view toggle, and
    // would discard them even when the resolve then fails and the *unresolved*
    // template is what renders. Nothing may clear the set on preview enter.
    expect(core).not.toMatch(
      /previewMode[\s\S]{0,200}?conditionPreview\.reset/,
    );
  });

  it("Canvas and SectionBlock inject the rule instead of re-deriving it", () => {
    for (const [label, src] of [
      ["Canvas", canvas],
      ["SectionBlock", sectionBlock],
    ] as const) {
      expect(src, label).toMatch(
        /inject\(APPLIES_CONDITION_FILTER_KEY,\s*null\)/,
      );
      // No local copy of the rule.
      expect(src, label).not.toMatch(/appliesConditionFilter\s*=\s*computed\(/);
      // `?.value` where it runs in script rather than the template.
      expect(src, label).toMatch(
        /appliesConditionFilter(?:\?\.value)? === false \|\|\s*!conditionPreview\?\.isHidden/,
      );
    }
  });

  it("the editor gates the restore button on the same rule", () => {
    // Otherwise the button outlives the filter it controls — the reported bug.
    // One editor renders this markup, and a second copy would be free to drift
    // from it, so there is deliberately only one site to check.
    expect(editor).toMatch(
      /hasHiddenBlocks\.value &&\s*core\.appliesConditionFilter\.value/,
    );
  });

  it("the test-email preview takes the rule as a prop, not an injection", () => {
    // That dialog builds its own resolution instance keyed to the selected
    // recipient, so injecting the shared canvas instance would consult the
    // wrong one.
    expect(previewCanvas).toMatch(/applyConditionFilter\?:\s*boolean/);
    expect(previewCanvas).toMatch(/applyConditionFilter:\s*true/);
    expect(previewCanvas).not.toMatch(
      /inject\(\s*APPLIES_CONDITION_FILTER_KEY/,
    );
    // …and hands the prop down, so section children follow the dialog's rule
    // rather than the editor's.
    expect(previewCanvas).toMatch(
      /provide\(\s*APPLIES_CONDITION_FILTER_KEY,\s*computed\(\(\)\s*=>\s*props\.applyConditionFilter\)/,
    );
    expect(testEmailModal).toMatch(
      /:apply-condition-filter="!previewResolution\.isConfigured"/,
    );
  });
});

describe("countdown resolves only through the block registry", () => {
  /**
   * `countdown` is non-insertable unless the host supplies a countdown image
   * URL, so `useEditorCore` registers it as a lazy `defineAsyncComponent` to
   * keep it out of the eager payload.
   *
   * Regression this guards: `Canvas.vue` also listed it in its static
   * `blockComponentMap`. That entry was unreachable at runtime — the registry is
   * checked first — but its static `import` put the module in the entry's
   * static-import closure, so the CDN bundle shipped it eagerly and the
   * `defineAsyncComponent` bought nothing. The fallback maps are for surfaces
   * without a registry; countdown deliberately isn't in any of them.
   */
  const FALLBACK_MAP_SURFACES = [
    "components/Canvas.vue",
    "components/blocks/SectionBlock.vue",
    "components/BlockPreviewCanvas.vue",
  ];

  it.each(FALLBACK_MAP_SURFACES)(
    "%s does not statically import CountdownBlock.vue",
    (relPath) => {
      const source = read(relPath);
      // A static import — `import X from "..."`. The lazy form lives only in
      // useEditorCore and is `import("...")`, which this pattern won't match.
      expect(source).not.toMatch(/^\s*import\s+[^(\n]*CountdownBlock\.vue/m);
    },
  );

  it.each(FALLBACK_MAP_SURFACES)(
    "%s has no countdown entry in its fallback component map",
    (relPath) => {
      expect(read(relPath)).not.toMatch(/^\s*countdown:/m);
    },
  );

  it("useEditorCore still registers countdown, lazily", () => {
    const core = read("composables/useEditorCore.ts");
    // The registry is the single source for the component, so losing this would
    // make countdown blocks silently stop rendering everywhere.
    expect(core).toMatch(/countdown:\s*CountdownBlockComponent/);
    expect(core).toMatch(
      /CountdownBlockComponent\s*=\s*defineAsyncComponent\(\s*\(\)\s*=>\s*import\(/,
    );
  });
});

describe("layout wrapper preview band", () => {
  it("wrapper is in Canvas and BlockPreviewCanvas maps, not in section maps", () => {
    expect(read("components/Canvas.vue")).toMatch(/wrapper:\s*WrapperBlock/);
    expect(read("components/BlockPreviewCanvas.vue")).toMatch(
      /wrapper:\s*WrapperBlock/,
    );
    expect(read("components/blocks/SectionBlock.vue")).not.toMatch(
      /wrapper:\s*WrapperBlock/,
    );
  });

  it("Canvas skips BlockWrapper chrome for wrapper bands", () => {
    // A wrapper in the composed tree is top-level; BlockWrapper would put an
    // action bar / bookmark / condition toggle on embedder chrome. Preview
    // mode already hides chrome; still skip so those controls cannot appear.
    expect(read("components/Canvas.vue")).toMatch(
      /v-if="block\.type === ['"]wrapper['"]"/,
    );
  });

  it("WrapperBlock does not use VueDraggable", () => {
    expect(read("components/blocks/WrapperBlock.vue")).not.toMatch(
      /VueDraggable/,
    );
  });
});

describe("the email background band comes from one constant", () => {
  /**
   * The canvas and every preview surface draw the same band of
   * `settings.backgroundColor` beside the content column — that band is the
   * only place the body colour is visible when a template's sections span the
   * full width, which is what made a coloured background read as unset in the
   * test-email dialog (#598).
   *
   * Two copies of the gutter width drift into two different answers for how
   * much of the body background an email is supposed to show, and the drift is
   * invisible until someone compares the canvas with a preview side by side.
   */
  const helper = read("utils/emailFrameWidth.ts");
  const canvas = read("components/Canvas.vue");
  const preview = read("components/BlockPreviewCanvas.vue");

  it("declares EMAIL_GUTTER in the shared width helper", () => {
    expect(helper).toMatch(/export const EMAIL_GUTTER = 96;/);
  });

  it.each([
    ["components/Canvas.vue", canvas],
    ["components/BlockPreviewCanvas.vue", preview],
  ])("%s imports it rather than declaring its own", (_relPath, source) => {
    expect(source).toMatch(/EMAIL_GUTTER/);
    // A local re-declaration is the regression: it compiles, it looks right,
    // and it silently stops tracking the shared value.
    expect(source).not.toMatch(/const\s+\w*GUTTER\w*\s*=\s*\d/);
  });

  it("the preview's stage carries the background and the column does not", () => {
    // The column stays transparent so a block without its own fill reveals the
    // body colour — the band behind a bare button block in the report.
    expect(preview).toMatch(/backgroundColor: emailBackground,/);
    expect(preview).toMatch(/data-testid="block-preview-stage"/);
  });

  it("the background is not folded into getDocumentStyle", () => {
    // `Canvas.vue` applies that helper to `.tpl-canvas`, which has to stay
    // transparent so the invertible background layer beneath it shows through.
    // A background there would double-paint and defeat the dark-mode preview.
    const resolver = read("utils/blockComponentResolver.ts");
    const body = resolver.slice(
      resolver.indexOf("export function getDocumentStyle"),
      resolver.indexOf("export function resolveBlockComponent"),
    );
    // Guard the slice itself, so a rename can't empty it and pass vacuously.
    expect(body).toContain(
      "fontFamily: resolveFontFamily(settings.fontFamily)",
    );
    expect(body).not.toMatch(/backgroundColor/);
  });
});

describe("saveBeforeRestore wires the restore trigger to templates.save", () => {
  /**
   * Every other save trigger's wiring has coverage elsewhere — this one does
   * not. `useTemplatesFeature.test.ts` only proves pass-through of an explicit
   * argument, which says nothing about what `Editor.vue` itself passes.
   * Deleting the "restore" argument here breaks no other test, and would
   * silently mistag every version-restore write as a plain "api" save to
   * `onSaved` consumers who key navigation off the trigger.
   */
  const editor = read("Editor.vue");

  it("saveBeforeRestore.save calls templates.save with the restore trigger", () => {
    const startIdx = editor.indexOf("saveBeforeRestore: templates");
    const saveBeforeRestore = editor.slice(
      startIdx,
      editor.indexOf("onError: props.config.onError,", startIdx),
    );
    // Guard the slice itself, so a rename can't empty it and pass vacuously.
    expect(saveBeforeRestore).toContain("canSave: () =>");
    expect(saveBeforeRestore).toMatch(
      /save:\s*\(\)\s*=>\s*templates\.save\("restore"\)/,
    );
  });
});
