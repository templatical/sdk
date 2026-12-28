<script setup lang="ts">
import { useI18n } from "../../composables/useI18n";
import type {
  TableBlock as TableBlockType,
  ViewportSize,
  TableSpanChange,
} from "@templatical/types";
import { Table } from "@lucide/vue";
import { computed, inject, nextTick, ref, watch } from "vue";
import {
  CAPABILITIES_KEY,
  EDITOR_KEY,
  FONTS_MANAGER_KEY,
  READ_ONLY_SURFACE_KEY,
  requireInject,
} from "../../keys";
import TableCell from "./TableCell.vue";
import {
  canMergeTableCell as canMergeNext,
  canSplitTableCell as canSplit,
  cellColSpan,
} from "@templatical/types/internal";
import { useLocaleEditable } from "../../composables/useLocaleEditable";
import { useLockedByOther } from "../../composables/useLockedByOther";

const props = defineProps<{
  block: TableBlockType;
  viewport: ViewportSize;
}>();

const { t } = useI18n();
const editor = requireInject(EDITOR_KEY, "TableBlock");
const fontsManager = requireInject(FONTS_MANAGER_KEY, "TableBlock");
const readOnly = inject(READ_ONLY_SURFACE_KEY, null);
const localeEditable = useLocaleEditable();
const caps = inject(CAPABILITIES_KEY, {});
const lockedByOther = useLockedByOther(() => props.block.id);

const hasRows = computed(() => props.block.rows.length > 0);

const tableStyle = computed((): Record<string, string> => {
  const style: Record<string, string> = {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: `${props.block.fontSize}px`,
    textAlign: props.block.textAlign,
    fontFamily: props.block.fontFamily
      ? fontsManager.resolveFontFamily(props.block.fontFamily)
      : "inherit",
  };
  // Unset color = inherit the canvas text color (the document `textColor`).
  if (props.block.color) {
    style.color = props.block.color;
  }
  return style;
});

const cellStyle = computed((): Record<string, string> => ({
  border: `${props.block.borderWidth}px solid ${props.block.borderColor}`,
  padding: `${props.block.cellPadding}px`,
  textAlign: props.block.textAlign,
}));

const headerCellStyle = computed((): Record<string, string> => ({
  ...cellStyle.value,
  fontWeight: "bold",
  backgroundColor: props.block.headerBackgroundColor || "transparent",
}));

const headerRow = computed(() =>
  props.block.hasHeaderRow && props.block.rows.length > 0
    ? props.block.rows[0]
    : null,
);

const dataRows = computed(() =>
  props.block.hasHeaderRow ? props.block.rows.slice(1) : props.block.rows,
);

/** The cell being edited: one TipTap editor per table at a time. */
const editingCell = ref<{ rowId: string; cellId: string } | null>(null);

// Read-only, another collaborator's lock or the cell's removal ends the edit.
// A click elsewhere ends it through the cell editor's click-outside handling.
watch(
  () => readOnly?.value || lockedByOther.value,
  (closed) => {
    if (closed) editingCell.value = null;
  },
);
watch(
  () => props.block.rows,
  (rows) => {
    const current = editingCell.value;
    if (
      current &&
      !rows.some(
        (row) =>
          row.id === current.rowId &&
          row.cells.some((cell) => cell.id === current.cellId),
      )
    ) {
      editingCell.value = null;
    }
  },
);

function isEditing(rowId: string, cellId: string): boolean {
  return (
    editingCell.value?.rowId === rowId && editingCell.value?.cellId === cellId
  );
}

/**
 * A click on a cell selects the table and edits that cell. The click still
 * reaches BlockWrapper, which keeps a link in the cell from navigating and
 * picks the table during a saved-blocks pick session, when no cell opens.
 * A table another collaborator holds opens no cell either.
 */
function activateCell(rowId: string, cellId: string): void {
  if (
    readOnly?.value ||
    lockedByOther.value ||
    caps.savedBlocks?.isPicking.value
  )
    return;
  editor.selectBlock(props.block.id);
  editingCell.value = { rowId, cellId };
}

const tableRef = ref<HTMLElement | null>(null);

/**
 * Tab / Shift+Tab: the next or previous cell, row by row. Past either end the
 * edit finishes and focus goes back to the cell, since the cell editor took
 * the key and the browser moves focus nowhere.
 */
