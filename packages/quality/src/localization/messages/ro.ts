import type en from "./en";

const ro: typeof en = {
  "localization.untranslated": {
    message: "Câmpul {field} nu are traducere.",
    suggestion: "Tradu {field} sau păstrează limba implicită ca alternativă.",
  },
  "localization.stale": {
    message: "Traducerea câmpului {field} nu mai este actuală.",
    suggestion:
      "Compară {field} cu limba implicită și actualizează sau păstrează traducerea.",
  },
  "localization.merge-tags-differ": {
    message: "Etichetele de îmbinare din {field} diferă de limba implicită.",
    suggestion:
      "Păstrează în {field} aceleași etichete de îmbinare și același număr de apariții.",
  },
};

export default ro;
