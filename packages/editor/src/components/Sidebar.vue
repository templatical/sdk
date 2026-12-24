<script setup lang="ts">
import { useI18n } from "../composables/useI18n";
import type { Block, BlockType, CountdownProvider } from "@templatical/types";
import { createBlock, createCustomBlock } from "@templatical/types";
import { Package } from "@lucide/vue";
import { computed, inject, onScopeDispose, ref, watch } from "vue";
import { VueDraggable } from "vue-draggable-plus";
import CustomBlockIcon from "./CustomBlockIcon.vue";
import { blockTypeIcons } from "../utils/blockTypeIcons";
import { getBlockTypeLabel } from "../utils/blockTypeLabels";
import { createHeroSection, HERO_PALETTE_TYPE } from "../utils/heroShortcut";
import { resolvePaletteBlocks } from "../utils/resolvePaletteBlocks";
import { paletteDragType } from "../utils/sectionColumnDrop";
import { insertBlockAtSelection } from "../utils/insertBlockAtSelection";
import { useScrollToBlock } from "../composables/useScrollToBlock";
import { logger } from "../utils/logger";
import { savedBlocksBrowserChunk } from "../lazyChunks";
import {
  CUSTOM_BLOCK_DEFINITIONS_KEY,
  PALETTE_BLOCKS_KEY,
  BLOCK_DEFAULTS_KEY,
  CAPABILITIES_KEY,
  COUNTDOWN_PROVIDER_KEY,
  EDITOR_KEY,
} from "../keys";

interface BlockTypeItem {
  type: BlockType | string;
  label: string;
  isCustom?: boolean;
  icon?: string;
}

const { t, format } = useI18n();
const customBlockDefinitions = inject(CUSTOM_BLOCK_DEFINITIONS_KEY, []);
const paletteBlocks = inject(PALETTE_BLOCKS_KEY, undefined);
const countdownProvider = inject<CountdownProvider | null>(
  COUNTDOWN_PROVIDER_KEY,
  null,
);
const blockDefaults = inject(BLOCK_DEFAULTS_KEY, undefined);
const editor = inject(EDITOR_KEY, null);
const scrollToBlock = useScrollToBlock();

const caps = inject(CAPABILITIES_KEY, {});

// Availability only — deliberately NOT `count > 0`. Gating on the loaded count
// meant the entry appeared only once the consumer's `list()` resolved, so a slow
// endpoint shifted the rail mid-session and an empty library hid the feature
// entirely. The list is now fetched when the browser opens instead.
const showSavedBlocksSection = computed(
  () => caps.savedBlocks?.isAvailable.value === true,
);

const isExpanded = ref(false);
const isDragging = ref(false);
const railEl = ref<HTMLElement | null>(null);

// Sortable's default is 0, and the `fallbackTolerance &&` guard treats 0 as
// "no threshold", so any pointer movement starts a force-fallback drag. The
// palette button is also the click-to-insert control, and a drag that jitters
// onto the canvas then clicks it inserts a second block (#817). 3–5px is
// Sortable's own range for clickable items. 4 matches the e2e nudge in
// `pointerDriveFromPalette` (`startX + 4`): Sortable starts the drag when
// movement is not strictly below this value, so that nudge still counts.
const PALETTE_DRAG_TOLERANCE_PX = 4;

// `start` means a drag actually began. A stationary click emits `choose` +
// `unchoose` and never `start`, so this must not key off `isDragging` — that
// flag flips at pointerdown. Cleared on a macrotask after `end`: `end` runs
// inside mouseup, and the click is dispatched later in that same turn, after
// microtasks. `nextTick` / `queueMicrotask` would drop the flag first and the
// duplicate would land. `unchoose` fires before `end` on a completed drag, so
// clearing there has the same hole.
let suppressPaletteClick = false;
let suppressPaletteClickTimer = 0;

onScopeDispose(() => {
  window.clearTimeout(suppressPaletteClickTimer);
});

// `:focus-visible`, never `:focus`: a mouse click leaves the clicked palette
// button focused, so a plain `:focus` test would pin the rail open from the
// first click-to-insert onward — the very symptom this rail already had for
// another reason (#568). Keyboard focus does keep it open, because collapsing
// hides the label of the entry the user has focused.
function hasKeyboardFocusInRail(): boolean {
  try {
    return railEl.value?.querySelector(":focus-visible") != null;
  } catch {
    // Firefox <85 / Safari <15.4 — reachable on the `shadowDom: false` tier,
    // whose browser floor predates the selector — throw on it. Reading that
    // as "no keyboard focus" keeps the collapse working there.
    return false;
  }
}

