import type en from "./en";

const tr: typeof en = {
  "link.javascript-protocol": {
    message:
      'Bu bağlantı program kodu içeriyor ("{protocol}:") ve güvenlik için gönderimden önce kaldırılır.',
    suggestion: "Bir web adresi girin veya bağlantıyı kaldırın.",
  },
  "link.unsupported-protocol": {
    message:
      'Çoğu e-posta uygulaması "{protocol}:" ile başlayan bağlantıları açmaz.',
    suggestion: "Bağlantıyı https:, mailto:, tel: veya sms: ile başlatın.",
  },
  "link.malformed-mailto": {
    message: "Bu bağlantıdaki e-posta adresi eksik veya yazım hatası içeriyor.",
    suggestion: "Şöyle yazın: mailto:hello@example.com",
  },
  "link.malformed-tel": {
    message: "Bu bağlantıdaki telefon numarası aranamıyor.",
    suggestion: "Şöyle yazın: tel:+4930123456",
  },
  "link.localhost-or-staging": {
    message: "{host} bir test sitesine benziyor; okurlarınız onu açamayabilir.",
    suggestion: "Herkese açık web sitesinin adresini kullanın.",
  },
  "link.relative-url": {
    message: '"{url}" adresi eksik; bu yüzden bağlantı e-postada çalışmaz.',
    suggestion: "https:// ile başlayan tam adresi kullanın.",
  },
};

export default tr;
