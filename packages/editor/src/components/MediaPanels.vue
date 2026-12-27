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
 * `media.onRequest` alone never mounts this.
 *
 * Never static-import `MediaLibraryModal` into `Editor.vue`: that collapses
 * the modal into the main entry for every consumer. Guarded by
 * `tests/editorMediaProvider.test.ts` and `tests/cdn-chunk-granularity.test.ts`.
 *
 * The editor compiles `@templatical/media-library` into this async chunk
 * (same Vue instance as the rest of the editor). Standalone `init()` /
 * `MediaLibraryModal` in a host Vue app still live on that package.
 */
import { nextTick, onScopeDispose, ref, watch } from "vue";
import type { MediaAsset, MediaProvider } from "@templatical/types";
import { useEditorRoot } from "../composables/useEditorRoot";
import {
  LOADING_SHELL_DELAY_MS,
  useLazyDialog,
} from "../composables/useLazySurface";
import type { UseMediaFeatureReturn } from "../composables/useMediaFeature";
import { mediaLibraryModalChunk } from "../lazyChunks";
import DialogLoading from "./loading/DialogLoading.vue";

const props = defineProps<{
  feature: UseMediaFeatureReturn;
  provider: MediaProvider;
  uiLocale?: string;
  uiTheme?: "light" | "dark";
  popoverTarget?: HTMLElement | null;
}>();

const MediaLibraryModal = mediaLibraryModalChunk.component;
const dialog = useLazyDialog(
  mediaLibraryModalChunk,
  () => props.feature.isModalOpen.value,
);

/** The modal has its strings and renders; reset on every close. */
const modalReady = ref(false);
/**
 * The frame showed for this open. The delay runs against `ready`, not the
 * chunk: a chunk prefetched on hover still leaves the locale download, and the
 * modal renders nothing until it lands. Once shown, the frame stays until the
 * modal renders, then fades out as the modal appears without its scale-in.
 */
const shellShown = ref(false);
let shellTimer: ReturnType<typeof setTimeout> | null = null;
function clearShellTimer(): void {
  if (shellTimer !== null) clearTimeout(shellTimer);
  shellTimer = null;
}
/**
 * The element that opened Browse. When the frame hands over to the modal, the
 * modal's focus trap can activate while the frame still holds focus and record
 * the frame as its restore target; the frame is gone by close, so focus would
 * drop to the page. Close puts it back here when that happened.
 */
const editorRoot = useEditorRoot();
let opener: HTMLElement | null = null;
function restoreOpener(): void {
  const el = opener;
  opener = null;
  void nextTick(() => {
    const active = editorRoot.activeElement as HTMLElement | null;
    // A shadow root reports null once focus leaves it; a document, `<body>`.
    const lost = !active || active.tagName === "BODY" || !active.isConnected;
    if (el?.isConnected && lost) el.focus({ preventScroll: true });
  });
}

watch(
  () => props.feature.isModalOpen.value,
  (open) => {
    clearShellTimer();
    if (open) {
      opener = editorRoot.activeElement as HTMLElement | null;
      shellTimer = setTimeout(() => {
        shellTimer = null;
        if (!modalReady.value) shellShown.value = true;
      }, LOADING_SHELL_DELAY_MS);
    } else {
      if (shellShown.value) restoreOpener();
      else opener = null;
      modalReady.value = false;
      shellShown.value = false;
    }
  },
  { immediate: true },
);
onScopeDispose(clearShellTimer);

function handleSelect(asset: MediaAsset): void {
  props.feature.select(asset);
}
</script>

<template>
  <DialogLoading
    v-if="feature.isModalOpen.value && shellShown"
    :visible="!modalReady"
    size-class="tpl:w-[900px] tpl:h-[650px] tpl:max-w-full"
    @close="feature.close()"
  />
  <MediaLibraryModal
    v-if="dialog.showDialog.value"
    :visible="feature.isModalOpen.value"
    :provider="provider"
    :accept="feature.accept.value"
    :popover-target="popoverTarget"
    :ui-locale="uiLocale"
    :ui-theme="uiTheme"
    :template-id="feature.templateId.value"
    :on-error="feature.onError"
    :skip-entrance="shellShown"
    @select="handleSelect"
    @close="feature.close()"
    @ready="modalReady = true"
  />
</template>
