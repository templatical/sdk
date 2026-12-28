<script setup lang="ts">
import { computed, inject, ref, watch } from "vue";
import {
  readPath,
  localeCoverage,
  localeStrings,
  SYNTAX_PRESETS,
  type Block,
  type TemplateContent,
} from "@templatical/types";
import { isTranslatableHtmlPath } from "@templatical/types/internal";
import {
  EDITOR_KEY,
  ANCESTOR_HIDDEN_LOCALES_KEY,
  LOCALIZATION_KEY,
  CUSTOM_BLOCK_DEFINITIONS_KEY,
  MERGE_TAG_SYNTAX_KEY,
  type LocaleChipTarget,
} from "../../keys";
import { mergeTagsDiffer } from "../../utils/mergeTagTokens";
import LocaleStatusChip from "./LocaleStatusChip.vue";

const props = defineProps<{ block: Block }>();
const editor = inject(EDITOR_KEY, null);
const config = inject(LOCALIZATION_KEY, undefined);
const definitions = inject(CUSTOM_BLOCK_DEFINITIONS_KEY, []);
const syntax = inject(MERGE_TAG_SYNTAX_KEY, SYNTAX_PRESETS.liquid);
const ancestorHiddenLocales = inject(
  ANCESTOR_HIDDEN_LOCALES_KEY,
  computed<ReadonlySet<string>>(() => new Set()),
);
const locale = computed(() => editor?.activeLocale?.value);
const layer = computed(() =>
  locale.value ? props.block.l10n?.[locale.value] : undefined,
);
// The chip owns this block's fields, never its children or the template's settings.
const scopedContent = computed<TemplateContent>(() => ({
  schemaVersion: editor!.content.value.schemaVersion,
  blocks: [
    props.block.type === "section" || props.block.type === "wrapper"
      ? { ...props.block, children: [] }
      : props.block,
  ],
  settings: {
    locale: editor!.content.value.settings.locale,
    locales: editor!.content.value.settings.locales,
  } as TemplateContent["settings"],
}));
const coverage = computed(() =>
  editor && locale.value && !ancestorHiddenLocales.value.has(locale.value)
    ? localeCoverage(scopedContent.value, locale.value, definitions)
    : { missing: [], stale: [], translated: [] },
);
const stale = computed(() =>
  coverage.value.stale.map((id) => id.slice(props.block.id.length + 1)),
);
// Current translations whose merge tags differ from the default's, as
// `localization.merge-tags-differ` reports them. Stale fields show as stale first.
const tagsDiffer = computed(() =>
  coverage.value.translated.flatMap((id) => {
    const path = id.slice(props.block.id.length + 1);
    const base = readPath(props.block, path);
    const value = layer.value?.text?.[path]?.value;
    const format =
      props.block.type === "html" ||
      isTranslatableHtmlPath(props.block.type, path)
        ? "html"
        : "text";
    return typeof base === "string" &&
      value !== undefined &&
      mergeTagsDiffer(base, value, syntax, format)
      ? [path]
      : [];
  }),
);
// The state a jump from an Issues-panel finding asked the popover to explain.
const requested = ref<LocaleChipTarget | null>(null);
const translationStrings = computed(() =>
  editor && locale.value && !ancestorHiddenLocales.value.has(locale.value)
    ? localeStrings(scopedContent.value, locale.value, {
        syntax,
        definitions,
        doNotTranslate: config?.doNotTranslate,
        blockId: props.block.id,
        only: popoverState.value === "tags-differ" ? "all" : "gaps",
      }).strings
    : [],
);
const replacesCurrent = computed(() =>
  translationStrings.value.some(({ id }) => {
    const path = id.slice(props.block.id.length + 1);
    return (
      coverage.value.translated.includes(id) && !tagsDiffer.value.includes(path)
    );
  }),
);
const setPaths = computed(() =>
  Object.keys(layer.value?.set ?? {}).filter((path) => {
    const segments = path.split(".");
    const key = segments.pop()!;
    const parent = segments.length
      ? readPath(props.block, segments.join("."))
      : props.block;
    return Array.isArray(parent)
      ? readPath(parent, key) !== undefined
      : parent !== undefined;
  }),
);
const staleLocales = computed(() =>
  !locale.value && editor
    ? (editor.content.value.settings.locales ?? []).filter(
        (tag) =>
          !ancestorHiddenLocales.value.has(tag) &&
          localeCoverage(scopedContent.value, tag, definitions).stale.length >
            0,
      )
    : [],
);
const state = computed(() => {
  if (!locale.value) return staleLocales.value.length ? "default-stale" : null;
  if (ancestorHiddenLocales.value.has(locale.value)) return null;
  if (layer.value?.hidden) return "hidden";
  if (coverage.value.missing.length) return "missing";
  if (stale.value.length) return "stale";
  if (tagsDiffer.value.length) return "tags-differ";
  return setPaths.value.length ? "changed" : null;
});
function countOf(value: typeof state.value) {
  return value === "missing"
    ? coverage.value.missing.length
    : value === "stale"
      ? stale.value.length
      : value === "tags-differ"
        ? tagsDiffer.value.length
        : value === "default-stale"
          ? staleLocales.value.length
          : setPaths.value.length;
}
const count = computed(() => countOf(state.value));
// The badge shows one state by priority. A finding's own state replaces it in
// the popover while the block still has fields in that state.
const popoverState = computed(() =>
  requested.value && countOf(requested.value) > 0
    ? requested.value
    : state.value,
);
const popoverCount = computed(() => countOf(popoverState.value));
watch(
  [state, () => popoverState.value !== (requested.value ?? state.value)],
  () => {
    requested.value = null;
  },
);
const excerpt = computed(() => {
  const value = readPath(props.block, stale.value[0] ?? "");
  if (typeof value !== "string") return "";
  const text = value.split(/<[^>]*>/).join("");
  return Array.from(text).slice(0, 60).join("");
});
</script>

<template>
  <LocaleStatusChip
    v-if="config && state"
    :block-id="block.id"
    :state="state"
    :count="count"
    :popover-state="popoverState ?? undefined"
    :popover-count="popoverCount"
    :stale="stale"
    :tags-differ="tagsDiffer"
    :set-paths="setPaths"
    :stale-locales="staleLocales"
    :excerpt="excerpt"
    :eligible-gaps="translationStrings.length > 0"
    :translation-count="translationStrings.length"
    :eligible-ids="translationStrings.map(({ id }) => id)"
    :replaces-current="replacesCurrent"
    :editable="!!locale && config.locales.includes(locale)"
    @target="requested = $event"
  />
</template>
