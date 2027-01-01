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
      "Textul alternativ al acestei imagini cu link nu spune unde duce linkul.",
    suggestion:
      "Spuneți ce se deschide, de exemplu „Vedeți ofertele de primăvară”.",
  },
  "a11y.heading-empty": {
    message: "Titlul este gol.",
    suggestion: "Adăugați text sau eliminați blocul.",
  },
  "a11y.heading-skip-level": {
    message: "Acest titlu sare de la nivelul {from} la nivelul {to}.",
    suggestion: "Coborâți câte un nivel o dată.",
  },
  "a11y.heading-multiple-h1": {
    message: "E-mailul are mai mult de un titlu principal (nivelul 1).",
    suggestion:
      "Folosiți nivelul 1 o singură dată, pentru cel mai important titlu.",
  },
  "a11y.link-empty": {
    message: "Acest bloc conține un link fără text.",
    suggestion:
      "Adăugați text linkului, descrieți imaginea lui sau eliminați linkul.",
  },
  "a11y.link-vague-text": {
    message: "Textul linkului „{text}” este vag.",
    suggestion: "Descrieți destinația linkului.",
  },
  "a11y.link-href-empty": {
    message: "Un link din acest bloc nu duce nicăieri.",
    suggestion: "Adăugați adresa web sau eliminați linkul.",
  },
  "a11y.link-target-blank-no-rel": {
    message:
      'Unui link care deschide o filă nouă îi lipsește o setare de siguranță (rel="noopener").',
    suggestion:
      "Aplicați corecția pentru a o adăuga. Pentru cititori nu se schimbă nimic.",
  },
  "a11y.link-nested-anchor": {
    message:
      "Două linkuri se suprapun, așa că cititorii pot ajunge în locul greșit.",
    suggestion: "Eliminați linkul și adăugați-l o singură dată.",
  },
  "a11y.text-all-caps": {
    message: "Un text lung scris cu majuscule este greu de citit.",
    suggestion: "Scrieți-l cu litere obișnuite.",
  },
  "a11y.text-justified": {
    message:
      "Textul aliniat pe ambele părți are spații inegale între cuvinte, așa că este greu de citit.",
    suggestion: "Aliniați-l la stânga.",
  },
  "a11y.text-low-contrast": {
    message:
      "Acest titlu este greu de citit, deoarece culoarea lui este prea apropiată de fundal (contrast {ratio}).",
    suggestion:
      "Alegeți o culoare mai închisă sau mai deschisă, pentru un contrast de cel puțin {required}.",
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
    message:
      "Butonul are aproximativ {height}px înălțime, prea puțin pentru un deget.",
    suggestion: "Faceți-l de cel puțin {min}px înălțime.",
  },
  "a11y.button-low-contrast": {
    message:
      "Textul butonului este greu de citit, deoarece culoarea lui este prea apropiată de cea a butonului (contrast {ratio}).",
    suggestion:
      "Alegeți o culoare mai închisă sau mai deschisă, pentru un contrast de cel puțin {required}.",
  },
  "a11y.missing-preheader": {
    message: "Textul de preantet, afișat după subiect, este gol.",
    suggestion: "Scrieți o propoziție scurtă în setările șablonului.",
  },
  "a11y.social-icon-missing-alt": {
    message:
      "Pictograma {iconIndex} nu are text alternativ, așa că cititoarele de ecran nu pot spune unde duce.",
    suggestion: "Adăugați un nume, de exemplu „Podcastul nostru”.",
  },
};

export default ro;
