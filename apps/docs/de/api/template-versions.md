---
title: Template-Versionen
description: Jedes Template trägt eine schemaVersion. Templatical migriert älteres gespeichertes JSON beim Einlesen, sodass vor 1.0 gespeicherte Templates unverändert weiter laden.
---

# Template-Versionen

Jedes Template trägt `schemaVersion`, die Version der gespeicherten JSON-Form. Jeder Einstiegspunkt des SDK, der gespeicherte Inhalte annimmt, migriert ältere Inhalte im Speicher auf `CURRENT_SCHEMA_VERSION`, sodass vor 1.0 gespeicherte Templates ohne Änderung auf Ihrer Seite öffnen, rendern und geprüft werden. Beim nächsten Speichern liegen sie in der aktuellen Version vor.

## Das Feld

| Name | Typ | Wert |
|---|---|---|
| `TemplateContent.schemaVersion` | `number` (Pflicht) | Was das SDK schreibt: `CURRENT_SCHEMA_VERSION` (`1` in 1.0) |
| `SavedBlock.schemaVersion` | `number` (Pflicht) | Die Version, in der der `content` eines Saved Blocks geschrieben wurde |

Gespeichertes JSON ohne `schemaVersion` gilt als Version `0`: jedes Template und jeder Saved Block, die vor 1.0 geschrieben wurden. Die Version ändert sich nur, wenn ein Release ändert, was ein gespeichertes Feld bedeutet. Ein neues optionales Feld ändert sie nie.

## Versionsverlauf {#version-history}

| Version | Geänderte Speicherung | Migration |
|---|---|---|
| `0` | Jedes Template und jeder gespeicherte Block, die vor 1.0 geschrieben wurden und kein `schemaVersion` tragen | — |
| `1` | Der `content` einer Tabellenzelle ist Inline-HTML statt reinem Text | Maskiert `&`, `<` und `>` in jeder Zelle, in den Basiszeilen, im übersetzten Zellentext, in Tabellen, die die ersetzten `children` einer Sprache enthalten, und in den Überschreibungen ihrer Zeilen und Zellen in einer Sprache, sodass die Zelle den Text zeigt, den sie vorher zeigte. Ein Merge-Tag- oder Logik-Tag-Span bleibt ein Tag, wenn sein Attribut `data-merge-tag` oder `data-logic-merge-tag` einen Wert hat und ein `</span>` ihn schließt; ein nicht geschlossener Span wird wie anderer Text maskiert. Eine Übersetzung, die zu ihrer Zelle passte, passt weiterhin. |
| `1` | `verticalAlign` `"middle"` eines Sektions-Heros heißt `"center"` | Schreibt `"middle"` in `hero` um, in den Überschreibungen `hero` und `hero.verticalAlign` einer Sprache und in Sektionen, die die ersetzten `children` einer Sprache enthalten. Andere Werte bleiben, wie sie sind. |
| `1` | `backgroundColor` eines Countdowns heißt `digitBackgroundColor` | Benennt das Feld an Ort und Stelle um, ebenso die `backgroundColor`-Überschreibung eines Countdowns in einer Sprache. Ein gespeichertes `digitBackgroundColor` hat Vorrang vor dem alten Namen. |

## Wo migriert wird

| Einstiegspunkt | Paket |
|---|---|
| `init({ content, layout })`, `setContent()`, `create({ content })`, `templates.load`, Wiederherstellen aus dem Versionsverlauf | `@templatical/editor` |
| `useEditor({ content })`, `load()`, `create({ content })` | `@templatical/core` |
| Start und Re-Sync einer Collaboration-Sitzung | `@templatical/core` |
| `useSavedBlocks` beim Laden der Liste | `@templatical/core` |
| `renderToMjml(content, { layout })` | `@templatical/renderer` |
| `lintTemplate` und jeder Linter einer Kategorie | `@templatical/quality` |
| `validate`, `render`, `edit`, `strings` | `@templatical/template-tools` |
| `createEditingSession({ content })` | `@templatical/ai-kit` |

`applyOperations` und `applyOperationsInPlace` bereiten ein älteres Dokument (fehlende `schemaVersion` bedeutet 0) vor dem Batch vor. Jedes erfolgreiche Ergebnis trägt `CURRENT_SCHEMA_VERSION`. Eine explizite `setContent.content.schemaVersion` bestimmt den Beginn der Snapshot-Migration, auch wenn der Batch selbst aktuell ist. Ohne Inhaltsversion bestimmt die Batch-Version die Migration der Nutzdaten. Das Ergebnis behält seinen aktuellen Versionsstempel. Der Editor migriert einen explizit älteren Snapshot ebenfalls vor dem Parsen seines HTML.

## Gespeicherte Templates aktualisieren

Nichts ist erforderlich. Ein Template, das nie wieder gespeichert wird, bleibt in seiner gespeicherten Version und wird bei jedem Laden migriert, was eine Kopie des Inhalts kostet.

Speichern Sie die aktuelle Version selbst, wenn Ihr Backend gespeichertes JSON gegen das [Schema](/de/api/template-tools#schema-out-file-o-file) validiert, das `schemaVersion` verlangt:

<<< @/snippets/migrate-template.ts

Auf der Kommandozeile, Datei für Datei:

```bash
npx -y @templatical/template-tools migrate emails/welcome.json --write
```

## Collaboration

Öffnet eine Collaboration-Sitzung ein Template mit älterer gespeicherter Version, sendet der Editor das migrierte Dokument als einen `setContent`-Batch ohne Undo-Schritt zurück, sodass das Backend die aktuelle Form speichert. Ein Backend, das Batches mit `applyOperations` aus `@templatical/types` anwendet, braucht keinen eigenen Migrationscode. Der Batch ist ein Snapshot wie jeder andere: Landet zuerst ein anderer Batch, lehnt das Backend ihn ab, und der folgende Re-Sync sendet ihn erneut, wenn die gespeicherte Form noch alt ist.

## Inhalte aus einem neueren SDK

Inhalte, deren `schemaVersion` höher als `CURRENT_SCHEMA_VERSION` ist, hat ein neueres Release geschrieben. Jede SDK-Funktion aus der Tabelle oben lehnt sie mit einem `TemplateSchemaVersionError` (einem `SdkError`) ab; die CLI meldet sie als ungültiges Template und endet mit Exit `1`:

| `code` | Wann |
|---|---|
| `schema_version_unsupported` | `schemaVersion` ist neuer, als dieses SDK liest |
| `schema_version_invalid` | `schemaVersion` ist keine nicht-negative Ganzzahl |
| `invalid_template` | der Wert hat kein `blocks`-Array |

Der Fehler trägt die gefundene `schemaVersion`. Ein Saved Block aus einem neueren SDK wird aus der Bibliothek weggelassen und über `onError` gemeldet; der Rest der Bibliothek lädt.

## Prüfen

```bash
npx -y @templatical/template-tools validate emails/welcome.json
```

Eine Datei mit älterer Version wird im Speicher migriert und dann geprüft, und stderr nennt `templatical migrate`; `--json` ergänzt `migratedFrom`, ob gültig oder nicht. Eine Datei ohne `blocks`-Array oder eine, die ein Migrationsschritt nicht lesen kann, wird so geprüft, wie sie vorliegt, ohne `migratedFrom` und ohne Hinweis auf stderr. Eine neuere oder ungültige `schemaVersion` endet mit Exit `1` und einem Strukturfehler.