function handleSidebarLeave(): void {
  // Don't collapse while a Sortable drag is in progress. If the sidebar
  // shrinks (200px → 48px) DURING the drag's threshold-to-dragStarted
  // window, `dragEl.getBoundingClientRect()` returns a mid-transition
  // rect when Sortable's `_appendGhost` runs — the fallback ghost gets
  // stamped with that wrong rect and ends up visibly offset from the
  // cursor for the rest of the drag. Cleared on drag-end.
  if (isDragging.value) return;
  if (hasKeyboardFocusInRail()) return;
  isExpanded.value = false;
}

function handleDragChoose(): void {
  // `choose` fires synchronously inside Sortable's `_onTapStart` at
  // pointerdown, BEFORE any pointermove or mouseleave. `start` would be
  // too late — it fires only after the threshold-move dispatches
  // `_dragStarted`, by which time mouseleave may already have flipped
  // `isExpanded` and the sidebar may be mid-collapse.
  isDragging.value = true;
}

function handleDragUnchoose(): void {
  // `end` is not the counterpart of `choose` — Sortable gates it on
  // `Sortable.active`, which only `_dragStarted` sets, so a click on a palette
  // entry emits `choose` + `unchoose` and no `end` at all. Clearing the guard
  // only in `handleDragEnd` therefore latches it true on the first click and
  // `handleSidebarLeave` bails forever after: the rail stays expanded until
  // some later drag happens to complete (#568). `unchoose` fires on every
  // release, at drop time — long after `_appendGhost` captured its rect — so
  // it cannot re-open the race `handleDragChoose` guards.
  isDragging.value = false;
}

function handleDragStart(): void {
  // Click suppression only. The rail-width guard stays on `choose`: `start`
  // is after `_dragStarted`, which is too late to stop the collapse race.
  suppressPaletteClick = true;
  window.clearTimeout(suppressPaletteClickTimer);
}

function handleRailFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget;
  if (next instanceof Node && railEl.value?.contains(next)) return;
  // Inserting selects the new block and moves focus off the palette button.
  // The pointer is often still on the rail. Collapsing here shrinks the
  // label strip out from under it, and the next press opens the rail
  // instead of inserting (#818).
  if (railEl.value?.matches(":hover")) return;
  isExpanded.value = false;
}

function clearFallbackClickSwallow(): void {
  // A fallback drag sets Sortable's ignoreNextClick. Sortable clears it by
  // swallowing the next click. A slip that stays on the palette cancels
  // mouseup, so that click is never dispatched and the author's next press
  // is the one swallowed. This click is aimed at the document, not a palette
  // button, so it spends the swallow without inserting. The button's own
  // click stays suppressed until the macrotask in handleDragEnd.
  railEl.value?.ownerDocument.dispatchEvent(
    new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      composed: true,
    }),
  );
}

function handleDragEnd(): void {
  isDragging.value = false;
  // A canvas drop ends outside the rail, and `mouseleave` never fires for
  // that path: `handleSidebarLeave` bailed while `isDragging` was true.
  // Collapse only then. A press that slipped into a fallback drag and
  // released still on the palette must leave the rail open (#818), including
  // when focusout already collapsed it earlier in this same pointerup.
  // `:hover` matches the rail while the pointer is over a button inside it.
  // The fallback ghost has `pointer-events: none`, so it does not take the hit.
  if (railEl.value?.matches(":hover")) {
    isExpanded.value = true;
    clearFallbackClickSwallow();
  } else {
    isExpanded.value = false;
  }
  window.clearTimeout(suppressPaletteClickTimer);
  suppressPaletteClickTimer = window.setTimeout(() => {
    suppressPaletteClick = false;
  }, 0);
}

const builtInBlockTypeOrder: string[] = [
  "section",
  HERO_PALETTE_TYPE,
  "image",
  "title",
  "paragraph",
  "button",
  "divider",
  "video",
  "social",
  "menu",
  "table",
  "spacer",
  "html",
];

const builtInBlockTypes = computed<BlockTypeItem[]>(() => {
  const available = countdownProvider
    ? [...builtInBlockTypeOrder, "countdown"]
    : builtInBlockTypeOrder;
  const types: BlockTypeItem[] = available.map((type) => ({
    type,
    label: getBlockTypeLabel(type, t),
  }));

  return types;
});

