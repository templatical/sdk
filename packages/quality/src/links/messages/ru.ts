import type en from "./en";

const ru: typeof en = {
  "link.javascript-protocol": {
    message:
      "Эта ссылка содержит программный код («{protocol}:») и ради безопасности удаляется перед отправкой.",
    suggestion: "Введите адрес страницы или удалите ссылку.",
  },
  "link.unsupported-protocol": {
    message:
      "Большинство почтовых программ не открывают ссылки, которые начинаются с «{protocol}:».",
    suggestion: "Начните ссылку с https:, mailto:, tel: или sms:.",
  },
  "link.malformed-mailto": {
    message:
      "Адрес электронной почты в этой ссылке неполный или содержит опечатку.",
    suggestion: "Напишите его так: mailto:hello@example.com",
  },
  "link.malformed-tel": {
    message: "Номер телефона в этой ссылке нельзя набрать.",
    suggestion: "Напишите его так: tel:+4930123456",
  },
  "link.localhost-or-staging": {
    message:
      "{host} похож на тестовый сайт, который читатели, возможно, не смогут открыть.",
    suggestion: "Используйте адрес общедоступного сайта.",
  },
  "link.relative-url": {
    message: "Адрес «{url}» неполный, поэтому в письме ссылка не сработает.",
    suggestion: "Укажите полный адрес, начиная с https://",
  },
};

export default ru;
