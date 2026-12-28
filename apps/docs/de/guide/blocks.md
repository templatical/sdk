---
title: Blocktypen
description: Referenz für jeden integrierten Blocktyp in Templatical.
---

# Blocktypen

Blöcke sind die Baueinheiten jedes Templatical-Templates. Jeder Block repräsentiert ein eigenständiges Inhaltsstück -- einen Absatz, ein Bild, eine Schaltfläche. Blöcke können direkt im Template oder innerhalb von Sektionen für mehrspaltige Layouts platziert werden. Der Editor rendert sie von oben nach unten in der Reihenfolge, in der sie erscheinen.

Jeder Block erweitert eine gemeinsame `Block`-Basis mit geteilten Eigenschaften (`id`, `type`, `styles`, `displayCondition`, `visibility`), und jeder Typ fügt seine eigenen spezifischen Eigenschaften hinzu.

Um Blöcke programmatisch zu erstellen, siehe [Programmatische Templates](/de/guide/programmatic-templates). Für Standardwerte der Eigenschaften und wie Sie diese anpassen können, siehe [Block- & Template-Standardwerte](/de/guide/defaults).

## Den richtigen Block auswählen

| Bedarf | Block | Hinweise |
|------|-------|-------|
| Überschriften, Titel | [Title](#title) | Überschriften mit fester Größe (H1-H4) mit Formatierung auf Blockebene |
| Fließtext, Absätze | [Paragraph](#paragraph) | Rich Text mit Inline-Formatierung über TipTap |
| Fotos, Banner, Logos | [Image](#image) | Optionales Link-Wrapping, responsive Breite |
| Call-to-Action | [Button](#button) | Bulletproof-Schaltflächen, über `mj-button` als HTML-Tabellen gerendert |
| Mehrspaltiges Layout | [Section](#section) | Der einzige Block, der andere Blöcke enthält |
| Visuelle Trennung | [Divider](#divider) | Horizontale Linie mit Stiloptionen |
| Vertikaler Abstand | [Spacer](#spacer) | Leerraum zwischen Blöcken |
| Social Links | [Social Icons](#social-icons) | Plattformliste und sechs Icon-Stile (solid, outlined, rounded, square, circle, plain) |
| Navigationslinks | [Menu](#menu) | Horizontale Linkliste mit Trennzeichen |
| Tabellarische Daten | [Table](#table) | Datentabelle mit optionaler Kopfzeilenformatierung |
| Video-Vorschau | [Video](#video) | Klickbares Thumbnail (E-Mail-Clients unterstützen keine eingebetteten Videos) |
| Countdown bis zu einem Stichtag | [Countdown](#countdown) | Animiertes Bild aus `init({ countdown: { imageUrl } })`; [Einrichtung](/de/guide/countdown) |
| Rohes Markup | [HTML](#html) | Notausgang für benutzerdefinierten Code |
| Domänenspezifische Inhalte | [Custom](#custom) | Ihre eigenen Blocktypen mit Feldern und Liquid-Templates |

## Title

Ein Überschriften-Block mit festen Größenstufen. Verwenden Sie Titel für Überschriften, Sektionsüberschriften und andere prominente Texte.

Titel sind fett (Schriftstärke 700): auf der Arbeitsfläche, während Sie sie bearbeiten, und in der E-Mail. Fettdruck innerhalb eines Titels verlangt eine noch kräftigere Schriftstärke. Websichere Schriften wie Arial haben keine, deshalb ist er nur in einer Schrift sichtbar, die eine besitzt.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `content` | `string` | HTML-Inhalt |
| `level` | `1 \| 2 \| 3 \| 4` | Überschriftsebene (H1=36px, H2=28px, H3=22px, H4=18px) |
| `color` | `string` | Textfarbe |
| `textAlign` | `'left' \| 'center' \| 'right'` | Horizontale Ausrichtung |
| `fontFamily` | `string` | Überschreibung der Schriftfamilie |

## Paragraph

Fließtext, der als HTML gerendert wird. Der Editor verwendet [Tiptap](https://tiptap.dev) für die Inline-Bearbeitung mit Formatierungssteuerungen (fett, kursiv, Links, Ausrichtung, Schriftgröße, Farbe usw.). Jede Formatierung wird inline angewendet -- es gibt keine Formatierungseigenschaften auf Blockebene.

Der Export fügt für klassisches Outlook unter Windows `mso-line-height-alt` zu Absatzelementen hinzu, da es einheitenlose Zeilenhöhen rundet; reiner Text, den Sie außerhalb eines Absatzelements platzieren, wird nicht erfasst.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `content` | `string` | HTML-Inhalt |

## Image

Zeigt ein Bild mit optionalem Link-Wrapping an.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `src` | `string` | Bild-URL |
| `alt` | `string` | Alternativtext |
| `width` | `number \| 'full'` | Anzeigebreite in px oder `'full'` für 100%. Siehe [Breite auf Smartphones](/de/guide/images#width-on-phones) |
| `fluidOnMobile` | `boolean` | Ohne Angabe gilt die automatische Regel: volle Breite auf dem Smartphone nur, wenn das Bild seine Spalte auf dem Desktop füllt. `true` setzt immer MJML `fluid-on-mobile`; `false` nie. Siehe [Breite auf Smartphones](/de/guide/images#width-on-phones) |
| `height` | `number` | Anzeigehöhe in px. Ohne Angabe wird sie aus der Breite abgeleitet und das Seitenverhältnis bleibt erhalten |
| `align` | `'left' \| 'center' \| 'right'` | Horizontale Ausrichtung |
| `borderRadius` | `BorderRadiusValue` | Eckenradius in px oder `{ topLeft, topRight, bottomRight, bottomLeft }` pro Ecke. Ohne Angabe oder 0 bleiben die Ecken eckig |
| `border` | `BorderValue` | `{ top, right, bottom, left }`, jeweils `{ width, style, color }`, um das Bild gezeichnet. Breite `0` lässt eine Seite weg. Ohne Angabe kein Rahmen |
| `decorative` | `boolean` | Blendet das Bild für Screenreader aus und sendet ein leeres `alt` |
| `linkUrl` | `string` | Umschließt das Bild mit einem Link |
| `linkOpenInNewTab` | `boolean` | Verhalten des Linkziels |
| `placeholderUrl` | `string` | Platzhalter, der im Editor angezeigt wird, wenn `src` ein Merge-Tag verwendet |
| `naturalWidth` / `naturalHeight` | `number` | Die eigene Größe der Bilddatei, für die [Seitenverhältnis-Sperre](/de/guide/images#aspect-ratio-lock). Wird nie gerendert |

## Button

Eine Call-to-Action-Schaltfläche mit anpassbarem Erscheinungsbild.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `text` | `string` | Schaltflächentext |
| `url` | `string` | Link-URL |
| `backgroundColor` | `string` | Hintergrundfarbe der Schaltfläche |
| `textColor` | `string` | Textfarbe der Schaltfläche |
| `borderRadius` | `BorderRadiusValue` | Eckenradius in px oder einer pro Ecke |
| `border` | `BorderValue` | `{ top, right, bottom, left }`, jeweils `{ width, style, color }`, um die Schaltfläche gezeichnet (optional). Für eine Outline-Schaltfläche den Hintergrund auf das Schlüsselwort `"transparent"` setzen und auch `textColor` setzen. Eine neue Schaltfläche ist `#333333` mit weißem Text. Ein geleerter Hintergrund wird als `"transparent"` exportiert, weil ein weggelassener Hintergrund auf MJMLs `#414141` zurückfällt |
| `fontSize` | `number` | Schriftgröße in px |
| `lineHeight` | `number` | Zeilenhöhe der Beschriftung als Vielfaches von `fontSize`. Weglassen für 1,2 (`BUTTON_LINE_HEIGHT`). Sie gilt für jede Zeile einer umbrochenen Beschriftung. Ein Wert, der keine endliche Zahl über 0 ist, wird ignoriert. `buttonLineHeight(block)` ist der Wert, den die Arbeitsfläche und die E-Mail verwenden. |
| `buttonPadding` | `SpacingValue` | Innerer Abstand |
| `fontFamily` | `string` | Überschreibung der Schriftfamilie |
| `fontWeight` | `'regular' \| 'medium' \| 'bold'` | Schriftstärke der Beschriftung: 400, 500 oder 700. Weglassen für fett, so wie eine Schaltfläche ohne Stärke rendert. |
| `openInNewTab` | `boolean` | Verhalten des Linkziels |
| `width` | `number \| 'full' \| PercentWidth` | Weglassen, dann passt sich die Schaltfläche der Beschriftung an. Eine Zahl ist px. `'full'` füllt die Spalte. Ein Prozentwert wie `'40%'` ist ein Anteil der Inhaltsbox der Spalte (die Spalte abzüglich des seitlichen Paddings der Schaltfläche). MJML rendert ihn nativ, daher schrumpft die Schaltfläche auf dem Smartphone mit ihrer Spalte. |
| `align` | `'left' \| 'center' \| 'right'` | Ausrichtung innerhalb der Spalte. Ohne sichtbare Wirkung, wenn `width` auf `'full'` steht. Eine Prozentbreite nutzt weiterhin `align`. |

## Divider

Ein horizontaler Linientrenner.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `lineStyle` | `'solid' \| 'dashed' \| 'dotted'` | Linienstil |
| `color` | `string` | Linienfarbe |
| `thickness` | `number` | Liniendicke in px |
| `width` | `number \| 'full' \| '<n>%'` | Linienbreite: Pixel, `'full'` für die ganze Spalte oder ein Prozentsatz der Spalte (`'50%'`) |

## Spacer

Leerer vertikaler Raum.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `height` | `number` | Höhe in px |

## HTML

Fügt rohes HTML in das Template ein. Verwenden Sie dies für Inhalte, die mit anderen Blocktypen nicht ausgedrückt werden können.

Der Inhalt von HTML-Blöcken wird von MJML durchgereicht und dadurch nicht automatisch E-Mail-tauglich. Prüfen Sie Client-Support bei [caniemail](https://www.caniemail.com/) und führen Sie den [Kompatibilitäts-Linter](/de/quality/compatibility/) aus.

Editor und Renderer geben dieses Markup unverändert aus; keiner von beiden bereinigt es. Kann das HTML aus nicht vertrauenswürdigen Quellen stammen, bereinigen Sie `content` auf Ihrem Server, bevor Sie es speichern oder versenden. Um HTML-Blöcke ganz aus der gerenderten E-Mail zu entfernen, übergeben Sie [`allowHtmlBlocks: false`](/de/api/renderer-typescript) an `renderToMjml`.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `content` | `string` | Rohes HTML-Markup |

## Social Icons

Eine Reihe von Social-Media-Icons, die zu Plattformprofilen verlinken.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `icons` | `SocialIcon[]` | Liste der Social Icons |
| `iconStyle` | `'solid' \| 'outlined' \| 'rounded' \| 'square' \| 'circle' \| 'plain'` | Form. `plain` ist das Symbol allein, ohne Fläche oder Umriss |
| `iconTone` | `'brand' \| 'dark' \| 'light'` | Optional. Die Markenfarbe jeder Plattform (Standard) oder ein Farbton für alle Icons. Eine gefüllte Form zeigt das Symbol weiß auf dem Farbton, bei `light` fast schwarz |
| `iconSize` | `'small' \| 'medium' \| 'large'` | Icon-Größe |
| `spacing` | `number` | Abstand zwischen Icons in px |
| `align` | `'left' \| 'center' \| 'right'` | Horizontale Ausrichtung |

E-Mail-Clients, die in den Dunkelmodus wechseln, etwa die Gmail-App und Outlook, ändern den Hintergrund, lassen Bilder aber unverändert. Ein dunkles `plain`- oder `outlined`-Icon trägt deshalb einen dezenten weißen Rand, der auf hellen Hintergründen kaum zu sehen ist und das Icon als Umriss sichtbar hält, sobald der Hintergrund dunkel wird. Helle Icons haben keinen Rand, damit sie auf farbigen Flächen sauber bleiben. Clients, die einen dunklen Hintergrund hell machen (die Gmail-App unter iOS, Outlook für Windows), können ein helles `plain`- oder `outlined`-Icon aber verschwinden lassen. Eine gefüllte Form vermeidet beides, da ihr Hintergrund für den Kontrast sorgt.

Diese Plattformen haben eingebaute Icons: Facebook, Twitter/X, Instagram, LinkedIn, XING, YouTube, TikTok, Pinterest, E-Mail, Website, WhatsApp, Telegram, Discord, Snapchat, Reddit, GitHub, Dribbble und Behance.

Jedes `SocialIcon` ist ein eingebautes oder ein eigenes Icon:

```ts
type SocialIcon = BuiltInSocialIcon | CustomSocialIcon;

interface BuiltInSocialIcon {
  id: string;
  platform: BuiltInSocialPlatform; // jede SocialPlatform außer 'custom'
  url: string;
}

interface CustomSocialIcon {
  id: string;
  platform: 'custom';
  url: string;
  imageUrl: string; // das Icon-Bild
  alt?: string;     // wird von Screenreadern statt des Icons vorgelesen
}
```

### Eigene Icons

Ein eigenes Icon (`platform: 'custom'`) zeigt Ihr eigenes Bild in der Reihe, für ein Netzwerk ohne eingebautes Icon oder für Ihre eigene Grafik:

```json
{
  "id": "0193a1b2-7c4d-7e5f-8a9b-0c1d2e3f4a5b",
  "platform": "custom",
  "url": "https://www.artsy.net/partner/example-gallery",
  "imageUrl": "https://cdn.example.com/icons/artsy.png",
  "alt": "Artsy"
}
```

- Es steht in derselben Reihe wie die eingebauten Icons, an seiner Stelle in `icons`, und verlinkt auf `url`.
- Es wird so breit wie die `iconSize` des Blocks gezeichnet (24, 32 oder 48px), seine Höhe folgt den Proportionen des Bildes. Ein quadratisches Bild steht deshalb bündig neben den eingebauten Icons.
- `iconStyle` und `iconTone` gelten dafür nicht: Das Bild wird so gezeigt, wie es ist, ohne Fläche, Einfärbung oder abgerundete Ecken.
- Im Editor wählen Sie in der Plattformliste eines Icons **Benutzerdefiniertes Symbol**. Das Bildfeld hat dieselbe Schaltfläche zum Durchsuchen der Medien und denselben Upload per Drag-and-drop wie der Bildblock, über Ihren `media.onRequest`-Handler.
- Der Linter meldet ein eigenes Icon ohne Bild (`structure.social-icon-missing-image`, ein Fehler) und eines ohne Alternativtext (`a11y.social-icon-missing-alt`, eine Warnung).
- In einer [lokalisierten Vorlage](./localized-templates.md) wird `alt` pro Sprache übersetzt, wie der Alternativtext eines Bildes.

## Menu

Ein horizontales Navigationsmenü mit Textlinks.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `items` | `MenuItem[]` | Menüeinträge |
| `fontSize` | `number` | Schriftgröße in px |
| `fontFamily` | `string` | Überschreibung der Schriftfamilie |
| `color` | `string` | Textfarbe |
| `linkColor` | `string` (optional) | Linkfarbe |
| `textAlign` | `'left' \| 'center' \| 'right'` | Ausrichtung |
| `separator` | `string` | Zeichen zwischen Einträgen |
| `separatorColor` | `string` | Farbe des Trennzeichens |
| `spacing` | `number` | Abstand um das Trennzeichen |

Jedes `MenuItem` hat:

```ts
interface MenuItem {
  id: string;
  text: string;
  url: string;
  openInNewTab: boolean;
  bold: boolean;
  underline: boolean;
  color?: string;
}
```

Der Export legt ein Menü mit zwei oder mehr Einträgen für das klassische Outlook unter Windows ein zweites Mal an, als einzeilige Tabelle in bedingten Kommentaren, weil Outlook den horizontalen Innenabstand des Trennzeichens ignoriert. Die Zelle des Trennzeichens trägt `spacing` als Innenabstand. Andere Clients ignorieren diese Tabelle. In Outlook bricht ein Menü, das breiter als seine Spalte ist, innerhalb seiner Zellen um statt zwischen den Einträgen.

## Table

Eine Datentabelle mit optionaler Formatierung der Kopfzeile.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `rows` | `TableRow[]` | Tabellenzeilen |
| `hasHeaderRow` | `boolean` | Erste Zeile als Kopfzeile formatieren |
| `headerBackgroundColor` | `string` (optional) | Hintergrund der Kopfzeile |
| `borderColor` | `string` | Rahmenfarbe |
| `borderWidth` | `number` | Rahmenbreite in px |
| `cellPadding` | `number` | Zellenabstand in px |
| `fontSize` | `number` | Schriftgröße in px |
| `fontFamily` | `string` | Überschreibung der Schriftfamilie |
| `color` | `string` | Textfarbe |
| `textAlign` | `'left' \| 'center' \| 'right'` | Textausrichtung der Zelle |

```ts
interface TableRow {
  id: string;
  cells: TableCell[];
}

interface TableCell {
  id: string;
  content: string;
  colSpan?: number; // Ganzzahl 2–1000; fehlt er, gilt 1
}
```

Der `content` einer Zelle ist Inline-HTML: Text mit `<strong>`, `<em>`, `<u>`, `<s>`, `<sub>`, `<sup>`, `<mark>`, `<a href>`, formatierten `<span>`s, Merge-Tag-Spans und `<br>` für einen Zeilenumbruch. Er enthält keine `<p>`, Listen oder Überschriften. Maskieren Sie `&`, `<` und `>` im Text: Eine Zelle mit `a & b` wird als `a &amp; b` gespeichert. Zellen, die vor 1.0 gespeichert wurden, enthielten reinen Text und werden beim Laden maskiert ([Template-Versionen](/de/api/template-versions#version-history)). Ein Merge-Tag- oder Logik-Tag-Wert in einer Zelle, der `<` oder `>` enthält, erreicht das gerenderte HTML maskiert (`&lt;`, `&gt;`), wie in 0.x, sodass eine Template-Engine beim Versand die maskierte Form sieht; ein Wert ohne diese Zeichen geht unverändert hinaus.

Im Editor bearbeiten Sie eine Zelle per Klick mit den Inline-Steuerelementen der Absatz-Werkzeugleiste. Enter fügt einen Zeilenumbruch ein, Tab und Umschalt+Tab wechseln zur nächsten und vorherigen Zelle, Escape beendet die Bearbeitung.

### Spaltenspannen {#column-spans}

Eine Zelle mit `colSpan` erstreckt sich über so viele Spalten und wird als `colspan` an ihrem `<td>` oder `<th>` gerendert. Die überdeckten Zellen fehlen in der Zeile, wie in HTML. Die Spannen einer Zeile ergeben zusammen ihre Breite, und die breiteste Zeile ist die Spaltenanzahl der Tabelle, die `tableColumnCount(block)` aus `@templatical/types` zurückgibt. Eine schmalere Zeile wird wie gespeichert gerendert und endet vor dem rechten Rand der Tabelle; `structure.table-row-span-mismatch` meldet sie als Warnung. Ein ganzzahliger `colSpan` über 1000 gilt als 1000, jeder andere Wert, der keine Ganzzahl von mindestens 2 ist, als 1. Zellen erstrecken sich nur über Spalten, nicht über Zeilen.

```json
{
  "id": "r3",
  "cells": [
    { "id": "c7", "content": "<strong>Total</strong>", "colSpan": 2 },
    { "id": "c8", "content": "$18" }
  ]
}
```

Im Editor verbindet **Mit nächster Zelle verbinden** in der Zellen-Werkzeugleiste eine Zelle mit der folgenden in ihrer Zeile: Die Zelle erstreckt sich über beide, und die beiden Inhalte stehen in getrennten Zeilen. Verbinden ist nicht verfügbar, wenn sich die beiden Zellen zusammen über mehr als 1000 Spalten erstrecken würden (`MAX_TABLE_COL_SPAN`). **Zelle teilen** gibt die Spalten einer Zelle zurück: Eine Zelle mit `colSpan` N wird zu N Zellen, ihr Inhalt in der ersten, danach N − 1 leere Zellen. Entfernen Sie im Eigenschaftenbereich die letzte Spalte, wird eine Zelle, die in sie hineinreicht, schmaler. Alle Sprachen einer [lokalisierten Vorlage](/de/guide/localized-templates) teilen die Spannen: Verbinden und Teilen funktionieren in jeder Sprachansicht, die zum Bearbeiten aktiviert ist (eine als **Nicht aktiviert** markierte Version, die nicht die Standardsprache ist und in `localization.locales` fehlt, ist schreibgeschützt und lehnt beides ab), und beim Verbinden werden die Texte jeder Sprache zusammengeführt, sodass keine Übersetzung der folgenden Zelle verloren geht. Der verbundene Text ist veraltet, wenn der Text einer der beiden Zellen veraltet war. Andernfalls gilt, wenn eine der beiden Zellen noch ihren unübersetzten, nicht leeren Standardtext zeigte: Der verbundene Text ist veraltet, wenn er vom verbundenen Standardtext abweicht, und unübersetzt, wenn er ihm gleicht. Ohne Editor gibt `changeTableSpan(block, rowId, cellId, "merge", defaultLocale)` (oder `"split"`) aus `@templatical/types` den geänderten Block zurück und lässt `block` unverändert; es gibt `null` zurück, wenn die Änderung nicht möglich ist (keine folgende Zelle, eine Zelle ohne Spanne zum Teilen oder mehr als 1000 Spalten). Oder rufen Sie `editor.changeTableSpan(blockId, rowId, cellId, change)` an `useEditor` aus `@templatical/core` auf.

Beim MJML-Import bleibt das `colspan` einer Zelle erhalten. Ein `rowspan` ungleich 1 geht verloren, und der Importbericht markiert die Tabelle als `approximated`.

## Video

Videoblöcke verwenden ein verlinktes Vorschaubild statt eingebettetem `<video>`; siehe [caniemail](https://www.caniemail.com/features/html-video/).

Zeigt ein Video-Thumbnail an, das zur Video-URL verlinkt.

::: tip Hinweis zu E-Mail-Clients
E-Mail-Clients unterstützen keine eingebettete Videowiedergabe. Der Renderer gibt ein klickbares Thumbnail-Bild aus, das zur Video-URL verlinkt. Stellen Sie immer eine gute `thumbnailUrl` bereit -- das ist das Einzige, was Empfänger in ihrem Posteingang sehen.
:::

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `url` | `string` | Video-URL (YouTube, Vimeo usw.) |
| `thumbnailUrl` | `string` | URL des Thumbnail-Bildes |
| `alt` | `string` | Alternativtext für das Thumbnail |
| `width` | `number \| 'full'` | Anzeigebreite in px oder `'full'` für 100%. Siehe [Breite auf Smartphones](/de/guide/images#width-on-phones) |
| `height` | `number` | Anzeigehöhe in px. Ohne Angabe wird sie aus der Breite abgeleitet und das Seitenverhältnis bleibt erhalten |
| `align` | `'left' \| 'center' \| 'right'` | Horizontale Ausrichtung |
| `openInNewTab` | `boolean` | Verhalten des Linkziels |
| `placeholderUrl` | `string` | Nur im Editor sichtbarer Platzhalter |

## Countdown

Ein laufender Countdown bis zu einem Stichtag, gerendert als animiertes GIF.

Konfigurieren Sie `init({ countdown: { imageUrl } })`, damit der Block eingefügt und sein Bild gerendert werden kann. Headless-Aufrufe verwenden `blockRenderers.countdown` mit `renderCountdownImage`. Das SDK liefert keinen GIF-Server mit; ohne Bild-URL entsteht der Marker `templatical:unrenderable-block`. Siehe [Countdown-Einrichtung](/de/guide/countdown) und [Blöcke ohne Renderer](/de/backend/render#blocke-ohne-renderer).

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `targetDate` | `string` | Ortszeit im Format `YYYY-MM-DDTHH:mm`, gelesen in `timezone` |
| `timezone` | `string` | IANA-Zeitzone, in der das Ziel interpretiert wird |
| `showDays` / `showHours` / `showMinutes` / `showSeconds` | `boolean` | Welche Einheiten angezeigt werden |
| `labelDays` / `labelHours` / `labelMinutes` / `labelSeconds` | `string` | Beschriftung unter jeder Einheit |
| `separator` | `':' \| '-' \| ' '` | Zeichen zwischen den Einheiten |
| `digitFontSize` | `number` | Zifferngröße in px |
| `digitColor` | `string` | Ziffernfarbe |
| `labelFontSize` | `number` | Beschriftungsgröße in px |
| `labelColor` | `string` | Beschriftungsfarbe |
| `digitBackgroundColor` | `string` | Hintergrund hinter den Ziffern, vom Countdown-Bild gezeichnet (`styles.backgroundColor` ist die Zelle des Blocks) |
| `fontFamily` | `string` (optional) | Überschreibung der Schriftfamilie |
| `expiredMessage` | `string` | Wird angezeigt, sobald das Ziel verstrichen ist |
| `expiredImageUrl` | `string` | Bild statt Timer nach Ablauf |
| `hideOnExpiry` | `boolean` | Block nach Ablauf vollständig ausblenden |

## Section

Ein Layout-Container, der eine oder mehrere Spalten enthält. Siehe [Sektionen und Spalten](/de/guide/sections-and-columns) für alle Details.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `columns` | `ColumnLayout` | Spaltenlayout-Preset: `"1"`, `"2"`, `"3"`, `"4"`, `"1-2"`, `"2-1"`, `"1-3"`, `"3-1"`, `"1-2-1"`. Breiten und Spaltenzahlen stehen unter [Sektionen und Spalten](/de/guide/sections-and-columns). |
| `children` | `Block[][]` | Array von Block-Arrays, eines pro Spalte |
| `stackOnMobile` | `boolean` | Weglassen oder `true`: Spalten stapeln auf Mobilgeräten (MJML-Standard). `false`: nebeneinander (`mj-group`) |
| `borderRadius` | `BorderRadiusValue` | Eckenradius in px oder einer pro Ecke (optional; weglassen oder `0` für keine Abrundung) |
| `border` | `BorderValue` | `{ top, right, bottom, left }`, jeweils `{ width, style, color }`, um die Sektion gezeichnet (optional; weglassen für keinen Rahmen) |
| `backgroundImage` | `BackgroundImage` | Optionales Bild hinter der Sektion — `{ url, size, position: { x, y }, repeat }` — gerendert als `background-url` mit Größe, Position und Wiederholung an der `mj-section`. `size` ist `"cover"`, `"contain"` oder `"auto"`; `x` ist `"left"`, `"center"` oder `"right"`; `y` ist `"top"`, `"center"` oder `"bottom"`. `styles.backgroundColor` dient als Fallback. `naturalWidth` / `naturalHeight` (optional) sind die eigene Größe der Bilddatei in px; ein Hero übernimmt damit deren Form. |
| `hero` | `SectionHero` | Optional. Stellt eine einspaltige Sektion mit Hintergrundbild als `mj-hero` dar, bei dem das Bild die Box hinter dem Inhalt füllt: `{ height, verticalAlign }`. `height` ist `"image"` (die Box ist so hoch wie das über ihre Desktop-Breite gezeichnete Bild, aus `backgroundImage.naturalWidth` / `naturalHeight`) oder eine feste Höhe in px, Innenabstand eingeschlossen; `verticalAlign` ist `"top"`, `"center"` oder `"bottom"`. Das Bild füllt die Box immer (`size` und `repeat` gelten nicht), und es wird kein `border` gezeichnet. Mit mehr als einer Spalte, ohne Bild oder bei `"image"` ohne Größe wird die Sektion als normale Sektion dargestellt, und die Warnung `structure.hero-not-applied` nennt den Grund. |
| `wrapper` | `SectionWrapper` | Optionaler äußerer Rahmen — `{ backgroundColor?, padding?, borderRadius?, backgroundImage?, fullWidth? }` — gerendert als `mj-wrapper`-Band um die Sektion. `fullWidth: true` reicht über das Fenster des Empfängers (`full-width` an `mj-wrapper`), während die Sektion bei `settings.width` bleibt; ein Eckenradius gilt nicht, solange es an ist. Weglassen oder `false` hält das Band auf der E-Mail-Breite. Eine vom Host vorgegebene Karte um die Autorensektionen ist ein [Layout](/de/guide/layout)-Overlay. |

### Spalten in Clients ohne Style-Unterstützung

In E-Mail-Clients, die `<style>` entfernen, zeigt eine mehrspaltige Sektion, die auf Smartphones stapelt, ihre Spalten auf einem breiten Bildschirm weiterhin nebeneinander und stapelt sie auf einem schmalen Bildschirm in ihren Desktop-Breiten. Sie müssen nichts konfigurieren.

[caniemail](https://www.caniemail.com/features/html-style/) nennt diese Clients ohne Unterstützung für `<style>`:

- Gmail mit einem Nicht-Google-Konto (iOS- und Android-Apps)
- das mobile Webmail von Gmail
- GMX- und WEB.DE-Webmail, SFR und LaPoste

Jede solche Spalte erhält `css-class="tpl-col-<px>"`, ihre nach unten auf ganze Pixel gerundete Desktop-Breite, als eingebettetes `max-width`. Eine Regel im beibehaltenen `<style>` setzt `.tpl-col-<px>, … { max-width: 100% !important; }` innerhalb von `@media only screen and (max-width:479px)` und hebt die Obergrenze nur auf schmalen Bildschirmen auf. Auf dem Desktop bleibt die Obergrenze bestehen, sodass Clients, die `<style>` lesen, aber Media-Queries ignorieren, etwa Outlook im Web, die Spalten nebeneinander anzeigen. In Clients mit Media-Query-Unterstützung kann die Obergrenze pro Spalte weniger als ein Pixel Platz freilassen. Outlook unter Windows verwendet die bedingten Tabellen von MJML. Die Breiten sind nach unten gerundet, sodass die Obergrenzen zusammen nie mehr als die Sektion ergeben.

Eine einspaltige Sektion und eine Sektion mit `stackOnMobile: false` (ein `mj-group`, dessen Spalten bereits Inline-Breiten tragen) erhalten keine Klasse.

::: tip Hinweis zu E-Mail-Clients: Rahmen und Ecken in Outlook
- Outlook unter Windows ignoriert `border-radius`, auch die Form mit vier Werten (pro Ecke).
- Gestrichelte und gepunktete Rahmen werden kompiliert, die Rendering-Engine von Outlook zeichnet sie aber oft durchgezogen.
- Ein Bildrahmen wird am `<img>` gezeichnet, und Outlook lässt ihn oft weg. Rahmen von Sektionen und Schaltflächen sitzen am `<td>`, dem beständigen Ort für einen Rahmen.
:::

::: tip Hinweis zu E-Mail-Clients: Hintergrundbilder
- Legen Sie zusätzlich eine Hintergrundfarbe fest. Sie erscheint, solange das Bild lädt, wenn Bilder deaktiviert sind, und in Clients ohne Unterstützung für Hintergrundbilder.
- Ein Merge-Tag funktioniert als URL (zum Beispiel <code v-pre>{{ hero_url }}</code>). Die Arbeitsfläche zeigt dafür die Fallback-Farbe, da noch kein Bild geladen werden kann. Anführungszeichen im Tag werden URL-kodiert; vermeiden Sie daher Argumente in Anführungszeichen (<code v-pre>{{ hero | default: 'x.jpg' }}</code>).
- Outlook unter Windows zeichnet das Bild mit VML; ein Bild in Originalgröße (`auto`) wird dort von oben mittig aus gekachelt, unabhängig von `position` und `repeat`.
- In Outlook unter Windows überdeckt die Hintergrundfarbe eines Wrappers das Hintergrundbild der Sektion, und ein Bild auf Wrapper und Sektion zugleich zerstört das Layout. Der `structure`-Linter warnt vor beidem.
:::

::: tip Hinweis zu E-Mail-Clients: Heros
- Ein Hero wird immer mit fester Höhe gerendert: Das klassische Outlook unter Windows ignoriert die fluide Höhe von MJML und würde die Box auf ihren Inhalt schrumpfen. **Wie Bild** setzt diese Höhe auf die eigene Höhe des Bilds über die Breite der Box. Auf einem Smartphone behält die Box daher ihre Desktop-Höhe, und das Bild wird seitlich beschnitten, um sie zu füllen.
- Outlook unter Windows zeichnet das Bild mit VML ab der Oberkante der Box, in der Breite der Box und in der eigenen Höhe des Bilds bei dieser Breite, auf die Box zugeschnitten. Ist die Box niedriger als das Bild, zeigt sie den oberen Teil des Bilds, unabhängig von `position`.
- Eine Merge-Tag-URL funktioniert mit einer festen Höhe. **Wie Bild** braucht die Größe des Bilds, die ein Merge-Tag erst beim Versand liefert. Ohne die Größe streckt Outlook unter Windows das Bild auf die Höhe der Box.
:::

## Custom

Ein benutzerdefinierter Blocktyp, der durch Felddefinitionen und ein Liquid-Template angetrieben wird. Siehe [Benutzerdefinierte Blöcke](/de/guide/custom-blocks) für alle Details.

| Eigenschaft | Typ | Beschreibung |
|----------|------|-------------|
| `customType` | `string` | Eindeutige Kennung für den benutzerdefinierten Blocktyp |
| `fieldValues` | `Record<string, unknown>` | Aktuelle Werte für definierte Felder |
| `renderedHtml` | `string` | Zwischengespeichertes gerendertes Ergebnis |
| `renderedStylesheet` | `string` | Das `stylesheet` der Definition, zusammen mit `renderedHtml` hineinkopiert |
| `dataSourceFetched` | `boolean` | Ob die Datenquelle abgerufen wurde |
