<script setup lang="ts">
import MediaFileIcon from "./MediaFileIcon.vue";
import { useI18n } from "../../composables/useI18n";
import { UI_LOCALE_KEY } from "../../keys";
import { formatAbsoluteDate } from "../../utils/formatAbsoluteDate";
import { formatFileSize } from "../../utils/formatFileSize";
import { useMediaCategories } from "../../composables/useMediaCategories";
import type { MediaAsset, MediaCategory } from "@templatical/types";
import { useIntersectionObserver } from "@vueuse/core";
import { Check, File, LoaderCircle, Pencil, RefreshCw } from "@lucide/vue";
import { inject, ref, watch } from "vue";

const props = defineProps<{
  items: MediaAsset[];
  selectedIds: Set<string>;
  isLoading: boolean;
  hasMore: boolean;
  accept?: MediaCategory[];
  layout?: "grid" | "list";
  searchQuery?: string;
  canUpdate?: boolean;
  canReplace?: boolean;
}>();

const emit = defineEmits<{
  (e: "select", item: MediaAsset): void;
  (e: "toggle", id: string): void;
  (e: "loadMore"): void;
  (e: "edit", item: MediaAsset): void;
  (e: "replace", item: MediaAsset): void;
  (e: "confirm", item: MediaAsset): void;
}>();

const { isAcceptedMimeType, isImageMimeType } = useMediaCategories();

function mimeOf(item: MediaAsset): string {
  return item.mimeType ?? "";
}

function thumbOf(item: MediaAsset): string {
  return item.thumbnailUrl ?? item.url;
}

function isSelectable(item: MediaAsset): boolean {
  if (!props.accept || props.accept.length === 0) {
    return true;
  }

  return isAcceptedMimeType(mimeOf(item), props.accept);
}

function showEdit(item: MediaAsset): boolean {
  return props.canUpdate === true && item.canUpdate !== false;
}

function showReplace(item: MediaAsset): boolean {
  return props.canReplace === true && item.canUpdate !== false;
}

function handleItemClick(item: MediaAsset, event: MouseEvent): void {
  if (event.metaKey || event.ctrlKey) {
    emit("toggle", item.id);
    return;
  }
  emit("select", item);
}

function handleItemDblClick(item: MediaAsset): void {
  if (isSelectable(item)) {
    emit("confirm", item);
  }
}

