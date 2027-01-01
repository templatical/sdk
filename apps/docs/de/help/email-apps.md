---
llms: false
pageClass: help-page
editLink: false
lastUpdated: false
search: false
description: So beheben Sie Inhalte, die Outlook, Gmail und andere E-Mail-Programme nicht oder anders anzeigen.
---

# E-Mail-Programme

Diese Seite erklärt, wie Sie Inhalte ändern, die manche E-Mail-Programme nicht oder anders anzeigen. Outlook, Gmail, Apple Mail und die anderen können nicht alle dasselbe. Was in einem gut aussieht, kann in einem anderen kaputt sein.

Fast alle diese Probleme betreffen **HTML-Code**, den jemand in die E-Mail eingefügt hat. Die normalen Blöcke für Text, Bilder, Schaltflächen und Spalten sind für viele E-Mail-Programme gemacht.

- **Sie haben den Code nicht geschrieben?** Schicken Sie den Text des Problems und den Link zur Erklärung an die Person, die ihn geschrieben hat.
- **Sie brauchen den Code nicht?** Bauen Sie diesen Teil mit normalen Blöcken nach und löschen Sie den HTML-Block.

Die meisten dieser Probleme nennen die betroffenen E-Mail-Programme. Nutzt sie niemand, der Ihre E-Mails bekommt, können Sie das Problem so lassen.

## Code für die Anordnung

### Flex-Layout {#compat-css-display-flex}

**Was es bedeutet.** Der Code ordnet Dinge nebeneinander an, auf eine Weise, die manche E-Mail-Programme nicht unterstützen.

**Warum es wichtig ist.** Dort steht untereinander oder an der falschen Stelle, was nebeneinander gehört.

**So beheben Sie es.** Verwenden Sie einen Abschnitt mit zwei oder mehr Spalten und normale Blöcke darin. In eigenem Code verwenden Sie eine Tabelle.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/css-display-flex/) (technisch, Englisch)

### Raster-Layout {#compat-css-display-grid}

**Was es bedeutet.** Der Code ordnet Dinge in einem Raster an, auf eine Weise, die manche E-Mail-Programme nicht unterstützen.

**Warum es wichtig ist.** Dort zerfällt das Raster, und seine Teile erscheinen untereinander.

**So beheben Sie es.** Verwenden Sie einen Abschnitt mit Spalten und normale Blöcke darin. In eigenem Code verwenden Sie eine Tabelle.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/css-display-grid/) (technisch, Englisch)

### Inhalt über anderem Inhalt {#compat-css-position}

**Was es bedeutet.** Der Code setzt etwas an eine feste Stelle, zum Beispiel Text auf ein Bild.

**Warum es wichtig ist.** Manche E-Mail-Programme beachten das nicht, und es erscheint woanders.

**So beheben Sie es.** Für Text auf einem Bild verwenden Sie einen Abschnitt mit Hintergrundbild. Sonst ordnen Sie die Teile nacheinander an.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/css-position/) (technisch, Englisch)

### Von Text umflossener Inhalt {#compat-css-float}

**Was es bedeutet.** Der Code schiebt etwas nach links oder rechts, sodass anderer Inhalt es umfließt.

**Warum es wichtig ist.** Manche E-Mail-Programme unterstützen das nicht und zeigen die Teile untereinander.

**So beheben Sie es.** Verwenden Sie einen Abschnitt mit zwei Spalten: das Bild in der einen, den Text in der anderen. In eigenem Code verwenden Sie `align` an der Tabelle oder am Bild.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/css-float/) (technisch, Englisch)

### Breite, die manche Programme ignorieren {#compat-css-width}

**Was es bedeutet.** Der Code legt eine Breite an einer Stelle fest, die manche E-Mail-Programme nicht beachten.

**Warum es wichtig ist.** Dort wird dieser Teil vielleicht zu breit oder zu schmal.

**So beheben Sie es.** Verwenden Sie normale Blöcke, die eine eigene Einstellung für die **Breite** haben. In eigenem Code legen Sie die Breite an einer Tabellenzelle fest, bei Bildern mit dem Attribut `width`.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/css-width/) (technisch, Englisch)

### Höchstbreite, die manche Programme ignorieren {#compat-css-max-width}

**Was es bedeutet.** Der Code begrenzt, wie breit etwas werden darf, an einer Stelle, die manche E-Mail-Programme nicht beachten.

