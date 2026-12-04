---
"@templatical/import-easy-email-pro": patch
---

Fix `@templatical/import-easy-email-pro` defects found in a full review of the package:

- Malformed `children` or `data.variables` lists get the importer's invalid-template error or are skipped, instead of throwing a `TypeError`. A page variable named `__proto__` resolves.
- Non-finite px values (`1e309px`) and a unit-only `%` take their fallbacks instead of becoming `Infinity` or `0%`.
- A `padding` shorthand expands before side overrides, so `padding: "10px 20px"` no longer imports as zero padding.
- A leaf that declares a condition keeps its content and reports the dropped condition, at the top level and inside a column; any node that converts from its own attributes or data (an image, a divider, a table, an unknown type's HTML fallback) converts even with no children.
- A page band's `data.content` is validated even when the band has no `children`.
- Social platforms match whole domain labels, read before any `/`, `?` or `#`, so a custom icon on an unrelated host keeps its image and `facebook.com?ref=email` is still Facebook.
- An unstyled outer band no longer erases a styled inner wrapper, and each dropped inner wrapper's note stays with its own section; a sole narrower group reports its width loss.
- Countdown overlays take the countdown's visibility, a tiny percentage image keeps at least 1px, block HTML stays out of a styled `<p>`, and an `html-block-node` tag name is validated.
- A `marketing-countdown` with no GIF `src` and no overlay text is reported `skipped` instead of disappearing without a report entry.
