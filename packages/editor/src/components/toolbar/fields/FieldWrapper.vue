<script setup lang="ts">
import { generateId } from "@templatical/types";
import { computed } from "vue";
import { labelClass } from "../../../constants/styleConstants";
import FieldLabel from "./FieldLabel.vue";

const props = defineProps<{
  label: string;
  hideLabel?: boolean;
  required?: boolean;
  readOnly?: boolean;
  /** Id an outer label already owns. Omitted, this field mints its own. */
  controlId?: string;
  /**
   * Point this label at the control. Off unless the control binds the id,
   * so a field whose control cannot take one does not advertise a missing target.
   */
  associate?: boolean;
}>();

const inputId = computed(() => props.controlId ?? `tpl-field-${generateId()}`);

// A visible label is the accessible name. A hidden one is too, unless an
// outer label passed the id and already names the control, including its
// required and read-only text.
const accessibleName = computed(() =>
  props.hideLabel && props.controlId === undefined ? props.label : undefined,
);
</script>

<template>
  <div class="tpl:mb-3.5">
    <label
      v-if="!hideLabel"
      :class="labelClass"
      :for="associate ? inputId : undefined"
    >
      <FieldLabel :label="label" :required="required" :read-only="readOnly" />
    </label>
    <slot :control-id="inputId" :accessible-name="accessibleName" />
  </div>
</template>
