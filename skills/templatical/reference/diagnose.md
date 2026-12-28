# Diagnosing an existing integration

For a missing countdown palette item, check `init({ countdown: { imageUrl } })`
before `paletteBlocks`; the provider gates insertion. For an unrenderable
countdown in MJML, check that `imageUrl` returns a non-empty URL and that the
local render path is in use. Headless callers need
`blockRenderers.countdown: (block) => renderCountdownImage(block, imageUrl(block))`.
Fetch `guide/countdown` through [docs.md](docs.md); check `editor.toMjml()`
for `<mj-image src="…">`. A canvas image load failure falls back to the CSS
preview, so inspect the image URL too.

For missing or clipped host header controls, read `header.actions`, the
element's placement and `data-tpl-compact` CSS, then fetch
`api/editor#header-actions` through [docs.md](docs.md). The element belongs to
the host: a framework must not reconcile it as a child elsewhere. A menu
inside the header should portal to `document.body` or use absolute positioning;
`position: fixed` is clipped at the editor edge in Safari. Check toggle opt-outs
before investigating a missing Preview, dark-mode or viewport control.

For a missing Mobile settings section, check `chrome.mobileOverrides` through [integrate.md](integrate.md)'s Host capability map and fetch `api/editor#mobile-overrides` through [docs.md](docs.md).

For template language versions, `localization`, disabled versions, locale locks or missing/stale translations, follow [localize.md](localize.md). It owns the compatibility rule (no template migration, one version for every `@templatical/*` package) and the `validate --locale` check.

For `translation`, Translate availability, provider errors or tag masking, follow [localize.md](localize.md) and fetch `backend/translation` through [docs.md](docs.md). Check `translation`, `localization` and an enabled non-default language view before changing the backend. Verify mask placeholders and run `runTranslationConformance` for backend conformance; then validate the saved language with `validate --locale de`.

For brand names changing during Translate, use `localization.doNotTranslate` from [providers.md](providers.md) and the [localize.md](localize.md) round trip; pass the same list to both strings helpers. Fetch `backend/translation` for matching and limits, then check that the provider sees a placeholder and the saved field keeps the term.

For an agent's MCP edit that doesn't appear in an open editor, check whether the host has `collaboration`: without it the editor shows the change only after reloading the template, and an editor with unsaved changes overwrites it on its next save. Reloading drops the author's unsaved edits, so have them save (or copy) first and reapply after. With it, check that the MCP server stores the change as a batch at the next revision and broadcasts it with `actor.type: "mcp"`. For a refused `apply_operations`, read its `code`: `stale` means the template changed since the agent read it: re-read it and rebuild the batch. `precondition_failed`, `block_missing` and `anchor_missing` name the operation at `opIndex` whose `expect`, block id or `after` anchor doesn't match the stored template: a wrong id or expectation in the batch, an earlier operation in the same batch (each one sees the results of those before it, so deleting a block and then updating it gives `block_missing`), or a change since the read. Check that operation and the ones before it, and re-read the template if the batch was built from an old copy. An `updateBlock` or `updateSettings` with `expectNoPrune: true` also refuses with `precondition_failed` when it would drop a language's translation (the message names the locale and path, `Locale path "<path>" of "<locale>" would be dropped.`; an `updateBlock` refusal also carries the block's `blockId`, an `updateSettings` one has none); re-reading won't help, so keep the translated item or leave `expectNoPrune` off when dropping it is intended. `block_locked` means another session holds that block's lock: wait for it to be released; `template_locked` refuses a `setContent` or `setDefaultLocale` while any other session holds any lock, so wait until no other locks are held; `invalid_operation` or `invalid_template` mean the batch is wrong. Fetch `backend/mcp` and `api/operations` through [docs.md](docs.md).

**Read first:** [failure-modes.md](failure-modes.md) — the table read backwards
is the method
**Related:** [integrate.md](integrate.md) for what a correct mount looks like ·
[docs.md](docs.md) for the underlying reference ·
[version-awareness.md](version-awareness.md) for version-sensitive symptoms ·
[upgrade.md](upgrade.md) when the symptom started with a version bump

Read their `init()` call, their bundler config and their CSS setup, and match
what you find against the table before changing anything. Several of these
symptoms are indistinguishable from a broken build until you know the
signature — a sidebar whose last items and footer are cut off with no scroll
is the height-chain row in [failure-modes.md](failure-modes.md), and nothing
throws or logs to make it obvious.

No Issues tab means `@templatical/quality` is missing or was left out. Add it
to the app's dependencies to restore the Issues panel and lint badges. If it
is present, check `lint: false` and per-tool settings.

For AI assistant file attachments or screenshot/PDF import, consult [providers.md](providers.md) and fetch `backend/ai`, `api/ai-kit` and `guide/bring-your-own-ai` through [docs.md](docs.md). Check `chat` is a function, `chatAttachments` is true and a template is loaded. Text-only backends set `features: { chatAttachments: false }`; use `runAiWireConformance` to check multipart generate and upload limits. The author sends after the import picker; no automatic turn starts.

No AI assistant means `ai` is absent, `chat` is false, or `editor.load(id)` / `editor.create()` has not resolved. Check the loaded-template gate before changing the backend. No Fix with AI or Write alt text means `@templatical/quality` is missing or lint is off; also check their provider members and matching findings. Fetch `/backend/ai` through [docs.md](docs.md), then its required setup and contract links.
