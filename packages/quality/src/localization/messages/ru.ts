import type en from "./en";

const ru: typeof en = {
  "localization.untranslated": {
    message: "Этот текст ещё не переведён ({field}).",
    suggestion:
      "Переведите его или оставьте как есть, тогда будет показан язык по умолчанию.",
  },
  "localization.stale": {
    message: "Исходный текст изменился после перевода ({field}).",
    suggestion: "Проверьте перевод, затем обновите или сохраните его.",
  },
  "localization.merge-tags-differ": {
    message:
      "Теги подстановки в этом переводе отличаются от оригинала ({field}).",
    suggestion: "Используйте те же теги столько же раз.",
  },
};

export default ru;
