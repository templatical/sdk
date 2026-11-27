import type en from "./en";

const pl: typeof en = {
  "link.javascript-protocol": {
    message:
      "Adres URL używa protokołu „{protocol}:”, który może uruchomić dowolny skrypt i jest usuwany podczas renderowania ze względów bezpieczeństwa.",
    suggestion: "Zastąp go prawdziwym linkiem lub usuń adres URL.",
  },
  "link.unsupported-protocol": {
    message:
      "Adres URL używa protokołu „{protocol}”, którego większość klientów poczty nie obsługuje.",
    suggestion: "Użyj http, https, mailto, tel lub sms.",
  },
  "link.malformed-mailto": {
    message: "Link mailto: jest niepoprawny.",
    suggestion:
      "Umieść jeden adres odbiorcy przed parametrami zapytania (np. mailto:hello@example.com).",
  },
  "link.malformed-tel": {
    message:
      "Link tel: zawiera znaki inne niż cyfry, +, spacje, łączniki, nawiasy lub kropki.",
    suggestion:
      "W numerze telefonu używaj tylko cyfr, +, spacji, łączników, nawiasów lub kropek.",
  },
  "link.localhost-or-staging": {
    message: "Host adresu URL „{host}” wygląda na adres środowiska testowego.",
    suggestion: "Przed wysyłką zastąp go adresem produkcyjnym.",
  },
  "link.relative-url": {
    message:
      "Adres URL „{url}” jest względny. Wysłana wiadomość nie ma adresu strony, względem którego można go rozwiązać, więc link nie zadziała.",
    suggestion: "Użyj bezwzględnego adresu URL (https://…).",
  },
};

export default pl;
