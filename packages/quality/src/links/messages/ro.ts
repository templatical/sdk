import type en from "./en";

const ro: typeof en = {
  "link.javascript-protocol": {
    message:
      "Acest link conține cod de program („{protocol}:”) și este eliminat din motive de siguranță înainte de trimitere.",
    suggestion: "Introduceți o adresă web sau eliminați linkul.",
  },
  "link.unsupported-protocol": {
    message:
      "Majoritatea aplicațiilor de e-mail nu deschid linkuri care încep cu „{protocol}:”.",
    suggestion: "Începeți linkul cu https:, mailto:, tel: sau sms:.",
  },
  "link.malformed-mailto": {
    message:
      "Adresa de e-mail din acest link este incompletă sau are o greșeală de scriere.",
    suggestion: "Scrieți-o așa: mailto:hello@example.com",
  },
  "link.malformed-tel": {
    message: "Numărul de telefon din acest link nu poate fi format.",
    suggestion: "Scrieți-l așa: tel:+4930123456",
  },
  "link.localhost-or-staging": {
    message:
      "{host} pare un site de test pe care cititorii s-ar putea să nu îl poată deschide.",
    suggestion: "Folosiți adresa site-ului public.",
  },
  "link.relative-url": {
    message:
      "Adresa „{url}” este incompletă, așa că linkul nu va funcționa într-un e-mail.",
    suggestion: "Folosiți adresa întreagă, care începe cu https://",
  },
};

export default ro;
