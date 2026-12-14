<script setup lang="ts">
import { defineAsyncComponent } from "vue";
import { LOADING_SHELL_DELAY_MS } from "../composables/useLazySurface";
import LoadingRows from "./loading/LoadingRows.vue";
import ButtonToolbar from "./toolbar/ButtonToolbar.vue";
import CommonBlockSettings from "./toolbar/CommonBlockSettings.vue";
import MobileOnlyFields from "./toolbar/MobileOnlyFields.vue";
const CountdownToolbar = defineAsyncComponent({
  loader: () => import("./toolbar/CountdownToolbar.vue"),
  loadingComponent: LoadingRows,
  delay: LOADING_SHELL_DELAY_MS,
});
import CustomBlockToolbar from "./toolbar/CustomBlockToolbar.vue";
import DividerToolbar from "./toolbar/DividerToolbar.vue";
import HtmlToolbar from "./toolbar/HtmlToolbar.vue";
import ImageToolbar from "./toolbar/ImageToolbar.vue";
import MenuToolbar from "./toolbar/MenuToolbar.vue";
import ParagraphToolbar from "./toolbar/ParagraphToolbar.vue";
import SectionToolbar from "./toolbar/SectionToolbar.vue";
import SocialToolbar from "./toolbar/SocialToolbar.vue";
import SpacerToolbar from "./toolbar/SpacerToolbar.vue";
import TableToolbar from "./toolbar/TableToolbar.vue";
import TitleToolbar from "./toolbar/TitleToolbar.vue";
import VideoToolbar from "./toolbar/VideoToolbar.vue";
import { useLocaleEditable } from "../composables/useLocaleEditable";
import { useI18n } from "../composables/useI18n";
import type {
  Block,
  ButtonBlock,
  CountdownBlock,
  CustomBlock,
  DividerBlock,
  HtmlBlock,
  ImageBlock,
  MenuBlock,
  ParagraphBlock,
  SectionBlock,
  SocialIconsBlock,
  SpacerBlock,
  TableBlock,
  TitleBlock,
  VideoBlock,
} from "@templatical/types";
import {
  isCustomBlock,
  isSection,
  mobileOverrideFields,
  resolveHero,
} from "@templatical/types";
import { Code, Copy, Trash2 } from "@lucide/vue";
import { computed, inject } from "vue";
import { blockTypeIcons } from "../utils/blockTypeIcons";
import { getBlockTypeLabel } from "../utils/blockTypeLabels";
import { withCurrentFont } from "../utils/withCurrentFont";
import {
  EDITOR_KEY,
  FONTS_MANAGER_KEY,
  CUSTOM_BLOCK_DEFINITIONS_KEY,
  requireInject,
} from "../keys";

const props = defineProps<{
  block: Block;
}>();

const emit = defineEmits<{
  (e: "update", updates: Partial<Block>): void;
  (e: "delete"): void;
  (e: "duplicate"): void;
}>();

const { t } = useI18n();
const isEditable = useLocaleEditable();

const fontsManager = requireInject(FONTS_MANAGER_KEY, "Toolbar");
const customBlockDefinitions = inject(CUSTOM_BLOCK_DEFINITIONS_KEY, []);

const blockType = computed(() => props.block.type);

const editor = inject(EDITOR_KEY, null);
// In the mobile viewport, padding, font size and alignment edits go to the
// block's `mobile` values (core routes them), so the panel says so. A hero's
// padding stays on the desktop value, so a hero section has nothing routed.
const editsMobile = computed(() => {
  if (editor?.state?.viewport !== "mobile") return false;
  const hero =
    isSection(props.block) && resolveHero(props.block)?.applied === true;
  return mobileOverrideFields(props.block.type).some(
    (field) => !(hero && field === "padding"),
  );
});

const isCustom = computed(() => isCustomBlock(props.block));

const customBlockDefinition = computed(() => {
  if (!isCustom.value) {
    return undefined;
  }
  return customBlockDefinitions.find(
    (d) => d.type === (props.block as CustomBlock).customType,
  );
});

const blockTypeLabel = computed(() => {
  if (isCustom.value) {
    return (
      customBlockDefinition.value?.name ??
      (props.block as CustomBlock).customType
    );
  }

  return getBlockTypeLabel(blockType.value, t);
});

// Font families from shared fontsManager (provided by Editor.vue), with the
// block's own font when the list doesn't offer it.
const fontFamilies = computed(() =>
  withCurrentFont(
    fontsManager.fonts.value,
    "fontFamily" in props.block ? props.block.fontFamily : undefined,
  ),
);

function handleUpdate(updates: Partial<Block>): void {
  if (isEditable.value) emit("update", updates);
}
</script>

