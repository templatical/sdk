import type en from "./en";

const ro: typeof en = {
  "structure.color-invalid": {
    message: "O culoare nu poate fi citită ({field}).",
    suggestion: "Alegeți-o din nou.",
  },
  "structure.color-non-canonical": {
    message: "O culoare este salvată într-un mod neobișnuit ({field}).",
    suggestion: "Aplicați corecția. Culoarea va arăta la fel.",
  },
  "structure.color-alpha": {
    message:
      "O culoare este parțial transparentă ({field}), așa că poate arăta diferit de la o aplicație de e-mail la alta.",
    suggestion: "Alegeți o culoare opacă.",
  },
  "structure.duplicate-block-id": {
    message: {
      one: "Același ID de bloc apare o dată ({count}), așa că editorul nu poate deosebi blocurile.",
      few: "Același ID de bloc apare de {count} ori, așa că editorul nu poate deosebi blocurile.",
      other:
        "Același ID de bloc apare de {count} de ori, așa că editorul nu poate deosebi blocurile.",
    },
    suggestion: "Rugați echipa tehnică să dea fiecărui bloc un ID propriu.",
  },
  "structure.section-column-mismatch": {
    message:
      "Această secțiune are un număr greșit de coloane: {actual} în loc de {expected} (aspect „{layout}”).",
    suggestion: "Alegeți alt număr de coloane, apoi pe cel dorit.",
  },
  "structure.nested-section": {
    message:
      "Această secțiune se află în altă secțiune, așa că va lipsi din e-mail.",
    suggestion: "Mutați-o deasupra sau dedesubtul celeilalte.",
  },
  "structure.empty-section": {
    message: "Secțiunea nu conține blocuri.",
    suggestion: "Eliminați-o sau adăugați conținut.",
  },
  "structure.empty-column": {
    message: "Coloana {columnIndex} din această secțiune este goală.",
    suggestion: "Adăugați conținut sau reduceți numărul de coloane.",
  },
  "structure.wrapper-color-over-background-image": {
    message:
      "În Outlook pentru Windows, culoarea de fundal a cadrului ascunde imaginea de fundal a acestei secțiuni.",
    suggestion: "Eliminați culoarea cadrului sau puneți imaginea pe cadru.",
  },
  "structure.nested-background-image": {
    message:
      "Atât secțiunea, cât și cadrul ei au imagini de fundal. Outlook pe Windows nu le poate suprapune și strică aspectul.",
    suggestion: "Păstrați imaginea într-un singur loc.",
  },
  "structure.hero-not-applied.columns": {
    message:
      "Un hero are nevoie de o singură coloană, așa că apare ca o secțiune obișnuită.",
    suggestion: "Dacă doriți un hero, treceți la o singură coloană.",
  },
  "structure.hero-not-applied.image": {
    message:
      "Un hero are nevoie de o imagine de fundal, așa că apare ca o secțiune obișnuită.",
    suggestion:
      "Adăugați o imagine de fundal sau setați înălțimea la „Potriviți la conținut”.",
  },
  "structure.hero-not-applied.size": {
    message:
      "Dimensiunea imaginii de fundal nu este cunoscută, așa că acest hero apare ca o secțiune obișnuită.",
    suggestion: "Setați o înălțime fixă pentru hero.",
  },
  "structure.column-widths-ignored.count": {
    message:
      "Sunt prea multe sau prea puține lățimi de coloane, așa că se aplică lățimile standard.",
    suggestion: "Introduceți câte o lățime pentru fiecare coloană.",
  },
  "structure.column-widths-ignored.value": {
    message:
      "Una dintre lățimile coloanelor nu este un număr mai mare decât 0, așa că se aplică lățimile standard.",
    suggestion: "Introduceți pentru fiecare coloană un număr mai mare decât 0.",
  },
  "structure.mobile-override-ignored.type": {
    message:
      "Acest tip de bloc nu are setarea {fields} pentru telefoane, așa că ea nu are efect.",
    suggestion:
      "O puteți lăsa așa sau puteți ruga echipa tehnică să o elimine.",
  },
  "structure.mobile-override-ignored.value": {
    message:
      "Setarea {fields} pentru telefoane nu poate fi folosită, așa că telefoanele afișează la fel ca un computer.",
    suggestion: "Introduceți-o din nou sau resetați-o.",
  },
  "structure.mobile-override-ignored.hero": {
    message:
      "Un hero păstrează aceeași spațiere pe telefoane, așa că această setare nu are efect.",
    suggestion: "Resetați spațierea pentru telefoane.",
  },
  "structure.social-icon-missing-image": {
    message:
      "Pictograma {iconIndex} nu are imagine, așa că va lipsi din e-mail.",
    suggestion:
      "Adăugați o imagine, alegeți o platformă sau eliminați pictograma.",
  },
  "structure.table-row-span-mismatch": {
    message:
      "Rândul {row} este mai scurt decât tabelul (coloane ocupate: {filled} din {columns}).",
    suggestion: "Adăugați celula lipsă sau refaceți tabelul.",
  },
};

export default ro;
