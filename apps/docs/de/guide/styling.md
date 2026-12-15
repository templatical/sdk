---
title: Styling
description: Block-Stile, Abstände, Sichtbarkeit, mobile Einstellungen und Einstellungen auf Template-Ebene in Templatical.
---

# Styling

Jeder Block in Templatical trägt eine Eigenschaft `styles` für Layout und Erscheinungsbild sowie `visibility` und `mobile` für viewport-spezifische Kontrolle.

## BlockStyles

Die Schnittstelle `BlockStyles` steuert Padding und Hintergrund.

```ts
interface BlockStyles {
  padding: SpacingValue;
  backgroundColor?: string;
}
```

```ts
import { createParagraphBlock } from '@templatical/types';

const block = createParagraphBlock({
  content: '<p>Styled text</p>',
});

block.styles = {
  padding: { top: 16, right: 24, bottom: 16, left: 24 },
  backgroundColor: '#f0f9ff',
};
```

## SpacingValue

Padding verwendet den Typ `SpacingValue` mit vier Richtungswerten in Pixeln.

```ts
interface SpacingValue {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
```

Alle vier Eigenschaften sind erforderlich. Verwenden Sie `0` für Seiten, die keinen Abstand benötigen:

```ts
block.styles = {
  padding: { top: 0, right: 16, bottom: 0, left: 16 },
};
```

## Absatzabstand

Ein Paragraph-Block mit mehr als einem `<p>` setzt die Abstände dazwischen über `paragraphSpacing` in px. Lassen Sie das Feld weg, um den Standardwert `8` zu verwenden; `0` setzt die Absätze ohne Abstand aneinander.

```ts
const block = createParagraphBlock({
  content: '<p>First.</p><p>Second.</p>',
  paragraphSpacing: 16,
});
```

Die Arbeitsfläche und die exportierte E-Mail wenden diesen Wert identisch an – der Abstand, den Sie im Editor sehen, ist der Abstand, der versendet wird. Betroffen ist nur der Raum *zwischen* Absätzen innerhalb eines Blocks; der Raum um den Block herum ist `styles.padding`, und ein Block mit einem einzelnen Absatz hat gar keinen inneren Abstand.

Listenabstände sind nicht konfigurierbar: MJML setzt für `ul`/`ol`/`li` nichts zurück, daher dienen diese Werte dazu, die Standardwerte der E-Mail-Clients festzunageln, und nicht dazu, gestaltet zu werden.

## Block-Sichtbarkeit

Die Eigenschaft `visibility` auf jedem Block steuert, ob er bei jedem Breakpoint gerendert wird.

```ts
interface BlockVisibility {
  desktop: boolean;
  mobile: boolean;
}
```

Beide sind standardmäßig `true`. Setzen Sie einen Breakpoint auf `false`, um den Block bei dieser Größe auszublenden:

```ts
// Nur auf dem Desktop anzeigen
block.visibility = {
  desktop: true,
  mobile: false,
};
```

Dies ist nützlich, um unterschiedliche Inhalte bei unterschiedlichen Bildschirmgrößen anzuzeigen -- zum Beispiel eine detaillierte Tabelle auf dem Desktop und eine vereinfachte Liste auf dem Mobilgerät.

## Mobile Einstellungen {#mobile-overrides}

`block.mobile` ersetzt Innenabstand, Schriftgröße oder Ausrichtung eines Blocks auf Bildschirmen bis `MOBILE_BREAKPOINT_PX` (480px) Breite. Auf dem Desktop gelten die eigenen Werte des Blocks, und ein ausgelassenes Feld behält sie auch auf Smartphones.

```ts
interface MobileOverrides {
  padding?: SpacingValue; // ersetzt styles.padding
  fontSize?: number; // px, jeder Text im Block
  textAlign?: "left" | "center" | "right"; // ersetzt textAlign oder align
}
```

