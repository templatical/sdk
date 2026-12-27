# Countdown image endpoint

This Node server turns a `CountdownBlock` URL into a GIF for an email image. It requires the Node.js version in `package.json`'s `engines` field; the `dev` script runs TypeScript directly through Node's type stripping. It uses one bundled font for every label; the block's `fontFamily` is not read. `assets/NotoSansJP-subset.ttf` is Noto Sans JP cut down to printable ASCII and the characters of the SDK's default countdown labels and expired messages in its supported locales, so the file stays small. Characters outside that set draw as empty boxes: to use other labels, replace the file with a font that covers them. The font is licensed under the SIL Open Font License in [`assets/OFL.txt`](assets/OFL.txt).

## Run

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:21746/countdown.gif?targetDate=2030-12-24T18%3A00&timezone=Europe%2FBerlin`. Set `PORT` to change the port. `npm run build`, `npm run typecheck`, and `npm start` exercise the compiled server.

Pass the countdown block's image fields as query parameters from `imageUrl(block)`. Booleans are `true` or `false`; omitted fields use `createCountdownBlock()` defaults. The GIF plays once: up to 60 one-second frames, ending on the expired frame when expiry occurs within that frame window. An already expired target returns one frame; `hideOnExpiry=true` returns one transparent pixel. The server returns 400 for invalid dates, timezones, or values outside its limits.

Limits: the query string is at most 2,048 characters; dates are from 2000 through 2100; labels are at most 32 characters each; the expiry message is at most 100 characters; font sizes are clamped to 8–72 px for digits and 8–32 px for labels. The measured canvas must be at most 1,200 × 160 pixels. Colors take the spellings a Templatical editor stores, plus the shorter hex forms: `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(r, g, b)`, `rgba(r, g, b, a)` and `transparent` (channels 0–255, alpha 0–1, case-insensitive; see `src/colors.ts`). GIF transparency is one bit, so a digit background with alpha below 1 draws pixels under half alpha as transparent and the rest opaque. The digit background is read from `digitBackgroundColor`, or from the 0.x name `backgroundColor` when that is absent, because GIF URLs in emails already sent keep the old name. The public cache lifetime is one second so a newly opened image does not lag by a full minute.

This example reads public query parameters. For production, follow the [guide's block lookup and signed URL patterns](https://docs.templatical.com/guide/countdown#image-endpoint-security), including private, uncached editor previews. Never fetch `expiredImageUrl` from this endpoint.
