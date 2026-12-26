---
"@templatical/renderer": major
"@templatical/editor": major
---

Breaking changes:

- `RenderOptions.defaultFallbackFont` → `RenderOptions.defaultFallback`, the name `init({ fonts: { defaultFallback } })` and `RenderPayload.fonts.defaultFallback` already use, so a backend passes the payload's value straight through.
- `new RenderContext(containerWidth, customFonts, defaultFallbackFont, allowHtmlBlocks, customBlockHtml, socialIconsBaseUrl, blockRenderers, contentDirection, contentWidth, documentText, columnWidths, documentLink)` → `new RenderContext({ containerWidth, customFonts, defaultFallback, allowHtmlBlocks, customBlockHtml, socialIconsBaseUrl, blockRenderers, contentDirection, contentWidth, documentText, columnWidths, documentLink })`, typed as the new exported `RenderContextOptions`. Only `containerWidth` is required; the rest default to what `renderToMjml` uses. The context's `defaultFallbackFont` field → `defaultFallback`.
