<script setup lang="ts">
/**
 * Mount point for the test-email dialog used by the editor.
 *
 * The dialog downloads the first time it opens (`testEmailModalChunk`, also
 * prefetched by the header button on hover or focus). If it is not in memory
 * within `LOADING_SHELL_DELAY_MS`, a loading frame at the dialog's width shows
 * until it is. `Editor.vue` in turn lazy-loads *this* wrapper and renders it
 * only when a `TestEmailProvider` is configured, so a consumer without one
 * downloads none of it.
 *
 * Never static-import `TestEmailModal` into `Editor.vue`:
 * that collapses it into the main entry for every consumer, including those who
 * never configure a sender. Guarded by `tests/cdn-chunk-granularity.test.ts`.
 */
import { provide } from "vue";
import { useLazyDialog } from "../composables/useLazySurface";
import type { UseTestEmailFeatureReturn } from "../composables/useTestEmailFeature";
import { MODAL_SETTLED_KEY } from "../keys";
import { testEmailModalChunk } from "../lazyChunks";
import DialogLoading from "./loading/DialogLoading.vue";

const props = defineProps<{
  feature: UseTestEmailFeatureReturn;
}>();

const TestEmailModal = testEmailModalChunk.component;
const { showDialog, showShell, settled } = useLazyDialog(
  testEmailModalChunk,
  () => props.feature.isModalOpen.value,
);
provide(MODAL_SETTLED_KEY, settled);

function handleSend(recipient: string): void {
  void props.feature.send(recipient);
}
</script>

<template>
  <TestEmailModal
    v-if="showDialog"
    :visible="feature.isModalOpen.value"
    :allowed-recipients="feature.allowedRecipients.value"
    :default-recipient="feature.defaultRecipient.value"
    :is-sending="feature.isSending.value"
    :just-sent="feature.justSent.value"
    :error="feature.error.value"
    @send="handleSend"
    @close="feature.close()"
  />
  <DialogLoading
    v-else-if="showShell"
    visible
    size-class="tpl:w-full tpl:max-w-3xl"
    @close="feature.close()"
  />
</template>
