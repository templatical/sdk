---
llms: false
pageClass: help-page
editLink: false
lastUpdated: false
search: false
description: So beheben Sie Probleme mit Abschnitten, Spalten, Hintergrundbildern, Farben, Tabellen und Einstellungen für Smartphones.
---

# Layout

Diese Seite erklärt, wie Sie Probleme mit Abschnitten und Spalten, Hintergründen, Farben, Tabellen und den Einstellungen für Smartphones beheben. In den Meldungen heißt ein Abschnitt auch „Sektion“.

Wenn ein Problem die Schaltfläche **Zum Block springen** hat, beginnen Sie dort. Sie wählt den richtigen Block aus und öffnet rechts seine Einstellungen.

Einige Probleme lassen sich im Editor nicht beheben. Sie sind entstanden, als die E-Mail erstellt oder aus einem anderen Programm übernommen wurde. Der Text sagt es dann dazu.

## Abschnitte und Spalten

### Leerer Abschnitt {#structure-empty-section}

> *Sektion enthält keine Blöcke.*

**Was es bedeutet.** Ein Abschnitt enthält nichts.

**Warum es wichtig ist.** In der E-Mail entsteht eine leere Lücke.

**So beheben Sie es.** Fügen Sie dem Abschnitt etwas hinzu, oder wählen Sie **Beheben**, um ihn zu entfernen. Während Sie an einer Übersetzung arbeiten, fehlt **Beheben** hier: Wechseln Sie in die Standardsprache, um den Abschnitt zu entfernen.

### Leere Spalte {#structure-empty-column}

> *Spalte 2 dieser Sektion ist leer.*

**Was es bedeutet.** Eine der Spalten in diesem Abschnitt enthält nichts.

**Warum es wichtig ist.** Am Computer wirkt der Inhalt verschoben. Auf dem Smartphone rutschen die Spalten untereinander, und es kann eine Lücke entstehen.

**So beheben Sie es.** Füllen Sie die Spalte, oder wählen Sie für den Abschnitt weniger **Spalten**.

### Abschnitt in einem anderen Abschnitt {#structure-nested-section}

> *Sektion ist in einer anderen Sektion verschachtelt. Sektionen können nicht verschachtelt werden; der Renderer wird sich falsch verhalten.*

**Was es bedeutet.** Ein Abschnitt steckt in der Spalte eines anderen Abschnitts. So lässt sich eine E-Mail nicht aufbauen.

**Warum es wichtig ist.** Der innere Abschnitt fehlt in der versendeten E-Mail.

**So beheben Sie es.** Ziehen Sie den inneren Abschnitt heraus, sodass er über oder unter dem anderen steht. Klappt das nicht, bauen Sie seinen Inhalt in einem neuen Abschnitt nach und löschen Sie den alten.

### Unpassende Spaltenzahl {#structure-section-column-mismatch}

> *Sektion verwendet Layout „2" (erwartet 2 Spalten), hat aber 3.*

**Was es bedeutet.** Für den Abschnitt ist eine andere Zahl von Spalten eingestellt, als er enthält. Durch normales Bearbeiten passiert das nicht. Meist kommt es von einem Import.

**So beheben Sie es.** Wählen Sie in den Einstellungen des Abschnitts eine andere Zahl von **Spalten** und danach die gewünschte. Bei weniger Spalten wandert der Inhalt der entfernten in die letzte Spalte. Prüfen Sie den Abschnitt deshalb danach. Bleibt das Problem, bauen Sie den Abschnitt neu und sagen Sie Ihrem technischen Team Bescheid.

### Nicht verwendete Spaltenbreiten {#structure-column-widths-ignored}

**Was es bedeutet.** Der Abschnitt hat eigene Spaltenbreiten, die sich nicht verwenden lassen: Es sind zu viele oder zu wenige, oder eine davon ist keine gültige Zahl. Die E-Mail nutzt stattdessen die normalen Breiten.

**So beheben Sie es.** Geben Sie unter **Spaltenbreiten** eine neue Breite ein. Der Editor setzt dann alle Breiten des Abschnitts. Um zu den normalen Breiten zurückzukehren, wählen Sie eine andere Zahl von **Spalten** und danach die gewünschte. Auch hier wandert bei weniger Spalten der Inhalt der entfernten in die letzte Spalte.

## Hintergründe und Hero-Abschnitte

### In Outlook verdecktes Hintergrundbild {#structure-wrapper-color-over-background-image}

> *Outlook unter Windows malt die Hintergrundfarbe des Wrappers über das Hintergrundbild dieser Sektion.*

**Was es bedeutet.** Der Abschnitt hat ein Hintergrundbild, und das breite Band um ihn herum, der Wrapper, hat eine Hintergrundfarbe.

**Warum es wichtig ist.** Outlook unter Windows malt die Farbe über das Bild, sodass es dort verschwindet. Andere E-Mail-Programme zeigen beides.

**So beheben Sie es.** Entfernen Sie die Hintergrundfarbe des Wrappers, oder legen Sie das Bild auf den Wrapper statt auf den Abschnitt.

### Zwei Hintergrundbilder übereinander {#structure-nested-background-image}

> *Diese Sektion und ihr Wrapper haben beide ein Hintergrundbild. Outlook unter Windows kann sie nicht übereinanderlegen und zerstört das Layout.*

**Was es bedeutet.** Der Abschnitt hat ein Hintergrundbild, und das breite Band um ihn herum, der Wrapper, ebenfalls.

**Warum es wichtig ist.** Outlook unter Windows kann keine zwei Bilder übereinander zeigen, und das Layout geht kaputt.

**So beheben Sie es.** Entfernen Sie eines der beiden Bilder.

