<script setup lang="ts">
/**
 * Mount point for the media library modal.
 *
 * The modal downloads the first time Browse opens it (`mediaLibraryModalChunk`,
 * also prefetched by a Browse button on hover or focus). If it is not on
 * screen within `LOADING_SHELL_DELAY_MS`, a loading frame at its size shows
 * until the modal emits `ready`: that covers its own second fetch, the
 * locale's strings, before which it renders nothing. `Editor.vue` in turn
 * lazy-loads *this* wrapper and renders it only when a `MediaProvider` is
 * configured, so a consumer without one downloads none of it. A callback-only
 * `onRequestMedia` never mounts this.
 *
 * Never static-import `MediaLibraryModal` into `Editor.vue`: that collapses
 * the modal into the main entry for every consumer. Guarded by
 * `tests/editorMediaProvider.test.ts` and `tests/cdn-chunk-granularity.test.ts`.
 *
 * The editor compiles `@templatical/media-library` into this async chunk
 * (same Vue instance as the rest of the editor). Standalone `init()` /
 * `MediaLibraryModal` in a host Vue app still live on that package.
 */
import { computed, ref, watch } from "vue";
import type { MediaAsset, MediaProvider } from "@templatical/types";
import { useLazyDialog } from "../composables/useLazySurface";
import type { UseMediaFeatureReturn } from "../composables/useMediaFeature";
import { mediaLibraryModalChunk } from "../lazyChunks";
import DialogLoading from "./loading/DialogLoading.vue";

const props = defineProps<{
  feature: UseMediaFeatureReturn;
  provider: MediaProvider;
  locale?: string;
  uiTheme?: string;
  popoverTarget?: HTMLElement | null;
}>();

const MediaLibraryModal = mediaLibraryModalChunk.component;
const dialog = useLazyDialog(
  mediaLibraryModalChunk,
  () => props.feature.isModalOpen.value,
);

/** The modal has its strings and renders; reset on every close. */
const modalReady = ref(false);
watch(
  () => props.feature.isModalOpen.value,
  (open) => {
    if (!open) modalReady.value = false;
  },
);

// Once the shell has shown, it stays until the modal renders, then fades out
// as the modal fades in.
const shellVisible = computed(
  () =>
    dialog.showShell.value ||
    (props.feature.isModalOpen.value &&
      dialog.settled.value &&
      !modalReady.value),
);

function handleSelect(asset: MediaAsset): void {
  props.feature.select(asset);
}
</script>

<template>
  <DialogLoading
    v-if="feature.isModalOpen.value && dialog.settled.value"
    :visible="shellVisible"
    size-class="tpl:w-[900px] tpl:h-[650px] tpl:max-w-full"
    @close="feature.close()"
  />
  <MediaLibraryModal
    v-if="dialog.showDialog.value"
    :visible="feature.isModalOpen.value"
    :provider="provider"
    :accept="feature.accept.value"
    :popover-target="popoverTarget"
    :locale="locale"
    :ui-theme="uiTheme"
    :template-id="feature.templateId.value"
    :on-error="feature.onError"
    @select="handleSelect"
    @close="feature.close()"
    @ready="modalReady = true"
  />
</template>
