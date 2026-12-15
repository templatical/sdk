---
"@templatical/import-beefree": patch
---

Request bold and italics for a Google Fonts family that names no styles. Beefree lists web fonts as `https://fonts.googleapis.com/css?family=Montserrat`, which serves weight 400 only, so `<strong>` text rendered regular wherever the font loaded. On a `fonts.googleapis.com` `/css` or `/css2` URL, such a family is now returned in `customFonts` with regular, bold and both italics (`css?family=Montserrat:400,400i,700,700i`, or `:ital,wght@0,400;0,700;1,400;1,700` on `css2`), so its URL can differ from the source's `page.body.webFonts[].url`. A family that names its styles, and any other URL, is kept as written.

Keep a row's own padding. `content.style` `padding-top`, `padding-right`, `padding-bottom` and `padding-left` were dropped, so a footer band that pads its columns collapsed to the height of its text. The padding now becomes the section padding, and modules are sized inside it: a multi-column row lays its columns out within it, and a single-column row adds its column's padding to it.
