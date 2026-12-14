import { computed, type Ref } from "vue";
import {
  applyMobileOverrides,
  defaultLocaleOf,
  localeCoverage,
  localizeBlock,
  resolveLocale,
  type Block,
  type CustomBlockDefinition,
  type ViewportSize,
} from "@templatical/types";
import type { BaseEditorReturn } from "./useEditorCore";

/**
 * Project display values while leaving the shared tree available to actions:
 * the active language, then, in the mobile viewport, each block's `mobile`
 * values on the fields they replace. Core's `updateBlock` routes edits made
 * against this view back the same way.
 */
export function useLocalizedDisplay(
  editor: Pick<BaseEditorReturn, "content" | "activeLocale"> & {
    state?: { readonly viewport: ViewportSize };
    viewport?: Readonly<Ref<ViewportSize | undefined>>;
  },
) {
  const content = computed(() => {
    const base = editor.content.value;
    const locale = editor.activeLocale?.value;
    return locale ? resolveLocale(base, locale) : base;
  });
  // Settings project on their own, so reading them doesn't project every block.
  const settings = computed(() => {
    const base = editor.content.value;
    const locale = editor.activeLocale?.value;
    return locale
      ? resolveLocale({ blocks: [], settings: base.settings }, locale).settings
      : base.settings;
  });
  function displayBlock(block: Block): Block {
    const locale = editor.activeLocale?.value;
    const localized = locale
      ? localizeBlock(block, locale, defaultLocaleOf(editor.content.value))
      : block;
    const viewport = editor.viewport
      ? editor.viewport.value
      : editor.state?.viewport;
    return viewport === "mobile" ? applyMobileOverrides(localized) : localized;
  }
  return { content, settings, displayBlock };
}

/** The active language view's coverage; `null` in the default view. */
export function useActiveLocaleCoverage(
  editor: Pick<BaseEditorReturn, "content" | "activeLocale">,
  definitions: readonly CustomBlockDefinition[],
) {
  return computed(() => {
    const source = defaultLocaleOf(editor.content.value);
    const active = editor.activeLocale?.value ?? source;
    return active === source
      ? null
      : localeCoverage(editor.content.value, active, definitions);
  });
}
