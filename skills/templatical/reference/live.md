# Live mode

**Before:** [live-setup.md](live-setup.md) — the server must already be running
**Uses:** [edit.md](edit.md) for scoped changes · [validate.md](validate.md)
before every write · [annotations.md](annotations.md) for notes the user leaves
in the browser instead of in chat
**Related:** [working-files.md](working-files.md) for which file is being served

Live mode opens the template in the **real** Templatical editor in a browser and
keeps it in sync as the user prompts, so they watch the email take shape and can
also drag-edit it directly. It's optional.

**Where it runs.** Live mode runs on the user's own machine — it keeps a
background process (the bridge) alive across turns, reaches `localhost`, and
needs the user's browser (Chrome/Edge 97+, Firefox 104+, Safari 16.4+ for the
CDN-loaded editor's default shadow mode, including rich-text editing). If your
environment can't do that (e.g. a
hosted or server-side sandbox with no local filesystem or reachable port),
tell the user live mode isn't available here and stay in build mode. Build
mode itself is unaffected.

**It adds nothing beyond the CLI itself.** The bridge — the CLI's `live`
command — uses only Node built-ins; the editor and `mjml-browser` load from
the CDN in the browser. None of that is fetched or run until live mode
actually starts.

## The prompt → live-update loop

When the user asks for a change:

1. **Check for divergence and notes first.** Read the editor's latest state
   from the bridge's `GET /content` endpoint (at the URL [live-setup.md](live-setup.md) printed,
   e.g. `http://localhost:4747/content`) → `{ divergent, content, annotations }`.
   - `divergent: false` → no in-browser hand-edits since your last write. Proceed.
   - `divergent: true` → the user hand-edited in the browser. **Ask before
     overwriting:** _"You've edited the template in the browser since I last
     updated it. Build on your browser version, or replace it with what I have?"_
     - **Browser version** → write the returned `content` (that field alone,
       not the whole response) to `.templatical/<name>.json`, then continue.
       The bridge never writes the browser copy to disk, and `edit` and
       `live reload` both use the file, so skipping this write discards the
       browser edits the user chose to keep.
     - **Replace with mine** → apply to your own version; say explicitly that
       this discards their browser edits.
   `annotations` is the queue of notes left in the browser. Applying that
   queue is [annotations.md](annotations.md), and that path keeps the browser
   copy without asking, with the same write to the working file. The question above is for every other request.
2. **Apply the change.** For a scoped edit, prefer an operation (see [Editing
   with operations](edit.md)) — `edit` validates and writes
   in one step, composing on top of whatever's currently in the working file
   rather than discarding it. After step 1 that file holds the base you chose:
   ```
   npx -y @templatical/template-tools@0.67.10 edit .templatical/<name>.json --op '<json>' --json
   ```
   For a genuine rebuild, write the regenerated document to the draft
   `.templatical/drafts/<name>.json` and **validate the draft** — never push
   invalid content to the editor:
   ```
   npx -y @templatical/template-tools@0.67.10 validate .templatical/drafts/<name>.json --json
   ```
   Move the draft over `.templatical/<name>.json` only when that exits `0`
   (`ok` is true; see [working-files.md](working-files.md)). On exit `1`,
   `ok` is false: `data.issues` names what to fix, or, when the draft isn't
   valid JSON, `error.code` is `invalid_input` and `error.message` says
   where. Fix the draft and validate again. The working file and the browser keep the last valid
   version.
3. **Push the write** to the browser:
   ```
   npx -y @templatical/template-tools@0.67.10 live reload --json
   ```
   The page updates live (over Server-Sent Events) — no refresh. A plain
   reload leaves notes in place. Pass `--consume-annotations` only when
   applying the queue, as [annotations.md](annotations.md) describes:
   ```
   npx -y @templatical/template-tools@0.67.10 live reload --consume-annotations --json
   ```

## Export

The page's **Export** button opens a modal with **JSON / MJML / HTML** tabs
(HTML compiles in-browser via `mjml-browser`, loaded on demand) — reachable
for anyone with a browser and no `npm`. You can also render either format
yourself without live mode; see [Rendering to MJML or
HTML](export.md).

## Ending live mode

Stop the bridge when the user is done (or the session ends) so no process or port
is orphaned:

```
npx -y @templatical/template-tools@0.67.10 live stop --json
```

## Notes & limits

- **`.templatical/` is a working directory** — it holds the shared template and
  the bridge's pidfile. Suggest the user add `.templatical/` to their project's
  `.gitignore` (don't edit their `.gitignore` without asking).
- **Local and single-user.** This is an ephemeral local bridge (no accounts,
  no persistence, no multi-user). Live collaboration over a host backend is
  `init({ collaboration })`, documented in [providers.md](providers.md).
- **`html` blocks run as-is** in the preview (the editor sanitizes rich text, but
  raw `html` blocks are not sanitized). It's the user's own local content, but be
  aware the preview executes it.
- The CDN editor the live harness loads is pinned to a version whose block
  model matches `reference/schema.json` — kept in sync automatically at
  release time, so the live editor and this skill's schema never drift apart.

## A shell around the email

View-in-browser, an imprint or legal footer, a company address, an unsubscribe
line, a mat, or a card around the message are not blocks in the working
template. They are `init({ layout })`: one `slot`, and a `wrapper` around that
slot when the email sits on a card. `sectionWrapper: false` goes with the card,
so an author section does not nest `mj-wrapper`.

This page calls `init()` with the working template only, and `live reload`
only pushes that file. The open editor will not show the shell. Say that, hand
back the layout document, and point at [integrate.md](integrate.md). Do not
edit the CLI, the live harness, or the docs to make this preview render it.
