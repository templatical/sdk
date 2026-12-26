import type en from "./en";

const tr: typeof en = {
  localization: {
    tagsDiffer: "Birleştirme etiketleri farklı",
    tagsDifferExplanation:
      "Birleştirme etiketleri {default} metniyle eşleşmiyor.",
    changed: "{language} dilinde değiştirildi",
    notTranslatedCount: {
      one: "{count} çevrilmedi",
      other: "{count} çevrilmedi",
    },
    missingExplanation:
      "Henüz çevrilmedi. E-postada {default} metni gösteriliyor.",
    staleExplanation: "Çevrildikten sonra {default} değişti.",
    currentExcerpt: "Şimdi: “{excerpt}”",
    useDefaultLanguage: "{default} kullan",
    changedProperties: {
      one: "{count} özellik {default} dilindekinden farklı.",
      other: "{count} özellik {default} dilindekinden farklı.",
    },
    resetChanges: "Değişiklikleri sıfırla",
    staleLanguages: {
      one: "{count} dilde güncel değil",
      other: "{count} dilde güncel değil",
    },
    open: "Aç",
    resetToDefault: "{default} dilindeki değere sıfırla",
    hiddenExplanation: "Bu blok {language} e-postasında bulunmuyor.",
    editingLanguage: "{language} düzenleniyor",
    languageReadOnly: "Salt okunur: {language} etkin değil",
    backToDefault: "{default} diline dön",
    translateFields: {
      one: "{count} alanı çevir",
      other: "{count} alanı çevir",
    },
    translationConfirmation: {
      one: "{count} alanın tamamı yeniden çevrilsin mi?",
      other: "{count} alanın tamamı yeniden çevrilsin mi?",
    },
    translateAllFields: {
      one: "{count} alanın tamamını çevir",
      other: "{count} alanın tamamını çevir",
    },
    translationDescription:
      "Bu, manuel düzenlemeler de dahil olmak üzere mevcut {language} çevirilerinin yerini alır. Bunu geri alabilirsiniz.",
    translatedFields: {
      one: "{count} alan çevrildi.",
      other: "{count} alan çevrildi.",
    },
    translationTagsChanged: {
      one: "Etiketleri değiştiği için {count} alan korundu.",
      other: "Etiketleri değiştiği için {count} alan korundu.",
    },
    translationSkippedLocked: {
      one: "Başkası düzenlediği için {count} alan atlandı.",
      other: "Başkası düzenlediği için {count} alan atlandı.",
    },
    translationMissing: {
      one: "{count} alan döndürülmedi.",
      other: "{count} alan döndürülmedi.",
    },
    translationTooLarge: {
      one: "{count} alan çevrilemeyecek kadar uzun.",
      other: "{count} alan çevrilemeyecek kadar uzun.",
    },
    translationError: "Çeviri hizmetinden gelen mesaj: {message}",
    defaultRefused: "{language} varsayılan dil yapılamadı: {reason}",
    defaultLockedReason: "başka biri bu şablonu düzenliyor",
    complete: "Tamamlandı",
    gapTooltip: "{missing} eksik, {stale} güncel değil",
    moreActions: "{language} için diğer işlemler",
    makeDefaultLanguage: "Varsayılan dil olarak ayarla",
    makeDefault: "Varsayılan olarak ayarla",
    makeDefaultConfirmation: "{language} varsayılan dil yapılsın mı?",
    removeConfirmation: "{language} kaldırılsın mı?",
    removeDescription:
      "Bu işlem {language} metnini ve değişikliklerini siler. Geri alabilirsiniz.",
    defaultChanged: "{language} artık varsayılan dildir.",
    missingCount: {
      one: "{count} eksik",
      other: "{count} eksik",
    },
    staleCount: {
      one: "{count} güncel değil",
      other: "{count} güncel değil",
    },
    hiddenBeforeDefault: {
      one: "Önce {language} için gizlenen {count} bloğu göster",
      other: "Önce {language} için gizlenen {count} bloğu göster",
    },
    defaultNotEnabled: "Önce etkin dillere {default} ekleyin",
    defaultGaps: {
      one: "{count} alanda {language} metni yok; {default} metni gösteriliyor. Önce çevirin. {default} bir kopya tutar; {language} metnindeki sonraki değişiklikler onu güncel değil olarak işaretler.",
      other:
        "{count} alanda {language} metni yok; {default} metni gösteriliyor. Önce çevirin. {default} bir kopya tutar; {language} metnindeki sonraki değişiklikler onu güncel değil olarak işaretler.",
    },
    defaultRemaining: {
      one: "{count} alan hâlâ {old} dilinde.",
      other: "{count} alan hâlâ {old} dilinde.",
    },
    translateAllAgain: "Her şeyi tekrar çevir…",
    translate: "Çevir",
    retranslate: "Yeniden çevir",
    translating: "Çevriliyor: {done}/{total}…",
    languages: "Diller",
    default: "Varsayılan",
    notEnabled: "Etkin değil",
    addLanguage: "Dil ekle",
    removeLanguage: "Dili kaldır: {language}",
    cancel: "İptal",
    notTranslated: "Çevrilmedi",
    outOfDate: "Güncel değil",
    keep: "Koru",
    hidden: "{language} dilinde gizli",
    show: "Göster",
    hide: "{language} dilinde gizle",
    dismiss: "Kapat",
    structureNotice: "Yapı değişiklikleri her dil için geçerlidir.",
    aiActiveLanguage:
      "AI sohbeti {language} dilini düzenler. Yapısal değişiklikler tüm dillere uygulanır.",
  },
  // Footer (OSS only)
  footer: {
    poweredBy: "Altyapı:",
    linkTitle: "Templatical: açık kaynaklı e-posta düzenleyicisi, MIT lisanslı",
  },

  // Header — template name + save state. Shown only when a templates provider
  // is configured.
  header: {
    save: "Kaydet",
    saving: "Kaydediliyor...",
    saved: "Kaydedildi",
    unsaved: "Kaydedilmemiş",
    saveFailed: "Kaydetme başarısız",
    saveNoTemplate: "Önce bir şablon yükleyin veya oluşturun",
    templateName: "Şablon adı",
    rename: "Şablonu yeniden adlandır",
    untitled: "Başlıksız",
    updatedAt: "{time} güncellendi",
    createdAt: "{time} oluşturuldu",
    updatedJustNow: "Az önce güncellendi",
    createdJustNow: "Az önce oluşturuldu",
  },

  // Relative timestamps, shared by every surface that shows one: the header's
  // updated line, saved blocks, comments and version history.
  time: {
    justNow: "Az önce",
    minutesAgo: {
      one: "{minutes} dakika önce",
      other: "{minutes} dakika önce",
    },
    hoursAgo: {
      one: "{hours} saat önce",
      other: "{hours} saat önce",
    },
    daysAgo: {
      one: "{days} gün önce",
      other: "{days} gün önce",
    },
  },

  // History (undo/redo)
  history: {
    undo: "Geri al",
    redo: "Yinele",
  },

  // Viewport toggle
  viewport: {
    label: "Görünüm alanı",
    desktop: "Masaüstü",
    mobile: "Mobil",
  },
  mobileOverrides: {
    padding: "Telefonlarda dolgu",
    resetToDesktop: "Masaüstü değerini kullan",
    fontSize: "Telefonlarda yazı tipi boyutu",
    textAlign: "Telefonlarda hizalama",
    sameAsDesktop: "Masaüstüyle aynı",
  },

  // Dark mode preview
  darkMode: {
    enable: "Koyu mod önizlemesi",
    disable: "Açık mod önizlemesi",
  },

  // Preview mode
  previewMode: {
    enable: "Önizleme modu",
    disable: "Önizlemeden çık",
  },

  // Sidebar - Block types
  blocks: {
    section: "Bölüm",
    hero: "Hero",
    image: "Görsel",
    title: "Başlık",
    paragraph: "Paragraf",
    button: "Düğme",
    divider: "Ayırıcı",
    video: "Video",
    social: "Sosyal medya",
    spacer: "Boşluk",
    html: "HTML",
    menu: "Menü",
    table: "Tablo",
    countdown: "Geri sayım",
  },

  // Placeholder text a newly inserted block starts with. Author-facing
  // prompts, meant to be overwritten — so they follow the editor UI locale.
  // Recipient-facing defaults live in `i18n/contentDefaults.ts` and follow
  // the template's own `settings.locale` instead.
  blockDefaults: {
    title: "Başlığınızı girin",
    paragraph: "Metninizi buraya girin",
    button: "Buraya tıklayın",
  },

  // Right sidebar
  sidebar: {
    content: "İçerik",
    settings: "Ayarlar",
    noSelection: "Hiçbir öğe seçilmedi",
    noSelectionHint: "Düzenlemek için çalışma alanından bir blok seçin",
  },

  // Toolbar - Common
  toolbar: {
    duplicate: "Çoğalt",
    delete: "Sil",
  },

  // Title editor toolbar
  titleEditor: {
    toolbar: "Başlık biçimlendirmesi",
    bold: "Kalın (Ctrl+B)",
    italic: "İtalik (Ctrl+I)",
    addLink: "Bağlantı ekle",
  },

  // Paragraph editor toolbar
  paragraphEditor: {
    toolbar: "Metin biçimlendirmesi",
    bold: "Kalın (Ctrl+B)",
    italic: "İtalik (Ctrl+I)",
    underline: "Altı çizili (Ctrl+U)",
    strikethrough: "Üstü çizili",
    subscript: "Alt simge",
    superscript: "Üst simge",
    addLink: "Bağlantı ekle",
    bulletList: "Madde işareti listesi",
    numberedList: "Numaralı liste",
    alignLeft: "Sola hizala",
    alignCenter: "Ortala",
    alignRight: "Sağa hizala",
    alignJustify: "İki yana yasla",
    clearFormatting: "Biçimlendirmeyi temizle",
    insertEmoji: "Emoji ekle",
    fontFamily: "Yazı tipi ailesi",
    defaultFont: "Varsayılan",
    fontSize: "Yazı tipi boyutu",
    defaultSize: "Varsayılan",
    textColor: "Metin rengi",
    highlightColor: "Vurgu rengi",
    lineHeight: "Satır yüksekliği",
    letterSpacing: "Harf aralığı",
    // Placeholders of the narrow line-height and letter-spacing selects, which
    // carry the full name as their tooltip. Keep each to about two characters.
    lineHeightShort: "SY",
    letterSpacingShort: "HA",
    letterSpacingNormal: "Normal",
    emojiItemLabel: "Emoji ekle {emoji}",
  },

  // Block actions (BlockWrapper)
  blockActions: {
    drag: "Yeniden sıralamak için sürükleyin veya klavyeyle taşımak için Space tuşuna basın",
    dragLifted:
      "{block} taşınıyor. Yeniden konumlandırmak için yukarı ve aşağı ok tuşlarını, bırakmak için Space veya Enter tuşunu, iptal etmek için Escape tuşunu kullanın.",
    selectSection: "Bölümü seç",
    duplicate: "Bloğu çoğalt",
    delete: "Bloğu sil",
    hiddenOnViewport: "Şu görünümde gizli: {viewport}",
    saveAsBlock: "Blok olarak kaydet",
    conditionToggle: "Görüntüleme koşulunu değiştir",
    comments: "Yorumlar ({count})",
    lifted: "{block} kaldırıldı. Konum: {position}/{total}.",
    moved: "{block}, {total} konumdan {position}. konuma taşındı.",
    dropped: "{block}, {total} konumdan {position}. konuma bırakıldı.",
    cancelled: "Taşıma iptal edildi. {block}, {position}. konuma geri döndü.",
  },

  // Toolbar - Section
  section: {
    dropHere: "Blokları buraya bırakın",
    columns: "Sütunlar",
    column1: "1 sütun",
    column2: "2 sütun",
    column3: "3 sütun",
    column4: "4 sütun",
    ratio12: "1:2 Oranı",
    ratio21: "2:1 Oranı",
    ratio13: "1:3 Oranı",
    ratio31: "3:1 Oranı",
    ratio121: "1:2:1 Oranı",
    columnsCustom: "Özel",
    columnWidths: "Sütun genişlikleri",
    columnWidthAria: "Sütun {index} genişliği",
    borderRadius: "Köşe yarıçapı",
    wrapperEnable: "Çerçeve ekle",
    wrapperLayoutConflict:
      "Bu düzenleyici zaten e-postayı çerçeveliyor. Bu bölümde fazladan bir çerçeve desteklenmemektedir; önizleme ve dışa aktarma başarısız olacaktır.",
    stackOnMobile: "Mobilde alt alta diz",
    heroNeedsOneColumn:
      "Hero modu tek sütun gerektirir. Birden fazla sütunda bu bölüm normal bölüm olarak görünür.",
    heroAddImage: "Arka plan görseli ekle",
  },

  // Text editor link dialog
  linkDialog: {
    editLink: "Bağlantıyı düzenle",
    insertLink: "Bağlantı ekle",
    updateLink: "Bağlantıyı güncelle",
    removeLink: "Bağlantıyı kaldır",
    cancel: "İptal",
    urlPlaceholder: "https://example.com",
    urlLabel: "URL",
    colorLabel: "Bağlantı rengi",
  },

  // Toolbar - Title
  title: {
    level: "Başlık düzeyi",
    heading1: "Başlık 1 (36px)",
    heading2: "Başlık 2 (28px)",
    heading3: "Başlık 3 (22px)",
    heading4: "Başlık 4 (18px)",
    fontFamily: "Yazı tipi ailesi",
    inheritFont: "Şablon yazı tipini kullan",
    color: "Renk",
    align: "Hizala",
    alignLeft: "Sol",
    alignCenter: "Orta",
    alignRight: "Sağ",
  },

  // Emoji picker
  emoji: {
    smileys: "Yüz ifadeleri",
    gestures: "El hareketleri",
    objects: "Nesneler",
  },

  // Toolbar - Image
  image: {
    imageUrl: "Görsel URL'si",
    imageUrlPlaceholder: "https://...",
    altText: "Alternatif metin",
    altTextPlaceholder: "Görsel açıklaması",
    width: "Genişlik",
    fullWidth: "Tam genişlik",
    widthCustom: "Özel",
    height: "Yükseklik",
    heightAuto: "Otomatik",
    heightCustom: "Özel",
    lockAspectRatio: "Görselin oranlarını koruyun",
    unlockAspectRatio: "Genişliği ve yüksekliği ayrı ayrı ayarlayın",
    heightCapped: "Sütun genişliğiyle sınırlandırıldı; yüksekliği {height}px",
    borderRadius: "Köşe yarıçapı",
    linkUrl: "Bağlantı URL'si",
    openInNewTab: "Yeni sekmede aç",
    placeholderUrl: "Yer tutucu görsel",
    optional: "(isteğe bağlı)",
    placeholderUrlPlaceholder: "https://... (yalnızca tasarım sırasında)",
    placeholderUrlTooltip:
      "Görsel URL'si bir birleştirme etiketi kullandığından, tasarım sırasında düzeni önizlemek için buraya gerçek bir görsel ekleyebilirsiniz. Bu, son çıktıya dahil edilmez.",
    clickToAdd: "Görsel URL'si eklemek için tıklayın",
    browseMedia: "Medyaya göz at",
    dropToUpload: "Yüklemek için görseli bırakın",
    uploading: "Yükleniyor…",
    decorative: "Dekoratif görsel",
    decorativeHint:
      "Ekran okuyuculardan gizlenir. Yalnızca boşluklar ve görsel süslemeler için kullanın.",
    fluidOnMobile: "Mobilde tam genişlik",
    fluidOnMobileAuto: "Otomatik",
    fluidOnMobileAlways: "Her zaman",
    fluidOnMobileNever: "Asla",
  },

  // Toolbar - Video
  video: {
    videoUrl: "Video URL'si",
    videoUrlPlaceholder: "https://youtube.com/...",
    openInNewTab: "Yeni sekmede aç",
    customThumbnail: "Özel önizleme görseli",
    optional: "(isteğe bağlı)",
    thumbnailPlaceholder: "Video URL'sinden otomatik olarak oluşturuldu",
    altText: "Alternatif metin",
    altTextPlaceholder: "Video açıklaması",
    width: "Genişlik",
    fullWidth: "Tam genişlik",
    widthCustom: "Özel",
    height: "Yükseklik",
    heightAuto: "Otomatik",
    heightCustom: "Özel",
    placeholderUrl: "Yer tutucu önizleme görseli",
    placeholderUrlPlaceholder: "https://... (yalnızca tasarım sırasında)",
    placeholderUrlTooltip:
      "Video URL'si bir birleştirme etiketi kullandığından, tasarım sırasında düzeni önizlemek için buraya gerçek bir önizleme görseli ekleyebilirsiniz. Bu, son çıktıya dahil edilmez.",
    addVideo: "Video URL'si ekle",
  },

  // Toolbar - Button
  button: {
    fontFamily: "Yazı tipi ailesi",
    inheritFont: "Şablon yazı tipini kullan",
    text: "Metin",
    url: "URL",
    urlPlaceholder: "https://...",
    openInNewTab: "Yeni sekmede aç",
    background: "Arka plan",
    textColor: "Metin rengi",
    borderRadius: "Köşe yarıçapı",
    fontSize: "Yazı tipi boyutu",
    lineHeight: "Satır yüksekliği",
    fontWeight: "Yazı tipi ağırlığı",
    fontWeightRegular: "Normal",
    fontWeightMedium: "Orta",
    fontWeightBold: "Kalın",
    width: "Genişlik",
    widthAuto: "İçeriğe sığdır",
    fullWidth: "Tam genişlik",
    widthCustom: "Özel",
    widthUnit: "Genişlik birimi",
  },

  // Toolbar - Divider
  divider: {
    style: "Stil",
    solid: "Düz",
    dashed: "Kesikli",
    dotted: "Noktalı",
    color: "Renk",
    thickness: "Kalınlık",
  },

  // Toolbar - Social Icons
  social: {
    icons: "Simgeler",
    addIcon: "Simge ekle",
    addIcons: "Sosyal simgeler ekleyin",
    removeIcon: "Kaldır",
    urlPlaceholder: "https://...",
    style: "Stil",
    styleSolid: "Düz",
    styleOutlined: "Dış çizgili",
    styleRounded: "Yuvarlatılmış",
    styleSquare: "Kare",
    styleCircle: "Daire",
    stylePlain: "Sade",
    color: "Renk",
    colorBrand: "Marka renkleri",
    colorDark: "Koyu",
    colorLight: "Açık",
    size: "Boyut",
    sizeSmall: "S",
    sizeMedium: "M",
    sizeLarge: "L",
    spacing: "Aralık",
    align: "Hizalama",
    customIconHint:
      "Stil ve renk özel görseller için geçerli değildir. Kare bir görsel en iyi sonucu verir.",
    customIconMissing: "Görseli olmayan özel simge",
    platforms: {
      facebook: "Facebook",
      twitter: "X (Twitter)",
      instagram: "Instagram",
      linkedin: "LinkedIn",
      xing: "XING",
      youtube: "YouTube",
      tiktok: "TikTok",
      pinterest: "Pinterest",
      email: "E-posta",
      website: "Web sitesi",
      whatsapp: "WhatsApp",
      telegram: "Telegram",
      discord: "Discord",
      snapchat: "Snapchat",
      reddit: "Reddit",
      github: "GitHub",
      dribbble: "Dribbble",
      behance: "Behance",
      custom: "Özel simge",
    },
  },

  // Toolbar - Menu
  menu: {
    items: "Menü öğeleri",
    addItem: "Öğe ekle",
    removeItem: "Kaldır",
    text: "Metin",
    urlPlaceholder: "https://example.com",
    openInNewTab: "Yeni sekmede aç",
    bold: "Kalın",
    underline: "Altı çizili",
    color: "Renk",
    linkColor: "Bağlantı rengi",
    fontSize: "Yazı tipi boyutu",
    fontFamily: "Yazı tipi ailesi",
    separator: "Ayırıcı",
    separatorColor: "Ayırıcı rengi",
    spacing: "Aralık",
    textAlign: "Hizalama",
    addLinks: "Menü bağlantıları ekleyin",
  },

  // Toolbar - Table
  table: {
    dimensions: "Boyutlar",
    rows: "Satırlar",
    columns: "Sütunlar",
    hasHeaderRow: "Başlık satırı",
    headerBackgroundColor: "Başlık arka planı",
    noHeaderBg: "Arka plan yok",
    borderColor: "Kenarlık rengi",
    borderWidth: "Kenarlık genişliği",
    cellPadding: "Hücre dolgusu",
    fontFamily: "Yazı tipi ailesi",
    fontSize: "Yazı tipi boyutu",
    color: "Metin rengi",
    textAlign: "Hizalama",
    cellPlaceholder: "Metin girin...",
    mergeNext: "Sonraki hücreyle birleştir",
    splitCell: "Hücreyi böl",
    empty: "Tablo ekle",
  },

  // Toolbar - Paragraph
  paragraph: {
    paragraphSpacing: "Paragraf aralığı",
  },

  // Toolbar - Spacer
  spacer: {
    height: "Yükseklik",
  },

  // Toolbar - Countdown
  countdown: {
    targetDate: "Hedef tarih",
    timezone: "Saat dilimi",
    display: "Gösterim",
    days: "Gün",
    hours: "Saat",
    minutes: "Dakika",
    seconds: "Saniye",
    separator: "Ayırıcı",
    fontFamily: "Yazı tipi ailesi",
    inheritFont: "Varsayılan",
    digitFontSize: "Rakam boyutu",
    digitColor: "Rakam rengi",
    labelColor: "Etiket rengi",
    labelFontSize: "Etiket boyutu",
    background: "Arka plan",
    labels: "Etiketler",
    expiry: "Süre dolunca gösterilecek mesaj",
    expiredMessagePlaceholder: "Bu teklifin süresi doldu",
    expiredImageUrl: "Süresi dolmuş görsel URL'si",
    hideOnExpiry: "Süresi dolduğunda gizle",
    setDate: "Ayarlar panelinde bir hedef tarih belirleyin",
    noImage: "Geri sayım görseli yok. Sağlayıcı görsel URL'si döndürmedi.",
    imageFailed: "Geri sayım görseli yüklenemedi.",
    updating: "Güncelleniyor…",
  },

  // Custom Blocks
  customBlocks: {
    definitionNotFound: "Bilinmeyen blok türü — bu blok kayıtlı değil",
    renderError:
      "Bu blok oluşturulamadı. Blok şablonunda hatalar olup olmadığını kontrol edin.",
    fields: {
      required: "Zorunlu",
      addItem: "Öğe ekle",
      removeItem: "Kaldır",
      maxItemsReached: "En fazla öğe sayısına ulaşıldı",
      minItemsRequired: {
        one: "En az {count} öğe gerekli",
        other: "En az {count} öğe gerekli",
      },
    },
    toolbar: {
      noDefinition:
        "Özelliklerini düzenlemek için bu blok türünü SDK yapılandırmanıza kaydedin",
    },
    dataSource: {
      fetchButton: "İçerik yükle",
      changeButton: "Değiştir",
      fetching: "Yükleniyor...",
      readOnlyTooltip: "Bu değer veri kaynağınızdan yüklenir",
      fetchError: "İçerik yüklenemedi",
    },
  },

  // Toolbar - HTML
  html: {
    content: "HTML İçeriği",
    preview: "Özel HTML bloğu",
    empty: "Panele HTML içeriği ekleyin",
    logicOnly: "Yalnızca mantık — önizlemede gösterilmez",
    sanitizationHint:
      "HTML olduğu gibi dışa aktarılır ve temizlenmez; içeriğin güvenli olduğundan emin olun.",
  },

  // Toolbar - Common block settings
  blockSettings: {
    spacing: "Aralık",
    padding: "Dolgu",
    background: "Arka plan",
    fullWidthBackground: "Tam genişlikte arka plan",
    contentBackground: "İçerik arka planı",
    borderWidth: "Kenarlık genişliği",
    borderStyle: "Kenarlık stili",
    borderColor: "Kenarlık rengi",
    border: "Kenarlık",
    borderSide: "Kenar",
    linkSides: "Tüm kenarlarda aynı kenarlık",
    unlinkSides: "Her kenarı ayrı ayarla",
    linkCorners: "Tüm köşelerde aynı yarıçap",
    unlinkCorners: "Her köşeyi ayrı ayarla",
    cornerTopLeft: "Sol üst",
    cornerTopRight: "Sağ üst",
    cornerBottomRight: "Sağ alt",
    cornerBottomLeft: "Sol alt",
    color: "Renk",
    backgroundImage: "Görsel",
    backgroundImagePlaceholder: "https://example.com/background.jpg",
    backgroundSize: "Boyut",
    backgroundSizeCover: "Doldur",
    backgroundSizeContain: "Sığdır",
    backgroundSizeAuto: "Orijinal",
    backgroundPosition: "Konum",
    backgroundPositionTopLeft: "Sol üst",
    backgroundPositionTopCenter: "Üst orta",
    backgroundPositionTopRight: "Sağ üst",
    backgroundPositionCenterLeft: "Orta sol",
    backgroundPositionCenter: "Merkez",
    backgroundPositionCenterRight: "Orta sağ",
    backgroundPositionBottomLeft: "Sol alt",
    backgroundPositionBottomCenter: "Alt orta",
    backgroundPositionBottomRight: "Sağ alt",
    backgroundRepeat: "Görseli tekrarla",
    heroHeight: "Yükseklik",
    heroHeightFit: "İçeriği sığdır",
    heroHeightImage: "Görsele uydur",
    heroHeightFixed: "Sabit",
    heroAlign: "İçerik konumu",
    heroAlignTop: "Üst",
    heroAlignMiddle: "Orta",
    heroAlignBottom: "Alt",
    heroMatchImageMergeTag:
      "Görsele göre boyutlandırma için doğrudan görsel URL'si gerekir; birleştirme etiketinin okunabilir boyutu yoktur.",
    heroSizeUnknown:
      "Bu görselin boyutu henüz bilinmediğinden bölüm, içerik yüksekliğinde gösterilir.",
    display: "Gösterim",
    showOnDesktop: "Masaüstünde göster",
    showOnMobile: "Mobil cihazda göster",
    hiddenOnDevice: "Şu cihazda gizli: {device}",
    displayCondition: "Görüntüleme koşulu",
    selectCondition: "Koşul seç",
    removeCondition: "Koşulu kaldır",
    addCondition: "Koşul ekle",
    editCondition: "Düzenle",
    noCondition: "Her zaman görünür",
    conditionApplied: "Koşul uygulandı",
    customCondition: "Özel koşul",
    customConditionLabel: "Koşul adı",
    customConditionBefore: "Önce (açılış mantığı)",
    customConditionAfter: "Sonra (kapanış mantığı)",
    applyCondition: "Uygula",
    cancelCondition: "İptal",
    customBadge: "Özel",
    restoreHiddenBlocks: "Tüm gizli blokları göster",
  },

  // Template settings
  templateSettings: {
    layout: "Düzen",
    widthPreset: "Hazır genişlik",
    customWidth: "Özel genişlik",
    appearance: "Görünüm",
    backgroundColor: "Arka plan rengi",
    textColor: "Metin rengi",
    linkColor: "Bağlantı rengi",
    linkUnderline: "Bağlantıları altı çizili göster",
    fontFamily: "Yazı tipi ailesi",
    preheaderText: "Ön başlık metni",
    preheaderTextPlaceholder:
      "Gelen kutusunda konu satırından sonra gösterilen önizleme metni...",
    preheaderTextHint:
      "Bu metin, e-posta istemcisi önizlemelerinde konu satırından sonra görünür. Birleştirme etiketlerini destekler.",
    language: "Dil",
    contentLocale: "İçerik dili",
    contentLocaleHint:
      "BCP 47 kodu (ör. en, de, pt-BR). Ekran okuyucuların içeriği doğru telaffuz etmesi için e-postanın lang özelliğini ayarlar.",
    contentDirection: "Sağdan sola",
    contentDirectionHint:
      "E-postanın yazı yönü, düzenleyici dilinden bağımsızdır. Ayarlanmazsa içerik dilini izler (Arapça, İbranice vb.).",
    tips: "İpuçları",
    tip1: "600px, e-posta şablonları için standart genişliktir",
    tip2: "En iyi uyumluluk için web güvenli yazı tipleri kullanın",
    tip3: "Açık renkli arka planlar okunabilirliği artırır",
  },

  // Spacing control
  spacingControl: {
    lockAll: "Her tarafı kilitle",
    unlock: "Kenarların kilidini aç",
    top: "Üst",
    right: "Sağ",
    bottom: "Alt",
    left: "Sol",
    decreaseTop: "Üst boşluğu azalt",
    increaseTop: "Üst boşluğu artır",
    decreaseLeft: "Sol boşluğu azalt",
    increaseLeft: "Sol boşluğu artır",
    decreaseRight: "Sağ boşluğu azalt",
    increaseRight: "Sağ boşluğu artır",
    decreaseBottom: "Alt boşluğu azalt",
    increaseBottom: "Alt boşluğu artır",
  },

  // Color Picker
  colorPicker: {
    pickColor: "Renk seç",
    hexValue: "Onaltılı renk değeri",
    notSet: "Ayarlanmadı",
    clear: "Rengi temizle",
    transparent: "Şeffaf",
    presetColors: "Önceden ayarlanmış renkler",
  },

  // Merge Tag
  mergeTag: {
    editAsText: "Metin olarak düzenle",
    fieldGroup: "Birleştirme etiketli değer",
    remove: "Birleştirme etiketini kaldır",
    insert: "Birleştirme etiketi ekle",
    insertShort: "Birleştirme etiketi",
    editValue: "Birleştirme etiketi değerini düzenle",
    changeTag: "Birleştirme etiketini değiştir: {label}",
    unknownLabel: "Birleştirme etiketi",
    deleteMergeTag: "Birleştirme etiketini sil",
    suggestionEmpty: "Eşleşen birleştirme etiketi yok",
    picker: {
      title: "Birleştirme etiketi ekle",
      changeTitle: "Birleştirme etiketini değiştir",
      searchPlaceholder: "Birleştirme etiketlerini ara",
      searchAriaLabel: "Birleştirme etiketlerini ara",
      noResults: "Eşleşen birleştirme etiketi yok",
      empty: "Birleştirme etiketi yapılandırılmamış",
      otherGroup: "Diğer",
      close: "Kapat",
      groupCount: "{count}",
      sample: "Önizleme: {sample}",
    },
  },

  // Logic tags (standalone, separate from merge tags)
  logicTag: {
    insert: "Mantık ekle",
    insertShort: "Mantık",
    picker: {
      title: "Mantık ekle",
      searchPlaceholder: "Mantıksal etiketleri ara",
      searchAriaLabel: "Mantıksal etiketleri ara",
      noResults: "Eşleşen mantıksal etiket yok",
      empty: "Hiçbir mantıksal etiket yapılandırılmadı",
      otherGroup: "Diğer",
      close: "Kapat",
    },
  },

  // Canvas
  canvas: {
    noBlocks: "Henüz blok yok",
    dragHint: "Kenar çubuğundaki blokları sürükleyerek sıfırdan başlayın",
    dropHere: "Buraya bırakın",
  },

  // Sidebar
  savedBlocks: {
    title: "Kayıtlı bloklar",
    saveAsBlock: "Blok olarak kaydet",
    name: "Ad",
    namePlaceholder: "örn. Üst bilgi, alt bilgi, CTA...",
    save: "Bloğu kaydet",
    saving: "Kaydediliyor...",
    cancel: "İptal",
    empty: "Henüz kayıtlı blok yok",
    emptyHint:
      "Daha sonra yeniden kullanmak için şablonlarınızdaki blokları kaydedin.",
    noResults: "Aramanızla eşleşen kayıtlı blok yok",
    search: "Kayıtlı blokları ara...",
    loading: "Kayıtlı bloklar yükleniyor…",
    category: "Kategori",
    noCategory: "Kategori yok",
    categoryPlaceholder: "örn. Başlıklar, kampanyalar... (isteğe bağlı)",
    allCategories: "Tüm kategoriler",
    filterByCategory: "Kategoriye göre filtrele",
    insert: "Ekle",
    rename: "Yeniden adlandır",
    delete: "Sil",
    // The delete confirm shows the short label and is named by the question,
    // so the label must stay part of the question (WCAG 2.5.3).
    deleteConfirm: "Bu kayıtlı blok silinsin mi?",
    deleteConfirmShort: "Silinsin mi?",
    blockCount: {
      one: "{count} blok",
      other: "{count} blok",
    },
    browse: "Kayıtlı bloklara göz at",
    selectToPreview: "Önizlemek için kayıtlı bir bloğu seçin",
    insertAtBeginning: "Başlangıçta",
    insertAfterBlock: "Şu bloktan sonra: {block}",
    insertAtEnd: "Sonda",
    insertPosition: "Ekleme konumu",
    close: "Kapat",
    pickToolbar: "Kayıtlı blok seçimi",
    pickCount: {
      one: "{count} blok seçildi",
      other: "{count} blok seçildi",
    },
    pickHint: "Eklemek veya kaldırmak için bloklara tıklayın",
    savingCount: {
      one: "{count} blok kaydediliyor:",
      other: "{count} blok kaydediliyor:",
    },
    reorderHint:
      "Yeniden sıralamak için sürükleyin — bloklar bu sırayla kaydedilir",
    reorderHandle: "{block} bloğunu yeniden sırala, konum {position}/{total}",
    reorderAnnouncement: "{block}, {total} konumdan {position}. konuma taşındı",
    expand: "Genişlet",
    collapse: "Daralt",
    expandPreview: "{block} önizlemesini genişlet",
    collapsePreview: "{block} önizlemesini daralt",
  },
  comments: {
    filterLanguage: "Bu dil",
    button: "Yorumlar",
    title: "Yorumlar",
    close: "Kapat",
    placeholder: "Yorum yazın...",
    replyPlaceholder: "Yanıt yazın...",
    reply: "Yanıtla",
    resolve: "Çözüldü olarak işaretle",
    unresolve: "Yeniden aç",
    delete: "Sil",
    edit: "Düzenle",
    cancel: "İptal",
    save: "Kaydet",
    noComments: "Henüz yorum yok",
    noCommentsHint:
      "Şablona veya belirli bir bloğa yorum ekleyerek bir konuşma başlatın.",
    deleteConfirm: "Bu yorum silinsin mi?",
    filterAll: "Tümü",
    filterUnresolved: "Çözülmemiş",
    filterBlock: "Bu blok",
    jumpToBlock: "Blok",
    ownedByYou: "Siz",
    edited: "düzenlendi",
    resolvedBy: "{name} tarafından çözüldü",
    replies: {
      one: "{count} yanıt",
      other: "{count} yanıt",
    },
    missingBlock: "Eksik blok",
  },
  collaboration: {
    people: "Bu şablonu düzenleyen kişiler",
    guest: "Misafir",
    connected: "Canlı",
    reconnecting: "Yeniden bağlanılıyor…",
    offline: "Çevrimdışı",
    editing: "{name} düzenliyor",
    selectionRefused: "{name} bu bloğu düzenliyor.",
    editRefused:
      "Değişikliğiniz kaydedilmedi: bu bölümü önce başka biri değiştirdi.",
    editRefusedLocked:
      "Değişikliğiniz kaydedilmedi: {name} bu bloğu düzenliyor.",
    editTooLarge: "Değişikliğiniz kaydedilmedi: çok büyük.",
    undoSkipped:
      "Bu adım geri alınamadı: o zamandan beri başka biri bunu değiştirdi.",
    replaceRefused:
      "Diğerleri düzenleme yaparken şablon değiştirilemez: {names}.",
    reconnectingNotice:
      "Yeniden bağlanılıyor… Düzenlemeye devam edebilirsiniz.",
    dismiss: "Kapat",
    anAgent: "Bir ajan",
    agentFor: "{name} için {client}",
    aiFor: "AI ({name} için)",
    agentChangedBlocks: {
      one: "{who} bir bloğu değiştirdi.",
      other: "{who} {count} bloğu değiştirdi.",
    },
    agentChangedSettings: "{who} şablon ayarlarını değiştirdi.",
    agentChangedBlocksAndSettings: {
      one: "{who} bir bloğu ve şablon ayarlarını değiştirdi.",
      other: "{who} {count} bloğu ve şablon ayarlarını değiştirdi.",
    },
    agentUpdatedTemplate: "{who} şablonu güncelledi.",
  },
  ai: {
    altText: {
      stale: "Görsel değişti. Alternatif metni tekrar yazın.",
      bulk: "Eksik alternatif metni yaz ({count})",
      review: "Alternatif metni inceleyin",
      applyAccepted: "Kabul edilenleri uygula ({count})",
      progress: "Alternatif metin yazılıyor… {done} / {total}",
      button: "Alternatif metin yaz",
      drafting: "Alternatif metin yazılıyor…",
      title: "Alternatif metin",
      accept: "Kabul et",
      decorative: "Dekoratif olarak işaretle",
      cancel: "İptal",
      note: "AI tarafından hazırlandı. Görselin amacını doğru anlattığından emin olun.",
      failed: "Bu görsel için alternatif metin yazılamadı. Kendiniz yazın.",
    },
    fix: {
      button: "AI ile düzelt",
      fixing: "Düzeltiliyor…",
      stillFlagged: "Düzeltmeden sonra hâlâ işaretli",
    },
    starters: {
      emptyWelcome:
        "Yeni müşteriler için bir hoş geldiniz e-postası taslağı hazırlayın",
      emptyLaunch: "Ürün lansmanı duyurusu oluşturun",
      emptyNewsletter: "Aylık bir bülten düzeni oluşturun",
      filledShorten: "Metni kısaltın",
      filledFriendlier: "Tonu daha samimi yapın",
      filledDates: "Tarihleri ve teklifi güncelleyin",
      filledCta: "Net bir harekete geçirici mesaj ekleyin",
    },
    rewrite: {
      tooLarge:
        "Bu paragraf AI için çok uzun. En fazla 20.000 karakterden oluşan bir paragraf seçin.",
      title: "AI ile yeniden yaz",
      close: "Kapat",
      suggestionLabel: "AI önerisi",
      presets: {
        shorten: "Kısalt",
        expand: "Genişlet",
        friendlier: "Daha samimi",
        formal: "Daha resmi",
        fixGrammar: "Dil bilgisini düzelt",
        translate: "Çevir",
      },
      language: "Dil",
      instructionLabel: "Talimatınız",
      instructionPlaceholder: "Veya nasıl yeniden yazılacağını söyleyin…",
      run: "Yeniden yaz",
      rewriting: "Yeniden yazılıyor…",
      stop: "Durdur",
      replaceAction: "Değiştir",
      discard: "Vazgeç",
    },
    errors: {
      historyError: "Sohbet yüklenemedi. Tekrar deneyin.",
      missingProvider:
        "Bu AI hizmetinin değişikliklerini gösterebilmesi için şablon veya işbirliği sağlayıcısı gerekir.",
      featureUnavailable: "Bu AI özelliği mevcut değil.",
      limitReached: "AI kullanım hakkınız şimdilik doldu.",
      limitReachedUntil: "AI kullanım hakkınız {date} tarihine kadar doldu.",
      rateLimited: "Çok fazla AI isteği var. Biraz sonra tekrar deneyin.",
      turnRunning: "Bu şablonda zaten bir AI isteği çalışıyor.",
      contentTooLarge: "Bu şablon AI için çok büyük.",
      outputInvalid: "AI geçerli bir sonuç üretemedi. Tekrar deneyin.",
      providerError: "AI şu anda kullanılamıyor. Daha sonra tekrar deneyin.",
      templateChanged: "AI çalışırken şablon değişti.",
      blockLocked: "Birisi AI için gerekli bir bloğu düzenliyor.",
      undoRefused:
        "O zamandan beri birisi bu blokları değiştirdi, dolayısıyla bu işlem geri alınamaz.",
      redoRefused:
        "O zamandan beri birisi bu blokları değiştirdi, dolayısıyla bu işlem yeniden yapılamaz.",
      messageGone: "Bu mesaj artık sohbette yer almıyor.",
      generic: "Bir şeyler ters gitti. Tekrar deneyin.",
    },
    menu: {
      button: "AI",
      chat: "AI asistanı",
    },
    chat: {
      keptYourVersion:
        "AI çalışırken düzenleme yaptığınız için düzenleyici sizin sürümünüzü korudu. AI değişiklikleri sunucuda kayıtlı; görmek için yeniden yükleyin. Sürümünüzü kaydetmek bu değişikliklerin yerine geçer.",
      reload: "Yeniden yükle",
      attach: "Dosya ekle",
      dropHint: "Eklemek için görselleri veya PDF'leri bırakın",
      removeAttachment: "Eki kaldır: {name}",
      attachTooMany: "En fazla 4 dosya ekleyin.",
      attachTooLarge: "{name} 5 MB'tan büyük.",
      attachTotalTooLarge: "Eklerin toplamı en fazla 10 MB olabilir.",
      attachWrongType: "{name} bir görsel veya PDF değildir.",
      title: "AI asistanı",
      notice: "Yanıtlar ve değişiklikler AI tarafından oluşturulur.",
      close: "Kapat",
      newChat: "Yeni sohbet",
      inputPlaceholder: "İstediğiniz değişikliği açıklayın...",
      send: "Gönder",
      stop: "Durdur",
      placeholder:
        "İstediğiniz e-postayı açıklayın veya bunun değiştirilmesini isteyin.",
      loadingHistory: "Sohbet yükleniyor...",
      appliedChanges: {
        one: "{count} değişiklik uygulandı",
        other: "{count} değişiklik uygulandı",
      },
      undone: "Geri alındı",
      undo: "Geri al",
      redo: "Yinele",
      disclaimer: "AI hata yapabilir. Değişiklikleri kontrol edin.",
    },
    import: {
      menu: "Ekran görüntüsünden veya PDF dosyasından içe aktar",
      prompt: "Bu e-postayı ekteki tasarımdan oluşturun.",
      placeholderNote:
        "Görseller yer tutucu olarak gelir. İçe aktardıktan sonra bunları değiştirin.",
    },
    canvas: {
      importHint: "Mevcut bir tasarımınız mı var?",
      chatHint: "veya",
      chatHintSuffix: "açıklamanıza göre bir şablon taslağı oluştursun",
    },
  },
  versionHistory: {
    tooltip: "Sürüm geçmişi",
    dropdownTitle: "Sürüm geçmişi",
    empty: "Henüz sürüm yok",
    auto: "otomatik",
    olderVersion: "Eski sürüm",
    newerVersion: "Daha yeni sürüm",
  },
  versionPreview: {
    message: "Bu şablonun önceki bir sürümünün önizlemesini görüyorsunuz.",
    cancel: "İptal",
    restore: "Bu sürümü geri yükle",
    restoreConfirm: {
      title: "Bu sürüm geri yüklensin mi?",
      unsavedWithSave:
        "Kaydedilmemiş değişiklikleriniz var. Önce onları kaydederseniz geçmişinizde kalırlar; kaydetmeden geri yüklerseniz kaybolurlar.",
      unsavedNoSave:
        "Kaydedilmemiş değişiklikleriniz var ve bunları kaydedecek yeriniz yok. Bu sürümü geri yüklemek bunları kaybedecektir.",
      saveAndRestore: "Kaydet ve ardından geri yükle",
      restoreAnyway: "Yine de geri yükle",
      cancel: "İptal",
    },
  },
  previewResolution: {
    refresh: "Önizlemeyi yenile",
    resolving: "Önizleme çözümleniyor…",
    failed:
      "Önizleme hazırlanamadı; verileri tamamlanmamış şablon gösteriliyor.",
    hint: "Önizleme, arka uç tarafından tamamlanan verileri kullanır.",
  },
  mergeTagPreview: {
    label: "Birleştirme etiketi görünümü",
    sample: "Örnek",
    labelView: "Etiket",
  },
  testEmail: {
    title: "Test e-postası gönder",
    recipientLabel: "Alıcı",
    recipientPlaceholder: "you@example.com",
    invalidAddress: "Geçerli bir e-posta adresi girin.",
    preview: "Önizleme",
    previewHint:
      "Birleştirme etiketleri çözümlenmemiş olarak gösterilir; bunları arka ucunuz doldurur.",
    previewHintSample:
      "Birleştirme etiketleri örnek değerleri gösterir; arka ucunuz gerçek verileri doldurur.",
    recipientNotAllowed: "Bu adres izin verilenler listesinde değil.",
    send: "Gönder",
    sending: "Gönderiliyor...",
    cancel: "İptal",
    success: "Test e-postası başarıyla gönderildi",
    button: "Test",
  },
  sidebarNav: {
    browseSavedBlocks: "Kayıtlı bloklara göz at",
    palette: "Blok paleti",
    insertBlock: "{block} bloğunu ekle",
  },

  // Landmark region labels for assistive technology
  landmarks: {
    canvas: "E-posta tuvali",
    blockToolbar: "Blok özellikleri",
    rightSidebar: "Blok özellikleri ve şablon ayarları",
    reorderAnnouncements: "Blokları yeniden sıralama duyuruları",
  },

  // Placeholder shown while a lazily loaded panel or dialog downloads
  loading: {
    status: "Yükleniyor...",
  },

  // Editor loading and error messages
  errors: {
    editorLoading: "Düzenleyici yükleniyor...",
    editorLoadFailed: "Düzenleyici yüklenemedi.",
    retry: "Yeniden dene",
  },

  issues: {
    panelTitle: "Sorunlar",
    panelTabLabel: "Sorunlar",
    groupErrors: "Hatalar",
    groupWarnings: "Uyarılar",
    groupInfo: "Bilgi",
    jump: "Bloğa atla",
    fix: "Düzelt",
    emptyState: "Sorun yok — her şey yolunda.",
    badgeError: "Hatalar var",
    badgeWarning: "Uyarılar var",
    emailSize: "E-posta boyutu",
    sizeExplainer: "Gmail, yaklaşık 102 KB üzerindeki e-postaları keser.",
    checkSize: "Boyutu kontrol et",
    checkingSize: "Kontrol ediliyor…",
    checkSizeAgain: "Tekrar kontrol et",
    sizeResult: "{size} KB",
    sizePass: "{size} KB · Gmail e-postanın tamamını gösterir.",
    sizeOutdated: "Kontrolden bu yana içerik değişti.",
    sizeError: "Boyut kontrol edilemedi: {error}",
    learnMore: "Daha fazla bilgi",
    issueCountTooltip: {
      one: "{count} sorun",
      other: "{count} sorun",
    },
  },

  smallScreen: {
    title: "Daha büyük ekran gerekli",
    message:
      "Düzenleyicinin bu ekranın sunduğundan daha fazla alana ihtiyacı var. Düzenlemeye başlamak için tablette veya masaüstünde açın.",
  },
};

export default tr;
