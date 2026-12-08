<script setup lang="ts">
import type {
  SpacerBlock as SpacerBlockType,
  ViewportSize,
} from "@templatical/types";
import { computed } from "vue";
import { usePreviewSurface } from "../../composables/usePreviewSurface";

const props = defineProps<{
  block: SpacerBlockType;
  viewport: ViewportSize;
}>();

// The dashed guide and height label are edit-only: the email draws only the
// spacer's height, on every preview surface (test email, saved blocks too).
const isPreview = usePreviewSurface();

const spacerStyle = computed(() => ({
  height: `${props.block.height}px`,
  minHeight: `${props.block.height}px`,
  ...(isPreview.value ? {} : { borderColor: "var(--tpl-border)" }),
}));
</script>

<template>
  <div class="tpl:w-full">
    <div
      :style="spacerStyle"
      class="tpl:relative tpl:flex tpl:items-center tpl:justify-center"
      :class="{
        // The guide sits inside the spacer's height, which the email renders
        // exactly. `border-dashed` styles all four sides, so the side widths
        // are zeroed rather than left at the browser's `medium`.
        'tpl:box-border tpl:border-y tpl:border-x-0 tpl:border-dashed':
          !isPreview,
      }"
    >
      <span
        v-if="!isPreview"
        class="tpl:absolute tpl:rounded tpl:px-2 tpl:py-0.5 tpl:text-[10px] tpl:font-medium"
        style="
          background-color: var(--tpl-bg-hover);
          color: var(--tpl-text-dim);
        "
      >
        {{ block.height }}px
      </span>
    </div>
  </div>
</template>
