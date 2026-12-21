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
import { computed, nextTick, provide, ref, watch } from "vue";
import { MODAL_SETTLED_KEY } from "../../keys";
import { useI18n } from "../../composables/useI18n";
import TplModal from "../TplModal.vue";
import LoadingRows from "./LoadingRows.vue";

withDefaults(
  defineProps<{
    visible: boolean;
    /**
     * The real dialog's size as a definite width capped by the room, e.g.
     * `tpl:w-md tpl:max-w-full`. `TplModal`'s wrapper is shrink-to-fit and the
     * frame has no content to size it, so `w-full` would collapse it.
     */
    sizeClass: string;
    rows?: number;
  }>(),
  { rows: 4 },
);

const emit = defineEmits<{ (e: "close"): void }>();

// The wrapper's settled signal is for the dialog that replaces this frame.
// The frame itself always plays its scale-in, so it shadows the signal.
provide(
  MODAL_SETTLED_KEY,
  computed(() => false),
);

// The frame has no control to focus, so `TplModal`'s focus trap focuses
// nothing and Escape (handled on the backdrop) would never reach it. The
// panel takes focus itself, after the trap's post-flush activation has
// recorded the opener; focusing earlier makes the trap restore focus to this
// frame instead of the button that opened it.
const panel = ref<HTMLElement | null>(null);
watch(panel, (el) => {
  if (el) void nextTick(() => el.focus({ preventScroll: true }));
});

/**
 * Escape bubbles to the backdrop, which closes. Tab stays here: with nothing
 * tabbable inside, the trap lets it through and focus would leave the modal.
 * Every other key stops here, or the editor's document shortcuts would act on
 * the canvas behind the modal (Delete removing the selected block).
 */
function handleKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape") return;
  if (event.key === "Tab") event.preventDefault();
  event.stopPropagation();
}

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
      @keydown="handleKeydown"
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