### Hero als normaler Abschnitt {#structure-hero-not-applied}

**Was es bedeutet.** Dieser Abschnitt ist als Hero eingestellt: ein großes Bild mit Ihrem Inhalt darauf, so hoch wie das Bild oder wie von Ihnen festgelegt. Etwas dafür fehlt, deshalb erscheint ein normaler Abschnitt.

**So beheben Sie es.** Das Problem nennt, was fehlt:

- **Er hat mehr als eine Spalte.** Stellen Sie **Spalten** auf **1 Spalte**.
- **Er hat kein Hintergrundbild.** Fügen Sie unter **Hintergrund** eines hinzu.
- **Die Größe des Bildes ist nicht bekannt.** Stellen Sie **Höhe** auf **Fest** und geben Sie eine Höhe ein.

Brauchen Sie keinen Hero, stellen Sie **Höhe** auf **Wie Inhalt**. Diese Einstellung sehen Sie nur, solange der Abschnitt eine Spalte hat. Ein Abschnitt, der mehrere Spalten behalten soll, kann so bleiben: Die Empfänger sehen einen normalen Abschnitt, nur diese Meldung bleibt.

## Farben

### Nicht lesbare Farbe {#structure-color-invalid}

> *Farbfeld backgroundColor kann nicht gelesen werden.*

**Was es bedeutet.** Eine Farbe ist so geschrieben, dass sie nicht zu verstehen ist.

**Warum es wichtig ist.** E-Mail-Programme zeigen vielleicht eine andere Farbe oder gar keine.

**So beheben Sie es.** Wählen Sie die Farbe mit der Farbauswahl neu. Das Problem nennt die Einstellung, zu der sie gehört.

### Ungewöhnliche Schreibweise einer Farbe {#structure-color-non-canonical}

> *Farbfeld backgroundColor hat keine kanonische Schreibweise.*

**Was es bedeutet.** Die Farbe stimmt, ist aber auf ungewöhnliche Weise gespeichert.

**So beheben Sie es.** Wählen Sie **Beheben**. Die Farbe sieht danach genauso aus.

### Teilweise durchsichtige Farbe {#structure-color-alpha}

> *Farbfeld backgroundColor hat teilweise transparentes Alpha. Es wird nur dort einheitlich dargestellt, wo der E-Mail-Client Alpha unterstützt.*

**Was es bedeutet.** Durch die Farbe scheint der Hintergrund ein wenig durch.

**Warum es wichtig ist.** Nicht jedes E-Mail-Programm kann das, deshalb sieht die Farbe vielleicht überall anders aus.

**So beheben Sie es.** Wählen Sie eine deckende Farbe, die der gewünschten Mischung entspricht. Stören kleine Unterschiede Sie nicht, können Sie es so lassen.

## Smartphones

### Wirkungslose Einstellung für Smartphones {#structure-mobile-override-ignored}

**Was es bedeutet.** Der Block hat eine eigene Einstellung für Smartphones, die dort nicht wirkt. Smartphones verwenden für sie denselben Wert wie Computer.

**So beheben Sie es.** Das Problem nennt die Einstellung:

- **Der Wert ist nicht verwendbar.** Geben Sie ihn in den Einstellungen des Blocks für Smartphones neu ein.
- **Es ist der Innenabstand eines Hero-Abschnitts.** Ein Hero behält überall denselben Innenabstand. Entfernen Sie die Smartphone-Einstellung mit der Zurücksetzen-Schaltfläche unter **Mobil**.
- **Die Einstellung passt nicht zu dieser Art von Block.** Das können Sie im Editor nicht ändern. Es schadet nicht, und Ihr technisches Team kann sie entfernen.

## Symbole und Tabellen

### Social-Media-Symbol ohne Bild {#structure-social-icon-missing-image}

> *Symbol 2 ist ein benutzerdefiniertes Symbol ohne Bild.*

**Was es bedeutet.** Eines Ihrer eigenen Symbole hat kein Bild.

**Warum es wichtig ist.** Das Symbol und sein Link fehlen in der versendeten E-Mail.

**So beheben Sie es.** Fügen Sie dem Symbol ein Bild hinzu, wählen Sie eine der fertigen Plattformen, oder entfernen Sie das Symbol.

### Tabellenzeile mit zu wenigen Zellen {#structure-table-row-span-mismatch}

> *Zeile 3 endet vor dem Rand der Tabelle: ihre Zellen umfassen 2, die Tabelle 3.*

**Was es bedeutet.** Eine Zeile der Tabelle ist kürzer als die anderen. Meist kommt das von einem Import.

**Warum es wichtig ist.** Der rechte Rand der Tabelle ist ausgefranst.

**So beheben Sie es.** Bauen Sie die Tabelle in einem neuen Tabellen-Block nach: Stellen Sie **Zeilen** und **Spalten** ein und übertragen Sie die Texte.

## Technische Probleme

### Block mit doppelter ID {#structure-duplicate-block-id}

> *Block-ID erscheint 2-mal im Baum.*

**Was es bedeutet.** Jeder Block hat eine unsichtbare Nummer, und zwei Blöcke haben dieselbe. Das liegt nicht an Ihnen. Meist kommt es von einem Import oder einem anderen Programm.

**Warum es wichtig ist.** Der Editor kann die beiden nicht unterscheiden. Eine Änderung an einem betrifft vielleicht auch den anderen.

**So beheben Sie es.** Im Editor lässt sich das nicht sicher beheben, weil beim Löschen des einen Blocks auch der andere verschwinden kann. Wenden Sie sich an Ihr technisches Team und ändern Sie die beiden Blöcke bis dahin nicht.
