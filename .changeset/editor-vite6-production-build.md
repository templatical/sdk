---
"@templatical/editor": patch
---

Fix two `@templatical/editor` defects that appear only in an app's Vite 6 production build:

- Custom blocks render again. Vite 6 narrowed the editor's `liquidjs` import to `parseAndRender`, so every custom block showed `Render error: <type>` on the canvas and in `toMjml()` / `toHtml()` output, with `TypeError: e.Liquid is not a constructor` in the console.
- Without `@templatical/quality` installed, the editor no longer logs `TypeError: lintTemplate is not a function` when lint options change (for example on `setContent()`). Vite's build resolves the omitted optional peer to an empty module, which the editor now treats like a missing package: the Issues panel stays off.
