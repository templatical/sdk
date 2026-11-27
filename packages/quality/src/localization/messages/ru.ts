import type en from "./en";

const ru: typeof en = {
  "localization.untranslated": {
    message: "Поле {field} не переведено.",
    suggestion:
      "Переведите {field} или оставьте язык по умолчанию в качестве запасного варианта.",
  },
  "localization.stale": {
    message: "Перевод поля {field} устарел.",
    suggestion:
      "Сравните {field} с языком по умолчанию и обновите перевод при необходимости.",
  },
  "localization.merge-tags-differ": {
    message:
      "Теги подстановки в поле {field} отличаются от языка по умолчанию.",
    suggestion:
      "Сохраните в {field} те же теги подстановки и число их вхождений.",
  },
};

export default ru;
