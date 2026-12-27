---
title: Template Tools
description: API-Referenz für @templatical/template-tools — die CLI und Bibliothek zum Validieren, Rendern, Bearbeiten, Importieren, Austauschen von Sprachtexten und Live-Vorschauen von Templatical-Templates und Custom Blocks außerhalb des Editors.
---

# Template Tools

`@templatical/template-tools` ist die CLI und Bibliothek hinter jeder mechanischen Operation auf einem Templatical-Template: sein JSON validieren, es zu MJML oder HTML rendern, eine gezielte Änderung anwenden, es aus dem Exportformat eines anderen Editors importieren, seine Sprachtexte austauschen oder es live im echten Templatical-Editor anzeigen. Außerdem prüft, rendert und zeigt sie Definitionen von [Custom Blocks](/de/guide/custom-blocks) an. MIT-lizenziert, auf npm veröffentlicht, und läuft über `npx`, ohne dass irgendetwas in Ihr Projekt installiert wird und ohne Templatical-Konto.

Der mitgelieferte [Agent Skill](/de/guide/agent-skill) steuert diese CLI intern — jeder Befehl, den ein KI-Coding-Agent beim Bauen oder Bearbeiten eines Templates mit dem Skill ausführt, ist einer der unten dokumentierten Befehle. Die CLI selbst braucht keinen Agenten: Alles hier funktioniert genauso aus einer Shell, einem Skript oder einem CI-Job. Den Skill installieren Sie mit `npx skills add templatical/sdk`.

## Aufruf

Jeder Befehl hat dieselbe Form:

```bash
npx -y @templatical/template-tools <command> [options]
```

Mit `--json` erscheint genau eine Zeile auf stdout: `{ "ok": boolean, "version": 1, "data"?: …, "error"?: { "code": string, "message": string } }`. `ok` ist genau dann `true`, wenn der Exit-Code 0 ist. Lesen Sie `data` für das Ergebnis, das der Befehl zuvor direkt ausgegeben hat, auch wenn `validate` Probleme gefunden hat (`ok: false`, Exit 1, kein `error`). `error` steht nur da, wenn der Befehl kein Ergebnis erzeugen konnte: `usage` (Exit 2), `missing_dependency` (Exit 3), `invalid_input` (Exit 1) oder `internal` (Exit 2). `data` und `error` erscheinen nie zusammen. Im lesbaren Modus gehen Fehler an stderr und stdout bleibt leer. Als Projekt-Abhängigkeit installiert heißt die ausführbare Datei `templatical`.

**Pinnen Sie in CI eine exakte Version.** Die CLI und das Blockmodell, gegen das sie validiert (`@templatical/types`), werden gemeinsam veröffentlicht — ein Aufruf ohne Version passt also immer zu sich selbst, kann aber zwischen zwei Durchläufen strenger werden, ohne dass eine Änderung von Ihnen das erklärt. Mit einer gepinnten Version wird ein Versionssprung zu einem überprüfbaren Diff.

## Befehle

| Befehl | Funktion |
|---|---|
| `validate <file> [--html]` | Strukturprüfung, dann der Qualitäts-Lint |
| `schema [--out <file>]` | Gibt das Block-JSON-Schema aus |
| `render <file> [--format mjml\|html] [-o <file>]` | Rendert zu MJML oder zu versandfertigem HTML |
| `edit <file> --op '<json>'` \| `--ops <file>` | Wendet eine Operation oder einen Batch an und schreibt das Ergebnis |
| `migrate <file> [--write]` | Bringt ein Template auf die aktuelle `schemaVersion` |
| `import <file> [--format <fmt>]` \| `--list-formats` | Konvertiert ein Design aus einem anderen Tool in Templatical-JSON |
| `strings export <file> --locale <tag>` | Exportiert Sprachtexte als JSON |
| `strings import <file> <strings.json>` | Wendet akzeptierte Übersetzungen an und meldet Ablehnungen |
| `live` \| `live reload` \| `live stop` | Zeigt das Template live im echten Editor an, inklusive Handbearbeitung |
| `live --custom-block <file> [--host <file>] [--fetch [--values '<json>']]` | Zeigt eine Custom-Block-Definition live im echten Editor an |
| `custom-block validate <file>` | Prüft eine Custom-Block-Definition: Schema, Liquid, E-Mail-Client-Sicherheit, MJML |
| `custom-block render <file> [--state <name>] [--format mjml\|html] [-o <file>]` | Rendert das Specimen eines Custom Blocks zu MJML oder HTML |
| `custom-block fetch <file> [--values '<json>']` | Führt das `dataSourcePreview`-Rezept der Definition einmal aus |
| `list` | Listet die Arbeits-Templates in `.templatical/` |

`--json` (siehe unten) ist ein globales Flag — es funktioniert bei jedem der obigen Befehle identisch, nicht nur bei einigen. Jeder Befehl, der eine Datei anfasst, akzeptiert außerdem `--cwd <dir>` und löst relative Pfade dagegen auf, statt gegen das eigene Arbeitsverzeichnis des Prozesses.

### `validate <file> [--locale <tag>]`

```bash
npx -y @templatical/template-tools validate emails/welcome.json
```

