<script setup lang="ts">
import { computed, ref } from "vue";
import { AlignCenter, AlignLeft, AlignRight, RotateCcw } from "@lucide/vue";
import {
  generateId,
  isSection,
  type Block,
  type MobileOverrides,
  type SpacingValue,
} from "@templatical/types";
import { mobileOverrideFields, resolveHero } from "@templatical/types/internal";
import CollapsibleSection from "./CollapsibleSection.vue";
import SlidingPillSelect from "../SlidingPillSelect.vue";
import SpacingControl from "../SpacingControl.vue";
import { useI18n } from "../../composables/useI18n";
import {
  chromePillClass,
  ghostBtnClass,
  inputGroupInputClass,
  inputSuffixClass,
} from "../../constants/styleConstants";

/**
 * The block's phone-only values (`block.mobile`): padding, font size and
 * alignment, whichever the block type takes. Every control here writes
 * `mobile` and nothing else; the rest of the panel edits the block's own
 * values whatever the viewport. A field left unset keeps the desktop value on
 * phones, and its reset removes it.
 */
const props = defineProps<{ block: Block }>();
const emit = defineEmits<{
  (e: "update", updates: Partial<Block>): void;
}>();

const { t } = useI18n();
const controlId = `tpl-mobile-${generateId()}`;
const actionClass = ghostBtnClass.replace("tpl:text-sm", "tpl:text-xs");

const hiddenOnMobile = computed(() => props.block.visibility?.mobile === false);
const hero = computed(
  () => isSection(props.block) && resolveHero(props.block)?.applied === true,
);
// A hero's padding sizes the hero box, so it takes no mobile padding. A block
// hidden on mobile shows nothing on phones, so it gets no section.
const fields = computed<(keyof MobileOverrides)[]>(() => {
  if (hiddenOnMobile.value) return [];
  return mobileOverrideFields(props.block.type).filter(
    (field) => !(hero.value && field === "padding"),
  );
});
const mobile = computed<MobileOverrides>(() => props.block.mobile ?? {});
// Padding stored before hero mode was turned on renders nowhere, and the lint
// rule asks to remove it: keep a reset for it, without the editor.
const heroPadding = computed(
  () =>
    !hiddenOnMobile.value && hero.value && mobile.value.padding !== undefined,
);
const open = ref(Object.keys(mobile.value).length > 0);

const ZERO: SpacingValue = { top: 0, right: 0, bottom: 0, left: 0 };
const padding = computed<SpacingValue>(
  () => mobile.value.padding ?? props.block.styles?.padding ?? ZERO,
);

function isSet(field: keyof MobileOverrides): boolean {
  return mobile.value[field] !== undefined;
}

function write(field: keyof MobileOverrides, value: unknown): void {
  const next: Record<string, unknown> = { ...mobile.value };
  if (value === undefined) delete next[field];
  else next[field] = value;
  emit("update", {
    mobile: Object.keys(next).length ? (next as MobileOverrides) : undefined,
  });
}

function onFontSize(event: Event): void {
  // A number input commits on `change`, so an empty or unparsable entry reads
  // as "" and clears the value; 0 or less is not a size and is ignored.
  const input = event.target as HTMLInputElement;
  const value = input.value === "" ? undefined : Number(input.value);
  if (value !== undefined && !(value > 0)) {
    // Nothing changes, so nothing re-renders the input: put the stored size back.
    input.value = String(mobile.value.fontSize ?? "");
    return;
  }
  write("fontSize", value);
}
</script>

<template>
  <CollapsibleSection
    v-if="fields.length > 0 || heroPadding"
    :title="t.viewport.mobile"
    :open="open"
    header-test-id="block-settings-mobile"
    @toggle="open = !open"
  >
    <div data-testid="mobile-settings">
      <div
        v-if="heroPadding"
        class="tpl:mb-3.5 tpl:flex tpl:items-center tpl:justify-between tpl:gap-1 tpl:last:mb-0"
        data-mobile-field="hero-padding"
      >
        <div class="tpl:flex tpl:items-center tpl:gap-1.5">
          <span
            class="tpl:block tpl:text-xs tpl:font-medium tpl:text-[var(--tpl-text-muted)]"
            >{{ t.mobileOverrides.padding }}</span
          >
          <span data-testid="field-mobile-pill" :class="chromePillClass">{{
            t.viewport.mobile
          }}</span>
        </div>
        <button
          type="button"
          data-testid="field-mobile-reset"
          :aria-label="t.mobileOverrides.resetToDesktop"
          :title="t.mobileOverrides.resetToDesktop"
          :class="[actionClass, 'tpl:p-1']"
          @click="write('padding', undefined)"
        >
          <RotateCcw :size="12" aria-hidden="true" />
        </button>
      </div>
      <div
        v-for="field in fields"
        :key="field"
        class="tpl:mb-3.5 tpl:last:mb-0"
        :data-mobile-field="field"
      >
        <SpacingControl
          v-if="field === 'padding'"
          :label="t.mobileOverrides.padding"
          :model-value="padding"
          @update:model-value="write('padding', $event)"
        >
          <template #label-actions>
            <span
              v-if="isSet('padding')"
              data-testid="field-mobile-pill"
              :class="chromePillClass"
              >{{ t.viewport.mobile }}</span
            >
            <button
              v-if="isSet('padding')"
              type="button"
              data-testid="field-mobile-reset"
              :aria-label="t.mobileOverrides.resetToDesktop"
              :title="t.mobileOverrides.resetToDesktop"
              :class="[actionClass, 'tpl:p-1']"
              @click="write('padding', undefined)"
            >
              <RotateCcw :size="12" aria-hidden="true" />
            </button>
          </template>
        </SpacingControl>
        <template v-else>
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
                v-if="isSet(field)"
                data-testid="field-mobile-pill"
                :class="chromePillClass"
                >{{ t.viewport.mobile }}</span
              >
            </div>
            <button
              v-if="isSet(field)"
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
              :value="mobile.fontSize ?? ''"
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
              {
                value: 'center',
                label: t.title.alignCenter,
                icon: AlignCenter,
              },
              { value: 'right', label: t.title.alignRight, icon: AlignRight },
            ]"
            :model-value="mobile.textAlign ?? ''"
            @update:model-value="write('textAlign', $event)"
          />
        </template>
      </div>
    </div>
  </CollapsibleSection>
</template>
