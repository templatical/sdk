---
"@templatical/ai-kit": major
"@templatical/editor": major
---

Breaking changes:

- Session header: `X-Templatical-Session` → `Templatical-Session`. A hand-written backend renames the header it reads and any CORS allow-list. A backend built with ai-kit's server kit only needs to upgrade.
- Translate route: `POST /templates/{template}/translate` → `POST /templates/{template}/ai/translate`. A hand-written backend moves the route. A backend built with ai-kit's server kit only needs to upgrade.
- `AiErrorCode` is now `keyof typeof AI_ERROR_STATUS` (every status in that one map; the map's type is a subtype of `Readonly<Record<AiErrorCode, number>>`), and `AiErrorEvent.code` uses that type. `@templatical/ai-kit` no longer re-exports the seven-code `AiErrorCode` from `@templatical/types`. `AI_ERROR_MESSAGES` stays the seven provider messages and is not keyed on every status code.
- Done events require `kind`: `{ type: "done", messageId }` → `{ type: "done", kind: "turn", messageId }`; `{ type: "done", html }` → `{ type: "done", kind: "rewrite", html }`; `{ type: "done", alt }` → `{ type: "done", kind: "alt", alt }`. A hand-written backend adds `kind` to `done` events. A backend built with ai-kit's server kit only needs to upgrade.
- `AI_FIXABLE_RULES` and `AI_ALT_TEXT_RULES`: readonly string-literal tuples → `readonly string[]`.
