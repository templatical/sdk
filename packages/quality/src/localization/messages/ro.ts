import type en from "./en";

const ro: typeof en = {
  "localization.untranslated": {
    message: "Câmpul {field} nu are traducere.",
    suggestion:
      "Traduceți {field} sau păstrați limba implicită ca alternativă.",
  },
  "localization.stale": {
    message: "Traducerea câmpului {field} nu mai este actuală.",
    suggestion:
      "Comparați {field} cu limba implicită și actualizați sau păstrați traducerea.",
  },
  "localization.merge-tags-differ": {
    message: "Etichetele de îmbinare din {field} diferă de limba implicită.",
    suggestion:
      "Păstrați în {field} aceleași etichete de îmbinare și același număr de apariții.",
  },
};

export default ro;
