---
title: Zusammenarbeit
description: Gemeinsames Bearbeiten in Echtzeit über Ihr eigenes Backend — geordnete Operationen, Präsenz und Block-Sperren.
---

# Zusammenarbeit

Geben Sie dem Editor einen Collaboration-Provider, und mehrere Personen können ein Template gleichzeitig bearbeiten. Jede Änderung erreicht Ihr Backend als Batch von [Operationen](/de/api/operations), Ihr Backend bringt die Batches in eine Reihenfolge, und jeder Editor wendet sie in dieser Reihenfolge an. Wer einen Block auswählt, sperrt ihn, sodass nie zwei Personen in denselben Block tippen, und alle sehen, wer das Template sonst noch geöffnet hat.

Die Pfade, Ereignisnamen und der Header `X-Session-Id` in diesem Beispiel sind sein eigener Transport. Der Vertrag sind die Provider-Methoden, beschrieben unter [Der Vertrag](#der-vertrag).

<<< @/snippets/collaboration-client.ts

Dieses vollständige TypeScript-Beispiel benötigt `@templatical/editor` sowie ein Backend mit den Routen, die es aufruft. Server-Sent Events übertragen die Änderungen der anderen Sitzungen: `join` abonniert zuerst und wartet, bis der Stream offen ist, dann fragt es das Backend nach Revision, nicht abgelaufenen Sperren und Mitgliedern. Gibt der Browser den Stream auf, bevor `/join` antwortet, schlägt der Beitritt fehl, ein fehlgeschlagener Beitritt schließt seinen Stream, und ein abgebrochenes `signal` schließt den Stream und bricht die Anfrage ab. Der Editor ruft `join` nach einer Wiederverbindung erneut auf, ein zweiter Aufruf ersetzt also das Abonnement. `locks.release` nutzt `fetch` mit `keepalive`, damit die Anfrage das Schließen der Seite übersteht.

`api` ist der Fetch-Helfer des Beispiels: Eine abgelehnte Anfrage schlägt mit dem HTTP-Status als `statusCode` sowie `code`, `holder` und `holders` der Antwort fehl (siehe [Ablehnungen](#ablehnungen)), weil ein fehlender Status als Netzwerkfehler zählt und die Anfrage erneut versucht wird.

Das Backend kombiniert `X-Session-Id` mit dem authentifizierten Nutzer, um den Besitzer der Sperre zu bestimmen.

## Was der Editor macht

- **Er schickt jede Änderung als Operationen.** Der Editor vergleicht den Canvas mit dem, was er zuletzt geschickt hat, und macht aus dem Unterschied einen Batch: Aus Ziehen wird ein `moveBlock`, aus Tippen ein `updateBlock`. Tippen in einen Block wartet auf eine Pause von 300 ms, höchstens eine Sekunde; alles andere geht sofort. Es ist immer nur ein Batch unterwegs, sodass die Batches einer Sitzung der Reihe nach ankommen, und ein Batch, der unterwegs scheitert, wird mit derselben `batchId` erneut geschickt.
- **Er wendet die Batches aller in Revisionsreihenfolge an.** Batches anderer Sitzungen werden gepuffert und strikt nach Revision angewendet, die noch unbestätigten eigenen Änderungen darüber. Eine Lücke, die sich nicht innerhalb einer Sekunde schließt, holt er mit `operationsAfter`.
- **Er sperrt den ausgewählten Block.** Wer einen Block auswählt, nimmt seine Sperre in der Sprache der aktiven Ansicht: `locale: null` in der Standardansicht und das Tag der Version in einer Sprachansicht, auch in einer schreibgeschützten Version mit **Nicht aktiviert**, deren Betrachter die Sperre hält, aber nichts bearbeiten kann. Die Sperre einer anderen Sitzung auf dem Block verhindert die Auswahl und zeigt Name und Farbe der haltenden Person, wenn eine der beiden Sperren `null` ist oder beide dieselbe Sprache haben. Sie hält auch den Texteditor eines Titels, eines Absatzes oder einer Tabellenzelle geschlossen und schließt einen offenen: Text, den Ihr Backend angenommen hat, bleibt, und noch nicht gesendeter Text wird mit einem Hinweis abgelehnt. Auf der Arbeitsfläche deaktiviert sie bei einem Bild die Schaltfläche **Medien durchsuchen** und das Ablegen von Bildern, bei einem benutzerdefinierten Block die Schaltfläche der Datenquelle. Eine bereits laufende Auswahl, ein Upload oder ein Abruf wird nach Abschluss trotzdem gesendet und mit einem Hinweis abgelehnt, wenn die Sperre dann noch besteht. Sperren werden alle 10 Sekunden erneuert und beim Abwählen, beim Laden eines anderen Templates und beim Schließen der Seite freigegeben.
- **Er zeigt, wer da ist.** Die Kopfzeile zeigt einen Avatar pro Person: Die Sitzungen eines Nutzers in mehreren Tabs zählen einmal, jeder Gast zählt für sich.
- **Er macht aus Merge-Tags in ankommenden Batches Tags.** Ein Batch einer anderen Sitzung – eines Agenten, eines anderen Editors, eines Servers – bekommt die nackten Tokens in Titeln und Absätzen beim Ankommen umgewandelt, so wie [geladene Inhalte](/de/guide/merge-tags#tokens-in-geladenen-inhalten), und dafür wird nichts zurückgeschickt. Ankommende Batches werden ohne ihr `expect` angewendet: Das hat Ihr Backend schon gegen seine eigene Kopie geprüft.
- **Er zeigt Änderungen von Agenten.** Ein Batch, dessen Actor `type: 'mcp'` hat, zeigt einen Hinweis mit `actor.client` und `actor.name` („Claude für Ada hat 3 Blöcke geändert“) und umrandet die geänderten Blöcke für 2 Sekunden. Ein Resync, dessen `actor` `type: 'mcp'` hat, zeigt „Claude für Ada hat die Vorlage aktualisiert“, ohne Rahmen. Batches und Resyncs eines Agenten innerhalb von 2 Sekunden teilen sich einen Hinweis. Agenten brauchen keine Präsenz und nehmen keine Sperren.
- **Zeigt KI-Änderungen.** Ein Batch mit `actor.type: 'ai'` zeigt „AI (for Ada) changed 3 blocks“ und umrahmt die geänderten Blöcke. Ein Re-Sync zeigt einen Template-Aktualisierungshinweis ohne eigenen Block-Rahmen. Die anfragende Sitzung sieht beim Batch nur den Rahmen und keinen Hinweis. Die Operationen eines [KI-Providers](/de/backend/ai) erreichen Ihr Backend als Batches dieser Person mit `origin: 'ai'`.
- **Er macht mit Operationen rückgängig.** Rückgängig und Wiederholen schicken die Umkehrung Ihrer eigenen Batches, jeweils abgesichert durch das, was sie vorzufinden erwarten. Ein Rückgängig-Schritt, den die Änderung eines anderen überholt hat, wird abgelehnt und mit einem Hinweis übersprungen, nie über deren Arbeit angewendet. Das gilt auch für einen Schritt, der eine seither geschriebene Übersetzung entfernen würde, etwa das Rückgängigmachen eines Menüeintrags, den inzwischen jemand anderes übersetzt hat ([`expectNoPrune`](/de/api/operations#vorbedingungen)). Ein Schritt, der einen Snapshot des ganzen Templates wiederherstellt (das Rückgängigmachen einer Inhaltsersetzung oder von Als Standardsprache festlegen), kann nicht angeben, was er erwartet; er wird übersprungen, sobald dieser Editor danach einen Batch einer anderen Sitzung empfangen hat. Einen vom Backend schon angenommenen, aber noch nicht zugestellten Batch fängt die `setContent`-Regel in [`submit`](#submit) ab. Änderungen anderer landen nie in Ihrem Verlauf.
- **Er speichert nur Umbenennungen.** Der Inhalt erreicht Ihr Backend über `submit`, deshalb erhält `templates.save` nur noch einen neuen Namen, nachdem die Batches des Editors bestätigt sind. Autosave funktioniert weiter: Es wartet die Batches ab und benennt bei Bedarf um.
- **Er sagt es dem Nutzer**, wenn eine Auswahl oder eine Änderung abgelehnt wurde, wenn ein Rückgängig-Schritt übersprungen wurde, wenn eine Version nicht wiederhergestellt werden kann, weil andere Sperren halten, und solange die Verbindung weg ist.

## Der Vertrag

<<< @/snippets/collaboration-contract.ts

Die Deklarationen geben alle Felder, optionale Werte und Nullbarkeit an. `OperationBatch.ops` enthält 1–100 Operationen in Anwendungsreihenfolge; `batchId` ist eine vom Editor erzeugte UUID. `RevisionedBatch.createdAt` ist optional; wenn Ihr Backend einen Zeitstempel liefert, verwenden Sie ISO 8601. `BlockLock.expiresAt` ist ISO 8601. Da Verlängerungen nicht gesendet werden, entfernt eine andere Sitzung eine Sperre erst bei Freigabe oder beim Verlassen der Sitzung, nicht anhand dieses Zeitstempels. `CollaborationActor.id` ist für `api` `null`, `sessionId` für `api` und `mcp` `null`; `CollaborationMember.id` ist bei Gästen `null`.

`OperationBatch` und `RevisionedBatch` verlangen `schemaVersion: number` und `origin: BatchOrigin`. Der Editor schreibt `CURRENT_SCHEMA_VERSION`; das Backend übernimmt beide Werte unverändert in Broadcasts und `operationsAfter`. Ein API-Backend oder Agent schreibt `CURRENT_SCHEMA_VERSION` für seine eigenen Operationen und setzt `origin: "edit"`, sofern kein anderer Ursprung zutrifft. `actor.type: "mcp"` kennzeichnet einen Agenten unabhängig von `origin`.

`BatchOrigin` hat diese Werte:

- `edit`: normale Bearbeitung, auch durch einen Agenten oder eine API.
- `undo`: Rückgängig einer Bearbeitung.
- `redo`: Wiederholung einer Bearbeitung.
- `ai`: Bearbeitung durch den KI-Provider; der Broadcast darf `actor.type: "ai"` haben.
- `migration`: der Editor speichert migrierten Template-Inhalt.

Ein Batch, den Ihr Backend selbst erstellt, etwa ein Schreibzugriff über die API oder eine wiederhergestellte Version, trägt `origin: "edit"` und die Version, in der sein Inhalt geschrieben wurde: `CURRENT_SCHEMA_VERSION` für neue Operationen. Um eine Version wiederherzustellen, wenden Sie `setContent` mit ihrem gespeicherten `content` und `{ schemaVersion: content.schemaVersion ?? 0 }` an, damit eine vor 1.0 gespeicherte migriert wird.

Übergeben Sie `batch.schemaVersion` an `applyOperations(content, ops, { schemaVersion })`. Ohne die Option oder mit `undefined` liest die Engine den Batch als aktuell und prüft keine Version. `null` gilt nicht als fehlend: Die Engine lehnt es mit `schema_version_unsupported` ab. Die Engine migriert zuerst ein älteres Dokument; eine fehlende Dokumentversion gilt als 0. Jedes erfolgreiche Ergebnis trägt `CURRENT_SCHEMA_VERSION`. Ein neuerer Batch wird vollständig mit `schema_version_unsupported` abgelehnt. Bei einem älteren Batch migriert die Engine ganze Blöcke in `addBlock`; partielle Änderungen, die ein Migrationsschritt mehrdeutig macht, werden abgelehnt. Bei Schritt 1: an einer Tabelle ein `updateBlock` mit `set` (eines nur mit `unset` oder `expect` besteht die Versionsprüfung und wird danach wie üblich geprüft), jedes `updateBlockLocale` und ein `removeLocale`-Guard, der die Tabelle nennt; an `hero` einer Sektion oder `backgroundColor` eines Countdowns ein `updateBlock` oder `updateBlockLocale`, dessen `set`, `unset` oder `expect` dieses Feld nennt, und ein `removeLocale`-Guard, dessen Ebene es nennt. Ein Sprachpfad eines Wrappers durch `children` (ein Schlüssel in `text`, `set`, `unset` oder `expect` eines `updateBlockLocale` oder in der Ebene eines `removeLocale`-Guards, der `children` lautet oder mit `children.` beginnt) wird abgelehnt, egal welches Kind oder Feld er nennt; ein Feld wie `fieldValues.children…` ist kein solcher Pfad. Einstellungsänderungen werden nur abgelehnt, wenn ein Schritt Einstellungen ändert. Jede andere Änderung besteht die Versionsprüfung und wird danach wie üblich geprüft; dort kann sie weiterhin scheitern. Ein neuerer oder abgelehnter Remote-Batch veranlasst den Editor zum erneuten Laden. Bei `setContent` bestimmt eine explizite `content.schemaVersion` den Beginn der Snapshot-Migration, auch in einem aktuellen Batch. Ohne Inhaltsversion bestimmt die Batch-Version die Migration der Nutzdaten. Ein explizit aktueller Snapshot wird nicht migriert.

### `join`

Wird aufgerufen, wenn ein Template geladen ist, mit der Sitzungs-ID dieses Editors (einer UUID, die der Editor erzeugt) und einem `signal: AbortSignal`. Abonnieren Sie die Events des Templates und antworten Sie dann mit seiner aktuellen Revision, den nicht abgelaufenen Sperren und allen, die es geöffnet haben, diese Sitzung eingeschlossen. Rufen Sie für alles, was danach passiert, die Handler auf; `leave()` beendet das.

Der Editor bricht `signal` ab, wenn er das Ergebnis von `join` nicht mehr braucht: Er hat das Template geschlossen (er lädt ein anderes oder wird zerstört), oder er hat `join` nach einem Reconnect für dasselbe Template erneut aufgerufen. Beenden Sie das Abonnieren, überspringen Sie verbleibende Anfragen und lehnen Sie ab; der Editor ignoriert diese Ablehnung. Ein Abbruch kann noch kurz nach dem Auflösen von `join` eintreffen. Ist das Template geschlossen, ruft der Editor für ein spätes Ergebnis zusätzlich `leave()` auf, jedes `leave` höchstens einmal; Abbruch und `leave()` müssen also zusammen sicher sein. Solange das Template offen ist, verwirft er ein Ergebnis, das ein neueres `join` ersetzt hat, ohne `leave()`, denn der neuere Aufruf ersetzt dessen Abonnement. Hat er ein Ergebnis übernommen, ruft er nur noch `leave()` auf.

Jede andere Ablehnung setzt die Verbindung auf `offline` und erreicht `onError`; der Editor wiederholt sie nicht.

Bis das erste `join` abgeschlossen ist, sendet der Editor für die Sitzung nichts: Batches und `locks.acquire` warten, sodass Sie die Sitzung in `join` registrieren können. In drei Fällen erreicht `submit` Ihr Backend ohne beigetretene Sitzung:

- Dieses `join` ist fehlgeschlagen: Alles Wartende wird gesendet. Schließt Ihr `onError` den Editor, gilt stattdessen der nächste Fall.
- Das Template wird geschlossen oder die Seite verlassen, bevor es abgeschlossen ist: Nur noch nicht gesendete Bearbeitungen werden gesendet.
- Das Template wird geschlossen, während noch Batches warten: Zuerst läuft `leave()`, dann folgt der Rest der Warteschlange, ein Batch nach dem anderen. Ein Backend, das die Sitzung in `leave()` vergisst, muss sie trotzdem annehmen. Sobald der Editor entfernt ist, wiederholt er ein `submit` nicht, das vorübergehend fehlgeschlagen ist, etwa wegen einer unterbrochenen Verbindung, und die Batches dahinter werden nicht gesendet. Nach einer Ablehnung geht es mit der Warteschlange weiter, ohne den noch nicht gesendeten Rest derselben Bearbeitung: Eine Bearbeitung mit mehr als 100 Operationen wird auf mehrere Batches aufgeteilt.

Bricht die Verbindung ab und kommt zurück, bevor das erste `join` abgeschlossen ist, wartet der Editor auf das `join`, das es ersetzt. Danach hält ein erneutes `join` nichts zurück.

Nach einem Reconnect wird `join` für dasselbe Template erneut aufgerufen: Antworten Sie mit frischem Zustand, ohne doppelt zu abonnieren. Rufen Sie `onConnectionChange` auf, wenn Ihre Echtzeitverbindung abbricht und zurückkommt; bei `connected` tritt der Editor erneut bei und holt auf.

### `submit`

Der erste Batch kann ohne Bearbeitung durch einen Benutzer eintreffen: Stammt das gespeicherte Template aus der Zeit vor 1.0, sendet der Editor ein `setContent` mit `origin: "migration"`, sobald `join` abgeschlossen ist. Eine früh gesendete Bearbeitung kommt ohne diesen Batch an; nehmen Sie deshalb beides als ersten Batch an. `applyOperations` migriert das gespeicherte Template in beiden Fällen.

Wenden Sie die Operationen des Batches auf das Template an, der Reihe nach und alles oder nichts, und antworten Sie mit der Revision, die dabei entstanden ist. `baseRevision` ist die letzte Revision, die der Editor bestätigt hatte; Batches werden auf den aktuellen Inhalt angewendet, wie auch immer er gerade aussieht, und genau dafür gibt es die Nachbar-Anker und Vorbedingungen der Operationen. Die Ausnahme ist ein Batch mit einem `setContent`: lehnen Sie ihn mit `409` und `precondition_failed` ab, wenn seine `baseRevision` nicht die aktuelle Revision ist, denn eine Ersetzung des ganzen Inhalts auf Grundlage einer älteren Revision würde Batches überschreiben, die der Absender nie gesehen hat. Der Editor verwirft ihn dann: Ein Rückgängig- oder Wiederholen-Schritt wird mit einem Hinweis übersprungen, jede andere Änderung als nicht gespeichert gemeldet. Einen solchen Batch verwirft er auch selbst, bevor er ihn sendet, wenn ihn der Batch einer anderen Sitzung zuerst erreicht. Eine `batchId`, die Sie schon angewendet haben, antwortet mit der Revision dieses Batches und wendet nichts an, denn der Editor schickt nach einem Fehler unterwegs erneut. Prüfen Sie eine wiederholte `batchId` zuerst, wie im Beispiel unten, und erst dann die `setContent`-Regel: Ein erneut gesendeter Snapshot behält die `baseRevision` seines ersten Versuchs; einer, der schon angewendet wurde, antwortet also mit seiner Revision statt mit `409`. Schicken Sie den Batch mit seiner Revision und seinem Actor über `onBatch` an jede andere Sitzung.

### `operationsAfter`

Antworten Sie mit jedem Batch nach `revision`, der Reihe nach. Haben Sie nicht mehr alle, antworten Sie `{ revision, resync: true }`, und der Editor lädt das Template über `templates.load` neu. Rufen Sie `onResync({ revision, actor })` für eine Änderung auf, die Batches nicht beschreiben können, etwa ein `setContent`, eine wiederhergestellte Version oder einen Broadcast, der für Ihren Transport zu groß ist. `actor` ist, wer die Änderung gemacht hat, in der Form eines Batch-Actors; der Editor nutzt ihn nur für den Hinweis zu einem Agenten oder zur KI, und ohne ihn ändert sich sonst nichts.

### Sperren

`locks` ist erforderlich: ein Objekt mit `acquire`, `renew` und `release` oder `false` für ein Backend ohne Block-Sperren. `locks.acquire` gewährt die Sperre oder lehnt mit `block_locked` und der haltenden Person ab; `locks.renew` verlängert sie oder lehnt mit `lock_lost` ab; `locks.release` gibt sie frei und scheitert nie. Schicken Sie `onLock` und `onUnlock` an die anderen Sitzungen. Mit `locks: false` erwirbt der Editor selbst keine Sperre; Sperren, die andere Sitzungen über `join()` oder `onLock` melden, verhindern weiterhin, dass ihre Blöcke ausgewählt werden. Ein Provider ohne `locks` oder mit einem `locks`-Objekt, dem eine der drei Funktionen fehlt, lässt `init()` mit einem `SdkError` ablehnen, dessen `code` `invalid_config` ist und dessen Meldung `locks` oder die fehlende Methode nennt.

`BlockLock.locale?: string | null` unterscheidet Sprachsperren; fehlend bedeutet `null`, Standardsprache und Struktur. Die Signaturen sind `acquire(target: BlockLockTarget): Promise<BlockLock>`, `renew(target: BlockLockTarget): Promise<BlockLock>` und `release(target: BlockLockTarget): Promise<void>`, mit `BlockLockTarget` als `{ templateId: string; blockId: string; locale?: string | null }`. Jeder Aufruf erhält eine eigene Kopie des Ziels. Leiten Sie die Locale an das Backend und über `onLock` / `onUnlock({ blockId, sessionId, locale })` weiter.

`updateBlockLocale` an (X, de) kollidiert mit (X, de) oder (X, null) einer anderen Sitzung; (X, fr) kann parallel bestehen. `updateBlock`, `moveBlock` und `deleteBlock` auf X kollidieren mit jeder Sperre einer anderen Sitzung auf X, Verschieben und Löschen auch mit Sperren auf den Blöcken in X; `addBlock` prüft keine Sperren. Übergeben Sie `locale` in `OperationLock` an `applyOperations`; ein Backend ohne Locale-Auswertung serialisiert pro Block. Aktualisieren Sie das Backend vor dem Aktivieren von [Sprachversionen](/de/guide/localized-templates#compatibility). Lehnen Sie `locks.acquire` auf (X, `locale`) mit `block_locked` und der haltenden Person ab, wenn ein anderer Besitzer eine Sperre auf X hält und die Locale einer der beiden Sperren `null` ist oder beide gleich sind; andernfalls gewähren Sie sie, speichern ihre `locale` und erneuern und lösen sie nach Block und Locale.

### Ablehnungen

Der Editor liest `statusCode` für die Entscheidung über Wiederholungen sowie `code` und `holder` oder `holders` für Ablehnungen. `CollaborationConflict` aus `@templatical/types` trägt sie, und jeder Fehler mit denselben Feldern funktioniert.

| `code` | Von | Der Editor |
|---|---|---|
| einer der [Operations-Fehler](/de/api/operations#fehler) | `submit` | Verwirft den Batch, stellt den Stand Ihres Backends wieder her und sagt, dass die Änderung nicht gespeichert wurde, bei `block_locked` mit der haltenden Person |
| `content_too_large` | `submit` | Verwirft den Batch und sagt, dass die Änderung zu groß war |
| `block_locked` (mit `holder`) | `locks.acquire` | Wählt ab und sagt, wer den Block bearbeitet |
| `lock_lost` | `locks.renew` | Nimmt die Sperre erneut, wenn der Block noch ausgewählt ist |

Netzwerkfehler, 5xx, 408 und 429 werden mit derselben `batchId` nach 1, 2, 5, 10 und 30 Sekunden erneut versucht.

## Templates

Mit einem Collaboration-Provider muss `templates.load` neben dem Inhalt die `revision` des Templates liefern und kann seine nicht abgelaufenen `locks` liefern. `templates.save` erhält nur `{ name }`; der Inhalt ist schon auf Ihrem Backend. `create` funktioniert wie gewohnt und beginnt ein Template bei Revision 0.

Änderungen am Inhalt, die während eines laufenden `templates.load` oder `templates.create` entstehen, werden an das noch geöffnete Template gesendet. Wird dasselbe Template erneut geladen, bleiben sie erhalten; `create()` ohne `content` übernimmt sie zusätzlich in das neue Template. Ein neuer Template-Name ist keine Operation: Er wird über `templates.save` gespeichert, und ein Ladevorgang ersetzt einen noch nicht gespeicherten Namen.

## Ein Backend bauen

### Engines in anderen Sprachen

Ein JavaScript-Backend wendet Batches mit `applyOperations` aus `@templatical/types` an. Ein Backend in einer anderen Sprache braucht eine eigene Engine mit demselben Ergebnis, sonst weichen die Editoren von dem ab, was es speichert.

Die Testfälle des SDK sind die Referenz für eine Portierung: [`fixtures/operations`](https://github.com/templatical/sdk/tree/main/packages/types/tests/fixtures/operations) enthält pro Datei einen Operations-Batch mit dem genauen Ergebnisinhalt oder Fehler, [`fixtures/migrations`](https://github.com/templatical/sdk/tree/main/packages/types/tests/fixtures/migrations) den gespeicherten Inhalt vor und nach jedem Schema-Schritt. Lesen Sie sie beim Tag der SDK-Version, die Ihre Editoren verwenden, führen Sie jeden Fall in Ihrer eigenen Testsuite aus, und vergleichen Sie neben dem Inhalt auch `code` und `opIndex`. Über zwei Eingaben muss ein JSON-Backend entscheiden, bevor es seine Engine aufruft:

- **`schemaVersion: null`:** `applyOperations` lehnt es ab. Lesen Sie es nur während der [gestaffelten Bereitstellung](#einen-batch-anwenden) als `0`.
- **Ein Template ohne Inhalt, gespeichert als `{}`:** Die Engine lehnt es mit `invalid_template` ab. Speichern Sie beim Erstellen des Templates ein Dokument mit `schemaVersion`, `blocks: []` und `settings`.

### Einen Batch anwenden

Trägt ein Batch `origin: 'ai'`, senden Sie ihn mit `actor.type: 'ai'` und derselben `id`, demselben `name` und derselben `sessionId` weiter; die Editoren kennzeichnen ihn als Änderung der KI. Der Host des Playgrounds macht das so.

Während einer gestaffelten Bereitstellung senden Editoren vor 1.0 keine `schemaVersion` und `origin` nur als `"ai"`. Bis alle Editoren 1.0 verwenden, lesen Sie eine fehlende `schemaVersion` als `0` und einen fehlenden `origin` als `"edit"`, damit ältere Editoren weiter speichern. Jeder vor 1.0 veröffentlichte Editor schreibt Inhalt der Version 0; deshalb ist es korrekt, den fehlenden Stempel als `0` zu lesen. Reichen Sie das fehlende Feld nicht weiter: `applyOperations` liest eine fehlende oder `undefined` `schemaVersion` als aktuelle Version und würde den Tabellen-Patch eines älteren Editors anwenden, als hätte ihn ein 1.0-Editor geschrieben. Lesen Sie die beiden Felder während des Fensters so:

```ts
const schemaVersion = req.body.schemaVersion ?? 0;
const origin = req.body.origin ?? 'edit';
```

Jede andere `schemaVersion` geht unverändert an `applyOperations`, und die Engine lehnt eine, die keine ganze Zahl von 0 bis `CURRENT_SCHEMA_VERSION` ist, mit `schema_version_unsupported` ab. Der `??`-Operator liest auch `null` als `0`; kein SDK-Editor sendet `null`. Vergleichen Sie mit `undefined`, wenn die Engine `null` ablehnen soll.

Bei Version 0 lehnt die Engine weiterhin (`schema_version_unsupported`) den Patch eines älteren Editors an einer Tabelle, an `hero` einer Sektion oder an `backgroundColor` eines Countdowns sowie jeden Sprachpfad durch die `children` eines Wrappers ab, und der Editor verwirft diese Änderung. Deployen Sie die Editoren zusammen mit diesem Backend, wie es die [Reihenfolge des Updates](/de/guide/migrating-to-1#upgrade-order) beschreibt.

Das Beispiel unten ist die Fassung für die Zeit nach dem Fenster: Es lehnt einen Batch ab, dem eines der Felder fehlt. Editoren ab 1.0 senden immer beide.

```ts
import { applyOperations, OperationError, TemplateSchemaVersionError } from '@templatical/types';

app.post('/api/templates/:id/operations', async (req, res) => {
  const { batchId, baseRevision, schemaVersion, origin, ops } = req.body;
  const sessionId = req.get('X-Session-Id') ?? null; // however you identify it
  const template = await db.templates.lockForUpdate(req.params.id);

  const known = await db.batches.find(template.id, batchId);
  if (known) return res.json({ revision: known.revision });

  if (!Number.isInteger(schemaVersion)) {
    return res.status(409).json({ message: 'Batch schemaVersion must be an integer.', code: 'schema_version_unsupported' });
  }
  if (!['edit', 'undo', 'redo', 'ai', 'migration'].includes(origin)) {
    return res.status(422).json({ message: 'Batch origin is invalid.', code: 'invalid_operation' });
  }

  if (ops.some((op) => op.op === 'setContent') && baseRevision !== template.revision) {
    return res.status(409).json({ message: 'The template changed since this replacement was made.', code: 'precondition_failed' });
  }

  const locks = await db.locks.unexpired(template.id);
  let content;
  try {
    content = applyOperations(template.content, ops, {
      schemaVersion,
      locks: locks.map((lock) => ({ blockId: lock.blockId, sessionId: lock.owner, locale: lock.locale ?? null })),
      session: sessionId ? ownerOf(req.user, sessionId) : null,
    });
  } catch (error) {
    if (error instanceof TemplateSchemaVersionError) {
      return res.status(409).json({ message: error.message, code: 'schema_version_unsupported' });
    }
    if (!(error instanceof OperationError)) throw error;
    return res.status(error.code === 'invalid_operation' ? 422 : 409).json({
      message: error.message,
      code: error.code,
      opIndex: error.opIndex,
    });
  }

  const revision = template.revision + 1;
  await db.templates.update(template.id, { content, revision });
  const batch = { revision, batchId, schemaVersion, origin, actor: actorOf(req.user, sessionId, origin), ops };
  await db.batches.insert(template.id, batch);
  realtime.toOthers(template.id, sessionId, 'batch', batch);
  res.json({ revision });
});
```

Wenden Sie die Batches eines Templates nacheinander an: Zwei gleichzeitig angewendete würden dieselbe Revision lesen. Verwenden Sie dasselbe `applyOperations` wie der Editor, damit ein Batch, den der Editor für gültig hielt, auch auf Ihrem Server gültig ist.

### Sperren und Besitz

Eine Sperre gehört einer Sitzung und der Identität dahinter zugleich: der Nutzer-ID oder `guest:<sessionId>` für eine Sitzung ohne Nutzer. Vergleichen Sie beides, wie `ownerOf` oben, damit eine aus der Anfrage eines anderen Nutzers übernommene Sitzungs-ID nicht auf dessen Sperre wirken kann. Geben Sie Sperren eine kurze Laufzeit (der Editor erneuert alle 10 Sekunden), und wenn eine Sitzung einen neuen Block nimmt, geben Sie den zuvor gehaltenen frei. Überlassen Sie die Sperrprüfung `applyOperations`: Übergeben Sie jede nicht abgelaufene Sperre mit ihrem Besitzer und den handelnden Besitzer als `session`.

### Aufholen

Behalten Sie die letzten Batches für `operationsAfter`. Wie viele, entscheiden Sie: Fragt ein Editor nach Revisionen, die Sie nicht mehr haben, antworten Sie mit `resync`, und er lädt das Template neu.

### Präsenz

Mitglieder sind Sitzungen, nicht Nutzer: Derselbe Nutzer in zwei Tabs sind zwei Mitglieder, und der Editor fasst sie zusammen. Geben Sie jedem Mitglied eine Farbe, die für dieselbe Person überall gleich bleibt, zum Beispiel aus einem Hash der Nutzer-ID.

## Ohne Echtzeit

Ein Backend ohne Echtzeitkanal kann trotzdem geordnet zusammenarbeiten: `join` antwortet mit der Revision und leeren `locks` und `members` und ruft nie einen Handler auf, und der Provider setzt `locks: false`. Jede Änderung geht weiter über `submit`, Ablehnungen funktionieren weiter, und Änderungen anderer erscheinen, wenn das Template neu geladen wird.

## Events

`collaboration.onRemoteChange` wird mit `{ actor, ops, locale }` aufgerufen, nachdem der Batch einer anderen Sitzung auf dem Canvas angewendet wurde. Für die eigenen Änderungen dieses Editors wird es nicht aufgerufen, ebenso wenig für einen Resync, der das Template neu lädt.

`locale: string | null` meldet die Sprache der ersten Locale-Operation eines fremden Batches, ausgenommen `setDefaultLocale`, sonst `null`. Ein `setDefaultLocale`-Batch meldet `null`, da er die Standardsprache des Templates ändert.

## Im Playground

Das Setup **Collaboration** führt diesen Vertrag zwischen Browser-Tabs aus, über ein Backend, das in einem Shared Worker auf `applyOperations` aufbaut. Öffnen Sie es in zwei Tabs und hängen Sie an einen `?user=Ada` an, um ihn anzumelden.

[Im Playground öffnen](https://play.templatical.com/scenes/collaboration)
