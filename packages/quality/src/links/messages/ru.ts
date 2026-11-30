import type en from "./en";

const ru: typeof en = {
  "link.javascript-protocol": {
    message:
      "URL использует протокол «{protocol}:», который может выполнять произвольные скрипты и удаляется при отображении ради безопасности.",
    suggestion: "Замените его настоящей ссылкой или удалите URL.",
  },
  "link.unsupported-protocol": {
    message:
      "URL использует протокол «{protocol}», который не поддерживается большинством почтовых клиентов.",
    suggestion: "Используйте http, https, mailto, tel или sms.",
  },
  "link.malformed-mailto": {
    message: "Ссылка mailto: составлена неверно.",
    suggestion:
      "Укажите один адрес получателя перед параметрами запроса (например, mailto:hello@example.com).",
  },
  "link.malformed-tel": {
    message:
      "Ссылка tel: содержит символы кроме цифр, +, пробелов, дефисов, скобок и точек.",
    suggestion:
      "Используйте в номере телефона только цифры, +, пробелы, дефисы, скобки и точки.",
  },
  "link.localhost-or-staging": {
    message: "Хост URL «{host}» похож на адрес тестовой среды.",
    suggestion: "Перед отправкой замените его рабочим URL.",
  },
  "link.relative-url": {
    message:
      "URL «{url}» относительный. В отправленном письме нет адреса страницы, от которого можно его отсчитать, поэтому ссылка не работает.",
    suggestion: "Используйте абсолютный URL (https://…).",
  },
};

export default ru;
