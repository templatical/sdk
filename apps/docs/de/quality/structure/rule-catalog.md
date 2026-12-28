# Regelkatalog Struktur

Die Regeln, die `lintStructure` mitliefert. Jede Regel liegt in `packages/quality/src/structure/rules/`; Schweregrad ist pro Regel über die [Optionen](../options) anpassbar.

## Baum-Integrität

| Regel | Standardschweregrad | Auto-Fix | Was geprüft wird |
|---|---|---|---|
| `structure.duplicate-block-id` | error | — | Zwei oder mehr Blöcke teilen sich dieselbe `id`. Baumtraversierung, Undo/Redo, Selection und jede ID-basierte Operation hängen von Eindeutigkeit ab — ein Duplikat beschädigt sie lautlos. Meist Zeichen für einen kaputten Import oder einen Clone-Pfad, der das Neugenerieren der IDs vergisst. |
| `structure.nested-section` | error | — | Ein Section-Block sitzt in der Spalte einer anderen Sektion. Der Renderer lehnt das ab — Sektionen können nicht verschachtelt werden — und die innere Sektion fällt lautlos aus dem MJML-Output. Erwischt Importer-Bugs und Copy-Paste-Unfälle. |

## Section-Layout

| Regel | Standardschweregrad | Auto-Fix | Was geprüft wird |
|---|---|---|---|
| `structure.section-column-mismatch` | error | — | Der `columns`-Wert der Sektion impliziert eine Spaltenanzahl, die nicht zu `children.length` passt. `"1"` erwartet 1 inner array, `"2"`/`"2-1"`/`"1-2"`/`"1-3"`/`"3-1"` erwarten 2, `"3"`/`"1-2-1"` erwarten 3, `"4"` erwartet 4. Ein Mismatch heißt: entweder der Layout-Key oder das Children-Array ist falsch — beides liefert kaputten Render-Output. Die Section-Toolbar des Editors balanciert `children` automatisch beim Layoutwechsel; diese Regel erwischt Daten, die an der Toolbar vorbei kamen (Importe, manuelle JSON-Edits, alte Snapshots). |

## Inhaltspräsenz

| Regel | Standardschweregrad | Auto-Fix | Was geprüft wird |
|---|---|---|---|
| `structure.empty-section` | warning | ja | Eine Sektion hat keine Spalten, oder jede Spalte ist leer. Rendert in den meisten Clients als leere Tabellenzeile — verschwendeter Whitespace und gelegentlich eine sichtbare Padding-Lücke. Auto-Fix entfernt die Sektion. |
| `structure.empty-column` | warning | — | Eine Mehrspalten-Sektion hat mindestens eine Spalte ohne Blöcke. Rendert unglücklich (ungleichmäßige Lücken, kollabierte Spalten auf Mobilgeräten) und bedeutet fast immer, dass der Autor weniger Spalten meinte. Kein Auto-Fix, weil die richtige Antwort (in Nachbar-Spalte zusammenführen vs. Sektion entfernen vs. `columns`-Layout ändern) von der Intention abhängt. |
| `structure.hero-not-applied` | warning | — | Eine Sektion hat `hero` gesetzt, wird aber als normale Sektion dargestellt: sie hat mehr als eine Spalte, kein Hintergrundbild oder `height: "image"` ohne die Größe des Bilds (eine Merge-Tag-URL oder ein Bild, das außerhalb des Editors hinzugefügt wurde). Die Meldung nennt den Grund. Stelle auf eine Spalte um, füge das Bild hinzu, setze eine feste Höhe oder gib dem Bild `naturalWidth` und `naturalHeight`. |
| `structure.column-widths-ignored` | warning | — | Die `columnWidths` einer Sektion werden ignoriert und die Aufteilung des Layouts gilt. `count`: die Länge der Liste weicht von der Spaltenzahl ab. `value`: ein Anteil ist keine endliche Zahl über 0. Die Meldung nennt den Grund. Gib eine positive Zahl pro Spalte an oder entferne die Breiten. |

## Farben

