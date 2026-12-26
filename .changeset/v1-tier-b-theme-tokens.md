---
"@templatical/editor": major
"@templatical/types": major
"@templatical/media-library": major
---

Breaking changes:

- Primary tokens: `--tpl-primary-light` → `--tpl-primary-subtle`, `--tpl-chrome-primary-light` → `--tpl-chrome-primary-subtle`, `--tpl-user-primary-light` → `--tpl-user-primary-subtle`, `--tpl-user-dark-primary-light` → `--tpl-user-dark-primary-subtle`. The colour is unchanged.
- Secondary tokens: `--tpl-secondary-light` → `--tpl-secondary-subtle`, `--tpl-user-secondary-light` → `--tpl-user-secondary-subtle`, `--tpl-user-dark-secondary-light` → `--tpl-user-dark-secondary-subtle`. Secondary has no `--tpl-chrome-*` alias.
- Success tokens: `--tpl-success-light` → `--tpl-success-subtle`, `--tpl-user-success-light` → `--tpl-user-success-subtle`, `--tpl-user-dark-success-light` → `--tpl-user-dark-success-subtle`.
- Warning tokens: `--tpl-warning-light` → `--tpl-warning-subtle`, `--tpl-user-warning-light` → `--tpl-user-warning-subtle`, `--tpl-user-dark-warning-light` → `--tpl-user-dark-warning-subtle`.
- Danger tokens: `--tpl-danger-light` → `--tpl-danger-subtle`, `--tpl-user-danger-light` → `--tpl-user-danger-subtle`, `--tpl-user-dark-danger-light` → `--tpl-user-dark-danger-subtle`.
- Border tokens: `--tpl-border-light` → `--tpl-border-subtle`, `--tpl-chrome-border-light` → `--tpl-chrome-border-subtle`, `--tpl-user-border-light` → `--tpl-user-border-subtle`, `--tpl-user-dark-border-light` → `--tpl-user-dark-border-subtle`.
- `ThemeOverrides.primaryLight` → `primarySubtle`. Before: `{ primaryLight: "…" }`. After: `{ primarySubtle: "…" }`.
- `ThemeOverrides.secondaryLight` → `secondarySubtle`. Before: `{ secondaryLight: "…" }`. After: `{ secondarySubtle: "…" }`.
- `ThemeOverrides.successLight` → `successSubtle`. Before: `{ successLight: "…" }`. After: `{ successSubtle: "…" }`.
- `ThemeOverrides.warningLight` → `warningSubtle`. Before: `{ warningLight: "…" }`. After: `{ warningSubtle: "…" }`.
- `ThemeOverrides.dangerLight` → `dangerSubtle`. Before: `{ dangerLight: "…" }`. After: `{ dangerSubtle: "…" }`.
- `ThemeOverrides.borderLight` → `borderSubtle`. Before: `{ borderLight: "…" }`. After: `{ borderSubtle: "…" }`.
- `theme` → `themeOverrides` on `init()`. Before: `init({ theme: { primary: "…" } })`. After: `init({ themeOverrides: { primary: "…" } })`. The `uiTheme` config key is unchanged; the instance method `setTheme` is renamed to `setUiTheme` (see the editor-config changeset).
- Newly overridable `ThemeOverrides` keys, each a `string`: `baseSize`, `fontFamily`, `onPrimary`, `overlay`, `panelTransition`, `radius`, `radiusLg`, `radiusSm`, `ring`, `shadow`, `shadowLg`, `shadowMd`, `shadowSm`, `shadowXl`, `transition`. Before: the colour and canvas keys only. After: every non-`dark-` `--tpl-user-*` hook the editor stylesheet reads. The seven with no dark variant (`baseSize`, `fontFamily`, `radius`, `radiusSm`, `radiusLg`, `transition`, `panelTransition`) apply their base value in both modes; a `dark` value replaces it in dark mode.
- `--tpl-user-dark-on-primary`. Before: the dark block did not redeclare `--tpl-on-primary`, so `--tpl-user-on-primary` also painted dark mode. After: `.tpl[data-tpl-theme="dark"]` sets `--tpl-on-primary: var(--tpl-user-dark-on-primary, var(--tpl-bg))`. With neither variable set, dark mode still falls back to `var(--tpl-bg)` and renders as before. A light-only `--tpl-user-on-primary` no longer affects dark mode.
