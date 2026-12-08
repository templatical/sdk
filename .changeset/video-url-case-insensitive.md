---
"@templatical/types": patch
"@templatical/renderer": patch
"@templatical/editor": patch
---

A YouTube or Vimeo URL with an upper-case scheme or host, such as `HTTPS://WWW.YOUTUBE.COM/watch?v=…` pasted from the address bar, now renders in the email. The canvas already showed its thumbnail, but the renderer matched hosts case-sensitively and left the video out of the sent email. The editor and the renderer now share one parser, `parseVideoUrl` and `getVideoThumbnail` in `@templatical/types`, so the canvas, previews and email agree on which videos appear. The parser now also checks the actual host: a look-alike such as `https://notyoutube.com/watch?v=…` no longer gets a YouTube thumbnail, and a subdomain (`m.youtube.com`, `player.vimeo.com`), a `youtube-nocookie.com` embed or a `watch` link with `v` after another parameter now does.
