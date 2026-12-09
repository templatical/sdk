<script setup lang="ts">
import type { Component } from "vue";
import { computed } from "vue";

export interface PillOption {
  value: string;
  label: string;
  icon?: Component;
  /** Shown but not selectable. */
  disabled?: boolean;
}

const props = defineProps<{
  options: PillOption[];
  modelValue: string;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

const selectedIndex = computed(() =>
  props.options.findIndex((o) => o.value === props.modelValue),
);

const pillOffset = computed(
  () => `translateX(${Math.max(selectedIndex.value, 0) * 100}%)`,
);
</script>

<template>
  <div
    role="radiogroup"
    class="tpl:relative tpl:grid tpl:rounded-[var(--tpl-radius-sm)] tpl:p-1"
    :style="{
      gridTemplateColumns: `repeat(${options.length}, 1fr)`,
      backgroundColor: 'var(--tpl-bg-hover)',
    }"
  >
    <!-- Sliding pill — hidden when modelValue matches no option,
         otherwise it would silently sit on the first option and create
         a visual mismatch with aria-checked. -->
    <div
      v-if="selectedIndex >= 0"
      class="tpl:absolute tpl:inset-y-1 tpl:rounded-[var(--tpl-radius-sm)]"
      :style="{
        left: '4px',
        width: `calc((100% - 8px) / ${options.length})`,
        transform: pillOffset,
        backgroundColor: 'var(--tpl-bg)',
        boxShadow: 'var(--tpl-shadow)',
        transition: 'transform 120ms cubic-bezier(0.16, 1, 0.3, 1)',
      }"
    ></div>

    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="radio"
      :aria-checked="modelValue === option.value"
      :aria-label="option.label"
      :disabled="option.disabled"
      :aria-disabled="option.disabled ? 'true' : undefined"
      class="tpl:relative tpl:z-10 tpl:flex tpl:cursor-pointer tpl:disabled:cursor-not-allowed tpl:items-center tpl:justify-center tpl:gap-1 tpl:rounded-[var(--tpl-radius-sm)] tpl:border-none tpl:bg-transparent tpl:px-2.5 tpl:py-[5px] tpl:text-xs tpl:font-medium"
      :style="{
        color: option.disabled
          ? 'var(--tpl-text-dim)'
          : modelValue === option.value
            ? 'var(--tpl-primary)'
            : 'var(--tpl-text-muted)',
        transition: 'color 120ms cubic-bezier(0.16, 1, 0.3, 1)',
      }"
      :title="option.label"
      @click="option.disabled || emit('update:modelValue', option.value)"
    >
      <component
        :is="option.icon"
        v-if="option.icon"
        :size="14"
        :stroke-width="2"
      />
      <span v-else>{{ option.label }}</span>
    </button>
  </div>
</template>
