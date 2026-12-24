---
title: Versionierungsrichtlinie
description: Ab 1.0 folgt Templatical der semantischen Versionierung. Nur ein Major-Release bricht die öffentliche API, ein Minor-Release erweitert sie, ein Patch behebt Fehler, und alle Pakete teilen eine Versionsnummer.
---

# Versionierungsrichtlinie

Ab 1.0 folgt Templatical der [semantischen Versionierung](https://semver.org/lang/de/): Nur ein Major-Release entfernt oder ändert etwas an der unten aufgeführten öffentlichen API, ein Minor-Release erweitert sie, und ein Patch-Release behebt Fehler. Jedes `@templatical/*`-Paket erscheint mit derselben Versionsnummer.

## Öffentliche API

Alles in dieser Liste fällt unter semver. Jedes exportierte Element ist öffentlich; kein Teil davon ist experimentell.

| Oberfläche | Was abgedeckt ist |
|---|---|
| Paket-Einstiegspunkte und ihre Typen | Jeder unten aufgeführte Einstiegspunkt (jeder Schlüssel in den `exports` der `package.json` eines Pakets außer `./internal`) und jeder Name und Typ, den er exportiert |
| `init()`-Konfiguration und die Editor-Instanz | Jede `init()`-Option mit Typ und Standardwert sowie jede Methode, Eigenschaft und jedes Ereignis der Instanz, zu der `init()` aufgelöst wird ([Editor-API](/de/api/editor), [Ereignisse](/de/api/events)) |
| Gespeichertes Template-JSON | `TemplateContent`, `SavedBlock` und jeder Blocktyp, wie `@templatical/template-tools/schema.json` sie beschreibt und `schemaVersion` sie versioniert ([Template-Versionen](/de/api/template-versions)) |
| Operations-Protokoll | `OperationBatch`, `RevisionedBatch`, deren `schemaVersion` und `origin` (`BatchOrigin`), jede Operation und ihre Fehlercodes ([Operationen](/de/api/operations)) |
| CLI | Die Befehle und Flags von `templatical`, der `--json`-Umschlag `{ ok, version: 1, data?, error?: { code, message } }`, die Form von `data` jedes Befehls, die Fehlercodes `usage`, `missing_dependency`, `invalid_input` und `internal` sowie die Exit-Codes `0`–`3` ([Template Tools](/de/api/template-tools#exit-codes)) |
| Theme-Tokens | Jede `--tpl-user-*`-CSS-Custom-Property, die der Editor und die Medienbibliothek lesen ([Theming](/de/guide/theming)) |
| Regel-IDs der Qualitätsprüfung | Jede ID in `RuleId` (zum Beispiel `a11y.img-missing-alt`) und ihr Standard-Schweregrad ([Qualität](/de/quality/)) |
| KI-Protokoll | Die Header `Templatical-AI-Wire: 1` und `Templatical-Session`, jede Route, jeder Request- und Response-Body und jedes SSE-Ereignis zwischen `@templatical/ai-kit/client` und Ihrem Backend ([KI-Protokoll](/de/api/ai-kit#das-protokoll)) |
| Fehlercodes | Jeder `SdkErrorCode`-Wert, den ein `SdkError` trägt |

Die Paket-Einstiegspunkte sind:

| Paket | Einstiegspunkte |
|---|---|
| `@templatical/editor` | `.`, `./style.css` |
| `@templatical/core` | `.` |
| `@templatical/types` | `.` |
| `@templatical/renderer` | `.` |
| `@templatical/quality` | `.` |
| `@templatical/media-library` | `.`, `./style.css` |
| `@templatical/template-tools` | `.`, `./live`, `./schema.json`, `./custom-block-schema.json` und das Binary `templatical` |
| `@templatical/ai-kit` | `.`, `./client`, `./server`, `./testing`, `./adapters/anthropic`, `./adapters/openai`, `./adapters/vercel`, `./prompts/*`, `./schema/*`, `./eval/*` |
| `@templatical/import-beefree`, `@templatical/import-chamaileon`, `@templatical/import-easy-email-pro`, `@templatical/import-html`, `@templatical/import-mjml`, `@templatical/import-stripo`, `@templatical/import-topol`, `@templatical/import-unlayer` | `.` |

Bei `./prompts/*`, `./schema/*` und `./eval/*` von `@templatical/ai-kit` sind die Dateipfade öffentlich. Der Wortlaut der Prompts und die Evaluationsfälle darin können sich in jedem Release ändern, weil sie die Modellausgabe abstimmen und keine Typen enthalten.

## Nicht öffentliche API

Diese Teile können sich in jedem Release ändern, auch in einem Patch. Verlassen Sie sich nicht darauf.

| Oberfläche | Stattdessen |
|---|---|
| `@templatical/types/internal` und `@templatical/quality/internal` | Der Haupteinstiegspunkt des Pakets. Diese Einstiegspunkte dienen Templaticals eigenen Paketen. |
| `tpl-*`-CSS-Klassen und jedes CSS außer den `--tpl-user-*`-Tokens | `--tpl-user-*`-Tokens und `themeOverrides` |
| Die DOM-Struktur des Editors | Die Methoden und Ereignisse der Instanz |
| `data-testid`-Attribute | Die Methoden und Ereignisse der Instanz |
| Die exakten Bytes des MJML und HTML, die der Renderer ausgibt | Das gerenderte Ergebnis. Was die E-Mail zeigt und wie sie sich in Mail-Clients verhält, ist öffentlich; Leerraum, Attributreihenfolge und Klassennamen im Markup sind es nicht. |

## Major-, Minor- und Patch-Releases

| Release | Was es enthalten darf |
|---|---|
| Major (`2.0.0`) | Etwas Öffentliches entfernen oder umbenennen. Ein Feld oder einen Parameter zur Pflicht machen. Einen Typ einengen, den Sie übergeben. Ein geänderter Standardwert oder ein geändertes dokumentiertes Verhalten. Ein geänderter CLI-Exit-Code oder ein entferntes oder umbenanntes `--json`-Feld. Ein entferntes oder umbenanntes Theme-Token oder eine entfernte oder umbenannte Regel-ID. Der Standard-Schweregrad einer Regel wird auf `error` angehoben, oder eine Lint-Kategorie wird standardmäßig eingeschaltet. |
| Minor (`1.1.0`) | Neue Exporte, Optionen, Methoden, Ereignisse, Befehle, Flags, Tokens und Blocktypen. Neue optionale Felder und Parameter. Eine Union, die Sie übergeben, akzeptiert mehr Mitglieder. Neue Qualitätsregeln mit `warning` oder `info`. Eine Deprecation. Ein Migrationsschritt für gespeicherte Daten. |
| Patch (`1.0.1`) | Fehlerbehebungen und Dokumentation. Eine Korrektur, die eine Ausgabe auf das bringt, was die Dokumentation bereits beschreibt, ist ein Patch. |

Eine Union, die das SDK Ihnen zurückgibt, etwa `SdkErrorCode`, `BlockType`, `RuleId` oder `BatchOrigin`, kann in einem Minor-Release neue Mitglieder bekommen. Code, der per `switch` darauf verzweigt, behandelt einen unbekannten Wert mit einem `default`-Zweig.

## Richtlinie für Lint-Regeln

Ein Minor-Release fügt Qualitätsregeln nur mit dem Schweregrad `warning` oder `info` hinzu. `templatical validate` beendet sich nur bei einem `error`-Befund mit `1`, daher lässt ein Minor-Release keinen CI-Schritt scheitern, der vorher durchlief.

Der Standard-Schweregrad einer Regel steigt nur in einem Major-Release auf `error`, und nur dort wird eine neue Lint-Kategorie standardmäßig eingeschaltet. Der Changelog eines Minor-Release kündigt das vorher an („wird im nächsten Major-Release `error`“). Setzen Sie den Schweregrad der Regel selbst in `LintOptions.rules`, um ihn früher zu übernehmen oder den alten zu behalten.

## Deprecation

Ein Minor-Release markiert ein Element mit einem `@deprecated`-Tag als veraltet, das seinen Ersatz nennt. Das Element funktioniert weiter, bis es entfernt wird, frühestens im nächsten Major-Release. Der Changelog führt jede Deprecation und jede Entfernung mit ihrem Ersatz auf.

## Gespeicherte Daten

Ein Release, das die Bedeutung eines gespeicherten Feldes ändert, liefert einen Migrationsschritt mit, und `CURRENT_SCHEMA_VERSION` steigt um eins. Jeder Einstiegspunkt, der gespeicherte Inhalte lädt (Editor, Renderer, Operations-Engine), migriert ältere Inhalte beim Laden, sodass Templates aus einem früheren Release weiter laden. Die strukturelle Validierung (`validateTemplate`, `templatical validate`) prüft das gespeicherte Dokument so, wie es vorliegt. Besteht eine Datei die strukturelle Validierung, weist `templatical validate` darauf hin, dass sie in einer älteren `schemaVersion` gespeichert ist, und `templatical migrate <file> --write` schreibt sie in der aktuellen Version. Ein neues optionales Feld ändert die Version nicht.

Inhalte aus einem neueren SDK, deren `schemaVersion` über der `CURRENT_SCHEMA_VERSION` dieses SDK liegt, werden mit `schema_version_unsupported` abgelehnt und nie geraten. Ein Release mit niedrigerer `CURRENT_SCHEMA_VERSION` kann Templates, die nach diesem Schritt gespeichert wurden, nicht lesen. Wenn ein Upgrade die Version erhöht, aktualisieren Sie daher jede Stelle, die gespeicherte Templates liest (Ihr Backend, die CLI, serverseitiges Rendering), zusammen mit dem Editor. Siehe [Template-Versionen](/de/api/template-versions).

## Eine gemeinsame Version

Jedes `@templatical/*`-Paket erscheint mit derselben Versionsnummer, auch wenn sich nur eines davon geändert hat. Installieren Sie alle in derselben Version. Ein Major-Release hebt jedes Paket auf die nächste Major-Version.

## Prüfen

- Die Breaking Changes jedes Release stehen im [Changelog](/de/changelog) unter `Breaking changes:`, jeweils mit ihrem Ersatz.
- `npm ls --all | grep @templatical/` zeigt für jedes installierte Templatical-Paket dieselbe Version.
