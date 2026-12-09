<script setup lang="ts">
import SocialCustomIconImage from "./SocialCustomIconImage.vue";
import SocialIconSvg from "./SocialIconSvg.vue";
import { useI18n } from "../../composables/useI18n";
import type {
  CustomSocialIcon,
  SocialIcon,
  SocialIconsBlock as SocialIconsBlockType,
  ViewportSize,
} from "@templatical/types";
import { Share2 } from "@lucide/vue";
import { computed } from "vue";
import { usePreviewSurface } from "../../composables/usePreviewSurface";
import { isEmittedSocialIcon } from "../../utils/emptyInEmail";

const props = defineProps<{
  block: SocialIconsBlockType;
  viewport: ViewportSize;
}>();

const { t } = useI18n();

const containerStyle = computed(() => ({
  display: "flex",
  flexWrap: "wrap" as const,
  gap: `${props.block.spacing}px`,
  justifyContent:
    props.block.align === "left"
      ? "flex-start"
      : props.block.align === "right"
        ? "flex-end"
        : "center",
}));

// A preview draws the icons the email emits: the renderer drops a custom icon
// with no image URL, and the whole block once none are left. Editing keeps the
// missing-image box so the icon stays reachable.
const isPreview = usePreviewSurface();
const shownIcons = computed(() =>
  isPreview.value
    ? props.block.icons.filter(isEmittedSocialIcon)
    : props.block.icons,
);
const hasIcons = computed(() => shownIcons.value.length > 0);

function isCustomIcon(icon: SocialIcon): icon is CustomSocialIcon {
  return icon.platform === "custom";
}
</script>

<template>
  <div v-if="hasIcons || !isPreview" class="tpl:w-full">
    <div v-if="hasIcons" :style="containerStyle">
      <a
        v-for="icon in shownIcons"
        :key="icon.id"
        :href="icon.url || '#'"
        class="tpl:cursor-default"
        @click.prevent
      >
        <SocialCustomIconImage
          v-if="isCustomIcon(icon)"
          :icon="icon"
          :icon-size="block.iconSize"
        />
        <SocialIconSvg
          v-else
          :platform="icon.platform"
          :icon-style="block.iconStyle"
          :icon-tone="block.iconTone"
          :icon-size="block.iconSize"
        />
      </a>
    </div>
    <div
      v-else
      class="tpl:flex tpl:items-center tpl:justify-center tpl:gap-2 tpl:rounded tpl:border tpl:border-dashed tpl:py-4 tpl:text-sm tpl:border-[var(--tpl-border)] tpl:text-[var(--tpl-text-dim)]"
    >
      <Share2 :size="16" />
      <span>{{ t.social.addIcons }}</span>
    </div>
  </div>
</template>
