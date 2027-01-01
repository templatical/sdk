import { defineConfig, type DefaultTheme, type HeadConfig } from "vitepress";
// @ts-expect-error — plain .mjs generator, no types
import { copyMarkdownSources, SITE_URL, urlFor } from "../scripts/build-agent-surface.mjs";
import { writeSkillIndex } from "../scripts/build-skill-index.mjs";
// @ts-expect-error — plain .mjs helper, no types
import { hasFullHistory } from "../scripts/git-history.mjs";

const enNav: DefaultTheme.NavItem[] = [
  { text: "Guide", link: "/getting-started/quick-start" },
  { text: "API", link: "/api/editor" },
  { text: "Quality", link: "/quality/" },
  { text: "Examples", link: "/guide/examples" },
  { text: "Changelog", link: "/changelog" },
  { text: "Playground", link: "https://play.templatical.com" },
  {
    text: "1.x",
    items: [
      { text: "1.x (latest)", link: "/" },
      { text: "0.x", link: "https://v0.docs.templatical.com/", target: "_self" },
    ],
  },
];

const enSidebar: DefaultTheme.SidebarMulti = {
  // The pages the editor's "Learn more" links open. Their readers write
  // emails, so they get a sidebar of their own without the developer docs.
  "/help/": [
    {
      text: "Help with email issues",
      items: [
        { text: "Overview", link: "/help/" },
        { text: "Readability and accessibility", link: "/help/accessibility" },
        { text: "Links", link: "/help/links" },
        { text: "Layout", link: "/help/layout" },
        { text: "Email apps", link: "/help/email-apps" },
        { text: "Spam filters", link: "/help/spam-filters" },
        { text: "Languages", link: "/help/languages" },
      ],
    },
  ],
  "/": [
    {
      text: "Start here",
      items: [
        { text: "Starting points", link: "/getting-started/paths" },
        { text: "Author features", link: "/getting-started/author-features" },
        { text: "Hosted builders", link: "/getting-started/hosted-builders" },
      ],
    },
    {
      text: "Getting Started",
      items: [
        { text: "Quick Start", link: "/getting-started/quick-start" },
        { text: "Installation", link: "/getting-started/installation" },
        { text: "Embedding", link: "/getting-started/embedding" },
        {
          text: "Troubleshooting",
          link: "/getting-started/troubleshooting",
        },
        {
          text: "How Rendering Works",
          link: "/getting-started/how-rendering-works",
        },
      ],
    },
    {
      text: "Frameworks",
      items: [
        { text: "React (Vite)", link: "/frameworks/react" },
        { text: "Next.js", link: "/frameworks/nextjs" },
        { text: "React Router", link: "/frameworks/react-router" },
        { text: "Nuxt", link: "/frameworks/nuxt" },
        { text: "SvelteKit", link: "/frameworks/sveltekit" },
      ],
    },
    {
      text: "Guide",
      items: [
        { text: "Localized templates", link: "/guide/localized-templates" },
        { text: "Merge Tags", link: "/guide/merge-tags" },
        { text: "Logic Tags", link: "/guide/logic-tags" },
        { text: "Preview Rendering", link: "/guide/preview-rendering" },
        { text: "Layout", link: "/guide/layout" },
        { text: "Display Conditions", link: "/guide/display-conditions" },
        { text: "Custom Blocks", link: "/guide/custom-blocks" },
        { text: "Images", link: "/guide/images" },
        { text: "Countdown", link: "/guide/countdown" },
        { text: "Examples", link: "/guide/examples" },
      ],
    },
    {
      text: "Reference",
      items: [
        { text: "Block Types", link: "/guide/blocks" },
        { text: "Sections & Columns", link: "/guide/sections-and-columns" },
        { text: "Styling", link: "/guide/styling" },
        { text: "Editor accessibility", link: "/guide/accessibility" },
        {
          text: "Programmatic Templates",
          link: "/guide/programmatic-templates",
        },
      ],
    },
    {
      text: "AI",
      items: [
        { text: "Agent Skills", link: "/guide/agent-skill" },
        { text: "Bring Your Own AI Backend", link: "/guide/bring-your-own-ai" },
      ],
    },
    {
      text: "Customization",
      items: [
        { text: "Theming", link: "/guide/theming" },
        { text: "Block & Template Defaults", link: "/guide/defaults" },
        { text: "Custom Fonts", link: "/guide/fonts" },
        { text: "Internationalization", link: "/guide/i18n" },
        { text: "Shadow DOM", link: "/guide/shadow-dom" },
      ],
    },
    {
      text: "Connect your backend",
      items: [
        { text: "Overview", link: "/backend/" },
        { text: "Saving & Loading", link: "/backend/templates" },
        { text: "Version History", link: "/backend/version-history" },
        { text: "Comments", link: "/backend/comments" },
        { text: "Collaboration", link: "/backend/collaboration" },
        { text: "Saved Blocks", link: "/backend/saved-blocks" },
        { text: "Media", link: "/backend/media" },
        { text: "Test Emails", link: "/backend/test-email" },
        { text: "Rendering & Export", link: "/backend/render" },
        { text: "AI", link: "/backend/ai" },
        { text: "Translation", link: "/backend/translation" },
        { text: "MCP Server for Agents", link: "/backend/mcp" },
      ],
    },
    {
      text: "Quality",
      items: [
        { text: "Overview", link: "/quality/" },
        { text: "Options", link: "/quality/options" },
        { text: "Severity & fixes", link: "/quality/severity-and-fixes" },
        { text: "Headless usage", link: "/quality/headless-usage" },
        { text: "Contributing locales", link: "/quality/contributing-locales" },
        {
          text: "Accessibility",
          collapsed: true,
          items: [
            { text: "Overview", link: "/quality/accessibility/" },
            {
              text: "Rule catalog",
              link: "/quality/accessibility/rule-catalog",
            },
          ],
        },
        {
          text: "Structure",
          collapsed: true,
          items: [
            { text: "Overview", link: "/quality/structure/" },
            { text: "Rule catalog", link: "/quality/structure/rule-catalog" },
          ],
        },
        {
          text: "Links",
          collapsed: true,
          items: [
            { text: "Overview", link: "/quality/links/" },
            { text: "Rule catalog", link: "/quality/links/rule-catalog" },
          ],
        },
        {
          text: "Deliverability",
          collapsed: true,
          items: [
            { text: "Overview", link: "/quality/deliverability/" },
            {
              text: "Rule catalog",
              link: "/quality/deliverability/rule-catalog",
            },
          ],
        },
        {
          text: "Compatibility",
          collapsed: true,
          items: [
            { text: "Overview", link: "/quality/compatibility/" },
            {
              text: "Rule catalog",
              link: "/quality/compatibility/rule-catalog",
            },
          ],
        },
      ],
    },
    {
      text: "API Reference",
      items: [
        { text: "Editor", link: "/api/editor" },
        { text: "Types", link: "/api/types" },
        { text: "Renderer", link: "/api/renderer-typescript" },
        { text: "Template Tools", link: "/api/template-tools" },
        { text: "Operations", link: "/api/operations" },
        { text: "AI", link: "/api/ai-kit" },
        { text: "Events", link: "/api/events" },
      ],
    },
    {
      text: "Migration",
      items: [
        { text: "From Templatical 0.x", link: "/guide/migrating-to-1" },
        { text: "From Unlayer", link: "/guide/migration-from-unlayer" },
        { text: "From Beefree", link: "/guide/migration-from-beefree" },
        { text: "From Stripo", link: "/guide/migration-from-stripo" },
        { text: "From Topol", link: "/guide/migration-from-topol" },
        { text: "From Chamaileon", link: "/guide/migration-from-chamaileon" },
        {
          text: "From Easy Email Pro",
          link: "/guide/migration-from-easy-email-pro",
        },
        { text: "From MJML", link: "/guide/migration-from-mjml" },
        { text: "From HTML", link: "/guide/migration-from-html" },
      ],
    },
    {
      text: "Resources",
      items: [
        { text: "Changelog", link: "/changelog" },
        { text: "Versioning policy", link: "/guide/versioning" },
        { text: "Showcase", link: "/showcase" },
        { text: "License", link: "/license-faq" },
        { text: "Sponsor", link: "https://github.com/sponsors/orkhanahmadov" },
        // The machine-readable index, alongside the per-page `<link
        // rel="alternate">` the transformHead hook emits. A `.txt` path is not
        // treated as a route by VitePress's router, so this navigates to the
        // file in public/ rather than resolving as a page.
        { text: "llms.txt", link: "/llms.txt" },
      ],
    },
  ],
};