const customBlockItems = computed<BlockTypeItem[]>(() => {
  return customBlockDefinitions.map((def) => ({
    type: `custom:${def.type}`,
    label: def.name,
    isCustom: true,
    icon: def.icon,
  }));
});

const candidateBlockTypes = computed<BlockTypeItem[]>(() => [
  ...builtInBlockTypes.value,
  ...customBlockItems.value,
]);

// Apply the consumer's `paletteBlocks` allowlist + order when provided; otherwise show
// the full default palette. Filtering only affects the palette — the block
// registry stays complete, so existing content using a hidden type still renders.
const resolvedPalette = computed(() =>
  resolvePaletteBlocks(candidateBlockTypes.value, paletteBlocks),
);

const blockTypes = computed<BlockTypeItem[]>(() => resolvedPalette.value.items);

// Warn once per unknown `paletteBlocks` entry (a typo, an unregistered custom block, or
// `countdown` without an insertable provider). Done in a watcher rather than inside the
// computed so recomputes don't repeat the warning.
const warnedPaletteEntries = new Set<string>();
watch(
  () => resolvedPalette.value.unknown,
  (unknown) => {
    for (const entry of unknown) {
      if (warnedPaletteEntries.has(entry)) continue;
      warnedPaletteEntries.add(entry);
      logger.warn(
        `config.paletteBlocks: "${entry}" is not a built-in or registered custom block ` +
          `(use the "custom:" prefix for custom blocks) — skipping it in the palette.`,
      );
    }
  },
  { immediate: true },
);

function createBlockFromItem(item: BlockTypeItem): Block {
  if (item.isCustom) {
    const customType = item.type.replace("custom:", "");
    const definition = customBlockDefinitions.find(
      (d) => d.type === customType,
    );
    if (definition) {
      return createCustomBlock(definition);
    }
  }

  // A shortcut, not a block type: a hero-mode section with starter content.
  if (item.type === HERO_PALETTE_TYPE) {
    return createHeroSection(blockDefaults?.value, t.blockDefaults.paragraph);
  }

  // `.value` at insert time, never destructured at setup: the recipient-facing
  // half of these defaults tracks the template's own content language, which
  // the author can change while the palette is mounted.
  return createBlock(item.type as BlockType, blockDefaults?.value);
}

function insertBlockFromItem(item: BlockTypeItem): void {
  if (!editor) return;
  const block = createBlockFromItem(item);
  // Land below the selection, not at the end: on a template taller than the
  // viewport an appended block is below the fold, and the canvas does not
  // follow on its own, so the click reads as a no-op (issue #568).
  // Selecting is not visible by itself, and the append fallback still lands
  // off-screen — the canvas has to follow either way.
  if (insertBlockAtSelection(editor, block)) scrollToBlock(block.id);
}

function handlePaletteClick(item: BlockTypeItem): void {
  // The drag element is this button. Sortable moves it into the canvas drop
  // slot and clears `ignoreNextClick` inside `_onDragOver` once the pointer
  // enters that list, so the click after mouseup still reaches this handler
  // and inserts a second block (#817).
  if (suppressPaletteClick) return;
  insertBlockFromItem(item);
}

function handlePaletteKeydown(event: KeyboardEvent, item: BlockTypeItem): void {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    insertBlockFromItem(item);
  }
}
</script>

