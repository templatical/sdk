# Qualität

`@templatical/quality` ist das Dachpaket für die Template-Qualitäts-Werkzeuge von Templatical — deterministische Linter, die Autorenfehler im Editor und in Headless- / CI-Prüfungen erkennen. MIT-lizenziert, ESM, kein Vue, kein DOM. `@templatical/quality/internal` dient Templaticals eigenen Paketen und ist nicht durch Semver abgedeckt.

## Linter

| Linter                                             | Was er erkennt                                                                                                                                                                                                                                   | Standard-Schweregrade                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| **[Barrierefreiheit](./accessibility/)**           | Fehlender Alt-Text, niedriger Kontrast, vage CTAs, übersprungene Überschriftenebenen, zu kleine Touch-Ziele, lange GROSSBUCHSTABEN, target=_blank ohne rel, fehlender Preheader, …                                                               | überwiegend error/warning                                 |
| **[Struktur](./structure/)**                       | Doppelte Block-IDs, Sektionen mit falscher Spaltenanzahl, verschachtelte Sektionen, leere Sektionen, leere Spalten, Heros, die als normale Sektion dargestellt werden, Hintergrundbilder, die Outlook unter Windows nicht übereinanderlegen kann | überwiegend error; einige warning                         |
| **[Links](./links/)**                              | Gefährliche URL-Schemata (`javascript:`), nicht unterstützte Protokolle, fehlerhafte `mailto:` / `tel:`, relative URLs, Staging-/localhost-URLs, die ins Template lecken                                                                         | überwiegend warning; `link.javascript-protocol` ist error |
| **[Zustellbarkeit](./deliverability/)**            | Abweichender URL-Linktext, URL-Kürzer, IP-Links und bildlastige E-Mails mit wenig Text                                                                                                                                                           | warning oder info                                         |
| **[Kompatibilität](./compatibility/)**             | Nicht unterstütztes durchgereichtes HTML und CSS sowie kompilierte Gmail-Größe                                                                                                                                                                   | warning oder info                                         |
| **[Lokalisierung](/de/guide/localized-templates)** | Fehlende Übersetzungen, veraltete Quell-Hashes und abweichende Merge-Tags                                                                                                                                                                        | warning                                                   |

Alle Linter liefern dieselbe `LintIssue`-Struktur und teilen sich dieselbe Optionsfläche (`LintOptions`) — Konsumenten können sie also in jeder Kombination ausführen, Ergebnisse zusammenführen und beim Gruppieren nach `ruleId`-Präfix (`a11y.*`, `structure.*`, `link.*`, `deliverability.*`, `compat.*`, `localization.*`) filtern. Schweregrad-Overrides stehen in einer Top-Level-Map `rules`, nach Regel-ID geordnet. Schwellenwerte und Host-Listen jedes Linters liegen unter seinem eigenen Schlüssel (`a11y`, `structure`, `link`, `deliverability`, `compat`, `localization`); setzen Sie einen Schlüssel auf `false`, um den jeweiligen Linter komplett zu deaktivieren.

**Alles mit einem Aufruf ausführen.** `lintTemplate(content, options?)` ist der einzelne aggregierte Einstiegspunkt — er führt alle Linter aus und liefert die zusammengeführten `LintIssue[]` (zuerst Barrierefreiheit, dann Struktur, dann Links, dann Zustellbarkeit, dann Kompatibilität, dann Lokalisierung). Greifen Sie standardmäßig dazu; die einzelnen Linter-Funktionen bleiben exportiert, falls Sie nur eine Teilmenge ausführen wollen. Um eine Kategorie zu überspringen, setzen Sie ihren Schlüssel auf `false`: `lintTemplate(content, { structure: false })`. Siehe [Headless-Nutzung](./headless-usage).

