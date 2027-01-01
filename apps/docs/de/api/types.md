---
title: Typen-Referenz
description: Vollständige Referenz für @templatical/types — gemeinsame TypeScript-Typen, Block-Factories und Hilfsfunktionen.
---

# Typen-Referenz

`@templatical/types` stellt alle gemeinsamen TypeScript-Typen, Block-Factory-Funktionen und Hilfsfunktionen bereit. `@templatical/types/internal` dient Templaticals eigenen Paketen und ist nicht durch Semver abgedeckt.

::: code-group

```bash [npm]
npm install @templatical/types
```

```bash [pnpm]
pnpm add @templatical/types
```

```bash [yarn]
yarn add @templatical/types
```

```bash [bun]
bun add @templatical/types
```

:::

## Farben

Farbfelder verwenden `string`. Speichere deckende Farben als kleingeschriebenes sechsstelliges Hex (`#rrggbb`) und teilweise transparente Farben als `rgba(r, g, b, a)` mit ganzzahligen Kanälen und höchstens drei Nachkommastellen für Alpha. `"transparent"` überschreibt eine geerbte Farbe mit Transparenz. Eine nicht gesetzte optionale Farbe wird weggelassen; eine nicht gesetzte erforderliche Farbe wird als `""` gespeichert. Ein älterer gespeicherter Wert `""` wird ebenfalls als nicht gesetzt gelesen. Der Editor-Kern normalisiert bekannte Farbfelder bei `updateBlock` und `updateSettings`. Andere CSS-Farbschreibweisen wie `hsl()` und `currentColor` werden nicht normalisiert und können von Lint-Regeln nicht gelesen werden. Ein nicht lesbarer Wert wird unverändert gerendert.

`parseColor(input: unknown): ParsedColor` (ab 1.1) liest eine Farbe in die Schreibweise, die der Editor speichert. So lassen sich zwei Farben vergleichen, unabhängig von ihrer ursprünglichen Syntax. Die Funktion liest Hex, CSS `rgb()`/`rgba()` und benannte Farben und wirft nie einen Fehler.

| `kind` | Bedeutung |
|---|---|
| `"color"` | `value` ist die kanonische Schreibweise: `#rrggbb`, oder `rgba(r, g, b, a)` bei teilweiser Transparenz |
| `"transparent"` | `transparent` oder eine Farbe mit Alpha 0 |
| `"unset"` | `undefined`, `null`, ein leerer String, `inherit`, `initial`, `unset`, `revert` oder `none` |
| `"invalid"` | Alles andere, etwa `hsl()` oder `currentColor`; `value` ist die unveränderte Eingabe |

```ts
import { parseColor } from "@templatical/types";

parseColor("RGB(255, 0, 0)"); // { kind: "color", value: "#ff0000" }
parseColor("#F00"); // { kind: "color", value: "#ff0000" }
```

Prüfen Sie ein gespeichertes Template mit `npx -y @templatical/template-tools validate <file>` und finden Sie nicht lesbare oder nicht kanonische Farbwerte mit `lintStructure`.

## Schriften

Ein Schriftfeld enthält einen CSS-Wert für `font-family`. Diese Funktionen (ab 1.1) lesen und schreiben ihn, zum Beispiel um `customFonts[].fallback` aus einem gespeicherten Stack zu bilden.

| Funktion | Rückgabe |
|---|---|
| `parseFontFamilies(value: unknown): FontFamily[]` | Die Familien in ihrer Reihenfolge, oder `[]`, wenn der Wert keine Schrift setzt: Er ist leer oder ein CSS-weites Schlüsselwort, oder die Liste enthält einen leeren Eintrag, ein CSS-weites Schlüsselwort oder ein nicht geschlossenes Anführungszeichen |
| `formatFontFamilies(families: readonly FontFamily[]): string` | Der `font-family`-Wert, Familien mit Anführungszeichen in einfachen |
| `isGenericFontFamily(family: FontFamily): boolean` | `true` für ein generisches Schlüsselwort ohne Anführungszeichen wie `sans-serif` oder `system-ui` |

`FontFamily` ist `{ name: string; quoted: boolean }`. Anführungszeichen sind bei generischen Schlüsselwörtern wichtig: `serif` ohne Anführungszeichen ist die generische Familie, `'serif'` benennt eine Schrift. Der Parser ist kein Validator: Einen Namen ohne Anführungszeichen, der kein gültiges CSS ist, etwa `123`, gibt er trotzdem zurück. Backslash-Escapes löst er nur in Namen mit Anführungszeichen auf.

```ts
import {
  formatFontFamilies,
  isGenericFontFamily,
  parseFontFamilies,
} from "@templatical/types";

const families = parseFontFamilies('"Open Sans", Arial, sans-serif');
// [{ name: "Open Sans", quoted: true }, { name: "Arial", quoted: false }, { name: "sans-serif", quoted: false }]

formatFontFamilies(families.filter((family) => !isGenericFontFamily(family)));
// "'Open Sans', Arial"
```

## Template-Struktur

### TemplateContent

Der Root-Typ, der ein E-Mail-Template repräsentiert. `schemaVersion` ist die Version der gespeicherten Form; siehe [Template-Versionen](/de/api/template-versions).

```ts
interface TemplateContent {
  schemaVersion: number;
  blocks: Block[];
  settings: TemplateSettings;
}
```

### TemplateSettings

```ts
interface TemplateSettings {
  width: number;                  // Template-Breite in Pixeln (Standard: 600)
  backgroundColor: string;        // Hintergrundfarbe
  textColor: string;              // Standard-Textfarbe; Textblöcke erben sie (Standard #1a1a1a)
  linkColor?: string;             // Linkfarbe; Links erben die Textfarbe, wenn nicht gesetzt
  linkUnderline: boolean;         // Textlinks unterstreichen (Standard true)
  fontFamily: string;             // Standard-Schriftfamilie
  preheaderText?: string;         // E-Mail-Preheader-Text
  locale: string;                 // BCP-47-Inhaltssprache; <html lang> (Standard 'en')
  locales?: string[];             // Weitere Sprachversionen; locale ist der Standard
  l10n?: Record<string, SettingsLocaleLayer>; // Sprachebenen der Einstellungen
  direction?: ContentDirection;   // 'ltr' | 'rtl'; ungesetzt folgt der Inhaltssprache
}

type ContentDirection = 'ltr' | 'rtl';
```

### Block

Eine diskriminierte Union aller Blocktypen:

```ts
type Block =
  | TitleBlock
  | ParagraphBlock
  | ImageBlock
  | ButtonBlock
  | SectionBlock
  | DividerBlock
  | VideoBlock
  | SpacerBlock
  | SocialBlock
  | MenuBlock
  | TableBlock
  | HtmlBlock
  | CountdownBlock
  | CustomBlock
  | SlotBlock
  | WrapperBlock;
```

