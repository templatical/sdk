import type en from "./en";

const pl: typeof en = {
  "a11y.img-missing-alt": {
    message: "Obraz nie ma tekstu alternatywnego.",
    suggestion: "Dodaj krótki opis lub oznacz obraz jako dekoracyjny.",
  },
  "a11y.img-alt-is-filename": {
    message: "Tekst alternatywny wygląda jak nazwa pliku („{alt}”).",
    suggestion: "Zastąp go krótkim opisem tego, co przedstawia obraz.",
  },
  "a11y.img-alt-too-long": {
    message: "Tekst alternatywny jest za długi (długość: {length}).",
    suggestion: "Skróć tekst alternatywny do co najwyżej {max} znaków.",
  },
  "a11y.img-decorative-needs-empty-alt": {
    message: "Obraz dekoracyjny ma tekst alternatywny.",
    suggestion:
      "Usuń tekst alternatywny albo wyłącz oznaczenie jako dekoracyjny.",
  },
  "a11y.img-linked-no-context": {
    message:
      "Tekst alternatywny obrazu z linkiem opisuje obraz, ale nie cel linku.",
    suggestion: "Wskaż, dokąd prowadzi link (np. „Kup w wiosennej promocji”).",
  },
  "a11y.heading-empty": {
    message: "Nagłówek jest pusty.",
    suggestion: "Dodaj tekst lub usuń blok.",
  },
  "a11y.heading-skip-level": {
    message: "Poziom nagłówka przeskakuje z H{from} na H{to}.",
    suggestion: "Zmieniaj poziom nagłówka o jeden stopień naraz.",
  },
  "a11y.heading-multiple-h1": {
    message: "Wiadomość zawiera więcej niż jeden nagłówek H1.",
    suggestion: "Użyj H1 tylko raz dla głównego nagłówka.",
  },
  "a11y.link-empty": {
    message: "Link w tym bloku nie ma tekstu ani opisanego obrazu.",
    suggestion: "Dodaj tekst linku lub opisz połączony obraz.",
  },
  "a11y.link-vague-text": {
    message: "Tekst linku „{text}” jest niejasny.",
    suggestion: "Opisz, dokąd prowadzi link.",
  },
  "a11y.link-href-empty": {
    message: "Link w tym bloku ma pusty adres href lub „#”.",
    suggestion: "Dodaj docelowy adres URL albo usuń link.",
  },
  "a11y.link-target-blank-no-rel": {
    message: 'Link otwiera się w nowej karcie, ale nie ma rel="noopener".',
    suggestion:
      'Dodaj rel="noopener", aby strona docelowa nie miała dostępu do window.opener.',
  },
  "a11y.link-nested-anchor": {
    message:
      "Link jest zagnieżdżony w innym linku. Zagnieżdżone linki są niepoprawnym HTML i mogą być różnie wyświetlane.",
    suggestion: "Zastąp je jednym linkiem.",
  },
  "a11y.text-all-caps": {
    message:
      "Długi tekst zapisany samymi wielkimi literami jest trudniejszy do czytania.",
    suggestion: "Stosuj zwykłą pisownię zdań.",
  },
  "a11y.text-justified": {
    message:
      "Justowanie tworzy nierówne odstępy między wyrazami, które utrudniają czytanie osobom z dysleksją lub słabym wzrokiem.",
    suggestion: "Wyrównaj tekst do lewej.",
  },
  "a11y.text-low-contrast": {
    message: "Kontrast nagłówka wynosi {ratio}:1.",
    suggestion:
      "Zwiększ kontrast do co najmniej {required}:1 zgodnie z WCAG AA.",
  },
  "a11y.text-too-small": {
    message: "Rozmiar tekstu: {size}px.",
    suggestion: "Zwiększ rozmiar do co najmniej {min}px.",
  },
  "a11y.button-vague-label": {
    message: "Etykieta przycisku „{text}” jest niejasna.",
    suggestion: "Opisz działanie przycisku.",
  },
  "a11y.button-touch-target": {
    message: "Przybliżona wysokość przycisku: {height}px.",
    suggestion:
      "Zwiększ ją do co najmniej {min}px, aby łatwiej było nacisnąć przycisk na telefonie.",
  },
  "a11y.button-low-contrast": {
    message: "Kontrast tekstu przycisku wynosi {ratio}:1.",
    suggestion:
      "Zwiększ kontrast do co najmniej {required}:1 zgodnie z WCAG AA.",
  },
  "a11y.missing-preheader": {
    message:
      "Brak tekstu podglądu, więc skrzynka odbiorcza pokaże fragment pierwszego bloku.",
    suggestion: "Dodaj tekst podglądu zapowiadający wiadomość.",
  },
  "a11y.social-icon-missing-alt": {
    message:
      "Ikona {iconIndex} jest niestandardowa i nie ma tekstu alternatywnego.",
    suggestion: "Dodaj tekst alternatywny. Obraz jest jedyną treścią linku.",
  },
};

export default pl;
