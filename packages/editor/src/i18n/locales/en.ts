import type { PluralString } from "@templatical/types";

export default {
  localization: {
    tagsDiffer: "Merge tags differ",
    tagsDifferExplanation: "Its merge tags don't match the {default} text.",
    changed: "Changed in {language}",
    notTranslatedCount: {
      one: "{count} not translated",
      other: "{count} not translated",
    } as PluralString,
    missingExplanation:
      "Not translated yet. The email shows the {default} text.",
    staleExplanation: "{default} changed since this was translated.",
    currentExcerpt: "Now: “{excerpt}”",
    useDefaultLanguage: "Use {default}",
    changedProperties: {
      one: "{count} property differs from {default}.",
      other: "{count} properties differ from {default}.",
    } as PluralString,
    resetChanges: "Reset changes",
    staleLanguages: {
      one: "Out of date in {count} language",
      other: "Out of date in {count} languages",
    } as PluralString,
    open: "Open",
    resetToDefault: "Reset to {default}",
    hiddenExplanation: "This block isn't in the {language} email.",
    editingLanguage: "Editing {language}",
    languageReadOnly: "Read-only: {language} isn't enabled",
    backToDefault: "Back to {default}",
    translateFields: {
      one: "Translate {count} field",
      other: "Translate {count} fields",
    } as PluralString,
    translationConfirmation: {
      one: "Translate all {count} field again?",
      other: "Translate all {count} fields again?",
    } as PluralString,
    translateAllFields: {
      one: "Translate all {count} field",
      other: "Translate all {count} fields",
    } as PluralString,
    translationDescription:
      "This replaces the current {language} translations, including manual edits. You can undo it.",
    translatedFields: {
      one: "Translated {count} field.",
      other: "Translated {count} fields.",
    } as PluralString,
    translationTagsChanged: {
      one: "{count} kept because their tags changed.",
      other: "{count} kept because their tags changed.",
    } as PluralString,
    translationSkippedLocked: {
      one: "{count} skipped because someone is editing them.",
      other: "{count} skipped because someone is editing them.",
    } as PluralString,
    translationMissing: {
      one: "{count} not returned.",
      other: "{count} not returned.",
    } as PluralString,
    translationTooLarge: {
      one: "{count} field is too long to translate.",
      other: "{count} fields are too long to translate.",
    } as PluralString,
    translationError: "The translation service said: {message}",
    defaultRefused: "Couldn't make {language} the default language: {reason}",
    defaultLockedReason: "someone else is editing this template",
    complete: "Complete",
    gapTooltip: "{missing} missing, {stale} out of date",
    moreActions: "More actions for {language}",
    makeDefaultLanguage: "Make default language",
    makeDefault: "Make default",
    makeDefaultConfirmation: "Make {language} the default language?",
    removeConfirmation: "Remove {language}?",
    removeDescription:
      "This deletes the {language} text and changes. You can undo it.",
    defaultChanged: "{language} is now the default language.",
    missingCount: {
      one: "{count} missing",
      other: "{count} missing",
    } as PluralString,
    staleCount: {
      one: "{count} out of date",
      other: "{count} out of date",
    } as PluralString,
    hiddenBeforeDefault: {
      one: "Show the {count} block hidden in {language} first",
      other: "Show the {count} blocks hidden in {language} first",
    } as PluralString,
    defaultNotEnabled: "Add {default} to the enabled languages first",
    defaultGaps: {
      one: "{count} field has no {language} text and keeps its {default} text. Translate it first. {default} keeps a copy; later {language} edits mark it out of date.",
      other:
        "{count} fields have no {language} text and keep their {default} text. Translate them first. {default} keeps a copy; later {language} edits mark it out of date.",
    } as PluralString,
    defaultRemaining: {
      one: "{count} field is still in {old}.",
      other: "{count} fields are still in {old}.",
    } as PluralString,
    translateAllAgain: "Translate everything again…",
    translate: "Translate",
    retranslate: "Re-translate",
    translating: "Translating {done} of {total}…",
    languages: "Languages",
    default: "Default",
    notEnabled: "Not enabled",
    addLanguage: "Add language",
    removeLanguage: "Remove {language}",
    cancel: "Cancel",
    notTranslated: "Not translated",
    outOfDate: "Out of date",
    keep: "Keep",
    hidden: "Hidden in {language}",
    show: "Show",
    hide: "Hide in {language}",
    dismiss: "Dismiss",
    structureNotice: "Structure changes apply to every language.",
    aiActiveLanguage:
      "AI chat edits {language}. Structure changes apply to every language.",
  },
  // Footer (OSS only)
  footer: {
    poweredBy: "Powered by",
    linkTitle: "Templatical: open-source email editor, MIT-licensed",
  },

  // Header — template name + save state. Shown only when a templates provider
  // is configured.
  header: {
    save: "Save",
    saving: "Saving...",
    saved: "Saved",
    unsaved: "Unsaved",
    saveFailed: "Save failed",
    saveNoTemplate: "Load or create a template first",
    templateName: "Template name",
    rename: "Rename template",
    untitled: "Untitled",
    updatedAt: "Updated {time}",
    createdAt: "Created {time}",
    updatedJustNow: "Updated just now",
    createdJustNow: "Created just now",
  },

  // Relative timestamps, shared by every surface that shows one: the header's
  // updated line, saved blocks, comments and version history.
  time: {
    justNow: "Just now",
    minutesAgo: {
      one: "{minutes}m ago",
      other: "{minutes}m ago",
    } as PluralString,
    hoursAgo: { one: "{hours}h ago", other: "{hours}h ago" } as PluralString,
    daysAgo: { one: "{days}d ago", other: "{days}d ago" } as PluralString,
  },

  // History (undo/redo)
  history: {
    undo: "Undo",
    redo: "Redo",
  },

  // Viewport toggle
  viewport: {
    label: "Viewport",
    desktop: "Desktop",
    mobile: "Mobile",
  },
  mobileOverrides: {
    padding: "Padding on phones",
    resetToDesktop: "Use the desktop value",
    fontSize: "Font size on phones",
    textAlign: "Alignment on phones",
    sameAsDesktop: "Same as desktop",
  },

  // Dark mode preview
  darkMode: {
    enable: "Dark Mode Preview",
    disable: "Light Mode Preview",
  },

  // Preview mode
  previewMode: {
    enable: "Preview Mode",
    disable: "Exit Preview",
  },

  // Sidebar - Block types
  blocks: {
    section: "Section",
    hero: "Hero",
    image: "Image",
    title: "Title",
    paragraph: "Paragraph",
    button: "Button",
    divider: "Divider",
    video: "Video",
    social: "Social",
    spacer: "Spacer",
    html: "HTML",
    menu: "Menu",
    table: "Table",
    countdown: "Countdown",
  },

  // Placeholder text a newly inserted block starts with. Author-facing
  // prompts, meant to be overwritten — so they follow the editor UI locale.
  // Recipient-facing defaults live in `i18n/contentDefaults.ts` and follow
  // the template's own `settings.locale` instead.
  blockDefaults: {
    title: "Enter your title",
    paragraph: "Enter your text here",
    button: "Click Here",
  },

  // Right sidebar
  sidebar: {
    content: "Content",
    settings: "Settings",
    noSelection: "No element selected",
    noSelectionHint: "Select a block on the canvas to edit it",
  },

  // Toolbar - Common
  toolbar: {
    duplicate: "Duplicate",
    delete: "Delete",
  },

  // Title editor toolbar
  titleEditor: {
    toolbar: "Title formatting",
    bold: "Bold (Ctrl+B)",
    italic: "Italic (Ctrl+I)",
    addLink: "Add Link",
  },

  // Paragraph editor toolbar
  paragraphEditor: {
    toolbar: "Text formatting",
    bold: "Bold (Ctrl+B)",
    italic: "Italic (Ctrl+I)",
    underline: "Underline (Ctrl+U)",
    strikethrough: "Strikethrough",
    subscript: "Subscript",
    superscript: "Superscript",
    addLink: "Add Link",
    bulletList: "Bullet List",
    numberedList: "Numbered List",
    alignLeft: "Align Left",
    alignCenter: "Align Center",
    alignRight: "Align Right",
    alignJustify: "Justify",
    clearFormatting: "Clear Formatting",
    insertEmoji: "Insert Emoji",
    fontFamily: "Font Family",
    defaultFont: "Default",
    fontSize: "Font Size",
    defaultSize: "Default",
    textColor: "Text Color",
    highlightColor: "Highlight Color",
    lineHeight: "Line Height",
    letterSpacing: "Letter Spacing",
    // Placeholders of the narrow line-height and letter-spacing selects, which
    // carry the full name as their tooltip. Keep each to about two characters.
    lineHeightShort: "LH",
    letterSpacingShort: "LS",
    letterSpacingNormal: "Normal",
    emojiItemLabel: "Insert emoji {emoji}",
  },

  // Block actions (BlockWrapper)
  blockActions: {
    drag: "Drag to reorder, or press Space to move with keyboard",
    dragLifted:
      "Moving {block}. Use up and down arrow keys to reposition, Space or Enter to drop, Escape to cancel.",
    selectSection: "Select section",
    duplicate: "Duplicate block",
    delete: "Delete block",
    hiddenOnViewport: "Hidden on {viewport}",
    saveAsBlock: "Save as Block",
    conditionToggle: "Toggle display condition",
    comments: "Comments ({count})",
    lifted: "{block} lifted. Position {position} of {total}.",
    moved: "{block} moved to position {position} of {total}.",
    dropped: "{block} dropped at position {position} of {total}.",
    cancelled: "Move cancelled. {block} returned to position {position}.",
  },

  // Toolbar - Section
  section: {
    dropHere: "Drop blocks here",
    columns: "Columns",
    column1: "1 Column",
    column2: "2 Columns",
    column3: "3 Columns",
    column4: "4 Columns",
    ratio12: "1:2 Ratio",
    ratio21: "2:1 Ratio",
    ratio13: "1:3 Ratio",
    ratio31: "3:1 Ratio",
    ratio121: "1:2:1 Ratio",
    columnsCustom: "Custom",
    columnWidths: "Column widths",
    columnWidthAria: "Column {index} width",
    borderRadius: "Border Radius",
    wrapperEnable: "Add wrapper",
    wrapperLayoutConflict:
      "This editor already frames the email. An extra frame on this section isn't supported — preview and export will fail.",
    stackOnMobile: "Stack on mobile",
    heroNeedsOneColumn:
      "Hero mode needs one column. With more, this section shows as a regular section.",
    heroAddImage: "Add a background image",
  },

  // Text editor link dialog
  linkDialog: {
    editLink: "Edit Link",
    insertLink: "Insert Link",
    updateLink: "Update Link",
    removeLink: "Remove Link",
    cancel: "Cancel",
    urlPlaceholder: "https://example.com",
    urlLabel: "URL",
    colorLabel: "Link Color",
  },

  // Toolbar - Title
  title: {
    level: "Heading Level",
    heading1: "Heading 1 (36px)",
    heading2: "Heading 2 (28px)",
    heading3: "Heading 3 (22px)",
    heading4: "Heading 4 (18px)",
    fontFamily: "Font Family",
    inheritFont: "Use template font",
    color: "Color",
    align: "Align",
    alignLeft: "Left",
    alignCenter: "Center",
    alignRight: "Right",
  },

  // Emoji picker
  emoji: {
    smileys: "Smileys",
    gestures: "Gestures",
    objects: "Objects",
  },

  // Toolbar - Image
  image: {
    imageUrl: "Image URL",
    imageUrlPlaceholder: "https://...",
    altText: "Alt Text",
    altTextPlaceholder: "Image description",
    width: "Width",
    fullWidth: "Full Width",
    widthCustom: "Custom",
    height: "Height",
    heightAuto: "Auto",
    heightCustom: "Custom",
    lockAspectRatio: "Keep the image's proportions",
    unlockAspectRatio: "Set width and height separately",
    heightCapped: "Capped at the column width, {height}px tall",
    borderRadius: "Border Radius",
    linkUrl: "Link URL",
    openInNewTab: "Open in new tab",
    placeholderUrl: "Placeholder Image",
    optional: "(optional)",
    placeholderUrlPlaceholder: "https://... (design-time only)",
    placeholderUrlTooltip:
      "Since the image URL uses a merge tag, you can provide a real image here to preview the layout while designing. This is not included in the final output.",
    clickToAdd: "Click to add image URL",
    browseMedia: "Browse Media",
    dropToUpload: "Drop image to upload",
    uploading: "Uploading…",
    decorative: "Decorative image",
    decorativeHint:
      "Hidden from screen readers. Use only for spacers and visual flourishes.",
    fluidOnMobile: "Full width on mobile",
    fluidOnMobileAuto: "Automatic",
    fluidOnMobileAlways: "Always",
    fluidOnMobileNever: "Never",
  },

  // Toolbar - Video
  video: {
    videoUrl: "Video URL",
    videoUrlPlaceholder: "https://youtube.com/...",
    openInNewTab: "Open in new tab",
    customThumbnail: "Custom Thumbnail",
    optional: "(optional)",
    thumbnailPlaceholder: "Auto-generated from video URL",
    altText: "Alt Text",
    altTextPlaceholder: "Video description",
    width: "Width",
    fullWidth: "Full Width",
    widthCustom: "Custom",
    height: "Height",
    heightAuto: "Auto",
    heightCustom: "Custom",
    placeholderUrl: "Placeholder Thumbnail",
    placeholderUrlPlaceholder: "https://... (design-time only)",
    placeholderUrlTooltip:
      "Since the video URL uses a merge tag, you can provide a real thumbnail here to preview the layout while designing. This is not included in the final output.",
    addVideo: "Add a video URL",
  },

  // Toolbar - Button
  button: {
    fontFamily: "Font Family",
    inheritFont: "Use template font",
    text: "Text",
    url: "URL",
    urlPlaceholder: "https://...",
    openInNewTab: "Open in new tab",
    background: "Background",
    textColor: "Text Color",
    borderRadius: "Border Radius",
    fontSize: "Font Size",
    lineHeight: "Line Height",
    fontWeight: "Font Weight",
    fontWeightRegular: "Regular",
    fontWeightMedium: "Medium",
    fontWeightBold: "Bold",
    width: "Width",
    widthAuto: "Fit to content",
    fullWidth: "Full Width",
    widthCustom: "Custom",
    widthUnit: "Width unit",
  },

  // Toolbar - Divider
  divider: {
    style: "Style",
    solid: "Solid",
    dashed: "Dashed",
    dotted: "Dotted",
    color: "Color",
    thickness: "Thickness",
  },

  // Toolbar - Social Icons
  social: {
    icons: "Icons",
    addIcon: "Add Icon",
    addIcons: "Add social icons",
    removeIcon: "Remove",
    urlPlaceholder: "https://...",
    style: "Style",
    styleSolid: "Solid",
    styleOutlined: "Outlined",
    styleRounded: "Rounded",
    styleSquare: "Square",
    styleCircle: "Circle",
    stylePlain: "Plain",
    color: "Color",
    colorBrand: "Brand colors",
    colorDark: "Dark",
    colorLight: "Light",
    size: "Size",
    sizeSmall: "S",
    sizeMedium: "M",
    sizeLarge: "L",
    spacing: "Spacing",
    align: "Alignment",
    customIconHint:
      "Style and color don't apply to custom images. A square image works best.",
    customIconMissing: "Custom icon without an image",
    platforms: {
      facebook: "Facebook",
      twitter: "X (Twitter)",
      instagram: "Instagram",
      linkedin: "LinkedIn",
      xing: "XING",
      youtube: "YouTube",
      tiktok: "TikTok",
      pinterest: "Pinterest",
      email: "Email",
      website: "Website",
      whatsapp: "WhatsApp",
      telegram: "Telegram",
      discord: "Discord",
      snapchat: "Snapchat",
      reddit: "Reddit",
      github: "GitHub",
      dribbble: "Dribbble",
      behance: "Behance",
      custom: "Custom icon",
    },
  },

  // Toolbar - Menu
  menu: {
    items: "Menu Items",
    addItem: "Add Item",
    removeItem: "Remove",
    text: "Text",
    urlPlaceholder: "https://example.com",
    openInNewTab: "Open in new tab",
    bold: "Bold",
    underline: "Underline",
    color: "Color",
    linkColor: "Link Color",
    fontSize: "Font Size",
    fontFamily: "Font Family",
    separator: "Separator",
    separatorColor: "Separator Color",
    spacing: "Spacing",
    textAlign: "Alignment",
    addLinks: "Add menu links",
  },

  // Toolbar - Table
  table: {
    dimensions: "Dimensions",
    rows: "Rows",
    columns: "Columns",
    hasHeaderRow: "Header row",
    headerBackgroundColor: "Header Background",
    noHeaderBg: "No background",
    borderColor: "Border Color",
    borderWidth: "Border Width",
    cellPadding: "Cell Padding",
    fontFamily: "Font Family",
    fontSize: "Font Size",
    color: "Text Color",
    textAlign: "Alignment",
    cellPlaceholder: "Enter text...",
    mergeNext: "Merge with next cell",
    splitCell: "Split cell",
    empty: "Add a table",
  },

  // Toolbar - Paragraph
  paragraph: {
    paragraphSpacing: "Paragraph Spacing",
  },

  // Toolbar - Spacer
  spacer: {
    height: "Height",
  },

  // Toolbar - Countdown
  countdown: {
    targetDate: "Target Date",
    timezone: "Timezone",
    display: "Display",
    days: "Days",
    hours: "Hours",
    minutes: "Minutes",
    seconds: "Seconds",
    separator: "Separator",
    fontFamily: "Font Family",
    inheritFont: "Default",
    digitFontSize: "Digit Size",
    digitColor: "Digit Color",
    labelColor: "Label Color",
    labelFontSize: "Label Size",
    background: "Background",
    labels: "Labels",
    expiry: "Expired Message",
    expiredMessagePlaceholder: "This offer has expired",
    expiredImageUrl: "Expired Image URL",
    hideOnExpiry: "Hide when expired",
    setDate: "Set a target date in the settings panel",
    noImage:
      "No countdown image. The host's countdown provider returned no image URL.",
    imageFailed: "Countdown image failed to load.",
    updating: "Updating…",
  },

  // Custom Blocks
  customBlocks: {
    definitionNotFound: "Unknown block type — this block is not registered",
    renderError:
      "This block could not be rendered. Check the block template for errors.",
    fields: {
      required: "Required",
      addItem: "Add item",
      removeItem: "Remove",
      maxItemsReached: "Maximum items reached",
      minItemsRequired: {
        one: "Minimum {count} item required",
        other: "Minimum {count} items required",
      } as PluralString,
    },
    toolbar: {
      noDefinition:
        "Register this block type in your SDK configuration to edit its properties",
    },
    dataSource: {
      fetchButton: "Load content",
      changeButton: "Change",
      fetching: "Loading...",
      readOnlyTooltip: "This value is loaded from your data source",
      fetchError: "Failed to load content",
    },
  },

  // Toolbar - HTML
  html: {
    content: "HTML Content",
    preview: "Custom HTML block",
    empty: "Add HTML content in the panel",
    logicOnly: "Logic only — not shown in preview",
    sanitizationHint:
      "HTML is exported as-is and isn't sanitized — make sure the content is safe.",
  },

  // Toolbar - Common block settings
  blockSettings: {
    spacing: "Spacing",
    padding: "Padding",
    background: "Background",
    fullWidthBackground: "Full-width background",
    contentBackground: "Content background",
    borderWidth: "Border Width",
    borderStyle: "Border Style",
    borderColor: "Border Color",
    border: "Border",
    borderSide: "Side",
    linkSides: "Same border on all sides",
    unlinkSides: "Set each side separately",
    linkCorners: "Same radius on all corners",
    unlinkCorners: "Set each corner separately",
    cornerTopLeft: "Top left",
    cornerTopRight: "Top right",
    cornerBottomRight: "Bottom right",
    cornerBottomLeft: "Bottom left",
    color: "Color",
    backgroundImage: "Image",
    backgroundImagePlaceholder: "https://example.com/background.jpg",
    backgroundSize: "Size",
    backgroundSizeCover: "Fill",
    backgroundSizeContain: "Fit",
    backgroundSizeAuto: "Original",
    backgroundPosition: "Position",
    backgroundPositionTopLeft: "Top left",
    backgroundPositionTopCenter: "Top center",
    backgroundPositionTopRight: "Top right",
    backgroundPositionCenterLeft: "Center left",
    backgroundPositionCenter: "Center",
    backgroundPositionCenterRight: "Center right",
    backgroundPositionBottomLeft: "Bottom left",
    backgroundPositionBottomCenter: "Bottom center",
    backgroundPositionBottomRight: "Bottom right",
    backgroundRepeat: "Repeat image",
    heroHeight: "Height",
    heroHeightFit: "Fit content",
    heroHeightImage: "Match image",
    heroHeightFixed: "Fixed",
    heroAlign: "Content position",
    heroAlignTop: "Top",
    heroAlignMiddle: "Middle",
    heroAlignBottom: "Bottom",
    heroMatchImageMergeTag:
      "Match image needs a direct image URL: a merge tag has no size to read.",
    heroSizeUnknown:
      "This image's size isn't known yet, so the section shows at its content height.",
    display: "Display",
    showOnDesktop: "Show on desktop",
    showOnMobile: "Show on mobile",
    hiddenOnDevice: "Hidden on {device}",
    displayCondition: "Display Condition",
    selectCondition: "Select condition",
    removeCondition: "Remove condition",
    addCondition: "Add condition",
    editCondition: "Edit",
    noCondition: "Always visible",
    conditionApplied: "Condition applied",
    customCondition: "Custom condition",
    customConditionLabel: "Condition name",
    customConditionBefore: "Before (opening logic)",
    customConditionAfter: "After (closing logic)",
    applyCondition: "Apply",
    cancelCondition: "Cancel",
    customBadge: "Custom",
    restoreHiddenBlocks: "Show all hidden blocks",
  },

  // Template settings
  templateSettings: {
    layout: "Layout",
    widthPreset: "Width Preset",
    customWidth: "Custom Width",
    appearance: "Appearance",
    backgroundColor: "Background Color",
    textColor: "Text Color",
    linkColor: "Link Color",
    linkUnderline: "Underline Links",
    fontFamily: "Font Family",
    preheaderText: "Preheader Text",
    preheaderTextPlaceholder:
      "Preview text shown after subject line in inbox...",
    preheaderTextHint:
      "This text appears after the subject line in email client previews. Supports merge tags.",
    language: "Language",
    contentLocale: "Content language",
    contentLocaleHint:
      "BCP 47 code (e.g. en, de, pt-BR). Sets the rendered email's lang attribute so screen readers pronounce content correctly.",
    contentDirection: "Right-to-left",
    contentDirectionHint:
      "Writing direction of the email, independent of the editor's own language. When unset, follows the content language (Arabic, Hebrew, …).",
    tips: "Tips",
    tip1: "600px is the standard width for email templates",
    tip2: "Use web-safe fonts for best compatibility",
    tip3: "Light backgrounds work best for readability",
  },

  // Spacing control
  spacingControl: {
    lockAll: "Lock all sides",
    unlock: "Unlock sides",
    top: "Top",
    right: "Right",
    bottom: "Bottom",
    left: "Left",
    decreaseTop: "Decrease top",
    increaseTop: "Increase top",
    decreaseLeft: "Decrease left",
    increaseLeft: "Increase left",
    decreaseRight: "Decrease right",
    increaseRight: "Increase right",
    decreaseBottom: "Decrease bottom",
    increaseBottom: "Increase bottom",
  },

  // Color Picker
  colorPicker: {
    pickColor: "Pick a color",
    hexValue: "Hex color value",
    notSet: "Not set",
    clear: "Clear color",
    transparent: "Transparent",
    presetColors: "Preset colors",
  },

  // Merge Tag
  mergeTag: {
    editAsText: "Edit as text",
    fieldGroup: "Value with merge tags",
    remove: "Remove merge tag",
    insert: "Insert merge tag",
    insertShort: "Merge tag",
    editValue: "Edit merge tag value",
    changeTag: "Change merge tag: {label}",
    unknownLabel: "Merge tag",
    deleteMergeTag: "Delete merge tag",
    suggestionEmpty: "No matching merge tags",
    picker: {
      title: "Insert merge tag",
      changeTitle: "Change merge tag",
      searchPlaceholder: "Search merge tags",
      searchAriaLabel: "Search merge tags",
      noResults: "No matching merge tags",
      empty: "No merge tags configured",
      otherGroup: "Other",
      close: "Close",
      groupCount: "{count}",
      sample: "Preview: {sample}",
    },
  },

  // Logic tags (standalone, separate from merge tags)
  logicTag: {
    insert: "Insert logic",
    insertShort: "Logic",
    picker: {
      title: "Insert logic",
      searchPlaceholder: "Search logic tags",
      searchAriaLabel: "Search logic tags",
      noResults: "No matching logic tags",
      empty: "No logic tags configured",
      otherGroup: "Other",
      close: "Close",
    },
  },

  // Canvas
  canvas: {
    noBlocks: "No blocks yet",
    dragHint: "Start from scratch by dragging blocks from the sidebar",
    dropHere: "Drop here",
  },

  // Sidebar
  savedBlocks: {
    title: "Saved Blocks",
    saveAsBlock: "Save as Block",
    name: "Name",
    namePlaceholder: "e.g. Header, Footer, CTA...",
    save: "Save Block",
    saving: "Saving...",
    cancel: "Cancel",
    empty: "No saved blocks yet",
    emptyHint: "Save blocks from your templates to reuse them later.",
    noResults: "No saved blocks match your search",
    search: "Search saved blocks...",
    loading: "Loading saved blocks…",
    category: "Category",
    noCategory: "No category",
    categoryPlaceholder: "e.g. Headers, Promos... (optional)",
    allCategories: "All categories",
    filterByCategory: "Filter by category",
    insert: "Insert",
    rename: "Rename",
    delete: "Delete",
    // The delete confirm shows the short label and is named by the question,
    // so the label must stay part of the question (WCAG 2.5.3).
    deleteConfirm: "Delete this saved block?",
    deleteConfirmShort: "Delete?",
    blockCount: {
      one: "{count} block",
      other: "{count} blocks",
    } as PluralString,
    browse: "Browse Saved Blocks",
    selectToPreview: "Select a saved block to preview",
    insertAtBeginning: "At beginning",
    insertAfterBlock: "After {block}",
    insertAtEnd: "At end",
    insertPosition: "Insert position",
    close: "Close",
    pickToolbar: "Saved block selection",
    pickCount: {
      one: "{count} block selected",
      other: "{count} blocks selected",
    } as PluralString,
    pickHint: "Click blocks to add or remove them",
    savingCount: {
      one: "Saving {count} block:",
      other: "Saving {count} blocks:",
    } as PluralString,
    reorderHint: "Drag to reorder — blocks are saved in this order",
    reorderHandle: "Reorder {block}, position {position} of {total}",
    reorderAnnouncement: "{block} moved to position {position} of {total}",
    expand: "Expand",
    collapse: "Collapse",
    expandPreview: "Expand {block} preview",
    collapsePreview: "Collapse {block} preview",
  },
  comments: {
    filterLanguage: "This language",
    button: "Comments",
    title: "Comments",
    close: "Close",
    placeholder: "Write a comment...",
    replyPlaceholder: "Write a reply...",
    reply: "Reply",
    resolve: "Resolve",
    unresolve: "Unresolve",
    delete: "Delete",
    edit: "Edit",
    cancel: "Cancel",
    save: "Save",
    noComments: "No comments yet",
    noCommentsHint:
      "Start a conversation by adding a comment to the template or a specific block.",
    deleteConfirm: "Delete this comment?",
    filterAll: "All",
    filterUnresolved: "Unresolved",
    filterBlock: "This block",
    jumpToBlock: "Block",
    ownedByYou: "You",
    edited: "edited",
    resolvedBy: "Resolved by {name}",
    replies: { one: "{count} Reply", other: "{count} Replies" } as PluralString,
    missingBlock: "Missing block",
  },
  collaboration: {
    people: "People editing this template",
    guest: "Guest",
    connected: "Live",
    reconnecting: "Reconnecting…",
    offline: "Offline",
    editing: "{name} is editing",
    selectionRefused: "{name} is editing this block.",
    editRefused:
      "Your change wasn't saved: someone else changed this part first.",
    editRefusedLocked:
      "Your change wasn't saved: {name} is editing that block.",
    editTooLarge: "Your change wasn't saved: it's too large.",
    undoSkipped: "Couldn't undo that step: someone else has changed it since.",
    replaceRefused:
      "Can't replace the template while others are editing: {names}.",
    reconnectingNotice: "Reconnecting… You can keep editing.",
    dismiss: "Dismiss",
    anAgent: "An agent",
    agentFor: "{client} for {name}",
    aiFor: "AI (for {name})",
    agentChangedBlocks: {
      one: "{who} changed a block.",
      other: "{who} changed {count} blocks.",
    } as PluralString,
    agentChangedSettings: "{who} changed the template settings.",
    agentChangedBlocksAndSettings: {
      one: "{who} changed a block and the template settings.",
      other: "{who} changed {count} blocks and the template settings.",
    } as PluralString,
    agentUpdatedTemplate: "{who} updated the template.",
  },
  ai: {
    altText: {
      stale: "The image changed. Write the alt text again.",
      bulk: "Write missing alt text ({count})",
      review: "Review alt text",
      applyAccepted: "Apply accepted ({count})",
      progress: "Writing alt text… {done} of {total}",
      button: "Write alt text",
      drafting: "Writing alt text…",
      title: "Alt text",
      accept: "Accept",
      decorative: "Mark decorative",
      cancel: "Cancel",
      note: "Drafted by AI. Check that it says what the image is for.",
      failed: "Couldn't write alt text for this image. Write it yourself.",
    },
    fix: {
      button: "Fix with AI",
      fixing: "Fixing…",
      stillFlagged: "Still flagged after the fix",
    },
    starters: {
      emptyWelcome: "Draft a welcome email for new customers",
      emptyLaunch: "Create a product launch announcement",
      emptyNewsletter: "Build a monthly newsletter layout",
      filledShorten: "Shorten the copy",
      filledFriendlier: "Make the tone friendlier",
      filledDates: "Update the dates and the offer",
      filledCta: "Add a clear call to action",
    },
    rewrite: {
      tooLarge:
        "This paragraph is too long for AI. Select a paragraph with at most 20,000 characters.",
      title: "Rewrite with AI",
      close: "Close",
      suggestionLabel: "AI suggestion",
      presets: {
        shorten: "Shorten",
        expand: "Expand",
        friendlier: "Friendlier",
        formal: "More formal",
        fixGrammar: "Fix grammar",
        translate: "Translate",
      },
      language: "Language",
      instructionLabel: "Your instruction",
      instructionPlaceholder: "Or say how to rewrite it…",
      run: "Rewrite",
      rewriting: "Rewriting…",
      stop: "Stop",
      replaceAction: "Replace",
      discard: "Discard",
    },
    errors: {
      historyError: "Couldn't load the conversation. Try again.",
      missingProvider:
        "This AI backend needs a templates or collaboration provider to show its changes.",
      featureUnavailable: "This AI feature isn't available.",
      limitReached: "You've used up your AI allowance for now.",
      limitReachedUntil: "You've used up your AI allowance until {date}.",
      rateLimited: "Too many AI requests. Try again in a moment.",
      turnRunning: "An AI request is already running on this template.",
      contentTooLarge: "This template is too large for AI.",
      outputInvalid: "The AI couldn't produce a valid result. Try again.",
      providerError: "AI is unavailable right now. Try again later.",
      templateChanged: "The template changed while the AI was working.",
      blockLocked: "Someone is editing a block the AI needed.",
      undoRefused:
        "Someone changed these blocks since, so this can't be undone.",
      redoRefused:
        "Someone changed these blocks since, so this can't be redone.",
      messageGone: "This message is no longer in the conversation.",
      generic: "Something went wrong. Try again.",
    },
    menu: {
      button: "AI",
      chat: "AI assistant",
    },
    chat: {
      keptYourVersion:
        "You edited while the AI was working, so this editor kept your version. The AI's changes are saved on the server; reload to see them. Saving your version replaces them.",
      reload: "Reload",
      attach: "Attach files",
      dropHint: "Drop images or PDFs to attach them",
      removeAttachment: "Remove {name}",
      attachTooMany: "Attach at most 4 files.",
      attachTooLarge: "{name} is larger than 5 MB.",
      attachTotalTooLarge: "Attachments can be at most 10 MB together.",
      attachWrongType: "{name} isn't an image or a PDF.",
      title: "AI assistant",
      notice: "Replies and changes come from AI.",
      close: "Close",
      newChat: "New chat",
      inputPlaceholder: "Describe the change you want...",
      send: "Send",
      stop: "Stop",
      placeholder:
        "Describe the email you want, or ask for a change to this one.",
      loadingHistory: "Loading the conversation...",
      appliedChanges: {
        one: "Applied {count} change",
        other: "Applied {count} changes",
      } as PluralString,
      undone: "Undone",
      undo: "Undo",
      redo: "Redo",
      disclaimer: "AI can make mistakes. Check the changes.",
    },
    import: {
      menu: "Import from screenshot or PDF",
      prompt: "Build this email from the attached design.",
      placeholderNote:
        "Pictures come in as placeholders. Replace them after the import.",
    },
    canvas: {
      importHint: "Have an existing design?",
      chatHint: "or let the",
      chatHintSuffix: "draft a template from your description",
    },
  },
  versionHistory: {
    tooltip: "Version history",
    dropdownTitle: "Version history",
    empty: "No versions yet",
    auto: "auto",
    olderVersion: "Older version",
    newerVersion: "Newer version",
  },
  versionPreview: {
    message: "You are previewing an earlier version of this template.",
    cancel: "Cancel",
    restore: "Restore this version",
    restoreConfirm: {
      title: "Restore this version?",
      unsavedWithSave:
        "You have unsaved changes. Save them first and they stay in your history — restore without saving and they are lost.",
      unsavedNoSave:
        "You have unsaved changes and nowhere to save them. Restoring this version will lose them.",
      saveAndRestore: "Save, then restore",
      restoreAnyway: "Restore anyway",
      cancel: "Cancel",
    },
  },
  previewResolution: {
    refresh: "Refresh preview",
    resolving: "Resolving preview…",
    failed: "Preview couldn't be resolved — showing the unresolved template.",
    hint: "Preview uses resolved data from your backend.",
  },
  mergeTagPreview: {
    label: "Merge tag view",
    sample: "Sample",
    labelView: "Label",
  },
  testEmail: {
    title: "Send Test Email",
    recipientLabel: "Recipient",
    recipientPlaceholder: "you@example.com",
    invalidAddress: "Enter a valid email address.",
    preview: "Preview",
    previewHint:
      "Merge tags are shown unresolved — your backend fills them in.",
    previewHintSample:
      "Merge tags show example values — your backend fills in the real data.",
    recipientNotAllowed: "That address isn't in the allowed list.",
    send: "Send",
    sending: "Sending...",
    cancel: "Cancel",
    success: "Test email sent successfully",
    button: "Test",
  },
  sidebarNav: {
    browseSavedBlocks: "Browse saved blocks",
    palette: "Block palette",
    insertBlock: "Insert {block} block",
  },

  // Landmark region labels for assistive technology
  landmarks: {
    canvas: "Email canvas",
    blockToolbar: "Block properties",
    rightSidebar: "Block properties and template settings",
    reorderAnnouncements: "Block reorder announcements",
  },

  // Placeholder shown while a lazily loaded panel or dialog downloads
  loading: {
    status: "Loading...",
  },

  // Editor loading and error messages
  errors: {
    editorLoading: "Loading editor...",
    editorLoadFailed: "Failed to load editor.",
    retry: "Retry",
  },

  issues: {
    panelTitle: "Issues",
    panelTabLabel: "Issues",
    groupErrors: "Errors",
    groupWarnings: "Warnings",
    groupInfo: "Info",
    jump: "Jump to block",
    fix: "Fix",
    emptyState: "No issues — looking good.",
    badgeError: "Has errors",
    badgeWarning: "Has warnings",
    emailSize: "Email size",
    sizeExplainer: "Gmail cuts off emails over about 102 KB.",
    checkSize: "Check size",
    checkingSize: "Checking…",
    checkSizeAgain: "Check again",
    sizeResult: "{size} KB",
    sizePass: "{size} KB · Gmail shows the whole email.",
    sizeOutdated: "Content changed since the check.",
    sizeError: "Could not check size: {error}",
    learnMore: "Learn more",
    issueCountTooltip: {
      one: "{count} issue",
      other: "{count} issues",
    } as PluralString,
  },

  smallScreen: {
    title: "Larger screen required",
    message:
      "The editor needs more space than this screen offers. Open it on a tablet or desktop to start editing.",
  },
};
