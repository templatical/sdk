---
"@templatical/types": major
"@templatical/core": major
"@templatical/editor": major
"@templatical/ai-kit": major
"@templatical/template-tools": major
---

Breaking changes:

- Error code `ai_output_invalid` → `invalid_ai_output`, in `SdkErrorCode`, `AiErrorCode`, `AI_ERROR_STATUS` (still 422) and `AI_ERROR_MESSAGES`. A backend sends `code: "invalid_ai_output"`, and code that compares `error.code` compares against the new string.
- `OperationError` extends `SdkError` instead of `Error`, so `error instanceof SdkError` also catches the operations engine's refusals. `code` stays typed `OperationErrorCode`, and `opIndex` and `blockId` are unchanged; `statusCode` is `undefined`. Code that checks `instanceof SdkError` before `instanceof OperationError` now takes the `SdkError` branch for engine refusals: check `OperationError` first.
- `new CollaborationConflict(message, { code, status })` → `new CollaborationConflict(message, { code, statusCode })`, matching `SdkError.statusCode`. The read side is unchanged: `conflict.statusCode`.
