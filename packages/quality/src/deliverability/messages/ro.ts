import type en from "./en";

const ro: typeof en = {
  "deliverability.link-text-domain-mismatch": {
    message:
      "Textul linkului arată {textHost}, dar linkul duce la {linkHost}. Filtrele antispam pot considera astfel de linkuri phishing.",
    suggestion:
      "Faceți ca textul să corespundă destinației sau folosiți cuvinte în loc de adresă.",
  },
  "deliverability.url-shortener": {
    message:
      "Acest link trece prin serviciul de scurtare {host}. Filtrele antispam suspectează linkurile scurtate deoarece ascund destinația.",
    suggestion: "Trimiteți direct la destinație.",
  },
  "deliverability.ip-address-url": {
    message:
      "Acest link duce la adresa IP {host}, nu la un domeniu. Filtrele antispam pot marca astfel de linkuri ca spam.",
    suggestion: "Folosiți un link către domeniul dumneavoastră.",
  },
  "deliverability.low-text": {
    message: {
      one: "Acest e-mail conține imagini, dar numai {count} caracter de text (minimum: {min}). Unele filtre antispam penalizează mesajele cu prea puțin text, iar cititorii care blochează imaginile nu văd aproape nimic.",
      few: "Acest e-mail conține imagini, dar numai {count} caractere de text (minimum: {min}). Unele filtre antispam penalizează mesajele cu prea puțin text, iar cititorii care blochează imaginile nu văd aproape nimic.",
      other:
        "Acest e-mail conține imagini, dar numai {count} de caractere de text (minimum: {min}). Unele filtre antispam penalizează mesajele cu prea puțin text, iar cititorii care blochează imaginile nu văd aproape nimic.",
    },
    suggestion: "Adăugați text care transmite mesajul.",
  },
};

export default ro;
