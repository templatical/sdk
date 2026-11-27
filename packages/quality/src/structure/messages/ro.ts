import type en from "./en";

const ro: typeof en = {
  "structure.duplicate-block-id": {
    message: {
      one: "Același ID de bloc apare în arbore ({count} apariție).",
      few: "{count} apariții ale aceluiași ID de bloc în arbore.",
      other: "{count} de apariții ale aceluiași ID de bloc în arbore.",
    },
    suggestion: "Atribuie fiecărui bloc un ID unic.",
  },
  "structure.section-column-mismatch": {
    message:
      "Secțiunea folosește aspectul „{layout}” (număr așteptat de coloane: {expected}), dar are alt număr ({actual}).",
    suggestion:
      "Restabilește numărul de coloane ({expected}) sau alege un aspect potrivit.",
  },
  "structure.nested-section": {
    message:
      "O secțiune se află în interiorul alteia. Secțiunile nu pot fi imbricate; redarea va fi greșită.",
    suggestion: "Mută secțiunea interioară în afara celei principale.",
  },
  "structure.empty-section": {
    message: "Secțiunea nu conține blocuri.",
    suggestion: "Elimin-o sau adaugă conținut.",
  },
  "structure.empty-column": {
    message: "Coloana {columnIndex} din această secțiune este goală.",
    suggestion: "Adaugă conținut sau redu numărul de coloane.",
  },
  "structure.wrapper-color-over-background-image": {
    message:
      "Outlook pe Windows afișează culoarea de fundal a containerului peste imaginea de fundal a secțiunii.",
    suggestion:
      "Elimină culoarea containerului sau pune imaginea pe container.",
  },
  "structure.nested-background-image": {
    message:
      "Atât secțiunea, cât și containerul ei au imagini de fundal. Outlook pe Windows nu le poate suprapune și strică aspectul.",
    suggestion: "Păstrează imaginea într-un singur loc.",
  },
  "structure.hero-not-applied.columns": {
    message:
      "Modul de evidențiere necesită o secțiune cu o coloană, așa că această secțiune apare normal.",
    suggestion: "Revino la o coloană sau dezactivează modul de evidențiere.",
  },
  "structure.hero-not-applied.image": {
    message:
      "Modul de evidențiere necesită o imagine de fundal, așa că această secțiune apare normal.",
    suggestion:
      "Adaugă o imagine de fundal sau dezactivează modul de evidențiere.",
  },
  "structure.hero-not-applied.size": {
    message:
      "Modul de evidențiere nu poate potrivi forma imaginii de fundal, deoarece dimensiunea ei este necunoscută (URL cu etichetă de îmbinare sau imagine nemăsurată). Secțiunea apare normal.",
    suggestion: "Setează o înălțime fixă sau specifică dimensiunile imaginii.",
  },
  "structure.column-widths-ignored.count": {
    message:
      "Lățimile coloanelor nu corespund numărului de coloane, așa că se folosește împărțirea din aspect.",
    suggestion: "Indică o lățime pentru fiecare coloană sau elimină lățimile.",
  },
  "structure.column-widths-ignored.value": {
    message:
      "Una dintre lățimile coloanelor nu este un număr finit mai mare decât zero, așa că se folosește împărțirea din aspect.",
    suggestion:
      "Folosește un număr pozitiv pentru fiecare coloană sau elimină lățimile.",
  },
  "structure.social-icon-missing-image": {
    message: "Pictograma {iconIndex} este personalizată și nu are imagine.",
    suggestion:
      "Adaugă un URL de imagine, alege o platformă sau elimină pictograma.",
  },
};

export default ro;
