---
title: Migration von Topol
description: Topol.io-E-Mail-Templates mit @templatical/import-topol in das Templatical-Format konvertieren.
---

# Migration von Topol

Diese Anleitung richtet sich an Teams, die E-Mail-Templates im Drag-and-Drop-Editor von [Topol.io](https://topol.io) erstellt haben — direkt, oder über ein Produkt, das ihn einbettet — und auf Templaticals visuellen Editor wechseln möchten. **`@templatical/import-topol`** konvertiert ein Topol-Design direkt in Templaticals `TemplateContent`-Format — installieren Sie es, führen Sie es aus, und nutzen Sie die folgenden Abschnitte, um alles nachzuarbeiten, was es nicht automatisch abbilden kann.

## Installation

::: code-group

```bash [npm]
npm install @templatical/import-topol
```

```bash [pnpm]
pnpm add @templatical/import-topol
```

```bash [yarn]
yarn add @templatical/import-topol
```

```bash [bun]
bun add @templatical/import-topol
```

:::

### Ohne Build-Schritt (CDN)

Sie können es auch von einem CDN laden:

```html
<script type="module">
  import { convertTopolTemplate } from 'https://cdn.jsdelivr.net/npm/@templatical/import-topol/+esm';
  // ...dann konvertieren wie im Abschnitt „Verwendung“ unten
</script>
```

## Verwendung {#usage}

```ts
import { convertTopolTemplate } from '@templatical/import-topol';

// Topols Editor übergibt Ihnen das Design direkt in seinem onSave-Callback.
// Über die REST-API abgerufen liegt es stattdessen unter "definition"
// (Template-Endpunkt) oder "json" (Endpunkt für vordefinierte Vorlagen) —
// nicht im Antwortobjekt selbst.
const res = await fetch('https://app.topol.io/api/templates/123').then((r) => r.json());

// In das Templatical-Format konvertieren
const { content, report } = convertTopolTemplate(res.data.definition);

// Im Editor verwenden
const editor = await init({
  container: '#editor',
  content,
});

// Konvertierungsbericht auf Auffälligkeiten prüfen
console.log(report);
```

[Im Playground öffnen](https://play.templatical.com/scenes/import-topol)

`convertTopolTemplate` arbeitet synchron und gibt ein `ImportResult` zurück mit:
- `content` — das konvertierte `TemplateContent`, bereit für den Editor
- `report` — ein Konvertierungsbericht mit dem Status jedes Quellknotens (`converted`, `approximated`, `html-fallback` oder `skipped`)

`ImportReportEntry.sourceTag` heißt jetzt `sourceType`, und `templaticalBlockType` heißt jetzt `blockType`. `customFonts` ist erforderlich und hier `[]`, weil dieser Importer keine Webfonts aus der Quelle liest. `ConversionStatus`, `ImportReportEntry`, `ImportReport` und `ImportResult` sind in `@templatical/types` definiert und werden von diesem Paket re-exportiert.

Es akzeptiert das Design auch als serialisierten JSON-String, für Aufrufer, die es auf diese Weise speichern oder übertragen.

::: tip
Übergeben Sie das Design-Objekt selbst, nicht Topols gesamte API-Antwort. Topols Editor übergibt es Ihnen direkt, als erstes von vier Argumenten an `onSave` — dort gibt es keine Hülle auszupacken. Seine REST-APIs umschließen es hingegen, und welches Feld das Design enthält, hängt vom Endpunkt ab: Der Template-Endpunkt liefert `{ data: { id, name, screenshot_url, definition, html } }`, verwenden Sie also `.data.definition`; der Endpunkt für vordefinierte Vorlagen liefert das Design unter `json`, neben `html`. Wird eine dieser Hüllen versehentlich übergeben — als Objekt oder als JSON-String —, erkennt der Konverter das: Er sieht einen `json`- oder `definition`-Schlüssel auf einer Wurzel mit falscher Form und nennt beide Felder in der Fehlermeldung. Eine Wurzel mit einer anderen Form — kein Objekt, nicht parsbares JSON, oder ein Objekt ohne beide Schlüssel — wirft weiterhin einen Fehler und nennt, was erwartet wurde. Das Design wird explizit ausgepackt statt automatisch erkannt, denn ein Rateversuch riskiert, den `html`-String der Hülle zu importieren — eine Ausgabe, die zu `@templatical/import-html` gehört, nicht zu diesem Paket.
:::

## Sprachen {#languages}

Der `langs[]`-Eintrag mit `primary: true` deklariert die Standardsprache; andernfalls der erste Eintrag. Jede Quell-`uid` wird einer neu generierten Block-ID zugeordnet. `translations[uid].content` wird durch die bestehende `mj-text`/`mj-button`-Konvertierung zu Text. Ist der Primärschlüssel kein Sprach-Tag und gilt stattdessen `defaultLocale` (oder `"en"`), werden die Übersetzungen dieser Sprache zu den Basisfeldern, und andere Sprachen werden an ihnen gemessen. Image `attributes.alt` wird zu Text; `attributes.href` wird zu Button `set.url` oder Image `set.linkUrl`; Image `attributes.src` wird zu `set.src`.

`translations["mj-preview"].content` liefert den Preheader, einschließlich des Previews der Standardsprache. `mj-subject` wird mit Warnung verworfen, weil der Host den Betreff verwaltet. Übersetzungen für übersprungene Blöcke oder HTML-Fallbacks werden mit Warnungen verworfen. Sprachabhängige Sektionsvarianten werden nicht gelesen.

Die Abbildung folgt [Topols dokumentierter Sprachstruktur](https://docs.topol.io/email-editor/guide/multilingual-templates.html), geprüft am 2026-10-28. Die Fixtures stammen aus dieser Dokumentation, nicht aus echten mehrsprachigen Exporten.

Codes werden von `_` nach `-` normalisiert und müssen `isLocaleTag` bestehen. Nicht unterstützte Tags werden mit einer Warnung unter Angabe der Sprache verworfen. Texteinträge enthalten `{ value, sourceHash }`, gehasht aus dem importierten Standardwert. Aktivieren Sie `init({ localization: { locales } })` mit den importierten Sprachen, um das Sprachmenü anzuzeigen. Prüfen Sie das Ergebnis mit `template-tools validate imported.json --locale <tag>` und kontrollieren Sie `report.warnings`.

## Optionen {#options}

`convertTopolTemplate` akzeptiert als zweites Argument `ConvertTopolOptions`. `defaultLocale?: string` setzt `settings.locale`, wenn die Quelle keine Standardsprache angibt; andernfalls gilt `"en"`. Eine deklarierte Standardsprache hat Vorrang. Sprachcodes werden von `_` nach `-` normalisiert. Eine deklarierte Standardsprache oder ein `defaultLocale`, das danach kein Sprach-Tag ist, etwa ein Platzhalter <code v-pre>{{lang}}</code>, wird mit einem `report.warnings`-Eintrag ignoriert, der den Wert nennt; dann gilt der nächste gültige Wert oder `"en"`.

```ts
export interface ConvertTopolOptions {
  defaultLocale?: string;
}
```

## Den Bericht lesen

Jeder Eintrag in `report.entries` beschreibt einen Quellknoten:

| Status | Bedeutung |
|---|---|
| `converted` | Jedes Attribut mit einer Templatical-Entsprechung wurde übernommen. |
| `approximated` | Auf den richtigen Block abgebildet, aber ein Wert musste auf einen begrenzten Wertebereich angepasst werden — `note` nennt, was angepasst wurde. |
| `html-fallback` | Keine Block-Entsprechung vorhanden; der rohe Knoten bleibt als JSON in einem `HtmlBlock` erhalten. |
| `skipped` | Reserviert für die Parität mit den anderen `@templatical/import-*`-Paketen — dieser Konverter erzeugt diesen Status derzeit nicht. |

```ts
console.log(report.summary);
// { total: 161, converted: 152, approximated: 9, htmlFallback: 0, skipped: 0 }

for (const entry of report.entries) {
  if (entry.status === 'approximated') {
    console.warn(`<${entry.sourceType}> approximiert:`, entry.note);
  }
}
// <mj-social> approximiert: Icon size 35px is not one of 24/32/48px; resolved to "medium".
```

Eine `note` bei einem `approximated`-Eintrag nennt immer den ersetzten Wert — ein Diff von `report.entries` zwischen zwei Durchläufen zeigt so genau, was eine Migration verändert hat. `report.warnings` trägt die wenigen Verluste auf Dokumentebene, die an keinem einzelnen Eintrag hängen — eine verworfene Zeilenhöhe des Dokuments zum Beispiel, behandelt weiter unten unter „Was sich nicht automatisch überträgt“.

## Konvertierungsmodell

Topols eigener JSON-Baum spricht bereits in MJML-förmigen Tags — `mj-section`, `mj-column`, `mj-text`, `mj-button` und so weiter — obwohl Topol selbst kein MJML ist. Sein Wurzelknoten ist `mj-global-style`, nicht MJMLs `<mjml>`/`<mj-body>`-Paar. Die Sections des Wurzelknotens können unter `mj-container` oder `mj-body` liegen; der Importer akzeptiert beide. Einige Tags verpacken Informationen anders: Ein einzelner `mj-social`-Knoten trägt jedes Icon als `<platform>-href`-Attribute, statt wie bei handgeschriebenem MJML `mj-social-element`-Kindelemente zu verschachteln. Reicher Inhalt liegt in einem `content`-Feld neben den `attributes` jedes Knotens, nicht darin.

- **Topol** speichert ein Design als diesen Baum aus tag-förmigen Knoten, plus ein Wurzel-`attributes`-Objekt mit Style-Defaults pro Tag und pro Selektor — dieselbe Rolle, die MJMLs `<mj-attributes>` spielt, hier auf die Wurzel abgeflacht statt unter `<mj-head>` verschachtelt.
- **Templatical** speichert Templates als JSON-Baum mit typisierten Blöcken (`SectionBlock`, `ParagraphBlock` usw.) und rendert diesen Baum beim Export zu MJML.

`@templatical/import-topol` durchläuft den Topol-Baum, löst die Attribute jedes Knotens gegen die Tag- und Selektor-Defaults der Wurzel auf und baut daraus den entsprechenden Templatical-Block. Die Tag-Mapping-Tabelle unten zeigt, was er dabei umsetzt.

## Pfad 1 — Visuell mit Ihrem Topol-Export als Referenz neu aufbauen

Bei einer Handvoll Templates ist der Neuaufbau von Hand neben Ihrem Topol-Export oft schneller, als ein Paket zu installieren:

1. Öffnen Sie Ihr Topol-Design — den Editor selbst oder den JSON-Export — in einem Fenster.
2. Öffnen Sie den Templatical-Editor (oder den [Playground](https://play.templatical.com)) daneben.
3. Nutzen Sie Topols eigene Vorschau oder das `html`-Feld aus seiner API-Antwort als visuelles Ziel.
4. Ziehen Sie die entsprechenden Templatical-Blöcke hinein (siehe [Mapping-Tabelle](#topol-tag-mapping) unten).
5. Kopieren Sie Textinhalte direkt. Hosten Sie Bilder über Ihre Medienbibliothek neu.
6. Bilden Sie Styling über Templaticals [Design-Tokens](/de/guide/theming) ab, statt über Topols eigene Attribut-Defaults.

Die meisten Topol-Templates sind in 10–20 Minuten umgezogen, sobald Sie eines oder zwei gemacht haben. Bei größeren Mengen führen Sie zuerst `@templatical/import-topol` aus und nutzen diesen Pfad nur, um nachzuarbeiten, was als `approximated` oder als `html-fallback`-Block gelandet ist.

## Pfad 2 — Templaticals Renderer zur Verifikation nutzen

Sobald ein Template in Templatical vorliegt — importiert oder von Hand nachgebaut:

```ts
import { renderToMjml } from '@templatical/renderer';

const mjml = await renderToMjml(content);
// Mit Ihrer eigenen MJML-Bibliothek kompilieren und das Ergebnis mit
// Topols eigenem `html`-Feld vergleichen, aus derselben API-Antwort, die auch `json` trägt.
```

Ein visueller Vergleich zeigt, was der Bericht nicht zeigen kann. Mehrere der unten genannten Verluste werden vom Importer nie gelesen, sodass nichts in `report.entries` darauf hinweist.

## Topol-Tag-Mapping {#topol-tag-mapping}

| Topol-Tag | Templatical-Block | Hinweise |
|---|---|---|
| `mj-section` (mit `mj-column`-Kindern) | `SectionBlock` mit `columns` | Spaltenbreiten kommen aus der `width` jeder Spalte: einem Prozentwert oder einer px-Breite als Anteil der inneren Box der Section (E-Mail-Breite abzüglich des seitlichen Paddings der Section). Eine Spalte ohne Breite erhält die E-Mail-Breite geteilt durch die Spaltenzahl, so wie `mj-column` sie zeichnet. Eine Breitenliste innerhalb von 2 Prozentpunkten eines Presets (`1`, `2`, `3`, `4`, `2-1`, `1-2`, `3-1`, `1-3`, `1-2-1`) behält dieses Preset; jedes andere Verhältnis von zwei bis vier Spalten setzt `columnWidths` auf dem gleichmäßigen Layout dieser Anzahl (siehe Spalten-Geometrie unter [Wo das Mapping verlustbehaftet ist](#where-the-mapping-is-lossy)). Der Platz einer Spalte, an dem ein Bild gemessen wird, ist ihr Anteil an dieser inneren Box. `background-url` wird zu `backgroundImage` (siehe [Hintergrundbilder](#hintergrundbilder)). |
| `mj-column` | Section-Spalte | Hält eine Liste verschachtelter Blöcke. |
| `mj-text` | `TitleBlock` oder `ParagraphBlock` | Eine einzelne Überschrift, die den gesamten Inhalt umschließt, wird zu `TitleBlock`; alles andere, auch zwei Überschriften derselben Ebene, wird zu `ParagraphBlock`. `align` und `color` eines Knotens gelten für einen Absatz: `text-align` auf seinen Blockelementen (`justify` bleibt; ein unbekannter Wert wird `left`, `approximated`) und die Farbe auf einem `span` um jeden Textlauf, ohne eine Angabe zu überschreiben, die der Inhalt schon hat. |
| `mj-button` | `ButtonBlock` | `href`, `background-color`, `color`, Schrift und `padding` als äußerer Abstand des Blocks — sein `margin` überlebt nicht. `line-height` (vom Knoten, sonst der Standard von `mj-button` oder `button:`) wird zu `lineHeight`, einem Vielfachen der Schriftgröße: `150%` ist `1.5`, eine Zahl oder `em`-Länge ist sie selbst, und eine px-Länge wird durch die `font-size` des Buttons geteilt. Die `font-size` ist eine px-Länge oder eine bloße Zahl, auf ganze Pixel gerundet; fehlt sie, bleibt es bei der Factory-Größe von 15px, und jeder andere Wert oder einer, der auf 0 oder darunter gerundet wird, wird mit 15px importiert, `approximated`. `120%` (MJMLs Standard), `normal` und ein fehlender Wert bleiben ungesetzt. Ein nicht lesbarer Wert wird mit 1.2 importiert, `approximated`. |
| `mj-image` | `ImageBlock` | `src`, `alt`, `href`, `width`, Padding. `width` ist `"full"` bei `widthPercent` 100, wenn sie fehlt, oder sobald sie die Spalte abzüglich des seitlichen Paddings des Bildes erreicht. |
| `mj-gif` | `ImageBlock` | Dieselben Felder wie `mj-image` — Templatical hat keinen eigenen GIF-Block. |
| `mj-divider` | `DividerBlock`, `SpacerBlock` oder kein Block | `border-color`, `border-width`, `border-style`, Padding. Eine Linie, die nichts zeichnet, wird ein Spacer mit der Höhe aus vertikalem Padding und transparenter Rahmenbreite, `converted` mit Höhenhinweis; bei 0px wird sie `skipped`. |
| `mj-spacer` | `SpacerBlock` | `height`. |
| `mj-social` | `SocialIconsBlock` | Jede Plattform, die in der `display`-Liste des Knotens genannt ist und ein passendes `<platform>-href` hat, wird zu einem `SocialIcon`. Topol packt jedes Icon auf die Attribute dieses einen Knotens, statt wie bei handgeschriebenem MJML `mj-social-element`-Kindelemente zu verschachteln. |
| Wurzel-`attributes` (plus `background-color` von `mj-container` oder `mj-body`) | Template-`settings` | Ein bloßes `:color` / `a:color` setzt die Text-/Link-Farbe des Dokuments; Selektor-Defaults (`h1:font-family` und Ähnliches) setzen die Schriftart einer Überschrift, wenn diese selbst keine festlegt. Ein eigenes Attribut des Knotens gewinnt immer gegen diese Defaults. Ein Schriftart-Stack wird vollständig übernommen, sodass seine Fallbacks erhalten bleiben. |
| Farben | — | Ein vollständig transparentes `rgba()` ist ungesetzt (ein Button-Fill wird `transparent`); ein teilweise transparentes behält seinen `rgba()`-String. |
| Alles andere | `HtmlBlock` | Für das Tag existiert kein Templatical-Block; der rohe Knoten bleibt als JSON erhalten, markiert als `html-fallback`. |

### Hintergrundbilder

`background-url` an einer `mj-section` wird zum `backgroundImage` der Section, mit `background-size`, `background-position` (sowie `-x` / `-y`) und `background-repeat`. Topol rendert über MJML, daher übernimmt ein Attribut, das die Section weglässt, MJMLs Standard (`auto`, `top center`, `repeat`), und das Bild erscheint dort, wo es war.

Ein Wert ohne exaktes Templatical-Schlüsselwort wird auf das nächstliegende abgebildet, und der Eintrag der Section ist `approximated` mit einer Notiz. Eine Größe, die eine Seite füllt (`100%`, `100% auto`, `auto 100%` oder eine px-Breite mindestens so groß wie die E-Mail), wird `cover`, jede andere Länge oder Prozentangabe `auto`. Eine Prozent-Position rastet auf das nächste von links, Mitte und rechts (oben, Mitte und unten) ein, eine Länge auf den linken bzw. oberen Rand. `repeat-x`, `repeat-y`, `round` und `space` werden zu `repeat`.

## Wo das Mapping verlustbehaftet ist {#where-the-mapping-is-lossy}

Jedes Blatt-Tag in der Mapping-Tabelle oben wird konvertiert — Topols eigener Editor erzeugt in der Praxis nichts, das dieser Importer als `html-fallback` behandelt. Innerhalb dessen sind einige Konvertierungen Näherungen statt exakter Treffer, jede davon als `approximated`-Eintrag mit einer `note` in `report.entries` festgehalten:

- **Spalten-Geometrie** — Templatical unterstützt diese Spalten-Layouts (`1`, `2`, `3`, `4`, `2-1`, `1-2`, `3-1`, `1-3`, `1-2-1`). Eine Breitenliste innerhalb von 2 Prozentpunkten eines Presets behält dieses Preset. Zwei, drei oder vier Spalten, die auf keines passen, behalten das gleichmäßige Layout dieser Anzahl und [`columnWidths`](/de/guide/sections-and-columns#custom-column-widths), auf 100 skaliert: `20%` / `60%` / `20%` ist `"3"` mit `[20, 60, 20]`, `converted`. Ergeben die Breiten nicht innerhalb von 0,5 Prozentpunkten 100, verändert die Skalierung das Quelllayout; die Section ist dann `approximated`, und die Notiz nennt die Quellbreiten: `30%` / `40%` ist `"2"` mit `[42.86, 57.14]`. Skalierte Anteile, die einem Preset entsprechen, behalten dieses Preset ohne `columnWidths`; `45%` / `45%` ist also `"2"`, `approximated`; eine Liste innerhalb von 2 Punkten eines Presets, die nicht 100 ergibt (`48%` / `48%`), ist ebenso `approximated`. Eine Spalte ohne `width` erhält die E-Mail-Breite geteilt durch die Spaltenzahl, nicht den Raum, den die angegebenen Breiten übrig lassen; `70%` neben einer fehlenden Breite ist also 70 / 50, skaliert. Eine Breite, die nicht über 0 liegt, behält das gleichmäßige Layout, `approximated`. Lässt das seitliche Padding der Section keine innere Box übrig, entfallen px-Breiten, und die Section ist `approximated`. Jede Spalte ab der fünften fließt in die letzte, und die `note` nennt die Obergrenze von vier Spalten.
- **Hintergrundbilder** — ein `background-size`, `background-position` oder `background-repeat` ohne exaktes Schlüsselwort wird auf das nächstliegende abgebildet. Siehe [Hintergrundbilder](#hintergrundbilder).
- **GIFs** — `mj-gif` wird als `ImageBlock` importiert, derselbe Block, den `mj-image` erzeugt. Templatical hat keinen eigenen GIF-Block.
- **Überschriften-Ebenen** — `TitleBlock` unterstützt die Ebenen 1 bis 4. Ein `mj-text`, das ein einzelnes `<h5>` oder `<h6>` umschließt, wird auf Ebene 4 begrenzt.
- **Die Plattform `google`** — `SocialPlatform` hat kein `google`-Element, daher wird ein `google-href` stattdessen auf `website` abgebildet. Das ist der Normalfall, kein Randfall: Topols eigenes Social-Widget schreibt weiterhin `google-href` für Google+, ein vor Jahren eingestelltes Netzwerk.
- **Social-Icon-Größen** — `SocialIconsBlock` unterstützt drei Größen (24px, 32px, 48px). Eine `icon-size` außerhalb dieser drei wird auf die nächstliegende aufgelöst — und Topols eigener Standardwert ist 35px, also ist das bei Social-Blöcken der Normalfall, nicht die Ausnahme.
- **Block-IDs** — jeder importierte Block erhält eine neu generierte ID. IDs erscheinen nirgends in einem Topol-Design, daher überlebt nichts, das an einer ID hängt — zum Beispiel ein Kommentarthread mit der Block-ID als Schlüssel — einen Import.

## Nicht übertragene Merkmale

- **`layout` und `vertical-align`** — `layout` auf einer `mj-section` und `vertical-align` auf `mj-column` werden nie gelesen, daher weist nichts in `report.entries` darauf hin. `full-width="full-width"` auf einer `mj-section` verschiebt Hintergrundfarbe und -bild dieser Section auf `section.wrapper` mit `fullWidth: true` und lässt den Section-Hintergrund ungesetzt. Ohne Hintergrund wird das Attribut ignoriert.
- **Der `margin` eines Buttons** — `styles.padding` ist das einzige Feld für äußeren Abstand von `ButtonBlock`. Topol schreibt auf jedem `mj-button` sowohl `padding` als auch `margin`; `padding` füllt dieses Feld, und `margin` wird verworfen statt eingerechnet zu werden, was den vertikalen Abstand verdoppeln würde. Auch das innere Padding der Button-Beschriftung (`buttonPadding`) behält Templaticals Standardwert, da Topol dafür kein eigenes Attribut hat.
- **Schriftart eines Absatzes auf Knotenebene** — `ParagraphBlock` hat kein Feld für eine `font-family` auf Knotenebene; ein Absatz behält eine Schriftart nur, wenn sein `content`-HTML sie inline trägt. `align` und `color` eines Knotens werden angewendet (siehe die Tag-Mapping-Tabelle). Im Editor übersteht die Ausrichtung die erste Bearbeitung auf einem `<p>` und die Farbe auf einem `span`; eine Ausrichtung auf einer Liste, Tabellenzelle oder einem `div` oder eine Farbe auf einem anderen Element geht bei dieser ersten Bearbeitung verloren; ein Absatz, dessen Ausrichtung auf einem solchen Element landet, wird daher `approximated` gemeldet.
- **Importierte Webfonts** — Templatical hat kein Konzept für den Import von Webfonts. Das Wurzel-Array `fonts` des Designs listet die in das Topol-Projekt importierten Webfonts auf (ein Design misst `["\"Cabin\", sans-serif"]`; ein anderes trägt zwei Einträge), und das Array wird verworfen — Text, der davon abhing, wird in seiner Ersatzschriftart gerendert, ohne Warnung zur Laufzeit. Das ist ein anderes Feld als `attributes.fonts`, ein kommagetrennter Fallback-Stack auf derselben Wurzel, den der Importer liest und der die Standard-`fontFamily` des Templates füllt, wenn nichts Spezifischeres eine setzt.
- **Icon-Details pro Plattform** — `SocialIcon` trägt nur `id`, `platform` und `url`. Der `alt`-Text pro Plattform eines `mj-social`-Icons, `*-icon-color` und `text-mode` haben nirgends einen Platz. Der `alt`-Text lohnt eine Prüfung nach dem Import — dieselbe Barrierefreiheits-Lücke wie bei den Bildern weiter unten, nur auf einem anderen Block.
- **Zeilenhöhe des Dokuments** — Templatical hat keine Einstellung für die Zeilenhöhe auf Dokumentebene. Topols Standardwert auf Wurzelebene wird verworfen, und der Importer schreibt eine Notiz in `report.warnings`, die den Wert nennt — der einzige Verlust auf dieser Liste, der zur Laufzeit sichtbar wird.
- **Nicht erkannte Tags** — ein Topol-Knoten, den der Importer nicht explizit behandelt, wird zu einem `HtmlBlock`, der den rohen Knoten als JSON hält, nicht als Markup, da Topol-Knoten kein Markup sind. Jedes Blatt-Tag, das Topols eigener Editor erzeugt, wird explizit behandelt — dieser Pfad ist eher ein Sicherheitsnetz für handbearbeitetes oder von Dritten stammendes JSON als etwas, das ein normaler Export auslöst. Implementieren Sie das Tag als [Templatical Custom Block](/de/guide/custom-blocks) neu, für eine native, editierbare Entsprechung.

::: tip
Ein frisch importiertes Template scheitert bei der Ankunft häufig an den Barrierefreiheits-Regeln von `@templatical/quality`, und der `validate`-Befehl des [Agent Skill](/de/guide/agent-skill) beendet sich dabei mit einem Exit-Code ungleich 0. Aus Topol exportierte Bilder tragen typischerweise keinen `alt`-Text, und der Importer übernimmt diese Lücke originalgetreu — eine Beschreibung zu erfinden wäre selbst ein Anti-Pattern für Barrierefreiheit. Die strukturelle Validierung besteht; die Befunde betreffen den Inhalt. Fügen Sie den importierten Bildern Alt-Text hinzu, und die Befunde verschwinden.
:::

## Wenn diese Anleitung etwas nicht abdeckt

[Eröffnen Sie eine Diskussion](https://github.com/templatical/sdk/discussions) mit einem geschwärzten Ausschnitt Ihres Topol-Designs und dem, was Sie erreichen wollen. Wir nutzen diese Rückmeldungen, um die Abdeckung von `@templatical/import-topol` zu verbessern.
