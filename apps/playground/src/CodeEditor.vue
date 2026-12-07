<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, inject, type Ref } from "vue";
import { EditorView } from "@codemirror/view";
import { EditorState, Compartment, Transaction } from "@codemirror/state";
import {
  syntaxHighlighting,
  defaultHighlightStyle,
} from "@codemirror/language";
import { codeEditorExtensions } from "@/codeEditorExtensions";
import { oneDark } from "@codemirror/theme-one-dark";

const isDark = inject<Ref<boolean>>("isDark", ref(false));

const props = withDefaults(
  defineProps<{
    modelValue: string;
    ariaLabel?: string;
    language?: "json" | "javascript";
    readOnly?: boolean;
  }>(),
  { language: "json", readOnly: false, ariaLabel: undefined },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const container = ref<HTMLElement | null>(null);
let view: EditorView | null = null;
let skipUpdate = false;
const themeConf = new Compartment();

function getThemeExtension(dark: boolean) {
  return dark ? [oneDark] : [syntaxHighlighting(defaultHighlightStyle)];
}

onMounted(() => {
  if (!container.value) return;

  view = new EditorView({
    parent: container.value,
    state: EditorState.create({
      doc: props.modelValue,
      extensions: [
        ...codeEditorExtensions({
          language: props.language,
          readOnly: props.readOnly,
          ariaLabel: props.ariaLabel,
        }),
        themeConf.of(getThemeExtension(isDark.value)),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            skipUpdate = true;
            emit("update:modelValue", update.state.doc.toString());
            skipUpdate = false;
          }
        }),
      ],
    }),
  });
});

watch(isDark, (dark) => {
  if (view) {
    view.dispatch({
      effects: themeConf.reconfigure(getThemeExtension(dark)),
    });
  }
});

watch(
  () => props.modelValue,
  (newValue) => {
    if (!view || skipUpdate) return;
    const current = view.state.doc.toString();
    if (newValue !== current) {
      // A new value from the parent (another export tab) isn't an edit, so
      // Undo must not step back into it.
      view.dispatch({
        changes: { from: 0, to: current.length, insert: newValue },
        annotations: Transaction.addToHistory.of(false),
      });
    }
  },
);

onUnmounted(() => {
  view?.destroy();
  view = null;
});
</script>

<template>
  <div
    ref="container"
    class="h-[min(480px,60vh)] border border-gray-200 rounded-lg overflow-auto text-sm dark:border-gray-700"
  />
</template>
