import type en from "./en";

const tr: typeof en = {
  "structure.color-invalid": {
    message: "Renk alanı {field} okunamıyor.",
    suggestion:
      "Onaltılık, RGB veya adlandırılmış CSS rengi kullanın ya da alanı kaldırın.",
  },
  "structure.color-non-canonical": {
    message: "Renk alanı {field} kanonik biçimde değil.",
    suggestion: "Kanonik rengi saklamak için düzeltmeyi uygulayın.",
  },
  "structure.color-alpha": {
    message:
      "Renk alanı {field} kısmi alfa içeriyor. Yalnızca e-posta istemcisi alfayı desteklediğinde tutarlı görüntülenir.",
    suggestion: "Tutarlı görünüm için düz onaltılık renk seçin.",
  },
  "structure.duplicate-block-id": {
    message: {
      one: "Blok kimliği ağaçta {count} kez görünüyor.",
      other: "Blok kimliği ağaçta {count} kez görünüyor.",
    },
    suggestion: "Her bloğa benzersiz bir kimlik verin.",
  },
  "structure.section-column-mismatch": {
    message:
      'Bölüm "{layout}" düzenini kullanıyor (beklenen sütun sayısı: {expected}), ancak farklı sayıda sütunu var ({actual}).',
    suggestion:
      "Sütun sayısını {expected} olarak düzeltin veya uygun bir düzen seçin.",
  },
  "structure.nested-section": {
    message:
      "Bir bölüm başka bir bölümün içinde. Bölümler iç içe olamaz; görüntüleme bozulur.",
    suggestion: "İçteki bölümü dıştaki bölümün dışına taşıyın.",
  },
  "structure.empty-section": {
    message: "Bölümde blok yok.",
    suggestion: "Bölümü kaldırın veya içerik ekleyin.",
  },
  "structure.empty-column": {
    message: "Bu bölümün {columnIndex}. sütunu boş.",
    suggestion: "İçerik ekleyin veya sütun sayısını azaltın.",
  },
  "structure.wrapper-color-over-background-image": {
    message:
      "Windows için Outlook, kapsayıcının arka plan rengini bu bölümün arka plan görselinin üzerine boyar.",
    suggestion: "Kapsayıcı rengini kaldırın veya görseli kapsayıcıya taşıyın.",
  },
  "structure.nested-background-image": {
    message:
      "Bu bölümde ve kapsayıcısında arka plan görseli var. Windows için Outlook bunları üst üste gösteremez ve düzen bozulur.",
    suggestion: "Görseli yalnızca birinde bırakın.",
  },
  "structure.hero-not-applied.columns": {
    message:
      "Öne çıkan bölüm modu tek sütun gerektirir; bu nedenle bölüm normal görüntülenir.",
    suggestion: "Tek sütuna dönün veya öne çıkan bölüm modunu kapatın.",
  },
  "structure.hero-not-applied.image": {
    message:
      "Öne çıkan bölüm modu arka plan görseli gerektirir; bu nedenle bölüm normal görüntülenir.",
    suggestion: "Arka plan görseli ekleyin veya modu kapatın.",
  },
  "structure.hero-not-applied.size": {
    message:
      "Arka plan görselinin boyutu bilinmediğinden (birleştirme etiketli URL veya ölçülmemiş görsel) öne çıkan bölüm modu uygulanamıyor; bölüm normal görüntülenir.",
    suggestion:
      "Sabit yükseklik verin veya görsel dosyasının boyutunu belirtin.",
  },
  "structure.column-widths-ignored.count": {
    message:
      "Sütun genişlikleri bölümün sütun sayısıyla eşleşmiyor; düzenin bölünmesi kullanılacak.",
    suggestion: "Her sütun için bir genişlik verin veya genişlikleri kaldırın.",
  },
  "structure.column-widths-ignored.value": {
    message:
      "Sütun genişliklerinden biri sıfırdan büyük sonlu bir sayı değil; düzenin bölünmesi kullanılacak.",
    suggestion:
      "Her sütun için pozitif bir sayı kullanın veya genişlikleri kaldırın.",
  },
  "structure.mobile-override-ignored.type": {
    message:
      "{fields} mobil ayarı bu blok türüne uygulanmaz; telefonlar bunu yok sayar.",
    suggestion: "Bunu bloğun mobil ayarlarından kaldırın.",
  },
  "structure.mobile-override-ignored.value": {
    message:
      "{fields} mobil ayarının değeri geçerli değil; telefonlar masaüstü değerini gösterir.",
    suggestion:
      "Sıfırdan büyük bir yazı tipi boyutu, left, center veya right ya da dört kenarı da olan bir iç boşluk kullanın.",
  },
  "structure.mobile-override-ignored.hero": {
    message:
      "Hero, telefonlarda masaüstü iç boşluğunu korur, çünkü iç boşluk hero'nun boyutunu belirler.",
    suggestion: "Mobil iç boşluğu kaldırın veya hero modunu kapatın.",
  },
  "structure.social-icon-missing-image": {
    message: "{iconIndex}. simge özel bir simge ancak görseli yok.",
    suggestion:
      "Görsel URL'si ekleyin, bir platform seçin veya simgeyi kaldırın.",
  },
  "structure.table-row-span-mismatch": {
    message:
      "{row}. satır tablonun kenarından önce bitiyor: hücreleri {filled}, tablo {columns} sütuna yayılıyor.",
    suggestion:
      "Satırın tüm sütunları doldurması için bir hücre ekleyin veya bir hücrenin yayılımını genişletin.",
  },
};

export default tr;
