---
title: Gespeicherte Blöcke
description: Ermöglichen Sie Ihren Nutzern, wiederverwendbare Blockgruppen zu speichern und in andere Vorlagen einzufügen — mit Ihrem eigenen Speicher.
---

# Gespeicherte Blöcke

Gespeicherte Blöcke ermöglichen es Ihren Nutzern, eine Gruppe von Blöcken festzuhalten — einen Header, einen Footer, ein Produktraster, einen CTA — und sie in jede andere Vorlage einzufügen.

Der Editor übernimmt das Erlebnis: eine Speicheraktion an jedem Block, einen durchsuchbaren Browser mit Live-Vorschau, Einfügen an beliebiger Position, Umbenennen und Löschen. **Der Speicher liegt bei Ihnen.**

::: tip Nicht dasselbe wie benutzerdefinierte Blöcke
[Benutzerdefinierte Blöcke](/de/guide/custom-blocks) sind *von Entwicklern definierte Blocktypen* mit eigener Vorlage und eigenen Feldern. Gespeicherte Blöcke sind *Instanzen* gewöhnlicher Blöcke, die Endnutzer speichern und wiederverwenden. Beide sind voneinander unabhängig.
:::

## Schnellstart

Der mitgelieferte browserlokale Provider braucht kein Backend:

```js
import { init, createLocalStorageSavedBlocksProvider } from '@templatical/editor';

const editor = await init({
  container: '#editor',
  savedBlocks: createLocalStorageSavedBlocksProvider(),
});
```

Einträge landen im `localStorage` unter `templatical:saved-blocks`. Geeignet für Demos, Prototypen und ein einzelnes Gerät — sie liegen in einem Browserprofil, synchronisieren nicht und verschwinden, wenn die Websitedaten gelöscht werden. Für alles darüber hinaus liefern Sie einen Provider.

## Eigenen Speicher anbinden

`savedBlocks` akzeptiert jedes Objekt, das `SavedBlocksProvider` implementiert. `list` ist eine Methode; jede Mutation ist **entweder eine Funktion oder `false`**:

```ts
interface SavedBlocksProvider {
  list(params?: { search?: string; category?: string }): Promise<SavedBlock[]>;
  listCategories?: () => Promise<string[]>;

  create: false | ((input: SavedBlockInput) => Promise<SavedBlock>);
  update: false | ((id: string, patch: SavedBlockPatch) => Promise<SavedBlock>);
  delete: false | ((id: string) => Promise<void>);
}
```

`false` bedeutet, dass die aktuelle Person diese Aktion nicht ausführen darf; der Editor blendet das Bedienelement aus.

Eine minimale REST-Implementierung:

