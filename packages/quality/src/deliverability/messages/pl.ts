import type en from "./en";

const pl: typeof en = {
  "deliverability.link-text-domain-mismatch": {
    message:
      "Tekst linku wskazuje {textHost}, ale link prowadzi do {linkHost}. Filtry antyspamowe mogą uznać to za phishing.",
    suggestion:
      "Dopasuj tekst do adresu docelowego albo użyj słów zamiast adresu.",
  },
  "deliverability.url-shortener": {
    message:
      "Ten link prowadzi przez skracacz adresów {host}. Filtry antyspamowe podchodzą do takich linków podejrzliwie, ponieważ ukrywają cel.",
    suggestion: "Podaj bezpośredni link do strony docelowej.",
  },
  "deliverability.ip-address-url": {
    message:
      "Ten link prowadzi do adresu IP {host} zamiast do domeny. Filtry antyspamowe mogą oznaczyć go jako spam.",
    suggestion: "Podaj link do swojej domeny.",
  },
  "deliverability.low-text": {
    message: {
      one: "Ta wiadomość zawiera obrazy, ale tylko {count} znak tekstu (minimum: {min}). Niektóre filtry antyspamowe oceniają takie wiadomości negatywnie, a osoby z wyłączonymi obrazami prawie nic nie widzą.",
      few: "Ta wiadomość zawiera obrazy, ale tylko {count} znaki tekstu (minimum: {min}). Niektóre filtry antyspamowe oceniają takie wiadomości negatywnie, a osoby z wyłączonymi obrazami prawie nic nie widzą.",
      many: "Ta wiadomość zawiera obrazy, ale tylko {count} znaków tekstu (minimum: {min}). Niektóre filtry antyspamowe oceniają takie wiadomości negatywnie, a osoby z wyłączonymi obrazami prawie nic nie widzą.",
      other:
        "Ta wiadomość zawiera obrazy, ale tylko {count} znaku tekstu (minimum: {min}). Niektóre filtry antyspamowe oceniają takie wiadomości negatywnie, a osoby z wyłączonymi obrazami prawie nic nie widzą.",
    },
    suggestion: "Dodaj tekst przekazujący treść wiadomości.",
  },
};

export default pl;