### BlockType

```ts
type BlockType =
  | 'title' | 'paragraph' | 'image' | 'button' | 'section'
  | 'divider' | 'video' | 'spacer' | 'social'
  | 'menu' | 'table' | 'html' | 'countdown' | 'custom'
  | 'slot' | 'wrapper';
```

## Lokalisierung {#localization}

Sprachversionen ergänzen optionale `BaseBlock.l10n`, `TemplateSettings.locales` und `TemplateSettings.l10n`. Die öffentlichen Deklarationen stammen aus `@templatical/types`; `definitions` ist standardmäßig `[]` zur Erkennung benutzerdefinierter Textfelder.

<<< @/snippets/localization-contract.ts

`readPath` löst Arrayelemente über ihre ID auf und liefert `undefined` für einen nicht auflösbaren Pfad. `writePath` klont den Wert, behandelt `null` als Löschen der Eigenschaft und liefert `false`, wenn das übergeordnete Objekt fehlt; an einem Block wird ein fehlendes Elternobjekt aus `IMPLIED_LOCALE_DEFAULTS` zuerst aus seinem Standardwert angelegt. `isSafePath` lehnt leere und Prototyp-Schlüsselsegmente ab. `isLocaleTag` akzeptiert eine Sprache aus 2–3 Buchstaben mit optionalen alphanumerischen Untertags aus 2–8 Zeichen. `defaultLocaleOf` liefert `settings.locale`, mit Fallback auf `en`.

`TRANSLATABLE_FIELDS` listet die Textpfadmuster jedes Blocktyps, wobei `*` eine Element-ID oder bei benutzerdefinierten Blöcken einen Feldschlüssel bezeichnet: `content` von Titel, Absatz und HTML, `alt` von Bild und Video, `text` von Buttons, Countdown-Beschriftungen und `expiredMessage`, `items.*.text` bei Menüs, `icons.*.alt` bei Social Icons (der Alternativtext eines eigenen Icons), `rows.*.cells.*.content` bei Tabellen und `fieldValues.*` bei benutzerdefinierten Blöcken. `SETTINGS_TRANSLATABLE_FIELDS` ist `["preheaderText"]`. `translatableFields(block, definitions)` setzt die Muster eines Blocks in konkrete Pfade um und behält nur benutzerdefinierte Felder, deren Definitionstyp `text` oder `textarea` ist. Ein Locale-`text`-Eintrag muss einen dieser Pfade nennen; jede andere Überschreibung gehört in `set`.

`IMPLIED_LOCALE_DEFAULTS` listet die Blockfelder, deren Fehlen wie ein ganzes Objekt gerendert wird: `visibility` → `{ desktop: true, mobile: true }`. Eine Ebene darf ein Blatt davon überschreiben, während die Basis das Feld weglässt. `withImpliedLocaleDefaults(target, base = target)` liefert eine Kopie eines Blocks, in der diese Felder dort ergänzt sind, wo `target` und `base` sie weglassen, zum Vergleichen und Auflösen von Ebenenpfaden; ohne Ergänzung oder wenn `target` kein Block ist, liefert sie die Eingabe unverändert. `pruneLocaleOrphans(block: Block): Block` entfernt rekursiv nicht mehr auflösbare Textpfade und Set-Pfade ohne auflösbares Elternobjekt; ein Elternobjekt aus `IMPLIED_LOCALE_DEFAULTS` ist immer auflösbar. `pruneSettingsLocaleOrphans(settings: TemplateSettings): TemplateSettings` wendet dieselbe Regel auf Einstellungen an. Beide sind rein und lassen leere Lokalisierungsfelder weg. `isStructuralLocalePath(block: Block, path: string, value?: unknown): boolean` erkennt Sektionsspalten, vollständige integrierte Listen und Element-IDs, die Locale-Overrides nicht ersetzen dürfen. Für die Prüfung eines vollständigen Elementersatzes den vorgesehenen `set`-Wert übergeben: Die ID muss unverändert bleiben, und eine Tabellenzeile muss ihre Zell-IDs in derselben Reihenfolge behalten. Custom-Overrides unter `fieldValues.*` sind ausgenommen.

`elementIdIssues(content: TemplateContent): { path: string; id: string }[]` meldet IDs von Menüeinträgen, Social-Icons, Tabellenzeilen und Tabellenzellen mit `.` oder `/` in Tiefensuche, einschließlich Abschnittsspalten und Layout-Wrappern. Der Helfer ist rein; Pfade verwenden Array-Indizes, etwa `blocks[2].items[0].id`. `validateTemplate` meldet jedes Problem als `<path>: Element id "<id>" must not contain "." or "/".`; `addBlock`, `updateBlock` und `setContent` lehnen jede solche ID in dem, was sie schreiben (dem neuen Block, dem aktualisierten Block, dem neuen Inhalt), mit `invalid_operation` und der `blockId` des zugehörigen Blocks ab, auch eine, die der Block schon hatte.

`sourceHash` ist FNV-1a 32-Bit über UTF-8-Bytes, als acht kleingeschriebene Hexadezimalziffern: `""` → `811c9dc5`, `"a"` → `e40c292c`, `"foobar"` → `bf9cf968`. `localizeBlock` projiziert einen Block ohne Rekursion oder Ausfiltern ausgeblendeter Blöcke. `resolveLocale(content, locale, options?: { missing?: "throw" | "default" })` projiziert ein vollständiges Template oder Layout einschließlich Wrapper-Kindern, entfernt ausgeblendete Blöcke rekursiv und entfernt Lokalisierungsfelder. Ohne `missing` oder mit `missing: "throw"` wirft eine unbekannte Version `unknown_locale`. Mit `missing: "default"` wird die Standardsprache des Dokuments projiziert und dessen Standard-`settings.locale` beibehalten. Bekannte Versionen bleiben unverändert. Beide Helfer sind rein.

`localeCoverage` liefert Feld-IDs (`<blockId>/<path>` oder `settings/<path>`) in Dokumentreihenfolge, Einstellungen zuletzt. Fehlende nichtleere Standardwerte stehen in `missing`, Text mit geändertem `sourceHash` in `stale`, aktueller Text in `translated`. Ausgeblendete Blöcke und ihre Nachfahren sind ausgeschlossen. Benutzerdefinierte Definitionen erkennen `text`- und `textarea`-Felder. Verwenden Sie die Abdeckung für eine Nichtstandardversion; sie projiziert oder validiert keine Locale.

`addLocale`, `removeLocale`, `setDefaultLocale`, `updateBlockLocale` und `updateSettingsLocale` erweitern `Operation`. `addLocale.position` ist standardmäßig das Ende; Entfernen kann mit `expect` die gesamte Ebene prüfen. Updates wenden `unset`, `text`, `set`, dann Block-`hidden` an und verwenden die verschachtelte Form `LocaleLayerExpect`. Siehe [Lokalisierte Templates](/de/guide/localized-templates) für Bearbeitung, Feldpfade, Fallback und die Upgrade-Regel.

