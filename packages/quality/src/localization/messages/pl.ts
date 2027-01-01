import type en from "./en";

const pl: typeof en = {
  "localization.untranslated": {
    message: "Ten tekst nie jest jeszcze przetłumaczony ({field}).",
    suggestion: "Przetłumacz go albo zostaw, a pojawi się język domyślny.",
  },
  "localization.stale": {
    message: "Tekst oryginalny zmienił się po przetłumaczeniu ({field}).",
    suggestion: "Sprawdź tłumaczenie i popraw je albo zachowaj.",
  },
  "localization.merge-tags-differ": {
    message:
      "Znaczniki scalania w tym tłumaczeniu różnią się od oryginału ({field}).",
    suggestion: "Użyj tych samych znaczników, tyle samo razy.",
  },
};

export default pl;
