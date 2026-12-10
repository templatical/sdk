<script setup lang="ts">
/**
 * The frame a lazily loaded dialog shows while its chunk downloads: the same
 * backdrop, and a panel at the real dialog's width, so the click that opened
 * it gets an answer and Escape or a backdrop click still closes it.
 *
 * The real dialog replaces it without replaying its scale-in: the wrapper
 * provides `MODAL_SETTLED_KEY` once this shell has shown, and `TplModal`
 * then marks its backdrop `tpl-modal-settled`.
 */
import { ref, watch } from "vue";
import { useI18n } from "../../composables/useI18n";
import TplModal from "../TplModal.vue";
import LoadingRows from "./LoadingRows.vue";

withDefaults(
  defineProps<{
    visible: boolean;
    /** The real dialog's width classes, e.g. `tpl:w-full tpl:max-w-md`. */
    sizeClass: string;
    rows?: number;
  }>(),
  { rows: 4 },
);

const emit = defineEmits<{ (e: "close"): void }>();

// The frame has no control to focus, so `TplModal`'s focus trap focuses
// nothing and Escape (handled on the backdrop) would never reach it. The
// panel takes focus itself; the trap still restores it on close.
// With nothing tabbable inside, the trap lets Tab through, so the frame
// keeps Tab and Shift+Tab itself or focus leaves the modal.
const panel = ref<HTMLElement | null>(null);
watch(panel, (el) => el?.focus({ preventScroll: true }));

const { t } = useI18n();
</script>

<template>
  <TplModal :visible="visible" @close="emit('close')">
    <div
      role="dialog"
      aria-modal="true"
      :aria-label="t.loading.status"
      ref="panel"
      data-testid="dialog-loading"
      tabindex="-1"
      @keydown.tab.prevent
      class="tpl-scale-in tpl:flex tpl:max-h-[90%] tpl:flex-col tpl:rounded-[var(--tpl-radius-lg)] tpl:outline-none"
      :class="sizeClass"
      style="
        background-color: var(--tpl-bg-elevated);
        box-shadow: var(--tpl-shadow-xl);
      "
    >
      <LoadingRows :rows="rows" />
    </div>
  </TplModal>
</template>
