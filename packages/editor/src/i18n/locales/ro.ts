import type en from "./en";

const ro: typeof en = {
  localization: {
    tagsDiffer: "Etichetele de îmbinare diferă",
    tagsDifferExplanation:
      "Etichetele de îmbinare nu corespund celor din textul {default}.",
    changed: "Modificat în {language}",
    notTranslatedCount: {
      one: "{count} netradus",
      few: "{count} netraduse",
      other: "{count} netraduse",
    },
    missingExplanation:
      "Nu este tradus încă. E-mailul afișează textul din {default}.",
    staleExplanation: "Textul din {default} s-a modificat după traducere.",
    currentExcerpt: "Acum: „{excerpt}”",
    useDefaultLanguage: "Folosiți {default}",
    changedProperties: {
      one: "{count} proprietate diferă de {default}.",
      few: "{count} proprietăți diferă de {default}.",
      other: "{count} de proprietăți diferă de {default}.",
    },
    resetChanges: "Resetați modificările",
    staleLanguages: {
      one: "Învechit în {count} limbă",
      few: "Învechit în {count} limbi",
      other: "Învechit în {count} de limbi",
    },
    open: "Deschideți",
    resetToDefault: "Reveniți la {default}",
    hiddenExplanation: "Acest bloc nu apare în e-mailul pentru {language}.",
    editingLanguage: "Se editează {language}",
    languageReadOnly: "Doar citire: {language} nu este activată",
    backToDefault: "Înapoi la {default}",
    translateFields: {
      one: "Traduceți {count} câmp",
      few: "Traduceți {count} câmpuri",
      other: "Traduceți {count} de câmpuri",
    },
    translationConfirmation: {
      one: "Traduceți din nou {count} câmp?",
      few: "Traduceți din nou toate cele {count} câmpuri?",
      other: "Traduceți din nou toate cele {count} de câmpuri?",
    },
    translateAllFields: {
      one: "Traduceți {count} câmp",
      few: "Traduceți toate cele {count} câmpuri",
      other: "Traduceți toate cele {count} de câmpuri",
    },
    translationDescription:
      "Aceasta înlocuiește traducerile existente în {language}, inclusiv modificările manuale. Puteți anula acțiunea.",
    translatedFields: {
      one: "S-a tradus {count} câmp.",
      few: "S-au tradus {count} câmpuri.",
      other: "S-au tradus {count} de câmpuri.",
    },
    translationTagsChanged: {
      one: "{count} câmp păstrat deoarece etichetele sale s-au schimbat.",
      few: "{count} câmpuri păstrate deoarece etichetele lor s-au schimbat.",
      other:
        "{count} de câmpuri păstrate deoarece etichetele lor s-au schimbat.",
    },
    translationSkippedLocked: {
      one: "{count} câmp omis deoarece este editat de altcineva.",
      few: "{count} câmpuri omise deoarece sunt editate de altcineva.",
      other: "{count} de câmpuri omise deoarece sunt editate de altcineva.",
    },
    translationMissing: {
      one: "{count} câmp nereturnat.",
      few: "{count} câmpuri nereturnate.",
      other: "{count} de câmpuri nereturnate.",
    },
    translationTooLarge: {
      one: "{count} câmp este prea lung pentru a fi tradus.",
      few: "{count} câmpuri sunt prea lungi pentru a fi traduse.",
      other: "{count} de câmpuri sunt prea lungi pentru a fi traduse.",
    },
    translationError: "Serviciul de traducere a răspuns: {message}",
    defaultRefused: "Nu s-a putut seta {language} ca limbă implicită: {reason}",
    defaultLockedReason: "altcineva editează acest șablon",
    complete: "Finalizat",
    gapTooltip: "{missing} lipsă, {stale} învechite",
    moreActions: "Mai multe acțiuni pentru {language}",
    makeDefaultLanguage: "Setați ca limbă implicită",
    makeDefault: "Setați ca implicit",
    makeDefaultConfirmation: "Setați {language} ca limbă implicită?",
    removeConfirmation: "Eliminați {language}?",
    removeDescription:
      "Aceasta șterge textul și modificările din {language}. Puteți anula acțiunea.",
    defaultChanged: "{language} este acum limba implicită.",
    missingCount: {
      one: "{count} lipsă",
      few: "{count} lipsă",
      other: "{count} lipsă",
    },
    staleCount: {
      one: "{count} învechit",
      few: "{count} învechite",
      other: "{count} învechite",
    },
    hiddenBeforeDefault: {
      one: "Afișați mai întâi {count} bloc ascuns în {language}",
      few: "Afișați mai întâi cele {count} blocuri ascunse în {language}",
      other: "Afișați mai întâi cele {count} de blocuri ascunse în {language}",
    },
    defaultNotEnabled: "Adăugați mai întâi {default} la limbile activate",
    defaultGaps: {
      one: "{count} câmp nu are text în {language} și păstrează textul din {default}. Traduceți-l mai întâi. {default} păstrează o copie; modificările ulterioare din {language} o marchează ca învechită.",
      few: "{count} câmpuri nu au text în {language} și păstrează textul din {default}. Traduceți-le mai întâi. {default} păstrează o copie; modificările ulterioare din {language} o marchează ca învechită.",
      other:
        "{count} de câmpuri nu au text în {language} și păstrează textul din {default}. Traduceți-le mai întâi. {default} păstrează o copie; modificările ulterioare din {language} o marchează ca învechită.",
    },
    defaultRemaining: {
      one: "{count} câmp este încă în {old}.",
      few: "{count} câmpuri sunt încă în {old}.",
      other: "{count} de câmpuri sunt încă în {old}.",
    },
    translateAllAgain: "Traduceți totul din nou…",
    translate: "Traduceți",
    retranslate: "Retraduceți",
    translating: "Se traduce {done} din {total}…",
    languages: "Limbi",
    default: "Implicit",
    notEnabled: "Neactivată",
    addLanguage: "Adăugați o limbă",
    removeLanguage: "Eliminați {language}",
    cancel: "Anulați",
    notTranslated: "Netradus",
    outOfDate: "Învechit",
    keep: "Păstrați",
    hidden: "Ascuns în {language}",
    show: "Afișați",
    hide: "Ascundeți în {language}",
    dismiss: "Închideți",
    structureNotice: "Modificările de structură se aplică fiecărei limbi.",
    aiActiveLanguage:
      "Asistentul AI editează în {language}. Modificările de structură se aplică tuturor limbilor.",
  },
  // Footer (OSS only)
  footer: {
    poweredBy: "Creat cu",
    linkTitle:
      "Templatical: editor de e-mailuri cu sursă deschisă, sub licență MIT",
  },

  // Header — template name + save state. Shown only when a templates provider
  // is configured.
  header: {
    save: "Salvați",
    saving: "Se salvează...",
    saved: "Salvat",
    unsaved: "Nesalvat",
    saveFailed: "Salvarea nu a reușit",
    saveNoTemplate: "Încărcați sau creați mai întâi un șablon",
    templateName: "Numele șablonului",
    rename: "Redenumiți șablonul",
    untitled: "Fără titlu",
    updatedAt: "Actualizat la {time}",
    createdAt: "Creat la {time}",
    updatedJustNow: "Actualizat chiar acum",
    createdJustNow: "Creat chiar acum",
  },

  // Relative timestamps, shared by every surface that shows one: the header's
  // updated line, saved blocks, comments and version history.
  time: {
    justNow: "Chiar acum",
    minutesAgo: {
      one: "acum {minutes} minut",
      few: "acum {minutes} minute",
      other: "acum {minutes} de minute",
    },
    hoursAgo: {
      one: "acum {hours} oră",
      few: "acum {hours} ore",
      other: "acum {hours} de ore",
    },
    daysAgo: {
      one: "acum {days} zi",
      few: "acum {days} zile",
      other: "acum {days} de zile",
    },
  },

  // History (undo/redo)
  history: {
    undo: "Anulați",
    redo: "Refaceți",
  },

  // Viewport toggle
  viewport: {
    label: "Dimensiunea ecranului",
    desktop: "Desktop",
    mobile: "Mobil",
  },
  mobileOverrides: {
    padding: "Spațierea interioară pe telefoane",
    resetToDesktop: "Folosiți valoarea de pe desktop",
    fontSize: "Dimensiunea fontului pe telefoane",
    textAlign: "Alinierea pe telefoane",
    sameAsDesktop: "La fel ca pe desktop",
  },

  // Dark mode preview
  darkMode: {
    enable: "Previzualizați modul întunecat",
    disable: "Previzualizați modul luminos",
  },

  // Preview mode
  previewMode: {
    enable: "Activați previzualizarea",
    disable: "Închideți previzualizarea",
  },

  // Sidebar - Block types
  blocks: {
    section: "Secțiune",
    hero: "Hero",
    image: "Imagine",
    title: "Titlu",
    paragraph: "Paragraf",
    button: "Buton",
    divider: "Separator",
    video: "Video",
    social: "Social",
    spacer: "Spațiu",
    html: "HTML",
    menu: "Meniu",
    table: "Tabel",
    countdown: "Numărătoare inversă",
  },

  // Placeholder text a newly inserted block starts with. Author-facing
  // prompts, meant to be overwritten — so they follow the editor UI locale.
  // Recipient-facing defaults live in `i18n/contentDefaults.ts` and follow
  // the template's own `settings.locale` instead.
  blockDefaults: {
    title: "Introduceți titlul",
    paragraph: "Introduceți textul aici",
    button: "Faceți clic aici",
  },

  // Right sidebar
  sidebar: {
    content: "Conținut",
    settings: "Setări",
    noSelection: "Niciun element selectat",
    noSelectionHint:
      "Selectați un bloc din zona de editare pentru a-l modifica",
  },

  // Toolbar - Common
  toolbar: {
    duplicate: "Duplicați",
    delete: "Ștergeți",
  },

  // Title editor toolbar
  titleEditor: {
    toolbar: "Formatarea titlului",
    bold: "Aldin (Ctrl+B)",
    italic: "Cursiv (Ctrl+I)",
    addLink: "Adăugați link",
  },

  // Paragraph editor toolbar
  paragraphEditor: {
    toolbar: "Formatarea textului",
    bold: "Aldin (Ctrl+B)",
    italic: "Cursiv (Ctrl+I)",
    underline: "Subliniere (Ctrl+U)",
    strikethrough: "Tăiat",
    subscript: "Indice",
    superscript: "Exponent",
    addLink: "Adăugați link",
    bulletList: "Listă cu marcatori",
    numberedList: "Listă numerotată",
    alignLeft: "Aliniați la stânga",
    alignCenter: "Aliniați la centru",
    alignRight: "Aliniați la dreapta",
    alignJustify: "Aliniați uniform",
    clearFormatting: "Ștergeți formatarea",
    insertEmoji: "Inserați emoji",
    fontFamily: "Familia de fonturi",
    defaultFont: "Implicit",
    fontSize: "Dimensiunea fontului",
    defaultSize: "Implicit",
    textColor: "Culoare text",
    highlightColor: "Culoare de evidențiere",
    lineHeight: "Înălțimea liniei",
    letterSpacing: "Spațiere între litere",
    // Placeholders of the narrow line-height and letter-spacing selects, which
    // carry the full name as their tooltip. Keep each to about two characters.
    lineHeightShort: "ÎL",
    letterSpacingShort: "SL",
    letterSpacingNormal: "Normal",
    emojiItemLabel: "Inserați emoji {emoji}",
  },

  // Block actions (BlockWrapper)
  blockActions: {
    drag: "Trageți pentru a reordona sau apăsați Space pentru a vă deplasa cu tastatura",
    dragLifted:
      "Se mută {block}. Folosiți săgețile sus și jos pentru repoziționare, Space sau Enter pentru plasare și Escape pentru anulare.",
    selectSection: "Selectați secțiunea",
    duplicate: "Duplicați blocul",
    delete: "Ștergeți blocul",
    hiddenOnViewport: "Ascuns pe {viewport}",
    saveAsBlock: "Salvați ca bloc",
    conditionToggle: "Comutați condiția de afișare",
    comments: "Comentarii ({count})",
    lifted: "{block} a fost ridicat. Poziția {position} din {total}.",
    moved: "{block} s-a mutat în poziția {position} din {total}.",
    dropped: "{block} a fost plasat la poziția {position} din {total}.",
    cancelled: "Mutare anulată. {block} a revenit la poziția {position}.",
  },

  // Toolbar - Section
  section: {
    dropHere: "Plasați blocurile aici",
    columns: "Coloane",
    column1: "1 coloană",
    column2: "2 coloane",
    column3: "3 coloane",
    column4: "4 coloane",
    ratio12: "Raport 1:2",
    ratio21: "Raport 2:1",
    ratio13: "Raport 1:3",
    ratio31: "Raport 3:1",
    ratio121: "Raport 1:2:1",
    columnsCustom: "Personalizate",
    columnWidths: "Lățimi de coloane",
    columnWidthAria: "Lățimea coloanei {index}",
    borderRadius: "Raza colțurilor",
    wrapperEnable: "Adăugați un cadru",
    wrapperLayoutConflict:
      "Editorul încadrează deja e-mailul. Un cadru suplimentar pentru această secțiune nu este acceptat — previzualizarea și exportul vor eșua.",
    stackOnMobile: "Așezați în coloană pe mobil",
    heroNeedsOneColumn:
      "Modul Hero necesită o singură coloană. Cu mai multe coloane, secțiunea apare ca una obișnuită.",
    heroAddImage: "Adăugați o imagine de fundal",
  },

  // Text editor link dialog
  linkDialog: {
    editLink: "Editați linkul",
    insertLink: "Inserați un link",
    updateLink: "Actualizați linkul",
    removeLink: "Eliminați linkul",
    cancel: "Anulați",
    urlPlaceholder: "https://example.com",
    urlLabel: "URL",
    colorLabel: "Culoare link",
  },

  // Toolbar - Title
  title: {
    level: "Nivelul titlului",
    heading1: "Titlu 1 (36px)",
    heading2: "Titlu 2 (28px)",
    heading3: "Titlu 3 (22px)",
    heading4: "Titlu 4 (18px)",
    fontFamily: "Familia de fonturi",
    inheritFont: "Folosiți fontul șablonului",
    color: "Culoare",
    align: "Aliniați",
    alignLeft: "Stânga",
    alignCenter: "Centru",
    alignRight: "Dreapta",
  },

  // Emoji picker
  emoji: {
    smileys: "Smiley-uri",
    gestures: "Gesturi",
    objects: "Obiecte",
  },

  // Toolbar - Image
  image: {
    imageUrl: "Adresa URL a imaginii",
    imageUrlPlaceholder: "https://...",
    altText: "Text alternativ",
    altTextPlaceholder: "Descrierea imaginii",
    width: "Lățime",
    fullWidth: "Lățime completă",
    widthCustom: "Personalizată",
    height: "Înălțime",
    heightAuto: "Auto",
    heightCustom: "Personalizată",
    lockAspectRatio: "Păstrați proporțiile imaginii",
    unlockAspectRatio: "Setați separat lățimea și înălțimea",
    heightCapped: "Limitată la lățimea coloanei; înălțime: {height}px",
    borderRadius: "Raza colțurilor",
    linkUrl: "Adresa URL a linkului",
    openInNewTab: "Deschideți într-o filă nouă",
    placeholderUrl: "Imagine temporară",
    optional: "(opțional)",
    placeholderUrlPlaceholder: "https://... (doar în timpul proiectării)",
    placeholderUrlTooltip:
      "Deoarece adresa URL a imaginii utilizează o etichetă de îmbinare, puteți furniza aici o imagine reală pentru a previzualiza aspectul în timpul proiectării. Acest lucru nu este inclus în rezultatul final.",
    clickToAdd: "Faceți clic pentru a adăuga adresa URL a imaginii",
    browseMedia: "Răsfoiți biblioteca media",
    dropToUpload: "Plasați imaginea pentru încărcare",
    uploading: "Se încarcă...",
    decorative: "Imagine decorativă",
    decorativeHint:
      "Ascunsă de cititoarele de ecran. Folosiți această opțiune doar pentru spațiere sau elemente decorative.",
    fluidOnMobile: "Lățime completă pe mobil",
    fluidOnMobileAuto: "Automat",
    fluidOnMobileAlways: "Întotdeauna",
    fluidOnMobileNever: "Niciodată",
  },

  // Toolbar - Video
  video: {
    videoUrl: "Adresa URL a videoclipului",
    videoUrlPlaceholder: "https://youtube.com/...",
    openInNewTab: "Deschideți într-o filă nouă",
    customThumbnail: "Miniatură personalizată",
    optional: "(opțional)",
    thumbnailPlaceholder: "Generat automat din adresa URL a videoclipului",
    altText: "Text alternativ",
    altTextPlaceholder: "Descrierea videoclipului",
    width: "Lățime",
    fullWidth: "Lățime completă",
    widthCustom: "Personalizată",
    height: "Înălțime",
    heightAuto: "Auto",
    heightCustom: "Personalizată",
    placeholderUrl: "Miniatură temporară",
    placeholderUrlPlaceholder: "https://... (doar în timpul proiectării)",
    placeholderUrlTooltip:
      "Deoarece adresa URL a videoclipului folosește o etichetă de îmbinare, puteți furniza aici o miniatură reală pentru a previzualiza aspectul în timpul proiectării. Acest lucru nu este inclus în rezultatul final.",
    addVideo: "Adăugați adresa URL a unui videoclip",
  },

  // Toolbar - Button
  button: {
    fontFamily: "Familia de fonturi",
    inheritFont: "Folosiți fontul șablonului",
    text: "Text",
    url: "URL",
    urlPlaceholder: "https://...",
    openInNewTab: "Deschideți într-o filă nouă",
    background: "Fundal",
    textColor: "Culoare text",
    borderRadius: "Raza colțurilor",
    fontSize: "Dimensiunea fontului",
    lineHeight: "Înălțimea liniei",
    fontWeight: "Grosimea fontului",
    fontWeightRegular: "Normal",
    fontWeightMedium: "Medie",
    fontWeightBold: "Aldin",
    width: "Lățime",
    widthAuto: "Potriviți la conținut",
    fullWidth: "Lățime completă",
    widthCustom: "Personalizată",
    widthUnit: "Unitate de lățime",
  },

  // Toolbar - Divider
  divider: {
    style: "Stil",
    solid: "Continuu",
    dashed: "Întrerupt",
    dotted: "Punctat",
    color: "Culoare",
    thickness: "Grosimea",
  },

  // Toolbar - Social Icons
  social: {
    icons: "Pictograme",
    addIcon: "Adăugați o pictogramă",
    addIcons: "Adăugați pictograme sociale",
    removeIcon: "Eliminați",
    urlPlaceholder: "https://...",
    style: "Stil",
    styleSolid: "Pline",
    styleOutlined: "Conturate",
    styleRounded: "Rotunjite",
    styleSquare: "Pătrate",
    styleCircle: "Circulare",
    stylePlain: "Simple",
    color: "Culoare",
    colorBrand: "Culori de marcă",
    colorDark: "Închise",
    colorLight: "Deschise",
    size: "Dimensiune",
    sizeSmall: "S",
    sizeMedium: "M",
    sizeLarge: "L",
    spacing: "Spațiere",
    align: "Aliniere",
    customIconHint:
      "Stilul și culoarea nu se aplică imaginilor personalizate. O imagine pătrată oferă cel mai bun rezultat.",
    customIconMissing: "Pictogramă personalizată fără imagine",
    platforms: {
      facebook: "Facebook",
      twitter: "X (Twitter)",
      instagram: "Instagram",
      linkedin: "LinkedIn",
      xing: "XING",
      youtube: "YouTube",
      tiktok: "TikTok",
      pinterest: "Pinterest",
      email: "E-mail",
      website: "Site web",
      whatsapp: "WhatsApp",
      telegram: "Telegram",
      discord: "Discord",
      snapchat: "Snapchat",
      reddit: "Reddit",
      github: "GitHub",
      dribbble: "Dribbble",
      behance: "Behance",
      custom: "Pictogramă personalizată",
    },
  },

  // Toolbar - Menu
  menu: {
    items: "Elemente de meniu",
    addItem: "Adăugați un element",
    removeItem: "Eliminați",
    text: "Text",
    urlPlaceholder: "https://example.com",
    openInNewTab: "Deschideți într-o filă nouă",
    bold: "Aldin",
    underline: "Subliniat",
    color: "Culoare",
    linkColor: "Culoare link",
    fontSize: "Dimensiunea fontului",
    fontFamily: "Familia de fonturi",
    separator: "Separator",
    separatorColor: "Culoarea separatorului",
    spacing: "Spațiere",
    textAlign: "Aliniere",
    addLinks: "Adăugați linkuri în meniu",
  },

  // Toolbar - Table
  table: {
    dimensions: "Dimensiuni",
    rows: "Rânduri",
    columns: "Coloane",
    hasHeaderRow: "Rând antet",
    headerBackgroundColor: "Fundal antet",
    noHeaderBg: "Fără fundal",
    borderColor: "Culoarea chenarului",
    borderWidth: "Lățimea chenarului",
    cellPadding: "Spațierea din celulă",
    fontFamily: "Familia de fonturi",
    fontSize: "Dimensiunea fontului",
    color: "Culoare text",
    textAlign: "Aliniere",
    cellPlaceholder: "Introduceți textul...",
    mergeNext: "Îmbinați cu celula următoare",
    splitCell: "Divizați celula",
    empty: "Adăugați un tabel",
  },

  // Toolbar - Paragraph
  paragraph: {
    paragraphSpacing: "Spațierea paragrafelor",
  },

  // Toolbar - Spacer
  spacer: {
    height: "Înălțime",
  },

  // Toolbar - Countdown
  countdown: {
    targetDate: "Data țintă",
    timezone: "Fus orar",
    display: "Afișare",
    days: "Zile",
    hours: "Ore",
    minutes: "Minute",
    seconds: "Secunde",
    separator: "Separator",
    fontFamily: "Familia de fonturi",
    inheritFont: "Implicit",
    digitFontSize: "Dimensiunea cifrelor",
    digitColor: "Culoarea cifrelor",
    labelColor: "Culoare etichetă",
    labelFontSize: "Dimensiunea etichetei",
    background: "Fundal",
    labels: "Etichete",
    expiry: "Mesaj la expirare",
    expiredMessagePlaceholder: "Această ofertă a expirat",
    expiredImageUrl: "Adresa URL a imaginii de la expirare",
    hideOnExpiry: "Ascundeți când expiră",
    setDate: "Setați data țintă în panoul de setări",
    noImage:
      "Nu există imagine pentru numărătoarea inversă. Furnizorul gazdei nu a returnat adresa URL a imaginii.",
    imageFailed: "Imaginea cu numărătoarea inversă nu s-a încărcat.",
    updating: "Se actualizează…",
  },

  // Custom Blocks
  customBlocks: {
    definitionNotFound:
      "Tip de bloc necunoscut — acest bloc nu este înregistrat",
    renderError:
      "Acest bloc nu a putut fi redat. Verificați șablonul de bloc pentru erori.",
    fields: {
      required: "Obligatoriu",
      addItem: "Adăugați un element",
      removeItem: "Eliminați",
      maxItemsReached: "S-a atins numărul maxim de elemente",
      minItemsRequired: {
        one: "Este necesar cel puțin {count} element",
        few: "Sunt necesare cel puțin {count} elemente",
        other: "Sunt necesare cel puțin {count} de elemente",
      },
    },
    toolbar: {
      noDefinition:
        "Înregistrați acest tip de bloc în configurația SDK pentru a-i edita proprietățile",
    },
    dataSource: {
      fetchButton: "Încărcați conținutul",
      changeButton: "Modificați",
      fetching: "Se încarcă...",
      readOnlyTooltip: "Această valoare este încărcată din sursa dvs. de date",
      fetchError: "Nu s-a putut încărca conținutul",
    },
  },

  // Toolbar - HTML
  html: {
    content: "Conținut HTML",
    preview: "Bloc HTML personalizat",
    empty: "Adăugați conținut HTML în panou",
    logicOnly: "Doar logică — nu se afișează în previzualizare",
    sanitizationHint:
      "HTML este exportat ca atare, fără curățare. Asigurați-vă că este sigur.",
  },

  // Toolbar - Common block settings
  blockSettings: {
    spacing: "Spațiere",
    padding: "Spațiere interioară",
    background: "Fundal",
    fullWidthBackground: "Fundal cu lățime completă",
    contentBackground: "Fundal de conținut",
    borderWidth: "Lățimea chenarului",
    borderStyle: "Stil de chenar",
    borderColor: "Culoarea chenarului",
    border: "Chenar",
    borderSide: "Latură",
    linkSides: "Același chenar pe toate laturile",
    unlinkSides: "Setați fiecare latură separat",
    linkCorners: "Aceeași rază la toate colțurile",
    unlinkCorners: "Setați fiecare colț separat",
    cornerTopLeft: "Sus stânga",
    cornerTopRight: "Sus dreapta",
    cornerBottomRight: "Jos dreapta",
    cornerBottomLeft: "Jos stânga",
    color: "Culoare",
    backgroundImage: "Imagine",
    backgroundImagePlaceholder: "https://example.com/background.jpg",
    backgroundSize: "Dimensiune",
    backgroundSizeCover: "Umpleți",
    backgroundSizeContain: "Încadrați",
    backgroundSizeAuto: "Original",
    backgroundPosition: "Poziție",
    backgroundPositionTopLeft: "Sus stânga",
    backgroundPositionTopCenter: "Sus la centru",
    backgroundPositionTopRight: "Sus dreapta",
    backgroundPositionCenterLeft: "La centru-stânga",
    backgroundPositionCenter: "Centru",
    backgroundPositionCenterRight: "La centru-dreapta",
    backgroundPositionBottomLeft: "Jos stânga",
    backgroundPositionBottomCenter: "Jos la centru",
    backgroundPositionBottomRight: "Jos dreapta",
    backgroundRepeat: "Repetați imaginea",
    heroHeight: "Înălțime",
    heroHeightFit: "Potriviți la conținut",
    heroHeightImage: "Potriviți la imagine",
    heroHeightFixed: "Fixă",
    heroAlign: "Poziția conținutului",
    heroAlignTop: "Sus",
    heroAlignMiddle: "Mijloc",
    heroAlignBottom: "Jos",
    heroMatchImageMergeTag:
      "Potrivirea cu imaginea necesită o adresă URL directă: dimensiunea unei etichete de îmbinare nu poate fi citită.",
    heroSizeUnknown:
      "Dimensiunea imaginii nu este încă cunoscută, astfel încât secțiunea apare la înălțimea conținutului.",
    display: "Afișare",
    showOnDesktop: "Afișați pe desktop",
    showOnMobile: "Afișați pe mobil",
    hiddenOnDevice: "Ascuns pe {device}",
    displayCondition: "Condiție de afișare",
    selectCondition: "Selectați condiția",
    removeCondition: "Eliminați condiția",
    addCondition: "Adăugați o condiție",
    editCondition: "Editați",
    noCondition: "Întotdeauna vizibil",
    conditionApplied: "Condiție aplicată",
    customCondition: "Condiție personalizată",
    customConditionLabel: "Numele condiției",
    customConditionBefore: "Înainte (logica de deschidere)",
    customConditionAfter: "După (logica de închidere)",
    applyCondition: "Aplicați",
    cancelCondition: "Anulați",
    customBadge: "Personalizat",
    restoreHiddenBlocks: "Afișați toate blocurile ascunse",
  },

  // Template settings
  templateSettings: {
    layout: "Structură",
    widthPreset: "Lățime presetată",
    customWidth: "Lățime personalizată",
    appearance: "Aspect",
    backgroundColor: "Culoare de fundal",
    textColor: "Culoare text",
    linkColor: "Culoare link",
    linkUnderline: "Subliniați linkurile",
    fontFamily: "Familia de fonturi",
    preheaderText: "Text de preantet",
    preheaderTextPlaceholder:
      "Textul afișat după subiect în căsuța de e-mail...",
    preheaderTextHint:
      "Acest text apare după linia de subiect în previzualizările clientului de e-mail. Acceptă etichete de îmbinare.",
    language: "Limba",
    contentLocale: "Limba conținutului",
    contentLocaleHint:
      "Cod BCP 47 (de exemplu, en, de, pt-BR). Setează atributul lang al e-mailului, astfel încât cititoarele de ecran să pronunțe corect conținutul.",
    contentDirection: "De la dreapta la stânga",
    contentDirectionHint:
      "Direcția de scriere a e-mailului, independentă de limba editorului. Dacă nu este setată, urmează limba conținutului (arabă, ebraică etc.).",
    tips: "Sfaturi",
    tip1: "600px este lățimea standard pentru șabloanele de e-mail",
    tip2: "Folosiți fonturi sigure pentru web pentru cea mai bună compatibilitate",
    tip3: "Fundalurile deschise îmbunătățesc lizibilitatea",
  },

  // Spacing control
  spacingControl: {
    lockAll: "Blocați toate părțile",
    unlock: "Deblocați laturile",
    top: "Sus",
    right: "Dreapta",
    bottom: "Jos",
    left: "Stânga",
    decreaseTop: "Micșorați spațiul de sus",
    increaseTop: "Măriți spațiul de sus",
    decreaseLeft: "Micșorați spațiul din stânga",
    increaseLeft: "Măriți spațiul din stânga",
    decreaseRight: "Micșorați spațiul din dreapta",
    increaseRight: "Măriți spațiul din dreapta",
    decreaseBottom: "Micșorați spațiul de jos",
    increaseBottom: "Măriți spațiul de jos",
  },

  // Color Picker
  colorPicker: {
    pickColor: "Alegeți o culoare",
    hexValue: "Valoarea hexazecimală a culorii",
    notSet: "Nesetat",
    clear: "Ștergeți culoarea",
    transparent: "Transparent",
    presetColors: "Culori prestabilite",
  },

  // Merge Tag
  mergeTag: {
    editAsText: "Editați ca text",
    fieldGroup: "Valoare cu etichete de îmbinare",
    remove: "Eliminați eticheta de îmbinare",
    insert: "Inserați eticheta de îmbinare",
    insertShort: "Etichetă de îmbinare",
    editValue: "Editați valoarea etichetei de îmbinare",
    changeTag: "Modificați eticheta de îmbinare: {label}",
    unknownLabel: "Etichetă de îmbinare",
    deleteMergeTag: "Ștergeți eticheta de îmbinare",
    suggestionEmpty: "Nu există etichete de îmbinare care se potrivesc",
    picker: {
      title: "Inserați eticheta de îmbinare",
      changeTitle: "Schimbați eticheta de îmbinare",
      searchPlaceholder: "Căutați etichete de îmbinare",
      searchAriaLabel: "Căutați etichete de îmbinare",
      noResults: "Nu există etichete de îmbinare care se potrivesc",
      empty: "Nu sunt configurate etichete de îmbinare",
      otherGroup: "Altele",
      close: "Închideți",
      groupCount: "{count}",
      sample: "Previzualizare: {sample}",
    },
  },

  // Logic tags (standalone, separate from merge tags)
  logicTag: {
    insert: "Inserați logică",
    insertShort: "Logică",
    picker: {
      title: "Inserați logică",
      searchPlaceholder: "Căutați etichete logice",
      searchAriaLabel: "Căutați etichete logice",
      noResults: "Nu există etichete logice care se potrivesc",
      empty: "Nu au fost configurate etichete logice",
      otherGroup: "Altele",
      close: "Închideți",
    },
  },

  // Canvas
  canvas: {
    noBlocks: "Încă nu există blocuri",
    dragHint: "Începeți de la zero trăgând blocuri din bara laterală",
    dropHere: "Plasați aici",
  },

  // Sidebar
  savedBlocks: {
    title: "Blocuri salvate",
    saveAsBlock: "Salvați ca bloc",
    name: "Nume",
    namePlaceholder: "de ex. Antet, Subsol, CTA...",
    save: "Salvați blocul",
    saving: "Se salvează...",
    cancel: "Anulați",
    empty: "Niciun bloc salvat încă",
    emptyHint:
      "Salvați blocurile din șabloanele dvs. pentru a le reutiliza mai târziu.",
    noResults: "Niciun bloc salvat nu corespunde căutării",
    search: "Căutați blocuri salvate...",
    loading: "Se încarcă blocurile salvate...",
    category: "Categorie",
    noCategory: "Fără categorie",
    categoryPlaceholder: "de ex. Anteturi, promoții... (opțional)",
    allCategories: "Toate categoriile",
    filterByCategory: "Filtrați după categorie",
    insert: "Inserați",
    rename: "Redenumiți",
    delete: "Ștergeți",
    // The delete confirm shows the short label and is named by the question,
    // so the label must stay part of the question (WCAG 2.5.3).
    deleteConfirm: "Ștergeți acest bloc salvat?",
    deleteConfirmShort: "Ștergeți?",
    blockCount: {
      one: "{count} bloc",
      few: "{count} blocuri",
      other: "{count} de blocuri",
    },
    browse: "Răsfoiți blocurile salvate",
    selectToPreview: "Selectați un bloc salvat pentru previzualizare",
    insertAtBeginning: "La început",
    insertAfterBlock: "După {block}",
    insertAtEnd: "La sfârșit",
    insertPosition: "Poziția de inserare",
    close: "Închideți",
    pickToolbar: "Selectarea blocurilor salvate",
    pickCount: {
      one: "{count} bloc selectat",
      few: "{count} blocuri selectate",
      other: "{count} de blocuri selectate",
    },
    pickHint: "Faceți clic pe blocuri pentru a le adăuga sau a le elimina",
    savingCount: {
      one: "Se salvează {count} bloc:",
      few: "Se salvează {count} blocuri:",
      other: "Se salvează {count} de blocuri:",
    },
    reorderHint:
      "Trageți pentru a reordona — blocurile sunt salvate în această ordine",
    reorderHandle: "Reordonați {block}, poziția {position} din {total}",
    reorderAnnouncement:
      "{block} a fost mutat în poziția {position} din {total}",
    expand: "Extindeți",
    collapse: "Restrângeți",
    expandPreview: "Extindeți previzualizarea {block}",
    collapsePreview: "Restrângeți previzualizarea pentru {block}",
  },
  comments: {
    filterLanguage: "Această limbă",
    button: "Comentarii",
    title: "Comentarii",
    close: "Închideți",
    placeholder: "Scrieți un comentariu...",
    replyPlaceholder: "Scrieți un răspuns...",
    reply: "Răspundeți",
    resolve: "Rezolvați",
    unresolve: "Redeschideți",
    delete: "Ștergeți",
    edit: "Editați",
    cancel: "Anulați",
    save: "Salvați",
    noComments: "Niciun comentariu încă",
    noCommentsHint:
      "Începeți o conversație adăugând un comentariu la șablon sau la un anumit bloc.",
    deleteConfirm: "Ștergeți acest comentariu?",
    filterAll: "Toate",
    filterUnresolved: "Nerezolvate",
    filterBlock: "Acest bloc",
    jumpToBlock: "Bloc",
    ownedByYou: "Dvs.",
    edited: "editat",
    resolvedBy: "Rezolvat de {name}",
    replies: {
      one: "{count} răspuns",
      few: "{count} răspunsuri",
      other: "{count} de răspunsuri",
    },
    missingBlock: "Blocul lipsește",
  },
  collaboration: {
    people: "Persoane care editează acest șablon",
    guest: "Oaspete",
    connected: "Conectat",
    reconnecting: "Se reconectează…",
    offline: "Offline",
    editing: "{name} editează",
    selectionRefused: "{name} editează acest bloc.",
    editRefused:
      "Modificarea dvs. nu a fost salvată: altcineva a schimbat mai întâi această parte.",
    editRefusedLocked:
      "Modificarea dvs. nu a fost salvată: {name} editează acel bloc.",
    editTooLarge: "Modificarea dvs. nu a fost salvată: este prea mare.",
    undoSkipped:
      "Nu am putut anula acel pas: altcineva l-a schimbat de atunci.",
    replaceRefused:
      "Nu se poate înlocui șablonul în timp ce alții editează: {names}.",
    reconnectingNotice: "Se reconectează… Puteți continua editarea.",
    dismiss: "Închideți",
    anAgent: "Un agent",
    agentFor: "{client} pentru {name}",
    aiFor: "AI (pentru {name})",
    agentChangedBlocks: {
      one: "{who} a modificat un bloc.",
      few: "{who} a modificat {count} blocuri.",
      other: "{who} a modificat {count} de blocuri.",
    },
    agentChangedSettings: "{who} a modificat setările șablonului.",
    agentChangedBlocksAndSettings: {
      one: "{who} a modificat un bloc și setările șablonului.",
      few: "{who} a modificat {count} blocuri și setările șablonului.",
      other: "{who} a modificat {count} de blocuri și setările șablonului.",
    },
    agentUpdatedTemplate: "{who} a actualizat șablonul.",
  },
  ai: {
    altText: {
      stale: "Imaginea s-a modificat. Scrieți din nou textul alternativ.",
      bulk: "Scrieți textul alternativ care lipsește ({count})",
      review: "Examinați textul alternativ",
      applyAccepted: "Aplicați cele acceptate ({count})",
      progress: "Se scrie text alternativ... {done} din {total}",
      button: "Scrieți text alternativ",
      drafting: "Se scrie textul alternativ…",
      title: "Text alternativ",
      accept: "Acceptați",
      decorative: "Marcați ca decorativă",
      cancel: "Anulați",
      note: "Generat de AI. Verificați dacă descrie rolul imaginii.",
      failed:
        "Nu s-a putut genera text alternativ pentru această imagine. Scrieți-l manual.",
    },
    fix: {
      button: "Corectați cu AI",
      fixing: "Se remediază…",
      stillFlagged: "Încă semnalat după remediere",
    },
    starters: {
      emptyWelcome: "Creați un e-mail de bun venit pentru clienții noi",
      emptyLaunch: "Creați un anunț de lansare a produsului",
      emptyNewsletter: "Creați un șablon pentru un buletin informativ lunar",
      filledShorten: "Scurtați textul",
      filledFriendlier: "Folosiți un ton mai prietenos",
      filledDates: "Actualizați datele și oferta",
      filledCta: "Adăugați un îndemn clar la acțiune",
    },
    rewrite: {
      tooLarge:
        "Acest paragraf este prea lung pentru AI. Selectați un paragraf cu cel mult 20.000 de caractere.",
      title: "Rescrieți cu AI",
      close: "Închideți",
      suggestionLabel: "Sugestie AI",
      presets: {
        shorten: "Scurtați",
        expand: "Extindeți",
        friendlier: "Mai prietenos",
        formal: "Mai formal",
        fixGrammar: "Remediați gramatica",
        translate: "Traduceți",
      },
      language: "Limba",
      instructionLabel: "Instrucțiunea dvs.",
      instructionPlaceholder: "Sau descrieți cum doriți să fie rescris…",
      run: "Rescrieți",
      rewriting: "Se rescrie…",
      stop: "Opriți",
      replaceAction: "Înlocuiți",
      discard: "Renunțați",
    },
    errors: {
      historyError: "Nu s-a putut încărca conversația. Încercați din nou.",
      missingProvider:
        "Pentru a afișa modificările, acest serviciu AI necesită un furnizor de șabloane sau de colaborare.",
      featureUnavailable: "Această funcție AI nu este disponibilă.",
      limitReached: "Ați epuizat momentan limita de utilizare AI.",
      limitReachedUntil: "Ați epuizat limita de utilizare AI până la {date}.",
      rateLimited:
        "Prea multe solicitări AI. Încercați din nou peste un moment.",
      turnRunning: "O solicitare AI rulează deja pe acest șablon.",
      contentTooLarge: "Acest șablon este prea mare pentru AI.",
      outputInvalid:
        "AI nu a putut produce un rezultat valid. Încercați din nou.",
      providerError:
        "AI nu este disponibil momentan. Încercați din nou mai târziu.",
      templateChanged: "Șablonul s-a modificat în timp ce AI lucra.",
      blockLocked: "Cineva editează un bloc de care AI avea nevoie.",
      undoRefused:
        "Cineva a schimbat aceste blocuri de atunci, așa că acest lucru nu poate fi anulat.",
      redoRefused:
        "Cineva a schimbat aceste blocuri de atunci, așa că acest lucru nu poate fi refăcut.",
      messageGone: "Acest mesaj nu mai este în conversație.",
      generic: "A apărut o problemă. Încercați din nou.",
    },
    menu: {
      button: "AI",
      chat: "Asistent AI",
    },
    chat: {
      keptYourVersion:
        "Ați editat în timp ce AI funcționa, așa că acest editor v-a păstrat versiunea. Modificările AI sunt salvate pe server; reîncărcați pentru a le vedea. Salvarea versiunii dvs. le înlocuiește.",
      reload: "Reîncărcați",
      attach: "Atașați fișiere",
      dropHint: "Plasați imagini sau PDF-uri pentru a le atașa",
      removeAttachment: "Eliminați {name}",
      attachTooMany: "Atașați cel mult 4 fișiere.",
      attachTooLarge: "{name} este mai mare de 5 MB.",
      attachTotalTooLarge: "Atașamentele pot avea maximum 10 MB împreună.",
      attachWrongType: "{name} nu este o imagine sau un PDF.",
      title: "Asistent AI",
      notice: "Răspunsurile și modificările vin din AI.",
      close: "Închideți",
      newChat: "Conversație nouă",
      inputPlaceholder: "Descrieți modificarea dorită...",
      send: "Trimiteți",
      stop: "Opriți",
      placeholder:
        "Descrieți e-mailul pe care îl doriți sau cereți o modificare a acestuia.",
      loadingHistory: "Se încarcă conversația...",
      appliedChanges: {
        one: "{count} modificare aplicată",
        few: "{count} modificări aplicate",
        other: "{count} de modificări aplicate",
      },
      undone: "Anulat",
      undo: "Anulați",
      redo: "Refaceți",
      disclaimer: "AI poate face greșeli. Verificați modificările.",
    },
    import: {
      menu: "Importați din captură de ecran sau PDF",
      prompt: "Creați acest e-mail din designul atașat.",
      placeholderNote:
        "Imaginile vin ca substituenți. Înlocuiți-le după import.",
    },
    canvas: {
      importHint: "Aveți deja un design?",
      chatHint: "sau lăsați",
      chatHintSuffix: "să creeze un șablon din descrierea dvs.",
    },
  },
  versionHistory: {
    tooltip: "Istoricul versiunilor",
    dropdownTitle: "Istoricul versiunilor",
    empty: "Încă nu există versiuni",
    auto: "auto",
    olderVersion: "Versiune mai veche",
    newerVersion: "Versiune mai nouă",
  },
  versionPreview: {
    message: "Se previzualizează o versiune anterioară a acestui șablon.",
    cancel: "Anulați",
    restore: "Restaurați această versiune",
    restoreConfirm: {
      title: "Restaurați această versiune?",
      unsavedWithSave:
        "Aveți modificări nesalvate. Salvați-le mai întâi pentru a le păstra în istoric; dacă restaurați fără salvare, le veți pierde.",
      unsavedNoSave:
        "Aveți modificări nesalvate și nu le puteți salva. Le veți pierde dacă restaurați această versiune.",
      saveAndRestore: "Salvați, apoi restaurați",
      restoreAnyway: "Restaurați oricum",
      cancel: "Anulați",
    },
  },
  previewResolution: {
    refresh: "Reîmprospătați previzualizarea",
    resolving: "Se pregătește previzualizarea…",
    failed:
      "Previzualizarea nu a putut fi pregătită — se afișează șablonul fără datele completate.",
    hint: "Previzualizarea folosește datele completate de backend.",
  },
  mergeTagPreview: {
    label: "Vizualizarea etichetelor de îmbinare",
    sample: "Exemplu",
    labelView: "Etichetă",
  },
  testEmail: {
    title: "Trimiteți un e-mail de test",
    recipientLabel: "Destinatar",
    recipientPlaceholder: "you@example.com",
    invalidAddress: "Introduceți o adresă de e-mail validă.",
    preview: "Previzualizare",
    previewHint:
      "Etichetele de îmbinare sunt afișate nerezolvate — backend-ul dvs. le completează.",
    previewHintSample:
      "Etichetele de îmbinare afișează valori de exemplu — backend-ul dvs. completează datele reale.",
    recipientNotAllowed: "Adresa respectivă nu este în lista permisă.",
    send: "Trimiteți",
    sending: "Se trimite...",
    cancel: "Anulați",
    success: "E-mail de test trimis cu succes",
    button: "Testați",
  },
  sidebarNav: {
    browseSavedBlocks: "Răsfoiți blocurile salvate",
    palette: "Paleta de blocuri",
    insertBlock: "Inserați blocul {block}",
  },

  // Landmark region labels for assistive technology
  landmarks: {
    canvas: "Zona de editare a e-mailului",
    blockToolbar: "Proprietățile blocului",
    rightSidebar: "Proprietățile blocului și setările șablonului",
    reorderAnnouncements: "Anunțuri pentru reordonarea blocurilor",
  },

  // Placeholder shown while a lazily loaded panel or dialog downloads
  loading: {
    status: "Se încarcă...",
  },

  // Editor loading and error messages
  errors: {
    editorLoading: "Se încarcă editorul...",
    editorLoadFailed: "Editorul nu a putut fi încărcat.",
    retry: "Reîncercați",
  },

  issues: {
    panelTitle: "Probleme",
    panelTabLabel: "Probleme",
    groupErrors: "Erori",
    groupWarnings: "Avertismente",
    groupInfo: "Informații",
    jump: "Mergeți la bloc",
    fix: "Corectați",
    emptyState: "Nu există probleme — totul arată bine.",
    badgeError: "Conține erori",
    badgeWarning: "Conține avertismente",
    emailSize: "Dimensiunea e-mailului",
    sizeExplainer:
      "Gmail trunchiază e-mailurile mai mari de aproximativ 102 KB.",
    checkSize: "Verificați dimensiunea",
    checkingSize: "Se verifică…",
    checkSizeAgain: "Verificați din nou",
    sizeResult: "{size} KB",
    sizePass: "{size} KB · Gmail afișează întregul e-mail.",
    sizeOutdated: "Conținutul a fost modificat de la verificare.",
    sizeError: "Nu s-a putut verifica dimensiunea: {error}",
    learnMore: "Aflați mai multe",
    issueCountTooltip: {
      one: "{count} problemă",
      few: "{count} probleme",
      other: "{count} de probleme",
    },
  },

  smallScreen: {
    title: "Este necesar un ecran mai mare",
    message:
      "Editorul necesită mai mult spațiu decât oferă acest ecran. Deschideți-l pe o tabletă sau pe un computer pentru a edita.",
  },
};

export default ro;
