---
"@templatical/core": major
"@templatical/editor": major
---

Breaking changes:

- `EditorState.darkMode` → `EditorState.darkPreview` (`@templatical/core`).
- `useEditor().setDarkMode(value)` → `useEditor().setDarkPreview(value)` (`@templatical/core`).
- `init({ header: { darkModeToggle } })` → `init({ header: { darkPreviewToggle } })` (`@templatical/editor`); `HeaderOptions.darkModeToggle` → `HeaderOptions.darkPreviewToggle`.

The flag inverts the email on the canvas to preview it in dark mode. The editor's own light or dark chrome is `uiTheme`, which is unchanged.
