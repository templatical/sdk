<script setup lang="ts">
import VideoPlayButton from "./VideoPlayButton.vue";
import { useI18n, useMergeTag } from "../../composables";
import type {
  VideoBlock as VideoBlockType,
  ViewportSize,
} from "@templatical/types";
import { getVideoThumbnail } from "../../utils/videoThumbnail";
import { isEmptyInEmail } from "../../utils/emptyInEmail";
import { usePreviewSurface } from "../../composables/usePreviewSurface";
import { useResolvedImageSrc } from "../../composables/useImageUrlResolver";
import { containsMergeTag } from "@templatical/types";
import MergeTagPreviewText from "../MergeTagPreviewText.vue";
import { Video } from "@lucide/vue";
import { computed } from "vue";

const props = defineProps<{
  block: VideoBlockType;
  viewport: ViewportSize;
}>();

const { t } = useI18n();
const { syntax } = useMergeTag();

const hasMergeTagUrl = computed(
  () =>
    containsMergeTag(props.block.url, syntax) ||
    containsMergeTag(props.block.thumbnailUrl, syntax),
);

// Display-only preview URLs (#415). Only the explicit, user-entered
// thumbnailUrl / placeholderUrl go through resolveImageUrl — an auto-derived
// provider thumbnail (getVideoThumbnail) is already a real URL. The canonical
// values stay on the block; the resolver only changes what the canvas shows.
const displayThumbnailUrl = useResolvedImageSrc(() =>
  hasMergeTagUrl.value ? undefined : props.block.thumbnailUrl || undefined,
);
const displayPlaceholderUrl = useResolvedImageSrc(() =>
  hasMergeTagUrl.value ? props.block.placeholderUrl : undefined,
);

const effectiveThumbnail = computed(() => {
  if (hasMergeTagUrl.value) return null;
  if (props.block.thumbnailUrl) return displayThumbnailUrl.value ?? null;
  return getVideoThumbnail(props.block.url);
});

// The email draws a video only from a thumbnail, so a preview drops one without:
// the empty state, and a merge-tag URL with no thumbnail, which the email skips.
const isPreview = usePreviewSurface();
const collapsed = computed(
  () => isPreview.value && isEmptyInEmail(props.block),
);

const containerStyle = computed(() => ({
  textAlign: props.block.align,
}));

const thumbnailStyle = computed(() => {
  const align = props.block.align;
  return {
    maxWidth: "100%",
    width: props.block.width === "full" ? "100%" : `${props.block.width}px`,
    // No object-fit: email clients don't support it, so a stored height has to
    // stretch here exactly as it will in the recipient's inbox.
    height: props.block.height ? `${props.block.height}px` : undefined,
    display: "block",
    marginLeft: align === "center" || align === "right" ? "auto" : undefined,
    marginRight: align === "center" ? "auto" : undefined,
  };
});

// The thumbnail styles sit on the wrapper (it also positions the play button),
// so the height has to reach the <img> itself as well — that is where MJML puts
// it, and the img would otherwise keep its intrinsic aspect ratio inside a
// wrapper the recipient's client won't have. Each img is `tpl:block` for the
// same reason: `mj-image` renders it `display: block`, and an inline image
// leaves a descender gap below it that the email doesn't have.
const thumbnailImageStyle = computed(() => ({
  height: props.block.height ? `${props.block.height}px` : undefined,
}));

const mergeTagValue = computed(() =>
  containsMergeTag(props.block.url, syntax)
    ? props.block.url
    : props.block.thumbnailUrl,
);
</script>

<template>
  <div v-if="!collapsed" class="tpl:w-full" :style="containerStyle">
    <!-- Placeholder with preview image provided -->
    <div
      v-if="hasMergeTagUrl && block.placeholderUrl"
      class="tpl:relative tpl:inline-block"
      :style="thumbnailStyle"
    >
      <img
        class="tpl:block tpl:w-full tpl:border-0"
        :src="displayPlaceholderUrl"
        :alt="block.alt"
        :style="thumbnailImageStyle"
      />
      <VideoPlayButton />
    </div>
    <!-- Placeholder visual (no preview image) -->
    <div
      v-else-if="hasMergeTagUrl"
      class="tpl:relative tpl:!flex tpl:box-border tpl:min-h-[150px] tpl:flex-col tpl:items-center tpl:justify-center tpl:gap-2 tpl:rounded tpl:border-2 tpl:border-dashed tpl:text-center tpl:bg-[var(--tpl-bg-elevated)]"
      style="
        border-color: color-mix(in srgb, var(--tpl-primary) 40%, transparent);
      "
      :style="thumbnailStyle"
    >
      <Video
        :size="36"
        :stroke-width="1.5"
        class="tpl:text-[var(--tpl-primary)]"
        style="opacity: 0.5"
      />
      <span
        class="tpl:max-w-full tpl:truncate tpl:px-3 tpl:text-xs tpl:font-medium tpl:text-[var(--tpl-primary)]"
        style="opacity: 0.7"
      >
        <MergeTagPreviewText :text="mergeTagValue" />
      </span>
    </div>
    <!-- Normal video thumbnail -->
    <template v-else-if="effectiveThumbnail">
      <a
        v-if="block.url"
        :href="block.url"
        target="_blank"
        rel="noopener noreferrer"
        class="tpl:group tpl:relative tpl:inline-block"
        :style="thumbnailStyle"
        @click.prevent
      >
        <img
          class="tpl:block tpl:w-full tpl:border-0"
          :src="effectiveThumbnail"
          :alt="block.alt"
          :style="thumbnailImageStyle"
        />
        <VideoPlayButton hover-effect />
      </a>
      <div v-else class="tpl:relative tpl:inline-block" :style="thumbnailStyle">
        <img
          class="tpl:block tpl:w-full tpl:border-0"
          :src="effectiveThumbnail"
          :alt="block.alt"
          :style="thumbnailImageStyle"
        />
        <VideoPlayButton />
      </div>
    </template>
    <!-- Empty state -->
    <div
      v-else
      class="tpl:flex tpl:box-border tpl:min-h-[150px] tpl:flex-col tpl:items-center tpl:justify-center tpl:gap-2 tpl:rounded tpl:border-2 tpl:border-dashed tpl:text-sm tpl:border-[var(--tpl-border-light)] tpl:bg-[var(--tpl-bg-hover)] tpl:text-[var(--tpl-text-dim)]"
    >
      <Video
        :size="40"
        :stroke-width="1.5"
        class="tpl:text-[var(--tpl-border-light)]"
      />
      <span>{{ t.video.addVideo }}</span>
    </div>
  </div>
</template>
