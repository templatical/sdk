<script setup lang="ts">
/**
 * Mount point for the saved-blocks UI used by the editor.
 *
 * Everything here downloads only when needed and renders behind `v-if` on
 * its own state. The two dialogs come from `lazyChunks.ts`: the browser is
 * prefetched by the rail entry on hover or focus, the save dialog when a pick
 * session starts. A dialog not in memory within `LOADING_SHELL_DELAY_MS` shows
 * a loading frame at its width until it is. `Editor.vue` in turn lazy-loads
 * *this* wrapper and renders it only when a `SavedBlocksProvider` is
 * configured, so a consumer without one downloads none of it.
 *
 * The pick bar lives here rather than in `Editor.vue` so the editor shell needs
 * no knowledge of saved blocks, and the lazy-load guarantee covers the bar too.
 */
import { computed, defineAsyncComponent, provide, watch } from "vue";
import type { SavedBlock } from "@templatical/types";
import { useLazyDialog } from "../composables/useLazySurface";
import type { UseSavedBlocksFeatureReturn } from "../composables/useSavedBlocksFeature";
import { MODAL_SETTLED_KEY } from "../keys";
import { saveBlockDialogChunk, savedBlocksBrowserChunk } from "../lazyChunks";
import DialogLoading from "./loading/DialogLoading.vue";

const props = defineProps<{
  feature: UseSavedBlocksFeatureReturn;
}>();

const SavedBlocksPickBar = defineAsyncComponent(
  () => import("./SavedBlocksPickBar.vue"),
);
const SaveBlockDialog = saveBlockDialogChunk.component;
const SavedBlocksBrowserModal = savedBlocksBrowserChunk.component;

const saveDialog = useLazyDialog(
  saveBlockDialogChunk,
  () => props.feature.isSaveDialogOpen.value,
);
const browser = useLazyDialog(
  savedBlocksBrowserChunk,
  () => props.feature.isBrowserOpen.value,
);
// The two dialogs never open together, so one provide serves both.
provide(
  MODAL_SETTLED_KEY,
  computed(() => saveDialog.settled.value || browser.settled.value),
);

// A pick session ends in the save dialog: fetch it while the user picks.
watch(
  () => props.feature.isPicking.value,
  (picking) => {
    if (picking) saveBlockDialogChunk.prefetch();
  },
  { immediate: true },
);

function handleInsert(
  saved: SavedBlock,
  insertIndex: number | undefined,
): void {
  props.feature.insert(saved, insertIndex);
}
</script>

<template>
  <SavedBlocksPickBar
    v-if="feature.isPicking.value"
    :count="feature.pickedCount.value"
    @confirm="feature.confirmPicking()"
    @cancel="feature.cancelPicking()"
  />

  <SaveBlockDialog
    v-if="saveDialog.showDialog.value"
    :visible="feature.isSaveDialogOpen.value"
    :picked-ids="[...feature.pickedIds.value]"
    @close="feature.closeSaveDialog()"
    @saved="feature.refresh()"
  />
  <DialogLoading
    v-else-if="saveDialog.showShell.value"
    visible
    size-class="tpl:w-full tpl:max-w-2xl"
    @close="feature.closeSaveDialog()"
  />

  <SavedBlocksBrowserModal
    v-if="browser.showDialog.value"
    :visible="feature.isBrowserOpen.value"
    @close="feature.closeBrowser()"
    @insert="handleInsert"
  />
  <DialogLoading
    v-else-if="browser.showShell.value"
    visible
    size-class="tpl:w-[1000px] tpl:max-w-full tpl:h-[480px]"
    @close="feature.closeBrowser()"
  />
</template>