**Warum es wichtig ist.** Dort wird dieser Teil vielleicht breiter als der Rest der E-Mail.

**So beheben Sie es.** Verwenden Sie normale Blöcke. In eigenem Code legen Sie die Begrenzung an einer Tabelle fest.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/css-max-width/) (technisch, Englisch)

## Code für das Aussehen

### Formatvorlage in der E-Mail {#compat-html-style}

**Was es bedeutet.** Mitten in der E-Mail enthält der Code eine Liste von Regeln für das Aussehen, etwa für Farben und Größen.

**Warum es wichtig ist.** Manche E-Mail-Programme entfernen die Liste, und dieser Teil verliert sein Aussehen.

**So beheben Sie es.** Dafür muss der Code geändert werden: Die Regeln müssen direkt an jedem Element stehen.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/html-style/) (technisch, Englisch)

### Formatvorlage von einer anderen Website {#compat-html-link}

**Was es bedeutet.** Der Code lädt sein Aussehen von einer anderen Website.

**Warum es wichtig ist.** Viele E-Mail-Programme blockieren das, und dieser Teil verliert sein Aussehen.

**So beheben Sie es.** Dafür muss der Code geändert werden: Die Regeln müssen direkt an jedem Element stehen.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/html-link/) (technisch, Englisch)

### Nachgeladene Formatvorlage {#compat-css-at-import}

**Was es bedeutet.** Die Regeln im Code laden weitere Regeln von woanders nach.

**Warum es wichtig ist.** E-Mail-Programme, die das nicht unterstützen, lassen diese Regeln weg.

**So beheben Sie es.** Dafür muss der Code geändert werden: Die Regeln müssen direkt an jedem Element stehen.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/css-at-import/) (technisch, Englisch)

### Variable für das Aussehen {#compat-css-variables}

**Was es bedeutet.** Im Code steht ein Stellvertreter wie „Markenfarbe“ statt des eigentlichen Werts.

**Warum es wichtig ist.** Manche E-Mail-Programme können ihn nicht auflösen. Die Farbe oder Größe fehlt dort.

**So beheben Sie es.** Dafür muss der Code geändert werden: Der eigentliche Wert muss die Variable ersetzen.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/css-variables/) (technisch, Englisch)

## Bilder

### Hintergrundbild ohne Farbe {#compat-css-background-image}

**Was es bedeutet.** Der Code zeigt ein Bild hinter dem Inhalt, legt aber keine Farbe für den Fall fest, dass das Bild fehlt.

**Warum es wichtig ist.** Manche E-Mail-Programme zeigen keine Hintergrundbilder. Weißer Text, der für ein dunkles Foto gedacht war, steht dann auf Weiß.

**So beheben Sie es.** Verwenden Sie einen Abschnitt mit Hintergrundbild und wählen Sie zusätzlich eine Hintergrundfarbe, auf der Ihr Text lesbar ist. In eigenem Code ergänzen Sie eine Hintergrundfarbe.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/css-background-image/) (technisch, Englisch)

### In der E-Mail gespeichertes Bild {#compat-image-base64}

**Was es bedeutet.** Das Bild steckt in der E-Mail selbst, statt aus dem Internet geladen zu werden. Das passiert oft beim Einfügen eines Bildes.

**Warum es wichtig ist.** Manche E-Mail-Programme zeigen solche Bilder nicht, und sie machen die E-Mail sehr groß.

**So beheben Sie es.** Ersetzen Sie es durch ein hochgeladenes Bild oder dessen Webadresse. Wo Sie das tun, hängt vom Block ab:

- **Bild oder eigenes Social-Media-Symbol:** **Bild-URL**.
- **Video:** **Eigenes Vorschaubild**.
- **Abschnitt:** das Bild unter **Hintergrund**.
- **HTML- oder eigener Block:** Das Bild gehört zum Code des Blocks. Fragen Sie Ihr technisches Team, wenn Sie es nicht selbst ändern können.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/image-base64/) (technisch, Englisch)

### Als Code gespeicherte Zeichnung {#compat-html-svg}

**Was es bedeutet.** Der Code enthält eine Zeichnung im Format SVG, oft ein Symbol oder ein Logo.

**Warum es wichtig ist.** Manche E-Mail-Programme lassen die Zeichnung weg.

