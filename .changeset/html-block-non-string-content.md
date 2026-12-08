---
"@templatical/editor": patch
---

Treat a non-string HTML block `content` as empty on the canvas. Stored or imported JSON can hold `null` or another non-string there. The renderer already exported it as an empty block, but the canvas threw while drawing it. The block now shows its empty state in the editor and draws nothing in previews.
