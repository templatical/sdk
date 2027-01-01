---
description: LintOptions verwendet die Kategorien der Regelpräfixe (a11y, structure, link, deliverability, compat, localization), eine zentrale rules-Map und messageLocale für die Sprache der Meldungen; der Editor akzeptiert false oder EditorLintOptions.
---

# Optionen

`lintTemplate(content, options?)` und jede kategorieweise `lint*`-Funktion akzeptieren dieselben `LintOptions`. Regel-Overrides stehen in einer einzigen `rules`-Map auf oberster Ebene, mit vollständigen Regel-IDs als Schlüsseln.

```ts
interface LintOptions {
  disabled?: boolean;
  messageLocale?: string;
  contentLocale?: string;
  customBlocks?: CustomBlockDefinition[];
  mergeTagSyntax?: SyntaxPresetName | SyntaxPreset;
  rules?: Partial<Record<RuleId, Severity>>;
  a11y?: false | A11yLintOptions;
  structure?: false | StructureLintOptions;
  link?: false | LinkLintOptions;
  deliverability?: false | DeliverabilityLintOptions;
  compat?: false | CompatLintOptions;
  localization?: false | LocalizationLintOptions;
}

type Severity = "error" | "warning" | "info" | "off";
type LintCategory =
  "a11y" | "structure" | "link" | "deliverability" | "compat" | "localization";
```

`RuleId` ist die exportierte Union aller ausgelieferten Regel-IDs. `LintIssue.category` ist erforderlich und entspricht dem Präfix von `LintIssue.ruleId`. Ein zur Laufzeit unbekannter Override-Schlüssel wird ignoriert und löst pro unbekannter ID und Prozess eine Warnung aus.

## `rules`

Die Map gilt für `lintTemplate` und jede kategorieweise Funktion. `"off"` unterdrückt eine Regel. Eine Kategorie mit `false` deaktiviert alle ihre Regeln.

```ts
import { lintTemplate } from "@templatical/quality";
import { createDefaultTemplateContent } from "@templatical/types";

const content = createDefaultTemplateContent();
const issues = lintTemplate(content, {
  rules: {
    "a11y.img-missing-alt": "warning",
    "structure.empty-column": "info",
    "link.localhost-or-staging": "error",
    "deliverability.low-text": "off",
    "compat.css-display-flex": "off",
    "localization.untranslated": "warning",
  },
});
```

Die Regelkataloge nennen die Standardschweregrade. [Schweregrade und Fixes](./severity-and-fixes) beschreibt den Vertrag für Befunde und Fixes.

## `messageLocale` und `contentLocale`

`messageLocale` wählt die Sprache der Meldungen und ist standardmäßig `"en"`; nicht gebündelte Sprachen fallen auf Englisch zurück. `contentLocale` wählt die von `lintTemplate` geprüfte Inhaltsversion und ist standardmäßig `content.settings.locale`. Der Editor setzt beide selbst: sein UI-`uiLocale` liefert `messageLocale`, die aktive Template-Sprache liefert `contentLocale`. Host-Anwendungen können diese Felder nicht über `init({ lint })` übergeben.

```ts
import { lintTemplate } from "@templatical/quality";
import { createDefaultTemplateContent } from "@templatical/types";

const content = createDefaultTemplateContent();
content.settings.locales = ["de"];
lintTemplate(content, { messageLocale: "en", contentLocale: "de" });
```

Die Wörterbücher für vage Texte enthalten Phrasen aller registrierten Sprachen; `messageLocale` begrenzt die Erkennung nicht. Eine unbekannte Inhaltssprache wirft `SdkError` mit Code `unknown_locale`. `customBlocks` liefert Definitionen für die Textsuche bei Lokalisierung, `mergeTagSyntax` wählt die Syntax für Merge-Tag-Vergleiche (Standard: Liquid). Der Editor liefert beide Werte.

## Kategorien und Schwellenwerte

| Schlüssel        | Optionstyp                  | Weitere Felder                                                                | Standard                                   |
| ---------------- | --------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------ |
| `a11y`           | `A11yLintOptions`           | `thresholds?: Partial<LintThresholds>`                                        | aktiv                                      |
| `structure`      | `StructureLintOptions`      | keine                                                                         | aktiv                                      |
| `link`           | `LinkLintOptions`           | `nonProductionHosts?: string[]`                                               | aktiv                                      |
| `deliverability` | `DeliverabilityLintOptions` | `thresholds?: Partial<DeliverabilityThresholds>`; `shortenerHosts?: string[]` | aktiv                                      |
| `compat`         | `CompatLintOptions`         | `thresholds?: Partial<CompatibilityThresholds>`                               | aktiv                                      |
| `localization`   | `LocalizationLintOptions`   | keine                                                                         | für andere Sprachen als den Standard aktiv |

