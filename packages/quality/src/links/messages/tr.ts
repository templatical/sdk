import type en from "./en";

const tr: typeof en = {
  "link.javascript-protocol": {
    message:
      'URL, rastgele betik çalıştırabilen ve güvenlik için görüntüleme sırasında kaldırılan "{protocol}:" protokolünü kullanıyor.',
    suggestion: "Gerçek bir bağlantıyla değiştirin veya URL'yi kaldırın.",
  },
  "link.unsupported-protocol": {
    message:
      'URL, çoğu e-posta istemcisinin desteklemediği "{protocol}" protokolünü kullanıyor.',
    suggestion: "http, https, mailto, tel veya sms kullanın.",
  },
  "link.malformed-mailto": {
    message: "mailto: bağlantısı hatalı.",
    suggestion:
      "Sorgu parametrelerinden önce tek bir alıcı adresi yazın (ör. mailto:hello@example.com).",
  },
  "link.malformed-tel": {
    message:
      "tel: bağlantısında rakam, +, boşluk, tire, parantez veya nokta dışında karakterler var.",
    suggestion:
      "Telefon numarasında yalnızca rakam, +, boşluk, tire, parantez veya nokta kullanın.",
  },
  "link.localhost-or-staging": {
    message: 'URL ana makinesi "{host}" üretim dışı bir ortama benziyor.',
    suggestion: "Göndermeden önce üretim URL'siyle değiştirin.",
  },
  "link.relative-url": {
    message:
      '"{url}" göreli bir URL. Gönderilmiş e-postanın bunu çözecek bir sayfa adresi yoktur; bağlantı çalışmaz.',
    suggestion: "Mutlak bir URL kullanın (https://…).",
  },
};

export default tr;
