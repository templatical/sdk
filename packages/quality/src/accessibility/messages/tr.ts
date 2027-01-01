import type en from "./en";

const tr: typeof en = {
  "a11y.img-missing-alt": {
    message: "Görselin alternatif metni yok.",
    suggestion:
      "Kısa bir açıklama ekleyin veya görseli dekoratif olarak işaretleyin.",
  },
  "a11y.img-alt-is-filename": {
    message: 'Alternatif metin dosya adına benziyor ("{alt}").',
    suggestion:
      "Görselin ne anlattığını kısaca açıklayan bir metinle değiştirin.",
  },
  "a11y.img-alt-too-long": {
    message: "Alternatif metin çok uzun (uzunluk: {length}).",
    suggestion: "Alternatif metni en fazla {max} karakterle sınırlayın.",
  },
  "a11y.img-decorative-needs-empty-alt": {
    message: "Dekoratif görselin alternatif metni var.",
    suggestion: "Alternatif metni silin veya dekoratif işaretini kaldırın.",
  },
  "a11y.img-linked-no-context": {
    message:
      "Bu bağlantılı görselin alternatif metni, bağlantının nereye gittiğini söylemiyor.",
    suggestion: 'Neyin açılacağını yazın, ör. "Bahar indirimlerine bakın".',
  },
  "a11y.heading-empty": {
    message: "Başlık boş.",
    suggestion: "Metin ekleyin veya bloğu kaldırın.",
  },
  "a11y.heading-skip-level": {
    message: "Bu başlık {from}. düzeyden {to}. düzeye atlıyor.",
    suggestion: "Her seferinde bir düzey aşağı inin.",
  },
  "a11y.heading-multiple-h1": {
    message: "E-postada birden fazla ana başlık (1. düzey) var.",
    suggestion: "1. düzeyi yalnızca bir kez, en önemli başlık için kullanın.",
  },
  "a11y.link-empty": {
    message: "Bu blokta metni olmayan bir bağlantı var.",
    suggestion:
      "Bağlantıya metin ekleyin, görselini açıklayın veya bağlantıyı kaldırın.",
  },
  "a11y.link-vague-text": {
    message: '"{text}" bağlantı metni belirsiz.',
    suggestion: "Bağlantının hedefini açıklayın.",
  },
  "a11y.link-href-empty": {
    message: "Bu bloktaki bir bağlantı hiçbir yere gitmiyor.",
    suggestion: "Web adresini ekleyin veya bağlantıyı kaldırın.",
  },
  "a11y.link-target-blank-no-rel": {
    message:
      'Yeni sekme açan bir bağlantıda bir güvenlik ayarı (rel="noopener") eksik.',
    suggestion:
      "Eklemek için düzeltmeyi uygulayın. Okurlar için hiçbir şey değişmez.",
  },
  "a11y.link-nested-anchor": {
    message: "İki bağlantı üst üste geliyor; okurlar yanlış yere gidebilir.",
    suggestion: "Bağlantıyı kaldırın ve bir kez ekleyin.",
  },
  "a11y.text-all-caps": {
    message: "Tamamı büyük harfli uzun metni okumak zordur.",
    suggestion: "Metni normal harflerle yazın.",
  },
  "a11y.text-justified": {
    message:
      "İki yana yaslı metinde sözcük araları düzensizdir, bu da okumayı zorlaştırır.",
    suggestion: "Metni sola hizalayın.",
  },
  "a11y.text-low-contrast": {
    message:
      "Bu başlığı okumak zor, çünkü rengi arka plana çok yakın (kontrast {ratio}).",
    suggestion:
      "Kontrast en az {required} olacak şekilde daha koyu veya daha açık bir renk seçin.",
  },
  "a11y.text-too-small": {
    message: "Metin boyutu: {size}px.",
    suggestion: "Boyutu en az {min}px yapın.",
  },
  "a11y.button-vague-label": {
    message: '"{text}" düğme etiketi belirsiz.',
    suggestion: "Eylemi açıklayın.",
  },
  "a11y.button-touch-target": {
    message: "Düğme yaklaşık {height}px yüksekliğinde; bu, parmak için küçük.",
    suggestion: "Yüksekliğini en az {min}px yapın.",
  },
  "a11y.button-low-contrast": {
    message:
      "Düğme metnini okumak zor, çünkü rengi düğmeye çok yakın (kontrast {ratio}).",
    suggestion:
      "Kontrast en az {required} olacak şekilde daha koyu veya daha açık bir renk seçin.",
  },
  "a11y.missing-preheader": {
    message: "Konu satırından sonra görünen ön başlık metni boş.",
    suggestion: "Şablon ayarlarına kısa bir cümle yazın.",
  },
  "a11y.social-icon-missing-alt": {
    message:
      "{iconIndex}. simgenin alternatif metni yok; ekran okuyucular nereye gittiğini söyleyemez.",
    suggestion: 'Bir ad ekleyin, ör. "Podcast\'imiz".',
  },
};

export default tr;
