<script setup lang="ts">
/**
 * Toolbar and Template Settings are `defineAsyncComponent` behind the
 * `v-if`s that already gate them (a selected block, the Settings tab).
 * `defineAsyncComponent` fetches on first render, so a static import here
 * would pull ColorPicker, MergeTagInput, and every per-type toolbar into
 * the eager graph for every session. IssuesPanel in this file is the same
 * contract. Each shows skeleton rows if its chunk takes longer than
 * `LOADING_SHELL_DELAY_MS`, so an open tab is never blank. Guarded by `tests/rightSidebarLazy.test.ts` and the
 * properties-panel cases in `cdn-chunk-granularity.test.ts` /
 * `bundle-topology.test.ts`.
 */
import { useI18n } from "../composables/useI18n";
import { LOADING_SHELL_DELAY_MS } from "../composables/useLazySurface";
import LoadingRows from "./loading/LoadingRows.vue";
import { TEMPLATE_LINT_KEY, TEMPLATE_SETTINGS_FIELDS_KEY } from "../keys";
import { ALL_TEMPLATE_SETTINGS_FIELDS } from "../utils/templateSettingsFields";
import type { Block, TemplateSettings } from "@templatical/types";
import { ListChecks, LayoutTemplate, PanelTop, Settings } from "@lucide/vue";
import {
  computed,
  defineAsyncComponent,
  defineComponent,
  h,
  inject,
  watch,
} from "vue";

const FailedPanel = defineComponent({
  setup() {
    const { t } = useI18n();
    return () =>
      h(
        "p",
        { role: "alert", class: "tpl:p-4 tpl:text-sm" },
        t.errors.editorLoadFailed,
      );
  },
});

function reportPanelError(error: Error, _retry: () => void, fail: () => void) {
  try {
    props.onError?.(error);
  } finally {
    fail();
  }
}

const Toolbar = defineAsyncComponent({
  loader: () => import("./Toolbar.vue"),
  loadingComponent: LoadingRows,
  errorComponent: FailedPanel,
  onError: reportPanelError,
  delay: LOADING_SHELL_DELAY_MS,
});
const TemplateSettingsPanel = defineAsyncComponent({
  loader: () => import("./TemplateSettings.vue"),
  loadingComponent: LoadingRows,
  errorComponent: FailedPanel,
  onError: reportPanelError,
  delay: LOADING_SHELL_DELAY_MS,
});
const IssuesPanel = defineAsyncComponent({
  loader: () => import("./sidebar/IssuesPanel.vue"),
  loadingComponent: LoadingRows,
  errorComponent: FailedPanel,
  onError: reportPanelError,
  delay: LOADING_SHELL_DELAY_MS,
});

const props = defineProps<{
  selectedBlock: Block | null;
  settings: TemplateSettings;
  shiftedLeft?: boolean;
  onError?: (error: Error) => void;
}>();

const emit = defineEmits<{
  (e: "update-block", updates: Partial<Block>): void;
  (e: "delete-block"): void;
  (e: "duplicate-block"): void;
  (e: "update-settings", settings: Partial<TemplateSettings>): void;
}>();

const { t } = useI18n();

export type RightSidebarTab = "content" | "settings" | "issues";
type Tab = RightSidebarTab;

// `v-model:tab`: `Editor.vue` owns the tab. Without a parent binding it is local state.
const activeTab = defineModel<Tab>("tab", { default: "content" });

const lint = inject(TEMPLATE_LINT_KEY, null);
// `@templatical/quality` is an optional peer imported at mount. The tab renders
// from the start, so apps that install it never see the tab pop in, and goes
// once the import fails: without the package the panel has nothing to show.
const lintAvailable = computed(() => lint !== null && !lint.unavailable.value);
const issueCount = computed(() => lint?.issues.value.length ?? 0);

// The tab follows the panel: with every setting excluded there is nothing for
// it to open, and a tab onto an empty panel reads as a bug. Defaults to every
// field, since the key is absent for a consumer who configured nothing.
const allowedSettingsFields = inject(
  TEMPLATE_SETTINGS_FIELDS_KEY,
  new Set(ALL_TEMPLATE_SETTINGS_FIELDS),
);
const settingsEnabled = computed(() => allowedSettingsFields.size > 0);

function tabClass(tab: Tab): string {
  const isActive = activeTab.value === tab;
  if (isActive) {
    return "tpl:flex-1 tpl:text-[var(--tpl-primary)]";
  }
  return "tpl:shrink-0 tpl:text-[var(--tpl-text-muted)] tpl:hover:text-[var(--tpl-text)]";
}

function tabStyle(tab: Tab): Record<string, string> {
  const isActive = activeTab.value === tab;
  if (isActive) {
    return {
      backgroundColor: "var(--tpl-bg)",
      // `-sm` is the step the shadow vocabulary assigns to a lifted control;
      // `-md` is dialog and side-panel depth, which overstates a 32px tab.
      boxShadow: "var(--tpl-shadow-sm)",
    };
  }
  return { backgroundColor: "transparent" };
}

watch(
  () => props.selectedBlock?.id,
  (blockId) => {
    if (blockId) {
      activeTab.value = "content";
    }
  },
);

// The Issues tab can be picked while the quality import is in flight; when
// that import then fails, the sidebar would otherwise show no panel at all.
watch(lintAvailable, (available) => {
  if (!available && activeTab.value === "issues") {
    activeTab.value = "content";
  }
});
</script>

