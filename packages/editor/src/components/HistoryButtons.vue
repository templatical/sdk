<script setup lang="ts">
import { Redo2, Undo2 } from "@lucide/vue";
import { inject } from "vue";
import { useI18n } from "../composables/useI18n";
import { HISTORY_KEY } from "../keys";

const { t } = useI18n();
const history = inject(HISTORY_KEY, null);

// `aria-disabled`, never `disabled`: undoing the last step turns the button off
// under the user's own focus, and a disabled button drops that focus to the
// page. The click always reaches the history, which does nothing when it has no
// step. With collaboration, text typed just before the click becomes a step
// only as the undo runs, while the button still reads as unavailable.
const buttonClass =
  "tpl-history-button tpl:flex tpl:cursor-pointer tpl:items-center tpl:justify-center tpl:rounded-[var(--tpl-radius-sm)] tpl:border-none tpl:bg-transparent tpl:p-2 tpl:text-[var(--tpl-text-muted)] tpl:transition-all tpl:focus-visible:outline-none tpl:focus-visible:shadow-[var(--tpl-ring)]";
</script>

<template>
  <div
    v-if="history"
    class="tpl-history-buttons tpl:flex tpl:shrink-0 tpl:items-center"
  >
    <button
      type="button"
      data-testid="history-undo"
      :class="buttonClass"
      :aria-label="t.history.undo"
      :title="t.history.undo"
      :aria-disabled="!history.canUndo.value"
      aria-keyshortcuts="Control+Z Meta+Z"
      @click="history.undo()"
    >
      <Undo2 :size="18" :stroke-width="1.5" />
    </button>
    <button
      type="button"
      data-testid="history-redo"
      :class="buttonClass"
      :aria-label="t.history.redo"
      :title="t.history.redo"
      :aria-disabled="!history.canRedo.value"
      aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
      @click="history.redo()"
    >
      <Redo2 :size="18" :stroke-width="1.5" />
    </button>
  </div>
</template>

<style scoped>
.tpl-history-button[aria-disabled="true"] {
  cursor: default;
  opacity: 0.4;
}

.tpl-history-button:not([aria-disabled="true"]):hover {
  background-color: var(--tpl-bg-hover);
}

.tpl-history-button:not([aria-disabled="true"]):active {
  transform: scale(0.92);
}

/* With every feature on, a compact header this narrow has no width to spare:
   the buttons would squeeze out the language menu and push the collaborators
   over the view controls. Undo and redo keep their shortcuts. The fraction
   covers a header that is a part of a pixel under 600px. */
@container tpl-header (max-width: 599.98px) {
  .tpl-header[data-compact="true"] .tpl-history-buttons {
    display: none;
  }
}
</style>
