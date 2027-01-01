import type en from "./en";

const tr: typeof en = {
  "deliverability.link-text-domain-mismatch": {
    message:
      "Bağlantı metni {textHost} adresini gösteriyor ancak bağlantı {linkHost} adresine gidiyor. Spam filtreleri bunu kimlik avı olarak değerlendirebilir.",
    suggestion: "Metni hedefle eşleştirin veya adres yerine sözcük kullanın.",
  },
  "deliverability.url-shortener": {
    message:
      "Bu bağlantı {host} URL kısaltıcısından geçiyor. Spam filtreleri hedefi gizlediği için kısaltılmış bağlantılardan şüphelenir.",
    suggestion: "Doğrudan hedefe bağlantı verin.",
  },
  "deliverability.ip-address-url": {
    message:
      "Bu bağlantı bir web sitesi adı yerine bir numaraya ({host}) gidiyor; spam filtreleri buna güvenmez.",
    suggestion: "Web sitesinin adını içeren adresi kullanın.",
  },
  "deliverability.low-text": {
    message: {
      one: "Bu e-postada görseller var ancak yalnızca {count} metin karakteri bulunuyor (en az {min} gerekli). Az metinli görsel ağırlıklı iletiler spam olarak değerlendirilebilir; görselleri engelleyen okuyucular neredeyse hiçbir şey göremez.",
      other:
        "Bu e-postada görseller var ancak yalnızca {count} metin karakteri bulunuyor (en az {min} gerekli). Az metinli görsel ağırlıklı iletiler spam olarak değerlendirilebilir; görselleri engelleyen okuyucular neredeyse hiçbir şey göremez.",
    },
    suggestion: "Mesajı aktaran metin ekleyin.",
  },
};

export default tr;
