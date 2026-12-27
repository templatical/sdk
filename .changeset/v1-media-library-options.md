---
"@templatical/media-library": major
---

Breaking changes:

- `init({ locale })` → `init({ uiLocale })`, the name the editor's `init({ uiLocale })` uses for the UI language.
- `init({ theme: { primaryColor, borderRadius } })` → `init({ themeOverrides: { primary, radius } })`, typed as the new exported `MediaThemeOverrides` (`Pick<ThemeOverrides, "primary" | "radius">`). `radius` is a CSS length string such as `"8px"`, not a number of pixels; the small and large radii follow it.
- `instance.setTheme(theme)` → `instance.setThemeOverrides(overrides)`. It replaces the overrides it set before: a key left out goes back to the stock value. A host's own inline `--tpl-user-*` properties on the container are left alone.
- `MediaLibraryModal` prop `locale` → `uiLocale`.
- `MediaLibraryModal` prop `uiTheme: string` → `uiTheme: "light" | "dark"`, the resolved theme. A host with an `"auto"` setting resolves it before passing it.
