import type en from "./en";

const tr: typeof en = {
  "localization.untranslated": {
    message: "Bu metin henüz çevrilmedi ({field}).",
    suggestion:
      "Çevirin veya olduğu gibi bırakın; o zaman varsayılan dil gösterilir.",
  },
  "localization.stale": {
    message: "Özgün metin çevrildikten sonra değişti ({field}).",
    suggestion: "Çeviriyi kontrol edin, sonra güncelleyin veya koruyun.",
  },
  "localization.merge-tags-differ": {
    message:
      "Bu çevirideki birleştirme etiketleri özgün metinden farklı ({field}).",
    suggestion: "Aynı etiketleri aynı sayıda kullanın.",
  },
};

export default tr;
