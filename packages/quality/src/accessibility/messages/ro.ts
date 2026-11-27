import type en from "./en";

const ro: typeof en = {
  "a11y.img-missing-alt": {
    message: "Imaginea nu are text alternativ.",
    suggestion:
      "Adaugă o descriere scurtă sau marchează imaginea ca decorativă.",
  },
  "a11y.img-alt-is-filename": {
    message: "Textul alternativ pare a fi un nume de fișier („{alt}”).",
    suggestion: "Înlocuiește-l cu o scurtă descriere a imaginii.",
  },
  "a11y.img-alt-too-long": {
    message: "Textul alternativ este prea lung (lungime: {length}).",
    suggestion: "Scurtează textul alternativ (maximum: {max}).",
  },
  "a11y.img-decorative-needs-empty-alt": {
    message: "Imaginea decorativă are text alternativ.",
    suggestion:
      "Șterge textul alternativ sau elimină marcajul de imagine decorativă.",
  },
  "a11y.img-linked-no-context": {
    message:
      "Textul alternativ al imaginii cu link descrie imaginea, dar nu și destinația.",
    suggestion:
      "Menționează unde duce linkul (de ex. „Cumpără din oferta de primăvară”).",
  },
  "a11y.heading-empty": {
    message: "Titlul este gol.",
    suggestion: "Adaugă text sau elimină blocul.",
  },
  "a11y.heading-skip-level": {
    message: "Nivelul titlului sare de la H{from} la H{to}.",
    suggestion: "Treci la următorul nivel pe rând.",
  },
  "a11y.heading-multiple-h1": {
    message: "E-mailul conține mai mult de un H1.",
    suggestion: "Folosește H1 o singură dată pentru titlul principal.",
  },
  "a11y.link-empty": {
    message: "Un link din acest bloc nu are text și nici o imagine descrisă.",
    suggestion: "Adaugă text pentru link sau descrie imaginea cu link.",
  },
  "a11y.link-vague-text": {
    message: "Textul linkului „{text}” este vag.",
    suggestion: "Descrie destinația linkului.",
  },
  "a11y.link-href-empty": {
    message: "Un link din acest bloc are href gol sau „#”.",
    suggestion: "Adaugă un URL de destinație sau elimină linkul.",
  },
  "a11y.link-target-blank-no-rel": {
    message:
      'Linkul se deschide într-o filă nouă, dar îi lipsește rel="noopener".',
    suggestion:
      'Adaugă rel="noopener" pentru a împiedica accesul destinației la window.opener.',
  },
  "a11y.link-nested-anchor": {
    message:
      "Un link este inclus în alt link. Linkurile imbricate nu sunt HTML valid și pot fi afișate diferit de clienții de e-mail.",
    suggestion: "Înlocuiește-le cu un singur link.",
  },
  "a11y.text-all-caps": {
    message: "Textul lung scris doar cu majuscule este mai greu de citit.",
    suggestion: "Folosește scrierea obișnuită a propozițiilor.",
  },
  "a11y.text-justified": {
    message:
      "Alinierea justificată creează spații inegale între cuvinte, greu de urmărit pentru persoanele cu dislexie sau vedere slabă.",
    suggestion: "Aliniază textul la stânga.",
  },
  "a11y.text-low-contrast": {
    message: "Contrastul titlului este {ratio}:1.",
    suggestion: "Crește contrastul la cel puțin {required}:1 conform WCAG AA.",
  },
  "a11y.text-too-small": {
    message: "Dimensiunea textului: {size}px.",
    suggestion: "Crește dimensiunea la cel puțin {min}px.",
  },
  "a11y.button-vague-label": {
    message: "Eticheta butonului „{text}” este vagă.",
    suggestion: "Descrie acțiunea.",
  },
  "a11y.button-touch-target": {
    message: "Înălțimea aproximativă a butonului: {height}px.",
    suggestion:
      "Crește înălțimea la cel puțin {min}px pentru a evita atingerile greșite pe mobil.",
  },
  "a11y.button-low-contrast": {
    message: "Contrastul textului butonului este {ratio}:1.",
    suggestion: "Crește contrastul la cel puțin {required}:1 conform WCAG AA.",
  },
  "a11y.missing-preheader": {
    message:
      "Nu există text de previzualizare, așa că inboxul va afișa fragmente din primul bloc.",
    suggestion: "Adaugă un text de previzualizare pentru e-mail.",
  },
  "a11y.social-icon-missing-alt": {
    message:
      "Pictograma {iconIndex} este personalizată și nu are text alternativ.",
    suggestion:
      "Adaugă text alternativ. Imaginea este singurul conținut al linkului.",
  },
};

export default ro;