**So beheben Sie es.** Speichern Sie die Zeichnung als PNG- oder JPEG-Datei und fügen Sie sie mit einem Bild-Block ein.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/html-svg/) (technisch, Englisch)

## Interaktive Inhalte

### Videoplayer {#compat-html-video}

**Was es bedeutet.** Der Code setzt einen Videoplayer in die E-Mail.

**Warum es wichtig ist.** Die meisten können in einer E-Mail kein Video abspielen. Je nach Programm sehen sie ein Bild oder nichts.

**So beheben Sie es.** Verwenden Sie einen Video-Block. Er zeigt ein Vorschaubild, und ein Klick öffnet das Video auf seiner Website.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/html-video/) (technisch, Englisch)

### Audioplayer {#compat-html-audio}

**Was es bedeutet.** Der Code setzt einen Audioplayer in die E-Mail.

**Warum es wichtig ist.** Viele E-Mail-Programme zeigen ihn nicht.

**So beheben Sie es.** Verlinken Sie die Seite zum Anhören, zum Beispiel mit einer Schaltfläche „Folge anhören“.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/html-audio/) (technisch, Englisch)

### Formular {#compat-html-form}

**Was es bedeutet.** Der Code enthält ein Formular mit Feldern, die man in der E-Mail ausfüllen soll.

**Warum es wichtig ist.** In manchen E-Mail-Programmen fehlt das Formular oder lässt sich nicht absenden.

**So beheben Sie es.** Stellen Sie das Formular auf eine Webseite und verlinken Sie es mit einer Schaltfläche.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/html-form/) (technisch, Englisch)

### Eingebettetes Objekt {#compat-html-object}

**Was es bedeutet.** Der Code bettet eine andere Datei ein, etwa ein Dokument oder eine alte Art von Animation.

**Warum es wichtig ist.** Manche E-Mail-Programme zeigen sie nicht.

**So beheben Sie es.** Verwenden Sie ein Bild, das zur Datei oder zu einer Webseite führt.

**Mehr dazu:** [Welche E-Mail-Programme es unterstützen, bei Can I email](https://www.caniemail.com/features/html-object/) (technisch, Englisch)

### Eingebettete Webseite {#compat-html-iframe}

> *Die meisten E-Mail-Clients blockieren &lt;iframe>-Elemente, daher erscheint dieser Inhalt nicht.*

**Was es bedeutet.** Der Code zeigt einen Teil einer anderen Website in der E-Mail, etwa eine Karte.

**Warum es wichtig ist.** Die meisten E-Mail-Programme blockieren das, und es erscheint nichts.

**So beheben Sie es.** Verwenden Sie ein Bild des Inhalts, das zur Website führt.

### Programmcode {#compat-html-script}

> *E-Mail-Clients führen kein JavaScript aus, daher bewirkt dieses &lt;script>-Element nichts.*

**Was es bedeutet.** Der Code enthält ein kleines Programm.

**Warum es wichtig ist.** E-Mail-Programme führen so etwas aus Sicherheitsgründen nie aus. Was es tun soll, passiert nicht.

**So beheben Sie es.** Entfernen Sie es. Soll etwas auf einen Klick reagieren, stellen Sie es auf eine Webseite und verlinken Sie diese.

## Größe

### Von Gmail abgeschnittene E-Mail {#compat-gmail-clipping}

> *Das HTML dieser E-Mail ist 110 KB groß. Gmail schneidet Nachrichten ab etwa 102 KB ab und zeigt den Rest erst nach einem Klick; Versanddienste ergänzen Tracking-Links, bevor Gmail misst.*

**Was es bedeutet.** Text und Code Ihrer E-Mail sind fast so groß oder größer, als Gmail vollständig anzeigt. Das sehen Sie, nachdem Sie im Tab „Probleme“ **Größe prüfen** gewählt haben. Aus dem Internet geladene Bilder zählen nicht mit.

**Warum es wichtig ist.** Gmail versteckt den Rest hinter einem kleinen Link. Oft stehen gerade dort Ihre Kontaktdaten und der Abmeldelink.

**So beheben Sie es**

- Kürzen Sie die E-Mail, oder verschieben Sie lange Teile auf eine Webseite und verlinken Sie sie.
- Verwenden Sie weniger Blöcke. Jeder bringt Code mit.
- Laden Sie eingefügte Bilder hoch, damit sie nicht in der E-Mail selbst stecken.

Wählen Sie danach **Erneut prüfen**.
