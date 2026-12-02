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
      "Bağlantılı görselin alternatif metni görseli açıklıyor ancak bağlantının hedefini belirtmiyor.",
    suggestion:
      'Bağlantının nereye gittiğini belirtin (ör. "Bahar indiriminden satın al").',
  },
  "a11y.heading-empty": {
    message: "Başlık boş.",
    suggestion: "Metin ekleyin veya bloğu kaldırın.",
  },
  "a11y.heading-skip-level": {
    message: "Başlık düzeyi H{from} seviyesinden H{to} seviyesine atlıyor.",
    suggestion: "Düzeyleri sırayla kullanın.",
  },
  "a11y.heading-multiple-h1": {
    message: "E-postada birden fazla H1 var.",
    suggestion: "H1'i yalnızca ana başlık için kullanın.",
  },
  "a11y.link-empty": {
    message: "Bu bloktaki bağlantının metni veya açıklanmış görseli yok.",
    suggestion: "Bağlantı metni ekleyin veya bağlantılı görseli açıklayın.",
  },
  "a11y.link-vague-text": {
    message: '"{text}" bağlantı metni belirsiz.',
    suggestion: "Bağlantının hedefini açıklayın.",
  },
  "a11y.link-href-empty": {
    message: 'Bu bloktaki bağlantının href değeri boş veya "#".',
    suggestion: "Hedef URL ekleyin veya bağlantıyı kaldırın.",
  },
  "a11y.link-target-blank-no-rel": {
    message: 'Bağlantı yeni sekmede açılıyor ancak rel="noopener" eksik.',
    suggestion:
      'Hedef sayfanın window.opener erişimini engellemek için rel="noopener" ekleyin.',
  },
  "a11y.link-nested-anchor": {
    message:
      "Bir bağlantı başka bir bağlantının içinde. İç içe bağlantılar geçersiz HTML oluşturur ve e-posta istemcilerinde tutarsız görüntülenir.",
    suggestion: "Tek bir bağlantı kullanın.",
  },
  "a11y.text-all-caps": {
    message: "Tamamı büyük harfli uzun metinleri okumak zordur.",
    suggestion: "Normal cümle düzenini kullanın.",
  },
  "a11y.text-justified": {
    message:
      "İki yana yaslı metindeki düzensiz boşluklar disleksi veya görme güçlüğü olan kişiler için okumayı zorlaştırır.",
    suggestion: "Metni sola hizalayın.",
  },
  "a11y.text-low-contrast": {
    message: "Başlık kontrastı {ratio}:1.",
    suggestion: "WCAG AA için kontrastı en az {required}:1 düzeyine çıkarın.",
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
    message: "Düğmenin yaklaşık yüksekliği: {height}px.",
    suggestion:
      "Mobilde yanlış dokunmaları önlemek için yüksekliği en az {min}px yapın.",
  },
  "a11y.button-low-contrast": {
    message: "Düğme metninin kontrastı {ratio}:1.",
    suggestion: "WCAG AA için kontrastı en az {required}:1 düzeyine çıkarın.",
  },
  "a11y.missing-preheader": {
    message:
      "Önizleme metni yok; gelen kutuları ilk bloğun bir bölümünü gösterir.",
    suggestion: "E-postayı özetleyen bir önizleme metni ekleyin.",
  },
  "a11y.social-icon-missing-alt": {
    message: "{iconIndex}. simge özel bir simge ve alternatif metni yok.",
    suggestion: "Alternatif metin ekleyin. Görsel, bağlantının tek içeriğidir.",
  },
};

export default tr;
