---
llms: false
pageClass: help-page
editLink: false
lastUpdated: false
search: false
description: So beheben Sie Probleme mit Bildern, Überschriften, Text und Schaltflächen, damit alle Ihre E-Mail lesen können.
---

# Lesbarkeit und Barrierefreiheit

Diese Seite erklärt, wie Sie Probleme mit Bildern, Überschriften, Linktexten, Text und Schaltflächen beheben, damit alle Ihre E-Mail lesen können. Manche Menschen sehen schlecht, manche lassen sich die E-Mail von einem Screenreader vorlesen. Viele lesen sie auf dem Smartphone in der Sonne oder ohne Bilder. Diese Korrekturen helfen ihnen allen.

Wenn ein Problem die Schaltfläche **Zum Block springen** hat, beginnen Sie dort. Sie wählt den richtigen Block aus und öffnet rechts seine Einstellungen.

## Bilder

### Fehlende Bildbeschreibung {#a11y-img-missing-alt}

> *Bild ohne Alt-Text.*

**Was es bedeutet.** Das Bild hat keine Beschreibung, auch Alternativtext genannt. Solange das Bild erscheint, sieht man diesen Text nicht.

**Warum es wichtig ist.** Viele E-Mail-Programme blenden Bilder zunächst aus und zeigen stattdessen die Beschreibung. Screenreader lesen sie vor. Ohne Beschreibung bleibt in beiden Fällen nichts.

**So beheben Sie es**

- Schreiben Sie in **Alternativtext**, was das Bild vermittelt, zum Beispiel „Zwei Menschen wandern über den Wolken“.
- Ist das Bild nur Verzierung, etwa eine Wellenlinie, schalten Sie **Dekoratives Bild** ein.

