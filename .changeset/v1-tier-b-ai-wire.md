---
"@templatical/ai-kit": major
"@templatical/editor": major
---

Breaking changes:

The server kit doesn't mount routes, set CORS or build `done` events, so every backend makes these changes, kit or not. There is no fallback for the old header, route or done shape: deploy the editor and the backend together.

- Session header: `X-Templatical-Session` → `Templatical-Session`. `readAiRequest` reads the new header; rename it in any CORS allow-list and in code that reads it directly.
- Translate route: `POST /templates/{template}/translate` → `POST /templates/{template}/ai/translate`. Mount the translate handler at the new path, with the same template authorization.
- New `AiWireErrorCode` (`keyof typeof AI_ERROR_STATUS`, every code the wire answers with), exported from `@templatical/ai-kit/client`, `/server` and `/testing` with `AI_ERROR_STATUS`. `AiErrorEvent.code` is `AiWireErrorCode | (string & {})`: a backend's own code still passes through. `AiErrorCode` (the seven codes a provider rejects with, from `@templatical/types`) is unchanged and still keys `AI_ERROR_MESSAGES`.
- `AI_ERROR_STATUS`: `Readonly<Record<string, number>>` → an object keyed by `AiWireErrorCode`. Indexing it with a plain `string` no longer compiles: guard it with an own-property check, `(code: string): code is AiWireErrorCode => Object.hasOwn(AI_ERROR_STATUS, code)`, and keep a fallback status for a backend's own codes (`in` also matches inherited names such as `toString`).
- Done events require `kind`: `{ type: "done", messageId }` → `{ type: "done", kind: "turn", messageId }`; `{ type: "done", html }` → `{ type: "done", kind: "rewrite", html }`; `{ type: "done", alt }` → `{ type: "done", kind: "alt", alt }`. Add `kind` to every `done` event the backend writes; `aiEventStream` sends events as given.
- `AI_FIXABLE_RULES` and `AI_ALT_TEXT_RULES`: readonly string-literal tuples → `readonly string[]`.
