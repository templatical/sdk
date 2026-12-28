<script setup lang="ts">
import { computed, inject, watch } from "vue";
import { useEditableTextBlock } from "../../composables/useEditableTextBlock";
import { useI18n } from "../../composables/useI18n";
import { tableCellEditorChunk } from "../../lazyChunks";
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

// Shared with the registry in `lazyChunks.ts`, so `loaded` is the chunk's own.
const TableCellEditor = tableCellEditorChunk.component;

const { t } = useI18n();
const fontsManager = requireInject(FONTS_MANAGER_KEY, "TableCell");
const readOnly = inject(READ_ONLY_SURFACE_KEY, null);

// The same display pipeline a paragraph uses: merge-tag labels or samples,
// resolved previews and sanitizing.
const { blockRef, toolbarPosition, resolvedContent } = useEditableTextBlock(
  () => props.content,
  tableCellEditorChunk,
);

// The cell keeps its text until the editor has downloaded, like title and
// paragraph: an editor rendered before its chunk lands would leave the cell
// blank.
const showEditor = computed(
  () => props.editing && tableCellEditorChunk.loaded.value,
);
const editorLoading = computed(
  () => props.editing && !tableCellEditorChunk.loaded.value,
);
watch(
  () => props.editing,
  (editing) => {
    if (editing) tableCellEditorChunk.prefetch();
  },
  { immediate: true },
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
      v-if="showEditor"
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
      :aria-busy="editorLoading || undefined"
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
