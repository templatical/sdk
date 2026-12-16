---
"@templatical/editor": patch
---

Fix moving a section on the canvas by its drag handle: released over another section, it snapped back to where it was instead of moving (#1527). Section columns read the dragged block's type from the list item Sortable passes them, and the canvas item declared none, so every column took the drop line and the move was then refused. Every draggable item now declares the block type it is or inserts as `data-drag-type`, and a column refuses an item that declares no type.
