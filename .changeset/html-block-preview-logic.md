---
"@templatical/editor": patch
---

HTML block live preview no longer paints Twig or Liquid logic as canvas text, and a wide table is no longer clipped on the left. A block that only sets variables or loops shows a compact logic placeholder. Statements and comments are removed from the preview copy; the stored block and the export stay as written. The preview frame also shrinks when its content gets shorter.
