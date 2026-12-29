<script setup lang="ts">
import { useEditableTextBlock } from "../../composables/useEditableTextBlock";
import type {
  ParagraphBlock as ParagraphBlockType,
  ViewportSize,
} from "@templatical/types";
import { FONTS_MANAGER_KEY, requireInject } from "../../keys";
import { paragraphEditorChunk } from "../../lazyChunks";
import { vInlineFontFallbacks } from "../../utils/inlineFontFallbacks";

const props = defineProps<{
  block: ParagraphBlockType;
  viewport: ViewportSize;
}>();
const fontsManager = requireInject(FONTS_MANAGER_KEY, "ParagraphBlock");

// Shared with the selection prefetch in `BlockWrapper`; see `lazyChunks.ts`.
const ParagraphEditor = paragraphEditorChunk.component;

const {
  showEditor,
  isLoadingEditor,
  blockRef,
  toolbarPosition,
  resolvedContent,
  handleDoubleClick,
  handleEditorDone,
} = useEditableTextBlock(
  () => props.block.content,
  paragraphEditorChunk,
  () => props.block.id,
);
</script>

<template>
  <div
    ref="blockRef"
    class="tpl:min-h-[1em] tpl:w-full"
    :class="{ 'tpl:cursor-progress': isLoadingEditor }"
    :aria-busy="isLoadingEditor || undefined"
    @dblclick="handleDoubleClick"
  >
    <ParagraphEditor
      v-if="showEditor"
      :block="block"
      :toolbar-position="toolbarPosition"
      @done="handleEditorDone"
    />
    <!-- eslint-disable vue/no-v-html -->
    <div
      v-else
      v-inline-font-fallbacks="fontsManager.resolveFontFamily"
      class="tpl-text-content tpl:outline-none"
      v-html="resolvedContent"
    />
    <!-- eslint-enable vue/no-v-html -->
  </div>
</template>
