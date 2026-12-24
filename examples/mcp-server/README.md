# MCP server

This Node server lets an AI agent (Claude, Cursor, Codex, any MCP client) read and change Templatical email templates over the [Model Context Protocol](https://modelcontextprotocol.io). It serves `POST /mcp` over Streamable HTTP with the official MCP TypeScript SDK v2, and it reads and writes the same JSON template store as the full-stack examples: `src/store.ts` is a byte-for-byte copy of theirs. It requires Node.js 22.18 or newer; the `dev` script runs TypeScript directly through Node's type stripping.

Docs: [MCP server for agents](https://docs.templatical.com/backend/mcp).

## Run

```bash
npm install
npm run dev
```

The server listens on `http://127.0.0.1:3333/mcp`. Set `PORT` to change the port and `TEMPLATICAL_DATA_DIR` to point it at another example's `data/` folder, so the agent edits the templates that example's editor saves. `npm run build`, `npm run typecheck` and `npm start` exercise the compiled server.

Connect Claude Code to it:

```bash
claude mcp add --transport http templatical http://127.0.0.1:3333/mcp
```

## Tools

| Tool | Does |
|---|---|
| `list_templates` | Every template's id, name and `updatedAt`, the most recently changed first. |
| `get_template` | One template, content included. |
| `apply_operations` | Applies 1–100 [operations](https://docs.templatical.com/api/operations) all or nothing, checks the result and saves it. |
| `validate_template` | `valid` and `issues` for the content: structural issues first, then quality lint. Each issue is `{ ruleId, severity, message, path?, blockId? }`, plus the lint fields. `valid` is false when any issue has severity `error`. |
| `render_template` | A stored template as MJML. |

The resource `templatical://schema/template-content` is the JSON Schema of template content.

`apply_operations` saves nothing when an operation is refused (the engine's error code, such as `precondition_failed`, with `opIndex`), when the batch leaves more error-severity structural issues than the template had (`invalid_template`; the refusal carries those `issues`), or when `baseUpdatedAt` is set and no longer matches the stored `updatedAt` (`stale`). Batches for one template run one at a time in this process; with several processes writing the store, make the save conditional in your database instead.

## Limits

- **An open editor does not update by itself.** The agent's change shows after the editor reloads the template. An editor with unsaved changes overwrites the agent's change on its next save. Live updates need a [collaboration backend](https://docs.templatical.com/backend/collaboration).
- **No auth by default.** The server binds `127.0.0.1` and rejects requests whose `Host` or `Origin` is not localhost, so a web page cannot call it. Set `TEMPLATICAL_MCP_TOKEN` to also require `Authorization: Bearer <token>`. Before you expose it on a network, put your own auth and tenancy in front of it: every tool reads and writes every template in the store.
- **Custom blocks render only with their HTML.** `render_template` renders a custom block from the `renderedHtml` the editor stores on it; one without it renders nothing.
