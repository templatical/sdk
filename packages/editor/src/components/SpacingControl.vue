<script setup lang="ts">
import FieldRow from "./toolbar/FieldRow.vue";
import { useI18n } from "../composables/useI18n";
import { Lock, LockOpen, Minus, Plus } from "@lucide/vue";
import { computed, ref, watch } from "vue";

const props = defineProps<{
  path?: string;
  modelValue: SpacingValue;
  label: string;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: SpacingValue): void;
}>();

const { t } = useI18n();

interface SpacingValue {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const isUniform = computed(
  () =>
    props.modelValue.top === props.modelValue.right &&
    props.modelValue.right === props.modelValue.bottom &&
    props.modelValue.bottom === props.modelValue.left,
);

const locked = ref(isUniform.value);

watch(isUniform, (uniform) => {
  if (!uniform && locked.value) {
    locked.value = false;
  }
});

function updateValue(direction: keyof SpacingValue, delta: number): void {
  const currentValue = props.modelValue[direction];
  const newValue = Math.max(0, currentValue + delta);

  if (locked.value) {
    emit("update:modelValue", {
      top: newValue,
      right: newValue,
      bottom: newValue,
      left: newValue,
    });
  } else {
    emit("update:modelValue", {
      ...props.modelValue,
      [direction]: newValue,
    });
  }
}

function setDirectValue(direction: keyof SpacingValue, value: number): void {
  const newValue = Math.max(0, value);

  if (locked.value) {
    emit("update:modelValue", {
      top: newValue,
      right: newValue,
      bottom: newValue,
      left: newValue,
    });
  } else {
    emit("update:modelValue", {
      ...props.modelValue,
      [direction]: newValue,
    });
  }
}

function toggleLock(): void {
  locked.value = !locked.value;
  if (locked.value) {
    const value = props.modelValue.top;
    emit("update:modelValue", {
      top: value,
      right: value,
      bottom: value,
      left: value,
    });
  }
}

const stepperBtnClass =
  "tpl:flex tpl:items-center tpl:justify-center tpl:w-8 tpl:h-8 tpl:text-[var(--tpl-text-muted)] tpl:bg-[var(--tpl-bg)] tpl:border tpl:border-[var(--tpl-border)] tpl:cursor-pointer tpl:transition-all tpl:duration-[120ms] tpl:ease-[cubic-bezier(0.16,1,0.3,1)] tpl:hover:bg-[var(--tpl-bg-hover)] tpl:hover:text-[var(--tpl-text)] tpl:active:bg-[var(--tpl-bg-active)]";
const inputClass =
  "tpl:w-10 tpl:h-8 tpl:text-center tpl:text-xs tpl:font-medium tpl:border-y tpl:border-x-0 tpl:border-[var(--tpl-border)] tpl:text-[var(--tpl-text)] tpl:bg-[var(--tpl-bg)] tpl:outline-none tpl:transition-all tpl:duration-[120ms] tpl:focus:border-[var(--tpl-primary)] tpl:focus:shadow-[var(--tpl-ring)]";
</script>

<template>
  <FieldRow class="spacing-control" :path="path" :label="label">
    <template #label-actions>
      <slot name="label-actions" />
    </template>
    <div class="tpl:flex tpl:flex-col tpl:items-center tpl:gap-1.5">
      <!-- Top -->
      <div class="tpl:flex tpl:items-center">
        <button
          type="button"
          :aria-label="t.spacingControl.decreaseTop"
          :class="[stepperBtnClass, 'tpl:rounded-l-[var(--tpl-radius-sm)]']"
          @click="updateValue('top', -1)"
        >
          <Minus :size="12" :stroke-width="2" />
        </button>
        <input
          type="number"
          :class="inputClass"
          :value="modelValue.top"
          :aria-label="t.spacingControl.top"
          min="0"
          @input="
            setDirectValue(
              'top',
              Number(($event.target as HTMLInputElement).value),
            )
          "
        />
        <button
          type="button"
          :aria-label="t.spacingControl.increaseTop"
          :class="[stepperBtnClass, 'tpl:rounded-r-[var(--tpl-radius-sm)]']"
          @click="updateValue('top', 1)"
        >
          <Plus :size="12" :stroke-width="2" />
        </button>
      </div>

