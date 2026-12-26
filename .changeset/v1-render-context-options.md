---
"@templatical/renderer": major
"@templatical/editor": major
---

Breaking changes:

- `RenderOptions.defaultFallbackFont` → `RenderOptions.defaultFallback`, the name `init({ fonts: { defaultFallback } })` and `RenderPayload.fonts.defaultFallback` already use, so a backend passes the payload's value straight through.
- `RenderContext` is exported from `@templatical/renderer` as a type only, so `new RenderContext(...)` no longer compiles against the public entry: a `blockRenderers` callback receives its context. The context's `defaultFallbackFont` field → `defaultFallback`. `RenderContextOptions` is exported only because the class type names its constructor argument; the renderer builds every context itself.