| Regel | Standardschweregrad | Auto-Fix | Was geprüft wird |
|---|---|---|---|
| `structure.color-invalid` | warning | — | Ein Farbfeld kann nicht als Hex, RGB oder benannte CSS-Farbe gelesen werden. Merge-Tag-Werte werden übersprungen. Ersetze den Wert durch eine unterstützte Farbe oder entferne das Feld. |
| `structure.color-non-canonical` | info | ja | Eine lesbare Farbe hat eine nicht kanonische Schreibweise wie `#abc` oder `rgb(1, 2, 3)`. Der Fix schreibt ein kleingeschriebenes `#rrggbb` oder ein `rgba(r, g, b, a)` mit teilweise transparentem Alpha. |
| `structure.color-alpha` | info | — | Eine Farbe hat teilweise transparentes Alpha. Sie wird nur dort einheitlich dargestellt, wo der E-Mail-Client Alpha unterstützt; wähle für eine einheitliche Darstellung ein deckendes Hex. |

## Mobile Einstellungen {#mobile-overrides}

| Regel | Standardschweregrad | Auto-Fix | Was geprüft wird |
|---|---|---|---|
| `structure.mobile-override-ignored` | warning | — | `mobile` eines Blocks ([Mobile Einstellungen](/de/guide/styling#mobile-overrides)) setzt ein Feld, das Smartphones nie anzeigen. `type`: der Blocktyp nimmt das Feld nicht an (siehe `MOBILE_OVERRIDE_FIELDS` in `@templatical/types/internal`, nicht durch Semver abgedeckt). `value`: der Wert ist unbrauchbar (ein `fontSize`, das keine endliche Zahl über 0 ist, ein `textAlign` außer `left`, `center` oder `right`, ein `padding`, dessen `top`, `right`, `bottom` und `left` nicht alle endliche Zahlen sind). `hero`: der Innenabstand einer Hero-Sektion, der seinen Desktop-Wert behält, weil er die Größe des Heros bestimmt. Eine Warnung pro Block nennt die Felder mit dem ersten gefundenen Grund; der Rest erscheint, sobald diese behoben sind. Ein auf Mobilgeräten ausgeblendeter Block wird nicht gemeldet. |

## E-Mail-Client-Kompatibilität

| Regel | Standardschweregrad | Auto-Fix | Was geprüft wird |
|---|---|---|---|
| `structure.wrapper-color-over-background-image` | warning | — | Eine Sektion hat ein Hintergrundbild, und ihr Wrapper (ihr eigener `wrapper` oder, wenn der geprüfte Baum das Layout enthält, das Layout-Band, in dem sie liegt) hat eine Hintergrundfarbe. Outlook unter Windows malt die Wrapper-Farbe über das Bild der Sektion, dort verschwindet das Bild also. Alle anderen Clients legen beides korrekt übereinander. Entferne die Wrapper-Farbe oder lege das Bild auf den Wrapper. |
| `structure.nested-background-image` | warning | — | Eine Sektion und ihr Wrapper haben beide ein Hintergrundbild. Outlook unter Windows kann die beiden VML-Füllungen, die MJML dafür erzeugt, nicht verschachteln, und das Layout bricht. Behalte das Bild nur auf einem von beiden. |

## Social-Icons

| Regel | Standardschweregrad | Auto-Fix | Was geprüft wird |
|---|---|---|---|
| `structure.social-icon-missing-image` | error | — | Ein eigenes Social-Icon hat keine Bild-URL oder nur Leerzeichen. Der Renderer lässt es aus, der Link verschwindet also. Eine Merge-Tag-URL zählt als vorhanden. Integrierte Plattform-Icons werden nicht geprüft. |

## Tabellen {#tables}

| Regel | Standardschweregrad | Auto-Fix | Was geprüft wird |
|---|---|---|---|
| `structure.table-row-span-mismatch` | warning | — | Eine Tabellenzeile, deren Zellen, mit dem `colSpan` jeder Zelle gezählt, weniger Spalten füllen als die breiteste Zeile der Tabelle. Die Spaltenanzahl der Tabelle ist diese breiteste Zeile (`tableColumnCount`). Die Zeile wird wie gespeichert gerendert und endet vor dem rechten Rand der Tabelle. Füge eine Zelle hinzu oder verbreitere den `colSpan` einer Zelle, damit jede Zeile alle Spalten füllt. |
