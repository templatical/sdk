---
"@templatical/types": major
"@templatical/editor": major
"@templatical/ai-kit": major
---

Breaking changes:

- `AiConversationProvider.list(templateId)` resolving to `AiChatMessage[]` is replaced by `list(templateId, params?: AiConversationListParams)` resolving to `AiConversationListResult`, `{ messages: AiChatMessage[]; nextCursor?: string }`. A provider you wrote yourself returns `{ messages }` instead of the array. A call without `limit` is unpaged: it must resolve every message and no `nextCursor`; the editor always calls `list` that way. The editor reports a provider that still resolves a bare array as `ai_provider_error` ("conversation.list must resolve to { messages, nextCursor? }."), and `runAiProviderConformance` fails it, as well as one that returns `nextCursor` for an unpaged call.
- `AiWireRequest` for the `conversationMessages` route has a required `params` (`{ limit?, cursor? }`). Code that constructs one passes `params: {}` for an unpaged read.

`AiConversationListParams` is `{ limit?: number; cursor?: string }`, the same shape as `versionHistory.list`'s params. With `limit`, a provider returns at most that many messages (fewer is fine) and a `nextCursor` when more remain, which the caller passes back as `cursor`. Both types are exported from `@templatical/types` and `@templatical/editor`.

`createHttpAiProvider` sends `limit` and `cursor` as query parameters of `GET …/conversation-messages` and reads an optional string `nextCursor` beside `data`; a `nextCursor` on an unpaged response is an `ai_provider_error`. A backend that returns `{ data }` alone needs no change. `readAiRequest` returns the parsed `params` for that route, refusing a `limit` that isn't decimal digits from 1 to 999,999,999 without a leading zero, or a `cursor` over 1,000 code points, with `invalid_request`; a backend that uses it issues cursors of at most 1,000 code points. The mock provider pages its in-memory history by `limit` and `cursor` and rejects a `limit` that isn't a positive integer.
