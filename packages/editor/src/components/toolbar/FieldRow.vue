<script setup lang="ts">
import { chromePillClass } from "../../constants/styleConstants";
import { computed, inject } from "vue";
import { RotateCcw } from "@lucide/vue";
import {
  deepEqual,
  generateId,
  mobileDesktopField,
  mobileOverrideFields,
  readPath,
  resolveMobileOverrides,
  type Block,
  type MobileOverrides,
} from "@templatical/types";
import { ghostBtnClass } from "../../constants/styleConstants";
import { EDITOR_KEY } from "../../keys";
import { useI18n } from "../../composables/useI18n";
import { useLanguageName } from "../../composables/useLanguageName";

const actionClass = ghostBtnClass.replace("tpl:text-sm", "tpl:text-xs");

const props = withDefaults(
  defineProps<{
    label?: string;
    overridden?: boolean;
    path?: string;
    settings?: boolean;
  }>(),
  { label: undefined, overridden: undefined, path: undefined },
);
const emit = defineEmits<{ (e: "reset"): void }>();
const editor = inject(EDITOR_KEY, null);
const languageName = useLanguageName(editor);
const controlId = `tpl-field-${generateId()}`;
const { t, format } = useI18n();
const layer = computed(() => {
  const locale = editor?.activeLocale?.value;
  if (!locale) return undefined;
  return props.settings
    ? editor?.content.value.settings.l10n?.[locale]
    : editor?.selectedBlock?.value?.l10n?.[locale];
});
// A parent override (for example styles.padding) also owns each displayed leaf.
const paths = computed(() =>
  props.path
    ? [
        ...Object.keys(layer.value?.set ?? {}),
        ...Object.keys(layer.value?.text ?? {}),
      ].filter(
        (path) =>
          path === props.path ||
          path.startsWith(`${props.path}.`) ||
          (props.path!.startsWith(`${path}.`) &&
            !deepEqual(
              readPath(
                layer.value?.set?.[path],
                props.path!.slice(path.length + 1),
              ),
              readPath(
                props.settings
                  ? editor?.content.value.settings
                  : editor?.selectedBlock?.value,
                props.path!,
              ),
            )),
      )
    : [],
);
const isOverridden = computed(() => props.overridden ?? paths.value.length > 0);
const language = computed(() =>
  languageName(editor?.activeLocale?.value ?? ""),
);
const description = computed(() =>
  format(t.localization.resetToDefault, {
    default: languageName(editor?.content.value.settings.locale ?? "en"),
  }),
);
// In the mobile viewport this row edits the mobile value that replaces `path`.
const mobileField = computed<keyof MobileOverrides | null>(() => {
  const block = editor?.selectedBlock?.value;
  if (props.settings || !props.path || !block) return null;
  if (editor?.state?.viewport !== "mobile") return null;
  return (
    mobileOverrideFields(block.type).find(
      (field) => mobileDesktopField(block.type, field) === props.path,
    ) ?? null
  );
});
// The block and field the Mobile reset clears, or null when the row shows none.
const mobileOverride = computed(() => {
  const block = editor?.selectedBlock?.value;
  const field = mobileField.value;
  return block &&
    field &&
    resolveMobileOverrides(block).applied[field] !== undefined
    ? { block, field }
    : null;
});
const isMobileOverridden = computed(() => mobileOverride.value !== null);
function resetMobile(target: { block: Block; field: keyof MobileOverrides }) {
  const { [target.field]: _removed, ...rest } = { ...target.block.mobile };
  editor?.updateBlock(target.block.id, {
    mobile: Object.keys(rest).length ? rest : undefined,
  });
}
function reset() {
  if (props.settings && props.path && editor) {
    const base = editor.content.value.settings;
    editor.updateSettings({ [props.path]: readPath(base, props.path) });
  } else if (props.path && editor?.selectedBlock?.value) {
    editor.resetLocaleFields?.(editor.selectedBlock.value.id, [props.path]);
  }
  emit("reset");
}
</script>

<template>
  <div
    :class="settings ? undefined : 'tpl:mb-3.5'"
    :data-locale-path="
      path ? (settings ? `settings/${path}` : path) : undefined
    "
  >
    <div
      v-if="label || $slots.label || isOverridden"
      class="tpl:mb-1.5 tpl:flex tpl:items-center tpl:justify-between tpl:gap-1"
    >
      <div class="tpl:flex tpl:items-center tpl:gap-1.5">
        <label
          v-if="label || $slots.label"
          :for="controlId"
          class="tpl:block tpl:text-xs tpl:font-medium tpl:text-[var(--tpl-text-muted)]"
          ><slot name="label">{{ label }}</slot></label
        >
        <span
          v-if="isOverridden"
          data-testid="field-locale-pill"
          :class="chromePillClass"
          >{{ language }}</span
        >
        <span
          v-if="isMobileOverridden"
          data-testid="field-mobile-pill"
          :class="chromePillClass"
          >{{ t.viewport.mobile }}</span
        >
      </div>
      <div class="tpl:flex tpl:items-center tpl:gap-1">
        <slot name="label-actions" v-bind="{ controlId }" />
        <button
          v-if="isMobileOverridden"
          type="button"
          data-testid="field-mobile-reset"
          :aria-label="t.mobileOverrides.resetToDesktop"
          :title="t.mobileOverrides.resetToDesktop"
          :class="[actionClass, 'tpl:p-1']"
          @click="resetMobile(mobileOverride!)"
        >
          <RotateCcw :size="12" aria-hidden="true" />
        </button>
        <button
          v-if="isOverridden"
          type="button"
          data-testid="field-reset"
          :aria-label="description"
          :title="description"
          :class="[actionClass, 'tpl:p-1']"
          @click="reset"
        >
          <RotateCcw :size="12" aria-hidden="true" />
        </button>
      </div>
    </div>
    <slot v-bind="{ controlId }" />
  </div>
</template>
