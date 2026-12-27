---
"@templatical/renderer": major
"@templatical/editor": major
---

Breaking changes:

- `RenderOptions.defaultFallbackFont` → `RenderOptions.defaultFallback`, the name `init({ fonts: { defaultFallback } })` and `RenderPayload.fonts.defaultFallback` already use, so a backend passes the payload's value straight through.
- Internal: the `RenderContext` constructor takes one `RenderContextOptions` object instead of 12 positional arguments. `RenderContext` is exported as a type only, as before, so no consumer constructs one and nothing changes for callers: a `blockRenderers` callback receives its context.
- `RenderContext.defaultFallbackFont` → `RenderContext.defaultFallback`, read from the context a `blockRenderers` callback receives.