<template>
  <aside
    data-testid="block-toolbar"
    :aria-label="t.landmarks.blockToolbar"
    class="tpl:flex tpl:w-full tpl:flex-1 tpl:flex-col tpl:bg-[var(--tpl-bg-elevated)]"
  >
    <fieldset :disabled="!isEditable" :inert="!isEditable" class="tpl:contents">
      <div
        class="tpl:flex tpl:items-center tpl:justify-between tpl:border-b tpl:border-[var(--tpl-border)] tpl:px-4 tpl:py-3.5"
      >
        <div
          class="tpl:flex tpl:items-center tpl:gap-2 tpl:text-[var(--tpl-primary)]"
        >
          <component
            :is="blockTypeIcons[blockType]"
            v-if="blockTypeIcons[blockType]"
            :size="16"
            :stroke-width="1.5"
          />
          <Code v-else-if="isCustom" :size="16" :stroke-width="1.5" />
          <h3
            class="tpl:m-0 tpl:text-sm tpl:font-semibold tpl:text-[var(--tpl-text)]"
          >
            {{ blockTypeLabel }}
          </h3>
        </div>
        <div class="tpl:flex tpl:gap-1">
          <button
            type="button"
            class="tpl:flex tpl:size-7 tpl:cursor-pointer tpl:items-center tpl:justify-center tpl:rounded-md tpl:border tpl:border-[var(--tpl-border)] tpl:bg-[var(--tpl-bg-hover)] tpl:text-[var(--tpl-text-muted)] tpl:transition-all tpl:hover:bg-[var(--tpl-bg-active)] tpl:hover:text-[var(--tpl-text)]"
            :title="t.toolbar.duplicate"
            @click="emit('duplicate')"
          >
            <Copy :size="14" :stroke-width="2" />
          </button>
          <button
            type="button"
            class="tpl:flex tpl:size-7 tpl:cursor-pointer tpl:items-center tpl:justify-center tpl:rounded-md tpl:border tpl:border-[var(--tpl-border)] tpl:bg-[var(--tpl-bg-hover)] tpl:text-[var(--tpl-text-muted)] tpl:transition-all tpl:hover:border-[var(--tpl-danger)] tpl:hover:bg-[var(--tpl-danger-light)] tpl:hover:text-[var(--tpl-danger)]"
            :title="t.toolbar.delete"
            @click="emit('delete')"
          >
            <Trash2 :size="14" :stroke-width="2" />
          </button>
        </div>
      </div>

      <div class="tpl:flex-1 tpl:overflow-y-auto tpl:p-4">
        <p
          v-if="editsMobile"
          data-testid="mobile-editing-hint"
          class="tpl:mb-3.5 tpl:rounded-md tpl:bg-[var(--tpl-bg-hover)] tpl:px-3 tpl:py-2 tpl:text-xs tpl:text-[var(--tpl-text-muted)]"
        >
          {{ t.mobileOverrides.editingHint }}
        </p>
        <template v-if="isCustom">
          <CustomBlockToolbar
            :block="block as CustomBlock"
            @update-field-values="emit('update', { fieldValues: $event })"
            @update-data-source-fetched="
              emit('update', { dataSourceFetched: $event })
            "
          />
        </template>

        <SectionToolbar
          v-else-if="blockType === 'section'"
          :block="block as SectionBlock"
          @update="handleUpdate"
        />

        <TitleToolbar
          v-else-if="blockType === 'title'"
          :block="block as TitleBlock"
          :font-families="fontFamilies"
          @update="handleUpdate"
        />

        <!-- Inline formatting lives in the TipTap toolbar; this carries only
           what applies to the block as a whole. -->
        <ParagraphToolbar
          v-else-if="blockType === 'paragraph'"
          :block="block as ParagraphBlock"
          @update="handleUpdate"
        />

        <ImageToolbar
          v-else-if="blockType === 'image'"
          :block="block as ImageBlock"
          @update="handleUpdate"
        />

        <VideoToolbar
          v-else-if="blockType === 'video'"
          :block="block as VideoBlock"
          @update="handleUpdate"
        />

        <ButtonToolbar
          v-else-if="blockType === 'button'"
          :block="block as ButtonBlock"
          :font-families="fontFamilies"
          @update="handleUpdate"
        />

        <DividerToolbar
          v-else-if="blockType === 'divider'"
          :block="block as DividerBlock"
          @update="handleUpdate"
        />

        <SocialToolbar
          v-else-if="blockType === 'social'"
          :block="block as SocialIconsBlock"
          @update="handleUpdate"
        />

        <MenuToolbar
          v-else-if="blockType === 'menu'"
          :block="block as MenuBlock"
          :font-families="fontFamilies"
          @update="handleUpdate"
        />

        <TableToolbar
          v-else-if="blockType === 'table'"
          :block="block as TableBlock"
          :font-families="fontFamilies"
          @update="handleUpdate"
        />

        <SpacerToolbar
          v-else-if="blockType === 'spacer'"
          :block="block as SpacerBlock"
          @update="handleUpdate"
        />

        <HtmlToolbar
          v-else-if="blockType === 'html'"
          :block="block as HtmlBlock"
          @update="handleUpdate"
        />

        <CountdownToolbar
          v-else-if="blockType === 'countdown'"
          :block="block as CountdownBlock"
          :font-families="fontFamilies"
          @update="handleUpdate"
        />

        <MobileOnlyFields
          v-if="editsMobile"
          :block="block"
          @update="handleUpdate"
        />

        <!-- Common block settings -->
        <CommonBlockSettings
          :block="block"
          :is-first-section="blockType === 'paragraph'"
          @update="handleUpdate"
        />
      </div>
    </fieldset>
  </aside>
</template>

<style scoped>
.tpl-collapsible {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 200ms cubic-bezier(0.16, 1, 0.3, 1);
}

.tpl-collapsible--open {
  grid-template-rows: 1fr;
}

.tpl-collapsible > div {
  overflow: hidden;
}
</style>
