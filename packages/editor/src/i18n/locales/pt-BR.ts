import type en from "./en";

const ptBR: typeof en = {
  localization: {
    tagsDiffer: "As merge tags são diferentes",
    tagsDifferExplanation:
      "As merge tags não correspondem ao texto em {default}.",
    changed: "Alterado em {language}",
    notTranslatedCount: {
      one: "{count} sem tradução",
      other: "{count} sem tradução",
    },
    missingExplanation:
      "Ainda não traduzido. O e-mail mostra o texto em {default}.",
    staleExplanation: "O texto em {default} mudou desde a tradução.",
    currentExcerpt: "Agora: “{excerpt}”",
    useDefaultLanguage: "Usar {default}",
    changedProperties: {
      one: "{count} propriedade difere de {default}.",
      other: "{count} propriedades diferem de {default}.",
    },
    resetChanges: "Redefinir alterações",
    staleLanguages: {
      one: "Desatualizado em {count} idioma",
      other: "Desatualizado em {count} idiomas",
    },
    open: "Abrir",
    resetToDefault: "Redefinir para {default}",
    hiddenExplanation: "Este bloco não está no e-mail em {language}.",
    editingLanguage: "Editando {language}",
    languageReadOnly: "Somente leitura: {language} não está habilitado",
    backToDefault: "Voltar para {default}",
    translateFields: {
      one: "Traduzir {count} campo",
      other: "Traduzir {count} campos",
    },
    translationConfirmation: {
      one: "Traduzir o {count} campo novamente?",
      other: "Traduzir todos os {count} campos novamente?",
    },
    translateAllFields: {
      one: "Traduzir o {count} campo",
      other: "Traduzir todos os {count} campos",
    },
    translationDescription:
      "Isso substitui as traduções atuais em {language}, incluindo edições manuais. Você pode desfazer esta ação.",
    translatedFields: {
      one: "{count} campo traduzido.",
      other: "{count} campos traduzidos.",
    },
    translationTagsChanged: {
      one: "{count} mantido porque suas tags mudaram.",
      other: "{count} mantidos porque suas tags mudaram.",
    },
    translationSkippedLocked: {
      one: "{count} ignorado porque alguém o está editando.",
      other: "{count} ignorados porque alguém os está editando.",
    },
    translationMissing: {
      one: "{count} não retornado.",
      other: "{count} não retornados.",
    },
    translationTooLarge: {
      one: "{count} campo é longo demais para traduzir.",
      other: "{count} campos são longos demais para traduzir.",
    },
    translationError: "O serviço de tradução informou: {message}",
    defaultRefused:
      "Não foi possível definir {language} como idioma padrão: {reason}",
    defaultLockedReason: "outra pessoa está editando este template",
    complete: "Completo",
    gapTooltip: "{missing} ausentes, {stale} desatualizados",
    moreActions: "Mais ações para {language}",
    makeDefaultLanguage: "Definir como idioma padrão",
    makeDefault: "Definir como padrão",
    makeDefaultConfirmation: "Definir {language} como idioma padrão?",
    removeConfirmation: "Remover {language}?",
    removeDescription:
      "Isso exclui o texto e as alterações em {language}. Você pode desfazer esta ação.",
    defaultChanged: "{language} agora é o idioma padrão.",
    missingCount: { one: "{count} ausente", other: "{count} ausentes" },
    staleCount: {
      one: "{count} desatualizado",
      other: "{count} desatualizados",
    },
    hiddenBeforeDefault: {
      one: "Mostre primeiro o bloco oculto em {language} ({count})",
      other: "Mostre primeiro os {count} blocos ocultos em {language}",
    },
    defaultNotEnabled: "Adicione primeiro {default} aos idiomas habilitados",
    defaultGaps: {
      one: "{count} campo não tem texto em {language} e mantém o texto em {default}. Traduza-o primeiro. {default} mantém uma cópia; edições posteriores em {language} a marcam como desatualizada.",
      other:
        "{count} campos não têm texto em {language} e mantêm o texto em {default}. Traduza-os primeiro. {default} mantém uma cópia; edições posteriores em {language} a marcam como desatualizada.",
    },
    defaultRemaining: {
      one: "{count} campo ainda está em {old}.",
      other: "{count} campos ainda estão em {old}.",
    },
    translateAllAgain: "Traduzir tudo novamente…",
    translate: "Traduzir",
    retranslate: "Traduzir novamente",
    translating: "Traduzindo {done} de {total}…",
    languages: "Idiomas",
    default: "Padrão",
    notEnabled: "Não habilitado",
    addLanguage: "Adicionar idioma",
    removeLanguage: "Remover {language}",
    cancel: "Cancelar",
    notTranslated: "Não traduzido",
    outOfDate: "Desatualizado",
    keep: "Manter",
    hidden: "Oculto em {language}",
    show: "Mostrar",
    hide: "Ocultar em {language}",
    dismiss: "Fechar",
    structureNotice: "As alterações de estrutura se aplicam a todos os idiomas",
    aiActiveLanguage:
      "O chat de IA edita {language}. As alterações de estrutura se aplicam a todos os idiomas.",
  },
  // Footer (OSS only)
  footer: {
    poweredBy: "Desenvolvido por",
    linkTitle:
      "Templatical: editor de e-mail de código aberto, licenciado sob MIT",
  },

  // Header — nome do template + estado de salvamento. Exibido apenas quando um
  // provedor de templates está configurado.
  header: {
    save: "Salvar",
    saving: "Salvando...",
    saved: "Salvo",
    unsaved: "Não salvo",
    saveFailed: "Falha ao salvar",
    saveNoTemplate: "Carregue ou crie um template primeiro",
    templateName: "Nome do template",
    rename: "Renomear template",
    untitled: "Sem título",
    updatedAt: "Atualizado {time}",
    createdAt: "Criado {time}",
    updatedJustNow: "Atualizado agora mesmo",
    createdJustNow: "Criado agora mesmo",
  },

  // Relative timestamps, shared by every surface that shows one: the header's
  // updated line, saved blocks, comments and version history.
  time: {
    justNow: "Agora mesmo",
    minutesAgo: { one: "há {minutes}min", other: "há {minutes}min" },
    hoursAgo: { one: "há {hours}h", other: "há {hours}h" },
    daysAgo: { one: "há {days}d", other: "há {days}d" },
  },

  // History (undo/redo)
  history: {
    undo: "Desfazer",
    redo: "Refazer",
  },

  // Viewport toggle
  viewport: {
    label: "Viewport",
    desktop: "Desktop",
    mobile: "Mobile",
  },
  mobileOverrides: {
    padding: "Preenchimento no celular",
    resetToDesktop: "Usar o valor do desktop",
    fontSize: "Tamanho da fonte no celular",
    textAlign: "Alinhamento no celular",
    sameAsDesktop: "Igual ao desktop",
  },

  // Dark mode preview
  darkMode: {
    enable: "Visualizar Modo Escuro",
    disable: "Visualizar Modo Claro",
  },

  // Preview mode
  previewMode: {
    enable: "Modo de Visualização",
    disable: "Sair da Visualização",
  },

  // Sidebar - Block types
  blocks: {
    section: "Seção",
    hero: "Hero",
    image: "Imagem",
    title: "Título",
    paragraph: "Parágrafo",
    button: "Botão",
    divider: "Divisor",
    video: "Vídeo",
    social: "Redes Sociais",
    spacer: "Espaçador",
    html: "HTML",
    menu: "Menu",
    table: "Tabela",
    countdown: "Contagem Regressiva",
  },

  // Placeholder text a newly inserted block starts with. Author-facing
  // prompts, meant to be overwritten — so they follow the editor UI locale.
  // Recipient-facing defaults live in `i18n/contentDefaults.ts` and follow
  // the template's own `settings.locale` instead.
  blockDefaults: {
    title: "Digite seu título",
    paragraph: "Digite seu texto aqui",
    button: "Clique aqui",
  },

  // Right sidebar
  sidebar: {
    content: "Conteúdo",
    settings: "Configurações",
    noSelection: "Nenhum elemento selecionado",
    noSelectionHint: "Selecione um bloco na tela para editá-lo",
  },

  // Toolbar - Common
  toolbar: {
    duplicate: "Duplicar",
    delete: "Excluir",
  },

  // Title editor toolbar
  titleEditor: {
    toolbar: "Formatação de título",
    bold: "Negrito (Ctrl+B)",
    italic: "Itálico (Ctrl+I)",
    addLink: "Adicionar Link",
  },

  // Paragraph editor toolbar
  paragraphEditor: {
    toolbar: "Formatação de texto",
    bold: "Negrito (Ctrl+B)",
    italic: "Itálico (Ctrl+I)",
    underline: "Sublinhado (Ctrl+U)",
    strikethrough: "Tachado",
    subscript: "Subscrito",
    superscript: "Sobrescrito",
    addLink: "Adicionar Link",
    bulletList: "Lista com Marcadores",
    numberedList: "Lista Numerada",
    alignLeft: "Alinhar à Esquerda",
    alignCenter: "Centralizar",
    alignRight: "Alinhar à Direita",
    alignJustify: "Justificar",
    clearFormatting: "Limpar Formatação",
    insertEmoji: "Inserir Emoji",
    fontFamily: "Família da Fonte",
    defaultFont: "Padrão",
    fontSize: "Tamanho da Fonte",
    defaultSize: "Padrão",
    textColor: "Cor do Texto",
    highlightColor: "Cor de Destaque",
    lineHeight: "Altura da Linha",
    letterSpacing: "Espaçamento entre Letras",
    lineHeightShort: "AL",
    letterSpacingShort: "EL",
    letterSpacingNormal: "Normal",
    emojiItemLabel: "Inserir emoji {emoji}",
  },

  // Block actions (BlockWrapper)
  blockActions: {
    drag: "Arraste para reordenar, ou pressione Espaço para mover com o teclado",
    dragLifted:
      "Movendo {block}. Use as setas para cima e para baixo para reposicionar, Espaço ou Enter para soltar, Escape para cancelar.",
    selectSection: "Selecionar seção",
    duplicate: "Duplicar bloco",
    delete: "Excluir bloco",
    hiddenOnViewport: "Oculto em {viewport}",
    saveAsBlock: "Salvar como Bloco",
    conditionToggle: "Alternar condição de exibição",
    comments: "Comentários ({count})",
    lifted: "{block} levantado. Posição {position} de {total}.",
    moved: "{block} movido para a posição {position} de {total}.",
    dropped: "{block} solto na posição {position} de {total}.",
    cancelled: "Movimento cancelado. {block} retornou à posição {position}.",
  },

  // Toolbar - Section
  section: {
    dropHere: "Solte blocos aqui",
    columns: "Colunas",
    column1: "1 Coluna",
    column2: "2 Colunas",
    column3: "3 Colunas",
    column4: "4 Colunas",
    ratio12: "Proporção 1:2",
    ratio21: "Proporção 2:1",
    ratio13: "Proporção 1:3",
    ratio31: "Proporção 3:1",
    ratio121: "Proporção 1:2:1",
    columnsCustom: "Personalizado",
    columnWidths: "Larguras das colunas",
    columnWidthAria: "Largura da coluna {index}",
    borderRadius: "Arredondamento das Bordas",
    wrapperEnable: "Adicionar wrapper",
    wrapperLayoutConflict:
      "Este editor já emoldura o e-mail. Um quadro extra nesta seção não é suportado — a visualização e a exportação falharão.",
    stackOnMobile: "Empilhar no celular",
    heroNeedsOneColumn:
      "O modo hero precisa de uma coluna. Com mais colunas, esta seção aparece como uma seção normal.",
    heroAddImage: "Adicione uma imagem de fundo",
  },

  // Text editor link dialog
  linkDialog: {
    editLink: "Editar Link",
    insertLink: "Inserir Link",
    updateLink: "Atualizar Link",
    removeLink: "Remover Link",
    cancel: "Cancelar",
    urlPlaceholder: "https://exemplo.com",
    urlLabel: "URL",
    colorLabel: "Cor do Link",
  },

  // Toolbar - Title
  title: {
    level: "Nível do Cabeçalho",
    heading1: "Cabeçalho 1 (36px)",
    heading2: "Cabeçalho 2 (28px)",
    heading3: "Cabeçalho 3 (22px)",
    heading4: "Cabeçalho 4 (18px)",
    fontFamily: "Família da Fonte",
    inheritFont: "Usar fonte do template",
    color: "Cor",
    align: "Alinhamento",
    alignLeft: "Esquerda",
    alignCenter: "Centro",
    alignRight: "Direita",
  },

  // Emoji picker
  emoji: {
    smileys: "Sorrisos",
    gestures: "Gestos",
    objects: "Objetos",
  },

  // Toolbar - Image
  image: {
    imageUrl: "URL da Imagem",
    imageUrlPlaceholder: "https://...",
    altText: "Texto Alternativo",
    altTextPlaceholder: "Descrição da imagem",
    width: "Largura",
    fullWidth: "Largura Total",
    widthCustom: "Personalizada",
    height: "Altura",
    heightAuto: "Automática",
    heightCustom: "Personalizada",
    lockAspectRatio: "Manter as proporções da imagem",
    unlockAspectRatio: "Definir largura e altura separadamente",
    heightCapped: "Limitada à largura da coluna, {height}px de altura",
    borderRadius: "Arredondamento das Bordas",
    linkUrl: "URL do Link",
    openInNewTab: "Abrir em nova aba",
    placeholderUrl: "Imagem de Espaço Reservado",
    optional: "(opcional)",
    placeholderUrlPlaceholder: "https://... (somente em design)",
    placeholderUrlTooltip:
      "Como a URL da imagem usa uma merge tag, você pode fornecer uma imagem real aqui para visualizar o layout durante o design. Isso não é incluído na saída final.",
    clickToAdd: "Clique para adicionar a URL da imagem",
    browseMedia: "Explorar Mídia",
    dropToUpload: "Solte a imagem para enviar",
    uploading: "Enviando…",
    decorative: "Imagem decorativa",
    decorativeHint:
      "Oculta para leitores de tela. Use apenas para espaçadores e elementos visuais.",
    fluidOnMobile: "Largura total no celular",
    fluidOnMobileAuto: "Automática",
    fluidOnMobileAlways: "Sempre",
    fluidOnMobileNever: "Nunca",
  },

  // Toolbar - Video
  video: {
    videoUrl: "URL do Vídeo",
    videoUrlPlaceholder: "https://youtube.com/...",
    openInNewTab: "Abrir em nova aba",
    customThumbnail: "Miniatura Personalizada",
    optional: "(opcional)",
    thumbnailPlaceholder: "Gerada automaticamente a partir da URL do vídeo",
    altText: "Texto Alternativo",
    altTextPlaceholder: "Descrição do vídeo",
    width: "Largura",
    fullWidth: "Largura Total",
    widthCustom: "Personalizada",
    height: "Altura",
    heightAuto: "Automática",
    heightCustom: "Personalizada",
    placeholderUrl: "Miniatura de Espaço Reservado",
    placeholderUrlPlaceholder: "https://... (somente em design)",
    placeholderUrlTooltip:
      "Como a URL do vídeo usa uma merge tag, você pode fornecer uma miniatura real aqui para visualizar o layout durante o design. Isso não é incluído na saída final.",
    addVideo: "Adicionar URL de vídeo",
  },

  // Toolbar - Button
  button: {
    fontFamily: "Família da Fonte",
    inheritFont: "Usar fonte do template",
    text: "Texto",
    url: "URL",
    urlPlaceholder: "https://...",
    openInNewTab: "Abrir em nova aba",
    background: "Plano de Fundo",
    textColor: "Cor do Texto",
    borderRadius: "Arredondamento das Bordas",
    fontSize: "Tamanho da Fonte",
    lineHeight: "Altura da Linha",
    fontWeight: "Peso",
    fontWeightRegular: "Comum",
    fontWeightMedium: "Médio",
    fontWeightBold: "Negrito",
    width: "Largura",
    widthAuto: "Ajustar ao conteúdo",
    fullWidth: "Largura Total",
    widthCustom: "Personalizada",
    widthUnit: "Unidade de largura",
  },

  // Toolbar - Divider
  divider: {
    style: "Estilo",
    solid: "Sólido",
    dashed: "Tracejado",
    dotted: "Pontilhado",
    color: "Cor",
    thickness: "Espessura",
  },

  // Toolbar - Social Icons
  social: {
    icons: "Ícones",
    addIcon: "Adicionar Ícone",
    addIcons: "Adicionar ícones de redes sociais",
    removeIcon: "Remover",
    urlPlaceholder: "https://...",
    style: "Estilo",
    styleSolid: "Sólido",
    styleOutlined: "Contornado",
    styleRounded: "Arredondado",
    styleSquare: "Quadrado",
    styleCircle: "Circular",
    stylePlain: "Simples",
    color: "Cor",
    colorBrand: "Cores da marca",
    colorDark: "Escura",
    colorLight: "Clara",
    size: "Tamanho",
    sizeSmall: "P",
    sizeMedium: "M",
    sizeLarge: "G",
    spacing: "Espaçamento",
    align: "Alinhamento",
    customIconHint:
      "O estilo e a cor não se aplicam a imagens personalizadas. Uma imagem quadrada funciona melhor.",
    customIconMissing: "Ícone personalizado sem imagem",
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
      website: "Site",
      whatsapp: "WhatsApp",
      telegram: "Telegram",
      discord: "Discord",
      snapchat: "Snapchat",
      reddit: "Reddit",
      github: "GitHub",
      dribbble: "Dribbble",
      behance: "Behance",
      custom: "Ícone personalizado",
    },
  },

  // Toolbar - Menu
  menu: {
    items: "Itens do Menu",
    addItem: "Adicionar Item",
    removeItem: "Remover",
    text: "Texto",
    urlPlaceholder: "https://exemplo.com",
    openInNewTab: "Abrir em nova aba",
    bold: "Negrito",
    underline: "Sublinhado",
    color: "Cor",
    linkColor: "Cor do Link",
    fontSize: "Tamanho da Fonte",
    fontFamily: "Família da Fonte",
    separator: "Separador",
    separatorColor: "Cor do Separador",
    spacing: "Espaçamento",
    textAlign: "Alinhamento",
    addLinks: "Adicionar links ao menu",
  },

  // Toolbar - Table
  table: {
    dimensions: "Dimensões",
    rows: "Linhas",
    columns: "Colunas",
    hasHeaderRow: "Linha de cabeçalho",
    headerBackgroundColor: "Plano de Fundo do Cabeçalho",
    noHeaderBg: "Sem plano de fundo",
    borderColor: "Cor da Borda",
    borderWidth: "Espessura da Borda",
    cellPadding: "Preenchimento da Célula",
    fontFamily: "Família da Fonte",
    fontSize: "Tamanho da Fonte",
    color: "Cor do Texto",
    textAlign: "Alinhamento",
    cellPlaceholder: "Digite o texto...",
    mergeNext: "Mesclar com a próxima célula",
    splitCell: "Dividir célula",
    empty: "Adicionar uma tabela",
  },

  // Toolbar - Paragraph
  paragraph: {
    paragraphSpacing: "Espaçamento de Parágrafo",
  },

  // Toolbar - Spacer
  spacer: {
    height: "Altura",
  },

  // Toolbar - Countdown
  countdown: {
    targetDate: "Data Alvo",
    timezone: "Fuso Horário",
    display: "Exibição",
    days: "Dias",
    hours: "Horas",
    minutes: "Minutos",
    seconds: "Segundos",
    separator: "Separador",
    fontFamily: "Família da Fonte",
    inheritFont: "Padrão",
    digitFontSize: "Tamanho dos Dígitos",
    digitColor: "Cor dos Dígitos",
    labelColor: "Cor dos Rótulos",
    labelFontSize: "Tamanho dos Rótulos",
    background: "Plano de Fundo",
    labels: "Rótulos",
    expiry: "Mensagem de Expiração",
    expiredMessagePlaceholder: "Esta oferta expirou",
    expiredImageUrl: "URL da Imagem de Expiração",
    hideOnExpiry: "Ocultar ao expirar",
    setDate: "Defina uma data alvo no painel de configurações",
    noImage:
      "Sem imagem de contagem regressiva. O provedor do host não retornou uma URL de imagem.",
    imageFailed: "Falha ao carregar a imagem de contagem regressiva.",
    updating: "Atualizando…",
  },

  // Custom Blocks
  customBlocks: {
    definitionNotFound:
      "Tipo de bloco desconhecido — este bloco não está registrado",
    renderError:
      "Este bloco não pôde ser renderizado. Verifique se há erros no template do bloco.",
    fields: {
      required: "Obrigatório",
      addItem: "Adicionar item",
      removeItem: "Remover",
      maxItemsReached: "Número máximo de itens atingido",
      minItemsRequired: {
        one: "Mínimo de {count} item obrigatório",
        other: "Mínimo de {count} itens obrigatórios",
      },
    },
    toolbar: {
      noDefinition:
        "Registre este tipo de bloco na sua configuração do SDK para editar suas propriedades",
    },
    dataSource: {
      fetchButton: "Carregar conteúdo",
      changeButton: "Alterar",
      fetching: "Carregando...",
      readOnlyTooltip: "Este valor é carregado da sua fonte de dados",
      fetchError: "Falha ao carregar conteúdo",
    },
  },

  // Toolbar - HTML
  html: {
    content: "Conteúdo HTML",
    preview: "Bloco HTML personalizado",
    empty: "Adicione conteúdo HTML no painel",
    logicOnly: "Somente lógica — não aparece na pré-visualização",
    sanitizationHint:
      "O HTML é exportado como está e não é sanitizado — garanta que o conteúdo seja seguro.",
  },

  // Toolbar - Common block settings
  blockSettings: {
    spacing: "Espaçamento",
    padding: "Preenchimento",
    background: "Plano de Fundo",
    fullWidthBackground: "Fundo na largura da tela",
    contentBackground: "Fundo do conteúdo",
    borderWidth: "Largura da borda",
    borderStyle: "Estilo da borda",
    borderColor: "Cor da borda",
    border: "Borda",
    borderSide: "Lado",
    linkSides: "Mesma borda em todos os lados",
    unlinkSides: "Definir cada lado separadamente",
    linkCorners: "Mesmo raio em todos os cantos",
    unlinkCorners: "Definir cada canto separadamente",
    cornerTopLeft: "Superior esquerdo",
    cornerTopRight: "Superior direito",
    cornerBottomRight: "Inferior direito",
    cornerBottomLeft: "Inferior esquerdo",
    color: "Cor",
    backgroundImage: "Imagem",
    backgroundImagePlaceholder: "https://example.com/background.jpg",
    backgroundSize: "Tamanho",
    backgroundSizeCover: "Preencher",
    backgroundSizeContain: "Ajustar",
    backgroundSizeAuto: "Original",
    backgroundPosition: "Posição",
    backgroundPositionTopLeft: "Em cima à esquerda",
    backgroundPositionTopCenter: "Em cima no centro",
    backgroundPositionTopRight: "Em cima à direita",
    backgroundPositionCenterLeft: "No centro à esquerda",
    backgroundPositionCenter: "No centro",
    backgroundPositionCenterRight: "No centro à direita",
    backgroundPositionBottomLeft: "Embaixo à esquerda",
    backgroundPositionBottomCenter: "Embaixo no centro",
    backgroundPositionBottomRight: "Embaixo à direita",
    backgroundRepeat: "Repetir imagem",
    heroHeight: "Altura",
    heroHeightFit: "Ajustar ao conteúdo",
    heroHeightImage: "Igual à imagem",
    heroHeightFixed: "Fixa",
    heroAlign: "Posição do conteúdo",
    heroAlignTop: "Topo",
    heroAlignMiddle: "Meio",
    heroAlignBottom: "Base",
    heroMatchImageMergeTag:
      "“Igual à imagem” precisa de uma URL de imagem direta: uma merge tag não tem tamanho para ler.",
    heroSizeUnknown:
      "O tamanho desta imagem ainda não é conhecido, então a seção aparece com a altura do seu conteúdo.",
    display: "Exibição",
    showOnDesktop: "Mostrar no desktop",
    showOnMobile: "Mostrar no mobile",
    hiddenOnDevice: "Oculto em {device}",
    displayCondition: "Condição de Exibição",
    selectCondition: "Selecionar condição",
    removeCondition: "Remover condição",
    addCondition: "Adicionar condição",
    editCondition: "Editar",
    noCondition: "Sempre visível",
    conditionApplied: "Condição aplicada",
    customCondition: "Condição personalizada",
    customConditionLabel: "Nome da condição",
    customConditionBefore: "Antes (lógica de abertura)",
    customConditionAfter: "Depois (lógica de fechamento)",
    applyCondition: "Aplicar",
    cancelCondition: "Cancelar",
    customBadge: "Personalizado",
    restoreHiddenBlocks: "Mostrar todos os blocos ocultos",
  },

  // Template settings
  templateSettings: {
    layout: "Layout",
    widthPreset: "Largura Predefinida",
    customWidth: "Largura Personalizada",
    appearance: "Aparência",
    backgroundColor: "Cor de Fundo",
    textColor: "Cor do Texto",
    linkColor: "Cor do Link",
    linkUnderline: "Sublinhar Links",
    fontFamily: "Família da Fonte",
    preheaderText: "Texto de Pré-cabeçalho",
    preheaderTextPlaceholder:
      "Texto de prévia exibido após o assunto na caixa de entrada...",
    preheaderTextHint:
      "Este texto aparece após o assunto nas pré-visualizações dos clientes de e-mail. Suporta merge tags.",
    language: "Idioma",
    contentLocale: "Idioma do conteúdo",
    contentLocaleHint:
      "Código BCP 47 (ex.: en, de, pt-BR). Define o atributo lang do e-mail renderizado para que leitores de tela pronunciem o conteúdo corretamente.",
    contentDirection: "Da direita para a esquerda",
    contentDirectionHint:
      "Direção de escrita do e-mail, independente do idioma do editor. Se não for definida, segue o idioma do conteúdo (árabe, hebraico, …).",
    tips: "Dicas",
    tip1: "600px é a largura padrão para templates de e-mail",
    tip2: "Use fontes seguras para web para melhor compatibilidade",
    tip3: "Fundos claros funcionam melhor para legibilidade",
  },

  // Spacing control
  spacingControl: {
    lockAll: "Travar todos os lados",
    unlock: "Destravar lados",
    top: "Superior",
    right: "Direito",
    bottom: "Inferior",
    left: "Esquerdo",
    decreaseTop: "Diminuir superior",
    increaseTop: "Aumentar superior",
    decreaseLeft: "Diminuir esquerdo",
    increaseLeft: "Aumentar esquerdo",
    decreaseRight: "Diminuir direito",
    increaseRight: "Aumentar direito",
    decreaseBottom: "Diminuir inferior",
    increaseBottom: "Aumentar inferior",
  },

  // Color Picker
  colorPicker: {
    pickColor: "Escolher uma cor",
    hexValue: "Valor hexadecimal da cor",
    notSet: "Não definido",
    clear: "Limpar cor",
    transparent: "Transparente",
    presetColors: "Cores predefinidas",
  },

  // Merge Tag
  mergeTag: {
    editAsText: "Editar como texto",
    fieldGroup: "Valor com merge tags",
    remove: "Remover merge tag",
    insert: "Inserir merge tag",
    insertShort: "Merge tag",
    editValue: "Editar valor da merge tag",
    changeTag: "Alterar merge tag: {label}",
    unknownLabel: "Merge tag",
    deleteMergeTag: "Excluir merge tag",
    suggestionEmpty: "Nenhuma merge tag correspondente",
    picker: {
      title: "Inserir merge tag",
      changeTitle: "Alterar merge tag",
      searchPlaceholder: "Pesquisar merge tags",
      searchAriaLabel: "Pesquisar merge tags",
      noResults: "Nenhuma merge tag correspondente",
      empty: "Nenhuma merge tag configurada",
      otherGroup: "Outros",
      close: "Fechar",
      groupCount: "{count}",
      sample: "Pré-visualização: {sample}",
    },
  },

  // Logic tags (standalone, separate from merge tags)
  logicTag: {
    insert: "Inserir lógica",
    insertShort: "Lógica",
    picker: {
      title: "Inserir lógica",
      searchPlaceholder: "Buscar tags de lógica",
      searchAriaLabel: "Buscar tags de lógica",
      noResults: "Nenhuma tag de lógica correspondente",
      empty: "Nenhuma tag de lógica configurada",
      otherGroup: "Outros",
      close: "Fechar",
    },
  },

  // Canvas
  canvas: {
    noBlocks: "Nenhum bloco ainda",
    dragHint: "Comece do zero arrastando blocos da barra lateral",
    dropHere: "Solte aqui",
  },

  // Sidebar
  savedBlocks: {
    title: "Blocos Salvos",
    saveAsBlock: "Salvar como Bloco",
    name: "Nome",
    namePlaceholder: "ex.: Cabeçalho, Rodapé, CTA...",
    save: "Salvar Bloco",
    saving: "Salvando...",
    cancel: "Cancelar",
    empty: "Nenhum bloco salvo ainda",
    emptyHint: "Salve blocos dos seus templates para reutilizá-los depois.",
    noResults: "Nenhum bloco salvo corresponde à sua busca",
    search: "Buscar blocos salvos...",
    loading: "Carregando blocos salvos…",
    category: "Categoria",
    noCategory: "Sem categoria",
    categoryPlaceholder: "ex.: Cabeçalhos, Promoções... (opcional)",
    allCategories: "Todas as categorias",
    filterByCategory: "Filtrar por categoria",
    insert: "Inserir",
    rename: "Renomear",
    delete: "Excluir",
    deleteConfirm: "Excluir este bloco salvo?",
    deleteConfirmShort: "Excluir?",
    blockCount: { one: "{count} bloco", other: "{count} blocos" },
    browse: "Explorar Blocos Salvos",
    selectToPreview: "Selecione um bloco salvo para visualizar",
    insertAtBeginning: "No início",
    insertAfterBlock: "Após {block}",
    insertAtEnd: "No final",
    insertPosition: "Posição de inserção",
    close: "Fechar",
    pickToolbar: "Seleção de bloco salvo",
    pickCount: {
      one: "{count} bloco selecionado",
      other: "{count} blocos selecionados",
    },
    pickHint: "Clique nos blocos para adicionar ou remover",
    savingCount: {
      one: "Salvando {count} bloco:",
      other: "Salvando {count} blocos:",
    },
    reorderHint: "Arraste para reordenar — os blocos são salvos nesta ordem",
    reorderHandle: "Reordenar {block}, posição {position} de {total}",
    reorderAnnouncement: "{block} movido para a posição {position} de {total}",
    expand: "Expandir",
    collapse: "Recolher",
    expandPreview: "Expandir a prévia de {block}",
    collapsePreview: "Recolher a prévia de {block}",
  },
  comments: {
    filterLanguage: "Este idioma",
    button: "Comentários",
    title: "Comentários",
    close: "Fechar",
    placeholder: "Escreva um comentário...",
    replyPlaceholder: "Escreva uma resposta...",
    reply: "Responder",
    resolve: "Resolver",
    unresolve: "Reabrir",
    delete: "Excluir",
    edit: "Editar",
    cancel: "Cancelar",
    save: "Salvar",
    noComments: "Nenhum comentário ainda",
    noCommentsHint:
      "Inicie uma conversa adicionando um comentário ao template ou a um bloco específico.",
    deleteConfirm: "Excluir este comentário?",
    filterAll: "Todos",
    filterUnresolved: "Não resolvidos",
    filterBlock: "Este bloco",
    jumpToBlock: "Bloco",
    ownedByYou: "Você",
    edited: "editado",
    resolvedBy: "Resolvido por {name}",
    replies: { one: "{count} Resposta", other: "{count} Respostas" },
    missingBlock: "Bloco ausente",
  },
  collaboration: {
    people: "Pessoas editando este template",
    guest: "Convidado",
    connected: "Ao vivo",
    reconnecting: "Reconectando…",
    offline: "Offline",
    editing: "{name} está editando",
    selectionRefused: "{name} está editando este bloco.",
    editRefused:
      "Sua alteração não foi salva: outra pessoa alterou esta parte primeiro.",
    editRefusedLocked:
      "Sua alteração não foi salva: {name} está editando esse bloco.",
    editTooLarge: "Sua alteração não foi salva: ela é grande demais.",
    undoSkipped:
      "Não foi possível desfazer essa etapa: outra pessoa a alterou desde então.",
    replaceRefused:
      "Não é possível substituir o template enquanto outras pessoas o editam: {names}.",
    reconnectingNotice: "Reconectando… Você pode continuar editando.",
    dismiss: "Dispensar",
    anAgent: "Um agente",
    agentFor: "{client} para {name}",
    aiFor: "IA (para {name})",
    agentChangedBlocks: {
      one: "{who} alterou um bloco.",
      other: "{who} alterou {count} blocos.",
    },
    agentChangedSettings: "{who} alterou as configurações do template.",
    agentChangedBlocksAndSettings: {
      one: "{who} alterou um bloco e as configurações do template.",
      other: "{who} alterou {count} blocos e as configurações do template.",
    },
    agentUpdatedTemplate: "{who} atualizou o template.",
  },
  ai: {
    altText: {
      stale: "A imagem mudou. Escreva o texto alternativo novamente.",
      bulk: "Escrever textos alternativos ausentes ({count})",
      review: "Revisar textos alternativos",
      applyAccepted: "Aplicar selecionados ({count})",
      progress: "Escrevendo textos alternativos… {done} de {total}",
      button: "Escrever texto alternativo",
      drafting: "Escrevendo texto alternativo…",
      title: "Texto alternativo",
      accept: "Aceitar",
      decorative: "Marcar como decorativa",
      cancel: "Cancelar",
      note: "Escrito por IA. Verifique se o texto descreve a finalidade da imagem.",
      failed:
        "Não foi possível escrever o texto alternativo desta imagem. Escreva-o manualmente.",
    },
    fix: {
      button: "Corrigir com IA",
      fixing: "Corrigindo…",
      stillFlagged: "Ainda sinalizado após a correção",
    },
    starters: {
      emptyWelcome: "Redigir um e-mail de boas-vindas para novos clientes",
      emptyLaunch: "Criar um anúncio de lançamento de produto",
      emptyNewsletter: "Criar o layout de uma newsletter mensal",
      filledShorten: "Encurtar o texto",
      filledFriendlier: "Usar um tom mais amigável",
      filledDates: "Atualizar as datas e a oferta",
      filledCta: "Adicionar uma chamada para ação clara",
    },
    rewrite: {
      tooLarge:
        "Este parágrafo é longo demais para a IA. Selecione um parágrafo com até 20.000 caracteres.",
      title: "Reescrever com IA",
      close: "Fechar",
      suggestionLabel: "Sugestão de IA",
      presets: {
        shorten: "Encurtar",
        expand: "Expandir",
        friendlier: "Mais amigável",
        formal: "Mais formal",
        fixGrammar: "Corrigir gramática",
        translate: "Traduzir",
      },
      language: "Idioma",
      instructionLabel: "Sua instrução",
      instructionPlaceholder: "Ou diga como reescrever…",
      run: "Reescrever",
      rewriting: "Reescrevendo…",
      stop: "Parar",
      replaceAction: "Substituir",
      discard: "Descartar",
    },
    errors: {
      historyError: "Não foi possível carregar a conversa. Tente novamente.",
      missingProvider:
        "Este backend de IA precisa de um provedor de modelos ou de colaboração para mostrar suas alterações.",
      featureUnavailable: "Este recurso de IA não está disponível.",
      limitReached: "Você esgotou sua cota de IA por enquanto.",
      limitReachedUntil: "Você esgotou sua cota de IA até {date}.",
      rateLimited: "Muitas solicitações de IA. Tente novamente em instantes.",
      turnRunning:
        "Já há uma solicitação de IA em andamento para este template.",
      contentTooLarge: "Este template é grande demais para a IA.",
      outputInvalid:
        "A IA não conseguiu gerar um resultado válido. Tente novamente.",
      providerError:
        "A IA está indisponível no momento. Tente novamente mais tarde.",
      templateChanged: "O template mudou enquanto a IA estava trabalhando.",
      blockLocked: "Alguém está editando um bloco de que a IA precisava.",
      undoRefused:
        "Alguém alterou estes blocos desde então, por isso não é possível desfazer.",
      redoRefused:
        "Alguém alterou estes blocos desde então, por isso não é possível refazer.",
      messageGone: "Esta mensagem não está mais na conversa.",
      generic: "Algo deu errado. Tente novamente.",
    },
    menu: {
      button: "IA",
      chat: "Assistente de IA",
    },
    chat: {
      keptYourVersion:
        "Você editou enquanto a IA trabalhava, então este editor manteve sua versão. As alterações da IA estão salvas no servidor; recarregue para vê-las. Salvar sua versão as substituirá.",
      reload: "Recarregar",
      attach: "Anexar arquivos",
      dropHint: "Solte imagens ou PDFs para anexá-los",
      removeAttachment: "Remover {name}",
      attachTooMany: "Anexe no máximo 4 arquivos.",
      attachTooLarge: "{name} é maior que 5 MB.",
      attachTotalTooLarge: "Os anexos podem ter no máximo 10 MB no total.",
      attachWrongType: "{name} não é uma imagem nem um PDF.",
      title: "Assistente de IA",
      notice: "As respostas e alterações são geradas por IA.",
      close: "Fechar",
      newChat: "Nova conversa",
      inputPlaceholder: "Descreva a alteração desejada...",
      send: "Enviar",
      stop: "Parar",
      placeholder: "Descreva o e-mail desejado ou peça uma alteração neste.",
      loadingHistory: "Carregando a conversa...",
      appliedChanges: {
        one: "{count} alteração aplicada",
        other: "{count} alterações aplicadas",
      },
      undone: "Desfeito",
      undo: "Desfazer",
      redo: "Refazer",
      disclaimer: "A IA pode cometer erros. Confira as alterações.",
    },
    import: {
      menu: "Importar de captura de tela ou PDF",
      prompt: "Criar este e-mail a partir do design anexado.",
      placeholderNote:
        "As imagens são importadas como espaços reservados. Substitua-as após a importação.",
    },
    canvas: {
      importHint: "Já tem um design?",
      chatHint: "ou deixe a",
      chatHintSuffix: "criar um rascunho de template a partir da sua descrição",
    },
  },
  versionHistory: {
    tooltip: "Histórico de versões",
    dropdownTitle: "Histórico de versões",
    empty: "Nenhuma versão ainda",
    auto: "auto",
    olderVersion: "Versão anterior",
    newerVersion: "Versão mais recente",
  },
  versionPreview: {
    message: "Você está visualizando uma versão anterior deste modelo.",
    cancel: "Cancelar",
    restore: "Restaurar esta versão",
    restoreConfirm: {
      title: "Restaurar esta versão?",
      unsavedWithSave:
        "Você tem alterações não salvas. Salve-as primeiro e elas ficarão no seu histórico — restaure sem salvar e elas serão perdidas.",
      unsavedNoSave:
        "Você tem alterações não salvas e nenhum lugar para salvá-las. Restaurar esta versão vai descartá-las.",
      saveAndRestore: "Salvar e restaurar",
      restoreAnyway: "Restaurar mesmo assim",
      cancel: "Cancelar",
    },
  },
  previewResolution: {
    refresh: "Atualizar pré-visualização",
    resolving: "Resolvendo a pré-visualização…",
    failed:
      "Não foi possível resolver a pré-visualização — exibindo o modelo não resolvido.",
    hint: "A pré-visualização usa dados resolvidos pelo seu backend.",
  },
  mergeTagPreview: {
    label: "Exibição de merge tags",
    sample: "Exemplo",
    labelView: "Rótulo",
  },
  testEmail: {
    title: "Enviar E-mail de Teste",
    recipientLabel: "Destinatário",
    recipientPlaceholder: "voce@exemplo.com",
    invalidAddress: "Informe um endereço de e-mail válido.",
    preview: "Pré-visualização",
    previewHint:
      "As merge tags aparecem sem resolução — seu backend as preenche.",
    previewHintSample:
      "As merge tags mostram valores de exemplo — seu backend insere os dados reais.",
    recipientNotAllowed:
      "Esse endereço não está na lista de destinatários permitidos.",
    send: "Enviar",
    sending: "Enviando...",
    cancel: "Cancelar",
    success: "E-mail de teste enviado com sucesso",
    button: "Testar",
  },
  sidebarNav: {
    browseSavedBlocks: "Explorar blocos salvos",
    palette: "Paleta de blocos",
    insertBlock: "Inserir bloco {block}",
  },

  // Landmark region labels for assistive technology
  landmarks: {
    canvas: "Tela do e-mail",
    blockToolbar: "Propriedades do bloco",
    rightSidebar: "Propriedades do bloco e configurações do template",
    reorderAnnouncements: "Anúncios de reordenação de blocos",
  },

  // Placeholder shown while a lazily loaded panel or dialog downloads
  loading: {
    status: "Carregando...",
  },

  // Editor loading and error messages
  errors: {
    editorLoading: "Carregando editor...",
    editorLoadFailed: "Falha ao carregar o editor.",
    retry: "Tentar novamente",
  },

  issues: {
    panelTitle: "Problemas",
    panelTabLabel: "Problemas",
    groupErrors: "Erros",
    groupWarnings: "Avisos",
    groupInfo: "Informações",
    jump: "Ir para o bloco",
    fix: "Corrigir",
    emptyState: "Nenhum problema — tudo certo.",
    badgeError: "Possui erros",
    badgeWarning: "Possui avisos",
    emailSize: "Tamanho do e-mail",
    sizeExplainer: "O Gmail corta e-mails acima de cerca de 102 KB.",
    checkSize: "Verificar tamanho",
    checkingSize: "Verificando…",
    checkSizeAgain: "Verificar novamente",
    sizeResult: "{size} KB",
    sizePass: "{size} KB · O Gmail mostra o e-mail inteiro.",
    sizeOutdated: "O conteúdo mudou desde a verificação.",
    sizeError: "Não foi possível verificar o tamanho: {error}",
    learnMore: "Saiba mais",
    issueCountTooltip: { one: "{count} problema", other: "{count} problemas" },
  },

  smallScreen: {
    title: "Tela maior necessária",
    message:
      "O editor precisa de mais espaço do que esta tela oferece. Abra-o em um tablet ou desktop para começar a editar.",
  },
};

export default ptBR;
