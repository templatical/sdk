import type en from "./en";

const ro: typeof en = {
  "a11y.img-missing-alt": {
    message: "Imaginea nu are text alternativ.",
    suggestion:
      "Adăugați o descriere scurtă sau marcați imaginea ca decorativă.",
  },
  "a11y.img-alt-is-filename": {
    message: "Textul alternativ pare a fi un nume de fișier („{alt}”).",
    suggestion: "Înlocuiți-l cu o scurtă descriere a imaginii.",
  },
  "a11y.img-alt-too-long": {
    message: "Textul alternativ este prea lung (lungime: {length}).",
    suggestion: "Scurtați textul alternativ (maximum: {max}).",
  },
  "a11y.img-decorative-needs-empty-alt": {
    message: "Imaginea decorativă are text alternativ.",
    suggestion:
      "Ștergeți textul alternativ sau eliminați marcajul de imagine decorativă.",
  },
  "a11y.img-linked-no-context": {
    message:
      "Textul alternativ al imaginii cu link descrie imaginea, dar nu și destinația.",
    suggestion:
      "Menționați unde duce linkul (de ex. „Cumpără din oferta de primăvară”).",
  },
  "a11y.heading-empty": {
    message: "Titlul este gol.",
    suggestion: "Adăugați text sau eliminați blocul.",
  },
  "a11y.heading-skip-level": {
    message: "Nivelul titlului sare de la H{from} la H{to}.",
    suggestion: "Treceți la următorul nivel pe rând.",
  },
  "a11y.heading-multiple-h1": {
    message: "E-mailul conține mai mult de un H1.",
    suggestion: "Folosiți H1 o singură dată pentru titlul principal.",
  },
  "a11y.link-empty": {
    message: "Un link din acest bloc nu are text și nici o imagine descrisă.",
    suggestion: "Adăugați text pentru link sau descrieți imaginea cu link.",
  },
  "a11y.link-vague-text": {
    message: "Textul linkului „{text}” este vag.",
    suggestion: "Descrieți destinația linkului.",
  },
  "a11y.link-href-empty": {
    message: "Un link din acest bloc are href gol sau „#”.",
    suggestion: "Adăugați un URL de destinație sau eliminați linkul.",
  },
  "a11y.link-target-blank-no-rel": {
    message:
      'Linkul se deschide într-o filă nouă, dar îi lipsește rel="noopener".',
    suggestion:
      'Adăugați rel="noopener" pentru a împiedica accesul destinației la window.opener.',
  },
  "a11y.link-nested-anchor": {
    message:
      "Un link este inclus în alt link. Linkurile imbricate nu sunt HTML valid și pot fi afișate diferit de clienții de e-mail.",
    suggestion: "Înlocuiți-le cu un singur link.",
  },
  "a11y.text-all-caps": {
    message: "Textul lung scris doar cu majuscule este mai greu de citit.",
    suggestion: "Folosiți scrierea obișnuită a propozițiilor.",
  },
  "a11y.text-justified": {
    message:
      "Alinierea justificată creează spații inegale între cuvinte, greu de urmărit pentru persoanele cu dislexie sau vedere slabă.",
    suggestion: "Aliniați textul la stânga.",
  },
  "a11y.text-low-contrast": {
    message: "Contrastul titlului este {ratio}:1.",
    suggestion:
      "Creșteți contrastul la cel puțin {required}:1 conform WCAG AA.",
  },
  "a11y.text-too-small": {
    message: "Dimensiunea textului: {size}px.",
    suggestion: "Creșteți dimensiunea la cel puțin {min}px.",
  },
  "a11y.button-vague-label": {
    message: "Eticheta butonului „{text}” este vagă.",
    suggestion: "Descrieți acțiunea.",
  },
  "a11y.button-touch-target": {
    message: "Înălțimea aproximativă a butonului: {height}px.",
    suggestion:
      "Creșteți înălțimea la cel puțin {min}px pentru a evita atingerile greșite pe mobil.",
  },
  "a11y.button-low-contrast": {
    message: "Contrastul textului butonului este {ratio}:1.",
    suggestion:
      "Creșteți contrastul la cel puțin {required}:1 conform WCAG AA.",
  },
  "a11y.missing-preheader": {
    message:
      "Nu există text de previzualizare, așa că inboxul va afișa fragmente din primul bloc.",
    suggestion: "Adăugați un text de previzualizare pentru e-mail.",
  },
  "a11y.social-icon-missing-alt": {
    message:
      "Pictograma {iconIndex} este personalizată și nu are text alternativ.",
    suggestion:
      "Adăugați text alternativ. Imaginea este singurul conținut al linkului.",
  },
};

export default ro;