```ts
import { createTitleBlock } from "@templatical/types";

// Eine Überschrift, die auf Smartphones kleiner, enger und zentriert ist
const heading = createTitleBlock({
  content: "<p>Frühjahrsangebot</p>",
  mobile: {
    fontSize: 26,
    padding: { top: 8, right: 16, bottom: 8, left: 16 },
    textAlign: "center",
  },
});
```

Welcher Blocktyp welches Feld annimmt, steht in `MOBILE_OVERRIDE_FIELDS` aus `@templatical/types`:

| Feld | Blocktypen |
|---|---|
| `padding` | title, paragraph, button, menu, table, image, social, video, section, divider, html, countdown, custom |
| `fontSize` | title, paragraph, button, menu, table |
| `textAlign` | title, paragraph, button, menu, table, image, social, video |

- **Die Schriftgröße gilt für jeden Text.** Bei einer Überschrift oder einem Absatz ersetzt sie auch Größen, die im Rich Text gesetzt sind; ein Absatz mit gemischten Größen erscheint auf Smartphones vollständig in der mobilen Größe.
- **Ein Wert für alle Sprachen.** `mobile` gilt für alle Sprachen eines Templates; eine Sprachebene kann es nicht überschreiben (`invalid_operation` aus der Operations-Engine, ein Fehler von `template-tools validate`).
- **Im Editor.** Steht der Ansichtsschalter im Header auf Mobil, bearbeiten die Steuerelemente für Innenabstand, Schriftgröße und Ausrichtung `mobile`. Ausnahme ist eine Sektion im Hero-Modus: Ihr Innenabstand-Steuerelement bearbeitet weiter den Desktop-Innenabstand, weil dieser die Größe des Heros bestimmt. Ein Feld mit einem mobilen Wert, der greift, zeigt eine Mobil-Markierung und eine Schaltfläche zum Zurücksetzen; der gespeicherte mobile Innenabstand einer Sektion im Hero-Modus wird ignoriert, daher zeigt ihre Innenabstand-Zeile keines von beiden. Schriftgröße von Überschrift und Absatz sowie die Ausrichtung des Absatzes haben dort eigene Felder nur für Smartphones, weil diese Blöcke kein einzelnes Desktop-Steuerelement dafür haben. Wird ein Steuerelement wieder auf den Desktop-Wert gesetzt, wird sein mobiler Wert entfernt. Die Felder nur für Smartphones behalten die Eingabe, auch einen Wert, der der Desktop-Größe oder -Ausrichtung entspricht: Entfernen Sie ihn mit der Schaltfläche zum Zurücksetzen.
- **Was ignoriert wird.** Ein Feld, das der Blocktyp nicht annimmt, ein unbrauchbarer Wert (ein `fontSize`, das keine endliche Zahl über 0 ist, ein `textAlign` außer `left`, `center` oder `right`, ein `padding` ohne vier endliche Zahlen), der Innenabstand einer Sektion im Hero-Modus und jede Einstellung eines auf Mobilgeräten ausgeblendeten Blocks. Der Renderer lässt sie aus, und der `structure`-Linter meldet sie als [`structure.mobile-override-ignored`](/de/quality/structure/rule-catalog#mobile-overrides), eine Warnung pro Block, die die Felder mit dem ersten gefundenen Grund nennt (beheben Sie diese und prüfen Sie erneut, um den Rest zu sehen). Einen auf Mobilgeräten ausgeblendeten Block meldet er nicht.
- **Wo es nicht greift.** Der Renderer schreibt die Einstellungen als `@media`-Regeln mit `!important`. Ein Client, der `@media` ignoriert (Outlook unter Windows) oder `<style>` entfernt (Gmail mit einem Nicht-Google-Konto), zeigt die Desktop-Werte. Ein mobiler Innenabstand ändert nicht, ob ein Bild die Spalte auf dem Smartphone füllt: Das bestimmt der Desktop-Innenabstand.

### Prüfen

Rendern Sie das Template mit `renderToMjml`, kompilieren Sie es und öffnen Sie das HTML in einem 375px breiten Browserfenster: Jeder Block, der ein Element rendert und mindestens eine Einstellung hat, die greift (siehe oben, was ignoriert wird), trägt eine `tpl-m-*`-Klasse, und seine Werte gelten bis 480px, darüber nicht. Ein Countdown ohne Bild-URL und ein leerer Custom-Block rendern kein Element und tragen daher keine. `template-tools validate` meldet einen Wert, den das Schema ablehnt (ein `fontSize` von 0 oder weniger, ein `textAlign` außer `left`, `center` oder `right`, ein `padding` ohne eine Seite), als Schemafehler und die übrigen ignorierten Einstellungen als Warnungen `structure.mobile-override-ignored`.

## Einstellungen auf Template-Ebene

Neben einzelnen Blockstilen hat das Template selbst globale Einstellungen, die das Gesamtlayout beeinflussen.

| Einstellung | Typ | Beschreibung |
|---------|------|-------------|
| `width` | `number` | Template-Inhaltsbreite in px (typischerweise 600) |
| `backgroundColor` | `string` | Äußere Hintergrundfarbe hinter dem Template |
| `textColor` | `string` | Standard-Textfarbe, die jeder Textblock (Title, Paragraph, Menu, Table) erbt, sofern der Block keine eigene Farbe oder Inline-Textfarbe setzt. Standard: `#1a1a1a`. |
| `linkColor` | `string` | Dokumentweite Linkfarbe für jeden Link (Rich-Text und Menu). Optional – wenn nicht gesetzt, erben Links die umgebende Textfarbe. Eine block- oder elementspezifische Farbe überschreibt weiterhin. |
| `linkUnderline` | `boolean` | Ob Body-Links (Rich-Text) unterstrichen werden. Standard: `true`. Buttons und Menu-Elemente behalten ihre eigene text-decoration. |
| `fontFamily` | `string` | Standard-Schriftfamilie für alle Blöcke |
| `locale` | `string` | BCP-47-Inhaltssprache (`<html lang>`). Bei einem leeren Template Standard `en` |
| `direction` | `'ltr' \| 'rtl'` | Schreibrichtung. Ungesetzt folgt der Inhaltssprache |
| `preheaderText` | `string` | Vorschauzeile im Posteingang |

Diese werden über die `init()`-Konfiguration des Editors oder durch direkte Änderung des Template-JSON konfiguriert:

```ts
import { init } from '@templatical/editor';

const editor = await init({
  container: '#editor',
  content: {
    settings: {
      width: 640,
      backgroundColor: '#f8fafc',
      textColor: '#1a1a1a',
      linkUnderline: true,
      locale: 'en',
      fontFamily: 'Inter, system-ui, sans-serif',
    },
    blocks: [],
  },
});
```

Einzelne Blöcke können die `fontFamily` auf Template-Ebene überschreiben, indem sie ihre eigene `fontFamily`-Eigenschaft setzen. Wenn ein Block keine Schriftfamilie angibt, erbt er von den Template-Einstellungen.

Die Textfarbe funktioniert genauso: Textblöcke (Title, Paragraph, Menu, Table) erben `textColor` aus den Template-Einstellungen, und jeder Block, der seine eigene Farbe setzt, überschreibt sie. Passen Sie den Dokument-Standard über `init({ templateDefaults: { textColor } })` an.

Links folgen derselben Kaskade: Setzen Sie eine Dokument-`linkColor`, um allen Links (Rich-Text und Menu) eine Farbe zu geben, oder lassen Sie sie ungesetzt, damit Links die umgebende Textfarbe erben. `linkUnderline` (standardmäßig aktiv) unterstreicht Body-Links – Buttons und Menu-Elemente behalten ihre eigene text-decoration. Eine block- oder elementspezifische Farbe (z. B. die Farbe eines Menu-Elements) überschreibt weiterhin die Dokument-Linkfarbe. Einzelne Rich-Text-Links können im Link-Dialog auch eine eigene Farbe erhalten, die die Dokument-Linkfarbe überschreibt – und da die Farbe am Link selbst sitzt, passt die Unterstreichung dazu.
