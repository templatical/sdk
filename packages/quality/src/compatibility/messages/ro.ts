import type en from "./en";

const ro: typeof en = {
  templates: {
    unsupported: "{feature} nu funcționează în {unsupported}.",
    partial: "{feature} funcționează doar parțial în {partial}.",
    mixed:
      "{feature} nu funcționează în {unsupported} și funcționează doar parțial în {partial}.",
  },
  more: "încă {n}",
  features: {
    "css-display-flex": {
      feature: "Aspect Flex ({excerpt})",
      suggestion:
        "Aranjați conținutul într-o secțiune cu coloane sau într-un tabel.",
    },
    "css-display-grid": {
      feature: "Aspect Grid ({excerpt})",
      suggestion:
        "Aranjați conținutul într-o secțiune cu coloane sau într-un tabel.",
    },
    "css-position": {
      feature: "position: {value}",
      suggestion:
        "Eliminați poziționarea și aranjați conținutul într-o secțiune cu coloane sau într-un tabel.",
    },
    "css-variables": {
      feature: "Variabilă CSS (var(--…))",
      suggestion: "Scrieți valoarea direct în loc de var(--…).",
    },
    "css-at-import": {
      feature: "Regula @import",
      suggestion: "Puneți regulile direct în atributele style.",
    },
    "html-link": {
      feature: 'Foaie de stil externă (<link rel="stylesheet">)',
      suggestion: "Puneți stilurile direct în atributele style.",
    },
    "html-style": {
      feature: "Element <style> în corpul e-mailului",
      suggestion: "Puneți regulile direct în atributele style.",
    },
    "html-svg": {
      feature: "Element <svg> inclus în cod",
      suggestion: "Folosiți în schimb o imagine PNG sau JPEG.",
    },
    "html-form": {
      feature: "Formular (<form>, <input>, <select> sau <textarea>)",
      suggestion: "Trimiteți la un formular de pe o pagină web.",
    },
    "html-object": {
      feature: "Element <object>",
      suggestion: "Folosiți o imagine cu link către conținut.",
    },
    "html-video": {
      feature: "Element <video>",
      suggestion: "Folosiți blocul Video, care arată o miniatură cu link.",
    },
    "html-audio": {
      feature: "Element <audio>",
      suggestion:
        "Adăugați un link către fișierul audio sau pagina care îl redă.",
    },
    "css-width": {
      feature: "width pe un element <{tag}>",
      suggestion:
        "Setați lățimea pe o celulă de tabel sau folosiți atributul width pentru imagini.",
    },
    "css-max-width": {
      feature: "max-width pe un element <{tag}>",
      suggestion: "Setați max-width pe un tabel.",
    },
    "css-float": {
      feature: "Declarație float ({excerpt}, sursă: {tag})",
      suggestion:
        "Folosiți align pe un tabel sau o imagine ori o secțiune cu coloane.",
    },
    "css-background-image": {
      feature: "Imagine de fundal fără culoare de rezervă",
      suggestion:
        "Adăugați background-color (sau bgcolor) pentru ca textul să rămână lizibil.",
    },
    "image-base64": {
      feature: "Imagine Base64 ({excerpt})",
      suggestion: "Încărcați imaginea și folosiți URL-ul ei.",
    },
  },
  hand: {
    "compat.html-script": {
      message:
        "Clienții de e-mail nu rulează JavaScript, așa că elementul <script> nu are efect.",
      suggestion: "Eliminați elementul <script>.",
    },
    "compat.html-iframe": {
      message:
        "Majoritatea clienților de e-mail blochează elementele <iframe>, astfel că acest conținut nu apare.",
      suggestion:
        "Adăugați un link către conținut, de exemplu printr-o imagine.",
    },
    "compat.gmail-clipping": {
      message:
        "Dimensiunea HTML a acestui e-mail: {size} KB. Gmail taie mesajele peste aproximativ 102 KB și afișează restul numai după un clic; serviciile de trimitere adaugă linkuri de urmărire înainte de măsurare.",
      suggestion:
        "Reduceți dimensiunea sub {max} KB: scurtați conținutul, mutați secțiunile lungi pe o pagină web sau înlocuiți imaginile Base64 cu imagini găzduite.",
    },
  },
};

export default ro;