<template>
  <!-- `box-border` keeps the border inside the 320px the canvas body leaves
       for this rail (`right-[320px]`); outside it, the rail covers the body's
       last pixel column, where the block toolbar's drag grip sits. -->
  <aside
    :aria-label="t.landmarks.rightSidebar"
    class="tpl-right-sidebar tpl:absolute tpl:top-14 tpl:bottom-0 tpl:z-40 tpl:flex tpl:box-border tpl:w-[320px] tpl:flex-col tpl:bg-[var(--tpl-bg-elevated)] tpl:border-l tpl:border-[var(--tpl-border)]"
    :class="shiftedLeft ? 'tpl:right-[360px]' : 'tpl:right-0'"
  >
    <div
      role="tablist"
      class="tpl:relative tpl:flex tpl:gap-1 tpl:border-b tpl:border-[var(--tpl-border)] tpl:bg-[var(--tpl-bg-active)] tpl:p-1.5"
    >
      <button
        id="tpl-tab-content"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'content'"
        aria-controls="tpl-tabpanel-content"
        :aria-label="t.sidebar.content"
        :title="t.sidebar.content"
        class="tpl:flex tpl:cursor-pointer tpl:items-center tpl:justify-center tpl:gap-1.5 tpl:rounded-[var(--tpl-radius-sm)] tpl:border-none tpl:px-3 tpl:py-2 tpl:text-xs tpl:font-medium tpl:transition-all tpl:duration-[120ms] tpl:ease-[cubic-bezier(0.16,1,0.3,1)]"
        :class="tabClass('content')"
        :style="tabStyle('content')"
        @click="activeTab = 'content'"
      >
        <PanelTop :size="14" :stroke-width="2" />
        <span v-if="activeTab === 'content'">{{ t.sidebar.content }}</span>
      </button>
      <button
        v-if="settingsEnabled"
        id="tpl-tab-settings"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'settings'"
        aria-controls="tpl-tabpanel-settings"
        :aria-label="t.sidebar.settings"
        :title="t.sidebar.settings"
        class="tpl:flex tpl:cursor-pointer tpl:items-center tpl:justify-center tpl:gap-1.5 tpl:rounded-[var(--tpl-radius-sm)] tpl:border-none tpl:px-3 tpl:py-2 tpl:text-xs tpl:font-medium tpl:transition-all tpl:duration-[120ms] tpl:ease-[cubic-bezier(0.16,1,0.3,1)]"
        :class="tabClass('settings')"
        :style="tabStyle('settings')"
        @click="activeTab = 'settings'"
      >
        <Settings :size="14" :stroke-width="1.5" />
        <span v-if="activeTab === 'settings'">{{ t.sidebar.settings }}</span>
      </button>
      <button
        v-if="lintAvailable"
        id="tpl-tab-issues"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'issues'"
        aria-controls="tpl-tabpanel-issues"
        :aria-label="t.issues.panelTabLabel"
        :title="t.issues.panelTabLabel"
        class="tpl:flex tpl:cursor-pointer tpl:items-center tpl:justify-center tpl:gap-1.5 tpl:rounded-[var(--tpl-radius-sm)] tpl:border-none tpl:px-3 tpl:py-2 tpl:text-xs tpl:font-medium tpl:transition-all tpl:duration-[120ms] tpl:ease-[cubic-bezier(0.16,1,0.3,1)]"
        :class="tabClass('issues')"
        :style="tabStyle('issues')"
        @click="activeTab = 'issues'"
      >
        <ListChecks :size="14" :stroke-width="1.5" />
        <span v-if="activeTab === 'issues'">
          {{ t.issues.panelTabLabel }}
        </span>
        <span
          v-if="issueCount > 0"
          class="tpl:ml-1 tpl:rounded-full tpl:bg-[var(--tpl-bg-hover)] tpl:px-1.5 tpl:text-[10px]"
        >
          {{ issueCount }}
        </span>
      </button>
    </div>

    <div
      v-if="activeTab === 'content'"
      id="tpl-tabpanel-content"
      role="tabpanel"
      aria-labelledby="tpl-tab-content"
      class="tpl:flex tpl:flex-1 tpl:flex-col tpl:overflow-y-auto"
    >
      <Toolbar
        v-if="selectedBlock"
        :block="selectedBlock"
        @update="emit('update-block', $event)"
        @delete="emit('delete-block')"
        @duplicate="emit('duplicate-block')"
      />
      <div
        v-else
        class="tpl:flex tpl:flex-col tpl:items-center tpl:justify-center tpl:px-6 tpl:py-10 tpl:text-center tpl:text-[var(--tpl-text-muted)]"
      >
        <div class="tpl:mb-4 tpl:text-[var(--tpl-text-dim)]">
          <LayoutTemplate :size="40" :stroke-width="1.5" />
        </div>
        <h3
          class="tpl:m-0 tpl:mb-2 tpl:text-sm tpl:font-semibold tpl:text-[var(--tpl-text)]"
        >
          {{ t.sidebar.noSelection }}
        </h3>
        <p class="tpl:m-0 tpl:text-sm tpl:leading-normal">
          {{ t.sidebar.noSelectionHint }}
        </p>
      </div>
    </div>

    <div
      v-if="activeTab === 'settings' && settingsEnabled"
      id="tpl-tabpanel-settings"
      role="tabpanel"
      aria-labelledby="tpl-tab-settings"
      class="tpl:flex tpl:flex-1 tpl:flex-col tpl:overflow-y-auto"
    >
      <TemplateSettingsPanel
        :settings="settings"
        @update="emit('update-settings', $event)"
      />
    </div>

    <div
      v-if="activeTab === 'issues' && lintAvailable"
      id="tpl-tabpanel-issues"
      role="tabpanel"
      aria-labelledby="tpl-tab-issues"
      class="tpl:flex tpl:flex-1 tpl:flex-col tpl:overflow-y-auto"
    >
      <IssuesPanel />
    </div>
  </aside>
</template>
