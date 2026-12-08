<script setup lang="ts">
import ButtonBlock from "./ButtonBlock.vue";
import CustomBlock from "./CustomBlock.vue";
import DividerBlock from "./DividerBlock.vue";
import HtmlBlock from "./HtmlBlock.vue";
import ImageBlock from "./ImageBlock.vue";
import MenuBlock from "./MenuBlock.vue";
import SocialIconsBlock from "./SocialIconsBlock.vue";
import SpacerBlock from "./SpacerBlock.vue";
import TableBlock from "./TableBlock.vue";
import TitleBlock from "./TitleBlock.vue";
import ParagraphBlock from "./ParagraphBlock.vue";
import VideoBlock from "./VideoBlock.vue";
import {
  resolveBlockComponent,
  getBlockWrapperStyle,
} from "../../utils/blockComponentResolver";
import { sectionColumnPercents } from "@templatical/types";
import type {
  Block,
  SectionBlock as SectionBlockType,
} from "@templatical/types";
import { computed, inject, type Component } from "vue";
import { BLOCK_REGISTRY_KEY } from "../../keys";
import { isEmptyInEmail } from "../../utils/emptyInEmail";

const previewBlockComponentMap: Record<string, Component> = {
  title: TitleBlock,
  paragraph: ParagraphBlock,
  image: ImageBlock,
  video: VideoBlock,
  button: ButtonBlock,
  divider: DividerBlock,
  social: SocialIconsBlock,
  menu: MenuBlock,
  table: TableBlock,
  spacer: SpacerBlock,
  html: HtmlBlock,
  custom: CustomBlock,
};

const props = defineProps<{
  block: SectionBlockType;
  viewport: "desktop";
}>();

defineOptions({ name: "PreviewSectionBlock" });

const blockRegistry = inject(BLOCK_REGISTRY_KEY, null);

const columnWidths = computed(() =>
  sectionColumnPercents(props.block).map((percent) => `${percent}%`),
);

const columns = computed(() => {
  const count = columnWidths.value.length;
  const children = [...props.block.children];
  while (children.length < count) {
    children.push([]);
  }
  return children.slice(0, count);
});

// Only ever a preview, so a block the email skips for its content is dropped
// whole, wrapper padding included, as `BlockPreviewCanvas` does at the top level.
function getColumnBlocks(colIndex: number): Block[] {
  return (columns.value[colIndex] || []).filter(
    (block) => !isEmptyInEmail(block),
  );
}

function getBlockComponent(block: Block): Component | null {
  return resolveBlockComponent(block, blockRegistry, previewBlockComponentMap);
}
</script>

<template>
  <div class="tpl:w-full">
    <div class="tpl:flex tpl:gap-0">
      <div
        v-for="(_, colIndex) in columns"
        :key="colIndex"
        :class="{
          // The renderer's `<mj-text>&nbsp;</mj-text>` for a column with nothing
          // to emit, as in SectionBlock's preview.
          'tpl:min-h-[34px]': getColumnBlocks(colIndex).length === 0,
        }"
        :style="{ width: columnWidths[colIndex] }"
      >
        <div
          v-for="childBlock in getColumnBlocks(colIndex)"
          :key="childBlock.id"
          :style="getBlockWrapperStyle(childBlock)"
        >
          <!-- Recursive self-reference for nested sections -->
          <PreviewSectionBlock
            v-if="childBlock.type === 'section'"
            :block="childBlock"
            viewport="desktop"
          />
          <component
            :is="getBlockComponent(childBlock)"
            v-else
            :block="childBlock"
            viewport="desktop"
          />
        </div>
      </div>
    </div>
  </div>
</template>
