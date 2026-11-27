import type en from "./en";

const ro: typeof en = {
  "link.javascript-protocol": {
    message:
      "URL-ul folosește protocolul „{protocol}:”, care poate rula scripturi arbitrare și este eliminat la redare din motive de securitate.",
    suggestion: "Înlocuiește-l cu un link real sau elimină URL-ul.",
  },
  "link.unsupported-protocol": {
    message:
      "URL-ul folosește protocolul „{protocol}”, neacceptat de majoritatea clienților de e-mail.",
    suggestion: "Folosește http, https, mailto, tel sau sms.",
  },
  "link.malformed-mailto": {
    message: "Linkul mailto: este incorect.",
    suggestion:
      "Pune o singură adresă de destinatar înaintea parametrilor (de ex. mailto:hello@example.com).",
  },
  "link.malformed-tel": {
    message:
      "Linkul tel: conține alte caractere decât cifre, +, spații, cratime, paranteze sau puncte.",
    suggestion:
      "Folosește în numărul de telefon doar cifre, +, spații, cratime, paranteze sau puncte.",
  },
  "link.localhost-or-staging": {
    message: "Gazda URL „{host}” corespunde unui mediu de testare.",
    suggestion: "Înlocuiește-o cu URL-ul de producție înainte de trimitere.",
  },
  "link.relative-url": {
    message:
      "URL-ul „{url}” este relativ. Un e-mail trimis nu are o adresă de pagină față de care să fie rezolvat, așa că linkul nu va funcționa.",
    suggestion: "Folosește un URL absolut (https://…).",
  },
};

export default ro;
