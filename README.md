<p align="center">
  <img src="https://templatical.com/logo.svg" alt="Templatical" width="64" />
</p>

<h1 align="center">Templatical</h1>

<p align="center">
  Templatical is open source: every package is MIT-licensed.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@templatical/editor"><img src="https://img.shields.io/npm/v/@templatical/editor?label=npm&color=cb3837" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/@templatical/editor"><img src="https://img.shields.io/npm/dm/@templatical/editor?label=downloads&color=cb3837" alt="npm downloads" /></a>
  <a href="https://github.com/templatical/sdk/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="License" /></a>
  <a href="https://github.com/templatical/sdk/actions"><img src="https://img.shields.io/github/actions/workflow/status/templatical/sdk/ci.yml?branch=main" alt="CI" /></a>
  <a href="https://codecov.io/gh/templatical/sdk"><img src="https://codecov.io/gh/templatical/sdk/branch/main/graph/badge.svg" alt="Coverage" /></a>
  <a href="https://github.com/templatical/sdk/stargazers"><img src="https://img.shields.io/github/stars/templatical/sdk?style=social" alt="GitHub stars" /></a>
</p>

<p align="center">
  <a href="https://play.templatical.com"><b>Playground</b></a> ·
  <a href="https://docs.templatical.com"><b>Documentation</b></a> ·
  <a href="https://docs.templatical.com/changelog"><b>Changelog</b></a> ·
  <a href="https://templatical.com"><b>Website</b></a> ·
  <a href="https://github.com/templatical/sdk/discussions"><b>Discussions</b></a>
</p>

<p align="center">
  <a href="https://play.templatical.com">
    <img src="https://templatical.com/preview.png" alt="Templatical editor preview" width="900" />
  </a>
</p>

<p align="center">
  <a href="https://play.templatical.com"><b>▶ Try it live in the playground</b></a>
</p>

---

