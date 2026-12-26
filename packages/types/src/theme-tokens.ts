/**
 * Public `themeOverrides` contract. Written as an interface, not a mapped
 * type over `THEME_OVERRIDE_TOKENS`: declaration emit would keep
 * `keyof typeof THEME_OVERRIDE_TOKENS`, and that const stays on
 * `@templatical/types/internal`. The const's `satisfies` clause is what
 * keeps the two lists the same.
 */
export interface ThemeOverrides {
  baseSize?: string;
  bg?: string;
  bgElevated?: string;
  bgHover?: string;
  bgActive?: string;
  border?: string;
  borderSubtle?: string;
  text?: string;
  textMuted?: string;
  textDim?: string;
  primary?: string;
  primaryHover?: string;
  primarySubtle?: string;
  onPrimary?: string;
  secondary?: string;
  secondaryHover?: string;
  secondarySubtle?: string;
  success?: string;
  successSubtle?: string;
  warning?: string;
  warningSubtle?: string;
  danger?: string;
  dangerSubtle?: string;
  canvasBg?: string;
  radius?: string;
  radiusSm?: string;
  radiusLg?: string;
  fontFamily?: string;
  shadowSm?: string;
  shadow?: string;
  shadowMd?: string;
  shadowLg?: string;
  shadowXl?: string;
  overlay?: string;
  ring?: string;
  transition?: string;
  panelTransition?: string;
  dark?: Omit<ThemeOverrides, "dark">;
}

/**
 * CamelCase `themeOverrides` key → kebab token.
 *
 * `bgElevated` inlines `--tpl-bg-elevated` and the stylesheet reads
 * `--tpl-user-bg-elevated`. Dark mode reads `--tpl-user-dark-bg-elevated`
 * from `themeOverrides.dark`. Every non-`dark-` `--tpl-user-*` hook in the
 * editor stylesheet is a row. Chrome aliases (`--tpl-chrome-*`) are not
 * host hooks.
 */
export const THEME_OVERRIDE_TOKENS = {
  baseSize: "base-size",
  bg: "bg",
  bgElevated: "bg-elevated",
  bgHover: "bg-hover",
  bgActive: "bg-active",
  border: "border",
  borderSubtle: "border-subtle",
  text: "text",
  textMuted: "text-muted",
  textDim: "text-dim",
  primary: "primary",
  primaryHover: "primary-hover",
  primarySubtle: "primary-subtle",
  onPrimary: "on-primary",
  secondary: "secondary",
  secondaryHover: "secondary-hover",
  secondarySubtle: "secondary-subtle",
  success: "success",
  successSubtle: "success-subtle",
  warning: "warning",
  warningSubtle: "warning-subtle",
  danger: "danger",
  dangerSubtle: "danger-subtle",
  canvasBg: "canvas-bg",
  radius: "radius",
  radiusSm: "radius-sm",
  radiusLg: "radius-lg",
  fontFamily: "font-family",
  shadowSm: "shadow-sm",
  shadow: "shadow",
  shadowMd: "shadow-md",
  shadowLg: "shadow-lg",
  shadowXl: "shadow-xl",
  overlay: "overlay",
  ring: "ring",
  transition: "transition",
  panelTransition: "panel-transition",
} as const satisfies Record<keyof Omit<ThemeOverrides, "dark">, string>;

/**
 * Tokens the dark block doesn't redeclare: no `--tpl-user-dark-*` hook reads
 * them. A base `themeOverrides` value for one of these applies in both modes,
 * because inlining it in dark mode pins nothing the dark palette sets.
 */
export const THEME_MODE_INDEPENDENT_TOKENS: ReadonlySet<string> = new Set([
  "base-size",
  "font-family",
  "panel-transition",
  "radius",
  "radius-lg",
  "radius-sm",
  "transition",
]);
