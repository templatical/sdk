import type en from "./en";

const pl: typeof en = {
  "structure.duplicate-block-id": {
    message: {
      one: "Identyfikator bloku występuje w drzewie {count} raz.",
      few: "{count} wystąpienia tego samego identyfikatora bloku w drzewie.",
      many: "{count} wystąpień tego samego identyfikatora bloku w drzewie.",
      other: "{count} wystąpienia tego samego identyfikatora bloku w drzewie.",
    },
    suggestion: "Nadaj każdemu blokowi unikalny identyfikator.",
  },
  "structure.section-column-mismatch": {
    message:
      "Sekcja używa układu „{layout}” (oczekiwana liczba kolumn: {expected}), ale ma inną liczbę ({actual}).",
    suggestion:
      "Przywróć liczbę kolumn ({expected}) lub wybierz pasujący układ.",
  },
  "structure.nested-section": {
    message:
      "Sekcja jest zagnieżdżona w innej sekcji. Sekcji nie można zagnieżdżać; renderowanie może być niepoprawne.",
    suggestion: "Przenieś wewnętrzną sekcję poza nadrzędną.",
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
      "Outlook w systemie Windows przykrywa obraz tła tej sekcji kolorem tła kontenera.",
    suggestion: "Usuń kolor kontenera lub przenieś na niego obraz.",
  },
  "structure.nested-background-image": {
    message:
      "Ta sekcja i jej kontener mają obrazy tła. Outlook w systemie Windows nie potrafi ich nałożyć i zaburza układ.",
    suggestion: "Pozostaw obraz tła tylko w jednym miejscu.",
  },
  "structure.hero-not-applied.columns": {
    message:
      "Tryb wyróżnionej sekcji wymaga jednej kolumny, więc ta sekcja jest wyświetlana normalnie.",
    suggestion: "Wybierz układ jednokolumnowy albo wyłącz tryb wyróżnienia.",
  },
  "structure.hero-not-applied.image": {
    message:
      "Tryb wyróżnionej sekcji wymaga obrazu tła, więc ta sekcja jest wyświetlana normalnie.",
    suggestion: "Dodaj obraz tła albo wyłącz tryb wyróżnienia.",
  },
  "structure.hero-not-applied.size": {
    message:
      "Nie można dopasować trybu wyróżnionej sekcji, ponieważ rozmiar obrazu tła jest nieznany (adres ze znacznikiem scalania lub obraz bez zmierzonych wymiarów). Sekcja jest wyświetlana normalnie.",
    suggestion: "Ustaw stałą wysokość sekcji lub podaj wymiary pliku obrazu.",
  },
  "structure.column-widths-ignored.count": {
    message:
      "Szerokości kolumn nie pasują do liczby kolumn sekcji, więc zostanie użyty podział układu.",
    suggestion: "Podaj szerokość dla każdej kolumny albo usuń szerokości.",
  },
  "structure.column-widths-ignored.value": {
    message:
      "Jedna z szerokości kolumn nie jest skończoną liczbą większą od zera, więc zostanie użyty podział układu.",
    suggestion:
      "Podaj dodatnią liczbę dla każdej kolumny albo usuń szerokości.",
  },
  "structure.social-icon-missing-image": {
    message: "Ikona {iconIndex} jest niestandardowa i nie ma obrazu.",
    suggestion: "Dodaj adres URL obrazu, wybierz platformę albo usuń ikonę.",
  },
  "structure.table-row-span-mismatch": {
    message:
      "Wiersz {row} kończy się przed krawędzią tabeli: jego komórki obejmują {filled}, tabela {columns}.",
    suggestion:
      "Dodaj komórkę lub poszerz zakres komórki, aby wiersz wypełniał wszystkie kolumny.",
  },
};

export default pl;
