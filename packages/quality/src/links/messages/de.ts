import type en from "./en";

const de: typeof en = {
  "link.javascript-protocol": {
    message:
      "Dieser Link enthält Programmcode („{protocol}:“) und wird vor dem Versand aus Sicherheitsgründen entfernt.",
    suggestion: "Gib eine Webadresse ein oder entferne den Link.",
  },
  "link.unsupported-protocol": {
    message:
      "Die meisten E-Mail-Programme öffnen keine Links, die mit „{protocol}:“ beginnen.",
    suggestion: "Beginne den Link mit https:, mailto:, tel: oder sms:.",
  },
  "link.malformed-mailto": {
    message:
      "Die E-Mail-Adresse in diesem Link ist unvollständig oder enthält einen Tippfehler.",
    suggestion: "Schreibe sie so: mailto:hello@example.com",
  },
  "link.malformed-tel": {
    message: "Die Telefonnummer in diesem Link lässt sich nicht wählen.",
    suggestion: "Schreibe sie so: tel:+4930123456",
  },
  "link.localhost-or-staging": {
    message:
      "{host} sieht nach einer Testseite aus, die sich für die Leser vielleicht nicht öffnen lässt.",
    suggestion: "Verwende die Adresse der öffentlichen Website.",
  },
  "link.relative-url": {
    message:
      "Die Adresse „{url}“ ist unvollständig, deshalb funktioniert der Link in einer E-Mail nicht.",
    suggestion: "Verwende die ganze Adresse, mit https:// am Anfang.",
  },
};

export default de;