const deNav: DefaultTheme.NavItem[] = [
  { text: "Anleitung", link: "/de/getting-started/quick-start" },
  { text: "API", link: "/de/api/editor" },
  { text: "Qualität", link: "/de/quality/" },
  { text: "Beispiele", link: "/de/guide/examples" },
  { text: "Changelog", link: "/de/changelog" },
  { text: "Playground", link: "https://play.templatical.com" },
  {
    text: "1.x",
    items: [
      { text: "1.x (aktuell)", link: "/de/" },
      { text: "0.x", link: "https://v0.docs.templatical.com/de/", target: "_self" },
    ],
  },
];

const deSidebar: DefaultTheme.SidebarMulti = {
  // The pages the editor's "Learn more" links open. Their readers write
  // emails, so they get a sidebar of their own without the developer docs.
  "/de/help/": [
    {
      text: "Hilfe zu Problemen in E-Mails",
      items: [
        { text: "Übersicht", link: "/de/help/" },
        { text: "Lesbarkeit und Barrierefreiheit", link: "/de/help/accessibility" },
        { text: "Links", link: "/de/help/links" },
        { text: "Layout", link: "/de/help/layout" },
        { text: "E-Mail-Programme", link: "/de/help/email-apps" },
        { text: "Spamfilter", link: "/de/help/spam-filters" },
        { text: "Sprachen", link: "/de/help/languages" },
      ],
    },
  ],
  "/de/": [
    {
      text: "Einstieg",
      items: [
        { text: "Einstiegspunkte", link: "/de/getting-started/paths" },
        {
          text: "Funktionen für Autoren",
          link: "/de/getting-started/author-features",
        },
        {
          text: "Gehostete Builder",
          link: "/de/getting-started/hosted-builders",
        },
      ],
    },
    {
      text: "Erste Schritte",
      items: [
        { text: "Schnellstart", link: "/de/getting-started/quick-start" },
        { text: "Installation", link: "/de/getting-started/installation" },
        { text: "Einbetten", link: "/de/getting-started/embedding" },
        {
          text: "Fehlerbehebung",
          link: "/de/getting-started/troubleshooting",
        },
        {
          text: "So funktioniert das Rendering",
          link: "/de/getting-started/how-rendering-works",
        },
      ],
    },
    {
      text: "Frameworks",
      items: [
        { text: "React (Vite)", link: "/de/frameworks/react" },
        { text: "Next.js", link: "/de/frameworks/nextjs" },
        { text: "React Router", link: "/de/frameworks/react-router" },
        { text: "Nuxt", link: "/de/frameworks/nuxt" },
        { text: "SvelteKit", link: "/de/frameworks/sveltekit" },
      ],
    },
    {
      text: "Anleitung",
      items: [
        { text: "Lokalisierte Templates", link: "/de/guide/localized-templates" },
        { text: "Merge-Tags", link: "/de/guide/merge-tags" },
        { text: "Logik-Tags", link: "/de/guide/logic-tags" },
        {
          text: "Vorschau-Rendering",
          link: "/de/guide/preview-rendering",
        },
        { text: "Layout", link: "/de/guide/layout" },
        { text: "Anzeigebedingungen", link: "/de/guide/display-conditions" },
        { text: "Benutzerdefinierte Blöcke", link: "/de/guide/custom-blocks" },
        { text: "Bilder", link: "/de/guide/images" },
        { text: "Countdown", link: "/de/guide/countdown" },
        { text: "Beispiele", link: "/de/guide/examples" },
      ],
    },
    {
      text: "Referenz",
      items: [
        { text: "Blocktypen", link: "/de/guide/blocks" },
        { text: "Sektionen & Spalten", link: "/de/guide/sections-and-columns" },
        { text: "Styling", link: "/de/guide/styling" },
        {
          text: "Barrierefreiheit im Editor",
          link: "/de/guide/accessibility",
        },
        {
          text: "Programmatische Templates",
          link: "/de/guide/programmatic-templates",
        },
      ],
    },
    {
      text: "KI",
      items: [
        { text: "Agent-Skills", link: "/de/guide/agent-skill" },
        { text: "Eigenes KI-Backend", link: "/de/guide/bring-your-own-ai" },
      ],
    },
    {
      text: "Anpassung",
      items: [
        { text: "Theming", link: "/de/guide/theming" },
        { text: "Block- & Template-Standards", link: "/de/guide/defaults" },
        { text: "Benutzerdefinierte Schriften", link: "/de/guide/fonts" },
        { text: "Internationalisierung", link: "/de/guide/i18n" },
        { text: "Shadow DOM", link: "/de/guide/shadow-dom" },
      ],
    },
    {
      text: "Backend anbinden",
      items: [
        { text: "Überblick", link: "/de/backend/" },
        { text: "Speichern & Laden", link: "/de/backend/templates" },
        { text: "Versionsverlauf", link: "/de/backend/version-history" },
        { text: "Kommentare", link: "/de/backend/comments" },
        { text: "Zusammenarbeit", link: "/de/backend/collaboration" },
        { text: "Gespeicherte Blöcke", link: "/de/backend/saved-blocks" },
        { text: "Medien", link: "/de/backend/media" },
        { text: "Test-E-Mails", link: "/de/backend/test-email" },
        { text: "Rendering & Export", link: "/de/backend/render" },
        { text: "KI", link: "/de/backend/ai" },
        { text: "Übersetzung", link: "/de/backend/translation" },
        { text: "MCP-Server für Agenten", link: "/de/backend/mcp" },
      ],
    },
    {
      text: "Qualität",
      items: [
        { text: "Überblick", link: "/de/quality/" },
        { text: "Optionen", link: "/de/quality/options" },
        {
          text: "Schweregrade & Fixes",
          link: "/de/quality/severity-and-fixes",
        },
        { text: "Headless-Nutzung", link: "/de/quality/headless-usage" },
        { text: "Lokalen beitragen", link: "/de/quality/contributing-locales" },
        {
          text: "Barrierefreiheit",
          collapsed: true,
          items: [
            { text: "Überblick", link: "/de/quality/accessibility/" },
            {
              text: "Regelkatalog",
              link: "/de/quality/accessibility/rule-catalog",
            },
          ],
        },
        {
          text: "Struktur",
          collapsed: true,
          items: [
            { text: "Überblick", link: "/de/quality/structure/" },
            {
              text: "Regelkatalog",
              link: "/de/quality/structure/rule-catalog",
            },
          ],
        },
        {
          text: "Links",
          collapsed: true,
          items: [
            { text: "Überblick", link: "/de/quality/links/" },
            { text: "Regelkatalog", link: "/de/quality/links/rule-catalog" },
          ],
        },
        {
          text: "Zustellbarkeit",
          collapsed: true,
          items: [
            { text: "Überblick", link: "/de/quality/deliverability/" },
            {
              text: "Regelkatalog",
              link: "/de/quality/deliverability/rule-catalog",
            },
          ],
        },
        {
          text: "Kompatibilität",
          collapsed: true,
          items: [
            { text: "Überblick", link: "/de/quality/compatibility/" },
            {
              text: "Regelkatalog",
              link: "/de/quality/compatibility/rule-catalog",
            },
          ],
        },
      ],
    },
    {
      text: "API-Referenz",
      items: [
        { text: "Editor", link: "/de/api/editor" },
        { text: "Typen", link: "/de/api/types" },
        { text: "Renderer", link: "/de/api/renderer-typescript" },
        { text: "Template Tools", link: "/de/api/template-tools" },
        { text: "Operationen", link: "/de/api/operations" },
        { text: "KI", link: "/de/api/ai-kit" },
        { text: "Ereignisse", link: "/de/api/events" },
      ],
    },
    {
      text: "Migration",
      items: [
        { text: "Von Templatical 0.x", link: "/de/guide/migrating-to-1" },
        { text: "Von Unlayer", link: "/de/guide/migration-from-unlayer" },
        { text: "Von Beefree", link: "/de/guide/migration-from-beefree" },
        { text: "Von Stripo", link: "/de/guide/migration-from-stripo" },
        { text: "Von Topol", link: "/de/guide/migration-from-topol" },
        { text: "Von Chamaileon", link: "/de/guide/migration-from-chamaileon" },
        {
          text: "Von Easy Email Pro",
          link: "/de/guide/migration-from-easy-email-pro",
        },
        { text: "Von MJML", link: "/de/guide/migration-from-mjml" },
        { text: "Von HTML", link: "/de/guide/migration-from-html" },
      ],
    },
    {
      text: "Ressourcen",
      items: [
        { text: "Changelog", link: "/de/changelog" },
        { text: "Versionierungsrichtlinie", link: "/de/guide/versioning" },
        { text: "Showcase", link: "/de/showcase" },
        { text: "Lizenz", link: "/de/license-faq" },
        { text: "Sponsern", link: "https://github.com/sponsors/orkhanahmadov" },
        // Deliberately without the /de/ prefix every other link here carries:
        // llms.txt is English-only by design (build-agent-surface.mjs skips
        // de/), so /de/llms.txt does not exist. Both locales point at the one
        // index.
        { text: "llms.txt", link: "/llms.txt" },
      ],
    },
  ],
};

