import type en from "./en";

const tr: typeof en = {
  "structure.color-invalid": {
    message: "Bir renk okunamıyor ({field}).",
    suggestion: "Rengi yeniden seçin.",
  },
  "structure.color-non-canonical": {
    message: "Bir renk alışılmadık biçimde kaydedilmiş ({field}).",
    suggestion: "Düzeltmeyi uygulayın. Renk aynı görünecek.",
  },
  "structure.color-alpha": {
    message:
      "Bir renk kısmen saydam ({field}); e-posta uygulamasına göre farklı görünebilir.",
    suggestion: "Opak bir renk seçin.",
  },
  "structure.duplicate-block-id": {
    message: {
      one: "Aynı blok kimliği {count} kez kullanılıyor; düzenleyici blokları ayırt edemiyor.",
      other:
        "Aynı blok kimliği {count} kez kullanılıyor; düzenleyici blokları ayırt edemiyor.",
    },
    suggestion:
      "Teknik ekibinizden her bloğa ayrı bir kimlik vermesini isteyin.",
  },
  "structure.section-column-mismatch": {
    message:
      'Bu bölümdeki sütun sayısı yanlış: {expected} yerine {actual} (düzen "{layout}").',
    suggestion: "Önce farklı bir sütun sayısı, sonra istediğinizi seçin.",
  },
  "structure.nested-section": {
    message:
      "Bu bölüm başka bir bölümün içinde olduğu için e-postada yer almayacak.",
    suggestion: "Diğerinin üstüne veya altına taşıyın.",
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
      "Windows'ta Outlook, çerçevenin arka plan rengiyle bu bölümün arka plan görselini gizler.",
    suggestion: "Çerçevenin rengini kaldırın veya görseli çerçeveye koyun.",
  },
  "structure.nested-background-image": {
    message:
      "Bu bölümde ve çerçevesinde arka plan görseli var. Windows için Outlook bunları üst üste gösteremez ve düzen bozulur.",
    suggestion: "Görseli yalnızca birinde bırakın.",
  },
  "structure.hero-not-applied.columns": {
    message:
      "Hero tek sütun gerektirir; bu yüzden normal bir bölüm olarak görünüyor.",
    suggestion: "Hero istiyorsanız tek sütuna geçin.",
  },
  "structure.hero-not-applied.image": {
    message:
      "Hero arka plan görseli gerektirir; bu yüzden normal bir bölüm olarak görünüyor.",
    suggestion:
      "Arka plan görseli ekleyin veya yüksekliği “İçeriği sığdır” olarak ayarlayın.",
  },
  "structure.hero-not-applied.size": {
    message:
      "Arka plan görselinin boyutu bilinmiyor; bu yüzden hero normal bir bölüm olarak görünüyor.",
    suggestion: "Hero için sabit bir yükseklik belirleyin.",
  },
  "structure.column-widths-ignored.count": {
    message:
      "Çok fazla veya çok az sütun genişliği var; bu yüzden standart genişlikler geçerli.",
    suggestion: "Her sütun için bir genişlik girin.",
  },
  "structure.column-widths-ignored.value": {
    message:
      "Sütun genişliklerinden biri 0'dan büyük bir sayı değil; bu yüzden standart genişlikler geçerli.",
    suggestion: "Her sütun için 0'dan büyük bir sayı girin.",
  },
  "structure.mobile-override-ignored.type": {
    message:
      "Bu blok türünde telefonlar için {fields} ayarı yok; bu yüzden etkisi olmaz.",
    suggestion:
      "Olduğu gibi bırakabilir veya teknik ekibinizden kaldırmasını isteyebilirsiniz.",
  },
  "structure.mobile-override-ignored.value": {
    message:
      "Telefonlar için {fields} ayarı kullanılamıyor; bu yüzden telefonlar bilgisayarlarla aynısını gösterir.",
    suggestion: "Yeniden girin veya sıfırlayın.",
  },
  "structure.mobile-override-ignored.hero": {
    message:
      "Hero telefonlarda aynı iç boşluğu korur; bu yüzden bu ayarın etkisi olmaz.",
    suggestion: "Telefonlar için iç boşluğu sıfırlayın.",
  },
  "structure.social-icon-missing-image": {
    message:
      "{iconIndex}. simgenin görseli yok; bu yüzden e-postada yer almayacak.",
    suggestion: "Görsel ekleyin, bir platform seçin veya simgeyi kaldırın.",
  },
  "structure.table-row-span-mismatch": {
    message: "{row}. satır tablodan kısa (dolu sütunlar: {filled}/{columns}).",
    suggestion: "Eksik hücreyi ekleyin veya tabloyu yeniden oluşturun.",
  },
};

export default tr;