      <!-- Middle row: Left - Lock - Right -->
      <div class="tpl:flex tpl:items-center tpl:gap-2">
        <!-- Left -->
        <div class="tpl:flex tpl:items-center">
          <button
            type="button"
            :aria-label="t.spacingControl.decreaseLeft"
            :class="[stepperBtnClass, 'tpl:rounded-l-[var(--tpl-radius-sm)]']"
            @click="updateValue('left', -1)"
          >
            <Minus :size="12" :stroke-width="2" />
          </button>
          <input
            type="number"
            :class="inputClass"
            :value="modelValue.left"
            :aria-label="t.spacingControl.left"
            min="0"
            @input="
              setDirectValue(
                'left',
                Number(($event.target as HTMLInputElement).value),
              )
            "
          />
          <button
            type="button"
            :aria-label="t.spacingControl.increaseLeft"
            :class="[stepperBtnClass, 'tpl:rounded-r-[var(--tpl-radius-sm)]']"
            @click="updateValue('left', 1)"
          >
            <Plus :size="12" :stroke-width="2" />
          </button>
        </div>

        <!-- Lock button -->
        <button
          type="button"
          class="tpl:flex tpl:h-8 tpl:w-8 tpl:cursor-pointer tpl:items-center tpl:justify-center tpl:rounded-[var(--tpl-radius-sm)] tpl:border tpl:transition-all tpl:duration-[120ms] tpl:ease-[cubic-bezier(0.16,1,0.3,1)]"
          :class="
            locked
              ? 'tpl:border-[var(--tpl-primary)] tpl:bg-[var(--tpl-primary-subtle)] tpl:text-[var(--tpl-primary)]'
              : 'tpl:border-[var(--tpl-border)] tpl:bg-[var(--tpl-bg)] tpl:text-[var(--tpl-text-muted)] tpl:hover:bg-[var(--tpl-bg-hover)]'
          "
          :aria-label="
            locked ? t.spacingControl.unlock : t.spacingControl.lockAll
          "
          :title="locked ? t.spacingControl.unlock : t.spacingControl.lockAll"
          @click="toggleLock"
        >
          <Lock v-if="locked" :size="14" :stroke-width="2" />
          <LockOpen v-else :size="14" :stroke-width="2" />
        </button>

        <!-- Right -->
        <div class="tpl:flex tpl:items-center">
          <button
            type="button"
            :aria-label="t.spacingControl.decreaseRight"
            :class="[stepperBtnClass, 'tpl:rounded-l-[var(--tpl-radius-sm)]']"
            @click="updateValue('right', -1)"
          >
            <Minus :size="12" :stroke-width="2" />
          </button>
          <input
            type="number"
            :class="inputClass"
            :value="modelValue.right"
            :aria-label="t.spacingControl.right"
            min="0"
            @input="
              setDirectValue(
                'right',
                Number(($event.target as HTMLInputElement).value),
              )
            "
          />
          <button
            type="button"
            :aria-label="t.spacingControl.increaseRight"
            :class="[stepperBtnClass, 'tpl:rounded-r-[var(--tpl-radius-sm)]']"
            @click="updateValue('right', 1)"
          >
            <Plus :size="12" :stroke-width="2" />
          </button>
        </div>
      </div>

      <!-- Bottom -->
      <div class="tpl:flex tpl:items-center">
        <button
          type="button"
          :aria-label="t.spacingControl.decreaseBottom"
          :class="[stepperBtnClass, 'tpl:rounded-l-[var(--tpl-radius-sm)]']"
          @click="updateValue('bottom', -1)"
        >
          <Minus :size="12" :stroke-width="2" />
        </button>
        <input
          type="number"
          :class="inputClass"
          :value="modelValue.bottom"
          :aria-label="t.spacingControl.bottom"
          min="0"
          @input="
            setDirectValue(
              'bottom',
              Number(($event.target as HTMLInputElement).value),
            )
          "
        />
        <button
          type="button"
          :aria-label="t.spacingControl.increaseBottom"
          :class="[stepperBtnClass, 'tpl:rounded-r-[var(--tpl-radius-sm)]']"
          @click="updateValue('bottom', 1)"
        >
          <Plus :size="12" :stroke-width="2" />
        </button>
      </div>
    </div>
  </FieldRow>
</template>

<style scoped>
input[type="number"]::-webkit-outer-spin-button,
input[type="number"]::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

input[type="number"] {
  -moz-appearance: textfield;
}
</style>