function moveFrom(rowId: string, cellId: string, step: 1 | -1): void {
  const order = props.block.rows.flatMap((row) =>
    row.cells.map((cell) => ({ rowId: row.id, cellId: cell.id })),
  );
  const index = order.findIndex(
    (entry) => entry.rowId === rowId && entry.cellId === cellId,
  );
  const next = order[index + step];
  editingCell.value = next ?? null;
  if (next) return;
  void nextTick(() => {
    const cell = [
      ...(tableRef.value?.querySelectorAll<HTMLElement>("[data-cell-id]") ??
        []),
    ].find(
      (element) =>
        element.dataset.rowId === rowId && element.dataset.cellId === cellId,
    );
    cell?.focus();
  });
}

/**
 * Whether Merge or Split can apply to the cell: the active language is
 * enabled for authoring, the row allows it and no other session holds the
 * table's structure (a lock for one language still
 * lets this one edit text, but not the shared shape).
 */
function canChangeSpan(
  change: TableSpanChange,
  rowId: string,
  cellId: string,
): boolean {
  if (!localeEditable.value || editor.isBlockLocked?.(props.block.id, true))
    return false;
  return change === "merge"
    ? canMergeNext(props.block.rows, rowId, cellId)
    : canSplit(props.block.rows, rowId, cellId);
}

/**
 * Merge with the next cell or split, in every language at once: core keeps
 * each language's text. The cell keeps its id, so its edit stays open.
 */
function changeSpan(rowId: string, cellId: string, change: TableSpanChange) {
  if (readOnly?.value) return;
  editor.changeTableSpan?.(props.block.id, rowId, cellId, change);
}

function writeCell(rowId: string, cellId: string, content: string): void {
  if (readOnly?.value) return;
  const updatedRows = props.block.rows.map((row) => {
    if (row.id !== rowId) return row;
    return {
      ...row,
      cells: row.cells.map((cell) =>
        cell.id === cellId ? { ...cell, content } : cell,
      ),
    };
  });

  editor.updateBlock(props.block.id, { rows: updatedRows });
}
</script>

<template>
  <div v-if="hasRows || !readOnly" class="tpl:w-full">
    <table
      v-if="hasRows"
      ref="tableRef"
      :style="tableStyle"
      class="tpl-table-editable"
    >
      <thead v-if="headerRow">
        <tr>
          <TableCell
            v-for="cell in headerRow.cells"
            :key="cell.id"
            :data-cell-id="cell.id"
            :data-row-id="headerRow.id"
            header
            :content="cell.content ?? ''"
            :cell-style="headerCellStyle"
            :editing="isEditing(headerRow.id, cell.id)"
            :write="(html: string) => writeCell(headerRow!.id, cell.id, html)"
            :col-span="cellColSpan(cell)"
            :can-merge-next="canChangeSpan('merge', headerRow.id, cell.id)"
            :can-split="canChangeSpan('split', headerRow.id, cell.id)"
            @activate="activateCell(headerRow!.id, cell.id)"
            @done="editingCell = null"
            @move="(step: 1 | -1) => moveFrom(headerRow!.id, cell.id, step)"
            @merge-next="changeSpan(headerRow!.id, cell.id, 'merge')"
            @split="changeSpan(headerRow!.id, cell.id, 'split')"
          />
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in dataRows" :key="row.id">
          <TableCell
            v-for="cell in row.cells"
            :key="cell.id"
            :data-cell-id="cell.id"
            :data-row-id="row.id"
            :header="false"
            :content="cell.content ?? ''"
            :cell-style="cellStyle"
            :editing="isEditing(row.id, cell.id)"
            :write="(html: string) => writeCell(row.id, cell.id, html)"
            :col-span="cellColSpan(cell)"
            :can-merge-next="canChangeSpan('merge', row.id, cell.id)"
            :can-split="canChangeSpan('split', row.id, cell.id)"
            @activate="activateCell(row.id, cell.id)"
            @done="editingCell = null"
            @move="(step: 1 | -1) => moveFrom(row.id, cell.id, step)"
            @merge-next="changeSpan(row.id, cell.id, 'merge')"
            @split="changeSpan(row.id, cell.id, 'split')"
          />
        </tr>
      </tbody>
    </table>
    <div
      v-else
      class="tpl:flex tpl:items-center tpl:justify-center tpl:gap-2 tpl:rounded tpl:border tpl:border-dashed tpl:py-4 tpl:text-sm tpl:border-[var(--tpl-border)] tpl:text-[var(--tpl-text-dim)]"
    >
      <Table :size="16" />
      <span>{{ t.table.empty }}</span>
    </div>
  </div>
</template>
