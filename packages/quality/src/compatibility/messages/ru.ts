import type en from "./en";

const ru: typeof en = {
  templates: {
    unsupported: "{feature} не работает в {unsupported}.",
    partial: "{feature} работает в {partial} лишь частично.",
    mixed:
      "{feature} не работает в {unsupported} и работает в {partial} лишь частично.",
  },
  more: "ещё {n}",
  features: {
    "css-display-flex": {
      feature: "Макет Flex ({excerpt})",
      suggestion: "Разместите содержимое в секции со столбцами или в таблице.",
    },
    "css-display-grid": {
      feature: "Макет Grid ({excerpt})",
      suggestion: "Разместите содержимое в секции со столбцами или в таблице.",
    },
    "css-position": {
      feature: "position: {value}",
      suggestion:
        "Уберите позиционирование и разместите содержимое в секции со столбцами или в таблице.",
    },
    "css-variables": {
      feature: "Переменная CSS (var(--…))",
      suggestion: "Укажите значение напрямую вместо var(--…).",
    },
    "css-at-import": {
      feature: "Правило @import",
      suggestion: "Поместите правила прямо в атрибуты style.",
    },
    "html-link": {
      feature: 'Внешняя таблица стилей (<link rel="stylesheet">)',
      suggestion: "Поместите стили прямо в атрибуты style.",
    },
    "html-style": {
      feature: "Элемент <style> в теле письма",
      suggestion: "Поместите правила прямо в атрибуты style.",
    },
    "html-svg": {
      feature: "Встроенный элемент <svg>",
      suggestion: "Используйте вместо него изображение PNG или JPEG.",
    },
    "html-form": {
      feature: "Форма (<form>, <input>, <select> или <textarea>)",
      suggestion: "Дайте ссылку на форму на веб-странице.",
    },
    "html-object": {
      feature: "Элемент <object>",
      suggestion: "Используйте изображение со ссылкой на содержимое.",
    },
    "html-video": {
      feature: "Элемент <video>",
      suggestion: "Используйте блок «Видео» с миниатюрой-ссылкой.",
    },
    "html-audio": {
      feature: "Элемент <audio>",
      suggestion: "Дайте ссылку на аудиофайл или страницу воспроизведения.",
    },
    "css-width": {
      feature: "width у элемента <{tag}>",
      suggestion:
        "Задайте ширину ячейки таблицы или используйте атрибут width у изображения.",
    },
    "css-max-width": {
      feature: "max-width у элемента <{tag}>",
      suggestion: "Задайте max-width у таблицы.",
    },
    "css-float": {
      feature: "Правило float ({excerpt}, источник: {tag})",
      suggestion:
        "Используйте align у таблицы или изображения либо секцию со столбцами.",
    },
    "css-background-image": {
      feature: "Фоновое изображение без запасного цвета",
      suggestion:
        "Добавьте background-color (или bgcolor), чтобы текст остался читаемым.",
    },
    "image-base64": {
      feature: "Изображение Base64 ({excerpt})",
      suggestion: "Загрузите изображение и используйте его URL.",
    },
  },
  hand: {
    "compat.html-script": {
      message:
        "Почтовые клиенты не выполняют JavaScript, поэтому элемент <script> не работает.",
      suggestion: "Удалите элемент <script>.",
    },
    "compat.html-iframe": {
      message:
        "Большинство почтовых клиентов блокируют элементы <iframe>, поэтому содержимое не появится.",
      suggestion: "Дайте ссылку на содержимое, например через изображение.",
    },
    "compat.gmail-clipping": {
      message:
        "Размер HTML этого письма: {size} КБ. Gmail обрезает письма размером более 102 КБ и показывает остаток только после нажатия; сервисы рассылки добавляют отслеживающие ссылки до измерения размера.",
      suggestion:
        "Уменьшите размер менее чем до {max} КБ: сократите содержимое, перенесите длинные разделы на веб-страницу или замените изображения Base64 размещёнными файлами.",
    },
  },
};

export default ru;