`contentLocale` wählt die geprüfte Version, `messageLocale` die Meldungssprache. Wörterbücher bleiben eine Vereinigung aller Sprachen. Die drei `localization.*`-Regeln stehen unter [Optionen](./options#localization), mit [Fallback, Veraltung und Merge-Tag-Verhalten](/de/guide/localized-templates).

## Architektur

<svg viewBox="0 0 640 370" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;max-width:640px;margin:1.5em auto;display:block;">
  <defs>
    <marker id="ah-quality-de" markerWidth="8" markerHeight="6" refX="4" refY="3" orient="auto">
      <path d="M0,0 L8,3 L0,6" fill="#94a3b8"/>
    </marker>
  </defs>
  <rect x="10" y="10" width="180" height="80" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5" rx="10"/>
  <text x="100" y="38" font-family="ui-sans-serif, system-ui, sans-serif" font-size="14" font-weight="600" fill="#1e293b" text-anchor="middle">TemplateContent</text>
  <text x="100" y="60" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#64748b" text-anchor="middle">JSON-Blockbaum</text>
  <text x="100" y="76" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#64748b" text-anchor="middle">aus Editor oder DB</text>
  <line x1="190" y1="50" x2="225" y2="50" stroke="#94a3b8" stroke-width="1.5" marker-end="url(#ah-quality-de)"/>
  <rect x="230" y="2" width="180" height="30" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5" rx="8"/>
  <text x="320" y="16" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="600" fill="#1e293b" text-anchor="middle">lintAccessibility()</text>
  <text x="320" y="28" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#92400e" text-anchor="middle">a11y.* Regeln</text>
  <rect x="230" y="38" width="180" height="30" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5" rx="8"/>
  <text x="320" y="52" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="600" fill="#1e293b" text-anchor="middle">lintStructure()</text>
  <text x="320" y="64" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#92400e" text-anchor="middle">structure.* Regeln</text>
  <rect x="230" y="74" width="180" height="30" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5" rx="8"/>
  <text x="320" y="88" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="600" fill="#1e293b" text-anchor="middle">lintLinks()</text>
  <text x="320" y="100" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#92400e" text-anchor="middle">link.* Regeln</text>
  <rect x="230" y="110" width="180" height="30" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5" rx="8"/>
  <text x="320" y="124" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="600" fill="#1e293b" text-anchor="middle">lintDeliverability()</text>
  <text x="320" y="136" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#92400e" text-anchor="middle">deliverability.* Regeln</text>
  <rect x="230" y="146" width="180" height="30" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5" rx="8"/>
  <text x="320" y="160" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="600" fill="#1e293b" text-anchor="middle">lintCompatibility()</text>
  <text x="320" y="172" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#92400e" text-anchor="middle">compat.* rules</text>
  <rect x="230" y="182" width="180" height="18" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5" rx="8"/>
  <text x="320" y="195" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="600" fill="#1e293b" text-anchor="middle">lintLocalization()</text>
  <line x1="410" y1="50" x2="445" y2="50" stroke="#94a3b8" stroke-width="1.5" marker-end="url(#ah-quality-de)"/>
  <rect x="450" y="10" width="180" height="80" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5" rx="10"/>
  <text x="540" y="36" font-family="ui-sans-serif, system-ui, sans-serif" font-size="14" font-weight="600" fill="#1e293b" text-anchor="middle">LintIssue[]</text>
  <text x="540" y="58" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#64748b" text-anchor="middle">Schweregrad · Nachricht · Vorschlag ·</text>
  <text x="540" y="74" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#64748b" text-anchor="middle">reference · blockId · optionaler fix</text>
  <line x1="30" y1="205" x2="610" y2="205" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="6 4"/>
  <text x="320" y="230" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" font-weight="600" fill="#64748b" text-anchor="middle">Verwendet von</text>
  <rect x="40" y="255" width="160" height="60" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1" rx="8"/>
  <text x="120" y="281" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="600" fill="#1e293b" text-anchor="middle">Panel „Probleme“</text>
  <text x="120" y="299" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#64748b" text-anchor="middle">Editor-Sidebar</text>
  <rect x="240" y="255" width="160" height="60" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1" rx="8"/>
  <text x="320" y="281" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="600" fill="#1e293b" text-anchor="middle">Canvas-Badges</text>
  <text x="320" y="299" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#64748b" text-anchor="middle">Symbole pro Block</text>
  <rect x="440" y="255" width="160" height="60" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1" rx="8"/>
  <text x="520" y="281" font-family="ui-sans-serif, system-ui, sans-serif" font-size="13" font-weight="600" fill="#1e293b" text-anchor="middle">Headless / CI</text>
  <text x="520" y="299" font-family="ui-sans-serif, system-ui, sans-serif" font-size="11" fill="#64748b" text-anchor="middle">gespeicherte Templates</text>
</svg>

Das Paket trifft keine UI-Annahmen. Das `useTemplateLint`-Composable des Editors lädt `@templatical/quality` per dynamischem Import nach, ruft alle Linter über den einzelnen `lintTemplate`-Aufruf bei (entprellten) Inhaltsänderungen auf und speist den zusammengeführten Issue-Strom in den **Probleme**-Sidebar-Tab und die Per-Block-Canvas-Badges. `applyFix(issue)` führt jeden Patch über den bestehenden Block-Update-Pfad des Editors aus — Fixes landen so als ordentliche Undo-Einträge.

## Installation

`@templatical/quality` ist eine optionale Abhängigkeit des Editors und wird standardmäßig mitinstalliert. Sie können es weglassen: Der Editor funktioniert ohne das Paket und blendet den Tab „Probleme“ aus. Für die Headless-Nutzung oder um es wieder hinzuzufügen, installieren Sie es ausdrücklich:

::: code-group

```bash [npm]
npm install @templatical/quality
```

```bash [pnpm]
pnpm add @templatical/quality
```

```bash [yarn]
yarn add @templatical/quality
```

```bash [bun]
bun add @templatical/quality
```

:::

::: tip CDN-Nutzer
Wenn Sie Templatical per CDN laden, gibt es nichts zu installieren. Das Editor-CDN-Bundle liefert `@templatical/quality` als separat ausgelagerten Code-Split-Chunk aus, der automatisch nachgeladen wird, sobald Linting aktiv ist.
:::

## Editor anbinden {#wire-into-the-editor}

Übergeben Sie `lint` an `init()`:

```ts
import { init } from "@templatical/editor";

const editor = init({
  container: "#editor",
  uiLocale: "de",
  lint: {
    rules: {
      "a11y.img-missing-alt": "warning",
      "a11y.text-all-caps": "off",
      "structure.empty-column": "info",
      "link.localhost-or-staging": "error",
    },
    a11y: { thresholds: { minFontSize: 16 } },
    link: { nonProductionHosts: ["*.staging.*", "*.preview.*"] },
    deliverability: { thresholds: { minTextLength: 250 } },
    compat: { thresholds: { maxHtmlBytes: 92_160 } },
  },
});
```

[Im Playground öffnen](https://play.templatical.com/scenes/issues)

Der Tab „Probleme“ und die Canvas-Badges erscheinen automatisch, sobald das Quality-Paket verfügbar ist. Bei `lint === false` — oder wenn jeder Linter-Key (`a11y`, `structure`, `link`, `deliverability`, `compat`, `localization`) auf `false` steht — lädt der Editor das Paket gar nicht erst nach: kein Chunk-Download, keine UI.

Standardmäßig hat jedes Issue einen Link **Mehr erfahren** für die Person, die die E-Mail bearbeitet. Er öffnet den Abschnitt der Regel in den [Hilfeseiten](/de/help/), die das Problem und die Lösung in einfacher Sprache und ohne Code erklären. [`lint.references`](./options#learn-more-links) ändert oder verbirgt den Link.

Setzen Sie einen einzelnen Linter auf `false`, um nur dessen Regeln auszuschalten:

```ts
init({ container: "#editor", lint: { link: false } });
```

## Schnellzugriff

- [Optionen](./options) — `rules`, `messageLocale`, pro-Tool-Namensräume `a11y` / `structure` / `link` / `deliverability` / `compat` / `localization`.
- [Schweregrade & Fixes](./severity-and-fixes) — Schweregrad-Modell + wie Auto-Fix-Patches im Editor landen.
- [Hilfeseiten](/de/help/) — was Ihre Nutzer sehen, wenn sie bei einem Issue **Mehr erfahren** wählen.
- [Headless-Nutzung](./headless-usage) — `lintTemplate` + Validierung gespeicherter Templates in CI / Server-Save-Handlern.
- [Lokalen beitragen](./contributing-locales) — Regel-Nachrichten + Vague-Text-Dictionaries hinzufügen.
- [Barrierefreiheits-Linter](./accessibility/) — was er erkennt, Regelkatalog.
- [Struktur-Linter](./structure/) — was er erkennt, Regelkatalog.
- [Links-Linter](./links/) — was er erkennt, Regelkatalog.
- [Zustellbarkeits-Linter](./deliverability/) — Inhaltsmuster und Regelkatalog.
- [Kompatibilitäts-Linter](./compatibility/) — Client-Support für durchgereichte Inhalte und kompilierte Größe.