<template>
  <!-- `box-border` keeps the border inside the 48px the canvas body leaves
       for the collapsed rail (`left-12`). -->
  <aside
    ref="railEl"
    :aria-label="t.sidebarNav.palette"
    class="tpl-sidebar-rail tpl:absolute tpl:top-14 tpl:bottom-0 tpl:left-0 tpl:z-40 tpl:box-border tpl:flex tpl:flex-col tpl:overflow-hidden"
    :style="{
      width: isExpanded ? '200px' : '48px',
      backgroundColor: 'var(--tpl-bg-elevated)',
      borderRight: '1px solid var(--tpl-border)',
      boxShadow: isExpanded ? 'var(--tpl-shadow-lg)' : 'none',
      transition:
        'width 200ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 200ms cubic-bezier(0.16, 1, 0.3, 1)',
    }"
    @mouseenter="isExpanded = true"
    @mouseleave="handleSidebarLeave"
    @focusin="isExpanded = true"
    @focusout="handleRailFocusOut"
  >
    <!-- Saved blocks browser trigger. Needs an available provider. -->
    <div
      v-if="showSavedBlocksSection"
      class="tpl:border-b tpl:px-1 tpl:pb-1 tpl:border-[var(--tpl-border)]"
    >
      <button
        type="button"
        :aria-label="t.sidebarNav.browseSavedBlocks"
        class="tpl:flex tpl:h-10 tpl:w-full tpl:cursor-pointer tpl:items-center tpl:gap-3 tpl:rounded-[var(--tpl-radius-sm)] tpl:border-none tpl:bg-transparent tpl:px-3 tpl:text-[var(--tpl-text-muted)] tpl:transition-all tpl:duration-[120ms] tpl:hover:bg-[var(--tpl-primary-subtle)] tpl:hover:text-[var(--tpl-primary)]"
        :style="{
          justifyContent: isExpanded ? 'flex-start' : 'center',
        }"
        @pointerenter="savedBlocksBrowserChunk.prefetch()"
        @focus="savedBlocksBrowserChunk.prefetch()"
        @click="caps.savedBlocks?.openBrowser()"
      >
        <Package :size="20" :stroke-width="1.5" class="tpl:shrink-0" />
        <!-- No `flex-1`: the rail inherits `text-align: center`, so a label
             stretched to fill the row centres its glyphs and sits visibly
             further right than the palette labels below it. Shrink-to-fit
             matches them exactly. -->
        <span
          v-if="isExpanded"
          class="tpl:truncate tpl:text-sm tpl:font-medium"
        >
          {{ t.savedBlocks.title }}
        </span>
      </button>
    </div>
    <!-- The palette is the rail's scroll region: `flex-1` makes it fill the
         height left by the (optional) modules trigger, `min-h-0` lets it
         shrink below its content so `overflow-y-auto` engages. Without this
         the rail's `overflow-hidden` clips items below the fold on short
         viewports with no way to reach them (#231). -->
    <VueDraggable
      :model-value="blockTypes"
      :group="{ name: 'blocks', pull: 'clone', put: false }"
      :clone="createBlockFromItem"
      :sort="false"
      :animation="150"
      :force-fallback="true"
      :fallback-tolerance="PALETTE_DRAG_TOLERANCE_PX"
      class="tpl:flex tpl:min-h-0 tpl:flex-1 tpl:flex-col tpl:gap-0.5 tpl:overflow-y-auto tpl:p-1"
      @choose="handleDragChoose"
      @start="handleDragStart"
      @unchoose="handleDragUnchoose"
      @end="handleDragEnd"
    >
      <button
        v-for="blockType in blockTypes"
        :key="blockType.type"
        type="button"
        :data-palette-type="blockType.type"
        :data-drag-type="paletteDragType(blockType.type)"
        :aria-label="
          format(t.sidebarNav.insertBlock, { block: blockType.label })
        "
        class="tpl:flex tpl:h-10 tpl:w-full tpl:shrink-0 tpl:cursor-grab tpl:items-center tpl:gap-3 tpl:rounded-[var(--tpl-radius-sm)] tpl:border-none tpl:bg-transparent tpl:px-3 tpl:text-[var(--tpl-text-muted)] tpl:transition-all tpl:duration-[120ms] tpl:ease-[cubic-bezier(0.16,1,0.3,1)] tpl:hover:bg-[var(--tpl-primary-subtle)] tpl:hover:text-[var(--tpl-primary)] tpl:active:cursor-grabbing"
        :style="{
          justifyContent: isExpanded ? 'flex-start' : 'center',
        }"
        @click="handlePaletteClick(blockType)"
        @keydown="handlePaletteKeydown($event, blockType)"
      >
        <div
          class="tpl:flex tpl:shrink-0 tpl:items-center tpl:justify-center tpl:transition-transform tpl:duration-[120ms] tpl:ease-[cubic-bezier(0.16,1,0.3,1)] tpl:hover:scale-105"
        >
          <component
            :is="blockTypeIcons[blockType.type]"
            v-if="blockTypeIcons[blockType.type]"
            :size="20"
            :stroke-width="1.5"
          />
          <CustomBlockIcon
            v-else-if="blockType.isCustom"
            :icon="blockType.icon"
            :size="20"
          />
        </div>
        <span
          v-if="isExpanded"
          class="tpl:truncate tpl:text-sm tpl:font-medium"
        >
          {{ blockType.label }}
        </span>
      </button>
    </VueDraggable>
  </aside>
</template>
