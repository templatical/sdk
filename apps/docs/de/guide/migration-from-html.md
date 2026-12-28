---
title: Migration von HTML
description: HTML-E-Mail-Templates mit @templatical/import-html in das Templatical-Format konvertieren.
---

# Migration von HTML

Das Paket `@templatical/import-html` konvertiert HTML-E-Mail-Templates in das `TemplateContent`-Format von Templatical. Es ist auf das tabellenbasierte HTML zugeschnitten, das echte Marketing-E-Mails tatsächlich verschicken — Ausgaben von MJML, Mailchimp/SendGrid/Campaign-Monitor-Exports, handgeschriebene Kampagnen.

::: warning
Dieses Paket ist in aktiver Entwicklung. Modernes HTML (Flex/Grid) wird als HTML-Fallback-Block erhalten, statt neu zerlegt zu werden — prüfen Sie konvertierte Templates vor dem Produktiveinsatz.
:::

## Installation

::: code-group

```bash [npm]
npm install @templatical/import-html
```

```bash [pnpm]
pnpm add @templatical/import-html
```

```bash [yarn]
yarn add @templatical/import-html
```

```bash [bun]
bun add @templatical/import-html
```

:::

### Ohne Build-Schritt (CDN)

Sie können es auch von einem CDN laden:

```html
<script type="module">
  import { convertHtmlTemplate } from 'https://cdn.jsdelivr.net/npm/@templatical/import-html/+esm';
  // ...dann konvertieren wie im Abschnitt „Verwendung“ unten
</script>
```

## Verwendung {#usage}

```ts
import { convertHtmlTemplate } from '@templatical/import-html';

// Den rohen HTML-Quelltext einer E-Mail laden
const res = await fetch('/path/to/email.html');
const html = await res.text();

// In das Templatical-Format konvertieren
const { content, report } = convertHtmlTemplate(html);

// Im Editor verwenden
const editor = await init({
  container: '#editor',
  content,
});

// Konvertierungsbericht auf Auffälligkeiten prüfen
console.log(report);
```

