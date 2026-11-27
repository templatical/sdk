import type en from "./en";

const pl: typeof en = {
  "localization.untranslated": {
    message: "Pole {field} nie ma tłumaczenia.",
    suggestion:
      "Przetłumacz {field} lub zachowaj język domyślny jako wersję zapasową.",
  },
  "localization.stale": {
    message: "Tłumaczenie pola {field} jest nieaktualne.",
    suggestion:
      "Porównaj {field} z językiem domyślnym i zaktualizuj albo zachowaj tłumaczenie.",
  },
  "localization.merge-tags-differ": {
    message:
      "Znaczniki scalania w polu {field} różnią się od języka domyślnego.",
    suggestion:
      "Zachowaj w {field} te same znaczniki scalania i liczbę ich wystąpień.",
  },
};

export default pl;
