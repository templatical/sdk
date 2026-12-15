---
"@templatical/import-beefree": patch
---

Keep a row's own padding. `content.style` `padding-top`, `padding-right`, `padding-bottom` and `padding-left` were dropped, so a footer band that pads its columns collapsed to the height of its text. The padding now becomes the section padding: a multi-column row lays its columns out inside it, and a single-column row adds its column's padding to it.

Request bold and italics for a Google Fonts family that names no styles. Beefree lists web fonts as `https://fonts.googleapis.com/css?family=Montserrat`, which serves weight 400 only, so `<strong>` text rendered regular wherever the font loaded. `customFonts` now returns such a family as `css?family=Montserrat:400,400i,700,700i` (`:ital,wght@0,400;0,700;1,400;1,700` on a `css2` URL); a family that names its styles, and any other URL, is kept as written.
