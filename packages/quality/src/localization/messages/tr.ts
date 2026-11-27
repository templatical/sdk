import type en from "./en";

const tr: typeof en = {
  "localization.untranslated": {
    message: "{field} alanının çevirisi yok.",
    suggestion:
      "{field} alanını çevirin veya varsayılan dili yedek olarak kullanın.",
  },
  "localization.stale": {
    message: "{field} alanının çevirisi güncel değil.",
    suggestion:
      "{field} alanını varsayılan dille karşılaştırın ve çeviriyi güncelleyin ya da koruyun.",
  },
  "localization.merge-tags-differ": {
    message:
      "{field} alanındaki birleştirme etiketleri varsayılan dilden farklı.",
    suggestion:
      "{field} alanında aynı birleştirme etiketlerini ve aynı tekrar sayılarını koruyun.",
  },
};

export default tr;
