---
layout: home
description: Templatical is an embeddable drag-and-drop email editor SDK — saving, versioning, comments, and rendering wired to your own backend. Open source, MIT-licensed.
hero:
  name: Templatical
  text: Email Editor for Your App
  tagline: Drop an email editor into your app. Host CSS cannot break it. Save, versions, comments, test sends and HTML export plug into your backend. Open source (MIT), free to embed and self-host.
  actions:
    - theme: brand
      text: Get Started
      link: /getting-started/quick-start
    - theme: alt
      text: Try Playground
      link: https://play.templatical.com
    - theme: alt
      text: Migrate from 0.x
      link: /guide/migrating-to-1
features:
  - title: Stable API under semver
    details: From 1.0, only a major release breaks the public API — package exports, init() options, stored template JSON, the operations and AI wires, CLI JSON output, theme tokens and lint rule ids. Every package shares one version number.
    link: /guide/versioning
    linkText: Read the versioning policy
  - title: An Agent Skill for the whole job
    details: One open skill for Claude Code, Cursor or any AI agent — design an email from a prompt, import one from another builder, preview it in the real editor, export MJML/HTML, and mount or debug the editor in your own app.
    link: /guide/agent-skill
    linkText: Use the Agent Skill
  - title: Custom blocks with API-backed data
    details: Register your own block types — static templates or live API data at preview time.
    link: /guide/custom-blocks
    linkText: Build a custom block
  - title: Connect your own backend
    details: Saving, version history, comments, saved blocks, test sends and rendering are each one config key holding methods you implement — against your stack, on your terms. All optional; the editor runs with none of them.
    link: /backend/
    linkText: See the provider contracts
  - title: Reusable saved blocks
    details: Let users save block groups and re-insert them across templates — backed by your own storage, or a bundled browser-local provider for zero setup.
    link: /backend/saved-blocks
    linkText: Set up saved blocks
  - title: Merge tags in your ESP's syntax
    details: Handlebars, Liquid, JS literals, or your ESP's tags — with human-readable labels on the canvas.
    link: /guide/merge-tags
    linkText: Configure merge tags
  - title: Display conditions
    details: Show or hide blocks per recipient attribute, with live preview while editing.
    link: /guide/display-conditions
    linkText: See display conditions
  - title: Full theming via design tokens
    details: Color tokens, custom fonts, dark mode, and theme overrides on the container.
    link: /guide/theming
    linkText: Customize theming
  - title: Template & block defaults
    details: Define your brand once; new templates and blocks inherit colors, fonts, and layout.
    link: /guide/defaults
    linkText: Set defaults
  - title: Test emails from the editor
    details: Let users mail themselves the template they are editing, sent through your own infrastructure — one callback, no backend of ours involved.
    link: /backend/test-email
    linkText: Wire up test emails
  - title: JSON in, MJML out
    details: Portable JSON templates, MJML output. Render anywhere, send through any provider.
    link: /getting-started/how-rendering-works
    linkText: How rendering works
  - title: Style-isolated by default
    details: Shadow DOM mount keeps host CSS out of the editor and editor CSS out of your app. Drop into any page, framework, or CMS — no resets, no conflicts.
    link: /guide/shadow-dom
    linkText: How isolation works
  - title: Bring your existing templates
    details: Importers for Unlayer, Beefree, Stripo, Topol, Chamaileon, Easy Email Pro, MJML, and HTML. Migrate at your pace, no rebuild required.
    link: /getting-started/hosted-builders
    linkText: Hosted builders
---
