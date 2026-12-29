<script setup lang="ts">
import { sanitizeHtml } from "../../utils/sanitizeHtml";
import CustomBlockIcon from "../CustomBlockIcon.vue";
import LoadingTrack from "../LoadingTrack.vue";
import { useI18n } from "../../composables";
import { useLockedByOther } from "../../composables/useLockedByOther";
import { useDataSourceFetch } from "@templatical/core";
import type {
  CustomBlock as CustomBlockType,
  ViewportSize,
} from "@templatical/types";
import { substituteTextMergeTagSamples } from "@templatical/types/internal";
import { useDebounceFn } from "@vueuse/core";
import { TriangleAlert, Puzzle } from "@lucide/vue";
import { computed, inject, onMounted, ref, watch } from "vue";
import {
  BLOCK_REGISTRY_KEY,
  MERGE_TAGS_KEY,
  NO_MERGE_TAGS,
  USE_MERGE_TAG_SAMPLES_KEY,
} from "../../keys";

const props = defineProps<{
  block: CustomBlockType;
  viewport: ViewportSize;
}>();

const emit = defineEmits<{
  (
    e: "fetchData",
    payload: {
      fieldValues: Record<string, unknown>;
      dataSourceFetched: boolean;
    },
  ): void;
}>();

const { t } = useI18n();

const blockRegistry = inject(BLOCK_REGISTRY_KEY, null);

const renderedHtml = ref("");
// Sanitize only the canvas sink; export keeps the template's own HTML/CSS.
const canvasHtml = computed(() => sanitizeHtml(renderedHtml.value));
const hasError = ref(false);

const definition = computed(() =>
  blockRegistry?.getDefinition(props.block.customType),
);

const hasDefinition = computed(() => !!definition.value);

const blockRef = computed(() => props.block);

const {
  isFetching,
  fetch: fetchData,
  needsFetch,
  hasDataSource,
} = useDataSourceFetch({
  definition,
  block: blockRef,
  onUpdate: (fieldValues, fetched) => {
    emit("fetchData", { fieldValues, dataSourceFetched: fetched });
  },
});

// Another collaborator's lock refuses the result, so don't start a fetch for
// it. One already running is still submitted: it is saved if the lock is gone
// by then, or refused with a notice naming the holder.
const lockedByOther = useLockedByOther(() => props.block.id);

const mergeTags = inject(MERGE_TAGS_KEY, NO_MERGE_TAGS);
const useSamples = inject(USE_MERGE_TAG_SAMPLES_KEY, null);

/**
 * The block handed to the renderer. In Sample mode its field values have their
 * tokens substituted, so the consumer's own template renders sample data.
 *
 * Top-level strings only: `fieldValues` is `Record<string, unknown>` of
 * consumer-defined shape, and recursing arbitrary nested data on every render
 * is not worth it. Non-string values pass through untouched.
 */
const blockForRender = computed<CustomBlockType>(() => {
  if (!useSamples?.value) return props.block;

  const fieldValues: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props.block.fieldValues)) {
    fieldValues[key] =
      typeof value === "string"
        ? substituteTextMergeTagSamples(value, mergeTags.value)
        : value;
  }
  return { ...props.block, fieldValues };
});

async function renderBlock(): Promise<void> {
  if (!blockRegistry) {
    return;
  }

  hasError.value = false;

  try {
    const html = await blockRegistry.renderCustomBlockForCanvas(
      blockForRender.value,
    );
    if (html.includes("Template render error:")) {
      hasError.value = true;
    }
    renderedHtml.value = html;
  } catch {
    hasError.value = true;
    renderedHtml.value = "";
  }
}

const debouncedRender = useDebounceFn(renderBlock, 150);

onMounted(() => {
  renderBlock();
});

watch(
  () => props.block.fieldValues,
  () => {
    debouncedRender();
  },
  { deep: true },
);

// The render is async and cached in `renderedHtml`, so flipping the mode has to
// re-run it — otherwise the preview keeps showing whichever view rendered first.
watch(
  () => useSamples?.value,
  () => {
    debouncedRender();
  },
);
</script>

<template>
  <div class="tpl:w-full">
    <div
      v-if="!hasDefinition"
      class="tpl:flex tpl:box-border tpl:min-h-[80px] tpl:flex-col tpl:items-center tpl:justify-center tpl:gap-2 tpl:rounded tpl:border tpl:border-dashed tpl:py-4 tpl:border-[var(--tpl-warning)] tpl:bg-[var(--tpl-warning-subtle)]"
    >
      <Puzzle :size="24" class="tpl:text-[var(--tpl-warning)]" />
      <span class="tpl:text-sm tpl:text-[var(--tpl-text-muted)]">
        {{ t.customBlocks.definitionNotFound }}
      </span>
    </div>

    <div
      v-else-if="hasError"
      class="tpl:flex tpl:box-border tpl:min-h-[80px] tpl:flex-col tpl:items-center tpl:justify-center tpl:gap-2 tpl:rounded tpl:border tpl:border-dashed tpl:py-4 tpl:border-[var(--tpl-danger)] tpl:bg-[var(--tpl-danger-subtle)]"
    >
      <TriangleAlert :size="24" class="tpl:text-[var(--tpl-danger)]" />
      <span class="tpl:text-sm tpl:text-[var(--tpl-text-muted)]">
        {{ t.customBlocks.renderError }}
      </span>
    </div>

    <div v-else class="tpl:relative">
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div v-html="canvasHtml" />

      <!-- Data source CTA overlay -->
      <div
        v-if="hasDataSource && needsFetch"
        class="tpl:absolute tpl:inset-0 tpl:flex tpl:flex-col tpl:items-center tpl:justify-center tpl:gap-3 tpl:rounded tpl:backdrop-blur-[2px]"
        style="
          background-color: color-mix(in srgb, var(--tpl-bg) 80%, transparent);
        "
      >
        <button
          v-if="!isFetching"
          type="button"
          :disabled="lockedByOther"
          class="tpl:flex tpl:cursor-pointer tpl:items-center tpl:gap-2 tpl:rounded-[var(--tpl-radius-sm)] tpl:border tpl:border-[var(--tpl-border)] tpl:px-4 tpl:py-2 tpl:text-sm tpl:font-semibold tpl:shadow-[var(--tpl-shadow)] tpl:transition-all tpl:hover:border-[var(--tpl-primary)] tpl:hover:shadow-[var(--tpl-shadow-md)] tpl:bg-[var(--tpl-primary-subtle)] tpl:text-[var(--tpl-primary-hover)] tpl:disabled:pointer-events-none tpl:disabled:opacity-60"
          @click.stop="fetchData"
        >
          <CustomBlockIcon
            v-if="definition?.icon"
            :icon="definition.icon"
            :size="16"
          />
          {{
            definition?.dataSource?.label ||
            t.customBlocks.dataSource.fetchButton
          }}
        </button>

        <LoadingTrack v-else class="tpl:w-48" />
      </div>
    </div>
  </div>
</template>
