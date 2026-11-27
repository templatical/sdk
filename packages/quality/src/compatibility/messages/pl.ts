import type en from "./en";

const pl: typeof en = {
  templates: {
    unsupported: "{feature} nie działa w {unsupported}.",
    partial: "{feature} działa w {partial} tylko częściowo.",
    mixed:
      "{feature} nie działa w {unsupported}, a w {partial} działa tylko częściowo.",
  },
  more: "{n} więcej",
  features: {
    "css-display-flex": {
      feature: "Układ Flex ({excerpt})",
      suggestion: "Rozmieść treść w sekcji z kolumnami albo w tabeli.",
    },
    "css-display-grid": {
      feature: "Układ Grid ({excerpt})",
      suggestion: "Rozmieść treść w sekcji z kolumnami albo w tabeli.",
    },
    "css-position": {
      feature: "position: {value}",
      suggestion:
        "Usuń pozycjonowanie i rozmieść treść w sekcji z kolumnami albo w tabeli.",
    },
    "css-variables": {
      feature: "Zmienna CSS (var(--…))",
      suggestion: "Wpisz wartość bezpośrednio zamiast var(--…).",
    },
    "css-at-import": {
      feature: "Reguła @import",
      suggestion: "Umieść reguły bezpośrednio w atrybutach style.",
    },
    "html-link": {
      feature: 'Zewnętrzny arkusz stylów (<link rel="stylesheet">)',
      suggestion: "Umieść style bezpośrednio w atrybutach style.",
    },
    "html-style": {
      feature: "Element <style> w treści wiadomości",
      suggestion: "Umieść reguły bezpośrednio w atrybutach style.",
    },
    "html-svg": {
      feature: "Element <svg> osadzony w kodzie",
      suggestion: "Użyj zamiast niego obrazu PNG lub JPEG.",
    },
    "html-form": {
      feature: "Formularz (<form>, <input>, <select> lub <textarea>)",
      suggestion: "Dodaj link do formularza na stronie internetowej.",
    },
    "html-object": {
      feature: "Element <object>",
      suggestion: "Użyj obrazu będącego linkiem do tej treści.",
    },
    "html-video": {
      feature: "Element <video>",
      suggestion: "Użyj bloku Wideo z miniaturą będącą linkiem.",
    },
    "html-audio": {
      feature: "Element <audio>",
      suggestion: "Dodaj link do pliku audio lub strony, która go odtwarza.",
    },
    "css-width": {
      feature: "width w elemencie <{tag}>",
      suggestion:
        "Ustaw szerokość w komórce tabeli lub użyj atrybutu width dla obrazu.",
    },
    "css-max-width": {
      feature: "max-width w elemencie <{tag}>",
      suggestion: "Ustaw max-width na tabeli.",
    },
    "css-float": {
      feature: "Deklaracja float ({excerpt}, źródło: {tag})",
      suggestion: "Użyj align w tabeli lub obrazie albo sekcji z kolumnami.",
    },
    "css-background-image": {
      feature: "Obraz tła bez koloru zastępczego",
      suggestion:
        "Dodaj background-color (lub bgcolor), aby tekst pozostał czytelny.",
    },
    "image-base64": {
      feature: "Obraz Base64 ({excerpt})",
      suggestion: "Prześlij obraz i użyj jego adresu URL.",
    },
  },
  hand: {
    "compat.html-script": {
      message:
        "Klienci poczty nie uruchamiają JavaScriptu, więc element <script> nie zadziała.",
      suggestion: "Usuń element <script>.",
    },
    "compat.html-iframe": {
      message:
        "Większość klientów poczty blokuje elementy <iframe>, więc ta treść się nie wyświetli.",
      suggestion: "Dodaj link do treści, na przykład za pomocą obrazu.",
    },
    "compat.gmail-clipping": {
      message:
        "Rozmiar kodu HTML tej wiadomości: {size} KB. Gmail ucina wiadomości powyżej około 102 KB i pokazuje resztę dopiero po kliknięciu; usługi wysyłkowe dodają linki śledzące przed pomiarem rozmiaru.",
      suggestion:
        "Zmniejsz rozmiar poniżej {max} KB: skróć treść, przenieś długie sekcje na stronę lub zastąp obrazy Base64 hostowanymi plikami.",
    },
  },
};

export default pl;
