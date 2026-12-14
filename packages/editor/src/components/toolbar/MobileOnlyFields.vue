<script setup lang="ts">
import { computed } from "vue";
import { AlignCenter, AlignLeft, AlignRight, RotateCcw } from "@lucide/vue";
import {
  generateId,
  mobileDesktopField,
  mobileOverrideFields,
  resolveMobileOverrides,
  type Block,
  type MobileOverrides,
} from "@templatical/types";
import SlidingPillSelect from "../SlidingPillSelect.vue";
import { useI18n } from "../../composables/useI18n";
import {
  chromePillClass,
  ghostBtnClass,
  inputGroupInputClass,
  inputSuffixClass,
} from "../../constants/styleConstants";

/**
 * Mobile values a block has no desktop control for: title and paragraph font
 * size (the level or inline marks set it) and paragraph alignment (each `<p>`
 * carries it). Every other mobile value is edited through the block's own
 * control while the viewport is Mobile, which core routes to `mobile`.
 */
const props = defineProps<{ block: Block }>();
const emit = defineEmits<{
  (e: "update", updates: Partial<Block>): void;
}>();

const { t } = useI18n();
const controlId = `tpl-mobile-${generateId()}`;
const actionClass = ghostBtnClass.replace("tpl:text-sm", "tpl:text-xs");

const fields = computed(() =>
  mobileOverrideFields(props.block.type).filter(
    (field) =>
      field !== "padding" &&
      mobileDesktopField(props.block.type, field) === null,
  ),
);
const applied = computed(() => resolveMobileOverrides(props.block).applied);

function write(field: keyof MobileOverrides, value: unknown): void {
  const next: Record<string, unknown> = { ...(props.block.mobile ?? {}) };
  if (value === undefined) delete next[field];
  else next[field] = value;
  emit("update", {
    mobile: Object.keys(next).length ? (next as MobileOverrides) : undefined,
  });
}

function onFontSize(event: Event): void {
  // A number input commits on `change`, so an empty or unparsable entry reads
  // as "" and clears the value; 0 or less is not a size and is ignored.
  const raw = (event.target as HTMLInputElement).value;
  const value = raw === "" ? undefined : Number(raw);
  if (value !== undefined && !(value > 0)) return;
  write("fontSize", value);
}
</script>

<template>
  <div v-if="fields.length > 0" data-testid="mobile-only-fields">
    <div
      v-for="field in fields"
      :key="field"
      class="tpl:mb-3.5"
      :data-mobile-field="field"
    >
      <div
        class="tpl:mb-1.5 tpl:flex tpl:items-center tpl:justify-between tpl:gap-1"
      >
        <div class="tpl:flex tpl:items-center tpl:gap-1.5">
          <label
            v-if="field === 'fontSize'"
            :for="`${controlId}-font-size`"
            class="tpl:block tpl:text-xs tpl:font-medium tpl:text-[var(--tpl-text-muted)]"
            >{{ t.mobileOverrides.fontSize }}</label
          >
          <span
            v-else
            :id="`${controlId}-text-align`"
            class="tpl:block tpl:text-xs tpl:font-medium tpl:text-[var(--tpl-text-muted)]"
            >{{ t.mobileOverrides.textAlign }}</span
          >
          <span
            v-if="applied[field] !== undefined"
            data-testid="field-mobile-pill"
            :class="chromePillClass"
            >{{ t.viewport.mobile }}</span
          >
        </div>
        <button
          v-if="applied[field] !== undefined"
          type="button"
          data-testid="field-mobile-reset"
          :aria-label="t.mobileOverrides.resetToDesktop"
          :title="t.mobileOverrides.resetToDesktop"
          :class="[actionClass, 'tpl:p-1']"
          @click="write(field, undefined)"
        >
          <RotateCcw :size="12" aria-hidden="true" />
        </button>
      </div>
      <div v-if="field === 'fontSize'" class="tpl:flex tpl:items-stretch">
        <input
          :id="`${controlId}-font-size`"
          type="number"
          min="1"
          data-testid="mobile-font-size"
          :class="inputGroupInputClass"
          :value="applied.fontSize ?? ''"
          :placeholder="t.mobileOverrides.sameAsDesktop"
          @change="onFontSize"
        />
        <span :class="inputSuffixClass">px</span>
      </div>
      <SlidingPillSelect
        v-else
        :aria-labelledby="`${controlId}-text-align`"
        data-testid="mobile-text-align"
        :options="[
          { value: 'left', label: t.title.alignLeft, icon: AlignLeft },
          { value: 'center', label: t.title.alignCenter, icon: AlignCenter },
          { value: 'right', label: t.title.alignRight, icon: AlignRight },
        ]"
        :model-value="applied.textAlign ?? ''"
        @update:model-value="write('textAlign', $event)"
      />
    </div>
  </div>
</template>
