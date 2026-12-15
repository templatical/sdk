---
"@templatical/import-beefree": patch
---

Keep a row's full-width band when it is the same colour as the row's content. A row whose `container.style` and `content.style` share a `background-color` lost its band, so the colour covered only the content box and the page background showed either side: a black ticket on a white page had white strips at both edges. The band is now kept as `wrapper.backgroundColor` with `fullWidth: true` whenever the page background differs. A band the colour of both the content and the page is still left off, since it draws nothing. On a row with a content background image, the matching band is left off with a warning, because Outlook on Windows paints a band colour over the row's image.