Strukturelle Validierung gegen das generierte JSON-Schema, danach `lintTemplate` für Barrierefreiheit, Struktur, Links, Zustellbarkeit, Kompatibilität und Lokalisierung. `--locale de` wählt die geprüfte Version (Standard ist `settings.locale`), nicht die Meldungssprache. `--html` kompiliert die gewählte Version zur Prüfung der HTML-Größe und benötigt `mjml`. Fehlende/veraltete Übersetzungen sind Warnungen. `localization.merge-tags-differ` hat `severity: "error"` und endet daher mit Exit `1` und `data.valid` falsch. Eine unbekannte Locale ergibt Exit `1` als `invalid_input` (`unknown_locale` in `error.message` mit `--json`, auf stderr im lesbaren Modus) und hat kein `data`; ein leerer oder fehlender `--locale`-Wert ist Fehlbedienung (Exit `2`, `usage`). Übergeben Sie `--definitions <file>` für benutzerdefinierte `text`- und `textarea`-Übersetzungen; dieselben Definitionen erreichen Validierung, Qualitäts-Lint und `--html`-Rendering. Siehe [Lokalisierte Templates](/de/guide/localized-templates#check-your-work). Ein Template mit älterer `schemaVersion` (oder ohne eine) wird migriert validiert, und stderr nennt `templatical migrate`; eine neuere oder ungültige `schemaVersion` ist ein Strukturfehler. `--json` legt `{ valid, issues }` in `data`, mit `--html` zusätzlich `htmlBytes` und `migratedFrom` (die gespeicherte Version), wenn die Datei älter ist, ein `blocks`-Array hat und die Migration gelingt, ob gültig oder nicht. Kann ein Migrationsschritt einen Wert nicht lesen (etwa eine Tabellenzellen-ID, die kein String ist), wird die Datei so geprüft, wie sie vorliegt, ohne `migratedFrom` und ohne Hinweis auf stderr. Strukturprobleme stehen zuerst; der Lint läuft erst, wenn das Template strukturell gültig ist, sodass ein Array die jeweils erzeugte Menge hält. Jedes Issue ist `{ ruleId, severity, message, path?, blockId? }`; Lint-Issues tragen zusätzlich `{ blockId, category, ruleId, severity, message, suggestion, reference }`, optional mit `excerpt`, `clients` und `fix` (`{ description, removesBlock? }`, den die CLI nicht anwendet). `path` ist ein JSON Pointer (`""` an der Wurzel des Templates). `blockId` ist `null` für ein Lint-Issue des ganzen Templates. Wählen Sie Lokalisierungsbefunde über `ruleId` aus, zum Beispiel, indem Sie `validate template.json --locale de --json` an `jq '.data.issues[] | select(.ruleId | startswith("localization."))'` weiterleiten. Eine Ausnahme im Qualitäts-Linter ist `error.code` `internal` (Exit 2) ohne `data`.

### `schema [--out <file> | -o <file>]`

```bash
npx -y @templatical/template-tools schema --out block-schema.json
```

Gibt dasselbe JSON-Schema aus, gegen das `validate` prüft — das Blockmodell als reines JSON-Schema-Dokument, nützlich, um einen LLM-Prompt zu grounden oder Typen in einer anderen Sprache zu generieren. Ohne `--out`/`-o` wird auf stdout ausgegeben; damit wird stattdessen in diese Datei geschrieben (übergeordnete Verzeichnisse werden bei Bedarf angelegt), und es erscheint nichts auf stdout.

### `render <file> [--locale <tag>] [--format mjml|html] [--out <file> | -o <file>]`

```bash
npx -y @templatical/template-tools render emails/welcome.json --format html -o welcome.html
```

Standardmäßig `--format mjml`. `--format html` kompiliert dieses MJML weiter und benötigt das optionale Paket `mjml` — siehe „Optionale Abhängigkeiten" unten. Das Template wird vor dem Rendern strukturell validiert, sodass ein ungültiges Template mit derselben Fehlerliste scheitert, die auch `validate` liefern würde, statt mit einem Renderer-Absturz. Ohne `--out`/`-o` erscheint das Ergebnis auf stdout.

`--locale de` rendert Deutsch; ohne Angabe wird der Standard gerendert. Unbekannte Locales ergeben Exit `1` als `invalid_input` (`unknown_locale` in `error.message` mit `--json`, auf stderr im lesbaren Modus) ohne `data`. Fehlende/leere `--locale`-Werte ergeben Exit `2`. Der Renderer löst Text, Überschreibungen, ausgeblendete Blöcke und Einstellungen vor der MJML-Ausgabe auf. Mit `--definitions <file>` rendert er jeden benutzerdefinierten Typ aus dem Liquid-Template seiner Definition und bindet dessen Stylesheet ein.

### Strings

`strings export <template.json> --locale <tag>` exportiert standardmäßig fehlende und veraltete Zeichenketten. Für ein gespeichertes Template mit deutscher Version:

```bash
npx -y @templatical/template-tools strings export template.json --locale de --out strings.de.json --json
npx -y @templatical/template-tools strings import template.json strings.de.json --json
```

Setzen Sie zwischen Export und Import `text` jedes Eintrags auf seine Übersetzung. `id`, `sourceHash` und jeder Platzhalter bleiben unverändert. Einträge ohne `text` werden übersprungen; ein leerer `text` wird angewendet, wenn die Quelle keine Platzhalter enthält, und sonst als `tags_changed` abgelehnt. Die Datei ist `{ "templatical": "strings/1", "sourceLocale": "en", "targetLocale": "de", "strings": [] }`; `strings` enthält [`LocaleString`](/de/api/types)-Einträge (`id`, `format`, maskiertes `source`, `sourceHash`, optionales maskiertes `text`). Ein veralteter Eintrag, dessen Standardwert sich nach der Übersetzung geändert hat, hat kein `text`: Seine gespeicherte Übersetzung steht in `previous`, maskiert wie `source`. Der Import liest `previous` nie, daher bleibt ein veralteter Eintrag ohne `text` veraltet; schreiben Sie sein `text` aus dem aktuellen `source`. Tokens werden beim Import aus den aktuellen Standardwerten neu erzeugt und stehen nicht in der Datei. HTML-Blöcke, leere Standardwerte, `set`-Überschreibungen und ausgeblendete Blöcke sind vom Export ausgeschlossen.

Beide Befehle arbeiten mit einer Sprachversion, nie mit der Standardsprache des Templates. `strings export --locale` mit der Standardsprache oder eine Strings-Datei, deren `targetLocale` die Standardsprache ist, ergibt Exit `1` als `invalid_input` (die Meldung steht mit `--json` in `error.message` und es gibt kein `data`; der lesbare Modus schreibt sie auf stderr). Der Import lehnt eine Strings-Datei ab, deren `sourceLocale` nicht die Standardsprache des Templates ist, etwa eine, die exportiert wurde, bevor eine andere Sprache zum Standard wurde: Er endet mit Exit `2` (`usage`) und schreibt nichts. Exportieren Sie die Zeichenketten erneut.

| Flag | Vertrag |
|---|---|
| `--only gaps\|all` | Exportauswahl; Standard `gaps` enthält fehlende und veraltete Felder. `all` enthält auch aktuelle Übersetzungen. |
| `--block <id>` | Exportiert Felder eines Blocks. |
| `--syntax <preset>` | Merge-Tag-Syntax beim Export und Import: `liquid` (Standard), `handlebars`, `mailchimp`, `ampscript`. |
| `--definitions <file>` | JSON-Array benutzerdefinierter Blockdefinitionen, für beide Befehle. |
| `--do-not-translate <file>` | JSON-Array geschützter Begriffe, für beide Befehle. Höchstens 500 Begriffe mit je 1–100 Zeichen nach dem Trimmen. Abgleich mit Groß-/Kleinschreibung, längste zuerst, ohne Überlappungen, in Text und HTML-Attributwerten. Wortgrenzen sind Zeichen außer Unicode-Buchstaben, Zahlen oder `_`. |
| `--out <file>` | Exportziel; Standard stdout. Importziel; Standard überschreibt das Eingabe-Template. Erstellt übergeordnete Verzeichnisse. |

Verwenden Sie dieselbe Syntax, Definitionen und geschützten Begriffe bei beiden Befehlen, und dieselbe Version von template-tools: Platzhalter in Tabellenzellen können sich zwischen Versionen unterscheiden. Exportieren Sie nach einem Upgrade deshalb neu, statt eine Datei zu importieren, die eine ältere Version exportiert hat. Maskierung und exakte Platzhalterprüfung folgen dem [Übersetzungsvertrag](/de/backend/translation#provider-vertrag): `<x id="n"/>` im Text und `__xn__` in HTML-Attributen, mit einer gemeinsamen ID-Folge pro Feld. Der Import prüft Platzhalter, stellt die Originalbytes wieder her und lehnt danach unsicheres Markup mit `unsafe_html` ab:

- **`html`-Zeichenketten:** Erlaubte Tags sind `p`, `strong`, `b`, `em`, `i`, `u`, `s`, `a`, `br`, `span`, `sub`, `sup`, `mark` (einschließlich Merge-/Logik-Chips). Jedes `on*`-Attribut wird abgelehnt, ebenso eine Zeichenkette, die innerhalb eines Tags endet. Ein Kommentar, ein CDATA-Abschnitt, eine Deklaration oder eine Verarbeitungsanweisung wird abgelehnt, es sei denn, der Standardwert des Feldes enthält genau denselben, Byte für Byte; Browser beenden einen CDATA-Abschnitt in HTML am ersten `>`.
- **`style`-Attribute in `html`-Zeichenketten:** Jeder `style`-Wert in der Zeichenkette, an jedem Element, muss einem `style`-Wert im Standardwert des Feldes Byte für Byte und wie geschrieben entsprechen: Andere Leerzeichen, Groß-/Kleinschreibung oder Zeichenreferenzen ergeben einen anderen Wert. Ein neuer oder geänderter Wert wird mit `unsafe_html` abgelehnt, weil ein Style eine Remote-Datei laden oder die E-Mail überlagern kann. Eine Übersetzung, die einen Standard-Style an ein anderes Element verschiebt, weglässt oder keine Styles hat, wird angenommen. Verglichen wird der Text wie geschrieben: Das Übersetzen im Editor dekodiert Zeichenreferenzen zuerst und akzeptiert daher `AT&#38;T` für einen Standardwert `AT&amp;T`, was der Import ablehnt; siehe den [Übersetzungsvertrag](/de/backend/translation#provider-vertrag).
- **URL-Attribute in `html`-Zeichenketten** folgen dem Editor-Sanitizer (`sanitizeHtml`). Nur `href`, `xlink:href`, `background`, `poster` und `src` aus `HTML_URL_ATTRIBUTES` werden als URLs geprüft. Zeichenreferenzen werden dekodiert, Tab, LF und CR entfernt, führende Steuerzeichen und Leerzeichen abgeschnitten und nachgestellte Leerraumzeichen entfernt, wie es ein Browser tut. Diese Attribute dürfen leer oder relativ sein, ein `#`-Fragment oder `http:`, `https:`, `mailto:`, `tel:`, `ftp:`, `ftps:`, `sms:`, `xmpp:` oder `cid:` verwenden. Nur `src` darf zusätzlich eine `data:image/`-URL vom Typ `png`, `jpeg`, `jpg`, `gif`, `webp` oder `svg+xml` sein, gefolgt von `;` (etwa `data:image/png;base64,…`). Jedes andere Schema wird abgelehnt, auch `javascript:`, `vbscript:`, `data:` und `file:`. `srcdoc`, `ping`, `formaction` und `action` aus `HTML_FORBIDDEN_ATTRIBUTES` werden immer abgelehnt, auch bei leeren Werten oder mit `https:`. Tags und `on*`-Handler werden getrennt geprüft.
- **Zeichenketten im `text`-Format,** einschließlich der Custom-Block-Felder `text` und `textarea`: Jedes Tag, jeder Kommentar, CDATA-Abschnitt und jede Deklaration muss auch im Standardwert des Feldes stehen, Byte für Byte. Eine Zeichenkette, die innerhalb eines Tags endet, zählt als Tag. Ein `<` direkt vor einem Buchstaben gilt als Markup, daher wird `a<b` abgelehnt, sofern der Standardwert dieses Markup nicht Byte für Byte enthält. Schreiben Sie einen Vergleich als `a < b` mit Leerzeichen. Die lesbare Ausgabe gibt dann unter dem abgelehnten Eintrag `A "<" directly before a letter reads as markup. Write "a < b" with a space.` aus; die `--json`-Ablehnung behält die Form `{ id, reason }`.

Ablehnungsgründe beim Import sind `stale` (Hash des aktuellen Standardwerts geändert), `tags_changed` (Platzhalter oder wiederhergestellte Tags/Begriffe weichen ab), `unknown_field`, `not_translatable` und `unsafe_html`. Akzeptierte Zeichenketten werden validiert und geschrieben, auch wenn andere abgelehnt werden. Ablehnungen erhalten die gespeicherten Werte dieser Felder. Import endet mit `0`, wenn nichts abgelehnt wird, sonst mit `1`, `ok: false` und dem Ergebnis in `data`. Export endet mit `0`. Eine unbekannte Locale ergibt Exit `1` als `invalid_input` (`unknown_locale` in `error.message` mit `--json`, auf stderr im lesbaren Modus) und hat kein `data`. Die Standardsprache ergibt Exit `1` als `invalid_input` ohne `data`. Fehlende Argumente und eine Strings-Datei aus einer anderen Standardsprache ergeben Exit `2` (`usage`). Eine unlesbare Datei, eine Datei, die nicht das Strings-Format hat, oder ungültige Definitions- oder Begriffsdateien ergeben Exit `1` (`invalid_input`).

Ohne `--out` gibt der lesbare Export die Strings-Datei selbst aus. Mit `--json` steht diese Datei in `data`. Mit `--out <file> --json` ist `data` `{ file, sourceLocale, targetLocale, count }` und die lesbare stdout bleibt leer. Imports `--json`-`data` ist `{ applied, rejected: [{ id, reason }], skipped: [{ id, reason }], file }`; `applied` zählt Felder. `ok` ist falsch, sobald ein Feld abgelehnt wurde. `skipped` listet jeden Eintrag ohne `text`: `reason` ist `"stale"`, wenn das Feld veraltet ist, sonst `"missing"`. Die lesbare Ausgabe gibt pro Eintrag eine Zeile `Skipped <id>: <reason>` aus. Ein übersprungener Eintrag lässt sein Feld unverändert und ändert den Exit-Code nicht. Ein Template mit älterer `schemaVersion` (oder ohne eine) wird zuerst im Speicher migriert. Wird kein Feld übernommen, schreibt der Import nichts, und `data` ist `{ applied: 0, rejected, skipped, migratedFrom }` ohne `file`, sodass der Stack, der die Datei geschrieben hat, sie weiter lesen kann. Wird ein Feld übernommen, wird die Datei in der aktuellen `schemaVersion` geschrieben: `data` ergänzt `migratedFrom`, und stderr meldet, dass die Datei nun in der aktuellen Version gespeichert ist. Prüfen Sie `ok` und jeden Eintrag in `data.rejected` und lesen Sie danach `data.issues` von `validate template.json --locale de --json`, um verbleibende fehlende/veraltete Werte zu prüfen.

### Definitionen

`validate`, `render`, `edit` und `strings` akzeptieren `--definitions <file>`, ein JSON-Array von [`CustomBlockDefinition`](/de/guide/custom-blocks#customblockdefinition). Jeder Eintrag wird mit `validateCustomBlockDefinition` geprüft; ungültige Eingaben ergeben Exit `1` (`invalid_input`). Benutzerdefinierte Übersetzungen umfassen `text`- und `textarea`-Felder. Liquid ist eine feste Abhängigkeit; die HTML-Kompilierung benötigt weiterhin das optionale Paket `mjml`. Definitionen liefern sowohl benutzerdefiniertes Rendering als auch CSS jedes Typs für `render` und `validate --html`.

### `edit <file> --op '<json>'` oder `--ops <file>`

```bash
npx -y @templatical/template-tools edit emails/welcome.json \
  --op '{"op":"updateBlock","blockId":"button_1","set":{"backgroundColor":"#1d4ed8"}}'
```

Eine Operation über `--op '<json>'`, oder ein Batch über `--ops <file>`, das auf ein JSON-Array derselben Form zeigt — nie beides. Die Operationen sind das Vokabular, das Editor und Collaboration-Backends teilen — `addBlock`, `moveBlock`, `deleteBlock`, `updateBlock`, `updateSettings` und `setContent` —, beschrieben in der [Operations-Referenz](/de/api/operations). Eine Operation in der alten Form `{ "operation", "data" }` wird mit einem Hinweis auf die neue abgelehnt.

Ein Batch wird der Reihe nach und alles-oder-nichts angewendet: Die erste abgelehnte Operation stoppt den ganzen Batch, es wird nichts geschrieben, und der Fehler nennt die Operation, ihren Code und den Grund (`Operation 2 (updateBlock) was refused: block_missing — …`). Nennt die Engine einen Block, etwa den ersten Block, der in einer Sprache ausgeblendet ist, die nicht zum Standard werden kann, endet die Meldung mit `Block: "<id>".`, sofern der Grund diese ID nicht schon in doppelten Anführungszeichen enthält. Eine Ablehnung endet mit Exit `2` (`usage`). Im lesbaren Modus steht die Meldung auf stderr und stdout bleibt leer. Mit `--json` ist dieselbe Meldung der Umschlag auf stdout und stderr bleibt leer. Selbst wenn jede Operation eines Batches erfolgreich ist, wird das Ergebnis vor dem Schreiben noch einmal strukturell validiert — eine Abfolge, die ein ungültiges Dokument erzeugt, wird abgelehnt, und die Datei bleibt unangetastet. Bei Erfolg überschreibt `edit` `<file>` direkt; es gibt kein `--out`.

Übergeben Sie `--definitions definitions.json`, wenn Sie eine Sprache mit benutzerdefinierten `text`- oder `textarea`-Feldern zum Standard machen. `edit` erfasst deren Pfade in `setDefaultLocale.customTextFields`, sodass die bisherige Standardsprache aktuelle Kopien unübersetzter benutzerdefinierter Felder behält. Vorhandene Metadaten bleiben erhalten, und jede Operation verwendet das Ergebnis der vorherigen Operationen. Das Ergebnis wird vor dem Schreiben mit diesen Definitionen validiert.

### `migrate <file> [--write]`

```bash
npx -y @templatical/template-tools migrate emails/welcome.json --write
```

Bringt gespeichertes Template-JSON auf die aktuelle [`schemaVersion`](/de/api/template-versions). Ohne `--write` gibt es das migrierte Template aus und lässt die Datei unverändert; mit `--write` überschreibt es `<file>` nur, wenn ein Schritt lief. `--json` gibt `{ from, to, migrated }` aus, ohne `--write` zusätzlich `content` und `file`, wenn eine Datei geschrieben wurde. Exit `0`, wenn das Template aktuell ist oder migriert wurde; Exit `1`, wenn die Datei kein `blocks`-Array hat oder ein neueres SDK sie geschrieben hat. Auch `edit` schreibt die aktuelle Version, sodass eine Datei, die es bearbeitet, nebenbei migriert wird.

### `import <file> [--format <fmt>] [--default-locale <tag>] [--out <path>]` oder `import --list-formats`

```bash
npx -y @templatical/template-tools import design.json --format unlayer --default-locale de
```

Konvertiert ein Design aus dem Exportformat eines anderen Tools in ein neues Templatical-Template, standardmäßig nach `.templatical/<basename>.json` geschrieben. `--out <path>` ist ein Pfad relativ zu `--cwd` oder absolut, wie `--out` bei jedem anderen Befehl. `--json` legt `{ format, file, report, customFonts }` in `data`; `report` ist der vollständige `ImportReport` (`entries`, `warnings`, `summary`). Die lesbare Ausgabe nennt weiterhin die Zähler. Ohne `--format` erkennt `import` das Format anhand der Dateiendung und des Inhalts — für die meisten Exporte zuverlässig, aber geben Sie `--format` explizit an, wenn die Erkennung danebenliegt. Das Ergebnis enthält einen Konvertierungsbericht: wie viele Blöcke sauber konvertiert wurden, wie viele angenähert wurden, wie viele auf einen rohen HTML-Block zurückgefallen sind und wie viele übersprungen wurden.

Führen Sie `import --list-formats` aus (optional mit `--json`), um zu sehen, welche Konverter-Pakete gerade tatsächlich aus Ihrem aktuellen Arbeitsverzeichnis auflösbar sind — siehe „Optionale Abhängigkeiten" unten.

`--default-locale <tag>` übergibt dem Konverter die Standardsprache, wenn die Quelle keine angibt; andernfalls hat die deklarierte Sprache Vorrang. Ohne beide Angaben gilt `"en"`. Ein Wert, der nach `_` zu `-` kein Sprach-Tag ist, endet mit Exit-Code `2` (`--default-locale needs a language tag such as en or de-AT, not "<value>".`). Eine deklarierte Sprache, die kein Tag ist, etwa <code v-pre>&lt;html lang="{{lang}}"&gt;</code>, wird mit einer Warnung ignoriert, und es gilt `--default-locale` oder `"en"`. Beefree, Unlayer und Topol erhalten dokumentierte Sprachzuordnungen und melden verworfene Übersetzungen in `report.warnings`. Prüfen Sie die geschriebene Datei mit `validate --locale <tag>`.

### `live` · `live reload` · `live stop`

Startet einen lokalen Server, der den echten Templatical-Editor (von der CDN geladen) in Ihrem Browser öffnet und eine Arbeits-Template-Datei in `.templatical/` per Server-Sent Events synchron hält. `live reload` überträgt Ihre letzte Änderung auf die geöffnete Seite und lässt Notizen an Blöcken stehen. Es endet mit `1` und überträgt nichts, wenn die Arbeitsdatei fehlt oder kein gültiges JSON ist. `live reload --consume-annotations` löscht diese Notizen, nachdem das Reload die Arbeitsdatei gelesen hat. `live stop` beendet den Server. `[--file <f>]` wählt die Arbeitsdatei, `[--port <n>]` wählt den Port (Standard `4747`, mit Rückfall auf einen zufälligen freien Port, falls belegt), `[--cwd <d>]` löst beides gegen ein anderes Verzeichnis als das aktuelle auf, und `--no-open` überspringt das automatische Öffnen eines Browsers. Das ist das Protokoll, auf dem der Live-Modus des [Agent Skill](/de/guide/agent-skill) aufbaut — dort steht, wie ein Agent es Zug um Zug steuert; der CLI-Befehl hier startet und stoppt nur den Server.

`live --custom-block <file>` liefert statt eines Templates eine Custom-Block-Definition aus: Die Arbeitsfläche zeigt den Block einmal pro Specimen-Zustand (Standardwerte, leer, langer Text, Repeatables an ihren Grenzen, umgekehrte Booleans), und `--host <file>` hängt dieses Specimen an eines Ihrer Templates an. Der Block jedes Zustands behält seine ID über Reloads hinweg, sodass eine Notiz daran weiter auf ihn zeigt. `--fetch` fügt oben einen Zustand „fetched“ hinzu, gefüllt durch das `dataSourcePreview`-Rezept der Definition mit den Standardwerten der Felder, überschrieben durch `--values` (ein JSON-Objekt). Es läuft beim Start und erneut bei jedem `live reload`, dessen Ausgabe das Ergebnis meldet; schlägt die Anfrage fehl, steht ihr Fehler an der Stelle dieses Zustands. Ohne `--fetch` stellt die Vorschau beim Start und beim Reload keine Anfrage. Der Datenquellen-Button des Editors ruft das Rezept auf, sobald die Definition eines hat, mit oder ohne `--fetch`: Er sendet nur die Feldwerte an die Bridge, die die `${env:…}`-Header-Werte des Rezepts auflöst und den Endpunkt des Rezepts aufruft; der Editor sendet oder empfängt die Header selbst nie. Die Bridge nimmt die Anfrage nur mit Loopback-`Host`, JSON-Content-Type und, wenn ein `Origin` gesendet wird, einem Loopback-Origin auf dem Port der Bridge an. Eine Seite einer anderen Website kann sie nicht senden; jeder Prozess auf Ihrem Rechner kann es. `--custom-block` und `--file` schließen sich aus, und `--host` gilt nur zusammen mit `--custom-block`. `live reload` endet mit `1` und überträgt nichts, wenn die Definition oder das Host-Template fehlt oder ungültig ist. Pro Verzeichnis läuft ein Server: Wer einen für eine andere Datei oder einen anderen Modus startet, während einer läuft, erhält einen Nutzungsfehler, der den laufenden benennt — führen Sie dann zuerst `live stop` aus. `live reload` und `live stop` handeln nur, wenn der Server am Port der PID-Datei auf `GET /identity` mit diesem Verzeichnis und der PID aus der PID-Datei antwortet; jede andere PID-Datei ist ein Nutzungsfehler. Ein Server, der nicht innerhalb von 3 s antwortet, wird gesondert gemeldet, weil ein ausgelasteter Bridge-Prozess wieder antworten kann: Versuchen Sie es erneut. `live` ersetzt eine PID-Datei, deren Prozess beendet ist, und lehnt eine ab, deren Prozess noch läuft, aber nicht so antwortet: Beenden Sie diesen Prozess, wenn er ein Live-Server ist, und löschen Sie sonst `.templatical/live-server.pid`. `live stop` beendet diesen Server mit `POST /shutdown` und sendet kein Signal: Schlägt die Anfrage fehl, endet der Befehl mit `2`, nennt die PID und lässt die PID-Datei stehen, damit Sie den Prozess selbst beenden.

Die Bridge beantwortet nur Anfragen, deren `Host`-Header `localhost`, `127.0.0.1` oder `[::1]` auf ihrem eigenen Port ist, in beiden Modi. Ein Tunnel oder Proxy, der den Hostnamen umschreibt, erhält ein `403`. Ein Schreibzugriff mit dem `Origin` einer anderen Website erhält ebenfalls ein `403`, und ein `POST` ohne `content-type: application/json` ein `415`.

### `custom-block validate <file>`

```bash
npx -y @templatical/template-tools custom-block validate .templatical/custom-blocks/testimonial.json
```

Prüft eine Custom-Block-Arbeitsdatei: die Definition gegen `custom-block-schema.json`, die Grenze von 100 Einträgen für `minItems` und `maxItems` und Grenzen, die nicht zugleich gelten können (ein Minimum über seinem Maximum, eine Standardliste außerhalb von `minItems`–`maxItems`), ihr Liquid-`template` gegen ihre `fields` (undefinierte Variablen, ungenutzte Felder, Schleifen über ein Feld, das kein Repeatable ist, Item-Schlüssel, die ein Repeatable nicht definiert, Tags, die eine andere Datei laden, und ein Template, das beim Rendern fehlschlägt), das `dataSourcePreview`-Rezept, die E-Mail-Client-Sicherheit über das HTML jedes Specimen-Zustands und das `stylesheet` (Flex- und Grid-Layout, Positionierung, `<script>`, `<svg>`, Formularelemente, `var()`, `@import`, ein Hintergrundbild ohne Ersatzfarbe, fehlendes `alt` oder `width` an Bildern), Barrierefreiheitswarnungen (vager Linktext, ein Link ohne Text oder Label, eine Layout-Tabelle ohne `role="presentation"`, zu geringer Kontrast zwischen Inline-Farben) und dass das Stylesheet `<mj-head>` erreicht. Ist `mjml` installiert, kompiliert der Befehl außerdem das gerenderte MJML und meldet Kompilierfehler als Warnungen; ohne `mjml` wird diese Prüfung mit einem Hinweis übersprungen. Endet mit `1` bei jedem Problem mit Schweregrad `error`. `--json` liefert `{ valid, issues }`, jedes Problem als `{ ruleId, severity, message, path? }`.

Die Arbeitsdatei ist eine [`CustomBlockDefinition`](/de/guide/custom-blocks#customblockdefinition) ohne `dataSource` (eine Funktion), plus ein optionales `dataSourcePreview`-Rezept. Die URL eines Rezepts hält Schema und Host literal (Liquid erst nach dem ersten `/`, `?` oder `#`), jeder interpolierte Feldwert wird URL-kodiert, Feldwerte erreichen nur `url` und `body`, und `${env:NAME}` wird nur in Header-Werten aufgelöst. Weder ein Rezept noch das `template` darf `{% include %}`, `{% render %}` oder `{% layout %}` verwenden, da es keine andere Template-Datei gibt, die sie laden könnten.

### `custom-block render <file> [--state <name>] [--format mjml|html] [--out <file> | -o <file>]`

```bash
npx -y @templatical/template-tools custom-block render .templatical/custom-blocks/testimonial.json --state empty -o empty.mjml
```

Rendert das Specimen — den Block einmal pro Zustand — zu MJML, oder mit `--format html` zu HTML, wofür das optionale Paket `mjml` nötig ist. `--state` rendert einen einzelnen Zustand: `defaults`, `empty`, `long`, `min-items`, `max-items` oder `flipped`. Ein Zustand, den die Definition nicht erzeugt (`flipped` ohne Boolean-Feld, `min-items` oder `max-items` ohne Repeatable), ist ein Nutzungsfehler. Die Definition wird zuerst strukturell geprüft. Ohne `--out`/`-o` erscheint das Ergebnis auf stdout.

### `custom-block fetch <file> [--values '<json>']`

```bash
npx -y @templatical/template-tools custom-block fetch .templatical/custom-blocks/product.json --values '{"productId":"123"}' --json
```

Führt das `dataSourcePreview`-Rezept der Definition aus Node aus, mit den Standardwerten der Felder, überschrieben durch `--values` (ein JSON-Objekt), und gibt die gemappten Werte aus, plus `unmapped`: die `map`-Einträge, die in der Antwort fehlten. Header-Werte lösen `${env:NAME}` aus der Umgebung auf, und gemappte Werte und Fehler werden geschwärzt, wenn sie ein Secret wiedergeben. `MAX_RECIPE_RESPONSE_BYTES` beträgt 1.048.576 Byte (1 MiB) dekodierter Antwortdaten, auch bei Fehlerantworten; eine größere Antwort wird abgebrochen und der Abruf schlägt fehl. Weiterleitungen werden nicht verfolgt. Ein Rezept, das `custom-block validate` ablehnt, wird vor jeder Anfrage abgewiesen. Endet mit `1`, wenn die Anfrage fehlschlägt.

### `list`

```bash
npx -y @templatical/template-tools list
```

Listet jedes Arbeits-Template unter `.templatical/` (oder dem `.templatical/` von `--cwd`) auf, mit einem Titel-Hinweis aus dem jeweils ersten gefundenen Title-Block. Nützlich, um sich an den Dateinamen zu erinnern, an dem Sie gerade gearbeitet haben.

## Exit-Codes

| Code | Bedeutung |
|---|---|
| `0` | Gültig, ohne Lint-Probleme mit Schweregrad `error` bei `validate`; Erfolg bei anderen Befehlen. |
| `1` | Ungültige Struktur oder mindestens ein Lint-Problem mit `severity: "error"`. Bei `strings import` jede abgelehnte Zeichenkette (akzeptierte Zeichenketten werden geschrieben). Bei `strings export` und `strings import` die Standardsprache des Templates als Zielsprache. Bei `custom-block` ein Problem mit Schweregrad `error` in der Definition oder eine fehlgeschlagene `fetch`-Anfrage. Außerdem `invalid_input`: eine Datei, die der Befehl nicht lesen oder nicht parsen kann. |
| `2` | Fehlbedienung oder ein defektes Tool — falsche Flags, ein fehlendes Argument, eine Strings-Datei, deren `sourceLocale` nicht die Standardsprache des Templates ist, eine Ausnahme im Qualitäts-Linter (`internal`) oder ein unerwarteter interner Fehler. |
| `3` | Eine optionale Abhängigkeit fehlt. Die Fehlermeldung nennt den genauen Installationsbefehl. |

::: tip Exit-Code 3 ist kein Fehlschlag
Er bedeutet, dass die CLI ihre Arbeit getan hat und dabei auf einen optionalen Baustein gestoßen ist, ohne den es nicht weitergeht — das Paket `mjml` für `render --format html`, oder ein Konverter-Paket für `import`. Behandeln Sie ihn in jedem Skript oder CI-Schritt anders als `1`/`2`: `3` bedeutet „ein Paket installieren und erneut ausführen", nicht „mit diesem Template stimmt etwas nicht".
:::

## Die `--json`-Ausgabe lesen

Jeder Lauf mit `--json` gibt genau eine Zeile aus: `{ "ok": boolean, "version": 1, "data"?: …, "error"?: { "code": string, "message": string } }`. `ok` ist genau dann `true`, wenn der Exit-Code 0 ist. `data` steht da, wenn der Befehl ein Ergebnis erzeugt hat, auch bei `validate` eines ungültigen Templates (Exit 1, `ok: false`, kein `error`). `error` steht nur da, wenn es kein Ergebnis gibt: `usage` (Exit 2), `missing_dependency` (Exit 3; `message` behält den Installationshinweis), `invalid_input` (Exit 1) oder `internal` (Exit 2, einschließlich einer Ausnahme im Qualitäts-Linter, ohne `data`). `data` und `error` erscheinen nie zusammen. Im lesbaren Modus steht dieselbe Meldung auf stderr und stdout bleibt leer. Fortschrittsmeldungen bleiben in beiden Modi auf stderr.

`validate --json` legt `{ valid, issues }` in `data` (mit `--html` zusätzlich `htmlBytes`, und `migratedFrom`, wenn die gespeicherte Version älter ist). `issues` ist eine Liste: Strukturprobleme, wenn das Template strukturell ungültig ist, sonst der Bericht von `@templatical/quality`. `data.valid` ist falsch, sobald ein Issue `severity: "error"` hat; das ist auch Exit 1. Warnungen und Info-Meldungen ändern den Exit-Code nicht. `issues.length > 0` allein ist kein Fehler. Lint-Issues tragen `blockId`, `category`, `suggestion`, `reference` und gegebenenfalls `excerpt`, `clients` und `fix`. Strukturprobleme tragen `ruleId`, `severity`, `message` und `path`, dazu `blockId`, wo die Prüfung die `id` des Blocks liest (bei Sprachebenen; Schema- und Element-ID-Probleme liefern nur `path`). Schema-IDs sind `schema.<keyword>` (`schema.type`, `schema.required`, `schema.schemaVersion`, `schema.unknown-block-type`, `schema.element-id`). Die Lokalisierungssemantik verwendet `localization.locale-tag`, `localization.empty-locales`, `localization.default-in-locales`, `localization.duplicate-locale`, `localization.empty-layer`, `localization.undeclared-locale`, `localization.unsafe-path`, `localization.dotted-element-id`, `localization.unresolved-path`, `localization.immutable`, `localization.structure`, `localization.not-translatable`, `localization.text-and-set` und `localization.slot-hidden`.

## Einsatz in CI

Ein minimaler Pull-Request-Check — kein Installationsschritt für die CLI selbst, weil es keinen gibt:

```yaml
name: Validate email templates

on:
  pull_request:
    paths:
      - "emails/**/*.json"

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Validate templates
        run: |
          for file in emails/*.json; do
            npx -y @templatical/template-tools validate "$file"
          done
```

Passen Sie das Glob-Muster an den Ort an, an dem Ihre Templates tatsächlich liegen. GitHub Actions führt das Skript eines `run:`-Schritts standardmäßig mit `bash -e` aus, sodass die Schleife beim ersten nicht validierenden Template stoppt und der Schritt fehlschlägt — hier verfolgt nichts von Hand einen Exit-Status. Binden Sie den `npx`-Aufruf hier an eine exakte Version, wie oben unter „Aufruf" beschrieben, damit ein template-tools-Release nicht ohne überprüfbaren Diff ändern kann, was „bestanden" für diesen Workflow bedeutet.

## Optionale Abhängigkeiten

Das Ausführen der CLI installiert von sich aus nie etwas in Ihr Projekt — `npx` löst nur das Paket selbst auf (aus npms Cache, oder durch einmaliges Abrufen beim ersten Mal), und das ist die einzige Netzwerk- oder Dateisystemaktivität, die ein einfacher Befehl auslöst. Diese Befehle können jeweils ein weiteres Paket verlangen, und der Fehler nennt den Installationsbefehl, wenn es fehlt:

- **`render --format html`** und **`custom-block render --format html`** brauchen `mjml`. Der Renderer erzeugt ausschließlich MJML — dieses SDK bündelt keinen eigenen MJML-zu-HTML-Compiler —, sodass eine MJML-Implementierung nötig ist, um daraus versandfertiges HTML zu machen, und `mjml` ist diejenige, die dieser Befehl zu laden weiß.
- **`import`** braucht das Konverter-Paket für das jeweilige Format, das Sie importieren.

`custom-block validate` nutzt `mjml`, wenn es installiert ist, und überspringt die Kompilierprüfung sonst — der Befehl endet also nie mit `3`.

Raten Sie bei `import` nicht, welche Konverter installiert sind — fragen Sie die CLI:

```bash
npx -y @templatical/template-tools import --list-formats --json
```

Das meldet exakt, was gerade aus Ihrem aktuellen Arbeitsverzeichnis auflösbar ist. Die Liste der Konverter wächst mit der Zeit, daher ist das die einzige Antwort, die nicht veralten kann — anders als eine fest eingetragene Liste auf einer Doku-Seite.

Installieren Sie jede Art optionaler Abhängigkeit in dem Projekt, aus dem heraus die CLI aufgerufen wird — beide werden ausgehend von Ihrem aktuellen Arbeitsverzeichnis aufgelöst (oder `--cwd`, falls angegeben).

Übergeben Sie für lokalisierte benutzerdefinierte Blöcke `--definitions` wie unter [Definitionen](#definitionen) beschrieben. Ohne Definitionen werden benutzerdefinierte `text`-Pfade abgelehnt. Der Bibliotheksweg bleibt `validateTemplate(content, { definitions })` und `lintTemplate(content, { customBlocks: definitions, contentLocale: "de" })`; Rendering verwendet `renderCustomBlock` und `getCustomBlockStylesheet`. Siehe das [vollständige Bibliotheksbeispiel](/de/guide/localized-templates#check-your-work) und [Rendering benutzerdefinierter Blöcke](/de/api/renderer-typescript).

## Nutzung als Bibliothek

Jeder Einstiegspunkt dient einer anderen Aufgabe.

### `@templatical/template-tools` (Root)

```ts
import {
  schema,
  validateTemplate,
  runQualityLint,
  applyOperations,
  OperationError,
  getColumnCount,
  checkCustomBlock,
  validateCustomBlockDefinition,
  SPECIMEN_STATES,
  type ValidationResult,
  type QualityLintResult,
  type CustomBlockCheckResult,
  type CustomBlockWorkingFile,
} from "@templatical/template-tools";
```

- **`schema`** — das generierte JSON-Schema für `TemplateContent`, als einfaches Objekt. Derselbe Inhalt, den der Befehl `schema` ausgibt und den die veröffentlichte Datei `schema.json` (unten) enthält.
- **`validateTemplate(data: unknown, options?: { definitions?: readonly CustomBlockDefinition[] }): ValidationResult`** — dieselbe diskriminator-bewusste Strukturprüfung, die `validate` ausführt. Liefert `{ valid, issues: ValidationIssue[] }`. `valid` ist falsch, sobald ein Issue den Schweregrad `error` hat. Jedes Issue ist `{ ruleId, severity, message, path?, blockId? }`; `path` ist ein JSON Pointer (`""` an der Wurzel). Synchron; braucht nur `ajv` und das eingecheckte Schema, keinen Build-Schritt. `definitions` ist standardmäßig `[]`; übergeben Sie passende benutzerdefinierte Definitionen, um deren übersetzte `text`-Pfade zu akzeptieren.
- **`runQualityLint(data: unknown, options?: LintOptions): QualityLintResult`** — der `lintTemplate` von `@templatical/quality`, darübergelegt, unter der Annahme strukturell gültiger Eingabe. In try/catch eingehüllt, sodass ein fehlerhaftes Template den Aufrufer nicht abstürzen lassen kann: `{ issues, error? }`, wobei `error` nur gesetzt ist, wenn der Linter selbst einen Fehler geworfen hat. `options` ist standardmäßig `{}`; `unknown_locale` wird erneut geworfen. Die Optionen verwenden `rules` auf oberster Ebene mit vollständigen Regel-IDs; `messageLocale` wählt die Sprache der Meldungen und `contentLocale` die Inhaltsversion.
- **`applyOperations(content, ops, context?)`**, **`OperationError`** und **`getColumnCount(layout)`** — die Operations-Engine hinter `edit`, aus `@templatical/types` re-exportiert. `applyOperations` liefert ein neues Dokument und verändert `content` nie; ein abgelehnter Batch wirft einen `OperationError` mit `code` und `opIndex`. Siehe die [Operations-Referenz](/de/api/operations).
- **`checkCustomBlock(data: unknown, options?: CheckCustomBlockOptions): Promise<CustomBlockCheckResult>`** — die Prüfungen, die `custom-block validate` ausführt, mit dem Ergebnis `{ valid, issues }`. Sie nimmt eine JSON-Arbeitsdatei oder das Objekt, das ein Definitionsmodul exportiert, inklusive der `dataSource`-Funktion, sodass dieselbe Prüfung in Ihren eigenen Tests über die ausgelieferten Definitionen laufen kann. Übergeben Sie `compileMjml` in `options`, um die MJML-Kompilierprüfung hinzuzufügen; ohne diese Option wird sie übersprungen.
- **`validateCustomBlockDefinition(data: unknown): CustomBlockCheckResult`** — nur die Strukturprüfung, synchron. `checkCustomBlock` führt sie zuerst aus.
- **`SPECIMEN_STATES`** — die Namen der Specimen-Zustände, die `custom-block render --state` akzeptiert.

Die Custom-Block-Typen werden mit exportiert: `CustomBlockCheckResult`, `CustomBlockIssue`, `CustomBlockIssueSeverity`, `CustomBlockWorkingFile`, `DataSourcePreview`, `SpecimenState` und `CheckCustomBlockOptions`.

### `@templatical/template-tools/live`

```ts
import { startBridge } from "@templatical/template-tools/live";
```

Nur für Node (`node:http`, `node:fs`) — ein eigener Subpath, damit ein Bundler, der für den Browser baut, diese Built-ins nie auflösen muss, nur weil er den Root-Export importiert hat. `startBridge(options?)` startet denselben lokalen Bridge-Server, den der Befehl `live` umschließt: Er liefert das CDN-Editor-Harness aus und hält eine Arbeits-Template-Datei damit synchron. Das zurückgegebene Handle stellt `reload()` und `getEditorState()` direkt bereit, sodass ein Aufrufer, der bereits im selben Node-Prozess läuft, die Bridge steuern und ihren Divergenz-Zustand auslesen kann, ohne einen HTTP-Roundtrip zu seinem eigenen Server zu machen. Die meisten Konsumenten brauchen das nicht direkt — daraus ist `live` gebaut.

### `@templatical/template-tools/schema.json`

Das rohe, generierte JSON-Schema als `.json`-Datei — importierbar überall, wo Ihr Bundler oder Ihre Laufzeitumgebung JSON laden kann (`import schema from "@templatical/template-tools/schema.json"`, oder außerhalb eines Bundlers mit `fetch`/`fs.readFileSync` gelesen). Inhaltlich identisch mit dem `schema`-Export oben und mit dem, was der Befehl `schema` ausgibt.

**Bauen Sie eine eigene „Mit KI generieren"-Funktion in Ihr Produkt?** Das ist, was Sie dafür brauchen. Der mitgelieferte [Agent Skill](/de/guide/agent-skill) durchläuft genau diese Schleife für einen Coding-Agenten: das Block-Schema als Grounding lesen, ein Template generieren, das Ergebnis validieren und etwaige Fehler an das Modell zurückgeben, bis es besteht. `schema.json` und `validateTemplate` sind die beiden Teile dieser Schleife, die dieses Paket Ihnen direkt an die Hand gibt — geben Sie das Schema an Ihr Modell weiter (ein System-Prompt, eine Tool-Definition, ein Structured-Output-Modus, was auch immer Ihr Anbieter unterstützt), und lassen Sie dessen Ausgabe dann durch `validateTemplate` laufen, bevor Sie ihr vertrauen. Alles andere in diesem Paket ist für diesen Weg irrelevant: `runQualityLint`, `applyOperations` und `./live` setzen alle bereits ein strukturell gültiges Template voraus.

### `@templatical/template-tools/custom-block-schema.json`

Das JSON-Schema für eine Custom-Block-Arbeitsdatei — eine `CustomBlockDefinition` ohne `dataSource`, plus `dataSourcePreview` — als `.json`-Datei. Es wird wie `schema.json` aus `@templatical/types` generiert, und `custom-block validate` prüft zuerst dagegen.

## Verhältnis zu den anderen Paketen

Baut auf drei MIT-Paketen auf, allesamt echte `dependencies` statt Peers, also keines davon optional: `@templatical/types` für das Blockmodell, aus dem das Schema generiert wird, `@templatical/quality` für den Lint, den `validate` darüberlegt, und `@templatical/renderer` für die MJML-Ausgabe, die `render` erzeugt. Es ist nicht der Editor — dieses Paket hat keine visuelle Oberfläche, und nichts darin mountet UI oder fasst ein DOM an.

Es importiert nie `@templatical/core`, den Editor oder die Media-Library. `edit` verwendet die Operations-Engine aus `@templatical/types`: dieselbe Engine, die die Collaboration des Editors anwendet, über gemeinsame Fixtures identisch gehalten. Dieses Paket ist MIT, ebenso `@templatical/core`, der Editor und die Media-Library — sicher über ein bloßes, unauthentifiziertes `npx` auszuführen.

Mit `validate <file> --html --json` rendert und kompiliert die CLI zusätzlich die E-Mail und liefert `htmlBytes` sowie gegebenenfalls `compat.gmail-clipping`. Dafür wird das optionale `mjml` benötigt; fehlt es, endet der Befehl mit Exit-Code `3` und einem Installationshinweis, ohne JSON-Ausgabe. `compat.*` ist standardmäßig `warning` oder `info` und führt nicht zu Exit-Code `1`. `custom-block validate` verwendet `compat.*` statt der bisherigen Client-Fakten unter `safety.*`; Flex/Grid, Position, SVG, Script, `@import` und externe Stylesheets bleiben dort `error`, während `compat.html-style` deaktiviert ist. Issues enthalten `suggestion` und `reference`, gegebenenfalls auch `clients` und `excerpt`.
