---
"@templatical/import-stripo": patch
---

Fix `@templatical/import-stripo` defects found in a full review of the package:

- In plugin (editor) HTML, stripes with and without an `esd-structure` convert in document order, so a footer stripe holding only a labelled button is kept beside a structured header.
- A frame's unlabelled content beside a labelled block imports too, in source order, each with a report entry.
- An `esd-hidden` frame is excluded and reported `skipped` instead of being re-imported by the structure fallback scan.
- In compiled HTML, a `td.es-content` stripe with a nested content table and no `es-content-body` converts instead of being dropped.
- Beside a labelled block or a hidden part, unlabelled content keeps its paragraph boundaries, and escaped text such as `&lt;img&gt;` stays text.
- A labelled block inside a hidden part no longer splits the visible element around it, so that element keeps its own markup. An element that held only hidden parts imports nothing, while a video or link whose only text was hidden is kept.