`SetDefaultLocaleOperation.customTextFields?: Record<string, string[]>` enthält registrierte benutzerdefinierte `text`-/`textarea`-Pfade nach Block-ID. Erstellen Sie die Operation mit `createSetDefaultLocaleOperation(content: TemplateContent, locale: string, definitions?: readonly CustomBlockDefinition[]): SetDefaultLocaleOperation` (`definitions` ist standardmäßig `[]`) und senden Sie sie unverändert an andere Sitzungen. Siehe [Standardsprache](/de/api/operations#standardsprache) für Validierung und Verhalten ohne Definitionen.

## Übersetzung {#translation}

`TranslationProvider` ist der unabhängige Vertrag für `init({ translation })`. `TranslationRequest`, `TranslationField`, `TranslationResult`, `TranslationErrorCode` und `LocaleString` sowie reine Helfer und Aufrufgrenzen werden aus `@templatical/types` exportiert:

<<< @/snippets/translation-contract.ts

`TRANSLATION_MAX_FIELDS = 50` und `TRANSLATION_MAX_CHARS = 20_000` begrenzen jeden Aufruf. `TRANSLATABLE_HTML_FIELDS` ist `{ title: ["content"], paragraph: ["content"], table: ["rows.*.cells.*.content"] }`: Pfadmuster, in denen `*` für eine Element-ID steht; vergleichen Sie einen konkreten Pfad deshalb Segment für Segment statt mit `includes`. Jedes andere geeignete Feld ist `text`. HTML-Blöcke bleiben von Hand übersetzbar und werden von `localeStrings` ausgelassen.

`maskTags(text, syntax, format, options?: { doNotTranslate?: readonly string[] })` maskiert ganze Chips nur in HTML und rohe Value-/Logik-Tags in beiden Formaten. Text-Tokens sind `<x id="n"/>`, Attribut-Tokens `__xn__`; beide teilen IDs ab 1 pro Feld in Quellreihenfolge. `unmaskTags(text, tokens)` stellt ursprüngliche Bytes nur bei exakter ID-Multimenge wieder her, andernfalls folgt `null`.

Übergeben Sie dasselbe `doNotTranslate?: readonly string[]` an `maskTags`, `localeStrings` und `applyLocaleStrings`, um konfigurierte Begriffe in Text und HTML-Attributwerten zu schützen. Begriffe werden getrimmt, unter Beachtung der Groß- und Kleinschreibung als ganze Wörter erkannt (Unicode-Buchstaben, Zahlen und `_` sind Wortzeichen), längste zuerst und ohne Überlappung; Tags und Chips haben Vorrang. Begriffe teilen die ID-Folge der Tags; die exakte Prüfung stellt jedes Vorkommen Byte für Byte wieder her oder lehnt es als `tags_changed` ab. Standardmäßig gibt es keine Begriffe. Siehe [Übersetzungsmaskierung](/de/backend/translation#provider-vertrag) für Limits und Editor-Konfiguration.

`localeStrings` verlangt explizit `only: "gaps" | "all"`; der Editor verwendet standardmäßig Lücken. Leere Standardwerte, überdeckende `set`-Überschreibungen und ausgeblendete Blöcke werden ausgelassen. `blockId` beschränkt die Auswahl auf diesen Block. Vorhandene Übersetzungen werden mit Quell-IDs maskiert. Allein die Abdeckung bestimmt Lücken (fehlend und veraltet) oder alle Felder (auch aktuelle). Lassen sich gespeicherte Tags oder geschützte Begriffe nicht mit den Tokens der aktuellen Quelle maskieren, enthält das Feld weiterhin den maskierten aktuellen Standard und `sourceHash`, jedoch kein `text`; die Übersetzung beginnt bei diesem aktuellen Standard. `sourceHash` stammt vom unmaskierten Standardwert zum Extraktionszeitpunkt. Außerdem liefert die Funktion `targets`: die gespeicherte Übersetzung jedes Strings zum Extraktionszeitpunkt (`{ value, sourceHash }` oder `null`, wenn es keine gab), nach `id`. `targets` ist reines JSON und übersteht so einen Rundlauf zusammen mit den Strings.

`applyLocaleStrings` liefert Operationen, ohne sie anzuwenden: eine `updateBlockLocale` pro Block und höchstens eine `updateSettingsLocale`. Jede Übersetzung erhält den übergebenen Extraktionshash, keinen beim Anwenden neu berechneten Hash; ein veralteter Eintrag aus `localeStrings`, dessen `text` die gespeicherte Übersetzung ist, wird daher aktuell, wenn er unverändert angewendet wird. Überlappende `set`-Überschreibungen werden mit dem flachsten Pfad zuerst projiziert; tiefere Pfade haben Vorrang. Übergeben Sie die `targets` der Extraktion als Option, wird ein Feld, dessen gespeicherte Übersetzung sich seit der Extraktion geändert hat (eine Bearbeitung von Hand, während der Provider arbeitete), als `target_changed` abgelehnt statt überschrieben; jede Operation trägt zudem eine `expect.text`-Vorbedingung auf die Werte, die sie ersetzt. Ohne `targets` findet kein Vergleich mit dem Extraktionszeitpunkt statt. Ablehnungsgründe sind `tags_changed`, `unknown_field`, `not_translatable` und `target_changed`. Die Helfer bereinigen HTML nicht. Siehe [JSON-Rundlauf](/de/guide/localized-templates#translating) und [Provider-Vertrag](/de/backend/translation).

## HTML-URL-Richtlinie

`SAFE_LINK_SCHEMES` enthält die vom Editor akzeptierten Schemata. `DANGEROUS_SCRIPT_SCHEMES` enthält die vom Link-Linter gemeldeten Schemata für Skripte oder beliebige Nutzdaten. `normalizeUrlForSchemeCheck(value: string): string` entfernt Tab, LF und CR, führende Zeichen U+0000–U+0020 und nachgestellte Leerraumzeichen. `extractUrlScheme(value: string): string | null` liefert das normalisierte Schema in Kleinbuchstaben oder `null` für relative URLs und Fragmente. `DATA_IMAGE_SRC_PATTERN` erkennt die in `src` akzeptierten Bilddaten-MIME-Typen. `isSafeHtmlUrl(value: string, attribute: string): boolean` wendet diese gemeinsame URL-Wertrichtlinie an.

`isSafeUrlAttribute(name: string, value: string): boolean` wendet `isSafeHtmlUrl` auf `HTML_URL_ATTRIBUTES` an, die gemeinsame Menge des Sanitizer-Hooks im Editor: `href`, `xlink:href`, `background`, `poster` und `src`. Übergeben Sie den Wert mit dekodierten Zeichenreferenzen, so wie ein Browser ihn liest; Attributnamen werden ohne Beachtung der Groß- und Kleinschreibung verglichen. Nach der Normalisierung akzeptieren diese Attribute einen leeren Wert, eine URL ohne Schema, ein `#`-Fragment oder die Schemata `http`, `https`, `mailto`, `tel`, `ftp`, `ftps`, `sms`, `xmpp` und `cid`. Nur `src` akzeptiert zusätzlich eine `data:image/`-URL vom Typ `png`, `jpeg`, `jpg`, `gif`, `webp` oder `svg+xml`, gefolgt von `;`. Andere Schemata ergeben `false`. Die gemeinsame Menge `HTML_FORBIDDEN_ATTRIBUTES` aus der Sanitizer-Konfiguration (`srcdoc`, `ping`, `formaction` und `action`) ergibt immer `false`, auch bei leeren Werten oder HTTPS-Werten. Andere Attribute ergeben `true`. Der DOMPurify-Sanitizer des Editors und `template-tools strings import` verwenden diese gemeinsame Richtlinie; der Helfer validiert keine Tags, `on*`-Handler oder weiteren DOMPurify-Regeln. Diese prüfen Aufrufer getrennt.

## Basistypen

### BaseBlock

Alle Blöcke erweitern dieses Interface.

```ts
interface BaseBlock {
  id: string;
  type: string;
  styles: BlockStyles;
  visibility?: BlockVisibility;
  displayCondition?: DisplayCondition;
  l10n?: Record<string, BlockLocaleLayer>;
}
```

### BlockStyles

```ts
interface BlockStyles {
  padding: SpacingValue;
  backgroundColor?: string;
}
```

### SpacingValue

```ts
interface SpacingValue {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
```

### BorderValue

Ein Rahmen pro Seite, wie `SpacingValue`: Jede Seite hat eigene Breite, eigenen Stil und eigene Farbe; Breite `0` lässt die Seite weg. Sektionen, Bilder und Schaltflächen unterstützen ihn.

```ts
interface BorderSideValue {
  width: number;   // px; 0 = Seite nicht gezeichnet
  style: 'solid' | 'dashed' | 'dotted';
  color: string;
}

interface BorderValue {
  top: BorderSideValue;
  right: BorderSideValue;
  bottom: BorderSideValue;
  left: BorderSideValue;
}
```

### BorderRadiusValue

Ein Eckenradius in px: eine Zahl für alle Ecken oder einer pro Ecke. Sektionen, Sektions-Wrapper, Bilder und Schaltflächen unterstützen ihn.

```ts
type BorderRadiusValue =
  | number
  | { topLeft: number; topRight: number; bottomRight: number; bottomLeft: number };
```

### BlockVisibility

Steuert, auf welchen Viewports ein Block sichtbar ist.

```ts
interface BlockVisibility {
  desktop: boolean;
  mobile: boolean;
}
```

## Blocktypen

Detaillierte Beschreibungen der einzelnen Blocktypen finden Sie im [Blocks-Leitfaden](/de/guide/blocks).

### TitleBlock

```ts
interface TitleBlock extends BaseBlock {
  type: 'title';
  content: string;
  level: HeadingLevel;
  color?: string;
  textAlign: 'left' | 'center' | 'right';
  fontFamily?: string;
}

type HeadingLevel = 1 | 2 | 3 | 4;
```

### ParagraphBlock

```ts
interface ParagraphBlock extends BaseBlock {
  type: 'paragraph';
  content: string;
  paragraphSpacing?: number;
}
```

### ImageBlock

```ts
interface ImageBlock extends BaseBlock {
  type: 'image';
  src: string;
  alt: string;
  width: number | 'full';
  /** Ohne Angabe wird die Höhe aus der Breite abgeleitet, das Seitenverhältnis bleibt erhalten. */
  height?: number;
  /** Die eigene Größe der Bilddatei, für die Seitenverhältnis-Sperre. Wird nie gerendert. */
  naturalWidth?: number;
  naturalHeight?: number;
  align: 'left' | 'center' | 'right';
  /** Eckenradius in px. Ohne Angabe oder 0 bleiben die Ecken eckig. */
  borderRadius?: BorderRadiusValue;
  /** Ohne Angabe = kein Rahmen. */
  border?: BorderValue;
  linkUrl?: string;
  linkOpenInNewTab?: boolean;
  placeholderUrl?: string;
  decorative?: boolean;
  /**
   * Volle Breite auf dem Smartphone. Ohne Angabe nur dann fluid, wenn das Bild
   * seine Spalte auf dem Desktop füllt. `true` setzt immer MJML
   * `fluid-on-mobile`; `false` nie. Video-Thumbnails haben kein Gegenstück.
   */
  fluidOnMobile?: boolean;
}
```

### ButtonBlock

```ts
interface ButtonBlock extends BaseBlock {
  type: 'button';
  text: string;
  url: string;
  backgroundColor: string;
  textColor: string;
  borderRadius: BorderRadiusValue;
  /** Outline-Schaltfläche: backgroundColor 'transparent' (das Schlüsselwort) plus eine textColor. Ein leerer Hintergrund wird als dieses Schlüsselwort exportiert. */
  border?: BorderValue;
  fontSize: number;
  /** Zeilenhöhe der Beschriftung als Vielfaches von `fontSize`. Weggelassen gilt `BUTTON_LINE_HEIGHT` (1,2), sodass ein gespeicherter Button wie bisher rendert. Sie gilt für jede Zeile einer umbrochenen Beschriftung. Ein Wert, der keine endliche Zahl über 0 ist, wird ignoriert und rendert wie weggelassen. */
  lineHeight?: number;
  buttonPadding: SpacingValue;
  fontFamily?: string;
  /** Schriftstärke der Beschriftung. `'regular'` ist 400, `'medium'` ist 500 und `'bold'` ist 700. Weggelassen wird fett gerendert, so wie eine Schaltfläche ohne Stärke. */
  fontWeight?: 'regular' | 'medium' | 'bold';
  openInNewTab?: boolean;
  /** Weggelassen passt sich die Schaltfläche der Beschriftung an. Eine Zahl ist px. `'full'` füllt die Spalte. Ein Prozentwert ist ein Anteil der Inhaltsbox der Spalte (die Spalte abzüglich des seitlichen Paddings der Schaltfläche). MJML rendert ihn nativ, daher schrumpft die Schaltfläche auf dem Smartphone mit ihrer Spalte. */
  width?: number | 'full' | PercentWidth;
  /** Platzierung in der Spalte. Ohne sichtbare Wirkung, wenn `width` auf `'full'` steht. Eine Prozentbreite nutzt weiterhin `align`. */
  align: 'left' | 'center' | 'right';
}

/** Die Zeilenhöhe der Beschriftung zum Zeichnen und Rendern. Ein gespeicherter Wert, der keine endliche Zahl über 0 ist, ist `BUTTON_LINE_HEIGHT` (1,2). */
function buttonLineHeight(block: Pick<ButtonBlock, 'lineHeight'>): number;
```

### SectionBlock

Container für mehrspaltige Layouts.

```ts
interface SectionBlock extends BaseBlock {
  type: 'section';
  columns: ColumnLayout;
  children: Block[][];
  stackOnMobile?: boolean;
  borderRadius?: BorderRadiusValue;
  border?: BorderValue;
  backgroundImage?: BackgroundImage;
  hero?: SectionHero;
  /** Anteil jeder Spalte an der Sektion in Prozent, eine Zahl pro Spalte von `columns`. Die Werte werden so skaliert, dass sie 100 ergeben, also bedeutet `[1, 1, 2]` 25 / 25 / 50. Überschreibt die Aufteilung des Presets; `columns` setzt weiter die Spaltenzahl. Wird ignoriert, wenn die Länge von dieser Zahl abweicht oder ein Wert keine endliche Zahl über 0 ist: die Aufteilung des Presets wird dargestellt, und `structure.column-widths-ignored` nennt den Grund. Fehlt das Feld, gilt die Aufteilung des Presets. */
  columnWidths?: number[];
  wrapper?: SectionWrapper;
}

interface SectionWrapper {
  backgroundColor?: string;
  padding?: SpacingValue;
  borderRadius?: BorderRadiusValue; // gilt nicht, solange fullWidth an ist; der gespeicherte Wert bleibt
  backgroundImage?: BackgroundImage;
  fullWidth?: boolean; // true: das Band reicht über das Fenster des Empfängers; die Sektion bleibt bei settings.width
}

type ColumnLayout = '1' | '2' | '3' | '4' | '2-1' | '1-2' | '3-1' | '1-3' | '1-2-1';

interface BackgroundImage {
  url: string;
  size: 'cover' | 'contain' | 'auto';
  position: {
    x: 'left' | 'center' | 'right';
    y: 'top' | 'center' | 'bottom';
  };
  repeat: boolean; // false: painted once
  naturalWidth?: number;   // the image file's own size in px; a hero's 'image' height keeps this shape
  naturalHeight?: number;
}

interface SectionHero {
  height: 'image' | number; // 'image': as tall as the image across the desktop box; a number: fixed px, padding included
  verticalAlign: 'top' | 'center' | 'bottom';
}
```

### DividerBlock

```ts
/** "0%" bis "100%" */
type PercentWidth = `${number}%`;

/** Die Zahl, wenn `value` ein PercentWidth-String über 0 und höchstens 100 ist. Sonst null. */
function parsePercentWidth(value: unknown): number | null;

/** Zwei Dezimalstellen. `0.145` ist `0.15` und `1.005` ist `1.01`. */
function roundHundredths(value: number): number;

/** Preset-Anteile der Spalten in Prozent. `"3"` ist `[33.33, 33.33, 33.34]`, `"1-2"` ist `[33.33, 66.67]`, `"2-1"` ist `[66.67, 33.33]`. */
const COLUMN_LAYOUT_PERCENTS: Readonly<Record<ColumnLayout, readonly number[]>>;

/** `"count"`, wenn `columnWidths.length` von der Spaltenzahl des Layouts abweicht, `"value"`, wenn ein Anteil keine endliche Zahl über 0 ist, `null`, wenn `columnWidths` fehlt oder verwendbar ist. */
function columnWidthsIssue(
  section: Pick<SectionBlock, 'columns' | 'columnWidths'>,
): 'count' | 'value' | null;

/** Die Preset-Zeile, wenn es keine verwendbare Überschreibung gibt. Sonst die Anteile auf 100 in Hundertsteln skaliert: jede Spalte ist mindestens 0.01, übrige Hundertstel gehen an die größten Nachkommareste, und bei Gleichstand erhält die frühere Spalte das Hundertstel. Ein unbekanntes Layout ist `[100]`. */
function sectionColumnPercents(
  section: Pick<SectionBlock, 'columns' | 'columnWidths'>,
): number[];

interface DividerBlock extends BaseBlock {
  type: 'divider';
  lineStyle: 'solid' | 'dashed' | 'dotted';
  color: string;
  thickness: number;
  width: number | 'full' | PercentWidth;
}
```

### VideoBlock

Wird als verlinktes Thumbnail-Bild gerendert -- E-Mail-Clients unterstützen keine eingebettete Wiedergabe.

```ts
interface VideoBlock extends BaseBlock {
  type: 'video';
  url: string;
  openInNewTab?: boolean;
  thumbnailUrl: string;   // Wird aus einer YouTube-/Vimeo-URL abgeleitet, wenn leer
  alt: string;
  width: number | 'full';
  /** Ohne Angabe wird die Höhe aus der Breite abgeleitet, das Seitenverhältnis bleibt erhalten. */
  height?: number;
  align: 'left' | 'center' | 'right';
  placeholderUrl?: string;
}

interface VideoUrlInfo {
  platform: 'youtube' | 'vimeo' | 'unknown';
  videoId: string | null;
  thumbnailUrl: string | null;
}

/** Plattform, ID und öffentliches Thumbnail einer YouTube-URL (`youtube.com`, `youtu.be`, `youtube-nocookie.com`) oder Vimeo-URL (`vimeo.com`), Subdomains eingeschlossen. Hosts werden ohne Beachtung der Groß-/Kleinschreibung erkannt; ein ähnlich aussehender Host wie `notyoutube.com` ergibt `unknown`. */
function parseVideoUrl(url: string | null | undefined): VideoUrlInfo;

/** Das Bild, das die E-Mail zeichnet: `customThumbnail`, wenn gesetzt, sonst das Plattform-Thumbnail von `url`. Bei `null` lässt der Renderer das Video weg. */
function getVideoThumbnail(
  url: string | null | undefined,
  customThumbnail?: string | null,
): string | null;
```

### SpacerBlock

```ts
interface SpacerBlock extends BaseBlock {
  type: 'spacer';
  height: number;
}
```

### SocialBlock

```ts
interface SocialBlock extends BaseBlock {
  type: 'social';
  icons: SocialIcon[];
  iconStyle: SocialIconStyle;
  iconTone?: SocialIconTone; // ohne Angabe: 'brand'
  iconSize: SocialIconSize;
  spacing: number;
  align: 'left' | 'center' | 'right';
}

type SocialIcon = BuiltInSocialIcon | CustomSocialIcon;

interface BuiltInSocialIcon {
  id: string;
  platform: BuiltInSocialPlatform;
  url: string;
}

// Aus einem eigenen Bild, so breit wie die Icon-Größe, in seinen
// Proportionen. iconStyle und iconTone gelten dafür nicht.
interface CustomSocialIcon {
  id: string;
  platform: 'custom';
  url: string;
  imageUrl: string;
  alt?: string;
}

type SocialPlatform =
  | 'facebook' | 'twitter' | 'instagram' | 'linkedin' | 'xing'
  | 'youtube' | 'tiktok' | 'pinterest' | 'email'
  | 'whatsapp' | 'telegram' | 'discord' | 'snapchat'
  | 'reddit' | 'github' | 'dribbble' | 'behance'
  | 'website' | 'custom';

type BuiltInSocialPlatform = Exclude<SocialPlatform, 'custom'>;


type SocialIconStyle =
  | 'solid' | 'outlined' | 'rounded' | 'square' | 'circle' | 'plain';
type SocialIconTone = 'brand' | 'dark' | 'light';
type SocialIconSize = 'small' | 'medium' | 'large';
```

### MenuBlock

```ts
interface MenuBlock extends BaseBlock {
  type: 'menu';
  items: MenuItem[];
  fontSize: number;
  fontFamily?: string;
  color: string;
  linkColor?: string;
  textAlign: 'left' | 'center' | 'right';
  separator: string;
  separatorColor: string;
  spacing: number;
}

interface MenuItem {
  id: string;
  text: string;
  url: string;
  openInNewTab: boolean;
  bold: boolean;
  underline: boolean;
  color?: string;
}
```

### TableBlock

```ts
interface TableBlock extends BaseBlock {
  type: 'table';
  rows: TableRow[];
  hasHeaderRow: boolean;
  headerBackgroundColor?: string;
  borderColor: string;
  borderWidth: number;
  cellPadding: number;
  fontSize: number;
  fontFamily?: string;
  color: string;
  textAlign: 'left' | 'center' | 'right';
}

interface TableRow {
  id: string;
  cells: TableCell[];
}

interface TableCell {
  id: string;
  content: string;
}
```

### HtmlBlock

```ts
interface HtmlBlock extends BaseBlock {
  type: 'html';
  content: string;          // Rohes HTML
}
```

### CountdownBlock

Im Editor wird der Block als `<mj-image>` gerendert, dessen `src` die URL aus `init({ countdown: { imageUrl } })` ist; das SDK liefert keinen GIF-Server mit. Ein Headless-Aufruf von `renderToMjml` braucht `blockRenderers.countdown` (mit `renderCountdownImage`); ohne diesen Renderer oder bei leerer URL gibt `@templatical/renderer` einen `templatical:unrenderable-block`-Marker aus. Siehe [Countdown](/de/guide/countdown) und [Blöcke ohne Renderer](/de/backend/render#blocke-ohne-renderer).

```ts
interface CountdownBlock extends BaseBlock {
  type: 'countdown';
  targetDate: string;       // Lokales Datum/Uhrzeit, 'YYYY-MM-DDTHH:mm'
  timezone: string;         // IANA-Name, in dem das Ziel gelesen wird, z. B. 'Europe/Berlin'
  showDays: boolean;
  showHours: boolean;
  showMinutes: boolean;
  showSeconds: boolean;
  separator: ':' | '-' | ' ';
  digitFontSize: number;
  digitColor: string;
  labelColor: string;
  labelFontSize: number;
  digitBackgroundColor: string; // hinter den Ziffern; styles.backgroundColor ist die Zelle des Blocks
  fontFamily?: string;
  labelDays: string;
  labelHours: string;
  labelMinutes: string;
  labelSeconds: string;
  expiredMessage: string;
  expiredImageUrl: string;  // Wird nach Ablauf statt des Timers angezeigt
  hideOnExpiry: boolean;
}
```

### CustomBlock

```ts
interface CustomBlock extends BaseBlock {
  type: 'custom';
  customType: string;
  fieldValues: Record<string, unknown>;
  renderedHtml?: string;
  renderedStylesheet?: string;
  dataSourceFetched?: boolean;
}

interface SlotBlock extends BaseBlock {
  type: 'slot';
}

interface WrapperBlock extends BaseBlock {
  type: 'wrapper';
  children: Block[];
  borderRadius?: BorderRadiusValue; // gilt nicht, solange fullWidth an ist; der gespeicherte Wert bleibt
  backgroundImage?: BackgroundImage;
  fullWidth?: boolean; // true: das Band reicht über das Fenster des Empfängers; die Kinder bleiben bei settings.width
}
```

`slot` und `wrapper` sind Layout-Markierungen. Der Skill gibt sie nie aus. Siehe [Layout](/de/guide/layout).

## Konfigurationstypen

### MergeTag

```ts
interface MergeTag {
  label: string;
  value: string;
  group?: string;        // nur Picker: Gruppierungslabel
  description?: string;  // nur Picker: Hilfetext
  sample?: string;       // nur Vorschau: Beispielwert; nie im MJML
}

interface MergeTagRequestContext {
  reason: 'insert' | 'edit';
  current?: MergeTag;    // beim Bearbeiten, wenn das Token zu tags passt
}
```

### MergeTagsConfig

```ts
interface MergeTagsConfig {
  syntax?: SyntaxPresetName | SyntaxPreset;
  tags?: MergeTag[];
  onRequest?: (context?: MergeTagRequestContext) => Promise<MergeTag | null>;
  showRawValue?: boolean;   // Roh-Token im Tooltip anzeigen (Standard true)
  autocomplete?: boolean;   // tippbasiertes Autocomplete (Standard true)
}

type SyntaxPresetName = 'liquid' | 'handlebars' | 'mailchimp' | 'ampscript';
```

### DisplayCondition

```ts
interface DisplayCondition {
  label: string;
  before: string;
  after: string;
  group?: string;
  description?: string;
  data?: unknown; // opaker Host-Zustand; muss JSON.stringify überstehen
}
```

### DisplayConditionRequestContext

```ts
interface DisplayConditionRequestContext {
  current?: DisplayCondition; // Kopie der Bedingung des Blocks, falls gesetzt
  block: Block;               // Kopie des Blocks
}
```

### DisplayConditionsConfig

```ts
interface DisplayConditionsConfig {
  conditions?: DisplayCondition[];
  allowCustom?: boolean;
  onRequest?: (
    context: DisplayConditionRequestContext,
  ) => Promise<DisplayCondition | null>;
}
```

### CustomBlockDefinition

```ts
interface CustomBlockDefinition {
  type: string;
  name: string;
  icon?: string;
  description?: string;
  fields: CustomBlockField[];
  template: string;                       // Liquid-Template
  dataSource?: DataSourceConfig;
  defaultStyles?: Partial<BlockStyles>;   // Stile für neue Instanzen
  stylesheet?: string;                    // CSS, einmal in mj-head emittiert
}
```

Details zu den Feldtypen finden Sie unter [Benutzerdefinierte Blöcke](/de/guide/custom-blocks).

### ThemeOverrides

```ts
interface ThemeOverrides {
  baseSize?: string;
  bg?: string;
  bgElevated?: string;
  bgHover?: string;
  bgActive?: string;
  border?: string;
  borderSubtle?: string;
  text?: string;
  textMuted?: string;
  textDim?: string;
  primary?: string;
  primaryHover?: string;
  primarySubtle?: string;
  onPrimary?: string;
  secondary?: string;
  secondaryHover?: string;
  secondarySubtle?: string;
  success?: string;
  successSubtle?: string;
  warning?: string;
  warningSubtle?: string;
  danger?: string;
  dangerSubtle?: string;
  canvasBg?: string;
  radius?: string;
  radiusSm?: string;
  radiusLg?: string;
  fontFamily?: string;
  shadowSm?: string;
  shadow?: string;
  shadowMd?: string;
  shadowLg?: string;
  shadowXl?: string;
  overlay?: string;
  ring?: string;
  transition?: string;
  panelTransition?: string;
  dark?: Omit<ThemeOverrides, 'dark'>;
}
```

### FontsConfig

```ts
interface FontsConfig {
  defaultFallback?: string;
  defaultFont?: string;
  customFonts?: CustomFont[];
  builtIns?: boolean | string[];  // true/weggelassen: alle sieben; false: keine; string[]: Allowlist — siehe /de/guide/fonts
}

interface CustomFont {
  name: string;
  url: string;
  fallback?: string;
}
```

### ViewportSize

```ts
type ViewportSize = 'desktop' | 'mobile';
```

## Factory-Funktionen

Die folgenden Block-Factory-Funktionen akzeptieren ein optionales Partial-Override-Objekt und geben einen vollständigen Block mit generierter ID zurück. `createCustomBlockLiquid(liquidjs)` wird ebenfalls für das Headless-Rendering benutzerdefinierter Blöcke exportiert; der [Leitfaden für benutzerdefinierte Blöcke](/de/guide/custom-blocks) beschreibt den Vertrag und den optionalen liquidjs-Peer.

Die öffentliche Modulstruktur der Factory hat keine Deklarationsabhängigkeit von `liquidjs`. Mit dem tatsächlichen Modul bleibt dessen `Liquid`-Instanztyp erhalten:

```ts
export interface CustomBlockLiquidModule {
  Liquid: new (...args: any[]) => any;
}

export declare function createCustomBlockLiquid<M extends CustomBlockLiquidModule>(module: M): InstanceType<M['Liquid']>;
export declare const CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT: 10000000;
export declare const CUSTOM_BLOCK_LIQUID_RENDER_LIMIT: 2000;
```

`CUSTOM_BLOCK_LIQUID_MEMORY_LIMIT` zählt Liquid-Allokationen pro Rendering, etwa Range-Elemente und die Strings und Arrays, die Filter erzeugen. Literales HTML im Template wird nicht angerechnet, das Limit begrenzt also nicht die gesamte Ausgabegröße. `CUSTOM_BLOCK_LIQUID_RENDER_LIMIT` ist eine Frist von 2000 ms, die liquidjs vor jedem Template-Schritt prüft; ein einzelner langsamer Filter kann sie daher ohne Fehler überschreiten. Bei Überschreitung wird das Rendering mit einem Liquid-Limitfehler abgelehnt. Diese Optionen gelten auch für die Custom-Block-Engine in Editor, Renderer und template-tools; das Rendern von Vorschau-Rezepten verwendet dieselben Grenzen.

```ts
import {
  createTitleBlock,
  createParagraphBlock,
  createImageBlock,
  createButtonBlock,
  createSectionBlock,
  createBackgroundImage,
  createDividerBlock,
  createVideoBlock,
  createSpacerBlock,
  createSocialBlock,
  createMenuBlock,
  createTableBlock,
  createHtmlBlock,
  createCountdownBlock,
  createCustomBlock,
  createBlock,
  cloneBlock,
  createDefaultTemplateContent,
  generateId,
} from '@templatical/types';

// Countdown-GIFs brauchen einen serverseitigen GIF-Dienst, den das SDK nicht mitliefert. Der Renderer gibt einen Platzhalter aus, sofern `blockRenderers.countdown` kein Bild liefert.

// Mit Standardwerten erstellen
const paragraph = createParagraphBlock();

// Mit Überschreibungen erstellen
const heading = createTitleBlock({
  content: '<h1>Hello</h1>',
  level: 1,
});

// Beliebigen Block per Typ-String erstellen
const block = createBlock('button');

// Ein Hintergrundbild einer Sektion aus seiner URL: zentriert, cover, nicht gekachelt
const section = createSectionBlock({
  backgroundImage: createBackgroundImage('https://cdn.example.com/hero.jpg'),
});

// Deep Clone mit neuen IDs, auch für verschachtelte Zeilen, Einträge und Icons
const copy = cloneBlock(existingBlock);

// Leeres Template
const template = createDefaultTemplateContent();

// Eine UUID generieren
const id = generateId();
```

## Type Guards

```ts
import {
  isTitle, isParagraph, isImage, isButton, isSection,
  isDivider, isVideo, isSpacer, isSocial,
  isMenu, isTable, isHtml, isCountdown, isCustom,
} from '@templatical/types';

if (isTitle(block)) {
  console.log(block.level); // TypeScript weiß, dass dies ein TitleBlock ist
}
```

## EventEmitter

Ein typisierter Event-Emitter für Subscription-Muster.

```ts
import { EventEmitter } from '@templatical/types';

type Events = {
  change: TemplateContent;
  select: string | null;
};

const emitter = new EventEmitter<Events>();

const unsubscribe = emitter.on('change', (content) => {
  console.log('Changed:', content);
});

emitter.emit('change', templateContent);
unsubscribe(); // Listener entfernen
```

### Methoden

| Methode | Beschreibung |
|--------|-------------|
| `on(event, handler)` | Abonnieren. Gibt eine Unsubscribe-Funktion zurück |
| `off(event, handler)` | Einen bestimmten Handler abbestellen |
| `emit(event, data)` | Ein Ereignis auslösen |
| `removeAllListeners(event?)` | Alle Listener entfernen, optional für ein bestimmtes Ereignis |
| `listenerCount(event)` | Anzahl der Listener für ein Ereignis |

## Speicherverträge

`Template`, `TemplatePatch`, `SavedBlockInput`, `CommentsProvider`, `MediaProvider` und die übrigen BYO-Speicherformen stehen unter [Backend anbinden](/de/backend/). Diese Seite ist das Blockmodell und die Editor-Config.

## Operationen und Zusammenarbeit

`Operation`, einschließlich der Locale-Operationen, `BlockParent`, `OperationErrorCode`, `OperationError`, `applyOperations`, `applyOperationsInPlace` und `getColumnCount` beschreibt die [Operations-Referenz](/de/api/operations). `OperationError` erweitert `SdkError`, daher fängt `error instanceof SdkError` auch Ablehnungen der Engine. Der Collaboration-Vertrag — `CollaborationProvider`, `CollaborationHandlers`, `OperationBatch`, `RevisionedBatch`, `BatchOrigin`, `CollaborationActor`, `CollaborationMember`, `BlockLock`, `BlockLockHolder`, `CollaborationConflict` und `CollaborationRemoteChange` — steht unter [Zusammenarbeit](/de/backend/collaboration). `Template` trägt `revision` und `locks` für einen Speicher, der zusammenarbeitet.

## KI

`AiProvider`, `AiConversationProvider`, die KI-Anfragen, Handler, Ergebnisse, `AiChatMessage` und `AiMergeTags` bilden den MIT-Provider-Vertrag in `@templatical/types`. [KI](/de/backend/ai#der-vertrag) beschreibt den Vertrag; die [KI-API-Referenz](/de/api/ai-kit) beschreibt HTTP-Client, Server-Kit und Protokoll.

## Import-Berichte

`ConversionStatus`, `ImportReportEntry`, `ImportReport` und `ImportResult` leben in `@templatical/types`. Jedes `@templatical/import-*`-Paket re-exportiert sie.

| Typ | Form |
| --- | --- |
| `ConversionStatus` | `"converted" \| "approximated" \| "html-fallback" \| "skipped"` |
| `ImportReportEntry` | `{ sourceType: string; blockType: string \| null; status: ConversionStatus; note?: string }` |
| `ImportReport` | `{ entries: ImportReportEntry[]; warnings: string[]; summary: { total: number; converted: number; approximated: number; htmlFallback: number; skipped: number } }` |
| `ImportResult` | `{ content: TemplateContent; report: ImportReport; customFonts: CustomFont[] }` |

`sourceType` ist das Quellmodul, der Inhaltstyp oder das Tag. `blockType` ist der erzeugte Block, oder `null`, wenn der Eintrag übersprungen wurde. `customFonts` ist erforderlich. Es ist `[]`, wenn die Quelle keine Webfonts nennt. `convertBeeFreeTemplate` und `convertUnlayerTemplate` akzeptieren ein JSON-Objekt oder JSON-Text. Text, der kein JSON ist, wirft `SdkError` mit dem Code `invalid_source`.

## SDK-Fehler

`new SdkError(message: string, options?: SdkErrorOptions)` ist aus `@templatical/types` und als Wert aus `@templatical/editor` verfügbar. `SdkErrorOptions` ist `{ code?: SdkErrorCode; statusCode?: number; details?: Readonly<Record<string, unknown>>; cause?: unknown }`. `code`, `statusCode` und nicht leere `details` sind öffentliche Felder; `cause` steht in `error.cause`. Leere `details` entfallen. `SdkErrorCode` akzeptiert auch Provider-eigene Strings.

`isNotFound`, `isUnauthorized` und `isServerError` wurden entfernt. Vergleichen Sie stattdessen `error.statusCode === 404`, `error.statusCode === 401` beziehungsweise `(error.statusCode ?? 0) >= 500`. `ThrottledError(message, { retryAfterMs, code?, details?, cause? })` hat Status 429 und verwendet standardmäßig `rate_limited`.

| Code | Auslöser |
|------|----------|
| `limit_reached` | Ein Provider meldet ein ausgeschöpftes Kontingent. |
| `feature_unavailable` | Eine angeforderte KI- oder Übersetzungsfunktion ist nicht verfügbar. |
| `not_found` | Ein angefordertes Konversationselement oder eine Ressource fehlt. |
| `content_too_large` | Eine KI- oder Übersetzungseingabe überschreitet eine Größenbegrenzung. |
| `rate_limited` | Ein Provider fordert dazu auf, später erneut zu versuchen. |
| `ai_turn_running` | Ein KI-Durchlauf läuft bereits. |
| `invalid_ai_output` | Eine KI-Antwort besteht die Validierung nicht. |
| `ai_provider_error` | Ein KI-Provider schlägt fehl oder liefert eine unbrauchbare Antwort. |
| `unknown_locale` | Eine angeforderte Template-Sprachversion ist nicht verfügbar. |
| `not_ready` | Ein Vorgang benötigt einen eingebundenen Editor oder ein geladenes Template. |
| `unmounted` | Ein Vorgang wird nach dem Aushängen der Editor-Instanz aufgerufen. |
| `container_not_found` | Der konfigurierte Einbindungsselektor findet kein Element. |
| `render_unavailable` | Der benötigte Renderer oder HTML-Render-Provider fehlt. |
| `provider_disabled` | Ein Provider hat die angeforderte Änderung deaktiviert. |
| `invalid_config` | Eine init-Option oder eine erforderliche Host-Identität ist ungültig. |
| `block_missing` | Der Zielblock für KI ist nicht mehr vorhanden. |
| `invalid_operation` | Eine Änderung verletzt eine Vorgabe für Operationen. |
| `translation_running` | Eine zweite Übersetzung beginnt während eines laufenden Durchlaufs. |
| `invalid_source` | Ein Importer erhält unlesbare Eingaben oder Daten im falschen Format. |
| `invalid_request` | ai-kits `readAiRequest` lehnt die Anfrage ab; der Code wird nicht über das Wire-Protokoll gesendet. |
| `translation_failed` | Ein Übersetzungs-Provider liefert ein unbrauchbares Ergebnis. |
| `schema_version_unsupported` | Inhalt wurde mit einem neueren SDK-Schema geschrieben. |
| `invalid_schema_version` | Inhalt enthält eine ungültige Schemaversion. |
| `invalid_template` | Template-Inhalt enthält kein lesbares Block-Array. |
| `block_exists` | Eine Collaboration-Operation würde einen Block duplizieren. |
| `anchor_missing` | Ein Einfügeanker für Collaboration fehlt. |
| `precondition_failed` | Eine Collaboration-Operation passt nicht mehr zum aktuellen Inhalt. |
| `block_locked` | Eine andere Sitzung hält die angeforderte Sperre. |
| `template_locked` | Eine Operation betrifft einen von einer anderen Sitzung gesperrten Block. |
| `lock_lost` | Eine Collaboration-Sitzung kann ihre Sperre nicht mehr verlängern. |

`invertOperations(content, ops)` liefert die abgesicherte Umkehrung eines Batches; es liegt in `@templatical/types` und wird von `@templatical/core` erneut exportiert.

`OperationBatch` und `RevisionedBatch` verlangen `schemaVersion: number` (Version der Operationsdaten) und `origin: BatchOrigin` (`"edit" | "undo" | "redo" | "ai" | "migration"`). Ein Backend übernimmt beide Werte in Broadcasts und Catch-up-Batches.