**Mehr dazu:** [Gute Bildbeschreibungen, vom W3C](https://www.w3.org/WAI/tutorials/images/) (Englisch)

### Dateiname als Bildbeschreibung {#a11y-img-alt-is-filename}

> *Alt-Text sieht wie ein Dateiname aus ("IMG_1234.jpg").*

**Was es bedeutet.** Als Beschreibung steht dort der Name der Datei. Das passiert oft beim Hochladen.

**Warum es wichtig ist.** Ein Screenreader liest dann „I M G 1 2 3 4 Punkt J P G“ vor. Wer Bilder ausgeschaltet hat, sieht dasselbe.

**So beheben Sie es.** Ersetzen Sie den Text in **Alternativtext** durch eine kurze Beschreibung des Bildes.

### Lange Bildbeschreibung {#a11y-img-alt-too-long}

> *Alt-Text ist 180 Zeichen lang.*

**Was es bedeutet.** Die Beschreibung ist länger als der Grenzwert, den das Problem nennt.

**Warum es wichtig ist.** Screenreader lesen sie in einem Stück vor. Man kann darin nicht vor- oder zurückspringen.

**So beheben Sie es.** Kürzen Sie den **Alternativtext** auf einen Satz. Sind die Einzelheiten wichtig, schreiben Sie sie als normalen Text in die E-Mail. Dort können alle sie lesen.

### Beschreibung an einem dekorativen Bild {#a11y-img-decorative-needs-empty-alt}

> *Dekoratives Bild hat Alt-Text.*

**Was es bedeutet.** Das Bild ist als Verzierung markiert, hat aber auch eine Beschreibung. Das widerspricht sich.

**So beheben Sie es**

- Ist das Bild nur Verzierung, wählen Sie **Beheben**. Das entfernt die Beschreibung.
- Sagt das Bild etwas aus, schalten Sie **Dekoratives Bild** aus und behalten Sie die Beschreibung.

### Verlinktes Bild ohne Angabe des Ziels {#a11y-img-linked-no-context}

> *Der Alternativtext dieses verlinkten Bildes sagt nicht, wohin der Link führt.*

**Was es bedeutet.** Das Bild ist ein Link. Die Beschreibung nennt, was zu sehen ist, aber nicht, was sich öffnet.

**Warum es wichtig ist.** Wer das Bild nicht sieht, hat nur die Beschreibung. „Rote Schuhe“ verrät nicht, ob sich ein Shop, ein Artikel oder ein größeres Foto öffnet.

**So beheben Sie es.** Schreiben Sie in **Alternativtext**, was passiert, zum Beispiel „Rote Schuhe kaufen“ statt „Rote Schuhe“.

### Social-Media-Symbol ohne Beschreibung {#a11y-social-icon-missing-alt}

> *Symbol 2 hat keinen Alternativtext, deshalb können Screenreader nicht sagen, wohin es führt.*

**Was es bedeutet.** Eines Ihrer eigenen Symbole hat keine Beschreibung.

**Warum es wichtig ist.** Der Link besteht nur aus dem Symbol. Ohne Beschreibung kann ein Screenreader nicht sagen, wohin er führt.

**So beheben Sie es.** Suchen Sie das Symbol in den Einstellungen des Blocks. Das Problem nennt seine Nummer, vom ersten an gezählt. Geben Sie in **Alternativtext** einen Namen ein, etwa „Unser Podcast“.

## Überschriften

### Leere Überschrift {#a11y-heading-empty}

> *Überschrift ist leer.*

**Was es bedeutet.** In der E-Mail steht ein Titel-Block ohne Text.

**Warum es wichtig ist.** Er hinterlässt eine Lücke, und ein Screenreader kündigt eine Überschrift an, auf die nichts folgt.

**So beheben Sie es.** Schreiben Sie eine Überschrift oder löschen Sie den Block.

### Übersprungene Überschriftenebene {#a11y-heading-skip-level}

> *Diese Überschrift springt von Überschrift 1 auf Überschrift 3.*

**Was es bedeutet.** Eine Überschrift ist mehr als eine Stufe kleiner als die vorige, zum Beispiel Überschrift 3 direkt nach Überschrift 1.

**Warum es wichtig ist.** Screenreader nutzen die Ebenen wie ein Inhaltsverzeichnis. Fehlt eine Ebene, klingt es, als fehle ein Teil.

**So beheben Sie es.** Wählen Sie unter **Überschriftenebene** die nächste Stufe. Auf Überschrift 1 folgt Überschrift 2.

### Mehrere Hauptüberschriften {#a11y-heading-multiple-h1}

> *Die E-Mail hat mehr als eine Hauptüberschrift (Überschrift 1).*

**Was es bedeutet.** Überschrift 1 kommt mehr als einmal vor.

**Warum es wichtig ist.** Überschrift 1 ist der Titel der ganzen E-Mail. Gibt es zwei, erkennt ein Screenreader nicht, welche die richtige ist.

**So beheben Sie es.** Behalten Sie Überschrift 1 für die wichtigste Überschrift. Stellen Sie die **Überschriftenebene** der anderen auf Überschrift 2.

## Linktexte

### Link ohne Text {#a11y-link-empty}

> *Dieser Block enthält einen Link ohne Text.*

**Was es bedeutet.** Im Block steckt ein Link ohne Namen: Er hat keine Wörter und kein beschriebenes Bild. Oft ist er übrig geblieben, als Text gelöscht wurde, und man kann nirgends klicken.

**So beheben Sie es**

1. Klicken Sie in den Text und suchen Sie nach einem übrig gebliebenen Link, oft am Anfang oder Ende einer Zeile.
2. Schreiben Sie einen Text dafür, oder klicken Sie in der Werkzeugleiste auf das Link-Symbol und wählen Sie **Link entfernen**.
3. Finden Sie ihn nicht, löschen Sie die Zeile und schreiben Sie sie neu.

Enthält der Link stattdessen ein Bild, geben Sie dem Bild eine Beschreibung.

### Nichtssagender Linktext {#a11y-link-vague-text}

> *Link-Text „hier klicken“ ist unspezifisch.*

**Was es bedeutet.** Man klickt auf Wörter wie „hier klicken“ oder „mehr lesen“. Für sich allein sagen sie nicht, was sich öffnet.

**Warum es wichtig ist.** Viele überfliegen eine E-Mail und achten nur auf die Links. Screenreader können die Links als Liste vorlesen, ohne den Text drum herum. Eine Liste aus „hier klicken, hier klicken, hier klicken“ hilft niemandem.

**So beheben Sie es.** Ändern Sie die verlinkten Wörter so, dass sie das Ziel nennen.

| Statt | Besser |
|---|---|
| Für unsere Frühlingsangebote **hier klicken**. | Entdecken Sie **unsere Frühlingsangebote**. |
| Das Programm ist online. **Mehr lesen** | Lesen Sie **das ganze Konferenzprogramm** |

### Link ohne Ziel {#a11y-link-href-empty}

> *Ein Link in diesem Block führt ins Leere.*

**Was es bedeutet.** Der Text sieht aus wie ein Link, hat aber keine Adresse.

**Warum es wichtig ist.** Man klickt, und nichts passiert.

**So beheben Sie es.** Markieren Sie die verlinkten Wörter und klicken Sie in der Werkzeugleiste auf das Link-Symbol. Geben Sie die Adresse unter **URL** ein. Soll es kein Link sein, wählen Sie **Link entfernen**.

### Ungeschützter Link in einen neuen Tab {#a11y-link-target-blank-no-rel}

> *Einem Link, der einen neuen Tab öffnet, fehlt eine Sicherheitseinstellung (rel="noopener").*

**Was es bedeutet.** Einem Link, der einen neuen Tab öffnet, fehlt ein kleiner technischer Sicherheitsvermerk. Meist stammt er aus Text, der von woanders eingefügt wurde.

**So beheben Sie es.** Wählen Sie **Beheben**. Für Ihre Leserinnen und Leser ändert sich nichts.

### Link in einem anderen Link {#a11y-link-nested-anchor}

> *Zwei Links überschneiden sich, sodass man am falschen Ziel landen kann.*

**Was es bedeutet.** Zwei Links überschneiden sich. Das kommt meist von eingefügtem Text.

**Warum es wichtig ist.** E-Mail-Programme gehen unterschiedlich damit um. Man landet womöglich am falschen Ziel.

**So beheben Sie es.** Markieren Sie die verlinkten Wörter, klicken Sie in der Werkzeugleiste auf das Link-Symbol und wählen Sie **Link entfernen**. Setzen Sie danach einen einzigen Link neu.

## Text

### Langer Text in Großbuchstaben {#a11y-text-all-caps}

> *Langer Text in Großbuchstaben ist schwer zu lesen.*

**Was es bedeutet.** Ein längerer Text besteht nur aus Großbuchstaben.

**Warum es wichtig ist.** Solche Wörter sehen alle ähnlich aus und lesen sich langsamer. Auf viele wirkt es außerdem wie Schreien.

**So beheben Sie es.** Schreiben Sie normal und heben Sie Wichtiges fett hervor. Kurze Hinweise wie „NEU“ sind in Ordnung.

### Blocksatz {#a11y-text-justified}

> *Blocksatz hat ungleiche Abstände zwischen den Wörtern und ist deshalb schwer zu lesen.*

**Was es bedeutet.** Der Text ist so gestreckt, dass beide Ränder gerade sind.

**Warum es wichtig ist.** Die Abstände zwischen den Wörtern werden ungleich, vor allem auf dem Smartphone. Zeilen lassen sich dann schwer verfolgen, besonders bei Legasthenie oder Sehschwäche.

**So beheben Sie es.** Wählen Sie **Beheben** oder stellen Sie selbst **Linksbündig** ein.

### Schwacher Kontrast der Überschrift {#a11y-text-low-contrast}

> *Diese Überschrift ist schwer zu lesen, weil ihre Farbe dem Hintergrund zu ähnlich ist (Kontrast 1.92).*

**Was es bedeutet.** Die Farbe der Überschrift ist der Farbe dahinter zu ähnlich, etwa Hellgrau auf Weiß. Die Zahl zeigt, wie stark der Unterschied ist: 1 heißt gar keiner, 21 ist Schwarz auf Weiß.

**Warum es wichtig ist.** Menschen mit Sehschwäche können sie womöglich nicht lesen. Dasselbe gilt für alle, die in der Sonne auf ihr Smartphone schauen.

**So beheben Sie es**

1. Wählen Sie eine dunklere **Farbe**. Auf dunklem Hintergrund wählen Sie eine hellere.
2. Prüfen Sie, ob das Problem verschwindet. Die Prüfung erwartet mindestens 3 für Überschrift 1 und 2, weil sie meist groß sind, und 4,5 für kleinere Überschriften. Haben Sie eine Überschrift 1 oder 2 klein eingestellt, streben Sie ebenfalls 4,5 an.

Muss es Ihre Markenfarbe sein, ändern Sie den Hintergrund oder nehmen Sie eine größere Überschrift.

**Mehr dazu:** [Warum Kontrast wichtig ist, vom W3C](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum) (technisch, Englisch)

### Kleine Schrift {#a11y-text-too-small}

> *Text ist 11px groß.*

**Was es bedeutet.** Der Text ist kleiner als die Mindestgröße, die das Problem nennt.

**Warum es wichtig ist.** Auf dem Smartphone ist er schwer zu lesen. Manche E-Mail-Programme vergrößern kleine Schrift von sich aus, und das kann das Layout verschieben.

**So beheben Sie es.** Wählen Sie eine größere **Schriftgröße**.

## Schaltflächen

### Nichtssagende Schaltfläche {#a11y-button-vague-label}

> *Button-Beschriftung „Absenden“ ist unspezifisch.*

**Was es bedeutet.** Auf der Schaltfläche steht „Hier klicken“, „Absenden“, „OK“ oder Ähnliches.

**Warum es wichtig ist.** Die Schaltfläche ist meist das Wichtigste in einer E-Mail. Man sollte vor dem Klick wissen, was man bekommt.

**So beheben Sie es.** Nennen Sie in **Text** das Ergebnis: „Ticket buchen“, „Leitfaden herunterladen“, „Adresse bestätigen“.

### Kleine Schaltfläche {#a11y-button-touch-target}

> *Die Schaltfläche ist etwa 30px hoch, das ist klein für einen Finger.*

**Was es bedeutet.** Die Schaltfläche ist niedriger, als ein Finger es braucht.

**Warum es wichtig ist.** Auf dem Smartphone tippt man daneben oder trifft etwas anderes.

**So beheben Sie es.** Wählen Sie eine größere **Schriftgröße**, bis das Problem verschwindet. Wird der Text zu groß, löschen Sie die Schaltfläche und fügen Sie eine neue hinzu. Neue Schaltflächen haben meist genug Platz um den Text.

### Schwacher Kontrast der Schaltfläche {#a11y-button-low-contrast}

> *Der Text der Schaltfläche ist schwer zu lesen, weil seine Farbe der Schaltfläche zu ähnlich ist (Kontrast 2.10).*

**Was es bedeutet.** Der Text auf der Schaltfläche hat fast dieselbe Farbe wie die Schaltfläche.

**Warum es wichtig ist.** Man kann nicht lesen, was die Schaltfläche tut.

**So beheben Sie es.** Wählen Sie eine dunklere oder hellere **Textfarbe** oder ändern Sie den **Hintergrund**. Die meisten Schaltflächen brauchen einen Kontrast von mindestens 4,5, solche mit sehr großem Text mindestens 3.

**Mehr dazu:** [Warum Kontrast wichtig ist, vom W3C](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum) (technisch, Englisch)

## Vorschau im Posteingang

### Fehlender Preheader {#a11y-missing-preheader}

> *Der Preheader, der Vorschautext nach der Betreffzeile, ist leer.*

**Was es bedeutet.** Der Preheader ist der kurze Text, den die meisten Postfächer nach der Betreffzeile zeigen. Ihrer ist leer.

**Warum es wichtig ist.** Das Postfach nimmt dann die ersten Wörter, die es in der E-Mail findet. Oft ist das etwas wie „Im Browser ansehen“.

**So beheben Sie es.** Öffnen Sie den Tab **Einstellungen** und füllen Sie **Preheader-Text** aus. Ein kurzer Satz, der den Betreff ergänzt statt wiederholt, reicht. Finden Sie das Feld nicht, legt Ihr Unternehmen diesen Text vielleicht an anderer Stelle fest.
