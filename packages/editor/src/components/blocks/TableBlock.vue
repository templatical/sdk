<script setup lang="ts">
import { useI18n } from "../../composables/useI18n";
import type {
  TableBlock as TableBlockType,
  ViewportSize,
} from "@templatical/types";
import { Table } from "@lucide/vue";
import { computed, inject, type Directive } from "vue";
import {
  EDITOR_KEY,
  FONTS_MANAGER_KEY,
  READ_ONLY_SURFACE_KEY,
  requireInject,
} from "../../keys";

// Hydrate a contenteditable cell's text imperatively. v-text would re-apply
// on every prop update and overwrite the user's keystrokes mid-edit when
// external content lands (collab event, undo replay, autosave round-trip),
// so we skip the update while the cell is focused — DOM is the source of
// truth during edit, and the prop syncs back via @blur.
const vCellContent: Directive<HTMLElement, string> = {
  mounted(el, binding) {
    el.textContent = binding.value ?? "";
  },
  updated(el, binding) {
    if (binding.value === binding.oldValue) return;
    // Resolve the focused element from the cell's own root. In the default
    // shadow-DOM mount, `el.ownerDocument.activeElement` returns the shadow
    // host (never the inner <td>), so that guard never fires and the
    // directive overwrites the user's in-progress keystrokes. `getRootNode()`
    // returns the ShadowRoot in shadow mode and the Document in light mode —
    // both expose `activeElement` pointing at the truly-focused cell.
    const root = el.getRootNode() as Document | ShadowRoot;
    if (root.activeElement === el) return;
    el.textContent = binding.value ?? "";
  },
};

const props = defineProps<{
  block: TableBlockType;
  viewport: ViewportSize;
}>();

const { t } = useI18n();
const editor = requireInject(EDITOR_KEY, "TableBlock");
const fontsManager = requireInject(FONTS_MANAGER_KEY, "TableBlock");
const readOnly = inject(READ_ONLY_SURFACE_KEY, null);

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

function onCellClick(): void {
  if (readOnly?.value) return;
  editor.selectBlock(props.block.id);
}

function onCellBlur(rowId: string, cellId: string, event: FocusEvent): void {
  if (readOnly?.value) return;
  const target = event.target as HTMLElement;
  const content = target.innerText.trim();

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
    <table v-if="hasRows" :style="tableStyle" class="tpl-table-editable">
      <thead v-if="headerRow">
        <tr>
          <th
            v-for="cell in headerRow.cells"
            :key="cell.id"
            :style="headerCellStyle"
            :aria-label="t.table.cellPlaceholder"
            :contenteditable="readOnly ? 'false' : 'true'"
            :data-placeholder="t.table.cellPlaceholder"
            @blur="onCellBlur(headerRow!.id, cell.id, $event)"
            @keydown.enter.prevent="($event.target as HTMLElement).blur()"
            @click.stop="onCellClick"
            v-cell-content="cell.content"
          />
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in dataRows" :key="row.id">
          <td
            v-for="cell in row.cells"
            :key="cell.id"
            :style="cellStyle"
            :aria-label="t.table.cellPlaceholder"
            :contenteditable="readOnly ? 'false' : 'true'"
            :data-placeholder="t.table.cellPlaceholder"
            @blur="onCellBlur(row.id, cell.id, $event)"
            @keydown.enter.prevent="($event.target as HTMLElement).blur()"
            @click.stop="onCellClick"
            v-cell-content="cell.content"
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

<style scoped>
.tpl-table-editable :deep(th[contenteditable]),
.tpl-table-editable :deep(td[contenteditable]) {
  outline: none;
  cursor: text;
  /* base-size-relative (issue #209) — not `rem`, which couples to host html font-size */
  min-width: calc(2 * var(--tpl-base-size));
}

/* Editable cells only: a read-only surface shows an empty cell as the email does. */
.tpl-table-editable :deep(th[contenteditable="true"]:empty::before),
.tpl-table-editable :deep(td[contenteditable="true"]:empty::before) {
  content: attr(data-placeholder);
  color: var(--tpl-text-dim);
  pointer-events: none;
}

.tpl-table-editable :deep(th[contenteditable]:focus),
.tpl-table-editable :deep(td[contenteditable]:focus) {
  outline: 2px solid var(--tpl-primary);
  outline-offset: -2px;
  border-radius: 1px;
}
</style>
