# Scaffolding a new integration

For countdown blocks, decide the `countdown` capability in [integrate.md](integrate.md),
read [providers.md](providers.md), and fetch `guide/countdown` through
[docs.md](docs.md). Wire `countdown: { imageUrl }` only when the host has a
URL-based countdown image service or endpoint; check `editor.toMjml()` for
the block's `<mj-image src="…">`.

For header customisation, route through [integrate.md](integrate.md)'s `header`
capability row and fetch `api/editor#header-actions` through [docs.md](docs.md).
Create a host-owned element for `header.actions` and render the host framework
into it; style the compact attribute in CSS.

For print or PDF hosts without a phone viewport, decide `chrome.mobileOverrides` through [integrate.md](integrate.md)'s Host capability map and fetch `api/editor#mobile-overrides` through [docs.md](docs.md).

For template language versions, `localization`, disabled versions, locale locks or missing/stale translations, follow [localize.md](localize.md). It owns the compatibility rule (no template migration, one version for every `@templatical/*` package) and the `validate --locale` check.

For `translation`, Translate availability, provider errors or tag masking, follow [localize.md](localize.md) and fetch `backend/translation` through [docs.md](docs.md). Check `translation`, `localization` and an enabled non-default language view before changing the backend. Verify mask placeholders and run `runTranslationConformance` for backend conformance; then validate the saved language with `validate --locale de`.

For brand names changing during Translate, use `localization.doNotTranslate` from [providers.md](providers.md) and the [localize.md](localize.md) round trip; pass the same list to both strings helpers. Fetch `backend/translation` for matching and limits, then check that the provider sees a placeholder and the saved field keeps the term.

For an MCP server that lets AI agents edit the host's templates, decide the MCP row in [integrate.md](integrate.md)'s capability map and fetch `backend/mcp` through [docs.md](docs.md). Propose copying `examples/mcp-server`'s `src/tools.ts` and `src/server.ts` into the host's backend, with `getTemplate`, `listTemplates` and `updateTemplate` replaced by its own storage and its own auth in front (the example trusts any localhost caller), every tool scoped to the user's templates, and the save conditional on `updatedAt` when more than one process writes. When the host has `collaboration`, don't save content from the tool: apply the batch in the backend's existing `submit` path (same serialization, next revision, broadcast with `actor.type: "mcp"`), or open editors never see it and their next batch can conflict. Install `@modelcontextprotocol/server`, `@modelcontextprotocol/node` (for a Node HTTP server), `zod`, `@templatical/template-tools`, `@templatical/types` and `@templatical/renderer`. Verify by calling `list_templates` and an `apply_operations` batch from an MCP client. This is a backend change: for an MCP-only request, skip the editor install, mount, container and `style.css` parts of the steps below; still detect, propose and wait, and report.

**Read first:** [failure-modes.md](failure-modes.md)
**Follows:** [integrate.md](integrate.md), which decides what the mount should
look like
**Related:** [diagnose.md](diagnose.md) if the result misbehaves

Propose before writing. A scaffold that edits an unfamiliar repository
unannounced is the failure this procedure exists to avoid.

1. **Detect.** Package manager from the lockfile (`pnpm-lock.yaml` /
   `package-lock.json` / `yarn.lock` / `bun.lockb` / `bun.lock`). Framework
   and bundler from `package.json` and its config files. TypeScript from
   `tsconfig.json`. Whether `@templatical/editor` is already installed, and
   at what version. This step only reads: install nothing and edit no file.
2. **Propose, then wait.** Name the packages to add, the files to create or
   edit, and the mount point. The packages are `@templatical/editor` and
   `@templatical/quality` as direct dependencies of the app. Propose quality
   for the Issues panel and lint badges and let the user decline it. Add other
   optional peers only when their feature was asked for, plus the packages an
   explicitly requested provider integration needs: the HTTP AI path needs
   `@templatical/ai-kit` for its client and server imports. Never add `vue`,
   `tailwindcss`, or `@templatical/core` to mount the editor. Include a
   decision for every row of the Host capability map in
   [integrate.md](integrate.md): use, not needed or later. Then wait for a
   go-ahead. Don't edit an unfamiliar codebase unannounced.
3. **Write.** Install the approved packages, and only those, with the
   consumer's own package manager. Create the
   container with a definite height, the mount call, and the `style.css`
   import. Add provider or theming config only where it was actually asked for.
4. **Verify by running the consumer's dev server** and reading its console
   and network for errors — never by asking the user to check themselves. A
   blank editor with a 404 on `style.css` looks identical to a working one
   until something actually looks.
5. **Report** what changed, what was left alone, and what's still needed — a
   provider, an optional peer, each map row decided later.

For AI assistant file attachments or screenshot/PDF import, consult [providers.md](providers.md) and fetch `backend/ai`, `api/ai-kit` and `guide/bring-your-own-ai` through [docs.md](docs.md). Check `chat` is a function, `chatAttachments` is true and a template is loaded. Text-only backends set `features: { chatAttachments: false }`; use `runAiWireConformance` to check multipart generate and upload limits. The author sends after the import picker; no automatic turn starts.
