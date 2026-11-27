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
      "Bu bağlantı alan adı yerine {host} IP adresine gidiyor. Spam filtreleri bunu spam sayabilir.",
    suggestion: "Kendi alan adınıza bağlantı verin.",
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
