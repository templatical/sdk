---
title: MCP-Server für Agenten
description: KI-Agenten lesen und ändern Ihre Templatical-Templates über das Model Context Protocol, mit einem lauffähigen MCP-Server-Beispiel, das über die Operations-Engine des Editors ändert.
---

# MCP-Server für Agenten

Damit ein KI-Agent (Claude, Cursor, Codex oder ein anderer MCP-Client) die E-Mail-Templates Ihrer Nutzer bearbeiten kann, ergänzen Sie Ihr Backend um einen MCP-Server, der Ihren Template-Speicher als Tools bereitstellt. Der Agent ändert ein Template mit einem Batch von [Operationen](/de/api/operations), und Ihr Server wendet den Batch mit `applyOperations` aus `@templatical/types` an, derselben Engine, die der Editor nutzt. So kann der Agent kein Template speichern, das der Editor nicht öffnen kann. Das SDK liefert keinen eigenen MCP-Server: Templates, Nutzer und Authentifizierung gehören Ihrem Backend, also gehört der Server dorthin.

[`examples/mcp-server`](https://github.com/templatical/sdk/tree/main/examples/mcp-server) ist ein vollständiger Server: ein Node-Server auf dem offiziellen MCP TypeScript SDK v2, der `POST /mcp` über Streamable HTTP bedient und denselben JSON-Template-Speicher liest und schreibt wie die [Framework-Beispiele](/de/frameworks/nextjs). CI baut ihn bei jeder Änderung am SDK und ruft jedes Tool auf.

## Das Beispiel ausführen

```bash
npx degit templatical/sdk/examples/mcp-server templatical-mcp
cd templatical-mcp
npm install
npm run dev
```

Es benötigt Node.js 22.18 oder neuer und lauscht auf `http://127.0.0.1:3333/mcp`. Mit `PORT` ändern Sie den Port, mit `TEMPLATICAL_DATA_DIR` zeigen Sie auf den `data/`-Ordner eines anderen Beispiels, damit der Agent die Templates bearbeitet, die dessen Editor speichert. So verbinden Sie Claude Code:

```bash
claude mcp add --transport http templatical http://127.0.0.1:3333/mcp
```

## Die Tools

| Tool | Eingabe | Antwort |
| --- | --- | --- |
| `list_templates` | keine | `id`, `name` und `updatedAt` jedes Templates, das zuletzt geänderte zuerst. |
| `get_template` | `templateId` | Das Template: `id`, `name`, `updatedAt` und `content`. |
| `apply_operations` | `templateId`, `operations` (1–100), optional `baseUpdatedAt` | `id` und neues `updatedAt` des gespeicherten Templates. |
| `validate_template` | `content` | `valid` und `issues` (strukturelle zuerst, dann Qualitäts-Lint). Jeder Befund ist `{ ruleId, severity, message, path?, blockId? }`, plus die Lint-Felder. `valid` ist falsch, wenn ein Befund `severity: "error"` hat, strukturell oder Lint. |
| `render_template` | `templateId` | Das gespeicherte Template als `mjml`. |

Die Ressource `templatical://schema/template-content` ist das JSON-Schema, gegen das Template-Inhalte validiert werden, dasselbe, das `@templatical/template-tools` als `schema` exportiert. Ein Agent liest es, bevor er einen Block für `addBlock` baut.

Jedes Tool antwortet mit einem JSON-Textelement. Eine Ablehnung setzt `isError: true` und enthält einen `code`:

| `code` | Wann | Nächster Schritt des Agenten |
| --- | --- | --- |
| `template_missing` | Kein Template hat diese ID. | `list_templates` aufrufen. |
| `stale` | `baseUpdatedAt` weicht vom gespeicherten `updatedAt` ab, das die Antwort mitliefert. | Template neu lesen und den Batch neu bauen. |
| `lint_failed` | `validate_template` konnte die Qualitätsprüfung nicht abschließen; `message` nennt den Grund. Das Template wurde nur strukturell geprüft. | Die Meldung weitergeben; das Template nicht als gültig behandeln. |
| `invalid_template` | Der Batch hinterlässt mehr strukturelle Befunde mit `severity: "error"`, als das Template hatte: Ein gültiges Template muss gültig bleiben, eines mit Fehlern darf keine Fehler hinzugewinnen. `issues` nennt diese strukturellen Befunde mit `severity: "error"` des Ergebnisses. | Operationen korrigieren. |
| Ein [Operationsfehler](/de/api/operations) | Die Engine hat eine Operation abgelehnt: `precondition_failed`, `block_missing`, `anchor_missing`, `block_exists`, `block_locked`, `template_locked` oder `invalid_operation`, mit `opIndex` und, wo zutreffend, `blockId`. | Template neu lesen oder die Operation bei `opIndex` korrigieren. |

Ein abgelehnter Batch speichert nichts.

## Der Servercode

Die Tools, in `src/tools.ts`:

<<< @/../../examples/mcp-server/src/tools.ts

Der HTTP-Endpunkt, in `src/server.ts`. `createMcpHandler` baut pro Anfrage einen neuen Server, sodass der Endpunkt keinen Sitzungszustand hält und sowohl die Protokollrevision 2026-07-28 als auch ältere zustandslose Clients bedient:

<<< @/../../examples/mcp-server/src/server.ts

`src/store.ts` ist Byte für Byte der Speicher der Framework-Beispiele. Für Ihre eigene Datenbank ersetzen Sie `getTemplate`, `listTemplates` und `updateTemplate` durch Ihre Abfragen; die Tools rufen nichts anderes auf. `apply_operations` verarbeitet pro Template einen Batch nach dem anderen, sodass Prüfung von `baseUpdatedAt` und Speichern innerhalb eines Prozesses nicht ineinandergreifen. Schreiben mehrere Prozesse Templates (mehrere Serverinstanzen oder dieser Server neben der App, über die der Editor speichert), machen Sie das Speichern selbst vom gelesenen `updated_at` abhängig (`baseUpdatedAt`, wenn der Agent es mitgeschickt hat), etwa mit `UPDATE … WHERE updated_at = $readUpdatedAt`, und antworten Sie mit `stale`, wenn keine Zeile geändert wurde.

## Live-Aktualisierung mit Zusammenarbeit

Ohne [Collaboration-Provider](/de/backend/collaboration) zeigt ein Editor, der das Template geöffnet hat, die Änderung des Agenten erst nach dem erneuten Laden, und ein Editor mit ungespeicherten Änderungen überschreibt sie beim nächsten Speichern. `baseUpdatedAt` schützt die Speicherungen des Editors vor dem Agenten, nicht die des Agenten vor dem Editor.

Mit einem Collaboration-Provider schreiben Sie die Änderung des Agenten als Batch, statt den Inhalt zu speichern. Wenden Sie ihn im selben serialisierten Schritt an wie ein `submit` aus dem Editor (siehe [Einen Batch anwenden](/de/backend/collaboration#einen-batch-anwenden)), speichern Sie ihn unter der nächsten Revision und senden Sie ihn mit einem Agenten-Actor weiter:

```ts
import type { CollaborationActor } from '@templatical/types';

const actor: CollaborationActor = {
  type: 'mcp',
  id: 'user-42', // die ID des Nutzers, für den der Agent handelt
  name: 'Ada', // der Name dieses Nutzers
  sessionId: null, // keine Editor-Sitzung hat diese Änderung gemacht
  client: 'Claude', // der Name des Agenten, im Hinweis angezeigt
};
```

Jeder geöffnete Editor wendet den Batch sofort an, zeigt „Claude for Ada changed 3 blocks“ und umrandet die geänderten Blöcke 2 Sekunden lang. Senden Sie denselben `actor` mit, wenn ein Editor über `operationsAfter` aufholt. Ein Agent hält keine Sperren; übergeben Sie `applyOperations` die nicht abgelaufenen Sperren mit `session: null`. Eine Änderung an einem Block, den jemand bearbeitet, wird dann mit `block_locked` abgelehnt, ein `setContent` oder `setDefaultLocale`, während jemand eine Sperre hält, mit `template_locked`.

## Authentifizierung und Mandanten

Das Beispiel bindet `127.0.0.1` und lehnt jede Anfrage ab, deren `Host`- oder `Origin`-Header nicht localhost ist, sodass eine Webseite im Browser des Nutzers ihn nicht aufrufen kann. `TEMPLATICAL_MCP_TOKEN` ergänzt ein gemeinsames Bearer-Token. Beides reicht im Netzwerk nicht: Jedes Tool liest und schreibt jedes Template im Speicher. Bevor Sie den Server freigeben, authentifizieren Sie jede Anfrage (MCP-Clients unterstützen OAuth), ermitteln den Nutzer und beschränken jedes Tool, das ein gespeichertes Template liest oder schreibt (`list_templates`, `get_template`, `apply_operations` und `render_template`), auf die Templates, auf die dieser Nutzer zugreifen darf.

## Grenzen

- **Nur MJML.** `render_template` liefert MJML; kompilieren Sie es mit Ihrer eigenen MJML-Bibliothek zu HTML, wie unter [Rendering & Export](/de/backend/render).
- **Custom Blocks rendern aus gespeichertem HTML.** Ein Custom Block rendert aus dem `renderedHtml`, das der Editor an ihm speichert; ohne es rendert er nichts.
- **Kein Medien-Upload.** Ein Agent kann den `src` eines Bildes auf eine URL setzen; eine Datei in Ihren Medienspeicher hochzuladen braucht ein eigenes Tool.

## Prüfen

Starten Sie das Beispiel und rufen Sie `list_templates` aus Ihrem MCP-Client auf: Die Antwort ist ein JSON-Array. Im SDK-Repository baut `node packages/editor/scripts/examples-verify.mjs mcp-server --build` das Beispiel gegen die lokalen Pakete und führt den [Smoke-Test](https://github.com/templatical/sdk/blob/main/packages/editor/tests/e2e-examples/smoke.spec.ts) aus, der einen Batch anwendet und die Ablehnungen `stale`, `precondition_failed` und `invalid_template` prüft.

## Siehe auch

- [Operationen](/de/api/operations): das Operationsvokabular und die Fehlercodes.
- [Zusammenarbeit](/de/backend/collaboration): Batches, Revisionen und der Agenten-Hinweis.
- [Agent Skill](/de/guide/agent-skill): ein Agent, der Template-JSON schreibt und live in der Vorschau zeigt, ohne Server.