```ts
import { init } from '@templatical/editor';
import type { SavedBlocksProvider } from '@templatical/editor';

const json = async (res: Response) => {
  if (!res.ok) throw new Error(`Anfrage für gespeicherte Blöcke fehlgeschlagen: ${res.status}`);
  return res.json();
};

const savedBlocks: SavedBlocksProvider = {
  // Geben Sie alles zurück, was die aktuelle Nutzerin sehen darf — grenzen Sie
  // hier nach Nutzer, Team oder Konto ab. Der Editor ruft diese Methode ohne
  // Argumente auf und filtert im Browser.
  list: async () => {
    const res = await fetch('/api/saved-blocks');
    return json(res);
  },

  create: async (input) => {
    const res = await fetch('/api/saved-blocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return json(res);
  },

  update: async (id, patch) => {
    const res = await fetch(`/api/saved-blocks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    return json(res);
  },

  delete: async (id) => {
    const res = await fetch(`/api/saved-blocks/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(`Löschen fehlgeschlagen: ${res.status}`);
  },
};

await init({ container: '#editor', savedBlocks });
```

### Die Datenstruktur

```ts
interface SavedBlock {
  id: string;            // vom Provider zugewiesen, von create() zurückgegeben
  name: string;
  content: Block[];      // Blöcke der obersten Ebene; eine Section enthält ihre eigenen Kinder
  schemaVersion: number; // Version der gespeicherten Form von content; 0 bei Speicherung vor 1.0, siehe „Gespeicherte Version“
  category?: string;     // optional — Freitext oder feste Liste, steuert den Browserfilter
  canUpdate?: boolean;   // optional — fehlt = erlaubt; false verbietet
  canDelete?: boolean;
  createdAt?: string;    // optional — nur Anzeige, ohne Einfluss auf die Reihenfolge
  updatedAt?: string;
}

interface SavedBlockInput {
  name: string;
  content: Block[];
  schemaVersion: number; // immer CURRENT_SCHEMA_VERSION
  category?: string;
}

type SavedBlockPatch = Partial<{
  name: string;
  content: Block[];
  schemaVersion: number; // kommt mit content, nie ohne
  category: string; // "" löscht die Kategorie; fehlender Key lässt sie
}>;
```

- **Die `id` kommt vom Provider.** Der Editor erzeugt nie eine eigene, sondern verwendet, was `create()` zurückgibt.
- **Umbenennen mit `update(id, { name })`, umkategorisieren mit `update(id, { category })`.** Für beides gibt es keine separate Methode — `update` nimmt ein partielles Patch-Objekt.
- **Die Reihenfolge kommt vom Provider.** Der Editor stellt die Reihenfolge von `list()` dar und sortiert nie um; Filtern grenzt ein, ohne umzuordnen. Sortieren Sie serverseitig, bevor `list()` zurückgibt.
- **Das Filtern geschieht im Editor.** Suchfeld und Kategoriefilter arbeiten im Speicher auf dem, was `list()` zurückgegeben hat. `list()` akzeptiert `{ search, category }`, doch der Editor sendet es nie — dieser Weg existiert für Aufrufer, die `useSavedBlocks` direkt ansteuern (siehe [Headless-Nutzung](#headless-nutzung)). Welche Einträge jemand überhaupt sehen darf, wird in `list()` entschieden.
- **Zeitstempel dienen nur der Anzeige.** Jeder Eintrag zeigt eine relative Angabe wie „vor 5 Min." (aus `updatedAt`, ersatzweise `createdAt`), das absolute Datum beim Überfahren. Lassen Sie beide weg, entfällt die Angabe.

### Gespeicherte Version {#schema-version}

`schemaVersion` ist die Version der gespeicherten Form des `content` eines Eintrags, dieselbe Zahl wie `TemplateContent.schemaVersion`. Der Editor sendet sie mit jedem `create` und mit jedem `update`-Patch, der `content` enthält. Speichern Sie sie mit dem Eintrag und geben Sie sie unverändert aus `list` und `update` zurück.

- **Ein vor 1.0 gespeicherter Eintrag wird mit `schemaVersion: 0` zurückgegeben.** Seine gespeicherte Zeile hat keine Version; `0` erfüllt den Typ des Pflichtfeldes und wird genau wie ein fehlender Schlüssel gelesen: `useSavedBlocks` migriert den Eintrag, wenn die Liste lädt. Geben Sie nie `null` zurück: Ein solcher Eintrag scheitert mit `TemplateSchemaVersionError` (`invalid_schema_version`), wird über `onError` gemeldet und fehlt in der Bibliothek. Geben Sie für nicht migrierten Inhalt nie die aktuelle Version zurück: Seine Tabellenzellen werden dann als Markup gerendert.
- **Ein Speicher, der die Version verwirft, führt die Migration bei jedem Laden erneut aus.** In Version 1 gespeicherter Inhalt wird dann als Version 0 gelesen, sodass Schema-Schritt 1 seine Tabellenzellen erneut maskiert: Eine als `Fish &amp; Chips` gespeicherte Zelle (angezeigt als „Fish & Chips“) lädt als `Fish &amp;amp; Chips` und zeigt die Maskierung als Text, nach jedem Speichern eine Stufe mehr.
- **Ein Patch mit `content` und ohne `schemaVersion` stammt von einem Editor vor 1.0.** Ein 1.0-Editor sendet immer beides. Speichern Sie diesen Inhalt während eines schrittweisen Deployments nur dann als Version 0, wenn der gespeicherte Eintrag noch Version 0 hat. Hat der Eintrag bereits Version 1 (ein 1.0-Editor hat ihn gespeichert), lehnen Sie den Patch ab, etwa mit `409`, so wie die Operations-Engine den Tabellen-Patch eines älteren Editors ablehnt: Der 0.x-Editor hat die maskierten Zellen als reinen Text gelesen, und als Version 0 gespeichert würden diese Zellen beim nächsten Laden ein zweites Mal maskiert. Speichern Sie ihn auch nie unter der Version 1 des Eintrags: Zellen, die der 0.x-Editor hinzugefügt hat, sind reiner Text.
- **Ein Patch ohne `content` ändert keine Version.** Umbenennen oder eine neue Kategorie lässt die gespeicherte `schemaVersion` unverändert.
- **Ein Eintrag mit einer Version, die neuer als das SDK ist, wird ausgelassen.** Nach einem Rollback auf ein älteres SDK scheitert ein Eintrag, den ein neueres geschrieben hat, mit `TemplateSchemaVersionError` (`schema_version_unsupported`), wird über `onError` gemeldet und fehlt in der Bibliothek; der Rest der Liste lädt weiterhin. Behalten Sie solche Einträge gespeichert: Sie erscheinen wieder, sobald das SDK aktualisiert ist.

#### Gespeicherte Einträge selbst migrieren {#migrate-stored-entries}

Das ist nicht nötig: `useSavedBlocks` migriert jeden Eintrag im Speicher, wenn die Liste lädt, und das nächste Speichern legt die aktuelle Version ab. Migrieren Sie die gespeicherten Zeilen nur, wenn etwas sie ohne das SDK liest, etwa ein Validator gegen das 1.0-Schema. Sichern Sie die Zeilen vorher, und erst wenn kein Editor vor 1.0 sie mehr liest.:

- **JavaScript:** `migrateBlocks(row.content, row.schemaVersion)` aus `@templatical/types` (ab 1.1) gibt das aktuelle `Block[]` zurück. Speichern Sie das Ergebnis und `CURRENT_SCHEMA_VERSION` zusammen für jede Zeile mit älterer gespeicherter Version. Die Funktion wirft `TemplateSchemaVersionError` bei Blöcken eines neueren SDK und bei der gespeicherten Version `null`; übergeben Sie also `0` für eine Zeile ohne Version.
- **Jeder andere Stack:** Schreiben Sie jede Zeile als `{ "schemaVersion": <gespeicherte Version>, "blocks": [ … ] }` in eine Datei, mit der gespeicherten `schemaVersion` der Zeile und `0` nur, wenn sie keine hat, und führen Sie `npx -y @templatical/template-tools@1 migrate entry.json --json` aus. Die CLI nimmt eine Datei mit einem `blocks`-Array; ein reines `Block[]` scheitert mit `invalid_input`. Speichern Sie `data.content.blocks` und `data.to`. Prüfen Sie es: `data.from` ist die gespeicherte Version, und `data.migrated` ist bei einem vor 1.0 gespeicherten Eintrag `true`.

Das Zurückschreiben darf nicht mit dem Speichern eines Editors kollidieren. Führen Sie es aus, solange kein Editor Saved Blocks schreibt, oder schreiben Sie jede Zeile nur zurück, wenn sie seit dem Lesen unverändert ist (vergleichen Sie ihr `updatedAt` oder ihre Revision), und speichern Sie `content` und `schemaVersion` in einem Schreibvorgang. Sonst wird ein Speichern dazwischen bestätigt und danach mit dem älteren Inhalt überschrieben, und die Sicherung enthält es nicht.

### Eine feste Kategorieliste {#fixed-categories}

```ts
listCategories?: () => Promise<string[]>;
```

- **Optional.** Ohne `listCategories` bleiben die Kategoriefelder Freitext mit Vorschlägen aus geladenen gespeicherten Blöcken.
- **Auswahl.** Mit `listCategories` verwenden der Speicherdialog und die Umbenennung eine Auswahlliste mit den Kategorien des Hosts und „Keine Kategorie“. Bei der ersten Abfrage bleibt die Auswahlliste bis zum Abschluss deaktiviert. Der Editor entfernt Leerzeichen am Rand, verwirft leere und doppelte Werte und behält die Reihenfolge des Hosts bei. „Keine Kategorie“ lässt `category` beim Speichern weg und sendet beim Umbenennen `category: ""`.
- **Laden.** Der Editor lädt die Liste beim Öffnen des Browsers oder Speicherdialogs und bei jedem weiteren Öffnen erneut. Beim Laden des Editors erfolgt keine Abfrage. Während einer erneuten Abfrage bleibt die bisherige Liste sichtbar.
- **Fehler.** Eine abgelehnte Anfrage wird an `onError` gemeldet; das Kategoriefeld fällt auf Freitext mit Vorschlägen aus geladenen Blöcken zurück. Nach einer erfolgreichen späteren Abfrage erscheint wieder die Auswahlliste.
- **Vorhandene Kategorien.** Liegt die Kategorie eines Blocks außerhalb der Liste, bietet die Umbenennung seine aktuelle Kategorie zusätzlich an. Der Kategoriefilter im Browser zeigt weiterhin nur Kategorien geladener Blöcke.

Für eine browserlokale Bibliothek gespeicherter Blöcke mit Kategorien aus Ihrem Backend:

```ts
import { init, createLocalStorageSavedBlocksProvider } from '@templatical/editor';
import type { SavedBlocksProvider } from '@templatical/editor';

const savedBlocks: SavedBlocksProvider = {
  ...createLocalStorageSavedBlocksProvider(),
  listCategories: async () => {
    const res = await fetch('/api/saved-block-categories');
    if (!res.ok) throw new Error(`Anfrage für Kategorien fehlgeschlagen: ${res.status}`);
    return res.json() as Promise<string[]>;
  },
};

await init({ container: '#editor', savedBlocks });
```

::: tip Kategorien validieren
Die Auswahlliste beschränkt die Oberfläche des Editors. Provider-Methoden laufen im Browser; Ihr Backend muss die Kategorien daher weiterhin validieren.
:::

## Berechtigungen steuern

**Eine ganze Fähigkeit vorenthalten**, indem Sie `false` statt einer Funktion übergeben. Der Editor blendet aus, was er nicht kann — keine Lesezeichen-Aktion an Blöcken, wenn `create` aus ist (und damit gar kein Speicherablauf), kein Umbenennen bei `update: false`, kein Löschen bei `delete: false`.

```ts
const savedBlocks: SavedBlocksProvider = {
  list: async () => {
    const res = await fetch('/api/saved-blocks');
    return json(res);
  },

  // Diese Person darf hinzufügen, aber Bestehendes nie ändern oder entfernen.
  create: (input) => post('/api/saved-blocks', input),
  update: false,
  delete: false,
};
```

**Einen einzelnen Eintrag ausnehmen**, indem Sie `canUpdate` / `canDelete` mitliefern. Fehlt der Wert, ist die Aktion erlaubt — die Felder dienen ausschließlich dem Verbieten und werden also nur bei den Ausnahmen gesetzt. Der Provider liefert sie, wo die Antwort ohnehin bekannt ist; der Editor ermittelt nichts selbst und zieht die Angabe des Providers nicht in Zweifel.

```json
[
  { "id": "1", "name": "Mein Header", "content": [] },
  { "id": "2", "name": "Team-Footer", "content": [], "canUpdate": false, "canDelete": false }
]
```

Damit entsteht eine Bibliothek, in der die Person den eigenen Eintrag bearbeiten und den geteilten nur einfügen kann. Die beiden Hebel greifen nur in einer Richtung zusammen: `canUpdate: true` kann ein vom Provider als `false` übergebenes `update` nicht wieder aktivieren — die Fähigkeit hat Vorrang.

### Eine schreibgeschützte Bibliothek

Setzen Sie alle drei auf `false`, erhalten Sie eine kuratierte Bibliothek, die Nutzer durchsehen, in der Vorschau ansehen und einfügen, aber nie verändern können:

```ts
const savedBlocks: SavedBlocksProvider = {
  list: async () => {
    const res = await fetch('/api/saved-blocks');
    return json(res);
  },
  create: false,
  update: false,
  delete: false,
};
```

Das Einfügen funktioniert weiterhin, denn es berührt ausschließlich die Arbeitsfläche — den Provider erreicht dabei nichts. `list` ist das einzige Mitglied, das sich nicht abschalten lässt; ohne es hätte die Funktion nichts zu zeigen.

::: warning Keine Sicherheitsgrenze
Ein ausgeblendetes Element verhindert, dass der Editor die Aktion anbietet — es hält niemanden auf, der es darauf anlegt. Berechtigungen müssen zusätzlich serverseitig erzwungen werden: Die Provider-Methoden laufen im Browser der Nutzenden — auch dafür, wer einen Block in einer im Team geteilten Bibliothek lesen, ändern oder löschen darf.
:::

## Fehlerbehandlung

Jede Methode kann ablehnen. Der Editor meldet den Fehler über den `onError`-Callback des Editors und lässt seine Liste im Speicher unverändert — ein fehlgeschlagenes Löschen lässt einen Block also nicht aus der Oberfläche verschwinden. Der Speicherdialog zeigt die Fehlermeldung zusätzlich direkt an.

## Im Editor

- **Speichern** — beim Auswählen eines Blocks der obersten Ebene erscheint in seiner Aktionsleiste eine Lesezeichen-Aktion. Ein Klick darauf startet eine *Auswahl-Sitzung*, in der dieser Block bereits ausgewählt ist.

  ![Die Aktionsleiste eines ausgewählten Blocks mit der Lesezeichen-Aktion, die eine Auswahl-Sitzung startet](/images/saved-blocks-pick-start.png)

  Während einer Sitzung kommen weitere Blöcke per einfachem Klick hinzu oder fallen wieder heraus (ohne Zusatztasten), und eine Leiste über der Arbeitsfläche zeigt die Anzahl mit „Speichern" und „Abbrechen". Ein Klick innerhalb einer Section wählt die gesamte Section aus — Section-Kinder sind nicht einzeln speicherbar, da eine Section ihre Spalten samt Inhalt mitnimmt. Esc bricht ab, Enter bestätigt.

  ![Eine Auswahl-Sitzung auf der Arbeitsfläche: zwei ausgewählte Blöcke sind umrandet, darunter eine schwebende Leiste mit „2 Blöcke ausgewählt“ neben „Abbrechen" und „Block speichern"](/images/saved-blocks-pick-selector.png)

  Beim Bestätigen öffnet sich ein Dialog, der den Namen und eine optionale **Kategorie** erfragt. Ohne `listCategories` schlägt das Kategoriefeld bereits verwendete Kategorien vor; mit der Methode ist es eine Auswahlliste. Die Vorschau listet die Blöcke in der Reihenfolge auf, in der Sie sie ausgewählt haben. Jede Zeile hat einen Anfasser, mit dem Sie sie ziehen können — oder Pfeil nach oben / Pfeil nach unten, während der Anfasser fokussiert ist —, sodass Sie vor dem Speichern umsortieren können. In der Reihenfolge, in der die Liste am Ende steht, werden die Blöcke gespeichert.

  ![Der Dialog „Als Block speichern" — ein Namens- und ein Kategoriefeld über einer umsortierbaren Vorschau der beiden ausgewählten Blöcke, jede Zeile mit einem Anfasser](/images/saved-blocks-save.png)

- **Durchsuchen** — sobald die Funktion konfiguriert ist, sitzt ein Eintrag in der linken Leiste, der einen durchsuchbaren Browser mit Live-Vorschau öffnet. Er ist vom ersten Rendern an vorhanden, unabhängig davon, ob etwas gespeichert ist — die Leiste verschiebt sich also nie, und eine leere Bibliothek öffnet einen Zustand, der erklärt, wie man sie füllt. Geladen wird erst, wenn dieser Browser (oder der Speicherdialog) sich öffnet: `list()` wird beim Laden des Editors nie aufgerufen, und beim ersten Öffnen erscheinen Platzhalterzeilen, bis die Antwort da ist.

  ![Das Modal „Gespeicherte Blöcke durchsuchen" — links Suche und Kategoriefilter über der Liste der Einträge, rechts die Live-Vorschau und die Auswahl der Einfügeposition](/images/saved-blocks-browse.png)

- **Kategorisieren** — eine Kategorie ist flach und optional; das Feld ist Freitext oder verwendet die feste Liste des Providers. Es gibt weder Ordner noch Verschachtelung. Sobald irgendetwas kategorisiert ist, zeigt der Browser einen Kategoriefilter mit genau den verwendeten Kategorien — eine Kategorie existiert so lange, wie ein Eintrag sie trägt. Suche und Kategoriefilter grenzen die Liste gemeinsam ein.
- **Einfügen** — wählen Sie eine Position (am Anfang, nach einem bestehenden Block oder am Ende) und fügen Sie ein. Eingefügte Blöcke erhalten immer **neue IDs**, sodass zweimaliges Einfügen desselben Eintrags nie kollidiert.
- **Umbenennen / Umkategorisieren / Löschen** — direkt in jeder Zeile des Browsers; die Bearbeitungszeile umfasst Name und Kategorie, und ein leeres Kategoriefeld hebt die Kategorisierung auf. Das Löschen wird zuvor bestätigt.

## Standardmäßig deaktiviert

Lassen Sie `savedBlocks` weg, fehlt die Funktion: keine Speicheraktion, kein Eintrag in der Leiste und **kein zugehöriger Code wird geladen**. Die Oberfläche ist in verzögert geladene Chunks aufgeteilt, die erst beim Öffnen eines Dialogs abgerufen werden.

## Events

```ts
savedBlocks: {
  // ...list, create, update, delete
  onCreated: (block) => {},
  onUpdated: (block) => {},
  onDeleted: (block) => {},
  onInserted: (block, { blockIds }) => {},
}
```

Die Handler für Listenänderungen lösen aus, sobald der Editor die Änderung in seiner eigenen Liste übernommen hat: `onCreated` stellt nach einem Speichern den neuen Eintrag voran, `onUpdated` ersetzt ihn nach einer Änderung, `onDeleted` filtert ihn nach dem Entfernen heraus.

`onInserted?: (block: SavedBlock, meta: SavedBlockInsertMeta) => void` wird vom Editor nach dem Einfügen des Inhalts eines gespeicherten Blocks ausgelöst. `meta.blockIds: string[]` enthält die neuen IDs der tatsächlich auf der Arbeitsfläche eingefügten Kopien der obersten Ebene, in Inhaltsreihenfolge; es sind nicht die IDs in `block.content`. Das Event wird nur ausgelöst, wenn mindestens ein Block eingefügt wurde. Das Headless-`useSavedBlocks` bietet kein Einfügen; das Rückgängigmachen eines Einfügens löst kein Event aus.

::: tip `onDeleted` trägt den Block, keine ID
`delete` löst zu nichts auf, daher übergibt der Editor den Eintrag, den er unmittelbar vor dem Entfernen erfasst hat.
:::

::: tip Ein Löschen außerhalb der geladenen Liste löst kein Event aus
Der erfasste Eintrag muss bereits in der Liste des Editors vorhanden sein. Das Löschen einer ID, die der Editor nie geladen hat — etwa durch einen Headless-Aufrufer, der mit einer ID von anderswo arbeitet —, löscht weiterhin erfolgreich; es gibt dann aber nichts, das an `onDeleted` übergeben werden könnte, weshalb es nicht auslöst.
:::

Eine Handler-Funktion, die einen Fehler wirft, wird abgefangen und an `onError` gemeldet — sie lässt das auslösende Erstellen, Aktualisieren, Löschen oder Einfügen nie fehlschlagen.

## Headless-Nutzung

Die reaktive Zustandsebene wird aus `@templatical/core` exportiert, falls Sie eine eigene Oberfläche über einem Provider bauen möchten:

```ts
import { useSavedBlocks } from '@templatical/core';

const {
  savedBlocks, // Ref<SavedBlock[]>
  isLoading,   // Ref<boolean>
  categories,  // ComputedRef<string[]> — verwendete Kategorien, sortiert
  hasCategoryList, // ComputedRef<boolean> — hat der Provider listCategories?
  usesCategoryList, // ComputedRef<boolean> — false nach einem fehlgeschlagenen Abruf, bis einer gelingt
  categoryList, // Ref<string[] | null> — null bis zur ersten erfolgreichen Abfrage
  categoryListStatus, // Ref<'idle' | 'loading' | 'ready' | 'failed'>
  canCreate,   // ComputedRef<boolean> — hat der Provider create geliefert?
  canUpdate,
  canDelete,
  canUpdateBlock, // (block) => boolean — Fähigkeit UND das Flag des Eintrags
  canDeleteBlock,
  load,        // (params?: { search?, category? }) => Promise<void>
  loadCategories, // () => Promise<void>
  create,      // (name, content, category?) => Promise<SavedBlock>
  update,      // (id, patch) => Promise<SavedBlock>
  delete: deleteSavedBlock, // (id) => Promise<void>
} = useSavedBlocks({
  provider,
  onError: (error) => {
    /* behandeln */
  },
});
```

Die Liste bleibt nach jedem erfolgreichen Aufruf synchron — beim Erstellen vorangestellt, beim Aktualisieren ersetzt, beim Löschen entfernt — und Fehler werden nach der Meldung an `onError` erneut geworfen.

`loadCategories()` liest und bereinigt die optionale feste Liste. Ohne `listCategories` geschieht nichts; bei einem Fehler meldet die Methode ihn an `onError`, behält die bisherige `categoryList`, setzt `categoryListStatus` auf `'failed'` und wirft ihn erneut. Ein Ergebnis, das kein Array ist, gilt als Fehler; Einträge, die keine Strings sind, werden übersprungen. Nur der jüngste Aufruf ändert den Zustand, eine ältere, verspätete Antwort wird ignoriert. Nach `usesCategoryList` richten sich die Felder zum Speichern und Umbenennen im Editor: Nach einem fehlgeschlagenen Abruf ist der Wert `false`, nach dem nächsten erfolgreichen wieder `true`.

Prüfen Sie `canCreate` / `canUpdateBlock` / `canDeleteBlock`, bevor Sie eine Aktion in Ihrer eigenen Oberfläche anbieten. Der Aufruf einer Mutation, die der Provider vorenthält — oder die ein Eintrag verbietet —, wird abgelehnt statt still erfüllt, sodass niemand eine Ablehnung für ein Speichern halten kann.

## Im Playground

Das Setup **Saved blocks** hält eine Bibliothek im Speicher dieses Browsers: Speichern Sie eine Blockgruppe, dann fügen Sie sie ein, benennen sie um oder löschen sie.

[Im Playground öffnen](https://play.templatical.com/scenes/saved-blocks)
