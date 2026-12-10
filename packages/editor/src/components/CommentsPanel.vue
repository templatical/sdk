<script setup lang="ts">
/**
 * Mount point for the comments sidebar, shared by both entry points.
 *
 * The sidebar downloads the first time it opens (`commentsSidebarChunk`, also
 * prefetched by the header button on hover or focus). Until it is in memory
 * the open panel shows `CommentsSidebarLoading`, so the space the properties
 * panel and canvas make for it is never blank. `Editor.vue` in turn lazy-loads
 * *this* wrapper and renders it only when a `CommentsProvider` and a `user`
 * are configured, so a consumer with neither downloads none of it — the
 * `TestEmailPanel` / `SavedBlocksPanels` shape.
 *
 * Never static-import `CommentsSidebar` into `Editor.vue`: that collapses the
 * whole panel into the main entry for every consumer. Guarded by
 * `tests/cdn-chunk-granularity.test.ts`.
 */
import type { UseCommentsFeatureReturn } from "../composables/useCommentsFeature";
import { useLazyPanel } from "../composables/useLazySurface";
import { commentsSidebarChunk } from "../lazyChunks";
import CommentsSidebarLoading from "./CommentsSidebarLoading.vue";

const props = defineProps<{
  feature: UseCommentsFeatureReturn;
}>();

const CommentsSidebar = commentsSidebarChunk.component;
const { showPanel, showShell, animate, onAfterEnter } = useLazyPanel(
  commentsSidebarChunk,
  () => props.feature.isOpen.value,
);
</script>

<template>
  <!-- The slide lives here, around the `v-if`: inside the sidebar it would
       mount already visible (no enter) and unmount with it (no leave). -->
  <Transition
    :css="animate"
    enter-active-class="tpl-panel-enter-active"
    leave-active-class="tpl-panel-leave-active"
    @after-enter="onAfterEnter"
  >
    <CommentsSidebar
      v-if="showPanel"
      :visible="feature.isOpen.value"
      :feature="feature"
      @close="feature.close()"
    />
    <CommentsSidebarLoading v-else-if="showShell" @close="feature.close()" />
  </Transition>
</template>
