---
title: AI Agent Skill
description: One free, open-source Agent Skill that writes, edits, imports and validates Templatical email templates from a prompt, previews them live in the real editor, and installs, scaffolds, diagnoses or upgrades an @templatical/editor integration — no backend or API key.
---

# AI Agent Skill

Templatical ships one [Agent Skill](https://agentskills.io) — **free, open-source, and running entirely in your own AI coding agent:** `templatical`. Ask it for an email and it writes, edits, imports, validates or previews a template; ask it about the SDK and it installs, mounts, scaffolds, troubleshoots or upgrades an `@templatical/editor` integration. One skill, and it decides for itself which job a request needs.

There is no backend and no API key: your agent is the inference. Nothing is sent to Templatical.

## Install

```bash
npx skills add templatical/sdk
```

To update:

```bash
npx skills update templatical
```

If your agent doesn't pick the skill up afterwards, check that it is enabled in the agent's own skill list.

## The previous `templatical-email` skill {#previous-skill}

The skill shipped earlier as `templatical-email`. These install commands for it no longer work:

```text
/plugin marketplace add templatical/sdk
/plugin install templatical-email@templatical
cp -r skills/templatical-email ~/.agents/skills/
npx claudepluginhub templatical/sdk --plugin templatical-email
```

The skill was renamed to `templatical`, and `npx skills add templatical/sdk` is its only install command.

Remove the old copy first, so agents do not load it alongside `templatical`:

- If you installed through Claude Code's plugin commands or `npx claudepluginhub`, run these in Claude Code:

  ```text
  /plugin uninstall templatical-email@templatical
  /plugin marketplace remove templatical
  ```

  The repo no longer serves a marketplace, so the `templatical` marketplace entry points at nothing.

- If you copied or symlinked the `templatical-email` folder into a skills directory (`~/.agents/skills/`, `~/.claude/skills/`, `~/.cursor/skills/`, `~/.gemini/skills/`, or a project's `.agents/skills/`, `.claude/skills/` or `.cursor/skills/`), delete it from each one. For `~/.agents/skills/`:

  ```bash
  rm -rf ~/.agents/skills/templatical-email
  ```

Then install the renamed skill:

```bash
npx skills add templatical/sdk
```

## Capabilities

- **Build** a template from a brief — "make a product-launch email", "design a welcome email".
- **Edit** an existing template as a scoped change, not a rewrite.
- **Import** a template from almost anywhere — dedicated converters for Unlayer, Beefree, Stripo, Topol, Chamaileon, Easy Email Pro, MJML and HTML, and for anything else it maps the source onto the block schema by hand.
- **Validate** a template's JSON against the block schema and get back precise, per-block errors.
- **Export** a template as sendable MJML or HTML.
- **Preview it live** in the real Templatical editor in your browser, kept in sync as you keep prompting — your own hand-edits included.
- **Integrate** the editor into an application — detect the stack, propose the change, and wait before writing anything.
- **Scaffold** a proposed integration into your repository, installed with your own package manager and checked against your running dev server.
- **Define a custom block** from a description: fields and a Liquid template, checked against a schema and for email-client safety, then shown in the live editor in its edge-case states. A block that loads data can be filled from a real endpoint through a recipe whose credential is an environment variable, so the secret stays out of the page. The skill writes the block into your codebase, and changes one you already have.
- **Diagnose** an integration that misbehaves, against a table of verified traps.
- **Upgrade** an integration to a newer release: it reads every changelog entry between your installed version and the target, applies the breaking changes that touch your code with the replacement each entry names, and checks the result with your own typecheck and build plus the validator.
- **Answer a question** about the SDK by fetching this documentation site directly.

The mechanical steps — validate, render, import, live preview — are [`@templatical/template-tools`](/api/template-tools). The skill drives that CLI; you can run the same commands from a shell with no agent.

::: tip AI inside the editor
The in-editor [AI assistant](/backend/ai) works over any bring-your-own provider on `init()`. The provider contract (`@templatical/types`), the `@templatical/ai-kit` kit and the editor UI are MIT. This Agent Skill lets you bring your own coding agent too.
:::

## Examples

### Build, validate, and export an email — no integration needed

Describe the email you want. For example:

> Give me a product-launch email for an outdoors brand — a hero image, a short intro, and a "Shop now" button, using forest green and a warm neutral background.

The agent will:

1. Read the block schema and worked examples bundled with the skill.
2. Generate a complete template as `{ blocks, settings }` JSON.
3. Run the validator itself and fix any structural or accessibility issues it reports — repeating until the template passes.
4. Hand you the finished email: export **MJML/HTML to send**, or load the JSON into your own editor integration with `editor.setContent(json)`.

That's a complete email, start to finish, with no integration to build. You can also preview it live before exporting — see the next example.

### Preview and hand-edit it live

Ask to **show it live** (or "preview it live", "build this in live mode") and the skill:

1. Opens a live preview in your browser, showing your current template in the real editor.
2. Updates it **live** each time you prompt a change — no refresh.
3. Lets you **hand-edit in the browser** too; the agent notices when you've diverged and asks whether to build on your version or replace it before overwriting.

Build in plain JSON first and switch to a live preview mid-session — it picks up right where you are. Live mode is local and single-user, and needs nothing beyond a coding agent running on your own machine.

### Import an existing template

Already have a template somewhere else? The skill converts **Unlayer**, **Beefree**, **Stripo**, **Topol**, **Chamaileon**, **Easy Email Pro**, **MJML**, and **HTML** emails into Templatical JSON — point it at the file and it writes a working template plus a short report of what converted cleanly and what fell back to raw HTML (import is lossy by nature). Then preview it live and refine the rough edges into native blocks.

**No converter for your source? It still works.** The skill knows the block schema, so it can read an unfamiliar template and map it across by hand — a WordPress block template, a Mailchimp or Klaviyo export, a hand-written HTML email, even a screenshot or PDF of one. It reads the source, plans the mapping, builds the blocks, then validates the result like any other template. Slower and less exact than a converter, and worth asking for by name.

The converter list grows, so the skill asks the CLI what is available rather than assuming — you never need to check first.

To run the converters directly in your own code instead, see the migration guides: [Unlayer](/guide/migration-from-unlayer), [Beefree](/guide/migration-from-beefree), [Stripo](/guide/migration-from-stripo), [Topol](/guide/migration-from-topol), [Chamaileon](/guide/migration-from-chamaileon), [Easy Email Pro](/guide/migration-from-easy-email-pro), [MJML](/guide/migration-from-mjml), [HTML](/guide/migration-from-html).

### Integrate the editor — or diagnose an existing integration

Ask it to scaffold a brand-new integration, add a save/load provider to an existing one, or explain why an editor mounted inside a modal renders its dialogs in the wrong place. For a new integration, it:

1. **Detects your stack** — package manager, framework, bundler, TypeScript, and whether `@templatical/editor` is already installed, and at what version.
2. **Proposes the change and waits** — the packages to add, the files to create or edit, the mount point — before touching anything.
3. **Writes it**, installing with your own package manager.
4. **Verifies by running your dev server** and reading its console and network output — not by asking you to check yourself.
5. **Reports** what changed, what was left alone, and what's still needed — a provider or an optional peer.

Diagnosing an existing integration runs the same steps backwards: it reads your `init()` call, bundler config and CSS setup, and checks each against a table of verified traps — a missing `style.css` import, a trapped `position: fixed` ancestor, a container with no height, and more.

### Upgrade to a newer release

Ask it to "upgrade Templatical", or to move you from your installed version to the latest. Before 1.0 a minor release can remove an export, rename an option or change a default, so the skill works from the changelog, not from memory. It:

1. **Resolves both versions**: the installed one from your lockfile, and the target from the docs site's `llms-meta.json` or the version you name.
2. **Reads every [changelog](/changelog) entry in between** and searches your code for each export, `init()` option and type the entry names.
3. **Proposes the change and waits**: one install command that moves every `@templatical/*` package to the same version, and each code change quoted from its changelog entry.
4. **Checks the result** with your own typecheck and build, `template-tools validate` on one of your stored templates, and your dev server.
5. **Reports** each entry as applied, not applicable, or needing your decision.

Templates saved by an older release keep loading and rendering: fields join the template model with a runtime fallback. When a template predates a field the schema now requires, the skill adds the value the runtime already used for it, and only to the templates you hand it.

Asking "what would break if we upgraded?" stops after step 2, with no edits.

## Good to know

### Bring your own branding

Layer your own context on top and the agent uses it instead of generic defaults — brand colors and fonts, tone of voice, a house system prompt. A mandatory footer or unsubscribe line belongs in your layout shell, not in each template: the editor applies it through `init({ layout })`, and a server render through `renderToMjml(content, { layout })`. The CLI's `render` exports the template alone. Worth doing once if you plan to generate more than one email.

### Never emit `custom`

Custom blocks are consumer-registered runtime extensions — the skill has no way to know what one does. When it authors a template, it never emits `type: "custom"`. Defining and registering a custom block type in your codebase is a separate job, the custom block route above. See [Custom Blocks](/guide/custom-blocks) for how registration works.

### Emit `countdown` only with a provider

Emit `countdown` only when the host configures `countdown: { imageUrl }`. Without it, the block renders as an unrenderable marker. The SDK ships no GIF server. If the host has no image URL source, offer a static stand-in — a title or paragraph with the date, or an "X days to go" line. See [Countdown](/guide/countdown).

### Never emit `slot` or `wrapper`

`slot` and `wrapper` are layout markers on `init({ layout })`, not campaign blocks. Never emit `type: "slot"` or `type: "wrapper"`. See [Layout](/guide/layout).

### Prefer native blocks

Reach for `html` only as a last resort — raw HTML is not visually editable afterward.

### Match `settings.locale` to the copy

`settings.locale` becomes `<html lang>`. Set it to the language of the generated copy; do not default German copy to `"en"`. For `ar`/`he`/`fa`/`ur`/… also set `direction: "rtl"` (or omit it and those locales resolve as RTL).

### Shape of a template

The contract is `reference/schema.json` in the skill, also printed by `npx @templatical/template-tools schema`. Do not invent block fields from this page. A blank template is `{ blocks, settings }`:

```json
{
  "blocks": [],
  "settings": {
    "width": 600,
    "backgroundColor": "#ffffff",
    "textColor": "#1a1a1a",
    "linkUnderline": true,
    "fontFamily": "Arial",
    "locale": "en"
  }
}
```
