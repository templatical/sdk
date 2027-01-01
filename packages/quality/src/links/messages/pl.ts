import type en from "./en";

const pl: typeof en = {
  "link.javascript-protocol": {
    message:
      "Ten link zawiera kod programu („{protocol}:”) i ze względów bezpieczeństwa zostanie usunięty przed wysyłką.",
    suggestion: "Wpisz adres strony albo usuń link.",
  },
  "link.unsupported-protocol": {
    message:
      "Większość programów pocztowych nie otwiera linków zaczynających się od „{protocol}:”.",
    suggestion: "Zacznij link od https:, mailto:, tel: lub sms:.",
  },
  "link.malformed-mailto": {
    message: "Adres e-mail w tym linku jest niepełny lub zawiera literówkę.",
    suggestion: "Zapisz go tak: mailto:hello@example.com",
  },
  "link.malformed-tel": {
    message: "Numeru telefonu w tym linku nie można wybrać.",
    suggestion: "Zapisz go tak: tel:+4930123456",
  },
  "link.localhost-or-staging": {
    message:
      "{host} wygląda na stronę testową, której odbiorcy mogą nie otworzyć.",
    suggestion: "Użyj adresu publicznej strony.",
  },
  "link.relative-url": {
    message:
      "Adres „{url}” jest niepełny, więc link nie zadziała w wiadomości.",
    suggestion: "Użyj pełnego adresu, zaczynającego się od https://",
  },
};

export default pl;
