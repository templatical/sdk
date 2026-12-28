---
title: MCP server for agents
description: Let AI agents read and change your Templatical templates over the Model Context Protocol, with a runnable MCP server example that edits through the editor's own operation engine.
---

# MCP server for agents

To let an AI agent (Claude, Cursor, Codex or any other MCP client) edit your users' email templates, add an MCP server to your backend that exposes your template store as tools. The agent changes a template with a batch of [operations](/api/operations), and your server applies the batch with `applyOperations` from `@templatical/types`, the same engine the editor runs, so the agent can't save a template the editor can't open. The SDK ships no MCP server of its own: your backend owns the templates, the users and the auth, so the server belongs there.

[`examples/mcp-server`](https://github.com/templatical/sdk/tree/main/examples/mcp-server) is a complete one: a Node server on the official MCP TypeScript SDK v2 that serves `POST /mcp` over Streamable HTTP and reads and writes the same JSON template store as the [framework examples](/frameworks/nextjs). CI builds it and calls every tool against every change to the SDK.

## Running the example

```bash
npx degit templatical/sdk/examples/mcp-server templatical-mcp
cd templatical-mcp
npm install
npm run dev
```

It needs Node.js 22.18 or newer and listens on `http://127.0.0.1:3333/mcp`. Set `PORT` to change the port and `TEMPLATICAL_DATA_DIR` to another example's `data/` folder, so the agent edits the templates that example's editor saves. Connect Claude Code to it:

```bash
claude mcp add --transport http templatical http://127.0.0.1:3333/mcp
```

## The tools

| Tool | Input | Returns |
| --- | --- | --- |
| `list_templates` | none | Every template's `id`, `name` and `updatedAt`, the most recently changed first. |
| `get_template` | `templateId` | The template: `id`, `name`, `updatedAt` and `content`. |
| `apply_operations` | `templateId`, `operations` (1–100), optional `baseUpdatedAt` | The saved template's `id` and new `updatedAt`. |
| `validate_template` | `content` | `valid` and `issues` (structural first, then quality lint). Each issue is `{ ruleId, severity, message, path?, blockId? }`, plus the lint fields. `valid` is false when any issue has `severity: "error"`, structural or lint. |
| `render_template` | `templateId` | The stored template as `mjml`. |

The resource `templatical://schema/template-content` is the JSON Schema that template content validates against, the one `@templatical/template-tools` exports as `schema`. An agent reads it before it builds a block for `addBlock`.

Every tool answers with one JSON text item. A refusal sets `isError: true` and carries a `code`:

| `code` | When | The agent's next step |
| --- | --- | --- |
| `template_missing` | No template has this id. | Call `list_templates`. |
| `stale` | `baseUpdatedAt` differs from the stored `updatedAt`, which the answer includes. | Read the template again and rebuild the batch. |
| `lint_failed` | `validate_template` could not finish the quality lint; `message` says why. The template was checked for structure only. | Report the message; don't treat the template as valid. |
| `invalid_template` | The batch leaves the template with more error-severity structural issues than it had: a valid template must stay valid, and one that already fails must not gain errors. `issues` lists those error-severity structural issues of the result. | Fix the operations. |
| An [operation error](/api/operations) | The engine refused an operation: `precondition_failed`, `block_missing`, `anchor_missing`, `block_exists`, `block_locked`, `template_locked` or `invalid_operation`, with `opIndex` and, when it applies, `blockId`. | Read the template again, or fix the operation at `opIndex`. |

A refused batch saves nothing.

## The server code

The tools, in `src/tools.ts`:

<<< @/../../examples/mcp-server/src/tools.ts

The HTTP endpoint, in `src/server.ts`. `createMcpHandler` builds a fresh server per request, so the endpoint keeps no session state and serves both the 2026-07-28 protocol revision and older stateless clients:

<<< @/../../examples/mcp-server/src/server.ts

`src/store.ts` is the framework examples' store, byte for byte. To use your own database, replace `getTemplate`, `listTemplates` and `updateTemplate` with your queries; the tools call nothing else. `apply_operations` runs one batch at a time per template, so its `baseUpdatedAt` check and save don't interleave within one process. When more than one process writes templates (several server instances, or this server beside the app the editor saves through), make the save itself conditional on the `updated_at` the call read (`baseUpdatedAt` when the agent sent it), for example `UPDATE … WHERE updated_at = $readUpdatedAt`, and answer `stale` when it changes no row.

## Live updates with collaboration

Without a [collaboration provider](/backend/collaboration), an editor that has the template open shows the agent's change only after it reloads the template, and an editor with unsaved changes overwrites the agent's change on its next save. `baseUpdatedAt` protects the editor's saves from the agent, not the agent's saves from the editor.

With a collaboration provider, write the agent's change as a batch instead of saving the content. Apply it in the same serialized step as an editor's `submit` (see [Applying a batch](/backend/collaboration#applying-a-batch)), store it at the next revision and broadcast it with an agent actor:

```ts
import type { CollaborationActor } from '@templatical/types';

const actor: CollaborationActor = {
  type: 'mcp',
  id: 'user-42', // the id of the user the agent acts for
  name: 'Ada', // that user's name
  sessionId: null, // no editor session made this change
  client: 'Claude', // the agent's name, shown in the notice
};
```

Every open editor then applies the batch at once, shows "Claude for Ada changed 3 blocks" and outlines the changed blocks for 2 seconds. Send the same `actor` when an editor catches up through `operationsAfter`. An agent holds no locks; pass the unexpired locks to `applyOperations` with `session: null`. A change to a block someone is editing is then refused with `block_locked`, and a `setContent` or `setDefaultLocale` while anyone holds a lock with `template_locked`.

## Auth and tenancy

The example binds `127.0.0.1` and rejects any request whose `Host` or `Origin` header isn't localhost, so a web page in the user's browser can't call it. `TEMPLATICAL_MCP_TOKEN` adds a shared bearer token. Neither is enough on a network: every tool reads and writes every template in the store. Before you expose the server, authenticate each request (MCP clients support OAuth), resolve the user, and scope every tool that reads or writes a stored template (`list_templates`, `get_template`, `apply_operations` and `render_template`) to the templates that user may access.

## Limits

- **MJML only.** `render_template` returns MJML; compile it to HTML with your own MJML library, as in [Rendering & Export](/backend/render).
- **Custom blocks render from stored HTML.** A custom block renders from the `renderedHtml` the editor stores on it; one without it renders nothing.
- **No media upload.** An agent can set an image's `src` to a URL; uploading a file to your media store needs a tool of your own.

## Check it

Run the example, then call `list_templates` from your MCP client: it answers with a JSON array. In the SDK repository, `node packages/editor/scripts/examples-verify.mjs mcp-server --build` builds the example against the local packages and runs the [smoke spec](https://github.com/templatical/sdk/blob/main/packages/editor/tests/e2e-examples/smoke.spec.ts), which applies a batch and checks the `stale`, `precondition_failed` and `invalid_template` refusals.

## See also

- [Operations](/api/operations): the operation vocabulary and error codes.
- [Collaboration](/backend/collaboration): batches, revisions and the agent notice.
- [Agent Skill](/guide/agent-skill): an agent that writes template JSON and previews it live, with no server.
