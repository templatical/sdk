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
      "Tekst alternatywny tego obrazu z linkiem nie mówi, dokąd prowadzi link.",
    suggestion: "Napisz, co się otworzy, np. „Zobacz wiosenną promocję”.",
  },
  "a11y.heading-empty": {
    message: "Nagłówek jest pusty.",
    suggestion: "Dodaj tekst lub usuń blok.",
  },
  "a11y.heading-skip-level": {
    message: "Ten nagłówek przeskakuje z poziomu {from} na poziom {to}.",
    suggestion: "Schodź w dół o jeden poziom naraz.",
  },
  "a11y.heading-multiple-h1": {
    message: "Wiadomość ma więcej niż jeden nagłówek główny (poziom 1).",
    suggestion: "Użyj poziomu 1 tylko raz, dla najważniejszego nagłówka.",
  },
  "a11y.link-empty": {
    message: "Ten blok zawiera link bez tekstu.",
    suggestion: "Dodaj tekst linku, opisz jego obraz albo usuń link.",
  },
  "a11y.link-vague-text": {
    message: "Tekst linku „{text}” jest niejasny.",
    suggestion: "Opisz, dokąd prowadzi link.",
  },
  "a11y.link-href-empty": {
    message: "Link w tym bloku prowadzi donikąd.",
    suggestion: "Dodaj adres strony albo usuń link.",
  },
  "a11y.link-target-blank-no-rel": {
    message:
      'Linkowi, który otwiera nową kartę, brakuje ustawienia bezpieczeństwa (rel="noopener").',
    suggestion:
      "Zastosuj poprawkę, aby je dodać. Dla odbiorców nic się nie zmieni.",
  },
  "a11y.link-nested-anchor": {
    message:
      "Dwa linki nakładają się na siebie, więc odbiorca może trafić w niewłaściwe miejsce.",
    suggestion: "Usuń link i dodaj go raz.",
  },
  "a11y.text-all-caps": {
    message: "Długi tekst pisany wielkimi literami trudno się czyta.",
    suggestion: "Zapisz go zwykłymi literami.",
  },
  "a11y.text-justified": {
    message:
      "Wyjustowany tekst ma nierówne odstępy między wyrazami, przez co trudno się go czyta.",
    suggestion: "Wyrównaj go do lewej.",
  },
  "a11y.text-low-contrast": {
    message:
      "Ten nagłówek trudno odczytać, bo jego kolor jest zbyt podobny do tła (kontrast {ratio}).",
    suggestion:
      "Wybierz ciemniejszy lub jaśniejszy kolor, aby kontrast wynosił co najmniej {required}.",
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
    message: "Przycisk ma około {height}px wysokości, to mało dla palca.",
    suggestion: "Ustaw wysokość co najmniej {min}px.",
  },
  "a11y.button-low-contrast": {
    message:
      "Tekst przycisku trudno odczytać, bo jego kolor jest zbyt podobny do przycisku (kontrast {ratio}).",
    suggestion:
      "Wybierz ciemniejszy lub jaśniejszy kolor, aby kontrast wynosił co najmniej {required}.",
  },
  "a11y.missing-preheader": {
    message: "Tekst podglądu, widoczny po temacie wiadomości, jest pusty.",
    suggestion: "Wpisz jedno krótkie zdanie w ustawieniach szablonu.",
  },
  "a11y.social-icon-missing-alt": {
    message:
      "Ikona {iconIndex} nie ma tekstu alternatywnego, więc czytnik ekranu nie powie, dokąd prowadzi.",
    suggestion: "Dodaj nazwę, np. „Nasz podcast”.",
  },
};

export default pl;
