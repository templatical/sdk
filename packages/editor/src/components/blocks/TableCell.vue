<script setup lang="ts">
import { computed, defineAsyncComponent, inject } from "vue";
import { useEditableTextBlock } from "../../composables/useEditableTextBlock";
import { useI18n } from "../../composables/useI18n";
import { vInlineFontFallbacks } from "../../utils/inlineFontFallbacks";
import {
  FONTS_MANAGER_KEY,
  READ_ONLY_SURFACE_KEY,
  requireInject,
} from "../../keys";

const props = defineProps<{
  content: string;
  header: boolean;
  cellStyle: Record<string, string>;
  editing: boolean;
  /** Stores the cell's HTML. */
  write: (html: string) => void;
  /** Columns the cell spans; 1 writes no `colspan`. */
  colSpan: number;
  canMergeNext: boolean;
  canSplit: boolean;
}>();

const emit = defineEmits<{
  (e: "activate"): void;
  (e: "done"): void;
  (e: "move", step: 1 | -1): void;
  (e: "merge-next"): void;
  (e: "split"): void;
}>();

const TableCellEditor = defineAsyncComponent(
  () => import("./TableCellEditor.vue"),
);

const { t } = useI18n();
const fontsManager = requireInject(FONTS_MANAGER_KEY, "TableCell");
const readOnly = inject(READ_ONLY_SURFACE_KEY, null);

// The same display pipeline a paragraph uses: merge-tag labels or samples,
// resolved previews and sanitizing.
const { blockRef, toolbarPosition, resolvedContent } = useEditableTextBlock(
  () => props.content,
);

const tag = computed(() => (props.header ? "th" : "td"));
const isEmpty = computed(() => resolvedContent.value === "");

function onKeydown(event: KeyboardEvent): void {
  if (props.editing || readOnly?.value) return;
  if (event.key === "Enter") {
    event.preventDefault();
    emit("activate");
  }
}
</script>

<template>
  <component
    :is="tag"
    ref="blockRef"
    :style="cellStyle"
    :colspan="colSpan > 1 ? colSpan : undefined"
    class="tpl-table-cell"
    :class="{
      'tpl-table-cell--editing': editing,
      'tpl-table-cell--empty': isEmpty && !editing && !readOnly,
    }"
    :tabindex="readOnly || editing ? undefined : 0"
    :aria-label="isEmpty ? t.table.cellPlaceholder : undefined"
    @click="emit('activate')"
    @keydown="onKeydown"
  >
    <TableCellEditor
      v-if="editing"
      :content="content"
      :toolbar-position="toolbarPosition"
      :write="write"
      :can-merge-next="canMergeNext"
      :can-split="canSplit"
      @done="emit('done')"
      @move="(step: 1 | -1) => emit('move', step)"
      @merge-next="emit('merge-next')"
      @split="emit('split')"
    />
    <!-- eslint-disable vue/no-v-html -->
    <span
      v-else
      v-inline-font-fallbacks="fontsManager.resolveFontFamily"
      class="tpl-text-content"
      :data-placeholder="t.table.cellPlaceholder"
      v-html="resolvedContent"
    />
    <!-- eslint-enable vue/no-v-html -->
  </component>
</template>

<style scoped>
.tpl-table-cell {
  cursor: text;
  /* base-size-relative (issue #209) — not `rem`, which couples to host html font-size */
  min-width: calc(2 * var(--tpl-base-size));
}

.tpl-table-cell--empty > span::before {
  content: attr(data-placeholder);
  color: var(--tpl-text-dim);
  pointer-events: none;
}

.tpl-table-cell:focus-visible,
.tpl-table-cell--editing {
  outline: 2px solid var(--tpl-primary);
  outline-offset: -2px;
  border-radius: 1px;
}
</style>
