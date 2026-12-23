---
title: Migration von Easy Email Pro
description: Easy-Email-Pro-E-Mail-Templates mit @templatical/import-easy-email-pro in das Templatical-Format konvertieren.
---

# Migration von Easy Email Pro

Diese Anleitung richtet sich an Teams, die E-Mail-Templates in [Easy Email Pro](https://www.easyemail.pro) erstellt haben — im gehosteten Editor oder über ein Produkt, das ihn einbettet — und auf Templaticals visuellen Editor wechseln möchten. **`@templatical/import-easy-email-pro`** konvertiert eine Easy-Email-Pro-Persist-Seite in Templaticals `TemplateContent`-Format. Installieren Sie es, führen Sie es aus, und nutzen Sie die folgenden Abschnitte, um alles nachzuarbeiten, was es nicht automatisch abbilden kann.

Die Eingabe ist das Persist-JSON — `{ subject, content }` mit `content.type === "page"`, oder ein nacktes Seiten-Element. Es ist nicht `EditorCore.toMJML()` und nicht das kompilierte HTML.

## Installation

::: code-group

```bash [npm]
npm install @templatical/import-easy-email-pro
```

```bash [pnpm]
pnpm add @templatical/import-easy-email-pro
```

```bash [yarn]
yarn add @templatical/import-easy-email-pro
```

```bash [bun]
bun add @templatical/import-easy-email-pro
```

:::

### Ohne Build-Schritt (CDN)

Sie können es auch von einem CDN laden:

```html
<script type="module">
  import { convertEasyEmailProTemplate } from 'https://cdn.jsdelivr.net/npm/@templatical/import-easy-email-pro/+esm';
  // ...dann konvertieren wie im Abschnitt „Verwendung“ unten
</script>
```

## Verwendung {#usage}

```ts
import { convertEasyEmailProTemplate } from '@templatical/import-easy-email-pro';

const { content, report } = convertEasyEmailProTemplate(emailTemplate);

const editor = await init({
  container: '#editor',
  content,
});

console.log(report);
```

[Im Playground öffnen](https://play.templatical.com/scenes/import-easy-email-pro)

`convertEasyEmailProTemplate` arbeitet synchron und gibt ein `ImportResult` zurück mit:

- `content` — das konvertierte `TemplateContent`, bereit für den Editor
- `report` — ein Konvertierungsbericht mit dem Status jedes erzeugten Blocks (`converted`, `approximated`, `html-fallback` oder `skipped`)

`ImportReportEntry.sourceTag` heißt jetzt `sourceType`, und `templaticalBlockType` heißt jetzt `blockType`. `customFonts` ist erforderlich und hier `[]`, weil dieser Importer keine Webfonts aus der Quelle liest. `ConversionStatus`, `ImportReportEntry`, `ImportReport` und `ImportResult` sind in `@templatical/types` definiert und werden von diesem Paket re-exportiert.

Es akzeptiert:

- den Persist-Umschlag `{ subject, content }` mit `content.type === "page"`
- ein nacktes Seiten-Element `{ type: "page", children, attributes, data }`
- jede der beiden Formen als serialisierten JSON-String

Zusätzliche `html`- / `mjml`- / `thumbnail`- / `id`-Schlüssel auf dem Umschlag werden ignoriert.

::: tip
Übergeben Sie die Persist-Seite, nicht die Ausgabe von `EditorCore.toMJML()`. `toMJML` ist ein Compile-Pfad — MJML-Markup, das zu [`@templatical/import-mjml`](/de/guide/migration-from-mjml) gehört, nicht zu diesem Paket. Kompiliertes HTML gehört zu [`@templatical/import-html`](/de/guide/migration-from-html). Ein Rateversuch zwischen den dreien würde Markup durch den falschen Konverter schicken.

`$var(name)` ist ein Design-Token, kein Merge-Tag. Werte werden gegen die nächstgelegene Tabelle aufgelöst (zuerst Widget-`data.input`, dann `data.variables[]` der Seite). Nicht aufgelöste Reste bleiben ungesetzt und werden nicht als Empfängerfelder gespeichert.

Open-Source-Easy-Email ist ein anderes JSON (`type: "section"` / `"text"` ohne das Präfix `standard-`). Dieses Paket wirft einen eigenen Fehler, statt es falsch zu importieren. Zalify liefert `easyEmailToEasyEmailPro()` für diese Richtung.
:::

## Optionen {#options}

`convertEasyEmailProTemplate` akzeptiert als zweites Argument `ConvertEasyEmailProOptions`. `defaultLocale?: string` setzt `settings.locale`, wenn die Quelle keine Standardsprache angibt; andernfalls gilt `"en"`. Eine deklarierte Standardsprache hat Vorrang. Sprachcodes werden von `_` nach `-` normalisiert. Eine deklarierte Standardsprache oder ein `defaultLocale`, das danach kein Sprach-Tag ist, etwa ein Platzhalter <code v-pre>{{lang}}</code>, wird mit einem `report.warnings`-Eintrag ignoriert, der den Wert nennt; dann gilt der nächste gültige Wert oder `"en"`.

Dieses JSON-Format liefert dem Importer keine Standardsprache. Übergeben Sie die vom Host konfigurierte Sprache als `defaultLocale`.

```ts
export interface ConvertEasyEmailProOptions {
  defaultLocale?: string;
}
```

## Bericht

Jeder Eintrag in `report.entries` beschreibt einen erzeugten Block:

| Status | Bedeutung |
|---|---|
| `converted` | Auf einen Templatical-Block abgebildet, ohne Verlust. |
| `approximated` | Auf den richtigen Block abgebildet, mit einer Begrenzung oder einem Flatten — `note` nennt die Änderung. |
| `html-fallback` | Keine Block-Entsprechung vorhanden; der rohe Knoten bleibt als JSON in einem `HtmlBlock` erhalten. |
| `skipped` | Leeres `logic`, `standard-wrapper`, `page-header` oder `page-footer` — es gab nichts zu konvertieren. |

```ts
console.log(report.summary);
// { total: 24, converted: 18, approximated: 5, htmlFallback: 0, skipped: 1 }

for (const entry of report.entries) {
  if (entry.status === 'approximated') {
    console.warn(`${entry.sourceType} approximiert:`, entry.note);
  }
}
```

Eine `note` bei einem `approximated`-Eintrag nennt den ursprünglichen Wert. `report.warnings` trägt Verluste auf Dokumentebene, die an keinem einzelnen Eintrag hängen — ein nicht-leeres `subject` oder `fonts[]`, Anzahlen nicht aufgelöster `$var()`, und `mobileAttributes`, wenn irgendein Knoten sie trug.

## Dokumentform

Easy Email Pro speichert ein Design als Baum typisierter Knoten unter einer `page`:

```
EmailTemplate { subject, content }
  content: page
    data: { globalAttributes, blockAttributes, categoryAttributes, fonts, preheader, variables[] }
    attributes: { width, background-color, content-background-color, link-color, … }
    children: standard-section | standard-wrapper | standard-hero | page-header | page-footer | *_widget | AMP_* | custom
      standard-section.children: standard-column | standard-group
        standard-group.children: standard-column
          standard-column.children: leaf | nested structure
```

Blätter in der dokumentierten Elementliste: `standard-text`, `standard-paragraph`, `standard-h1`–`h4`, `standard-button`, `standard-image`, `standard-divider`, `standard-spacer`, `standard-navbar` + `standard-navbar-link`, `standard-social` + `standard-social-element`, `standard-table2`, `raw`, `marketing-countdown`, `placeholder`. Inline im Rich-Text: `line-break`, `html-block-node`, `html-node`, `mergetag`. `uid` / `id` / `thumbnail` werden verworfen — Templatical vergibt eigene IDs. `placeholder` ist Editor-Chrome und wird übersprungen.

- **Easy Email Pro** speichert diesen Persist-Baum, plus optionale `variables[]` (Design-Tokens) und Seiten-`data`.
- **Templatical** speichert Templates als JSON-Baum mit typisierten Blöcken (`SectionBlock`, `ParagraphBlock` usw.) und rendert diesen Baum beim Export zu MJML.

`@templatical/import-easy-email-pro` durchläuft `page.children`, flacht `standard-group` und Widgets ab und baut daraus die entsprechenden Templatical-Blöcke. Die Mapping-Tabelle unten zeigt, was er dabei umsetzt.

## Visueller Neuaufbau

Bei einer Handvoll Templates ist der Neuaufbau von Hand neben einer Easy-Email-Pro-Vorschau schneller, als ein Paket zu installieren:

1. Öffnen Sie das Easy-Email-Pro-Design — den Editor selbst oder eine Vorschau des kompilierten HTML — in einem Fenster.
2. Öffnen Sie den Templatical-Editor (oder den [Playground](https://play.templatical.com)) daneben.
3. Nutzen Sie diese Vorschau als visuelles Ziel. Übergeben Sie `EditorCore.toMJML()` nicht an diesen Konverter.
4. Ziehen Sie die entsprechenden Templatical-Blöcke hinein (siehe [Mapping-Tabelle](#easy-email-pro-node-mapping) unten).
5. Kopieren Sie Textinhalte direkt. Hosten Sie Bilder über Ihre Medienbibliothek neu.
6. Bilden Sie Styling über Templaticals [Design-Tokens](/de/guide/theming) ab.

Bei größeren Mengen führen Sie zuerst `@templatical/import-easy-email-pro` aus und nutzen diesen Pfad nur, um nachzuarbeiten, was als `approximated`, `skipped` oder als `html-fallback`-Block gelandet ist.

## Renderer-Prüfung

Sobald ein Template in Templatical vorliegt — importiert oder von Hand nachgebaut:

```ts
import { renderToMjml } from '@templatical/renderer';

const mjml = await renderToMjml(content);
```

Ein visueller Vergleich mit Easy Email Pros eigener Vorschau zeigt, was der Bericht nicht zeigen kann. Mehrere der unten genannten Verluste — `mobileAttributes`, Seiten-`fonts[]` — werden an der Stelle verworfen, an der sie gelesen werden, mit einer `note`, wenn der Konverter irgendwo andocken kann.

Es gibt kein Round-Trip-Orakel. Templatical rendert kein Easy-Email-Pro-JSON, und dieses Paket verarbeitet `EditorCore.toMJML()` nicht.

## Knoten-Abbildung {#easy-email-pro-node-mapping}

| Easy Email Pro | Templatical-Block | Hinweise |
|---|---|---|
| `page` | Template-`settings` | `width` → `settings.width`; `background-color` → `settings.backgroundColor` nach `$var`; `globalAttributes["font-family"]` / `color` → `fontFamily` (der gesamte Stack, sodass seine Fallbacks erhalten bleiben) / `textColor`; `link-color` → `linkColor`, wenn gesetzt; `preheader` → `settings.preheaderText`, wenn nicht leer. `content-background-color` ist die Standard-Sektionsfüllung, nicht der Seitenhintergrund. |
| `standard-section` | `SectionBlock` | Eigenes `background-color` → `section.styles.backgroundColor`; sonst das Seiten-`content-background-color`. `padding-*` → Padding. Direkte `standard-column`-Kinder, oder die Spalten in einem einzelnen `standard-group`. `background-url` mit Größe, Position und Wiederholung → `backgroundImage` (siehe [Hintergrundbilder](#hintergrundbilder)). |
| `standard-column` | Section-`columns` / `children[i]` | Easy Email Pro rendert über MJML, daher gelten MJMLs Spaltenregeln. Eine Prozentbreite (`"50%"`, `"33.33%"`) ist dieser Anteil; eine px-Breite ist ein Anteil der inneren Box der Section (die Section abzüglich ihres seitlichen Paddings); eine Spalte ohne Breite erhält die Section geteilt durch die Spaltenzahl. Eine Breitenliste innerhalb von 2 Prozentpunkten eines Layouts (`1`, `2`, `3`, `4`, `2-1`, `1-2`, `3-1`, `1-3`, `1-2-1`) behält dieses Layout. Jedes andere Verhältnis von zwei bis vier Spalten behält das gleichmäßige Layout dieser Anzahl und setzt [`columnWidths`](/de/guide/sections-and-columns#custom-column-widths) auf die auf 100 skalierten Anteile: `20%` / `60%` / `20%` ist `"3"` mit `[20, 60, 20]`, konvertiert. Ergeben die Breiten nicht innerhalb von 0,5 Prozentpunkten 100, ist der Eintrag der Section `approximated` und nennt die Quellbreiten: `30%` / `40%` ist `"2"` mit `[42.86, 57.14]`. Skalierte Anteile, die einem Layout entsprechen, behalten es ohne `columnWidths`; `45%` / `45%` ist also `"2"`, `approximated`. Eine Breite, die nicht über 0 liegt, behält das gleichmäßige Layout, `approximated`. Lässt das seitliche Padding der Section keine innere Box übrig, entfallen px-Breiten, und die Section ist `approximated`. Kein eigener Berichtseintrag. |
| `standard-group` | Abgeflachte Spalten; `stackOnMobile: false` | Eine Group aus Spalten auf einer Sektion ist die Spaltenstruktur dieser Sektion. Eine verschachtelte Group in einer Spalte wird abgeflacht, `approximated`. Die einzige Group einer Sektion, deren Kinder alle Spalten sind und die schmaler als die Sektion ist, behält die Spalten der Sektion und ist `approximated`, mit der Breite der Group in der Notiz. Eine Prozentbreite unter 100 % gilt als schmaler; eine px-Breite nur, wenn die innere Breite der Sektion bekannt ist (die Inhaltsbreite abzüglich des seitlichen Paddings der Sektion) und die px-Breite darunter liegt. Sonst wird die Breite ohne Notiz ignoriert. |
| `standard-wrapper` | Innere Sektion(en) `wrapper` | Äußeres `background-color` / `background-url` / Padding → `section.wrapper`. Eine innere Sektion → converted. Mehrere Innere → Wrapper auf jede kopiert, `approximated`. |
| `standard-hero` | 1-Spalten-`SectionBlock` mit `hero` | Kinder werden als h1 / Paragraph / Button durchlaufen. `background-color` auf die Sektion, `background-url` auf ihr `backgroundImage`, hinter dem Inhalt. `mode`, `height`, `background-width` / `background-height` und `vertical-align` werden wie bei einem MJML-`mj-hero` auf `hero` abgebildet; ein `fixed-height`-Hero ohne `height` (der Standard von Easy Email Pro) wird eine normale Sektion mit dem Hintergrundbild. `inner-padding` und `inner-background-color` werden verworfen (siehe [Verlustbehaftete Konvertierung](#verlustbehaftete-konvertierung)). |
| `page-header` / `page-footer` | Die Sektionen ihres Inhalts, das Band als `section.wrapper` | `data.content` wird in Reihenfolge so konvertiert wie Seiten-Kinder; ein nacktes Blatt landet in einer 1-Spalten-Sektion. `background-color` / `background-url` / Padding des Bands → `section.wrapper` auf jeder entstehenden Sektion. Mehrere Sektionen → Wrapper auf jede kopiert, `approximated`. Leer → `skipped`. |
| `placeholder` | Übersprungen | Editor-Chrome. Kein Eintrag. |
| `standard-text` / `standard-paragraph` | `ParagraphBlock` | `standard-text` ist der Standard-Textblock; beide werden gleich abgebildet, einschließlich der Attribut-Kaskade. Inhalt aus Slate-Kindern. Bleibt ein Paragraph, auch bei großer `font-size`. |
| `standard-h1`–`h4` | `TitleBlock` | `level` 1–4 aus dem Typ. |
| `standard-button` | `ButtonBlock` | Beschriftung aus den Kindern, nicht `data.content`. `href` → `url`. `width`: fehlt → der Button passt sich seiner Beschriftung an; `100%` → `"full"`; ein Prozentwert über 0 und unter `100%` → dieser Prozentwert auf zwei Nachkommastellen (`"40%"`), ein Anteil der Spalte abzüglich des Paddings des Buttons, sodass der Button auf dem Smartphone mit seiner Spalte schrumpft; über `100%` → `"full"`, `approximated`; `0%` oder darunter → passt sich seiner Beschriftung an, `approximated`; px bleibt px. `font-size` wird zu `fontSize`, wenn sie eine px-Länge oder eine bloße Zahl ist, auf ganze Pixel gerundet; jeder andere Wert oder einer, der auf 0 oder darunter gerundet wird, wird mit der Factory-Größe von 15px importiert, `approximated`. `line-height` wird zu `lineHeight`, einem Vielfachen der Schriftgröße: `150%` ist `1.5`, eine Zahl oder `em`-Länge ist sie selbst, und eine px-Länge wird durch die Schriftgröße des Buttons geteilt (`font-size: 18px` mit `line-height: 27px` ergibt `1.5`); ein Prozent- oder `em`-Wert neben einer nicht lesbaren `font-size` behält sein Verhältnis zu dieser 15px-Beschriftung; `120%`, `normal` und ein fehlender Wert bleiben ungesetzt, und ein nicht lesbarer Wert wird mit 1.2 importiert, `approximated`. Ungesetztes Fill plus `border-enabled` ist outlined — Fill wird `#ffffff` (nicht das Factory-`#333333`), `approximated`. |
| `standard-image` | `ImageBlock` | `src`, `alt`; `href` → `linkUrl`. `width`: fehlend oder `100%` → `"full"`; px bleibt px und wird `"full"`, sobald es die Inhaltsbreite der Spalte abzüglich des Paddings des Bildes füllt; ein Prozentwert unter `100%` wird zu px dieses Platzes, `approximated`. |
| `standard-divider` | `DividerBlock`, `SpacerBlock` oder kein Block | `border-color` / `border-width` / `border-style`. `width`: fehlend oder `100%` → `"full"`; ein anderer Prozentwert bleibt ein Prozentwert, begrenzt auf 0–100; px bleibt px und wird `"full"`, sobald es die Inhaltsbreite der Spalte abzüglich des Paddings des Dividers ausfüllt. Eine Linie, die nichts zeichnet, wird ein Spacer mit der Höhe aus vertikalem Padding und transparenter Rahmenbreite, `converted` mit Höhenhinweis; bei 0px wird sie `skipped`. |
| `standard-spacer` | `SpacerBlock` | Höhe aus `height` in px. |
| `standard-navbar` + `standard-navbar-link` | `MenuBlock` | Linktext aus den Kindern; `href` → `url`; `target === "_blank"` → `openInNewTab`. |
| `standard-social` + `standard-social-element` | `SocialIconsBlock` | Plattform aus dem `href`-Hostnamen, abgeglichen an ganzen Domain-Labels (`notfacebook.example` ist nicht Facebook), dann aus dem `src`-Pfad. Ein unerkanntes Icon mit Bild wird ein benutzerdefiniertes Icon (eigenes Bild, Link und Alt-Text) im selben Social-Block. Eine erkannte Plattform mit eigenem `src` bleibt diese Plattform, und der Eintrag ist `approximated`. Ohne Bild wird ein unerkanntes Icon ein `website`-Icon und als `approximated` gemeldet. |
| `standard-table2` / `standard-table2-tr` / `standard-table2-td` | `TableBlock` | Converted. Einfache `tr`- / `td`-Zeilen werden ebenfalls gelesen. Jede Zelle behält ihr Inline-Markup; Blockelemente werden zu Zeilenumbrüchen, andere Elemente werden verworfen und als `approximated` gemeldet. |
| `raw` | `HtmlBlock` | `data.content` unverändert. Converted. |
| `line-break` | `<br>` | Innerhalb des Eltern-Rich-Texts. Kein Eintrag. |
| `html-block-node` | HTML-Fragment | Innerhalb des Eltern-Rich-Texts. Kein Eintrag. |
| `html-node` | Inline-HTML-Element | Innerhalb des Eltern-Rich-Texts: `<tagName>` mit seinen String-Attributen; Void-Tags (`br`, `img`, …) schließen sich selbst. Kein Eintrag. Ein `html-node` direkt in einer Spalte ist `html-fallback`. |
| `mergetag` | <code v-pre>{{ name }}</code> | Innerhalb des Eltern-Rich-Texts, so geschrieben, wie Easy Email Pro ihn rendert; der Editor macht aus dem Token ein Merge-Tag. Kein Eintrag. |
| `marketing-countdown` | Overlay-Text + `ImageBlock` von `src` | Das GIF ist der Timer. Es wird kein `type: "countdown"` erzeugt: das Rendern braucht einen serverseitigen GIF-Dienst, den das SDK nicht mitliefert. Overlay-Blöcke übernehmen die Sichtbarkeit des Countdowns, ein nur auf dem Desktop sichtbarer Countdown hat also nur auf dem Desktop sichtbare Overlays. `approximated`; ohne `src` und ohne Overlay-Text `skipped`. |
| Kit `common-video` | `VideoBlock` | Converted, wenn eine URL vorhanden ist; sonst `html-fallback`. |
| Kit shopwindow / qr-code / countdown-v2 | `HtmlBlock` | `JSON.stringify(node)`, `html-fallback`. |
| `section_widget` / `wrapper_widget` | Kinder | `$var` aus `data.input`; jeder erzeugte Eintrag `approximated`. |
| AMP_* | `HtmlBlock` | `JSON.stringify(node)`, `html-fallback`. |
| `logic` | Kinder, oder Skip | Leer → `skipped`. Nicht leer → Kinder werden konvertiert, als wäre der Wrapper nicht da; nur `converted`-Einträge werden zu `approximated`. Der Ausdruck wird nicht auf `displayCondition` abgebildet. Ein Blatt, das selbst eine Bedingung trägt, auf oberster Ebene oder in einer Spalte, behält seinen Inhalt; nur ein `converted`-Eintrag wird mit der verworfenen Bedingung zu `approximated`, während ein unbekannter Knoten `html-fallback` behält. Eine Spalte mit eigener Bedingung, in einer Sektion oder einer verschachtelten Gruppe, und eine Gruppe mit eigener Bedingung direkt in einer Sektion (eine oder mehrere) behalten ihren Inhalt ebenso: Jeder Eintrag darin nennt die Bedingung. Diese Typen gelten ohne Kinder als leer: `standard-paragraph`, `standard-text`, `standard-h1`, `standard-h2`, `standard-h3`, `standard-h4`, `standard-button`, `standard-navbar`, `standard-social`, `standard-section`, `standard-column`, `standard-group`, `standard-wrapper`, `logic`, `page-header`, `page-footer`. Auf oberster Ebene hält ein bedingter `page-header` oder `page-footer` seinen Inhalt in `data.content`; er gilt nur als leer, wenn diese Liste keine Einträge hat. Jeder andere bedingte Knoten, auch der HTML-Fallback eines unbekannten Typs, wird weiterhin konvertiert. |
| Jeder andere `type` | `HtmlBlock` | Der rohe Knoten bleibt als JSON erhalten, markiert als `html-fallback`. |

`visible: "desktop"` / `"mobile"` wird auf `visibility` abgebildet. Fehlt, wenn der Schlüssel fehlt.

### Hintergrundbilder

`background-url` an einer `standard-section` wird zum `backgroundImage` der Sektion, an einem `standard-wrapper` oder einem Header- / Footer-Band der Seite zum `wrapper.backgroundImage` jeder Sektion darin. `background-size`, `background-position` (sowie `-x` / `-y`) und `background-repeat` werden mitgenommen und über dieselbe Attribut-Kaskade gelesen wie jedes andere Attribut; ein Attribut, das der Knoten weglässt, übernimmt MJMLs Standard (`auto`, `top center`, `repeat`), den Easy Email Pro rendert. `full-width="full-width"` an einer `standard-section` verschiebt die eigene Hintergrundfarbe und das eigene Bild der Sektion auf `section.wrapper` mit `fullWidth: true` und lässt den Sektionshintergrund ungesetzt. Die `content-background-color` der Seite bleibt auf der Sektion, wenn die Sektion selbst keine Farbe angibt. Dasselbe Attribut an einem `standard-wrapper`, Seiten-Header oder Seiten-Footer setzt `wrapper.fullWidth`. Eine vollbreite Sektion in einem Wrapper, der nicht vollbreit ist, behält ihren Hintergrund auf der Sektion.

Ein Wert ohne exaktes Templatical-Schlüsselwort wird auf das nächstliegende abgebildet, `approximated` mit einer Notiz. Eine Größe, die eine Seite füllt (`100%`, `100% auto`, `auto 100%` oder eine px-Breite mindestens so groß wie die E-Mail), wird `cover`, jede andere Länge oder Prozentangabe `auto`. Eine Prozent-Position rastet auf das nächste von links, Mitte und rechts (oben, Mitte und unten) ein, eine Länge auf den linken bzw. oberen Rand. `repeat-x`, `repeat-y`, `round` und `space` werden zu `repeat`.

Das `background-url` eines `standard-hero` wird zum `backgroundImage` seiner Sektion, `cover` und nicht wiederholt hinter dem Inhalt gemalt.

## Verlustbehaftete Konvertierung

- **Nicht aufgelöste `$var`-Reste** — `$var(name)` wird gegen Widget-`data.input`, dann gegen `variables[]` der Seite aufgelöst. Eine Ersetzung erfolgt nur, solange das Attribut samt dem Text nach der Referenz höchstens 65.536 Zeichen umfasst; eine Referenz, die es darüber hinaus brächte, bleibt wörtlich stehen und zählt als unaufgelöst. Wörtlicher Text im Attribut wird nie gekürzt. Ein Name ohne Wert bleibt ungesetzt (`""` / übrig gebliebenes `$var(…)` werden keine Merge-Tags). Eine Warnung auf Dokumentebene nennt, wie viele Werte aufgelöst wurden und wie viele unaufgelöst blieben.
- **`mobileAttributes`** — eine zweite Attributtasche für das mobile Viewport. Der Importer bildet sie noch nicht auf `block.mobile` ab, daher zeigen Smartphones die Desktop-Werte. Verworfen. Eine Warnung auf Dokumentebene, wenn irgendein Knoten sie trug.
- **Outlined-Buttons** — `border-enabled: true` plus ungesetztes Fill hat keine Templatical-Entsprechung. Nach `createButtonBlock` wird Fill als `#ffffff` geschrieben, damit das Factory-`#333333` einen Ghost-Button nicht in eine dunkle Pille verwandelt. Der Outline entfällt; der Eintrag ist `approximated`.
- **5+ Spalten** — Templatical unterstützt diese Spalten-Layouts (`1`, `2`, `3`, `4`, `2-1`, `1-2`, `3-1`, `1-3`, `1-2-1`). Vier gleich breite Spalten bleiben `"4"`. Eine Sektion mit fünf oder mehr Spalten wird auf `"4"` gefaltet; überzählige Kinder hängen an den letzten Slot, `approximated`, und die `note` nennt die Obergrenze von vier Spalten.
- **Abflachen verschachtelter Groups** — ein `standard-group` innerhalb einer Spalte kann kein verschachtelter `SectionBlock` werden. Die Kinder der inneren Spalten werden in Dokumentreihenfolge in die Elternspalte eingefügt, `approximated`, `note` `"nested group flattened (N columns)"`. Blätter werden konvertiert; die Geometrie ist der Verlust.
- **Benutzerdefinierte Social-PNGs** — Ein unerkanntes `standard-social-element` mit `src` wird ein benutzerdefiniertes Icon und behält Bild, Link und Alt-Text. Das eigene `src` einer erkannten Plattform ist nicht ihre eingebaute Glyphe, daher entfällt dieses Bild und der Eintrag ist `approximated`.
- **AMP** — `AMP_*`-Knoten haben keine Templatical-Entsprechung. Als JSON in einem `HtmlBlock` erhalten, `html-fallback`.
- **`logic`** — Pro-`logic.condition` / `logic.iteration` werden zur `toMJML`-Zeit nach Liquid (oder einer eigenen Engine) kompiliert. Sie sind nicht `displayCondition.{ before, after }`. Leere Knoten `skipped`. Gefüllte Knoten konvertieren ihre Kinder und verwerfen die Verzweigung.
- **Countdown als GIF** — `marketing-countdown` ist Overlay-Text plus ein `ImageBlock` von `attributes.src`. Das Rendern von Templaticals `countdown`-Block braucht einen serverseitigen GIF-Dienst, den das SDK nicht mitliefert. Ein `blockRenderers.countdown`-Override kann ein Bild liefern; sonst gibt der Renderer einen Platzhalter aus, daher erzeugt dieses Paket keinen `countdown`. Das GIF ist ein statisches Bild; der Timer läuft nicht.
- **Sperre von Header und Footer** — Der Inhalt von `page-header` / `page-footer` wird zu gewöhnlichen Sektionen. Die feste Position und das `editable`-Flag haben keine Templatical-Entsprechung.
- **Innere Box eines Heros** — `inner-padding` (samt den Langformen `-top` / `-right` / `-bottom` / `-left`) und `inner-background-color` eines `standard-hero` rahmen seinen Inhalt in eine gepolsterte, gefüllte Box. Eine Hero-Sektion hat keine innere Box, daher werden sie mit einer Notiz je Attribut verworfen, und der Eintrag ist `approximated`; `padding` und `background-color` des Heros selbst gelten weiterhin.

::: tip
Verschachtelte Groups werden abgeflacht, weil MJML eine Sektion innerhalb einer Spalte verbietet und `addBlock` das ebenfalls tut. Ein erfundener verschachtelter `SectionBlock` würde nicht rendern. Hero-Kinder laufen in die Hero-Sektion, sodass editierbare CTAs mit dem Bild dahinter erhalten bleiben. Leeres `logic` wird übersprungen statt zu einem undurchsichtigen `HtmlBlock`, sodass ein gefüllter Zweig aus Produktzeilen als konvertierte Kinder erhalten bleibt. Der Countdown bleibt ein Bild, damit ein OSS-Renderer den Block nicht leer lässt.
:::

## Nicht abgebildete Felder

- **`subject`** — Templatical-Templates haben kein Betreff-Feld. Ein nicht-leerer Wert wird in `report.warnings` genannt.
- **`fonts[]`** — keine Schrift-Datei-Tabelle auf Dokumentebene. Ein nicht-leeres Array wird in `report.warnings` genannt. Text, der davon abhing, wird in der Ersatzschriftart gerendert.
- **`headStyles`** — keine Head-Style-Tabelle auf Dokumentebene. Ein nicht-leerer Wert wird in `report.warnings` genannt.
- **`thumbnail` / `id`** — still; sie sind nicht empfängerseitig.
- **`classAttributes`** — in v1 übersprungen. Eine Warnung, wenn das Objekt nicht leer ist.
- **`breakpoint`** — still. Templatical-Mobil ist 375 / MJML 480; dieses Paket erfindet keine Einstellung.

Ein frisch importiertes Template scheitert bei der Ankunft häufig an den Barrierefreiheits-Regeln von `@templatical/quality`, und der `validate`-Befehl des [Agent Skill](/de/guide/agent-skill) beendet sich dabei mit einem Exit-Code ungleich 0. Aus Easy Email Pro exportierte Bilder tragen typischerweise keinen `alt`-Text, und der Importer übernimmt diese Lücke originalgetreu — eine Beschreibung zu erfinden wäre selbst ein Anti-Pattern für Barrierefreiheit. Die strukturelle Validierung besteht; die Befunde betreffen den Inhalt. Fügen Sie den importierten Bildern Alt-Text hinzu, und die Befunde verschwinden.

## Weitere Fälle

[Eröffnen Sie eine Diskussion](https://github.com/templatical/sdk/discussions) mit einem geschwärzten Ausschnitt Ihres Easy-Email-Pro-Persist-JSON und dem, was Sie erreichen wollen. Wir nutzen diese Rückmeldungen, um die Abdeckung von `@templatical/import-easy-email-pro` zu verbessern.
