import type en from "./en";

const de: typeof en = {
  "structure.color-invalid": {
    message: "Eine Farbe ist nicht lesbar ({field}).",
    suggestion: "Wähle sie neu.",
  },
  "structure.color-non-canonical": {
    message: "Eine Farbe ist auf ungewöhnliche Weise gespeichert ({field}).",
    suggestion: "Wende die Korrektur an. Die Farbe sieht danach genauso aus.",
  },
  "structure.color-alpha": {
    message:
      "Eine Farbe ist teilweise durchsichtig ({field}) und kann deshalb je nach E-Mail-Programm anders aussehen.",
    suggestion: "Wähle eine deckende Farbe.",
  },
  "structure.duplicate-block-id": {
    message: {
      one: "Dieselbe Block-ID kommt {count}-mal vor, deshalb kann der Editor die Blöcke nicht unterscheiden.",
      other:
        "Dieselbe Block-ID kommt {count}-mal vor, deshalb kann der Editor die Blöcke nicht unterscheiden.",
    },
    suggestion:
      "Bitte dein technisches Team, jedem Block eine eigene ID zu geben.",
  },
  "structure.section-column-mismatch": {
    message:
      "Dieser Abschnitt enthält die falsche Zahl von Spalten: {actual} statt {expected} (Layout „{layout}“).",
    suggestion: "Wähle eine andere Zahl von Spalten und danach die gewünschte.",
  },
  "structure.nested-section": {
    message:
      "Dieser Abschnitt steckt in einem anderen Abschnitt und fehlt deshalb in der E-Mail.",
    suggestion: "Verschiebe ihn über oder unter den anderen.",
  },
  "structure.empty-section": {
    message: "Dieser Abschnitt enthält keine Blöcke.",
    suggestion: "Entferne ihn oder füge Inhalt hinzu.",
  },
  "structure.empty-column": {
    message: "Spalte {columnIndex} dieses Abschnitts ist leer.",
    suggestion: "Füge Inhalt hinzu oder reduziere die Spaltenanzahl.",
  },
  "structure.wrapper-color-over-background-image": {
    message:
      "In Outlook unter Windows verdeckt die Hintergrundfarbe des Wrappers das Hintergrundbild dieses Abschnitts.",
    suggestion:
      "Entferne die Farbe des Wrappers oder lege das Bild auf den Wrapper.",
  },
  "structure.nested-background-image": {
    message:
      "Dieser Abschnitt und sein Wrapper haben beide ein Hintergrundbild. Outlook unter Windows kann die Bilder nicht übereinanderlegen und zerstört das Layout.",
    suggestion: "Behalte das Bild nur auf einem von beiden.",
  },
  "structure.hero-not-applied.columns": {
    message:
      "Ein Hero braucht eine einzige Spalte, deshalb erscheint hier ein normaler Abschnitt.",
    suggestion: "Wenn du einen Hero möchtest, stelle eine Spalte ein.",
  },
  "structure.hero-not-applied.image": {
    message:
      "Ein Hero braucht ein Hintergrundbild, deshalb erscheint hier ein normaler Abschnitt.",
    suggestion:
      "Füge ein Hintergrundbild hinzu oder stelle die Höhe auf „Wie Inhalt“.",
  },
  "structure.hero-not-applied.size": {
    message:
      "Die Größe des Hintergrundbilds ist nicht bekannt, deshalb erscheint statt des Heros ein normaler Abschnitt.",
    suggestion: "Lege für den Hero eine feste Höhe fest.",
  },
  "structure.column-widths-ignored.count": {
    message:
      "Es sind zu viele oder zu wenige Spaltenbreiten angegeben, deshalb gelten die normalen Breiten.",
    suggestion: "Gib für jede Spalte eine Breite ein.",
  },
  "structure.column-widths-ignored.value": {
    message:
      "Eine der Spaltenbreiten ist keine Zahl über 0, deshalb gelten die normalen Breiten.",
    suggestion: "Gib für jede Spalte eine Zahl über 0 ein.",
  },
  "structure.mobile-override-ignored.type": {
    message:
      "Diese Art von Block hat keine Smartphone-Einstellung für {fields}, deshalb wirkt sie nicht.",
    suggestion:
      "Du kannst sie so lassen oder dein technisches Team bitten, sie zu entfernen.",
  },
  "structure.mobile-override-ignored.value": {
    message:
      "Die Smartphone-Einstellung für {fields} ist nicht verwendbar, deshalb zeigen Smartphones dasselbe wie Computer.",
    suggestion: "Gib sie neu ein oder setze sie zurück.",
  },
  "structure.mobile-override-ignored.hero": {
    message:
      "Ein Hero behält auf Smartphones denselben Innenabstand, deshalb wirkt diese Einstellung nicht.",
    suggestion: "Setze den Innenabstand für Smartphones zurück.",
  },
  "structure.social-icon-missing-image": {
    message:
      "Symbol {iconIndex} hat kein Bild und fehlt deshalb in der E-Mail.",
    suggestion:
      "Füge ein Bild hinzu, wähle eine Plattform oder entferne das Symbol.",
  },
  "structure.table-row-span-mismatch": {
    message:
      "Zeile {row} ist kürzer als die Tabelle (gefüllte Spalten: {filled} von {columns}).",
    suggestion: "Ergänze die fehlende Zelle oder baue die Tabelle neu.",
  },
};

export default de;