export default defineConfig({
  title: "Templatical",
  description:
    "Embeddable drag-and-drop email editor SDK for your own app and backend. Open source, MIT-licensed.",
  cleanUrls: true,
  // Page dates come from git. A shallow clone would date every page to its
  // one commit, so lastUpdated (and the sitemap's lastmod) is on only with
  // full history; on Cloudflare Pages the build unshallows first.
  lastUpdated: hasFullHistory(),
  // VitePress scans the whole project root for *.md, which otherwise renders
  // the vitest fixtures under tests/fixtures/ as real, navigable pages.
  srcExclude: ["tests/**"],
  sitemap: {
    hostname: SITE_URL,
  },
  // Serve each page's source markdown beside its rendered page: append `.md`
  // to the page's URL, or `index.md` when that URL ends in `/`. Agents that
  // fetch rendered HTML read mangled examples of this product's own merge-tag
  // and logic-tag syntax; source markdown sidesteps that entirely.
  // buildEnd receives VitePress's SiteConfig, which carries outDir — verified
  // against the installed types (`buildEnd?: (siteConfig: SiteConfig) => …`).
  buildEnd: ({ outDir }) => {
    copyMarkdownSources(outDir);
    // The Agent Skill at /.well-known/agent-skills/ (build-skill-index.mjs).
    writeSkillIndex(outDir);
  },
  // robots.txt advertises the raw-markdown convention to crawlers. This is the
  // same signal in-band, for an agent that lands on a rendered page directly
  // and never fetches robots.txt or /llms.txt.
  //
  // The href is the page's markdown SOURCE path, not its rendered URL:
  // copyMarkdownSources writes each twin at its source path, so the twin of
  // `guide/widgets/index.md` sits at /guide/widgets/index.md while cleanUrls
  // serves the page itself at /guide/widgets/. pageData.filePath is exactly
  // that source path, and it is empty for virtual pages (the 404, which has no
  // markdown source and so no twin to point at).
  //
  // Each page also names its own canonical and og:url, built with the same
  // urlFor that writes the page urls in llms.txt. A site-wide value would mark
  // every page a duplicate of the home page.
  transformHead: ({ pageData }) => {
    const title = pageData.title || "Templatical — Drag-and-Drop Email Editor";
    const description =
      pageData.frontmatter?.description ||
      "Production-ready drag-and-drop email editor. Merge tags, custom blocks, dark mode, and MJML output.";
    const social: HeadConfig[] = [
      ["meta", { property: "og:title", content: title }],
      ["meta", { property: "og:description", content: description }],
      ["meta", { name: "twitter:title", content: title }],
      ["meta", { name: "twitter:description", content: description }],
    ];
    if (!pageData.filePath) return social;
    const url = urlFor(pageData.relativePath);
    return [
      ...social,
      [
        "link",
        {
          rel: "alternate",
          type: "text/markdown",
          href: `/${pageData.filePath}`,
        },
      ],
      ["link", { rel: "canonical", href: url }],
      ["meta", { property: "og:url", content: url }],
    ];
  },
  head: [
    [
      "link",
      {
        rel: "icon",
        type: "image/svg+xml",
        href: "https://templatical.com/logo-small.svg",
      },
    ],
    ["meta", { name: "author", content: "Templatical" }],
    ["meta", { property: "og:type", content: "website" }],
    [
      "meta",
      {
        property: "og:image",
        content: "https://docs.templatical.com/og-image.png",
      },
    ],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
    [
      "meta",
      {
        name: "twitter:image",
        content: "https://docs.templatical.com/og-image.png",
      },
    ],
  ],
  themeConfig: {
    logo: "https://templatical.com/logo.svg",
    siteTitle: "Templatical",

    socialLinks: [
      {
        icon: "github",
        link: "https://github.com/templatical/sdk",
      },
    ],

    search: {
      provider: "local",
    },
  },
  locales: {
    root: {
      label: "English",
      lang: "en",
      title: "Templatical",
      description:
        "Embeddable drag-and-drop email editor SDK for your own app and backend. Open source, MIT-licensed.",
      themeConfig: {
        nav: enNav,
        sidebar: enSidebar,
        editLink: {
          pattern:
            "https://github.com/templatical/sdk/edit/main/apps/docs/:path",
          text: "Edit this page on GitHub",
        },
        footer: {
          message:
            'Released under the <a href="https://github.com/templatical/sdk/blob/main/LICENSE">MIT License</a>.',
          copyright: "Copyright © 2026-present Templatical",
        },
      },
    },
    de: {
      label: "Deutsch",
      lang: "de",
      title: "Templatical",
      description:
        "Einbettbares Drag-and-Drop-E-Mail-Editor-SDK für Ihre eigene App und Ihr eigenes Backend. Open Source, MIT-lizenziert.",
      themeConfig: {
        nav: deNav,
        sidebar: deSidebar,
        editLink: {
          pattern:
            "https://github.com/templatical/sdk/edit/main/apps/docs/:path",
          text: "Diese Seite auf GitHub bearbeiten",
        },
        footer: {
          message:
            'Veröffentlicht unter der <a href="https://github.com/templatical/sdk/blob/main/LICENSE">MIT-Lizenz</a>.',
          copyright: "Copyright © 2026-present Templatical",
        },
        docFooter: {
          prev: "Vorherige Seite",
          next: "Nächste Seite",
        },
        outline: {
          label: "Auf dieser Seite",
        },
        lastUpdated: {
          text: "Zuletzt aktualisiert",
        },
        darkModeSwitchLabel: "Erscheinungsbild",
        lightModeSwitchTitle: "Zum hellen Modus wechseln",
        darkModeSwitchTitle: "Zum dunklen Modus wechseln",
        sidebarMenuLabel: "Menü",
        returnToTopLabel: "Nach oben",
        langMenuLabel: "Sprache ändern",
      },
    },
  },
});
