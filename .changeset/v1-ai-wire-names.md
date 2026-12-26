---
"@templatical/ai-kit": major
"@templatical/types": major
"@templatical/editor": major
---

Breaking changes:

The AI wire's names match the `AiProvider` methods they serve. The server kit mounts no routes, so a backend renames its routes itself; deploy the editor and the backend together.

- Chat route: `POST /templates/{template}/ai/generate` → `POST /templates/{template}/ai/chat`, and the route name `generate` → `chat` (`AiRouteName`, `AI_ROUTES`, `readAiRequest`'s `route`). Mount the chat handler at the new path and switch on `case "chat"`.
- Rewrite route: `POST /templates/{template}/ai/rewrite-text` → `POST /templates/{template}/ai/rewrite`, and the route name `rewriteText` → `rewrite`. Mount the rewrite handler at the new path and switch on `case "rewrite"`.
- `AiGenerateBody` → `AiChatBody`; `AI_GENERATE_FIELDS` → `AI_CHAT_FIELDS` (the multipart field names themselves are unchanged).
- Rewrite target language: `AiRewriteRequest.language` → `AiRewriteRequest.targetLocale` (`@templatical/types`), and the same rename in the rewrite body (`AiRewriteBody.targetLocale`, the JSON field a backend reads), `RewritePromptInput.targetLocale`, and the `translate` entry of `REWRITE_PRESET_INSTRUCTIONS`, whose placeholder `{language}` → `{targetLocale}`. A backend reading the body directly reads `body.targetLocale`; `readAiRequest` reads only the new field.
- Route ids: `aiRoutePath(route, { template, message, replayId })` → `aiRoutePath(route, { templateId, messageId, replayId })`, typed by the new exported `AiRouteParams`. `AiRouteMatch.template` → `AiRouteMatch.templateId`, `AiRouteMatch.message` → `AiRouteMatch.messageId`. On `readAiRequest`'s result (`AiWireRequest`), `read.template` → `read.templateId` and, for `undoMessage`, `redoMessage` and `settleReplay`, `read.message` → `read.messageId`. `replayId` is unchanged.
- `createHttpTranslationProvider({ url, headers?, fetch? })` → `createHttpTranslationProvider({ baseUrl, headers?, credentials?, fetch? })`, typed by the new exported `HttpTranslationProviderOptions`, which shares `baseUrl`, `headers` and `credentials` with `HttpAiProviderOptions`. Rename `url` to `baseUrl` (still the base the route is appended to). `headers` also accepts a plain `Record<string, string>`, and `credentials` is passed to `fetch`.
- `walkBlocks` from `@templatical/ai-kit/server` → `collectBlockRecords` (same signature), so it no longer shares a name with `@templatical/quality`'s unrelated `walkBlocks`.
