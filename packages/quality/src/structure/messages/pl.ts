import type en from "./en";

const pl: typeof en = {
  "structure.color-invalid": {
    message: "Nie można odczytać koloru ({field}).",
    suggestion: "Wybierz go ponownie.",
  },
  "structure.color-non-canonical": {
    message: "Kolor jest zapisany w nietypowy sposób ({field}).",
    suggestion: "Zastosuj poprawkę. Kolor będzie wyglądał tak samo.",
  },
  "structure.color-alpha": {
    message:
      "Kolor jest częściowo przezroczysty ({field}), więc w różnych programach pocztowych może wyglądać inaczej.",
    suggestion: "Wybierz pełny kolor.",
  },
  "structure.duplicate-block-id": {
    message: {
      one: "To samo ID bloku występuje {count} raz, więc edytor nie może odróżnić bloków.",
      few: "To samo ID bloku występuje {count} razy, więc edytor nie może odróżnić bloków.",
      many: "To samo ID bloku występuje {count} razy, więc edytor nie może odróżnić bloków.",
      other:
        "To samo ID bloku występuje {count} razy, więc edytor nie może odróżnić bloków.",
    },
    suggestion:
      "Poproś zespół techniczny o nadanie każdemu blokowi własnego ID.",
  },
  "structure.section-column-mismatch": {
    message:
      "Ta sekcja ma niewłaściwą liczbę kolumn: {actual} zamiast {expected} (układ „{layout}”).",
    suggestion: "Wybierz inną liczbę kolumn, a potem właściwą.",
  },
  "structure.nested-section": {
    message:
      "Ta sekcja znajduje się w innej sekcji, więc zabraknie jej w wiadomości.",
    suggestion: "Przenieś ją nad lub pod tę drugą.",
  },
  "structure.empty-section": {
    message: "Sekcja nie zawiera bloków.",
    suggestion: "Usuń ją lub dodaj treść.",
  },
  "structure.empty-column": {
    message: "Kolumna {columnIndex} w tej sekcji jest pusta.",
    suggestion: "Dodaj treść lub zmniejsz liczbę kolumn.",
  },
  "structure.wrapper-color-over-background-image": {
    message:
      "W programie Outlook w systemie Windows kolor tła kontenera zasłania obraz tła tej sekcji.",
    suggestion: "Usuń kolor tła kontenera albo umieść obraz w kontenerze.",
  },
  "structure.nested-background-image": {
    message:
      "Ta sekcja i jej kontener mają obrazy tła. Outlook w systemie Windows nie potrafi ich nałożyć i zaburza układ.",
    suggestion: "Pozostaw obraz tła tylko w jednym miejscu.",
  },
  "structure.hero-not-applied.columns": {
    message:
      "Sekcja główna wymaga jednej kolumny, dlatego wygląda jak zwykła sekcja.",
    suggestion: "Ustaw jedną kolumnę albo wyłącz sekcję główną.",
  },
  "structure.hero-not-applied.image": {
    message:
      "Sekcja główna wymaga obrazu tła, dlatego wygląda jak zwykła sekcja.",
    suggestion: "Dodaj obraz tła albo wyłącz sekcję główną.",
  },
  "structure.hero-not-applied.size": {
    message:
      "Rozmiar obrazu tła nie jest znany, dlatego sekcja główna wygląda jak zwykła sekcja.",
    suggestion: "Ustaw dla niej stałą wysokość.",
  },
  "structure.column-widths-ignored.count": {
    message:
      "Podano za dużo lub za mało szerokości kolumn, dlatego obowiązują standardowe.",
    suggestion: "Wpisz jedną szerokość dla każdej kolumny.",
  },
  "structure.column-widths-ignored.value": {
    message:
      "Jedna z szerokości kolumn nie jest liczbą większą od 0, dlatego obowiązują standardowe.",
    suggestion: "Wpisz dla każdej kolumny liczbę większą od 0.",
  },
  "structure.mobile-override-ignored.type": {
    message:
      "Ten rodzaj bloku nie ma ustawienia {fields} dla telefonów, więc nie działa ono.",
    suggestion:
      "Możesz je zostawić albo poprosić zespół techniczny o usunięcie.",
  },
  "structure.mobile-override-ignored.value": {
    message:
      "Ustawienia {fields} dla telefonów nie można użyć, więc telefony pokazują to samo co komputery.",
    suggestion: "Wpisz je ponownie albo zresetuj.",
  },
  "structure.mobile-override-ignored.hero": {
    message:
      "Sekcja główna zachowuje na telefonach ten sam odstęp wewnętrzny, więc to ustawienie nie działa.",
    suggestion: "Zresetuj odstęp dla telefonów albo wyłącz sekcję główną.",
  },
  "structure.social-icon-missing-image": {
    message:
      "Ikona {iconIndex} nie ma obrazu, więc zabraknie jej w wiadomości.",
    suggestion: "Dodaj obraz, wybierz platformę albo usuń ikonę.",
  },
  "structure.table-row-span-mismatch": {
    message:
      "Wiersz {row} jest krótszy niż tabela (wypełnione kolumny: {filled} z {columns}).",
    suggestion: "Dodaj brakującą komórkę albo utwórz tabelę od nowa.",
  },
};

export default pl;
