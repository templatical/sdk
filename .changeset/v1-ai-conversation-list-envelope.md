---
"@templatical/types": major
"@templatical/editor": major
"@templatical/ai-kit": major
---

Breaking changes:

- `AiConversationProvider.list(templateId)` resolving to `AiChatMessage[]` is replaced by `list(templateId, params?: AiConversationListParams)` resolving to `AiConversationListResult`, `{ messages: AiChatMessage[]; nextCursor?: string }`. A provider you wrote yourself returns `{ messages }` instead of the array. The editor reports a provider that still resolves a bare array as `ai_provider_error` ("conversation.list must resolve to { messages, nextCursor? }."), and `runAiProviderConformance` fails it.

`AiConversationListParams` is `{ limit?: number; cursor?: string }`, the same shape as `versionHistory.list`'s params. The editor loads one page: it calls `list` with no params and ignores `nextCursor`. Headless callers pass `nextCursor` back as `cursor`. Both types are exported from `@templatical/types`.

`createHttpAiProvider` sends `limit` and `cursor` as query parameters of `GET …/conversation-messages` and reads an optional string `nextCursor` beside `data`; a backend that returns `{ data }` alone needs no change. `readAiRequest` returns the parsed `params` for that route, refusing a `limit` that isn't a positive integer or a `cursor` over 1,000 code points with `invalid_request`. The mock provider pages its in-memory history by `limit` and `cursor`.
