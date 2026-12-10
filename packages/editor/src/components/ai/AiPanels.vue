<script setup lang="ts">
/**
 * The AI side panel. `AiChatPanel` downloads the first time it opens
 * (`aiChatPanelChunk`, also prefetched by the header button on hover or
 * focus); until it is in memory the open panel shows its frame over skeleton
 * rows, so the space the properties panel and canvas make for it is never
 * blank.
 */
import type { UseAiFeatureReturn } from "../../composables/useAiFeature";
import { useI18n } from "../../composables/useI18n";
import { useLazyPanel } from "../../composables/useLazySurface";
import { aiChatPanelChunk } from "../../lazyChunks";
import LoadingRows from "../loading/LoadingRows.vue";
import AiPanelShell from "./AiPanelShell.vue";

const props = defineProps<{ feature: UseAiFeatureReturn }>();

const { t } = useI18n();
const AiChatPanel = aiChatPanelChunk.component;
const { showPanel, showShell, animate, onAfterEnter } = useLazyPanel(
  aiChatPanelChunk,
  () => props.feature.panel.value === "chat",
);
</script>

<template>
  <Transition
    :css="animate"
    enter-active-class="tpl-panel-enter-active"
    leave-active-class="tpl-panel-leave-active"
    @after-enter="onAfterEnter"
  >
    <!-- Keep chat state when the panel closes; the loading frame has none. -->
    <KeepAlive exclude="AiPanelShell">
      <AiChatPanel
        v-if="showPanel"
        key="chat"
        :feature="feature"
        @close="feature.close()"
      />
      <AiPanelShell
        v-else-if="showShell"
        key="chat-loading"
        :title="t.ai.chat.title"
        :subtitle="t.ai.chat.notice"
        testid="ai-panel-loading"
        :close-label="t.ai.chat.close"
        @close="feature.close()"
      >
        <LoadingRows />
      </AiPanelShell>
    </KeepAlive>
  </Transition>
</template>
