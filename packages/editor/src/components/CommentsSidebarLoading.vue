<script setup lang="ts">
/**
 * The comments sidebar's frame while `CommentsSidebar` downloads: its header
 * and close button over skeleton rows. It slides into the gap the properties
 * panel and canvas open at once, so an open panel is never blank.
 * `useLazyPanel` decides when it shows.
 */
import { MessageCircle, X } from "@lucide/vue";
import { useI18n } from "../composables/useI18n";
import LoadingRows from "./loading/LoadingRows.vue";

const emit = defineEmits<{ (e: "close"): void }>();

const { t } = useI18n();
</script>

<template>
  <div
    role="complementary"
    :aria-label="t.comments.title"
    data-testid="comments-sidebar-loading"
    class="tpl-comments-sidebar tpl:absolute tpl:top-14 tpl:right-0 tpl:bottom-0 tpl:flex tpl:w-[360px] tpl:flex-col tpl:border-l tpl:border-[var(--tpl-border)] tpl:bg-[var(--tpl-bg-elevated)]"
  >
    <div
      class="tpl:flex tpl:items-center tpl:justify-between tpl:border-b tpl:border-[var(--tpl-border)] tpl:px-4 tpl:py-3"
    >
      <div
        class="tpl:flex tpl:items-center tpl:gap-1.5 tpl:text-sm tpl:font-medium tpl:text-[var(--tpl-text)]"
      >
        <MessageCircle :size="13" :stroke-width="2" />
        <span>{{ t.comments.title }}</span>
      </div>
      <button
        type="button"
        class="tpl:rounded-md tpl:p-0.5 tpl:transition-colors tpl:text-[var(--tpl-text-muted)]"
        :aria-label="t.comments.close"
        @click="emit('close')"
      >
        <X :size="14" :stroke-width="2" />
      </button>
    </div>
    <LoadingRows />
  </div>
</template>
