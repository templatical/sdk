import type { ThemeOverrides } from "@templatical/types";
import {
  THEME_MODE_INDEPENDENT_TOKENS,
  THEME_OVERRIDE_TOKENS,
} from "@templatical/types/internal";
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
    // In dark mode a colour token takes only the dark override: inlining the
    // base value would pin the variable and stop the dark block. A token the
    // dark block never redeclares takes the dark override, else the base one.
    for (const key of Object.keys(
      THEME_OVERRIDE_TOKENS,
    ) as (keyof typeof THEME_OVERRIDE_TOKENS)[]) {
      const token = THEME_OVERRIDE_TOKENS[key];
      const value = isDark
        ? (base.dark?.[key] ??
          (THEME_MODE_INDEPENDENT_TOKENS.has(token) ? base[key] : undefined))
        : base[key];
      if (value) styles[`--tpl-${token}`] = value;
    }

    if (extraStyles) {
      Object.assign(styles, extraStyles());
    }

    return styles;
  });

  return { themeStyles };
}