Jede Kategorie akzeptiert `false`. Die Standards für `a11y.thresholds` sind `altMaxLength: 125`, `minFontSize: 14`, `allCapsMinLength: 20` und `minTouchTargetPx: 44`. `deliverability.thresholds.minTextLength` ist standardmäßig `200`. `compat.thresholds.maxHtmlBytes` ist für `lintCompiledHtml` standardmäßig `92_160` Byte. Partielle Schwellenwerte behalten die übrigen Standards.

`link.nonProductionHosts` ersetzt die Standard-Hostmuster. `*` passt auf beliebig viele Zeichen einschließlich Punkten; Muster gelten für den ganzen Host und ignorieren Groß-/Kleinschreibung. `deliverability.shortenerHosts` ersetzt `DEFAULT_SHORTENER_HOSTS`; erweitern Sie die Konstante mit Spread-Syntax.

```ts
import { lintTemplate } from "@templatical/quality";
import { createDefaultTemplateContent } from "@templatical/types";

const content = createDefaultTemplateContent();
lintTemplate(content, {
  a11y: { thresholds: { minFontSize: 16 } },
  link: { nonProductionHosts: ["*.preview.*"] },
  deliverability: { thresholds: { minTextLength: 250 } },
  compat: { thresholds: { maxHtmlBytes: 92_160 } },
});
```

## `localization`

Für Nichtstandardversionen standardmäßig aktiv. `localization: false` unterdrückt diese Prüfungen; den Schweregrad einer Regel überschreiben Sie in der Top-Level-Map `rules`. `lintLocalization(content, options?)` ist für gezielte Prüfungen exportiert; bevorzugen Sie `lintTemplate`, das die Projektion und alle Kategorien prüft.

| Regel | Standard | Bedeutung |
| --- | --- | --- |
| `localization.untranslated` | `warning` | Ein nichtleeres Standardtextfeld hat keine Übersetzung |
| `localization.stale` | `warning` | Der `sourceHash` eines übersetzten Felds stimmt nicht mehr mit dem Standard überein |
| `localization.merge-tags-differ` | `error` | Die Merge-Tag-Multimenge im übersetzten Text weicht vom Standard ab |

Ausgeblendete Blöcke und ihre Nachfahren sind ausgeschlossen. Die Standardsprache erzeugt keine Lokalisierungsbefunde. Siehe [Fehlende Werte](/de/guide/localized-templates#missing-values), [Veraltete Werte](/de/guide/localized-templates#out-of-date-values) und [Merge-Tags](/de/guide/localized-templates#merge-tags). `validate --locale` endet bei dieser Regel mit Exit 1, weil ihr Schweregrad `error` ist. Fehlende und veraltete Übersetzungen bleiben Warnungen.

## „Mehr erfahren“-Links {#learn-more-links}

`init({ lint: { references } })` (nur im Editor, ab 1.1) steuert den Link „Mehr erfahren“ jedes Problems im Tab „Probleme“, etwa um Ihre eigenen Hilfeseiten zu öffnen. Der Typ ist `false | ((issue: LintIssue) => string | null)`.

| Wert | Link |
| --- | --- |
| weggelassen | Die eigene `reference` des Problems, der Abschnitt der Regel in den [Hilfeseiten](/de/help/) |
| `false` | Keiner, bei keinem Problem |
| eine Funktion | Die URL, die sie für das Problem zurückgibt; `null` oder `""` blendet den Link dieses Problems aus |

```ts
import { init } from "@templatical/editor";

const helpPages: Record<string, string> = {
  "a11y.img-missing-alt": "https://help.example.com/alt-text",
};

await init({
  container: "#editor",
  lint: { references: (issue) => helpPages[issue.ruleId] ?? null },
});
```

Die Funktion ist synchron und läuft bei jedem Rendern des Panels. Schlagen Sie die URL also nach, statt sie abzurufen. Wirft sie einen Fehler, wird der Link ausgeblendet, und `onError` erhält den Fehler einmal pro Regel. Die Headless-Funktionen `lint*` kennen diese Option nicht; lesen oder ersetzen Sie dort `issue.reference` selbst.

## Lint deaktivieren

Headless-Aufrufer können mit `disabled: true` sofort ein leeres Ergebnis erhalten. Im Editor verwenden Sie `init({ container, lint: false })`: Das Quality-Paket wird nicht importiert, der Tab „Probleme“ und Inline-Badges erscheinen nicht. `EditorLintOptions` lässt `disabled`, `messageLocale`, `contentLocale`, `customBlocks` und `mergeTagSyntax` aus. Hinzu kommt `references`. Wenn alle Kategorien `false` sind, wird Quality ebenfalls nicht importiert.

## Prüfung

`pnpm --filter @templatical/quality run test` prüft Regel-Overrides und Kategorien. Prüfen Sie in einer Editor-Instanz mit `lint: false`, dass der Tab „Probleme“ und Inline-Badges fehlen. Öffnen Sie mit `references: false` den Tab „Probleme“ und prüfen Sie, dass kein Problem einen Link „Mehr erfahren“ hat.
