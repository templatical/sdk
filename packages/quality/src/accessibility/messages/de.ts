import type en from "./en";

const de: typeof en = {
  "a11y.img-missing-alt": {
    message: "Bild ohne Alt-Text.",
    suggestion:
      "Füge eine kurze Beschreibung hinzu oder markiere das Bild als dekorativ.",
  },
  "a11y.img-alt-is-filename": {
    message: 'Alt-Text sieht wie ein Dateiname aus ("{alt}").',
    suggestion: "Beschreibe stattdessen kurz, was das Bild zeigt.",
  },
  "a11y.img-alt-too-long": {
    message: "Alt-Text ist {length} Zeichen lang.",
    suggestion: "Halte den Alt-Text auf höchstens {max} Zeichen.",
  },
  "a11y.img-decorative-needs-empty-alt": {
    message: "Dekoratives Bild hat Alt-Text.",
    suggestion:
      "Entferne den Alt-Text oder hebe die Markierung als dekorativ auf.",
  },
  "a11y.img-linked-no-context": {
    message:
      "Der Alternativtext dieses verlinkten Bildes sagt nicht, wohin der Link führt.",
    suggestion:
      "Nenne, was sich öffnet, zum Beispiel „Frühlingsangebote ansehen“.",
  },
  "a11y.heading-empty": {
    message: "Überschrift ist leer.",
    suggestion: "Füge Text hinzu oder entferne den Block.",
  },
  "a11y.heading-skip-level": {
    message:
      "Diese Überschrift springt von Überschrift {from} auf Überschrift {to}.",
    suggestion: "Gehe immer nur eine Ebene tiefer.",
  },
  "a11y.heading-multiple-h1": {
    message: "Die E-Mail hat mehr als eine Hauptüberschrift (Überschrift 1).",
    suggestion: "Verwende Überschrift 1 nur einmal, für die wichtigste.",
  },
  "a11y.link-empty": {
    message: "Dieser Block enthält einen Link ohne Text.",
    suggestion:
      "Gib dem Link einen Text, beschreibe sein Bild oder entferne den Link.",
  },
  "a11y.link-vague-text": {
    message: "Link-Text „{text}“ ist unspezifisch.",
    suggestion: "Beschreibe stattdessen das Ziel.",
  },
  "a11y.link-href-empty": {
    message: "Ein Link in diesem Block führt ins Leere.",
    suggestion: "Ergänze die Webadresse oder entferne den Link.",
  },
  "a11y.link-target-blank-no-rel": {
    message:
      'Einem Link, der einen neuen Tab öffnet, fehlt eine Sicherheitseinstellung (rel="noopener").',
    suggestion:
      "Wende die Korrektur an, um sie zu ergänzen. Für die Leser ändert sich nichts.",
  },
  "a11y.link-nested-anchor": {
    message:
      "Zwei Links überschneiden sich, sodass man am falschen Ziel landen kann.",
    suggestion: "Entferne den Link und füge ihn einmal neu hinzu.",
  },
  "a11y.text-all-caps": {
    message: "Langer Text in Großbuchstaben ist schwer zu lesen.",
    suggestion: "Schreibe ihn in normaler Groß- und Kleinschreibung.",
  },
  "a11y.text-justified": {
    message:
      "Blocksatz hat ungleiche Abstände zwischen den Wörtern und ist deshalb schwer zu lesen.",
    suggestion: "Richte den Text linksbündig aus.",
  },
  "a11y.text-low-contrast": {
    message:
      "Diese Überschrift ist schwer zu lesen, weil ihre Farbe dem Hintergrund zu ähnlich ist (Kontrast {ratio}).",
    suggestion:
      "Wähle eine dunklere oder hellere Farbe, für einen Kontrast von mindestens {required}.",
  },
  "a11y.text-too-small": {
    message: "Text ist {size}px groß.",
    suggestion: "Erhöhe die Größe auf mindestens {min}px.",
  },
  "a11y.button-vague-label": {
    message: "Button-Beschriftung „{text}“ ist unspezifisch.",
    suggestion: "Beschreibe die Aktion.",
  },
  "a11y.button-touch-target": {
    message:
      "Die Schaltfläche ist etwa {height}px hoch, das ist klein für einen Finger.",
    suggestion: "Mache sie mindestens {min}px hoch.",
  },
  "a11y.button-low-contrast": {
    message:
      "Der Text der Schaltfläche ist schwer zu lesen, weil seine Farbe der Schaltfläche zu ähnlich ist (Kontrast {ratio}).",
    suggestion:
      "Wähle eine dunklere oder hellere Farbe, für einen Kontrast von mindestens {required}.",
  },
  "a11y.missing-preheader": {
    message: "Der Preheader, der Vorschautext nach der Betreffzeile, ist leer.",
    suggestion:
      "Schreibe einen kurzen Satz in die Einstellungen des Templates.",
  },
  "a11y.social-icon-missing-alt": {
    message:
      "Symbol {iconIndex} hat keinen Alternativtext, deshalb können Screenreader nicht sagen, wohin es führt.",
    suggestion: "Ergänze einen Namen, zum Beispiel „Unser Podcast“.",
  },
};

export default de;
