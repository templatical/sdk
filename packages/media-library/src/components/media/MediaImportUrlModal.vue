<script setup lang="ts">
import { useI18n } from "../../composables/useI18n";
import { POPOVER_TARGET_KEY, UI_THEME_KEY } from "../../keys";
import { LoaderCircle } from "@lucide/vue";
import { useFocusTrap } from "../../composables/useFocusTrap";
import { computed, inject, ref, watch } from "vue";

const props = defineProps<{
  visible: boolean;
  isImporting: boolean;
  error: string | null;
}>();

const emit = defineEmits<{
  (e: "import", url: string): void;
  (e: "close"): void;
}>();

const { t } = useI18n();
const tplUiTheme = inject(UI_THEME_KEY, null);
const popoverTarget = inject(POPOVER_TARGET_KEY, ref<HTMLElement | null>(null));

const urlValue = ref("");

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      urlValue.value = "";
    }
  },
);

function handleImport(): void {
  const trimmedUrl = urlValue.value.trim();
  if (!trimmedUrl || props.isImporting) {
    return;
  }

  emit("import", trimmedUrl);
}

function handleClose(): void {
  if (!props.isImporting) {
    emit("close");
  }
}

const dialogRef = ref<HTMLElement | null>(null);
const trapActive = computed(() => props.visible);
useFocusTrap(dialogRef, trapActive);

function handleKeydown(event: KeyboardEvent): void {
  event.stopPropagation();
  if (event.key === "Enter") {
    const target = event.target as HTMLElement | null;
    // Cancel and Import activate themselves. Enter in the URL field still
    // starts the import.
    if (target?.closest("button")) {
      return;
    }
    event.preventDefault();
    handleImport();
  }
  if (event.key === "Escape") {
    handleClose();
  }
}
</script>

<template>
  <Teleport :to="popoverTarget || 'body'">
    <Transition
      enter-active-class="tpl:transition tpl:ease-out tpl:duration-150"
      enter-from-class="tpl:opacity-0"
      enter-to-class="tpl:opacity-100"
      leave-active-class="tpl:transition tpl:ease-in tpl:duration-100"
      leave-from-class="tpl:opacity-100"
      leave-to-class="tpl:opacity-0"
    >
      <div
        v-if="visible"
        :data-tpl-theme="tplUiTheme"
        :class="[
          popoverTarget ? undefined : 'tpl',
          'tpl:fixed tpl:inset-0 tpl:z-10 tpl:flex tpl:items-center tpl:justify-center tpl:p-4',
        ]"
        style="background-color: var(--tpl-overlay)"
        @click.self="handleClose"
        @keydown="handleKeydown"
      >
        <div
          ref="dialogRef"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tpl-media-import-title"
          class="tpl:max-h-[90%] tpl:w-full tpl:max-w-sm tpl:overflow-y-auto tpl:rounded-lg tpl:p-5 tpl:shadow-xl"
          style="background-color: var(--tpl-bg-elevated)"
        >
          <h3
            id="tpl-media-import-title"
            class="tpl:mb-4 tpl:text-sm tpl:font-semibold"
            style="color: var(--tpl-text)"
          >
            {{ t.mediaLibrary.importFromUrl }}
          </h3>

          <!-- URL Input -->
          <div class="tpl:mb-3">
            <input
              v-model="urlValue"
              type="url"
              :aria-label="t.mediaLibrary.importFromUrl"
              :aria-invalid="!!error"
              :aria-describedby="error ? 'tpl-media-import-error' : undefined"
              class="tpl:w-full tpl:rounded-md tpl:border tpl:px-3 tpl:py-1.5 tpl:text-xs tpl:outline-none"
              style="
                border-color: var(--tpl-border);
                background-color: var(--tpl-bg);
                color: var(--tpl-text);
              "
              :placeholder="t.mediaLibrary.importUrlPlaceholder"
              :disabled="isImporting"
              autofocus
            />
          </div>

          <p
            v-if="error"
            id="tpl-media-import-error"
            role="alert"
            class="tpl:mb-3 tpl:text-xs"
            style="color: var(--tpl-danger)"
          >
            {{ error }}
          </p>

          <!-- Actions -->
          <div class="tpl:flex tpl:justify-end tpl:gap-2">
            <button
              type="button"
              class="tpl:cursor-pointer tpl:rounded-md tpl:border tpl:px-3 tpl:py-1.5 tpl:text-xs tpl:font-medium tpl:transition-all tpl:duration-150"
              style="
                border-color: var(--tpl-border);
                color: var(--tpl-text);
                background-color: var(--tpl-bg);
              "
              :disabled="isImporting"
              :class="{
                'tpl:cursor-not-allowed tpl:opacity-50': isImporting,
              }"
              @click="handleClose"
            >
              {{ t.mediaLibrary.cancel }}
            </button>
            <button
              type="button"
              class="tpl:cursor-pointer tpl:rounded-md tpl:px-3 tpl:py-1.5 tpl:text-xs tpl:font-medium tpl:transition-all tpl:duration-150 tpl:hover:bg-[var(--tpl-primary-hover)] tpl:disabled:cursor-not-allowed tpl:disabled:opacity-50"
              style="
                background-color: var(--tpl-primary);
                color: var(--tpl-on-primary);
              "
              :disabled="!urlValue.trim() || isImporting"
              @click="handleImport"
            >
              <span
                v-if="isImporting"
                class="tpl:flex tpl:items-center tpl:gap-1.5"
              >
                <LoaderCircle
                  class="tpl:animate-spin"
                  :size="12"
                  :stroke-width="2"
                />
                {{ t.mediaLibrary.importing }}
              </span>
              <span v-else>
                {{ t.mediaLibrary.import }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