[Im Playground öffnen](https://play.templatical.com/scenes/import-html)

Die Funktion gibt ein `ImportResult` zurück mit:
- `content` — das konvertierte `TemplateContent`, bereit für den Editor
- `report` — ein Konvertierungsbericht mit dem Status jedes Elements (`converted`, `approximated`, `html-fallback` oder `skipped`)

`ImportReportEntry.sourceTag` heißt jetzt `sourceType`, und `templaticalBlockType` heißt jetzt `blockType`. `customFonts` ist erforderlich und hier `[]`, weil dieser Importer keine Webfonts aus der Quelle liest. `ConversionStatus`, `ImportReportEntry`, `ImportReport` und `ImportResult` sind in `@templatical/types` definiert und werden von diesem Paket re-exportiert.

## Optionen {#options}

`convertHtmlTemplate` akzeptiert als zweites Argument `ConvertHtmlOptions`. `defaultLocale?: string` setzt `settings.locale`, wenn die Quelle keine Standardsprache angibt; andernfalls gilt `"en"`. Eine deklarierte Standardsprache hat Vorrang. Sprachcodes werden von `_` nach `-` normalisiert. Eine deklarierte Standardsprache oder ein `defaultLocale`, das danach kein Sprach-Tag ist, etwa ein Platzhalter <code v-pre>{{lang}}</code>, wird mit einem `report.warnings`-Eintrag ignoriert, der den Wert nennt; dann gilt der nächste gültige Wert oder `"en"`.

Die Quelle deklariert ihre Standardsprache mit `<html lang>`.

```ts
export interface ConvertHtmlOptions {
  defaultLocale?: string;
}
```

## Element-Mapping

HTML-Elemente werden auf ihre Templatical-Entsprechungen abgebildet:

| HTML-Element | Templatical-Block | Status |
|---|---|---|
| `<h1>` – `<h4>` | `title` | Konvertiert (Level erhalten) |
| `<h5>` – `<h6>` | `title` | Konvertiert (auf Level 4 begrenzt) |
| Eine Überschrift in einem `<div>`, `<center>` oder `<main>` | `title` | Konvertiert (Wrapper entfernt) |
| `<p>` / Text-`<div>` / `<span>` | `paragraph` | Konvertiert |
| `<td>` mit ausschließlich Text in einer Layout-Tabelle | `paragraph` | Konvertiert |
| Reiner Text auf Body-Ebene oder direkt in einem Wrapper | `paragraph` | Konvertiert |
| `<img>` | `image` | Konvertiert (angenähert, wenn eine Prozentbreite zu px wird; siehe [Bildbreite](#image-width)); übersprungen, wenn eine `max-width` von null oder eine prozentuale `width` oder `max-width`, die in ihrer Spalte auf null rundet, es ohne Breite zeichnet und keine positive `min-width` es anhebt, auch in einem Link (der Text des Links behält den Link, angenähert); mit expliziter Höhe, vertikalem Padding, Rahmen oder vertikalen Margins wird es ein Spacer in der belegten Höhe, angenähert; ein gezeichneter Rahmen wird als Verlust gemeldet |
| `<a>` als Button gestaltet (Hintergrund, Padding, Border-Radius oder `display: inline-block`) | `button` | Konvertiert (angenähert, wenn `line-height` nicht lesbar ist oder sichtbarer Inhalt ohne Text im Link entfällt; siehe [Zeilenhöhe von Buttons](#button-line-height)) |
| `<a>` (Text-Link) | geht im umgebenden `paragraph` auf | Konvertiert |
| `<a>`, das ein `<img>` umschließt | `image` mit `linkUrl` | Konvertiert |
| `<hr>` | `divider`, oder `spacer`, wenn es [keine Linie zeichnet](#hr-lines) | Konvertiert (angenähert, wenn die Breite begrenzt oder nicht lesbar ist oder ein Divider mit Teilbreite links oder rechts ausgerichtet ist; übersprungen, wenn es keine Linie zeichnet und keinen Platz einnimmt) |
| Leeres `<td>` mit explizit gesetzter Höhe | `spacer` | Konvertiert |
| `<td>`, dessen gesamter Inhalt ein gestyltes Text-`<a>` ist | `button` | Konvertiert (Cell-as-Button-Muster; angenähert, wenn `line-height` nicht lesbar ist oder sichtbarer Inhalt ohne Text im Link entfällt) |
| `<table>` (Layout, mehrere Zeilen/Spalten) | `section` (eine pro `<tr>`) | Konvertiert |
| `<table>` (Datentabelle — nur Text in Zellen) | `html` | HTML-Fallback |
| Unbekannte / Custom-Elemente | `html` | HTML-Fallback |

Alles, was sich nicht zuordnen lässt, wird wortgetreu in einem HTML-Block erhalten — sichtbarer Inhalt geht nicht verloren.

Eine Zelle, die Text und einen Link mischt, wird ein einzelner `paragraph`, der beides enthält — das `<a>` samt `href` inline. Eine Zelle gilt als Button, wenn ihr gesamter Inhalt ein gestyltes Text-`<a>` ist.

Ein `<div>`, `<center>` oder `<main>`, das eine Tabelle umschließt, erzeugt keinen eigenen Block: Der Importer steigt hinein, unabhängig von der Verschachtelungstiefe, und ordnet die gefundenen Tabellen zu. Ein Wrapper, der nur Text enthält, behält seine `paragraph`-Zuordnung; ein Wrapper, dessen gesamter Inhalt eine Überschrift ist, wird entfernt, sodass die Überschrift selbst zugeordnet wird.

Das `text-align` eines Wrappers, der nur Text enthält, gilt für jedes `<p>` darin, das kein eigenes `text-align` angibt. Ein `<p>`, das eines angibt, behält es.

### Bildbreite {#image-width}

| `<img>`-Breite | `ImageBlock.width` | Status |
|---|---|---|
| fehlend | `"full"` | Konvertiert |
| `100%` ohne seitliches Padding | `"full"` | Konvertiert |
| content-box `100%` mit seitlichem Padding | `"full"` | Angenähert |
| border-box `100%` mit seitlichem Padding | `"full"` | Konvertiert |
| border-box `100%` mit seitlichem Rahmen | `"full"`, das so breit zeichnet, wie der Rahmen Platz nahm (ein Bildblock hat keinen Rahmen) | Angenähert |
| über `100%`, wenn der Wert den Platz des Bildes überschreitet | `"full"` | Angenähert |
| content-box-px, schmaler als der Platz des Bildes | die px-Zahl | Konvertiert |
| px, so breit wie der Platz oder breiter | `"full"` | Konvertiert |
| border-box-px, schmaler als der Platz des Bildes | die px-Zahl abzüglich seitlichem Padding und Rahmen | Konvertiert |
| ein Prozentwert unter `100%`, etwa `50%` | dieser Anteil der umgebenden Spalte in px oder `"full"`, falls er nicht in den Platz des Bildes passt | Angenähert |

Der CSS-Style `width` hat Vorrang vor dem Attribut `width`; eine reine Zahl im Attribut ist px. Eine `width` von `0` oder `0%` aus einer der beiden Quellen zeichnet nichts, und das Bild wird übersprungen, außer ein positives `min-width` hebt es an; dann wird es mit diesem Minimum importiert, angenähert. Ein führendes `+` bei einem CSS-Prozentwert oder einer px-Länge wird akzeptiert (`width:+50%` in einer 600px-Spalte ergibt 300px; `width:+120px` ergibt 120px). Prozentwerte beziehen sich auf die umgebende Spalte vor dem eigenen Padding des Bildes. Der Inhaltsraum des Bildes ist die Spaltenbreite abzüglich seitlichem Padding und bei border-box-Bildern auch der seitlichen Rahmen. Auch ein Bild in einem Link mit Text verwendet die bekannte Spaltenbreite: `width:50%` in einer 600px-Spalte ergibt 300px. Nur wenn die Spaltenbreite unbekannt ist, wird ein Prozentwert ersatzweise `"full"`, angenähert; das gilt für Prozentwerte ungleich null. Eine `0%`-Breite kann auch ohne bekannte Spalte durch eine px-`min-width` angehoben werden. Eine px-Breite bleibt wie angegeben.

Eine prozentuale `max-width` oder `min-width` ist wie in CSS ein Anteil der Spalte selbst, nicht des Raums. Ist das seitliche Padding des Bildes so breit wie seine Spalte, kann das Bild nicht in seiner Quellbreite erscheinen, und der Eintrag ist mit einer Notiz angenähert.

Bei `box-sizing:border-box` umfassen die angegebene Breite und ihre Beschränkungen das seitliche Padding und die Rahmen; `ImageBlock.width` enthält die Inhaltsbreite nach deren Abzug. Zum Beispiel wird `width:80px;padding:0 20px` in einer 600px-Spalte als 40px importiert. Bleibt nach einer Beschränkung keine Inhaltsbreite übrig, wird eine angegebene Höhe als Spacer importiert, angenähert. Mit `box-sizing:content-box` bleibt dasselbe Bild bei 80px.

Breiten- und Höhenbeschränkungen akzeptieren px-Längen und eine Null ohne Einheit; Null in jeder unterstützten CSS-Längeneinheit oder `%` ist ebenfalls gültig, während Leerraum zwischen Zahl und Einheit ungültig ist. Werte ohne Einheit ungleich null, Zeit- und Rastereinheiten (`0s`, `0fr`) sowie negative Mindestwerte sind ungültig. Ein Bild ohne Breite mit angegebener Höhe verwendet beim Import als Spacer seine gültigen `max-height`- und `min-height`-Werte, auch px-Werte mit Vorzeichen wie `max-height:+10px`.

Ein übersprungenes Bild ohne Breite oder ein nicht gezeichneter Divider ohne Höhe neben einem Link, der die ganze Zelle einnimmt, verhindert nicht dessen Umwandlung in einen Button; beide erhalten einen `skipped`-Berichtseintrag. Sichtbarer Inhalt ohne Text in einem Button-Link, etwa ein gezeichneter Divider oder ein Inline-SVG, entfällt und wird im angenäherten Berichtseintrag des Buttons benannt. Ein Bild mit sichtbarer Breite oder Höhe zählt weiterhin als Zellinhalt; ein Link mit Bild wird in ein verlinktes Bild und einen Textblock aufgeteilt. Ein Bild ohne Breite mit gezeichnetem Rahmen wird ein Spacer in der belegten Höhe; eine Notiz meldet den Verlust des Rahmens.

Ein gültiger `height`-Style hat wie im Browser Vorrang vor dem Attribut `height`. `height: auto` lässt die Höhe also offen, und das Bild behält sein Seitenverhältnis. Eine explizite CSS-Höhe von null lässt die Höhe ebenfalls offen, weil ein Bildblock keine Höhe null speichern kann; der Eintrag ist mit einer Notiz angenähert. Bei einem ungültigen CSS-Höhenwert bleibt das Attribut wirksam.

### Zeilenhöhe von Buttons {#button-line-height}

Der `line-height`-Stil eines Buttons wird zu `ButtonBlock.lineHeight`, ein Vielfaches der Schriftgröße der Beschriftung. Ein Prozentwert ist diese Zahl geteilt durch 100 (`150%` ist `1.5`), eine Zahl ohne Einheit ist sie selbst, eine px-Länge ist diese Pixelzahl geteilt durch die Schriftgröße des Buttons, und eine `em`-Länge ist die Zahl. Sie wird auf zwei Nachkommastellen gerundet. Die Schriftgröße ist die `font-size` des Buttons, sonst 16px. Eine Button-Zelle liest beides aus der Zelle und dem `<a>`, wobei das `<a>` gewinnt. Eine Prozent- oder `em`-Zeilenhöhe, die nur die Zelle angibt, ist die Länge, die sie an der Zelle ergibt, so wie CSS sie vererbt: `font-size:20px; line-height:150%` an der Zelle um ein 10px-`<a>` ergibt `3`. Ein `<a>` mit `line-height: inherit` übernimmt die der Zelle. Setzen weder die Zelle noch das `<a>` eine Schriftgröße, erben beide dieselbe, und das Verhältnis bleibt wie angegeben (`150%` ist `1.5`). Setzt das `<a>` eine eigene und fehlt die der Zelle oder ist sie keine px-Länge, gilt für die Zelle ersatzweise 16px, und der Eintrag ist angenähert, mit einer Notiz. Ein Bulletproof-Anker mit `font-size:16px; line-height:44px` ergibt `2.75`. `normal`, ein Wert, der auf 1.2 rundet, und ein fehlender Wert lassen es ungesetzt, was 1.2 rendert. Ein nicht lesbarer Wert wird mit 1.2 importiert, und der Eintrag ist angenähert, mit einer Notiz, die ihn nennt: `Button line-height "calc(1em + 4px)" could not be read; imported at 1.2.`

### Divider-Breite

Die Breite stammt aus dem `width`-Style des `<hr>`, danach aus seinem `width`-Attribut.

| `<hr>`-Breite | `DividerBlock.width` | Status |
|---|---|---|
| fehlt, `auto` oder `100%` | `"full"` | Konvertiert |
| ein Prozentwert unter `100%`, etwa `50%` | derselbe Prozentwert auf zwei Nachkommastellen, `"50%"` | Konvertiert |
| unter `0%` oder über `100%` | begrenzt auf `"0%"` bzw. `"full"` | Angenähert |
| px, schmaler als der Platz der Linie | die px-Zahl | Konvertiert |
| px, so breit wie der Platz der Linie oder breiter | `"full"` | Konvertiert |
| eine negative px-Breite | `0` | Angenähert |
| jeder andere Wert, etwa `20em` | `"full"` | Angenähert |

Der Platz der Linie ist der Anteil der Spalte an `settings.width` gemäß dem Spaltenlayout der Section oder ihren `columnWidths`, abzüglich des Paddings der Section, jeder Zelle und jedes Wrappers um das `<hr>` und des `<hr>` selbst.

Templatical zentriert jeden Divider. Ein `<hr>` mit Teilbreite, das sein `align`-Attribut oder seine Margins links oder rechts platzieren, ist angenähert; seine `note` nennt die Ausrichtung.

### `<hr>`-Linien und Abstände {#hr-lines}

Ein `<hr>` wird als die Linie importiert, die es zeichnet. Seine Linie ist der obere Rahmen (`border-top`, sonst die Kurzschreibweise `border`), oder der untere Rahmen, wenn der obere nichts zeichnet, wie bei `border: 0; border-bottom: 1px solid #cccccc`. Die Einzelangaben jeder Seite (`border-top-color`, `border-width: 0 0 1px` und Ähnliches) gelten über ihrer Kurzschreibweise. Ein Rahmen zeichnet nichts, wenn er 0 breit ist, `none` oder `hidden` ist oder transparent ist: `transparent` oder eine Farbe mit Alpha 0 wie `rgba(0, 0, 0, 0)` oder `#ffffff00`.

| `<hr>` | Ergebnis | Status |
|---|---|---|
| kein Rahmen für oben oder unten angegeben: kein `border`, `border-top` oder `border-bottom` und keine ihrer Einzelangaben für Breite, Stil oder Farbe | `divider`, durchgezogen schwarz 1px | Konvertiert |
| ein Rahmen, der zeichnet | `divider` in Breite und Farbe des Rahmens; `dashed` und `dotted` behalten ihren Stil, jeder andere Stil wird `solid` | Konvertiert |
| kein Rahmen, der zeichnet, und ein `background` oder `background-color` mit `height` | `divider` in der Hintergrundfarbe, so dick wie `height`, durchgezogen | Konvertiert |
| kein Rahmen, der zeichnet, kein Hintergrund, belegter Platz | `spacer` | Konvertiert, mit einer `note`, die die Höhe nennt |
| kein Rahmen, der zeichnet, kein Hintergrund, kein belegter Platz | kein Block | Übersprungen |

Das übliche E-Mail-`<hr>`, `border: 0; height: 1px; background: #cccccc`, ist die Hintergrund-Zeile. Ein transparenter Hintergrund oder eine `height` von 0 zeichnet keine Linie. Die `height` des Spacers ist die Summe aus den oberen und unteren Margins und Paddings des `<hr>`, seiner `height` und den Breiten transparenter oberer und unterer Rahmen; ein Rahmen mit `none` oder `hidden` belegt keinen Platz. Ein negatives Padding oder eine negative `height` zählt als 0, weil CSS sie verwirft; ein negativer Margin zählt mit. Sie fällt nie unter 0, negative Margins, die zusammen weniger ergeben, werden deshalb übersprungen. Ein Spacer rendert kein Padding, deshalb ist sein eigenes Padding 0. Die Breitenregeln oben gelten für jede Divider-Zeile.

## Inline-Formatierung

`<br>`, `<em>`, `<strong>`, `<i>`, `<b>`, `<u>`, `<small>`, `<sub>` und `<sup>` bleiben in dem Text, zu dem sie gehören. Eine Folge davon wird zusammen mit dem umgebenden reinen Text zu einem einzigen `paragraph`, dessen Farbe, Größe und Ausrichtung aus der umgebenden Zelle stammen — `Hello<br>World` in einem `<td>` wird also ein Paragraph mit beiden Wörtern und dem Umbruch.

Ein Text-`<a>` geht in dieser Folge auf und behält sein `href`, sodass ein Satz mit einem Link als ein Paragraph ankommt und der Link nicht aus seinem Text herausgelöst wird. Ein `<a>`, das ein `<img>` umschließt, wird ein `image` mit `linkUrl` aus einem nicht-leeren href. Ein `<a>`, das Bild und Text umschließt, wird zu diesem `image` plus einem benachbarten `paragraph`, der das restliche `<a>` behält.

::: tip
Reiner Text zählt hier als Inhalt. Ein Zellendurchlauf, der nur Element-Kinder besuchte, verlor die Wörter zwischen zwei Inline-Tags und ebenso einen freistehenden Satz neben einer Tabelle auf Body- oder Wrapper-Ebene. Beides bleibt jetzt erhalten.
:::

## Spalten-Layout

Jeder `<tr>` einer Layout-Tabelle wird zu einem `SectionBlock`. Die direkten `<td>`/`<th>`-Kinder der Zeile ergeben das Layout:

| Zellen pro Zeile | Templatical-Layout |
|---|---|
| 1 | `'1'` |
| 2 | `'2'`, `'2-1'`, `'1-2'`, `'3-1'` oder `'1-3'`, je nach deklarierter Breite |
| 3 | `'3'` oder `'1-2-1'`, je nach deklarierter Breite |
| 4 | `'4'` |
| 5+ | auf `'1'` zusammengefasst, mit Warnung und einem `approximated`-Eintrag im Bericht |

### Spaltenverhältnisse

Eine Zeile wählt unter den Layouts, die ihre Spaltenzahl halten, anhand der Breiten, die ihre Zellen deklarieren — ein `width`-Attribut, ein `style="width:…"` oder der Anteil im Klassennamen `mj-column-per-*`. Jede Zelle muss eine Breite deklarieren, alle in px oder alle in Prozent. Eine Breite von `100%` gibt keinen Anteil an, denn eine Zelle, die sich ihre Zeile teilt, füllt damit den Rest; sie zählt daher als nicht deklariert: `30%` neben `100%` behält die gleichmäßige Teilung ohne `columnWidths`. Der Anteil einer Spalte ist ihre Breite geteilt durch die Summe der deklarierten Breiten; ein Abstand zwischen den Zellen ist also kein Anteil. Zwei Zellen wählen unter `'2'`, `'2-1'`, `'1-2'`, `'3-1'` und `'1-3'`; drei Zellen zwischen `'3'` und `'1-2-1'`; vier Zellen sind `'4'`. Das nächstgelegene gewinnt, wenn es auf der am weitesten abweichenden Spalte innerhalb von 2 Prozentpunkten liegt: `350` / `190` wird zu `'2-1'`, `25 %` / `75 %` zu `'1-3'` und `130` / `280` / `130` zu `'1-2-1'`.

Jedes andere Verhältnis behält die gleichmäßige Teilung dieser Zellenzahl und setzt [`columnWidths`](/de/guide/sections-and-columns#custom-column-widths) auf die auf 100 skalierten Anteile. `70 %` / `30 %` ist `'2'` mit `[70, 30]`, `200` / `300` ist `'2'` mit `[40, 60]`, und `10 %` / `80 %` / `10 %` ist `'3'` mit `[10, 80, 10]`. Der Eintrag der Section bleibt `converted`. Eine Zeile, die keine Breiten, nur einige oder px und Prozent gemischt deklariert, behält die gleichmäßige Teilung ohne `columnWidths`.

### Wrapper-Zeilen

Tabellenbasierte E-Mails umschließen ihr eigentliches Layout mit einzelligen Tabellen. Eine Zeile mit einer einzigen Zelle, deren Inhalt ausschließlich aus Tabellen besteht, wird durchlaufen, statt eine Section zu werden — die Spaltenzahl wird so an der Zeile gelesen, die sie deklariert. Das gilt nur, wenn diese Zelle neben ihren Tabellen keinen Inhalt trägt und der `style` der Zeile weder eine Hintergrundfarbe noch ein Hintergrundbild noch ein Padding setzt. Eine Zeile, die eine dieser Bedingungen nicht erfüllt, wird eine eigene Section, denn die Section trägt Hintergrund und Padding der Zeile.

Eine Füllfarbe, die der Abstieg passiert, aus dem `bgcolor` der Zeile, der Zelle oder der Tabelle, geht an die Sections darunter über. Ebenso ein Hintergrundbild der Zelle oder der Tabelle; landet es auf mehr als einer Section, ist jeder dieser Einträge `approximated` mit einer Notiz. Ein näherer fensterbreiter Wrapper behält sein eigenes Bild und meldet ein anderes äußeres Bild als verworfen. Ein Wrapper, der nur Padding trägt, kann das äußere Bild erhalten. Notizen zur Bildauswertung und Verteilung gelten nur für Sections, die dieses Bild tragen.

Eine Wrapper-Zeile, deren Tabelle oder einzige Zelle `width="100%"` trägt (Attribut oder Style) und eine Hintergrundfarbe oder ein Hintergrundbild hat, und deren innere Tabellen alle eine feste px-Breite haben (auch eine CSS-Breite mit führendem `+`), ist ein fensterbreites Band. Eine `max-width` in px begrenzt die angezeigte Breite der inneren Tabelle für das Band und seinen Inhaltsraum. Jede Section ohne näheren Wrapper-Anstrich erhält `section.wrapper` mit dieser Farbe und diesem Bild sowie `wrapper.fullWidth: true`, sodass das Band bis zum Fensterrand läuft und der Inhalt auf der E-Mail-Breite bleibt. Füllfarben der inneren Tabellen bleiben auf den Sections. Eine Bandfarbe bleibt von diesem Wrapper, wenn die Section ihr eigenes Hintergrundbild behält; der Eintrag dieser Section ist dann `approximated` mit einer Notiz, weil Outlook auf dem Desktop eine Wrapper-Farbe über das Bild der Section malt. Das Bild des Bandes liegt weiterhin auf dem Wrapper. Ein Band, das aus einer Spalte heraus erreicht wird, gilt nicht als fensterbreit. Seitenrahmen, die dieses Muster erfüllen — eine äußere Tabelle mit `width="100%"` um eine Tabelle fester Breite —, werden zu einem Wrapper je Section; `settings.backgroundColor` kommt weiterhin vom `<body>`.

### Gutter-Zeilen

Eine Zeile, die ihren Inhalt mit leeren Zellen umgibt — `&nbsp;` links und rechts von einem zentrierten Container —, wird als die eine Spalte gelesen, die sie layoutet, und nicht als eine Spalte pro Zelle. Das Signal ist der Inhalt: Eine Zelle ohne Inhalt nimmt an keinem Layout teil.

### Benachbarte Spalten-Container

Ein einzelnes `<td>`, das pro Spalte einen Container mit `display: inline-block` enthält, wird als Spaltensatz gelesen. Die Spaltenzahl stammt aus der Anzahl der Container, das Verhältnis aus deren deklarierten Breiten. So drücken Hybrid-Templates und kompiliertes MJML ihre Spalten aus — MJML legt alle Spalten einer Section als benachbarte `<div class="mj-column-per-*">` in eine Zelle —, weshalb eine solche Zeile keine ablesbare Zellenzahl hat.

Jeder Container muss nebeneinander liegen, keiner darf leer sein, und daneben darf kein eigener Text der Zelle stehen. Eine Zelle, die eine dieser Bedingungen verletzt, ist eine einzelne Spalte.

::: tip
`display: inline-block` ist das, was einen Satz Container zu einem Satz Spalten macht, denn ein `<div>` auf Blockebene stapelt sich stattdessen. Diese Bedingung verhindert, dass zwei gestapelte Divs als ein Layout gelesen werden, das die Quelle nie angegeben hat.
:::

### Verschachtelung

Templatical-Sections können nicht verschachtelt werden. Tabellen, die in einem `<td>` verschachtelt sind, werden flachgelegt — ihre Blöcke wandern in die übergeordnete Zelle. Eine verschachtelte Zeile mit mehr als einer Zelle verliert dabei ihre Spalten; `report.entries` hält das als `approximated` mit einer Notiz fest.

### Section-Hintergründe

Eine Section übernimmt die nächstgelegene Füllfarbe, gelesen aus einem `background-color`-Style, der Farbe in einer `background`-Kurzschreibweise (auch wenn diese zugleich ein Bild setzt) oder einem `bgcolor`-Attribut:

1. Das `<tr>`.
2. Die Zellen der Zeile, wenn sie alle dieselbe Füllfarbe haben. Gutter-Zellen zählen nicht, und eine Zelle, deren gesamter Inhalt ein gestyltes Text-`<a>` ist, behält ihre Farbe am `button`.
3. Die `<table>`, die die Zeile enthält, danach die Tabellen und Wrapper-Zellen um sie herum.

Eine Section hat eine einzige Hintergrundfarbe. Eine Zeile, deren Zellen auf verschiedenen Füllfarben liegen, ist daher angenähert, und ihre `note` nennt die Füllfarbe jeder Zelle.

### Section-Hintergrundbilder

Eine Section übernimmt das nächstgelegene Bild, gelesen aus einem `background-image`-Style, dem Bild in einer `background`-Kurzschreibweise oder dem `background`-Attribut eines `<table>`, `<td>` oder `<th>`. Eine `background-image`- oder `background`-Angabe am Element überschreibt das Attribut, eine `background-color` nicht.

1. Das `<tr>` oder die Zelle, die die Spalten-Container einer Zeile enthält.
2. Die Spalten der Zeile, wenn es nur eine gibt oder alle dasselbe Bild teilen. Gutter-Zellen zählen nicht, ebenso wenig eine Zelle, deren gesamter Inhalt ein gestyltes Text-`<a>` ist. Spalten mit unterschiedlichen Bildern und Spaltenbilder neben einem näheren Bild werden verworfen, und die `note` nennt die Spalten.
3. Die `<table>`, die die Zeile enthält, danach die Wrapper-Zellen und Tabellen um sie herum. Ein Bild, das auf mehreren Sections landet, wird auf jede kopiert, und jeder dieser Einträge ist `approximated` mit einer Notiz.

`background-size`, `background-position` (sowie `-x` / `-y`) und `background-repeat` werden mitgenommen, Longhands haben Vorrang vor der Kurzschreibweise, und wo nichts gesetzt ist, gelten die CSS-Anfangswerte (`auto`, `0% 0%`, `repeat`). Ein bloßes `background`-Attribut wird wie im Browser ab links oben in Originalgröße gekachelt. Ein Wert ohne exaktes Schlüsselwort wird auf das nächstliegende abgebildet, `approximated` mit einer Notiz. Eine Größe, die eine Seite füllt (`100%`, `100% auto` oder eine px-Breite mindestens so groß wie die E-Mail), wird `cover`, jede andere Länge oder Prozentangabe `auto`. Eine Prozent-Position rastet auf das nächste von links, Mitte und rechts (oben, Mitte und unten) ein, eine Länge auf den linken bzw. oberen Rand. `repeat-x`, `repeat-y`, `round` und `space` werden zu `repeat`. Von mehreren Ebenen bleibt das erste Bild erhalten, und die Notiz vermerkt das.

### Zellen-Padding {#cell-padding}

Das Padding einer Zelle wird zum Padding jedes Blocks addiert, den die Zelle enthält: links und rechts bei jedem Block, oben beim ersten und unten beim letzten. Das `cellpadding` einer Tabelle gilt für jede ihrer Zellen; eine Seite, die das eigene `padding` der Zelle angibt, überschreibt es.

Das Padding verschachtelter Zellen und der `<div>`-, `<center>`- und `<main>`-Wrapper in einer Zelle summiert sich. Eine Zelle mit einem Spalten-Container pro Spalte gibt ihr Padding an die Ränder der Zeile: oben und unten an den ersten und letzten Block jeder Spalte, links an die erste Spalte und rechts an die letzte.

Ein Spacer wird in seiner Höhe gerendert, daher nimmt ein Spacer am Rand einer Zelle das Padding dieser Seite als zusätzliche Höhe auf. Eine Zelle, deren gesamter Inhalt ein gestyltes Text-`<a>` ist, behält ihr Padding als das eigene Padding des `button`.

## CSS-Behandlung

`<style>`-Blöcke werden vor der Konvertierung auf passende Elemente aufgelöst:

- **Kaskadenreihenfolge**: zuerst die Wichtigkeit, dann die Spezifität des Selektors (ID, dann Klasse oder Attribut, dann Typ), dann die Reihenfolge im Quelltext. Ein normaler Inline-Style schlägt jede normale `<style>`-Regel; eine `!important`-Regel aus `<style>` schlägt einen normalen Inline-Style, und ein `!important`-Inline-Style schlägt wiederum sie.
- **`@media`-Queries werden übersprungen** — sie würden beim Flachlegen immer greifen. Der Editor rendert in einem festen Viewport.
- **`@font-face`, `@keyframes`, `@supports`** werden übersprungen.
- **Pseudo-Klassen (`:hover`, `::before`)** werden übersprungen.
- **Externe Stylesheets (`<link rel="stylesheet">`)** werden nicht geladen.
- **`!important`-Marker** entscheiden die Kaskade und werden danach aus den importierten Werten entfernt.
- **Ausgeblendete Inhalte** — ein mit `display: none` ausgeblendetes Element wird nicht importiert, weil `@media`-Regeln, die es auf dem Smartphone einblenden, übersprungen werden. Jeder ausgeblendete Bereich wird als `skipped` gemeldet; der ausgeblendete Preheader wird stattdessen als Preheader gelesen.

Beste Treue erreichen Sie, indem Sie Styles vor dem Import inlinen. Produktions-Pipelines erledigen das in der Regel ohnehin.

Farben: Hex-, `rgb()`- und benannte Farben werden als 6-stelliges Hex importiert. Ein teilweises Alpha wird auf drei Nachkommastellen gerundet; liegt der gerundete Wert zwischen 0 und 1, wird es als `rgba(r, g, b, a)` gespeichert. `50%` wird zu `0.5`, sodass zwei Schreibweisen einer Farbe übereinstimmen. Ein Alpha von 0 ist ungesetzt, wie `transparent`, außer bei einer Button-Füllung: Sie wird als `"transparent"` gespeichert und überschreibt den Blockstandard. `hsl()` und `hsla()` werden nicht gelesen und sind ungesetzt.

## Template-Einstellungen

Globale Template-Einstellungen werden aus dem Dokument gelesen:

- **Breite** — `width`-Attribut bzw. `style="width:…"` der äußersten sichtbaren `<table>`. Ist diese Tabelle ein vollbreites, eingefärbtes Band um Inhaltstabellen gleicher fester Breite, gilt deren angezeigte Breite nach einer Begrenzung durch eine px-`max-width`. Standard: `600`.
- **Hintergrundfarbe** — `background-color` des `<body>` oder die Farbe in seiner `background`-Kurzschreibweise. Standard: `#ffffff`.
- **Hintergrundbild** — ein Hintergrundbild des `<body>` (Style oder `background`-Attribut) hat keine Templatical-Entsprechung. Es wird verworfen, und `report.warnings` nennt es.
- **Schriftart** — `font-family` des `<body>`. Standard: `Arial`. Der gesamte Stack wird übernommen, sodass seine Fallbacks erhalten bleiben; ein Stack, der genau dem einer eingebauten Schriftart entspricht (`Arial, sans-serif`), wird als bloßer Name gespeichert.
- **Link-Unterstreichung** — `text-decoration` in einer `<style>`-Regel für jeden Link, `a { … }`. Standard: `true`, der Browser-Standard. Eine Regel für nur einige Links, ein `:hover`-Zustand oder eine `@media`-Query setzt sie nicht.
- **Preheader** — erstes `<div style="display:none">` oben im Body (Konvention).

## Bekannte Einschränkungen

- **Modernes HTML (Flex/Grid/`<div>`-Layouts)** — niedrige Treue, meist HTML-Fallback. Der Importer ist für tabellenbasiertes E-Mail-HTML optimiert.
- **Custom Fonts** — `@font-face` wird nicht importiert. Schriften manuell über die [`fonts`-Konfiguration](/de/guide/fonts) einbinden.
- **Anzeigebedingungen / Merge-Tags** — proprietäre Merge-Tag-Syntax (<code v-pre>{{var}}</code>, `*|VAR|*`, `<%= var %>`) bleibt als reiner Text erhalten. Mit Templaticals [Merge-Tags](/de/guide/merge-tags) bzw. [Anzeigebedingungen](/de/guide/display-conditions) neu aufbauen.
- **Externe Ressourcen** — `<link>`, externe Stylesheets, Web Fonts und Remote-Bilder werden nicht geladen. Bild-`src`-URLs bleiben unverändert.
- **Outlook-MSO-Conditionals** — bleiben innerhalb des umgebenden Blocks als HTML erhalten (in Nicht-Outlook-Clients ohnehin inert).
- **Formularelemente (`<form>`/`<input>`/`<button>`)** — bleiben als HTML-Fallback. Die meisten Mail-Clients blockieren Formular-Submits ohnehin; bauen Sie den CTA als Button mit Link auf eine gehostete Seite.
- **Zeilen mit mehr als vier Zellen** — `ColumnLayout` fasst höchstens vier Spalten, eine breitere Zeile wird also auf eine zusammengefasst und gemeldet.
- **AMP for Email** — wird in Templatical derzeit nicht unterstützt.

## Konvertierte Templates prüfen

Prüfen Sie das Ergebnis nach der Konvertierung im Editor auf:

1. **Element-Klassifikation** — `report.entries` auf Einträge mit `status: 'approximated'` oder `status: 'html-fallback'` durchsehen.
2. **Bild-URLs** — relative Pfade und CID-Referenzen funktionieren in der Vorschau nicht; durch absolute URLs ersetzen.
3. **Spaltenverhältnisse** — ein Verhältnis innerhalb von 2 Prozentpunkten eines Presets rastet darauf ein, und eine Zeile ohne deklarierte Zellbreiten ist eine gleichmäßige Teilung; im Section-Settings-Panel verfeinern.
4. **Abstände und Padding** — Zellen-Padding wird auf die enthaltenen Blöcke übertragen, wie unter [Zellen-Padding](#cell-padding) beschrieben. Margins werden nicht importiert und können Nachschärfung brauchen.
5. **HTML-Fallback-Blöcke** — Inhalt im HTML-Block lässt sich inline editieren oder durch erstklassige Blöcke ersetzen.

## Den Bericht lesen

```ts
const { content, report } = convertHtmlTemplate(html);

console.log(report.summary);
// { total: 12, converted: 10, approximated: 1, htmlFallback: 1, skipped: 0 }

for (const entry of report.entries) {
  if (entry.status === 'html-fallback') {
    console.warn(
      `Element <${entry.sourceType}> als HTML erhalten:`,
      entry.note,
    );
  }
}

for (const warning of report.warnings) {
  console.warn(warning);
}
```

### Sections im Bericht

`report.entries` weist neben den Blattblöcken auch die Sections aus, sodass sich die Einträge gegen `content.blocks` abgleichen lassen:

- Ein Eintrag pro Section, mit `sourceType: 'tr'` und `blockType: 'section'`. Der Status ist `converted`, wenn jede Zelle ihre eigene Spalte und ihre Füllfarbe behalten hat, und `approximated` mit einer Notiz, wenn Zellen zusammengefasst wurden, das Verhältnis keine Entsprechung hatte oder die Zellen auf verschiedenen Füllfarben lagen.
- Ein Eintrag mit `sourceType: 'body'` und einer Notiz, wenn freistehender Inhalt der obersten Ebene in einer synthetischen einspaltigen Section gruppiert wird.
- Ein Eintrag mit `blockType: null` und einer Notiz für eine verschachtelte Zeile, deren Spalten entfallen sind.

Ein Wrapper, den der Importer durchläuft, liefert keinen eigenen Eintrag: Es entsteht nichts und es geht nichts verloren. Eine Überschrift, die aus einem `<div>` gehoben wurde, wird daher unter ihrem eigenen Tag gemeldet, und die Spalten-Container einer Zelle tauchen nirgends auf.

::: warning Anzahl der Einträge geändert
Sections und verlorene Layouts werden jetzt gemeldet, wo das vorher nicht der Fall war. `report.summary.total` ist für dasselbe Dokument also höher, und `approximated` umfasst nun Fälle, die zuvor nur einen `warnings`-String erzeugten oder gar nicht gemeldet wurden. Code, der auf exakte Summen prüft, muss angepasst werden. Ein Filter auf `status` oder `blockType` trifft diesen Bericht weiterhin; `sourceTag` ist `sourceType` und `templaticalBlockType` ist `blockType`.
:::

HTML-Fallback-Blöcke bleiben durchgereichter Inhalt. Prüfen Sie nach dem Import den Client-Support mit dem [Kompatibilitäts-Linter](/de/quality/compatibility/) und [caniemail](https://www.caniemail.com/).
