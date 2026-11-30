<script setup lang="ts">
/**
 * Floating bar for an active pick session: how many blocks are picked, plus
 * Save and Cancel.
 *
 * Positioned like `EditorFooter` — absolute inside `.tpl`, NOT inside the
 * canvas body, whose `overflow: auto` would clip it. The rail offsets are the
 * non-preview ones because a session can't be active in preview mode
 * (`useSavedBlocksFeature` cancels it if preview turns on).
 */
import { useI18n } from "../composables";
import { plural } from "@templatical/types";
import { inject } from "vue";
import { UI_LOCALE_KEY } from "../keys";
import {
  primaryBtnClass,
  secondaryBtnClass,
} from "../constants/styleConstants";
import { Bookmark, X } from "@lucide/vue";

const props = defineProps<{
  count: number;
}>();

const emit = defineEmits<{
  (e: "confirm"): void;
  (e: "cancel"): void;
}>();

const { t } = useI18n();
const uiLocale = inject(UI_LOCALE_KEY, undefined);

function handleConfirm(): void {
  if (props.count > 0) emit("confirm");
}
</script>

<template>
  <div
    data-testid="saved-blocks-pick-bar"
    class="tpl:absolute tpl:bottom-10 tpl:left-12 tpl:right-[320px] tpl:z-50 tpl:flex tpl:justify-center tpl:px-4"
    style="pointer-events: none"
  >
    <div
      role="toolbar"
      :aria-label="t.savedBlocks.pickToolbar"
      class="tpl-scale-in tpl:flex tpl:items-center tpl:gap-3 tpl:rounded-[var(--tpl-radius-lg)] tpl:border tpl:py-2 tpl:pl-4 tpl:pr-2 tpl:border-[var(--tpl-border)]"
      style="
        pointer-events: auto;
        background-color: var(--tpl-bg-elevated);
        box-shadow: var(--tpl-shadow-xl);
      "
    >
      <div class="tpl:flex tpl:flex-col">
        <span
          data-testid="saved-blocks-pick-count"
          class="tpl:text-sm tpl:font-medium tpl:text-[var(--tpl-text)]"
        >
          {{ plural(t.savedBlocks.pickCount, count, uiLocale ?? "en") }}
        </span>
        <span class="tpl:text-[10px] tpl:text-[var(--tpl-text-dim)]">
          {{ t.savedBlocks.pickHint }}
        </span>
      </div>

      <div class="tpl:flex tpl:items-center tpl:gap-1.5">
        <button
          type="button"
          data-testid="saved-blocks-pick-cancel"
          :class="secondaryBtnClass"
          @click="emit('cancel')"
        >
          <X :size="13" :stroke-width="2" />
          {{ t.savedBlocks.cancel }}
        </button>
        <button
          type="button"
          data-testid="saved-blocks-pick-confirm"
          :class="primaryBtnClass"
          :disabled="count === 0"
          @click="handleConfirm"
        >
          <Bookmark :size="13" :stroke-width="2" />
          {{ t.savedBlocks.save }}
        </button>
      </div>
    </div>
  </div>
</template>
