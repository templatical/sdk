---
"@templatical/editor": major
"@templatical/types": major
"@templatical/media-library": major
---

Breaking changes:

- `--tpl-primary-light` → `--tpl-primary-subtle`. Before: `--tpl-primary-light`, `--tpl-chrome-primary-light`, `--tpl-user-primary-light`, `--tpl-user-dark-primary-light`. After: the same names with `-subtle`. The colour is unchanged.
- `--tpl-secondary-light` → `--tpl-secondary-subtle`. Before: `--tpl-secondary-light`, `--tpl-user-secondary-light`, `--tpl-user-dark-secondary-light`. After: the same names with `-subtle`. Secondary has no `--tpl-chrome-*` alias.
- `--tpl-success-light` → `--tpl-success-subtle`. Before: `--tpl-success-light`, `--tpl-user-success-light`, `--tpl-user-dark-success-light`. After: the same names with `-subtle`.
- `--tpl-warning-light` → `--tpl-warning-subtle`. Before: `--tpl-warning-light`, `--tpl-user-warning-light`, `--tpl-user-dark-warning-light`. After: the same names with `-subtle`.
- `--tpl-danger-light` → `--tpl-danger-subtle`. Before: `--tpl-danger-light`, `--tpl-user-danger-light`, `--tpl-user-dark-danger-light`. After: the same names with `-subtle`.
- `--tpl-border-light` → `--tpl-border-subtle`. Before: `--tpl-border-light`, `--tpl-chrome-border-light`, `--tpl-user-border-light`, `--tpl-user-dark-border-light`. After: the same names with `-subtle`.
- `ThemeOverrides.primaryLight` → `primarySubtle`. Before: `{ primaryLight: "…" }`. After: `{ primarySubtle: "…" }`.
- `ThemeOverrides.secondaryLight` → `secondarySubtle`. Before: `{ secondaryLight: "…" }`. After: `{ secondarySubtle: "…" }`.
- `ThemeOverrides.successLight` → `successSubtle`. Before: `{ successLight: "…" }`. After: `{ successSubtle: "…" }`.
- `ThemeOverrides.warningLight` → `warningSubtle`. Before: `{ warningLight: "…" }`. After: `{ warningSubtle: "…" }`.
- `ThemeOverrides.dangerLight` → `dangerSubtle`. Before: `{ dangerLight: "…" }`. After: `{ dangerSubtle: "…" }`.
- `ThemeOverrides.borderLight` → `borderSubtle`. Before: `{ borderLight: "…" }`. After: `{ borderSubtle: "…" }`.
- `theme` → `themeOverrides` on `init()`. Before: `init({ theme: { primary: "…" } })`. After: `init({ themeOverrides: { primary: "…" } })`. `uiTheme` and `setUiTheme` are unchanged.
- Newly overridable `ThemeOverrides` keys, each a `string`: `baseSize`, `fontFamily`, `onPrimary`, `overlay`, `panelTransition`, `radius`, `radiusLg`, `radiusSm`, `ring`, `shadow`, `shadowLg`, `shadowMd`, `shadowSm`, `shadowXl`, `transition`. Before: the 22 colour and canvas keys. After: every non-`dark-` `--tpl-user-*` hook the editor stylesheet reads.
- `--tpl-user-dark-on-primary`. Before: the dark block did not redeclare `--tpl-on-primary`, so `--tpl-user-on-primary` also painted dark mode. After: `.tpl[data-tpl-theme="dark"]` sets `--tpl-on-primary: var(--tpl-user-dark-on-primary, var(--tpl-bg))`. With neither variable set, dark mode still falls back to `var(--tpl-bg)` and renders as before. A light-only `--tpl-user-on-primary` no longer affects dark mode.
