import type en from "./en";

const ro: typeof en = {
  "structure.color-invalid": {
    message: "Câmpul de culoare {field} nu poate fi citit.",
    suggestion:
      "Folosește o culoare hex, RGB sau o culoare CSS denumită ori elimină câmpul.",
  },
  "structure.color-non-canonical": {
    message: "Câmpul de culoare {field} nu are forma canonică.",
    suggestion: "Aplică remedierea pentru a salva culoarea canonică.",
  },
  "structure.color-alpha": {
    message:
      "Câmpul de culoare {field} are transparență parțială. Se afișează uniform numai unde clientul de e-mail acceptă canalul alfa.",
    suggestion: "Alege o culoare hex opacă pentru afișare uniformă.",
  },
  "structure.duplicate-block-id": {
    message: {
      one: "Același ID de bloc apare în arbore ({count} apariție).",
      few: "{count} apariții ale aceluiași ID de bloc în arbore.",
      other: "{count} de apariții ale aceluiași ID de bloc în arbore.",
    },
    suggestion: "Atribuiți fiecărui bloc un ID unic.",
  },
  "structure.section-column-mismatch": {
    message:
      "Secțiunea folosește aspectul „{layout}” (număr așteptat de coloane: {expected}), dar are alt număr ({actual}).",
    suggestion:
      "Restabiliți numărul de coloane ({expected}) sau alegeți un aspect potrivit.",
  },
  "structure.nested-section": {
    message:
      "O secțiune se află în interiorul alteia. Secțiunile nu pot fi imbricate; redarea va fi greșită.",
    suggestion: "Mutați secțiunea interioară în afara celei principale.",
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
      "Outlook pe Windows afișează culoarea de fundal a containerului peste imaginea de fundal a secțiunii.",
    suggestion:
      "Eliminați culoarea containerului sau puneți imaginea pe container.",
  },
  "structure.nested-background-image": {
    message:
      "Atât secțiunea, cât și containerul ei au imagini de fundal. Outlook pe Windows nu le poate suprapune și strică aspectul.",
    suggestion: "Păstrați imaginea într-un singur loc.",
  },
  "structure.hero-not-applied.columns": {
    message:
      "Modul de evidențiere necesită o secțiune cu o coloană, așa că această secțiune apare normal.",
    suggestion: "Reveniți la o coloană sau dezactivați modul de evidențiere.",
  },
  "structure.hero-not-applied.image": {
    message:
      "Modul de evidențiere necesită o imagine de fundal, așa că această secțiune apare normal.",
    suggestion:
      "Adăugați o imagine de fundal sau dezactivați modul de evidențiere.",
  },
  "structure.hero-not-applied.size": {
    message:
      "Modul de evidențiere nu poate potrivi forma imaginii de fundal, deoarece dimensiunea ei este necunoscută (URL cu etichetă de îmbinare sau imagine nemăsurată). Secțiunea apare normal.",
    suggestion: "Setați o înălțime fixă sau specificați dimensiunile imaginii.",
  },
  "structure.column-widths-ignored.count": {
    message:
      "Lățimile coloanelor nu corespund numărului de coloane, așa că se folosește împărțirea din aspect.",
    suggestion:
      "Indicați o lățime pentru fiecare coloană sau eliminați lățimile.",
  },
  "structure.column-widths-ignored.value": {
    message:
      "Una dintre lățimile coloanelor nu este un număr finit mai mare decât zero, așa că se folosește împărțirea din aspect.",
    suggestion:
      "Folosiți un număr pozitiv pentru fiecare coloană sau eliminați lățimile.",
  },
  "structure.mobile-override-ignored.type": {
    message:
      "Setarea mobilă {fields} nu se aplică acestui tip de bloc, așa că telefoanele o ignoră.",
    suggestion: "Eliminați-o din setările mobile ale blocului.",
  },
  "structure.mobile-override-ignored.value": {
    message:
      "Setarea mobilă {fields} nu are o valoare validă, așa că telefoanele afișează valoarea de pe desktop.",
    suggestion:
      "Folosiți o dimensiune a fontului mai mare decât zero, left, center sau right, ori o spațiere cu toate cele patru laturi.",
  },
  "structure.mobile-override-ignored.hero": {
    message:
      "Un hero își păstrează spațierea de pe desktop pe telefoane, deoarece spațierea îi stabilește dimensiunea.",
    suggestion: "Eliminați spațierea mobilă sau dezactivați modul hero.",
  },
  "structure.social-icon-missing-image": {
    message: "Pictograma {iconIndex} este personalizată și nu are imagine.",
    suggestion:
      "Adăugați un URL de imagine, alegeți o platformă sau eliminați pictograma.",
  },
  "structure.table-row-span-mismatch": {
    message:
      "Rândul {row} se termină înainte de marginea tabelului: celulele lui acoperă {filled}, tabelul {columns}.",
    suggestion:
      "Adăugați o celulă sau lărgiți extinderea unei celule, astfel încât rândul să ocupe toate coloanele.",
  },
};

export default ro;
