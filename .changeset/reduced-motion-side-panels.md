---
"@templatical/editor": patch
---

Open and close the AI and Comments panels without a slide under `prefers-reduced-motion: reduce`. The rules for it were in the stylesheet, but above the ones they override, so the panel, the properties panel and the canvas still moved for 240ms.
