---
"@templatical/ai-kit": major
"@templatical/editor": major
---

Breaking changes:

- Session header: `X-Templatical-Session` → `Templatical-Session`. A hand-written backend renames the header it reads and any CORS allow-list. A backend built with ai-kit's server kit only needs to upgrade.
- Translate route: `POST /templates/{template}/translate` → `POST /templates/{template}/ai/translate`. A hand-written backend moves the route. A backend built with ai-kit's server kit only needs to upgrade.
- New `AiWireErrorCode` (`keyof typeof AI_ERROR_STATUS`, every code the wire answers with), exported from `@templatical/ai-kit/client`, `/server` and `/testing` with `AI_ERROR_STATUS`. `AiErrorEvent.code` is `AiWireErrorCode | (string & {})`: a backend's own code still passes through. `AiErrorCode` (the seven codes a provider rejects with, from `@templatical/types`) is unchanged and still keys `AI_ERROR_MESSAGES`.
- Done events require `kind`: `{ type: "done", messageId }` → `{ type: "done", kind: "turn", messageId }`; `{ type: "done", html }` → `{ type: "done", kind: "rewrite", html }`; `{ type: "done", alt }` → `{ type: "done", kind: "alt", alt }`. A hand-written backend adds `kind` to `done` events. A backend built with ai-kit's server kit only needs to upgrade.
- `AI_FIXABLE_RULES` and `AI_ALT_TEXT_RULES`: readonly string-literal tuples → `readonly string[]`.
