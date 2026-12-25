# Contributing to Templatical

Thanks for your interest in contributing! Templatical is built and maintained by a solo developer, and outside contributions are genuinely appreciated — bug fixes, docs improvements, new locales, custom blocks, and feature ideas all welcome.

## Where to start

Not sure what to pick up?

- 🟢 **Issues labeled [`good first issue`](https://github.com/templatical/sdk/labels/good%20first%20issue)** — small, well-scoped, no deep architecture knowledge required.
- 📝 **Improve docs** — fix typos, clarify confusing sections, add missing examples. Docs live in `apps/docs/`. See the [bilingual docs](#bilingual-docs) section before submitting.
- 🌍 **Add a locale** — copy `packages/editor/src/i18n/locales/en.ts` to `packages/editor/src/i18n/locales/<locale>.ts` and translate every key. Same for `packages/media-library/src/i18n/locales/`. Tests verify key parity, so missing keys will fail CI.
- 🧩 **Build a custom block example** — see the [custom blocks guide](https://docs.templatical.com/guide/custom-blocks).
- 💡 **Propose a feature** — open a [Discussion](https://github.com/templatical/sdk/discussions) first if it's substantial. We can talk through design before you write code.

## Architecture overview

A pnpm workspace of `@templatical/*` packages. `@templatical/types` is the root of the dependency graph; `@templatical/editor` is the leaf and bundles its **required runtime** — Vue, `core`, `types` and every transitive Vue library — inline. `@templatical/quality` is an optional dependency installed separately by default. A few things that surprise people:

- **`types` builds first, and nothing needs building before it** — the media types it references resolve through its tsconfig `paths` to media-library's *source*, so no `dist/` need exist. A workspace dependency there is forbidden: it would close `types → media-library → core → types`, which pnpm rejects with `ERR_PNPM_TASK_CYCLE` before running anything, and the cycle guard in `packages/editor/tests/consumer-fixture.test.ts` keeps it out.
- **`Editor.vue` is the only editor component.** `init()` mounts it.
- **Typecheck needs no build** — each package's tsconfig `paths` map sibling `@templatical/*` imports straight to source, so `pnpm run typecheck` works on a clean checkout.
- **The editor mounts in shadow DOM by default** (`shadowDom ?? true`); the `tpl:` Tailwind prefix and `.tpl-*` class prefix are collision protection for the `shadowDom: false` opt-out path.

For block-level concerns, the docs are usually the right reference: [block reference](https://docs.templatical.com/guide/blocks), [theming](https://docs.templatical.com/guide/theming), [renderer API](https://docs.templatical.com/api/renderer-typescript).

## Getting set up

### Prerequisites

- Node.js >= 26.15.1 (the engine requirement)
- [pnpm](https://pnpm.io/) (run `corepack enable` once and the version pinned in `packageManager` is used automatically)
- A modern browser for the playground / E2E tests

### One-time setup

```bash
git clone https://github.com/templatical/sdk.git
cd sdk
pnpm install
pnpm run build      # required once, so subsequent commands have dist/
pnpm run test       # verify everything passes locally
```

### Development loop

```bash
pnpm install          # install / update deps
pnpm run build        # build all packages (tsdown + vite)
pnpm run test         # vitest across all packages
pnpm run test:e2e     # Playwright E2E (against the playground)
pnpm run lint         # ESLint
pnpm run format       # Prettier auto-fix
pnpm run format:check # Prettier check (CI uses this)
pnpm run typecheck    # tsc / vue-tsc per package, no build needed
pnpm run ci           # format (rewrites files), lint, typecheck, test
```

`pnpm run ci` is a local shortcut, not a copy of CI: CI also runs `format:check`, the build, the docs build, the E2E suite and the consumer smokes.

Run the playground while iterating on editor code:

```bash
cd apps/playground && pnpm run dev
```

Run the docs site while iterating on docs:

```bash
cd apps/docs && pnpm run dev
```

### Build toolchain

The monorepo deliberately uses **two** build tools, split by package shape:

| Packages | Tool | Why |
|----------|------|-----|
| Every package with a `tsdown.config.ts` (`ls packages/*/tsdown.config.ts`) | **tsdown** (Rolldown + Oxc) | Pure-TS libraries. tsdown bundles JS **and** rolls up `.d.ts` in one ~8-line config. Migrated off tsup → dropped `rollup` / `rollup-plugin-dts` from the build path. |
| `editor`, `media-library`, `quality` | **Vite** (+ `vue-tsc`/`tsc` + `@microsoft/api-extractor` for `.d.ts`) | Need SFC compilation, the Tailwind/CSS pipeline, `import.meta.glob`, `import.meta.env` replacement, and shared dev-server config — all batteries Vite includes and tsdown would require manual wiring for. |
| `editor` + `media-library` CDN bundles | **Vite** (`vite.cdn.config.ts`) | Self-contained, code-split, `window`-global app-style bundles. |

**Do not "finish" the migration by moving the Vue packages to tsdown.** It was prototyped and reverted. The blocker is the editor's `.d.ts`: it bundles its entire third-party type surface in JS (`vue`, `@tiptap/*`, `@vueuse`, prosemirror — all devDeps) but those must stay **external** in the published declarations. tsdown couples JS-bundle and dts-external, so `rolldown-plugin-dts` inlines ~950 kB of third-party types vs api-extractor's ~11 kB externalized output. A second landmine: tsdown doesn't replace `import.meta.env`, so the editor's dev-only shadow-DOM style mirror leaks host CSS into the shadow root (issue #70) when a consumer serves the bundle through their dev server. Vite handles both for free.

`tsdown` is pre-1.0 — it's pinned in the lockfile and buffered by `minimumReleaseAge`. Note that **`attw` (are-the-types-wrong) currently can't analyze our declarations** because its bundled TypeScript predates TS 6 (same constraint as api-extractor); `publint` runs clean. Wire `attw` into CI once it supports TS 6.

## Tests

**Every code change must include tests.** Bug fixes need a regression test that fails before your fix and passes after. Features need both happy-path and unhappy-path coverage.

Test conventions:

- **Location:** `tests/**/*.test.ts` per package, except the `@templatical/import-*` packages, which use `src/__tests__/`.
- **Framework:** Vitest for unit tests, Playwright for E2E.
- **Regression sensitivity:** every test must assert on **concrete values or state**. Never use `.toBeDefined()`, `.toBeTruthy()`, or `.not.toThrow()` as the only assertion — pair with a value check or a state check.
- **Coverage:** test happy path, unhappy path (error branches), and edge cases. Test every `if/else` branch, every `try/catch`, every early `return`.
- **Mocking:** follow the patterns already established in the existing suites — API clients, AuthManager, WebSocket, SSE streaming, inject-dependent composables, fake timers.

## Bilingual docs

Templatical's docs are published in **English and German**. When you change docs:

- Edit `apps/docs/<page>.md` for English.
- Edit `apps/docs/de/<page>.md` for German (same path under `de/`).
- If you don't speak German, English-only PRs are fine — flag the missing translation in the PR description and someone will follow up.

The same rule applies to i18n keys in `packages/editor/src/i18n/` and `packages/media-library/src/i18n/`, except that CI enforces it: tests fail if any locale's keys diverge from `en.ts`, so a new string needs a translation in every locale file.

## caniemail data

The `compatibility` lint rules in `@templatical/quality` read a reduced [caniemail](https://www.caniemail.com/) snapshot, checked in as `packages/quality/src/compatibility/data/caniemail.generated.ts`. Builds and CI never fetch caniemail. Instead, `.github/workflows/caniemail-freshness.yml` compares the snapshot with caniemail's live data once a month. When upstream is newer, it opens or updates one issue titled "caniemail data update available" (label `caniemail`), which lists the changes that matter and the refresh steps. It closes that issue once the snapshot matches upstream again.

`pnpm --filter @templatical/quality run report:caniemail` prints the same report locally, and prints nothing when the snapshot is current. To refresh:

1. Run `pnpm --filter @templatical/quality run sync:caniemail`. Never edit the generated file by hand.
2. Follow the remaining steps in the issue: update the snapshot date in the compatibility docs, build and test `@templatical/quality`, test `apps/docs`, and add a changeset. A changed pinned note fails `tests/compatibility/data.test.ts` until you re-check its predicate in `noteExcludes` and update `src/compatibility/pinned-notes.json`. `apps/docs/tests/docs-caniemail-parity.test.ts` fails until the docs state the new snapshot date and each rule catalog's Narrowing line cites that rule's pinned notes.
3. Treat candidate features as leads, not rules. Add a detector only when a feature loses content or layout in Gmail or Outlook, not when it only degrades. Register its slug in `src/compatibility/slugs.json` and run the sync again.

## Changesets

Templatical uses [`@changesets/cli`](https://github.com/changesets/changesets) for versioning. **Every PR that changes code in a published package must include a changeset.**

```bash
pnpm exec changeset
```

This walks you through:
1. Selecting which packages your change affects
2. Picking a bump type (`patch` / `minor` / `major`)
3. Writing a summary line that becomes the changelog entry

Commit the generated `.changeset/*.md` file alongside your code changes.

PRs that touch only docs, tests, or internal tooling don't need a changeset.

## Public API reports

Every typed entry point in a published package's `exports` has an [API Extractor](https://api-extractor.com/) report committed at `packages/<package>/etc/<name>.api.md`. CI builds the packages and runs `pnpm run api:check`, which fails with a diff when a package's public types differ from its report.

When you change a public type, export or signature on purpose, build and regenerate the reports, then commit them with your change:

```bash
pnpm run build
```

```bash
pnpm run api:update
```

Read the report diff before you commit it. Classify each change by its effect on existing callers, not by whether the report line was added or removed. A change existing callers keep working with is a `minor`: a new export, a new optional field, widening a union you pass in, or adding a member to a union the SDK returns (callers write a `default` branch). A change that can break an existing caller needs a `major` changeset: a removed or renamed export, a narrowed parameter type, a newly required field, or a member removed from a union. A report diff that changes only doc comments, with no type, export or signature change, is a `patch`. The full policy is [Versioning](https://docs.templatical.com/guide/versioning). A new subpath export gets its report automatically: the entries come from each `package.json`.

## The `v1` branch

Templatical is preparing its 1.0 release on the `v1` branch. Open a PR against `v1`, not `main`, when it:

- makes a breaking change to a public API, type, stored data or the operations wire format, including a changed default or documented behaviour that existing callers rely on;
- is a large change meant to ship with 1.0.

Its changeset bumps a breaking change `major`. Everything else (fixes, features that break nothing, docs, tests) targets `main` as before. `main` is merged into `v1` regularly.

`v1` also carries one `major` changeset for the release itself, so 1.0.0 comes out even if every other change on the branch is non-breaking (the packages are one fixed group, so a single `major` moves them all). Shipping takes two PRs: the PR from `v1` into `main`, then the Version Packages PR that changesets opens after it, which publishes 1.0.0.

## Pull request checklist

Before opening a PR:

- [ ] Tests added or updated (and they fail without your change)
- [ ] `pnpm run ci` passes locally (format + lint + typecheck + test)
- [ ] E2E still passes (`pnpm run test:e2e`) — if your change touches the editor UI
- [ ] Docs updated (en + de if user-facing)
- [ ] Changeset added (`pnpm exec changeset`)
- [ ] API reports regenerated (`pnpm run api:update`) if you changed a public type or export
- [ ] PR description explains the *why*, not just the *what*

Keep PRs small and focused. One concern per PR — reviewers move faster, and you avoid having an unrelated test failure block your fix.

## Code style

- TypeScript strict mode — no `any` for public APIs (it's allowed in tests and internal helpers, see ESLint config).
- ESLint + Prettier handle most formatting decisions. Run `pnpm run format` before pushing.
- Use named exports unless there's a strong reason for a default export.
- For Vue components, use `<script setup lang="ts">`. Repo specifics: i18n via `useI18n()` (never hardcoded strings), the `tpl:` prefix on every SDK class, lazy-loading for heavy deps, and `_destroyed` guards on async work.

### The bare `tpl` class re-declares every theme token

`packages/editor/src/styles/index.css` declares the full `--tpl-*` set on `.tpl`. The editor's `theme` config option, by contrast, arrives as **inline styles on the editor root**. Inline specificity beats a class selector on the same element — but a custom property declared on a *descendant* beats one inherited from an ancestor, whatever the specificity. So any nested element that also matches `.tpl` resets every token to its stock default for its entire subtree, and the consumer's `theme` silently disappears from that part of the UI. Dark mode and `--tpl-user-*` variables keep working, which is what makes it easy to miss.

When you add UI, prefer **not** adding the bare `tpl` class. `tpl:`-prefixed Tailwind utilities and `tpl-*` component classes are unaffected — only the bare token re-opens the declaration block — and anything under the editor root inherits the tokens already, including teleports into `.tpl-popover-root`. If an element genuinely must re-establish the block, inject `THEME_STYLES_KEY` and bind it:

```vue
<script setup lang="ts">
import { THEME_STYLES_KEY, UI_THEME_KEY } from "../keys";

const themeStyles = inject(THEME_STYLES_KEY, null);
const tplUiTheme = inject(UI_THEME_KEY);
</script>

<template>
  <div class="tpl …" :data-tpl-theme="tplUiTheme" :style="themeStyles">…</div>
</template>
```

`data-tpl-theme` is the same problem for the dark token block — the two go together.

`packages/editor/tests/theme-token-scope.test.ts` enforces this and names the offending file, so you'll find out before review.

## Where to ask questions

- 💬 **[GitHub Discussions](https://github.com/templatical/sdk/discussions)** — design questions, "how do I…?", showcase what you've built.
- 🐛 **[Issues](https://github.com/templatical/sdk/issues)** — concrete bug reports and feature requests.
- 🔐 **[Security advisories](https://github.com/templatical/sdk/security)** — private disclosure for vulnerabilities (see [`SECURITY.md`](./SECURITY.md)).

Avoid discussing design decisions in inline PR comments before opening the PR — Discussions are easier to find later.

## License

By contributing, you agree that your contributions will be licensed under MIT, the same licence as every package.

Templatical is open source: every package is MIT-licensed.

See [`LICENSE`](./LICENSE) for the terms, and [the licence page](https://docs.templatical.com/license-faq).
