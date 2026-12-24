import type { ThemeOverrides } from "@templatical/types";
import { THEME_OVERRIDE_TOKENS } from "@templatical/types/internal";
import { computed, type ComputedRef, type Ref } from "vue";

export interface UseThemeStylesOptions {
  themeOverrides: Ref<ThemeOverrides>;
  resolvedTheme: ComputedRef<string>;
  extraStyles?: () => Record<string, string>;
}

export interface UseThemeStylesReturn {
  themeStyles: ComputedRef<Record<string, string>>;
}

export function useThemeStyles({
  themeOverrides,
  resolvedTheme,
  extraStyles,
}: UseThemeStylesOptions): UseThemeStylesReturn {
  const themeStyles = computed(() => {
    const styles: Record<string, string> = {};
    const base = themeOverrides.value;
    const isDark = resolvedTheme.value === "dark";
    // In dark mode, only apply consumer's dark overrides as inline styles.
    // Base (light) overrides must NOT be inlined — they'd pin CSS variables to
    // light values and prevent the CSS [data-tpl-theme="dark"] block from working.
    const overrides = isDark ? base.dark : base;

    if (overrides) {
      for (const key of Object.keys(
        THEME_OVERRIDE_TOKENS,
      ) as (keyof typeof THEME_OVERRIDE_TOKENS)[]) {
        const value = overrides[key];
        if (value) styles[`--tpl-${THEME_OVERRIDE_TOKENS[key]}`] = value;
      }
    }

    if (extraStyles) {
      Object.assign(styles, extraStyles());
    }

    return styles;
  });

  return { themeStyles };
}
