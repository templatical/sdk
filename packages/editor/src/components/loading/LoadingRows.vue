<script setup lang="ts">
/**
 * Skeleton rows shown while a lazily loaded surface downloads. It is the
 * loading state's only announced element: `role="status"` + `aria-busy`, named
 * by `loading.status`; the bars are decorative.
 *
 * Statically imported by every shell, so it stays small and depends on
 * nothing but the editor's i18n.
 */
import { useI18n } from "../../composables/useI18n";

withDefaults(defineProps<{ rows?: number }>(), { rows: 4 });

const { t } = useI18n();

/** Bar widths cycle so the rows read as text, not as a progress bar. */
const WIDTHS = ["tpl:w-3/4", "tpl:w-1/2", "tpl:w-5/6", "tpl:w-2/3"];
</script>

<template>
  <div
    data-testid="lazy-loading"
    role="status"
    aria-busy="true"
    :aria-label="t.loading.status"
    class="tpl-pulse tpl:flex tpl:flex-col tpl:gap-3 tpl:p-4"
  >
    <div
      v-for="n in rows"
      :key="n"
      aria-hidden="true"
      class="tpl:flex tpl:flex-col tpl:gap-2"
    >
      <div
        :class="[
          'tpl:h-3 tpl:rounded tpl:bg-[var(--tpl-bg-hover)]',
          WIDTHS[(n - 1) % WIDTHS.length],
        ]"
      />
      <div
        class="tpl:h-2.5 tpl:w-1/3 tpl:rounded tpl:bg-[var(--tpl-bg-hover)]"
      />
    </div>
  </div>
</template>