Templatical is open source: every package is MIT-licensed. **Templatical** is a production-ready drag-and-drop email editor you can drop into any web app with a single function call. Templates are portable JSON, output is MJML (which compiles to the table-based HTML email clients expect), and the editor itself is framework-agnostic — Vue under the hood, but you embed it in React, Svelte, Angular, or vanilla JS the same way. Comments, saved blocks, version history, test email, media, real-time collaboration and AI are providers you pass to `init()`. [Bring your own AI backend](https://docs.templatical.com/backend/ai) for chat, rewrite and chat attachments. Live collaboration runs over your own backend with `init({ collaboration })`.

From 1.0, Templatical follows [semantic versioning](https://docs.templatical.com/guide/versioning): only a major release makes a breaking change to the public API, and every `@templatical/*` package shares one version number. Upgrading from 0.x? Ask the [Agent Skill](https://docs.templatical.com/guide/agent-skill) (`npx skills add templatical/sdk`) to do it, or follow [Migrating from 0.x](https://docs.templatical.com/guide/migrating-to-1).

For content checks, use [deliverability lint](https://docs.templatical.com/quality/deliverability/) and [compatibility lint](https://docs.templatical.com/quality/compatibility/); deterministic lint does not predict inbox placement.

## Design a complete email from a prompt

Describe the email you want and your AI coding agent builds it — then preview it in the real editor, hand-edit anything, and export send-ready MJML/HTML. **Free, open-source Agent Skill, no backend, no API key** — your agent is the inference, and nothing is sent to us. Ship a one-off campaign, or generate branded starter templates for your [`@templatical/editor`](https://docs.templatical.com/getting-started/quick-start) integration: if you have a coding agent, you have a complete email tool.

The [`templatical` Agent Skill](./skills/templatical) is an [Agent Skills](https://agentskills.io) folder — Claude Code, Codex CLI, Cursor, Gemini CLI, GitHub Copilot and others all read `SKILL.md`. The email it exports sends through any provider — Amazon SES, Postmark, Resend, Mailchimp, anything.

One command and you're done:

```bash
npx skills add templatical/sdk
```

That detects which supported agents you have and installs into the directory each one reads.

You can also **preview it live**: ask to "show it live" and the skill opens your template in the real Templatical editor in a browser, updating as you prompt and reconciling any edits you make by hand. It's local and installs nothing into your project (a small CLI fetched on demand via `npx`; the editor loads from the CDN).

[Skill guide →](https://docs.templatical.com/guide/agent-skill)

> For the AI assistant inside the editor, [bring your own AI backend](https://docs.templatical.com/backend/ai) on `init()`.

### Wiring the editor into your own app

The same skill covers the other half: installing, mounting, configuring, theming and troubleshooting [`@templatical/editor`](https://docs.templatical.com/getting-started/quick-start) in your own app — just ask it, no separate install. It routes each request on its own: authoring or editing a template stays on the email side, embedding the SDK moves to the integration side, and a request that needs both ("build a welcome email and wire it into my app") gets both, template first.

The same [skill guide →](https://docs.templatical.com/guide/agent-skill) covers it all.

## Power features

Things that are usually paid features in commercial editors — free in Templatical:

- **Custom blocks with API-backed data sources** — register your own block types whose content is rendered from a static template _or_ fetched live from your API at preview time. Typically a paid-tier feature in commercial editors.
- **Merge tags in your ESP's syntax** — `{{handlebars}}`, `{liquid}`, `${js}`, or your own — with automatic human-readable label replacement directly in the editor canvas. Build your CRM-aware tag picker in minutes.
- **Display conditions** — show/hide blocks based on recipient attributes, with live preview in the editor.
- **Reusable saved blocks** — let users save a group of blocks and re-insert it across templates, with search, preview, rename and delete. You supply storage via a small provider interface (or use the bundled browser-local one); the editor owns the whole UI.
- **Version history** — browse, preview and restore a template's past versions from the header. Storage is a four-method provider you implement; the editor owns the control, the preview and the restore flow.
- **Full theming via design tokens** — color tokens, custom fonts, dark mode, complete theme overrides. No CSS hacking, no paid tier.
- **Template & block defaults** — define your brand once. New templates and new blocks pick up your brand automatically.

### And more

- **Drop-in mount** — one `init()` call; the editor it returns tears itself down with `editor.unmount()`. No framework lock-in.
- **Style-isolated, both directions** — Shadow DOM by default keeps host CSS out of the editor; `tpl:` Tailwind prefix and no preflight reset keep editor styles out of your app. Drops into any page, any framework, any CMS — no resets, no conflicts. [Learn more →](https://docs.templatical.com/guide/shadow-dom)
- **Built-in blocks** — Title, Paragraph, Image, Button, Section, Divider, Spacer, Social Icons, Menu, Table, HTML, Video, Countdown, Custom.
- **JSON templates** — portable, versionable, store anywhere, render anywhere.
- **MJML output** — works with any email provider (Postmark, Resend, SES, Mailgun, anything).
- **Framework-agnostic** — first-class examples for React, Vue, Svelte, Angular, vanilla.
- **Multilingual** — English, German, Portuguese, Spanish, Catalan, French, Dutch, Japanese, Danish, Polish, Romanian, Russian and Turkish built in, easy to add more locales.
- **TypeScript strict** — full types for blocks, config, and callbacks.
- **Battle-tested** — ~3,900 unit tests + Playwright E2E coverage.

## Quick Start

```bash
npm install @templatical/editor @templatical/renderer
```

```js
import { init } from "@templatical/editor";
import "@templatical/editor/style.css";

const editor = await init({
  container: "#editor",
  onChange(content) {
    // content is JSON — store it, version it, send it anywhere
    console.log("Template updated:", content);
  },
});

// Render to MJML when you're ready to send
const mjml = await editor.toMjml();
```

```html
<div id="editor" style="height: 100vh"></div>
```

[Read the full guide →](https://docs.templatical.com/getting-started/quick-start) · [React, Svelte, Angular examples →](https://docs.templatical.com/getting-started/installation)

## Packages

| Package                                                                                                  | Description                                                                                 | License          |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------- |
| [`@templatical/editor`](https://www.npmjs.com/package/@templatical/editor)                               | Visual drag-and-drop editor                                                                 | [MIT](./LICENSE) |
| [`@templatical/core`](https://www.npmjs.com/package/@templatical/core)                                   | Framework-agnostic editor logic, state, history                                             | [MIT](./LICENSE) |
| [`@templatical/media-library`](https://www.npmjs.com/package/@templatical/media-library)                 | Media library — composable, components, standalone SDK                                      | [MIT](./LICENSE) |
| [`@templatical/types`](https://www.npmjs.com/package/@templatical/types)                                 | Shared TypeScript types and block factories                                                 | [MIT](./LICENSE) |
| [`@templatical/renderer`](https://www.npmjs.com/package/@templatical/renderer)                           | JSON → MJML renderer (browser + Node)                                                       | [MIT](./LICENSE) |
| [`@templatical/quality`](https://www.npmjs.com/package/@templatical/quality)                             | Template quality linter — accessibility, structure, and link rules (browser + Node)         | [MIT](./LICENSE) |
| [`@templatical/template-tools`](https://www.npmjs.com/package/@templatical/template-tools)               | CLI and library: validate, render (MJML/HTML), edit, import, live-preview templates         | [MIT](./LICENSE) |
| [`@templatical/ai-kit`](https://www.npmjs.com/package/@templatical/ai-kit)                               | Bring your own AI backend: the wire, an HTTP provider, a server kit and a conformance suite | [MIT](./LICENSE) |
| [`@templatical/import-beefree`](https://www.npmjs.com/package/@templatical/import-beefree)               | Convert Beefree templates to Templatical format                                             | [MIT](./LICENSE) |
| [`@templatical/import-unlayer`](https://www.npmjs.com/package/@templatical/import-unlayer)               | Convert Unlayer templates to Templatical format                                             | [MIT](./LICENSE) |
| [`@templatical/import-html`](https://www.npmjs.com/package/@templatical/import-html)                     | Convert HTML email templates (table-based) to Templatical format                            | [MIT](./LICENSE) |
| [`@templatical/import-mjml`](https://www.npmjs.com/package/@templatical/import-mjml)                     | Convert MJML email templates to Templatical format                                          | [MIT](./LICENSE) |
| [`@templatical/import-topol`](https://www.npmjs.com/package/@templatical/import-topol)                   | Convert Topol.io email templates to Templatical format                                      | [MIT](./LICENSE) |
| [`@templatical/import-stripo`](https://www.npmjs.com/package/@templatical/import-stripo)                 | Convert Stripo email templates to Templatical format                                        | [MIT](./LICENSE) |
| [`@templatical/import-chamaileon`](https://www.npmjs.com/package/@templatical/import-chamaileon)         | Convert Chamaileon `getDocument()` JSON to Templatical format                               | [MIT](./LICENSE) |
| [`@templatical/import-easy-email-pro`](https://www.npmjs.com/package/@templatical/import-easy-email-pro) | Convert Easy Email Pro persist JSON to Templatical format                                   | [MIT](./LICENSE) |

## Documentation

- [Getting Started](https://docs.templatical.com/getting-started/quick-start) — install, mount, render
- [Framework examples](https://docs.templatical.com/frameworks/nextjs) — runnable Next.js, Nuxt, SvelteKit, React Router and React (Vite) apps from [`examples/`](examples/), each tested in CI
- [Block Reference](https://docs.templatical.com/guide/blocks) — every built-in block
- [Theming](https://docs.templatical.com/guide/theming) — design tokens, dark mode, custom fonts
- [Custom Blocks](https://docs.templatical.com/guide/custom-blocks) — extend with your own
- [Saving & Loading](https://docs.templatical.com/backend/templates) — the template lifecycle over your own storage
- [Saved Blocks](https://docs.templatical.com/backend/saved-blocks) — reusable block groups over your own storage
- [Version History](https://docs.templatical.com/backend/version-history) — browse, preview and restore past versions over your own storage
- [AI Agent Skills](https://docs.templatical.com/guide/agent-skill) — generate emails from a prompt, or get integration help, in your own agent
- [Migrating from Unlayer](https://docs.templatical.com/guide/migration-from-unlayer)
- [Migrating from Beefree](https://docs.templatical.com/guide/migration-from-beefree)
- [Migrating from Stripo](https://docs.templatical.com/guide/migration-from-stripo)
- [Migrating from Topol](https://docs.templatical.com/guide/migration-from-topol)
- [Migrating from Chamaileon](https://docs.templatical.com/guide/migration-from-chamaileon)
- [Migrating from Easy Email Pro](https://docs.templatical.com/guide/migration-from-easy-email-pro)
- [Migrating from MJML](https://docs.templatical.com/guide/migration-from-mjml)
- [Migrating from HTML](https://docs.templatical.com/guide/migration-from-html)
- [Versioning policy](https://docs.templatical.com/guide/versioning) — what semver covers from 1.0
- [Migrating from 0.x](https://docs.templatical.com/guide/migrating-to-1) — every breaking change in 1.0, old to new
- [Changelog](https://docs.templatical.com/changelog) — every release, all packages, one page

Full docs: **[docs.templatical.com](https://docs.templatical.com)** (English + Deutsch).

Releases are also published as [GitHub Releases](https://github.com/templatical/sdk/releases) — one per version. Subscribe via the [Atom feed](https://github.com/templatical/sdk/releases.atom) or _Watch → Custom → Releases_.

For a short post per notable release instead of every patch, follow [Announcements](https://github.com/templatical/sdk/discussions/categories/announcements) in GitHub Discussions through its [Atom feed](https://github.com/templatical/sdk/discussions/categories/announcements.atom).

## Contributing

Contributions, bug reports, and feature requests are welcome.

```bash
git clone https://github.com/templatical/sdk.git
cd sdk
pnpm install
pnpm run build
pnpm run test
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the full guide.

## Sponsored by

Templatical is open source (MIT). Company sponsors get their logo here and in the docs from $50/month, and on the templatical.com homepage from $100/month: [sponsor development on GitHub](https://github.com/sponsors/orkhanahmadov), or see [sponsorship tiers and supporters](./SPONSORS.md).

## Used by

Using Templatical in production? Tell us in [Who's using Templatical?](https://github.com/templatical/sdk/discussions/1264) to have your company listed here by name.

## License

Templatical is open source: every package is MIT-licensed. Terms: [MIT](./LICENSE). [License](https://docs.templatical.com/license-faq).