function handleItemKeydown(item: MediaAsset, event: KeyboardEvent): void {
  if (event.key !== "Enter" && event.key !== " ") {
    return;
  }
  // Edit and replace sit inside the row. Enter or Space on those buttons
  // is their own activation; handling it here would select the row instead.
  if (event.target !== event.currentTarget) {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
  emit("select", item);
}

function isSelected(item: MediaAsset): boolean {
  return props.selectedIds.has(item.id);
}

function actionChromeClass(item: MediaAsset): string {
  return isSelected(item)
    ? "tpl:opacity-100"
    : "tpl:opacity-0 tpl:group-hover:opacity-100 tpl:group-focus-within:opacity-100";
}

const { t } = useI18n();
const uiLocale = inject(UI_LOCALE_KEY, null);

const sentinelRef = ref<HTMLElement | null>(null);

// A short page leaves the sentinel on screen. The observer notifies on
// intersection changes only, so the next page would never start once a
// request that began while it was visible finishes. Pausing disconnects
// it for the request. Resuming creates a new observer, which reports the
// sentinel again when it is still visible, so resume only after a page
// result: a new items array (an empty page is still a new array) or a new
// hasMore. A request that ends with no result (a failed page) resumes too,
// but ignores the sentinel until it has left the viewport: scrolling away
// and back retries, and a failing endpoint isn't asked again in a loop.
let waitForSentinelToLeave = false;
const { pause, resume } = useIntersectionObserver(
  sentinelRef,
  (entries) => {
    let requested = false;
    for (const { isIntersecting } of entries) {
      if (!isIntersecting) {
        waitForSentinelToLeave = false;
        continue;
      }
      if (
        !requested &&
        !waitForSentinelToLeave &&
        props.hasMore &&
        !props.isLoading
      ) {
        requested = true;
        emit("loadMore");
      }
    }
  },
  { threshold: 0.1 },
);

watch(
  [() => props.isLoading, () => props.items, () => props.hasMore],
  ([loading, items, hasMore], previous) => {
    if (loading) {
      pause();
      return;
    }
    const [wasLoading, previousItems, previousHasMore] = previous;
    if (!wasLoading) return;
    waitForSentinelToLeave =
      items === previousItems && hasMore === previousHasMore;
    resume();
  },
  { immediate: true },
);

function formatDate(dateStr: string): string {
  return formatAbsoluteDate(dateStr, uiLocale?.value, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
</script>

<template>
  <div class="tpl:p-4">
    <div
      v-if="isLoading && items.length === 0"
      role="status"
      aria-busy="true"
      :aria-label="t.mediaLibrary.loading"
      :class="
        layout === 'list'
          ? 'tpl:flex tpl:flex-col tpl:gap-1'
          : 'tpl:grid tpl:grid-cols-4 tpl:gap-3'
      "
    >
      <div
        v-for="i in 8"
        :key="i"
        class="tpl-pulse tpl:rounded-lg"
        :class="layout === 'list' ? 'tpl:h-12' : 'tpl:aspect-square'"
        style="background-color: var(--tpl-bg-hover)"
        aria-hidden="true"
      />
    </div>

    <div
      v-else-if="items.length === 0"
      class="tpl:flex tpl:flex-col tpl:items-center tpl:justify-center tpl:py-16"
    >
      <File
        class="tpl:mb-3"
        :size="40"
        :stroke-width="1"
        style="color: var(--tpl-text-dim)"
      />
      <p class="tpl:text-xs" style="color: var(--tpl-text-muted)">
        {{
          searchQuery ? t.mediaLibrary.noSearchResults : t.mediaLibrary.noFiles
        }}
      </p>
    </div>

    <div
      v-else-if="layout !== 'list'"
      role="listbox"
      :aria-label="t.mediaLibrary.filesListAriaLabel"
      aria-multiselectable="true"
      class="tpl:grid tpl:grid-cols-4 tpl:gap-3"
    >
      <div
        v-for="item in items"
        :key="item.id"
        role="option"
        tabindex="0"
        data-testid="media-library-item"
        class="tpl-media-item tpl:group tpl:relative tpl:overflow-hidden tpl:rounded-lg tpl:border-2 tpl:transition-all tpl:duration-150"
        :data-media-id="item.id"
        :aria-selected="isSelected(item)"
        :aria-label="item.filename || item.url"
        :class="[
          'tpl:cursor-pointer',
          !isSelectable(item) && !isSelected(item) ? 'tpl:opacity-60' : '',
          isSelected(item) ? 'tpl-media-item--selected' : '',
        ]"
        :style="{
          borderColor: isSelected(item) ? 'var(--tpl-primary)' : 'transparent',
          backgroundColor:
            !isSelectable(item) && !isSelected(item)
              ? 'var(--tpl-bg)'
              : 'var(--tpl-bg-hover)',
        }"
        @click="handleItemClick(item, $event)"
        @dblclick="handleItemDblClick(item)"
        @keydown="handleItemKeydown(item, $event)"
      >
        <div class="tpl:aspect-square">
          <img
            v-if="isImageMimeType(mimeOf(item))"
            :src="thumbOf(item)"
            :alt="item.filename || item.url"
            class="tpl:size-full tpl:object-cover"
            loading="lazy"
          />
          <MediaFileIcon v-else :mime-type="mimeOf(item)" />
        </div>
        <div class="tpl:px-2 tpl:py-1.5">
          <p
            class="tpl:truncate tpl:text-[10px] tpl:font-medium"
            style="color: var(--tpl-text)"
          >
            {{ item.filename || item.url }}
          </p>
          <p
            class="tpl:flex tpl:justify-between tpl:text-[10px]"
            style="color: var(--tpl-text-muted)"
          >
            <span v-if="item.size != null">{{
              formatFileSize(item.size)
            }}</span>
            <span
              v-if="isImageMimeType(mimeOf(item)) && item.width && item.height"
            >
              {{ item.width }}&times;{{ item.height }}
            </span>
          </p>
        </div>
        <div
          class="tpl:absolute tpl:top-1.5 tpl:left-1.5 tpl:flex tpl:gap-1 tpl:transition-opacity tpl:duration-150"
          :class="actionChromeClass(item)"
        >
          <button
            v-if="showEdit(item)"
            type="button"
            data-testid="media-edit"
            class="tpl:flex tpl:size-6 tpl:items-center tpl:justify-center tpl:rounded-full"
            style="
              background-color: var(--tpl-overlay);
              color: var(--tpl-on-primary);
            "
            :title="t.mediaLibrary.editFile"
            :aria-label="t.mediaLibrary.editFile"
            @click.stop="emit('edit', item)"
          >
            <Pencil :size="11" :stroke-width="2" />
          </button>
          <button
            v-if="showReplace(item)"
            type="button"
            data-testid="media-replace"
            class="tpl:flex tpl:size-6 tpl:items-center tpl:justify-center tpl:rounded-full"
            style="
              background-color: var(--tpl-overlay);
              color: var(--tpl-on-primary);
            "
            :title="t.mediaLibrary.replaceFile"
            :aria-label="t.mediaLibrary.replaceFile"
            @click.stop="emit('replace', item)"
          >
            <RefreshCw :size="11" :stroke-width="2" />
          </button>
        </div>
        <div
          v-if="isSelected(item)"
          aria-hidden="true"
          class="tpl:absolute tpl:top-1.5 tpl:right-1.5 tpl:flex tpl:size-5 tpl:items-center tpl:justify-center tpl:rounded-full"
          style="
            background-color: var(--tpl-primary);
            color: var(--tpl-on-primary);
          "
        >
          <Check :size="12" :stroke-width="3" />
        </div>
      </div>
    </div>

    <div
      v-else
      role="listbox"
      :aria-label="t.mediaLibrary.filesListAriaLabel"
      aria-multiselectable="true"
      class="tpl:flex tpl:flex-col tpl:gap-1"
    >
      <div
        v-for="item in items"
        :key="item.id"
        role="option"
        tabindex="0"
        data-testid="media-library-item"
        class="tpl-media-list-item tpl:group tpl:flex tpl:cursor-pointer tpl:items-center tpl:gap-3 tpl:rounded-lg tpl:px-3 tpl:py-2 tpl:transition-all tpl:duration-150"
        :data-media-id="item.id"
        :aria-selected="isSelected(item)"
        :aria-label="item.filename || item.url"
        :class="[
          !isSelectable(item) && !isSelected(item) ? 'tpl:opacity-60' : '',
        ]"
        :style="{
          backgroundColor: isSelected(item)
            ? 'var(--tpl-bg-hover)'
            : 'transparent',
        }"
        @click="handleItemClick(item, $event)"
        @dblclick="handleItemDblClick(item)"
        @keydown="handleItemKeydown(item, $event)"
      >
        <div
          class="tpl:size-10 tpl:shrink-0 tpl:overflow-hidden tpl:rounded"
          style="background-color: var(--tpl-bg-hover)"
        >
          <img
            v-if="isImageMimeType(mimeOf(item))"
            :src="thumbOf(item)"
            :alt="item.filename || item.url"
            class="tpl:size-full tpl:object-cover"
            loading="lazy"
          />
          <div v-else class="tpl-list-icon tpl:size-full">
            <MediaFileIcon :mime-type="mimeOf(item)" />
          </div>
        </div>

        <div class="tpl:min-w-0 tpl:flex-1">
          <p
            class="tpl:truncate tpl:text-xs tpl:font-medium"
            style="color: var(--tpl-text)"
          >
            {{ item.filename || item.url }}
          </p>
          <p class="tpl:text-[10px]" style="color: var(--tpl-text-muted)">
            <template v-if="item.size != null">{{
              formatFileSize(item.size)
            }}</template>
            <template v-if="item.createdAt">
              <template v-if="item.size != null"> &middot; </template>
              {{ formatDate(item.createdAt) }}
            </template>
            <template
              v-if="isImageMimeType(mimeOf(item)) && item.width && item.height"
            >
              &middot;
              {{ item.width }}&times;{{ item.height }}
            </template>
          </p>
        </div>

        <div
          class="tpl:flex tpl:gap-1 tpl:transition-opacity tpl:duration-150"
          :class="actionChromeClass(item)"
        >
          <button
            v-if="showEdit(item)"
            type="button"
            data-testid="media-edit"
            class="tpl:flex tpl:size-6 tpl:shrink-0 tpl:cursor-pointer tpl:items-center tpl:justify-center tpl:rounded"
            style="color: var(--tpl-text-muted)"
            :title="t.mediaLibrary.editFile"
            :aria-label="t.mediaLibrary.editFile"
            @click.stop="emit('edit', item)"
          >
            <Pencil :size="12" :stroke-width="2" />
          </button>
          <button
            v-if="showReplace(item)"
            type="button"
            data-testid="media-replace"
            class="tpl:flex tpl:size-6 tpl:shrink-0 tpl:cursor-pointer tpl:items-center tpl:justify-center tpl:rounded"
            style="color: var(--tpl-text-muted)"
            :title="t.mediaLibrary.replaceFile"
            :aria-label="t.mediaLibrary.replaceFile"
            @click.stop="emit('replace', item)"
          >
            <RefreshCw :size="12" :stroke-width="2" />
          </button>
        </div>

        <div
          v-if="isSelected(item)"
          aria-hidden="true"
          class="tpl:flex tpl:size-5 tpl:shrink-0 tpl:items-center tpl:justify-center tpl:rounded-full"
          style="
            background-color: var(--tpl-primary);
            color: var(--tpl-on-primary);
          "
        >
          <Check :size="12" :stroke-width="3" />
        </div>
      </div>
    </div>

    <div ref="sentinelRef" class="tpl:h-4" />

    <div
      v-if="isLoading && items.length > 0"
      class="tpl:flex tpl:justify-center tpl:py-4"
    >
      <LoaderCircle
        class="tpl-spinner"
        :size="20"
        :stroke-width="2"
        style="color: var(--tpl-primary)"
      />
    </div>
  </div>
</template>

<style scoped>
.tpl-media-item:not(.tpl-media-item--selected):hover {
  border-color: var(--tpl-border) !important;
}

.tpl-media-list-item:hover {
  background-color: var(--tpl-bg-hover) !important;
}

.tpl-list-icon {
  transform: scale(0.35);
  transform-origin: center;
}
</style>
