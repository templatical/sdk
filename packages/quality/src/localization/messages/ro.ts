import type en from "./en";

const ro: typeof en = {
  "localization.untranslated": {
    message: "Acest text nu este încă tradus ({field}).",
    suggestion:
      "Traduceți-l sau lăsați-l așa, iar cititorii vor vedea limba implicită.",
  },
  "localization.stale": {
    message: "Textul original s-a schimbat după traducere ({field}).",
    suggestion: "Verificați traducerea, apoi actualizați-o sau păstrați-o.",
  },
  "localization.merge-tags-differ": {
    message:
      "Etichetele de îmbinare din această traducere diferă de original ({field}).",
    suggestion: "Folosiți aceleași etichete, de același număr de ori.",
  },
};

export default ro;
