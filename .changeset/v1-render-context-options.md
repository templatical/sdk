---
"@templatical/renderer": major
"@templatical/editor": major
---

Breaking changes:

- `RenderOptions.defaultFallbackFont` → `RenderOptions.defaultFallback`, the name `init({ fonts: { defaultFallback } })` and `RenderPayload.fonts.defaultFallback` already use, so a backend passes the payload's value straight through.
- The `RenderContext` constructor's 12 positional arguments → one `RenderContextOptions` object: `new RenderContext({ containerWidth, customFonts, defaultFallback, … })`. `RenderContext` is exported as a type only, as before, so a consumer never constructs one: a `blockRenderers` callback receives its context.
- `RenderContext.defaultFallbackFont` → `RenderContext.defaultFallback`, read from the context a `blockRenderers` callback receives.
