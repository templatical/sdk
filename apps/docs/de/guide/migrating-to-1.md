---
title: Migration von 0.x
description: Für den Wechsel von 0.x auf 1.0 installieren Sie jedes @templatical/*-Paket in derselben 1.x-Version, übernehmen die Umbenennungen alt → neu für jede Oberfläche und deployen die Editoren, die Operations-Engine des Backends und den Speicher gemeinsam, während niemand in einem 0.x-Editor bearbeitet, denn ein Speichern mit 1.0 schreibt Tabellenzellen als HTML, das 0.x falsch liest.
---

# Migration von 0.x

Für den Wechsel von 0.x auf 1.0 installieren Sie jedes `@templatical/*`-Paket in derselben 1.x-Version, übernehmen die Umbenennungen alt → neu auf dieser Seite für jede Oberfläche, die Ihr Code berührt, und führen das Update in der unten beschriebenen [Reihenfolge](#upgrade-order) aus, denn das erste Speichern durch 1.0-Code schreibt ein gespeichertes Template in einer Form, die ein 0.x-Stack falsch liest.

Die Dokumentation für 0.x bleibt, eingefroren auf 0.67.10, unter [v0.docs.templatical.com](https://v0.docs.templatical.com/de/) erreichbar, für Code, der noch nicht umgestellt ist.

Jeder Eintrag stammt aus einer `Breaking changes:`-Notiz im [Changelog](/de/changelog) von 1.0.0. Ab 1.0 bricht nur ein Major-Release die öffentliche API; was darunter fällt, beschreibt die [Versionierungsrichtlinie](/de/guide/versioning).

## Update mit dem Agent Skill {#upgrading-with-the-agent-skill}

Empfohlen ist das Update mit dem [Agent Skill](/de/guide/agent-skill). Er liest diese Seite und jeden Changelog-Eintrag von Ihrer installierten Version bis 1.0, sucht in Ihrem Code jeden Namen, den sie ändern, schlägt die Änderungen mit dem jeweils genannten Ersatz vor und ändert nichts, bevor Sie zustimmen. Installieren Sie ihn, oder aktualisieren Sie ihn, falls Sie ihn schon haben, denn eine Kopie von vor 1.0 kennt diese Änderungen nicht:

```bash
npx skills add templatical/sdk
```

```bash
npx skills update templatical
```

Zeigt das Terminal eine Sicherheitsabfrage, lesen Sie [Installation](/de/guide/agent-skill#installation).

Bitten Sie dann Ihren Coding-Agenten: „Aktualisiere Templatical auf 1.0“. Er prüft das Ergebnis mit Ihrem eigenen Typecheck und Build, `templatical validate` auf einem Ihrer gespeicherten Templates und Ihrem Dev-Server. Der Skill ändert Ihren Code; die [Reihenfolge des Updates](#upgrade-order) unten führen Sie selbst aus (gespeicherte Templates sichern, die Editoren, die Operations-Engine und den Speicher des Backends gemeinsam ausrollen, während niemand in einem 0.x-Editor arbeitet, die KI-Routen zusammen mit dem Editor), und der Vorschlag des Skills nennt sie. Der Rest dieser Seite listet jede Änderung auf, zum Prüfen oder für ein Update von Hand.

## Reihenfolge des Updates {#upgrade-order}

1. **Sichern Sie gespeicherte Templates und Saved Blocks,** bevor 1.0-Code eines davon schreibt. Das erste Speichern durch einen 1.0-Editor oder ein 1.0-Backend migriert das ganze Template auf `schemaVersion` 1: [Tabellenzellen](#rich-table-cells) werden zu Inline-HTML, das ein 0.x-Editor, -Renderer oder -CLI als maskiertes Markup anzeigt. Mit Collaboration sendet ein 1.0-Editor, der ein älteres Template öffnet, diese Migration von sich aus als `setContent`-Batch, ohne Bearbeitung durch eine Person, sobald das `join` Ihres Providers abgeschlossen ist.
2. **Deployen Sie mit Collaboration die Operations-Engine und den Speicher des Backends zusammen mit den Editoren,** zu einem Zeitpunkt, an dem niemand in einem 0.x-Editor arbeitet. Jede Reihenfolge für sich verliert Änderungen:
   - **Editoren zuerst:** Eine 0.x-Engine wendet das Migrations-`setContent` eines 1.0-Editors an und verwirft dessen `schemaVersion`. Das Template wird dann mit maskierten Zellen, aber ohne Version gespeichert, und das nächste Laden durch 1.0 maskiert die Zellen ein zweites Mal.
   - **Backend zuerst:** Ein 1.0-Backend liest den Batch eines 0.x-Editors als Version 0 und lehnt mit `schema_version_unsupported` dessen Patch an einer Tabelle, an `hero` einer Sektion oder an `backgroundColor` eines Countdowns sowie jeden Sprachpfad durch die `children` eines Wrappers ab ([die vollständige Liste](#collaboration-and-the-operations-wire)). Der Editor verwirft diese Änderung.
3. **Deployen Sie das Backend mit dem Übergangsfenster** aus [Collaboration und das Operations-Protokoll](#collaboration-and-the-operations-wire): Lesen Sie einen Batch ohne `schemaVersion` als `0` und ohne `origin` als `"edit"`. Das fehlende Feld weiterzureichen leistet das nicht: `applyOperations` liest eine fehlende oder `undefined` `schemaVersion` als aktuelle Version und wendet den Patch eines 0.x-Editors an, als hätte ihn ein 1.0-Editor geschrieben.
4. **Deployen Sie die KI-Routen und den Editor gemeinsam.** Das [KI-Protokoll](#ai-wire) hat kein Übergangsfenster für den alten Header, die alte Route oder die alte `done`-Form.
5. **Migrieren Sie gespeicherte Templates nur, wenn etwas sie ohne das SDK liest,** etwa ein Backend, das gespeichertes JSON gegen das 1.0-Schema validiert, das `schemaVersion` verlangt. Sonst lassen Sie sie, wie sie gespeichert sind: Das SDK migriert sie im Speicher, und ein Rollback bleibt möglich. Ein validierendes Backend migriert entweder beim Lesen, indem es die Zeile vor dem Validieren durch `migrateTemplate(json).content` führt, oder schaltet den Validator erst ein, wenn eine Migration der gespeicherten Daten nach einer Sicherung abgeschlossen ist. Ein Backend, das nicht in JavaScript geschrieben ist, exportiert jedes Template in eine Datei, führt `npx -y @templatical/template-tools@1 migrate <file>` aus (die CLI nimmt Dateien, keine Datenbank), validiert das Ergebnis und schreibt es zurück; [Saved Blocks](/de/backend/saved-blocks#migrate-stored-entries) werden dafür zuerst als `{ "schemaVersion": <gespeicherte Version>, "blocks": [ … ] }` verpackt, mit `0` nur, wenn die Zeile keine Version speichert. Schreiben Sie eine Zeile nur zurück, solange kein Editor sie speichert, oder nur, wenn sie seit dem Export unverändert ist (vergleichen Sie ihr `updatedAt` oder ihre Revision), und speichern Sie Inhalt und Version in einem Schreibvorgang: Sonst überschreiben Sie ein Speichern durch einen Editor dazwischen.
6. **Schließen Sie das Fenster,** sobald jeder Editor 1.0 nutzt: Lehnen Sie Batches ohne `schemaVersion` oder `origin` ab.

Jede Stelle, die gespeicherte Templates liest (der Editor, Ihr Backend, die CLI, serverseitiges Rendering), wechselt im selben Rollout auf 1.0: Ein 0.x-Leser kann nicht lesen, was 1.0 schreibt.

## Pakete und Peers {#packages-and-peers}

Installieren Sie jedes `@templatical/*`-Paket, das Sie nutzen, in derselben 1.x-Version:

::: code-group

```bash [npm]
npm install @templatical/editor@1
```

```bash [pnpm]
pnpm add @templatical/editor@1
```

```bash [yarn]
yarn add @templatical/editor@1
```

```bash [bun]
bun add @templatical/editor@1
```

:::

Nehmen Sie jedes weitere `@templatical/*`-Paket aus Ihrer `package.json` mit `@1` in denselben Befehl auf, damit alle zur selben 1.x-Version auflösen.

| Paket | 0.x | 1.0 |
|---|---|---|
| `@templatical/core` | `@vue/reactivity` kam als Abhängigkeit mit | `@vue/reactivity@^3.5.0` ist ein erforderlicher Peer: Installieren Sie es neben `@templatical/core`. In einer Vue-App installieren Sie die Version, die Ihr `vue` nutzt, damit Vue und Core eine Reaktivitätsinstanz teilen. |
| `@templatical/editor` | | Braucht nichts zusätzlich. |

## Editor-Optionen von `init()` {#editor-init-options}

| 0.x | 1.0 |
|---|---|
| `init({ locale: "de" })` | `init({ uiLocale: "de" })`. `getLocale()` und `setLocale()` bleiben die Inhaltssprache des Templates. |
| `init({ theme: { primary: "…" } })` | `init({ themeOverrides: { primary: "…" } })`. `uiTheme` bleibt unverändert. |
| `init({ onRequestMedia })` | `init({ media: { onRequest } })`. `{ onRequest }` allein bindet die Medienbibliothek nie ein; ein Provider ist ein Objekt, dessen `list` eine Funktion ist, und `onRequest` hat Vorrang, wenn beides gesetzt ist. |
| `init({ onRemoteChange })` | `init({ collaboration: { …provider, onRemoteChange } })`, am `CollaborationProvider` |
| `init({ branding: false, smallScreenNotice: false, mobileOverrides: false })` | `init({ chrome: { branding: false, smallScreenNotice: false, mobileOverrides: false } })`. Jede Option bleibt an, solange sie nicht `false` ist; `header` bleibt ein Schlüssel auf oberster Ebene. |
| `init({ socialIconsBaseUrl })` | `init({ render: { …provider, socialIconsBaseUrl } })`, am `RenderProvider` |
| `init({ htmlBlockPreview: { enabled: true } })` | `init({ htmlBlockPreview: true })`. Der Typ `HtmlBlockPreviewConfig` entfällt; annotieren Sie mit `boolean`. |
| `init({ paletteBlocks: [] })` zeigte die volle Palette | `paletteBlocks: []` zeigt keine Paletteneinträge; lassen Sie den Schlüssel für die volle Palette weg. Der Typ ist `PaletteEntry[]` (ein Blocktyp, `"hero"` oder `` `custom:${string}` ``) statt `string[]`. |
| `init({ header: { darkModeToggle: false } })` | `init({ header: { darkPreviewToggle: false } })`. Der Schalter steuert die dunkle Vorschau der Arbeitsfläche; `uiTheme` bleibt unverändert. |
| `init({ versionHistory: { get } })` | `init({ versionHistory: { getContent } })`, mit derselben Signatur `(templateId, versionId) => Promise<TemplateContent>`. Benennen Sie die Methode in Ihrem `VersionHistoryProvider` um. |
| `init({ lint: { disabled: true } })` | `init({ lint: false })`. Typisieren Sie den Rest mit `EditorLintOptions`, das weglässt, was der Editor selbst setzt: `messageLocale` (aus `uiLocale`), `contentLocale` (die aktive Template-Sprache), `customBlocks` und `mergeTagSyntax`. Die [Umbenennungen der Lint-Optionen](#quality-lint-options) gelten auch innerhalb von `lint`. |

## Methoden der Editor-Instanz {#editor-instance-methods}

| 0.x | 1.0 |
|---|---|
| `editor.setTheme("dark")` | `editor.setUiTheme("dark")` |
| `import { unmount } from "@templatical/editor"`; `unmount()` | `editor.unmount()` an der Instanz, die `init()` zurückgegeben hat |
| `editor.setContent(content)` | Unverändert |
| Ablehnungen beim Einbinden und im Lebenszyklus warfen ein einfaches `Error` | Sie werfen `SdkError` mit `code` `container_not_found`, `invalid_operation`, `not_ready` oder `unmounted`. Siehe [Fehler](#errors). |
| Nach `unmount()` lieferte `getContent()` aus der Konfiguration gebaute Inhalte, `insertBlock()` gab `null` zurück, und `setUiTheme()`, `setMergeTags()` und `refreshPreview()` taten nichts | Jede Methode außer `unmount()` wirft `SdkError` `unmounted` oder lehnt damit ab, wenn sie ein Promise zurückgibt. Das gilt auch für eine Instanz, die ein späteres `init()` auf demselben Container ersetzt oder vor dem Einbinden überholt hat. Verwerfen Sie Ihre Referenz auf die Instanz beim Abbau; `unmount()` selbst bleibt beliebig oft aufrufbar. |

## Theme-Tokens {#theme-tokens}

Jede `*-light`-Token-Familie heißt jetzt `*-subtle`. Die Farbe bleibt gleich.

| 0.x | 1.0 |
|---|---|
| `--tpl-primary-light`, `--tpl-chrome-primary-light`, `--tpl-user-primary-light`, `--tpl-user-dark-primary-light` | `--tpl-primary-subtle`, `--tpl-chrome-primary-subtle`, `--tpl-user-primary-subtle`, `--tpl-user-dark-primary-subtle` |
| `--tpl-secondary-light`, `--tpl-user-secondary-light`, `--tpl-user-dark-secondary-light` | `--tpl-secondary-subtle`, `--tpl-user-secondary-subtle`, `--tpl-user-dark-secondary-subtle` |
| `--tpl-success-light`, `--tpl-user-success-light`, `--tpl-user-dark-success-light` | `--tpl-success-subtle`, `--tpl-user-success-subtle`, `--tpl-user-dark-success-subtle` |
| `--tpl-warning-light`, `--tpl-user-warning-light`, `--tpl-user-dark-warning-light` | `--tpl-warning-subtle`, `--tpl-user-warning-subtle`, `--tpl-user-dark-warning-subtle` |
| `--tpl-danger-light`, `--tpl-user-danger-light`, `--tpl-user-dark-danger-light` | `--tpl-danger-subtle`, `--tpl-user-danger-subtle`, `--tpl-user-dark-danger-subtle` |
| `--tpl-border-light`, `--tpl-chrome-border-light`, `--tpl-user-border-light`, `--tpl-user-dark-border-light` | `--tpl-border-subtle`, `--tpl-chrome-border-subtle`, `--tpl-user-border-subtle`, `--tpl-user-dark-border-subtle` |
| `ThemeOverrides`-Schlüssel `primaryLight`, `secondaryLight`, `successLight`, `warningLight`, `dangerLight`, `borderLight` | `primarySubtle`, `secondarySubtle`, `successSubtle`, `warningSubtle`, `dangerSubtle`, `borderSubtle` |
| `--tpl-user-on-primary` färbte auch den Dark Mode | Der Dark Mode liest `--tpl-user-dark-on-primary` mit Rückfall auf `var(--tpl-bg)`. Setzen Sie beide, um eine eigene On-Primary-Farbe in beiden Modi zu behalten. |

`ThemeOverrides` akzeptiert jetzt auch `baseSize`, `fontFamily`, `onPrimary`, `overlay`, `panelTransition`, `radius`, `radiusLg`, `radiusSm`, `ring`, `shadow`, `shadowLg`, `shadowMd`, `shadowSm`, `shadowXl` und `transition`. Siehe [Theming](/de/guide/theming).

## Namen in `@templatical/types` {#templatical-types-names}

Umbenannte Exporte. `@templatical/editor` exportiert auch die Typen darunter: `SocialBlock`, `MenuItem`, `TableRow`, `TableCell` und `PercentWidth`.

| 0.x | 1.0 |
|---|---|
| `SocialIconsBlock` | `SocialBlock` |
| `isSocialIcons` | `isSocial` |
| `createSocialIconsBlock` | `createSocialBlock` |
| `SOCIAL_ICONS_BLOCK_DEFAULTS` | `SOCIAL_BLOCK_DEFAULTS` |
| `isCustomBlock` | `isCustom` |
| `MenuItemData` | `MenuItem` |
| `TableRowData` | `TableRow` |
| `TableCellData` | `TableCell` |
| `DividerPercentWidth` | `PercentWidth` |
| `ConversionStatus`, `ImportReportEntry`, `ImportReport`, `ImportResult` aus einem Importer | Dieselben Namen aus `@templatical/types`. Jeder Importer re-exportiert sie weiterhin. |

Diese Exporte liegen jetzt in `@templatical/types/internal`, das Templaticals eigenen Paketen dient und nicht unter semver fällt: `AppliedHero`, `BACKGROUND_POSITIONS_X`, `BACKGROUND_POSITIONS_Y`, `BORDER_CORNERS`, `BORDER_SIDES`, `BUILT_IN_FONT_STACKS`, `BorderSide`, `CustomBlockFieldType`, `HEADING_LEVEL_FONT_SIZE`, `MOBILE_OVERRIDE_FIELDS`, `PARAGRAPH_LINE_HEIGHT`, `SOCIAL_ICON_GLYPHS`, `SOCIAL_ICON_STYLES`, `SOCIAL_ICON_TONES`, `SocialIconGlyph`, `TITLE_FONT_WEIGHT`, `TITLE_LINE_HEIGHT`, `applyMobileOverrides`, `assertNoSlotInContent`, `assertNoWrapperInContent`, `blockIdsOf`, `builtInPresetOf`, `decodeHtmlEntities`, `deepEqual`, `deepMergeDefaults`, `encodeCssUrl`, `fillEmptyParagraphs`, `findOpenTagEnd`, `firstFontFamily`, `formatFontFamilies`, `getMergeTagSample`, `getTagAttrValue`, `hasMergeTagSamples`, `imageAspectRatio`, `isGenericFontFamily`, `isPluralString`, `isTranslatablePath`, `mobileDesktopField`, `mobileOverrideFields`, `parseFontFamilies`, `quoteFontFamily`, `replaceMergeTagSpans`, `resolveBackgroundImage`, `resolveFontStack`, `resolveHero`, `resolveHtmlLogicMergeTagLabels`, `resolveHtmlMergeTagLabels`, `resolveMobileOverrides`, `resolveParagraphGap`, `resolveSyntax`, `scanCombinedSyntaxMatches`, `scanSyntaxMatches`, `socialIconAssetDir`, `socialIconColors`, `socialIconGlyphScale`, `socialIconHalo`, `substituteHtmlMergeTagSamples`, `substituteTextMergeTagSamples`, `toBorderCss`, `toBorderDeclarations`, `toBorderRadiusCss`, `uniformBorder`, `unwrapHtmlResolvedMergeTags`.

Diese Exporte entfallen in `@templatical/types` ohne öffentlichen Ersatz: `BACKGROUND_SIZES`, `COUNTDOWN_ALT_LOCALES`, `ExportResult`, `FontFamily`, `HERO_VERTICAL_ALIGNS`, `HeroCandidate`, `HeroNotAppliedReason`, `MobileOverrideIgnoredReason`, `RTL_LANGUAGE_PRIMARY_SUBTAGS`, `ResolvedBackgroundImage`, `ResolvedHero`, `ResolvedMobileOverrides`, `SOCIAL_ICON_TONE_COLORS`, `SyntaxMatch`, `isRtlLanguageTag`, `normalizeFontStack`, `scanMergeTagSpans`. Behalten Sie eine eigene Kopie, wenn Sie sich auf einen davon verlassen haben.

Ab 1.1 exportiert `@templatical/types` `FontFamily`, `formatFontFamilies`, `isGenericFontFamily` und `parseFontFamilies` wieder, dazu [`parseColor`](/de/api/types#farben) und [`migrateBlocks`](/de/backend/saved-blocks#migrate-stored-entries).

`@templatical/renderer` entfernt `DEFAULT_TEXT_FONT_SIZE` ohne Ersatz, und `RenderContext` ist nur noch ein Typ: Sie erhalten einen Kontext in einem `blockRenderers`-Callback.

### Konstanten mit Typ `string` {#constants-typed-string}

Der Wert bleibt gleich; Code, der eine davon einem Literaltyp zugewiesen hat, annotiert `string`.

| Export | Typ in 0.x | Typ in 1.0 |
|---|---|---|
| `EDITOR_VERSION` (`@templatical/template-tools/live`) | Die Version als Literal | `string` |
| `editingInstructions`, `rewriteInstructions` (`@templatical/ai-kit/server`), `AI_TEMPLATE_CHANGED_MESSAGE` (`@templatical/ai-kit/client`) | Ihr Text als Literal | `string` |
| Werte von `FIX_RULE_GUIDANCE` | Ihr Text als Literal | `string` (die Schlüssel bleiben Regel-IDs) |
| `AI_FIXABLE_RULES`, `AI_ALT_TEXT_RULES` | Readonly-Tupel aus String-Literalen | `readonly string[]` |

## Fehler {#errors}

| 0.x | 1.0 |
|---|---|
| `new SdkError(message, statusCode?, code?, details?)` | `new SdkError(message, { statusCode, code, details, cause })` |
| `new ThrottledError(message, retryAfterMs, code?, details?)` | `new ThrottledError(message, { retryAfterMs, code, details, cause })` |
| `error.isNotFound` | `error.statusCode === 404` |
| `error.isUnauthorized` | `error.statusCode === 401` |
| `error.isServerError` | `(error.statusCode ?? 0) >= 500` |
| Eine fehlende Render-Methode oder ein fehlendes Renderer-Paket warf `Error` | `SdkError` mit `code: "render_unavailable"` |
| Eine ungültige Importer-Quelle warf `Error` | `SdkError` mit `code: "invalid_source"` |
| Provider-Sperren und ungültige Konfiguration warfen `Error` | `SdkError` mit `code` `provider_disabled`, `not_ready` oder `invalid_config` |
| Ungültige KI-Anfrage im Prozess | `SdkError` mit `code: "invalid_request"`. Die 422-Antwort auf dem Protokoll bleibt `{ message }`. Eine KI-Fehlerantwort ohne Code lässt `code` undefiniert, außer bei 429, das `rate_limited` ist. |
| `OperationError` erweiterte `Error` | Er erweitert `SdkError`: `error instanceof SdkError` fängt auch Ablehnungen der Engine. `code` bleibt `OperationErrorCode`; `opIndex` und `blockId` bleiben unverändert. |
| `new CollaborationConflict(message, { code, status })` | `new CollaborationConflict(message, { code, statusCode })`, passend zu `SdkError.statusCode` |
| Code `ai_output_invalid` | `invalid_ai_output` (`SdkErrorCode`, `AiErrorCode`, `AI_ERROR_STATUS`, `AI_ERROR_MESSAGES`). Vergleichen Sie mit dem neuen String. |

Importieren Sie `SdkError` als Wert und `SdkErrorOptions` als Typ aus `@templatical/editor`. Verzweigen Sie über `error.code`, typisiert als `SdkErrorCode`.

## Core {#core}

| 0.x | 1.0 |
|---|---|
| `addBlock(block, sectionId, column, index)` | `addBlock(block, { parent: { sectionId, column }, index })`. Lassen Sie `parent` für die oberste Ebene und `index` zum Anhängen weg. |
| `useEditor().addBlock(…)` gab `void` zurück | Es gibt `boolean` zurück: `true`, wenn der Block eingefügt wurde, `false`, wenn das Einfügen abgelehnt wurde (eine gesperrte oder fehlende Sektion, eine Spalte außerhalb des Bereichs oder keine ganze Zahl); ein `slot`- oder `wrapper`-Block löst stattdessen einen Fehler aus. Aufrufer, die das Ergebnis ignorieren, müssen nichts ändern. |
| `useBlockActions({ addBlock })` nahm einen Callback, der `void` zurückgab | Der Callback muss `boolean` zurückgeben (`true`, wenn der Block eingefügt wurde). Übergeben Sie `editor.addBlock` aus Core oder geben Sie dessen Ergebnis aus Ihrem Wrapper zurück: `createAndAddBlock` und `duplicateBlock` wählen den neuen Block nur bei `true` aus. |
| `moveBlock(blockId, index, sectionId, column)` | `moveBlock(blockId, { parent: { sectionId, column }, index })`. Lassen Sie `parent` für die oberste Ebene weg. |
| `findBlockLocation(blockId)` → `{ targetSectionId?, columnIndex?, index }` | `findBlockLocation(blockId)` → `{ parent: ColumnParent \| null, index }`, wobei `ColumnParent` `{ sectionId: string; column: number }` ist |
| `BlockParent`, aus `@templatical/core` als `{ sectionId, column }` exportiert | `ColumnParent` aus `@templatical/core`, also `Extract<BlockParent, { sectionId: string }>`. `BlockParent` ist der Operationstyp aus `@templatical/types`: `null`, eine Sektionsspalte oder `{ wrapperId }`. |
| `useBlockActions().createAndAddBlock(type, sectionId, column)` | `createAndAddBlock(type, { parent: { sectionId, column }, index })`. Lassen Sie `parent` für die oberste Ebene und `index` zum Anhängen weg. Das Objekt ist der exportierte Typ `BlockPlacement`. |
| `useBlockActions().duplicateBlock(block, sectionId, column)` | `duplicateBlock(block, { parent: { sectionId, column }, index })`. Ohne Platzierung landet die Kopie weiterhin direkt hinter der Quelle; `{ index }` allein platziert sie auf der obersten Ebene. |
| `setContent(content, markDirty?)` | `setContent(content, { markDirty })`. Ohne Angabe gilt der Editor weiterhin als geändert. |
| `useEditor().removeBlock(blockId)` | `deleteBlock(blockId)`. Dieselbe Umbenennung gilt für die Option `removeBlock` von `useBlockActions` und für `HistoryInterceptorEditor`. |
| `useComments().remove(commentId)`, `useSavedBlocks().remove(id)` | `delete(commentId)`, `delete(id)`. `delete` ist ein reserviertes Wort; destrukturieren Sie es daher unter einem anderen Namen: `const { delete: deleteComment } = useComments(options)`. |
| `state.darkMode`, `setDarkMode(value)` | `state.darkPreview`, `setDarkPreview(value)`. Es ist die dunkle Vorschau der Arbeitsfläche; `uiTheme` bleibt unverändert. |
| `@vue/reactivity` wurde mit Core installiert | Ein erforderlicher Peer. Siehe [Pakete und Peers](#packages-and-peers). |

`useEditor` und `useCollaboration` akzeptieren `normalizeMigrated(content)`, das nach der Migration auf geladene Inhalte angewendet wird; `useEditor` gibt `takeMigratedTemplate(templateId)` für einen Collaboration-Controller zurück.

## Medien-Provider und Medienbibliothek {#media-providers-and-the-media-library}

| 0.x | 1.0 |
|---|---|
| `MediaProvider.importFromUrl(url, folderId?, templateId?)` | `importFromUrl({ url, folderId?, templateId? })`, typisiert als `MediaImportInput` wie `MediaCreateInput` bei `create`. `false` blendet den Import weiterhin aus. |
| `MediaFoldersProvider.move(ids, folderId)` | `MediaFoldersProvider.moveAssets(ids, folderId)`. `folders: false` entfernt es weiterhin. |
| `init({ locale })` aus `@templatical/media-library` | `init({ uiLocale })` |
| `init({ theme: { primaryColor, borderRadius } })` | `init({ themeOverrides: { primary, radius } })`, typisiert als `MediaThemeOverrides`. `radius` ist ein CSS-Längen-String (`"8px"`), keine Zahl. |
| `instance.setTheme(theme)` | `instance.setThemeOverrides(overrides)`. Es ersetzt die Overrides; ein weggelassener Schlüssel kehrt zum Standardwert zurück. |
| `MediaLibraryModal`-Prop `locale` | `uiLocale` |
| `MediaLibraryModal`-Prop `uiTheme: string` | `uiTheme: "light" \| "dark"`. Lösen Sie eine Einstellung `"auto"` auf, bevor Sie sie übergeben. |

## Renderer {#renderer}

| 0.x | 1.0 |
|---|---|
| `RenderOptions.defaultFallbackFont` | `RenderOptions.defaultFallback`, der Name, den `init({ fonts })` und `RenderPayload.fonts` verwenden. Reichen Sie `payload.fonts.defaultFallback` direkt durch. |
| `new RenderContext(…)` aus `@templatical/renderer` und sein Feld `defaultFallbackFont` | `RenderContext` wird nur als Typ exportiert und lässt sich daher nicht über den öffentlichen Einstiegspunkt erzeugen: Ein `blockRenderers`-Callback erhält seinen Kontext. Das Feld `defaultFallbackFont` des Kontexts heißt `defaultFallback`. `RenderContextOptions` wird nur exportiert, weil der Klassentyp es nennt. |
| `getWidthPercentages(layout)` | `sectionColumnPercents(section)` aus `@templatical/types`, das auch `columnWidths` liest, oder `COLUMN_LAYOUT_PERCENTS[layout]` für eine Voreinstellung |
| `getWidthPixels(layout, width)` | Kein Ersatz. Für eine Voreinstellung verwendet der Renderer exakte Bruchteile der Breite der Section (`containerWidth` des Render-Kontexts, vor Wrapper- und Section-Padding): `width / 3` pro Spalte für `"3"`, `width / 3` und `2 * width / 3` für `"1-2"` und `"2-1"`; jede andere Voreinstellung `COLUMN_LAYOUT_PERCENTS[layout][i] / 100` × die Breite. Für `columnWidths` verwenden Sie `sectionColumnPercents(section)[i] / 100` × diese Breite; dessen Prozentwerte sind auf Hundertstel gerundet, sodass `"3"` so gelesen bei 600 px Section-Breite 199,98 px statt 200 px ergibt. |
| `resolveParagraphGap`, vom Renderer erneut exportiert | Aus dem Renderer entfernt; es bleibt in `@templatical/types/internal`, das nicht unter semver fällt |

## Weitere Exporte {#other-exports}

| 0.x | 1.0 |
|---|---|
| `FontOption` aus `@templatical/editor` | Entfällt; keine öffentliche Signatur verwendete es. Entfernen Sie den Import und definieren Sie bei Bedarf einen eigenen Typ in Ihrer Anwendung. |
| `processAlive`, `openBrowser`, `deepEqual`, `PID_FILE`, `pidfilePath`, `PidfileInfo`, `readPidfile`, `verifyLiveServer`, `IDENTITY_TIMEOUT_MS`, `LiveServerCheck` aus `@templatical/template-tools/live` | Entfallen ohne Ersatz: Sie waren Interna des CLI-Befehls `live`. Steuern Sie die Bridge mit `templatical live`, `templatical live reload` und `templatical live stop`. `startBridge`, `startBridgePreferring` und `WORKING_DIR` bleiben. |

## Lint-Optionen von Quality {#quality-lint-options}

| 0.x | 1.0 |
|---|---|
| `LintOptions.accessibility`, `AccessibilityLintOptions` | `LintOptions.a11y`, `A11yLintOptions` |
| `LintOptions.links`, `LinksLintOptions` | `LintOptions.link`, `LinkLintOptions` |
| `LintOptions.compatibility`, `CompatibilityLintOptions` | `LintOptions.compat`, `CompatLintOptions` |
| `<category>.rules` je Kategorie | Ein `LintOptions.rules` auf oberster Ebene, mit Schlüsseln aus der exportierten Union `RuleId`. `runQualityLint` in `@templatical/template-tools` nimmt dieselbe Form. |
| `LintOptions.locale` | `LintOptions.messageLocale`. `contentLocale` wählt weiterhin die Inhaltssprache. |
| Optionen `compatibility`, `locale` von `lintHtmlFragment` | `compat`, `messageLocale` und Schweregrad-Überschreibungen in seiner `rules`-Map |
| `LintIssue` ohne Kategorie | `LintIssue.category: LintCategory`, die Union der sechs Regelpräfixe |
| `LintPatchContext.removeBlock` | `LintPatchContext.deleteBlock` |
| Visitor-Kontext `columnIndex` von `walkBlocks` | `column`, derselbe Name wie `BlockParent.column`. Außerhalb einer Sektionsspalte ist er `null`. |
| `LintPatchContext` ohne `getBlock` | `getBlock(blockId)` ist erforderlich. Geben Sie den Block aus Ihrem aktuellen Inhalt in der geprüften Sprache zurück: `resolveLocale(content, contentLocale)`, wenn `lintTemplate` mit einem `contentLocale` lief. |
| `localization.merge-tags-differ` mit `warning` | `error`, daher endet `templatical validate` damit mit Exit `1` |
| `formatMessage`, `formatStructureMessage`, `formatLinkMessage`, `formatLocalizationMessage`, `formatDeliverabilityMessage` | `formatIssueMessage(ruleId, params?, locale?)` |
| `getStructureMessages`, `getLinkMessages`, `getLocalizationMessages`, `getDeliverabilityMessages` | `getMessages(locale?)`, die Meldungen aller Kategorien zusammengeführt unter vollständigen Regel-IDs |
| `RuleMessageId`, `StructureRuleMessageId`, `LinkRuleMessageId`, `LocalizationRuleMessageId`, `DeliverabilityRuleMessageId` | `keyof MessageMap`, `keyof StructureMessageMap`, `keyof LinkMessageMap`, `keyof LocalizationMessageMap`, `keyof DeliverabilityMessageMap` |

Neue Farbregeln laufen standardmäßig: `structure.color-invalid` (`warning`), `structure.color-non-canonical` (`info`, behebbar) und `structure.color-alpha` (`info`). Kontrastprüfungen lesen jetzt auch `rgb()` und benannte Farben.

Diese Exporte liegen jetzt in `@templatical/quality/internal` und fallen nicht unter semver: `ACCESSIBILITY_RULES`, `COMPATIBILITY_RULES`, `DELIVERABILITY_RULES`, `LINK_RULES`, `LOCALIZATION_RULES`, `STRUCTURE_RULES`, `ResolvedCompatibilityOptions`, `ResolvedDeliverabilityOptions`, `ResolvedLinksOptions`, `ResolvedOptions`, `Rule`, `RuleHit`, `RuleMeta`, `WalkContext`, `isOpaqueHex`.

Diese entfallen ohne öffentlichen Ersatz: `AnchorInfo`, `CANIEMAIL_DATA_DATE`, `DEFAULT_COMPATIBILITY_THRESHOLDS`, `Visitor`, `extractAnchors`, `extractText`, `hasNestedAnchors`, `parseHex`. Siehe [Optionen](/de/quality/options).

## Importer {#importers}

| 0.x | 1.0 |
|---|---|
| `ImportReportEntry.beeFreeModuleType`, `.unlayerContentType`, `.sourceTag` | `ImportReportEntry.sourceType` |
| `ImportReportEntry.templaticalBlockType` | `ImportReportEntry.blockType` |
| `ImportResult.customFonts` optional | Erforderlich: `[]`, wenn die Quelle keine Schrift nennt |
| `convertBeeFreeTemplate`, `convertUnlayerTemplate` nahmen ein Objekt | Sie nehmen auch einen JSON-String; Text, der kein JSON ist, wirft `SdkError` `invalid_source` |
| Beefree, MJML und Easy Email Pro speicherten den reinen Text einer Tabellenzelle | Sie speichern ihr Inline-Markup. Absätze, Listen und verschachtelte Tabellen in einer Zelle werden zu Zeilenumbrüchen; unsichere Link-Adressen werden entfernt und als `approximated` gemeldet. |
| Farben behielten die Schreibweise der Quelle | Kanonische Form: `red` → `#ff0000`, Hex in Großbuchstaben → Kleinbuchstaben, teilweise Transparenz → `rgba(r, g, b, a)` |
| Ein nicht gezeichneter Divider wurde als `DividerBlock` importiert | Ein `SpacerBlock`, gemeldet als `converted`, dessen Höhe sein vertikales Padding plus jede transparente Rahmenbreite ist; bei 0px kein Block, gemeldet als `skipped`. Stripos `es-spacer` behält seine 24px-Voreinstellung, wenn nichts lesbar ist. |
| Easy Email Pro: Button-Füllung oder Divider-Farbe mit Alpha null nahm eine Factory-Farbe | `"transparent"` |

## `--json`-Umschlag und Exit-Codes der CLI {#cli-json-envelope-and-exit-codes}

| 0.x | 1.0 |
|---|---|
| `--json` gab das Ergebnis des Befehls aus | `{ ok, version: 1, data?, error? }`. Lesen Sie `data` für das bisherige Ergebnis. `ok` ist genau dann `true`, wenn der Exit-Code `0` ist. |
| Fehler wurden ad hoc ausgegeben | `error: { code, message }`, nie neben `data`, mit `code` `usage` (Exit 2), `missing_dependency` (Exit 3), `invalid_input` (Exit 1) oder `internal` (Exit 2) |
| `validate --json` → `{ valid, errors, issues }` | `data: { valid, issues }`, strukturelle und Lint-Probleme in einer Liste, jedes `{ ruleId, severity, message, path?, blockId? }` |
| `import --json` gab Zählungen aus | `data.report` (der vollständige `ImportReport`: `entries`, `warnings`, `summary`), `data.format`, `data.file`, `data.customFonts` |
| `import --out name` | `import --out .templatical/name.json`. `--out` ist bei jedem Befehl ein Pfad, relativ zu `--cwd` oder absolut. |
| `--out=` oder `--out ""` | Ein Bedienfehler (Exit 2, `error.code` `usage`), für jedes Flag, das einen Wert nimmt |
| Ajv-Probleme benutzerdefinierter Blöcke mit `ruleId: "schema"` | `schema.<keyword>` (`schema.type`, `schema.required`, …). Handgeschriebene `dataSource`-Probleme bleiben `schema`. |
| `validateTemplate(content, definitions)` | `validateTemplate(content, { definitions })` |
| `ValidationResult.errors: string[]` | `ValidationResult.issues: ValidationIssue[]`; `valid` ist false, sobald ein Problem den Schweregrad `error` hat |

Exit-Codes: `0` Erfolg, `1` ungültige Struktur oder ein Lint-Problem mit Schweregrad `error`, `2` falsche Bedienung oder ein defektes Werkzeug, `3` eine fehlende optionale Abhängigkeit. `validate --json` meldet `data.valid: true` genau dann, wenn es mit `0` endet; ein Fehler auf Befehlsebene trägt `error` und kein `data.valid`. `validateTemplate` aus der Bibliothek prüft nur die Struktur, sein `valid: true` sagt also nichts über Lint aus. Siehe [Template Tools](/de/api/template-tools#exit-codes).

## KI-Protokoll {#ai-wire}

Das Server-Kit bindet keine Routen ein, setzt keine CORS-Header und baut keine `done`-Ereignisse, daher nimmt jedes Backend diese Änderungen vor, mit oder ohne Kit. Für die alte Form gibt es keinen Rückfall.

| 0.x | 1.0 |
|---|---|
| Header `X-Templatical-Session` | `Templatical-Session`. `createHttpAiProvider` sendet ihn und `readAiRequest` liest ihn; benennen Sie ihn deshalb in Ihrer CORS-Allowlist und in Code um, der ihn liest. Ein selbst geschriebener `AiProvider` behält den Header, den er sendet. |
| `POST /templates/{template}/translate` | `POST /templates/{template}/ai/translate`, mit derselben Template-Autorisierung |
| `{ type: "done", messageId }` | `{ type: "done", kind: "turn", messageId }` |
| `{ type: "done", html }` | `{ type: "done", kind: "rewrite", html }` |
| `{ type: "done", alt }` | `{ type: "done", kind: "alt", alt }` |
| `AI_ERROR_STATUS: Readonly<Record<string, number>>` | Mit Schlüsseln aus `AiWireErrorCode`. Prüfen Sie einen einfachen String mit `Object.hasOwn(AI_ERROR_STATUS, code)` und behalten Sie einen Rückfall-Status für Ihre eigenen Codes. |
| `AiErrorEvent.code: string` | `AiWireErrorCode \| (string & {})` |
| `POST /templates/{template}/ai/generate`, Routenname `generate` | `POST /templates/{template}/ai/chat`, Routenname `chat` |
| `POST /templates/{template}/ai/rewrite-text`, Routenname `rewriteText` | `POST /templates/{template}/ai/rewrite`, Routenname `rewrite` |
| `AiGenerateBody`, `AI_GENERATE_FIELDS` | `AiChatBody`, `AI_CHAT_FIELDS` |
| Feld `language` im Rewrite-Body und in `AiRewriteRequest` | `targetLocale` (auch in `AiRewriteBody` und `RewritePromptInput`); der Platzhalter `{language}` der Rewrite-Vorgabe `translate` heißt `{targetLocale}` |
| `aiRoutePath(route, { template, message })` | `aiRoutePath(route, { templateId, messageId })`, typisiert als `AiRouteParams` |
| `AiRouteMatch` und Ergebnisse von `readAiRequest`: `template`, `message` | `templateId`, `messageId` (`replayId` bleibt unverändert) |
| `createHttpTranslationProvider({ url, headers?, fetch? })` | `createHttpTranslationProvider({ baseUrl, headers?, credentials?, fetch? })`, typisiert als `HttpTranslationProviderOptions`. `headers` nimmt wie bei `createHttpAiProvider` auch ein einfaches Objekt. |
| `walkBlocks` aus `@templatical/ai-kit/server` | `collectBlockRecords` |
| `AiWireRequest` für die Route `conversationMessages`: `{ route: "conversationMessages" }` | `{ route: "conversationMessages", params: AiConversationListParams }`, `params` ist Pflicht. Code, der eine solche Anfrage baut, übergibt `params: {}` für ein Lesen ohne Seiten; `readAiRequest` füllt es aus den Query-Parametern `limit` und `cursor`. |

Ein selbst geschriebener Provider, also nicht `createHttpAiProvider`, ändert eine Methode. Über HTTP braucht eine bestehende `{ data }`-Antwort für eine Anfrage ohne `limit`, die des Editors, keine Änderung: Sie liefert alle Nachrichten und kein `nextCursor`. Für eine Anfrage mit `limit` liefert das Backend höchstens `limit` Nachrichten und ein `nextCursor`, wenn weitere folgen; eine längere Seite meldet `createHttpAiProvider` als `ai_provider_error`.

| 0.x | 1.0 |
|---|---|
| `conversation.list(templateId): Promise<AiChatMessage[]>` | `conversation.list(templateId, params?: { limit?: number; cursor?: string }): Promise<{ messages: AiChatMessage[]; nextCursor?: string }>`. Geben Sie `{ messages }` zurück. Ohne `limit`, dem Aufruf des Editors, liefern Sie alle Nachrichten und kein `nextCursor`; teilen Sie nur in Seiten, wenn der Aufrufer `limit` übergibt. Ein reines Array wird als `ai_provider_error` gemeldet. |

Siehe [das Protokoll](/de/api/ai-kit#das-protokoll).

## Collaboration und das Operations-Protokoll {#collaboration-and-the-operations-wire}

| 0.x | 1.0 |
|---|---|
| `join(templateId, { sessionId }, handlers)` | `join(templateId, { sessionId, signal }, handlers)`, typisiert als `CollaborationJoinSession`. Implementierungen brauchen keine Änderung; Code, der `join` selbst aufruft, übergibt das `signal` eines `AbortController`. |
| `CollaborationMember.userId` | `CollaborationMember.id` (`string \| null`) |
| Die Inline-Union von `CollaborationActor.type` | `ActorType` (`"user" \| "guest" \| "mcp" \| "api" \| "ai"`) |
| `onResync(revision, actor?)` | `onResync({ revision, actor })` |
| `onUnlock(blockId, sessionId, locale?)` | `onUnlock({ blockId, sessionId, locale })` |
| `acquireLock(templateId, blockId, locale?)` (optional) | `locks.acquire({ templateId, blockId, locale })` |
| `renewLock(templateId, blockId, locale?)` (optional) | `locks.renew({ templateId, blockId, locale })` |
| `releaseLock(templateId, blockId, locale?)` (optional) | `locks.release({ templateId, blockId, locale })` |
| Ein Provider ohne die drei Sperrmethoden | `locks: false`. `locks` ist auf `CollaborationProvider` erforderlich; der Zieltyp heißt `BlockLockTarget`. Ein Provider, der noch `acquireLock`, `renewLock` und `releaseLock` oder kein `locks` hat, lässt `init()` beim Start mit `SdkError` `invalid_config` ablehnen, der `locks` nennt. |
| Ablehnungscode `lock_held` | `block_locked`, aus `applyOperations`, `CollaborationConflict` und dem KI-Protokoll. Ein Backend, das `lock_held` sendet, sendet stattdessen `block_locked`. |
| Ablehnungscode `locked_by_others` | `template_locked`, aus denselben Quellen. |
| Ein abgelehntes `join` ließ den Verbindungsstatus unverändert | Der Editor setzt die Verbindung auf `offline`, bevor er `onError` aufruft |
| `OperationBatch`, `RevisionedBatch` ohne Version | Versehen Sie jeden Batch, den Sie erzeugen, mit `schemaVersion` (nutzen Sie `CURRENT_SCHEMA_VERSION`) und geben Sie sie unverändert in jedem `RevisionedBatch` zurück, den Sie verteilen oder zum Aufholen ausliefern |
| `origin` nur als `"ai"` | Erforderliches `origin`: `edit`, `undo`, `redo`, `ai` oder `migration`. Setzen Sie es auf Ihren eigenen Batches und geben Sie das eingehende zurück. |
| `applyOperations(content, ops)`, `applyOperations(content, ops, { locks, session })` | `applyOperations(content, ops, { schemaVersion, locks, session })` mit der Version des eingehenden Batches, damit ältere Payloads migrieren und neuere abgelehnt werden. Der 0.x-Aufruf besteht die Typprüfung weiterhin: Ohne `schemaVersion` liest die Engine den Batch als aktuell und prüft keine Version. |

`applyOperations` und `invertOperations` migrieren ein älteres Dokument vor der Verwendung. `applyOperations` gibt Inhalt mit `CURRENT_SCHEMA_VERSION` zurück. `invertOperations` gibt ein `Operation[]` zurück; ein inverses `setContent` darin trägt nur dann eine `schemaVersion`, wenn das ursprüngliche `setContent` eine trug. Ein Dokument ohne Version, dessen `blocks` kein Array ist, wird mit `invalid_template` abgelehnt, auch ein neues Template, das als `{}` gespeichert ist: Speichern Sie stattdessen `{ schemaVersion, blocks: [], settings }`.

Bei einem älteren Batch lehnt Schritt 1 mit `schema_version_unsupported` ab:

- **Eine Tabelle**, unabhängig davon, welches Feld der Patch nennt: ein `updateBlock` mit `set` (eines nur mit `unset` oder `expect` besteht die Versionsprüfung und wird danach wie üblich geprüft), jedes `updateBlockLocale` und einen `removeLocale`-Guard, der die Tabelle nennt.
- **`hero` einer Sektion oder `backgroundColor` eines Countdowns**: ein `updateBlock` oder `updateBlockLocale`, dessen `set`, `unset` oder `expect` dieses Feld nennt, und einen `removeLocale`-Guard, dessen Ebene es nennt. Ein Patch an den übrigen Feldern dieser Blöcke besteht die Versionsprüfung und wird danach wie üblich geprüft.
- **Ein Kind eines Wrappers**: jeden Sprachpfad durch die `children` des Wrappers (ein Schlüssel in `text`, `set`, `unset` oder `expect` eines `updateBlockLocale` oder in der Ebene eines `removeLocale`-Guards, der `children` lautet oder mit `children.` beginnt), egal welches Kind oder Feld er nennt. Ein Feld wie `fieldValues.children…` ist kein solcher Pfad.

Bauen Sie einen abgelehnten Patch aus dem aktuellen Inhalt neu und senden Sie ihn in der aktuellen Version erneut.

Während eines schrittweisen Deployments sendet ein 0.x-Editor kein `schemaVersion` und `origin` nur als `"ai"`. `applyOperations` liest ein fehlendes oder `undefined` `schemaVersion` als aktuelle Version; ein Backend, das `req.body.schemaVersion` so weiterreicht, wie es ankommt, wendet deshalb den Tabellen-, Hero- oder Countdown-Patch eines 0.x-Editors als aktuell an. Lesen Sie die beiden Felder so, bis jeder Editor 1.0 nutzt:

```ts
const schemaVersion = req.body.schemaVersion ?? 0;
const origin = req.body.origin ?? 'edit';
```

Jede andere `schemaVersion` geht unverändert an `applyOperations`, und die Engine lehnt eine, die keine ganze Zahl von 0 bis `CURRENT_SCHEMA_VERSION` ist, mit `schema_version_unsupported` ab. Der `??`-Operator liest auch `null` als `0`; kein SDK-Editor sendet `null`. Vergleichen Sie mit `undefined`, wenn die Engine `null` ablehnen soll.

Sobald jeder Editor 1.0 nutzt, lehnen Sie Batches ab, denen eines davon fehlt, wie es das [Beispiel-Backend](/de/backend/collaboration#einen-batch-anwenden) tut. Siehe [Operationen](/de/api/operations).

## Gespeicherte Templates {#stored-templates}

### `schemaVersion` {#schemaversion}

| 0.x | 1.0 |
|---|---|
| `TemplateContent` ohne Version | `TemplateContent.schemaVersion` ist erforderlich. Ergänzen Sie `schemaVersion: CURRENT_SCHEMA_VERSION` in von Hand gebauten Inhalten oder reichen Sie sie durch `migrateTemplate(content).content`. |
| `SavedBlock`, `SavedBlockInput` ohne Version | `schemaVersion` ist auf beiden erforderlich. Ein `SavedBlocksProvider` speichert es aus `create` und aus einem `update`-Patch, der es enthält, und gibt es unverändert aus `list` zurück; ein vor 1.0 gespeicherter Eintrag wird mit `schemaVersion: 0` zurückgegeben, nie mit `null`. Siehe [Gespeicherte Blöcke](/de/backend/saved-blocks#schema-version). |
| Das JSON-Schema des Templates hatte kein Versionsfeld | Es verlangt `schemaVersion`. Führen Sie `templatical migrate <file> --write` oder `migrateTemplate` über vor 1.0 gespeicherte Templates aus, wenn Sie gespeichertes JSON dagegen validieren. |

Ein vor 1.0 gespeichertes Template hat kein `schemaVersion` und wird als Version 0 gelesen. Jeder SDK-Einstiegspunkt, der Inhalte lädt, migriert es im Speicher, sodass es ohne Änderung auf der Festplatte weiter lädt, rendert und geprüft wird, und lehnt Inhalt, den ein neueres SDK geschrieben hat, mit `TemplateSchemaVersionError` (`schema_version_unsupported`) ab. `validateTemplate` prüft das Dokument so, wie es vorliegt, und meldet eine neuere Version als Problem `schema.schemaVersion`, statt eine Ausnahme zu werfen. `templatical validate` migriert ein älteres Dokument vor der Prüfung im Speicher, so wie der Editor es liest, und meldet die gespeicherte Version in `data.migratedFrom`, ob gültig oder nicht; eine neuere oder ungültige `schemaVersion` ist ein Strukturproblem. So gelesen wird nur ein Dokument mit einem `blocks`-Array, dessen Migration gelingt: Eines ohne das Array oder eines, das ein Migrationsschritt nicht lesen kann (etwa eine Tabellenzellen-ID, die kein String ist), wird so geprüft, wie es vorliegt, ohne `migratedFrom` und ohne Hinweis auf stderr. Ein Template, das der Editor beim Laden migriert, öffnet ohne ungespeicherte Änderungen (`isDirty()` ist `false`) und bleibt daher bis zum nächsten Speichern in seiner alten Version gespeichert, außer die Kollaboration sendet die Migration selbst (siehe [Reihenfolge des Updates](#upgrade-order)). Siehe [Template-Versionen](/de/api/template-versions).

### Rich-Text-Tabellenzellen {#rich-table-cells}

Der `content` einer Tabellenzelle ist Inline-HTML statt reinem Text, und `renderToMjml` maskiert ihn nicht mehr. Inhalt, den Sie von Hand schreiben, maskiert `&`, `<` und `>` im Zelltext (`a &amp; b`). Schema-Schritt 1 maskiert `&`, `<` und `>` in jeder Zelle eines Templates oder Saved Blocks, das ohne `schemaVersion` gespeichert wurde, sodass es denselben Text wie zuvor rendert. Spans mit `data-merge-tag` und `data-logic-merge-tag` behält er wie geschrieben, weil auch der 0.x-Renderer sie als Tags gelesen hat. Ein 0.x-Stack, der ein migriertes Template liest, zeigt diese Maskierung als Text an; deshalb beginnt die [Reihenfolge des Updates](#upgrade-order) mit einer Sicherung.

Die Übersetzung folgt dem: `TRANSLATABLE_HTML_FIELDS` führt `table: ["rows.*.cells.*.content"]`, sodass `localeStrings`, Übersetzen und `templatical strings` eine Zelle wie einen Absatz als `format: "html"` senden. Ein `TranslationProvider` übersetzt Zellen mit HTML-Verarbeitung, und Code, der einen Pfad mit `TRANSLATABLE_HTML_FIELDS[type].includes(path)` verglichen hat, vergleicht stattdessen Segment für Segment, weil `*` für eine Zeilen- oder Zell-ID steht.

In einer Tabellenzelle erreicht ein Merge-Tag- oder Logik-Tag-Wert, der `<` oder `>` enthält, das gerenderte HTML maskiert, wie in 0.x, sodass eine Template-Engine beim Versand `&lt;` und `&gt;` sieht: `{% if a < b %}` geht als `{% if a &lt; b %}` hinaus. Ein Wert ohne diese Zeichen geht unverändert hinaus, etwa <code v-pre>{{ email }}</code> oder <code v-pre>{{ x|default('y') }}</code>. Titel und Absätze schreiben jeden Wert unverändert.

### Umbenannte Blockfelder {#renamed-block-fields}

| 0.x | 1.0 |
|---|---|
| `SectionHero.verticalAlign: "middle"` (`HeroVerticalAlign` war `"top" \| "middle" \| "bottom"`) | `"center"`, passend zu `BackgroundPositionY`. Der Renderer schreibt weiterhin `vertical-align="middle"` an `mj-hero`. |
| `CountdownBlock.backgroundColor` | `CountdownBlock.digitBackgroundColor`, der Hintergrund, den das Countdown-Bild hinter die Ziffern zeichnet. `styles.backgroundColor` bleibt die eigene Zelle des Blocks. Ein Endpunkt für Countdown-Bilder, der die Felder des Blocks liest, liest den neuen Namen. |
| `WrapperBlock.borderRadius: number` | `BorderRadiusValue`: eine Zahl für alle Ecken wie bisher oder ein Radius pro Ecke (`{ topLeft, topRight, bottomRight, bottomLeft }`), wie ihn `SectionWrapper.borderRadius` annimmt. Eine gespeicherte Zahl behält ihre Bedeutung. |

Schema-Schritt 1 schreibt die ersten beiden in jedem Template und Saved Block um, das ohne `schemaVersion` gespeichert wurde, Sprachebenen eingeschlossen, und jeder SDK-Einstiegspunkt, der Inhalte lädt, führt ihn aus, sodass gespeicherte Templates dieselbe E-Mail rendern. Nur Code, der diese Felder selbst liest oder schreibt, ändert sich.

### Code, der Templates ohne das SDK liest {#code-that-reads-templates-without-the-sdk}

Die Migration läuft nur in SDK-Einstiegspunkten. Code, der gespeichertes Template-JSON selbst liest, sieht es so, wie es gespeichert ist: ein vor 1.0 gespeichertes Template in der 0.x-Form und eines, das 1.0-Code gespeichert hat, in der 1.0-Form. Dazu gehören ein Backend, das Templates rendert, indiziert oder auswertet, ein Countdown-Bild-Endpunkt, der die Felder des Blocks liest, Export- und Importskripte sowie andere Dienste oder Repositories, die denselben Speicher nutzen. Prüfen Sie ihn auf diese Schlüssel:

| Schlüssel | Vor 1.0 gespeichert | Von 1.0 gespeichert |
|---|---|---|
| `schemaVersion` | fehlt (gilt als 0) | `1` |
| `content` einer Tabellenzelle | reiner Text, mit Merge-Tag-Spans | Inline-HTML: `&`, `<` und `>` im Text sind maskiert, und Spans mit `data-merge-tag` und `data-logic-merge-tag` bleiben so, wie der 0.x-Renderer sie gelesen hat. |
| `hero.verticalAlign` einer Sektion | `"middle"` | `"center"` |
| Hintergrund hinter den Ziffern eines Countdowns | `backgroundColor` | `digitBackgroundColor` |
| `borderRadius` eines Wrappers | eine Zahl | eine Zahl oder `{ topLeft, topRight, bottomRight, bottomLeft }` |
| Farbfelder | wie geschrieben | wie geschrieben, bis das Feld bearbeitet wird, dann kanonisch: `#rrggbb` in Kleinbuchstaben, `rgba(r, g, b, a)` oder `transparent`; `""` heißt nicht gesetzt |

Lesen Sie entweder beide Formen, bis jedes gespeicherte Template in der aktuellen Version gespeichert ist, oder geben Sie das JSON vor dem Lesen durch `migrateTemplate(json).content` aus `@templatical/types`. Keine Migration schreibt Farben um; normalisieren Sie eine Farbe daher vor jedem Vergleich, unabhängig von der `schemaVersion` des Templates. Um gespeicherte Dateien einmal umzuschreiben, führen Sie `templatical migrate <file> --write` aus. Der [Agent Skill](#upgrading-with-the-agent-skill) durchsucht die Codebasis, in der er läuft, nach diesen Schlüsseln und fragt, welche anderen Dienste Ihre Templates lesen; Code außerhalb dieser Codebasis sieht er nicht.

### Farbvertrag {#colour-contract}

| 0.x | 1.0 |
|---|---|
| Farben wurden so gespeichert, wie sie geschrieben wurden | Deckende Farben sind `#rrggbb` in Kleinbuchstaben, teilweise Transparenz ist `rgba(r, g, b, a)`, und `transparent` ist ein eigener Wert. Vergleichen und speichern Sie die kanonische Form. |
| Ein nicht gesetztes Farbfeld enthielt, was geschrieben wurde | Core lässt eine nicht gesetzte optionale Farbe weg und speichert eine nicht gesetzte erforderliche als `""`. Behandeln Sie beides als nicht gesetzt; nutzen Sie `"transparent"`, um die Vererbung zu überschreiben. |

Kein Migrationsschritt schreibt gespeicherte Farben um: Der Editor schreibt die kanonische Form, wenn sich ein Feld ändert, und `structure.color-non-canonical` bietet die Korrektur an.

## Prüfen {#check-it}

- **Führen Sie Typecheck und Build** Ihrer App mit deren eigenen Skripten aus. Ein Typfehler, der ein Symbol von dieser Seite nennt, markiert einen noch offenen Ersatz.
- **Validieren Sie ein gespeichertes Template** mit der 1.0-CLI; Exit `0` heißt, es besteht, und ein Hinweis auf stderr meldet, wenn es in einer älteren `schemaVersion` gespeichert ist:
  ```bash
  npx -y @templatical/template-tools@1 validate emails/welcome.json
  ```
- **Schreiben Sie es in der aktuellen Version,** nur wenn etwas gespeichertes JSON ohne das SDK liest, nach einer Sicherung und erst wenn kein 0.x-Stack es mehr liest:
  ```bash
  npx -y @templatical/template-tools@1 migrate emails/welcome.json --write
  ```
- `npm ls --all | grep @templatical/` listet eine 1.x-Version für jedes Templatical-Paket.
