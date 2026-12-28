---
"@templatical/types": major
"@templatical/core": major
"@templatical/editor": major
"@templatical/ai-kit": major
"@templatical/import-beefree": major
"@templatical/import-chamaileon": major
"@templatical/import-easy-email-pro": major
"@templatical/import-html": major
"@templatical/import-mjml": major
"@templatical/import-stripo": major
"@templatical/import-topol": major
"@templatical/import-unlayer": major
---

Breaking changes:

- Replace `new SdkError(message, statusCode?, code?, details?)` with `new SdkError(message, { statusCode, code, details, cause })`.
- Replace `new ThrottledError(message, retryAfterMs, code?, details?)` with `new ThrottledError(message, { retryAfterMs, code, details, cause })`.
- Replace `error.isNotFound` with `error.statusCode === 404`.
- Replace `error.isUnauthorized` with `error.statusCode === 401`.
- Replace `error.isServerError` with `(error.statusCode ?? 0) >= 500`.
- Refusals formerly thrown as plain `Error` by editor mounting and lifecycle methods now use `SdkError` with `container_not_found`, `invalid_operation`, `not_ready`, or `unmounted`.
- Missing render methods and renderer packages now throw `SdkError` with `render_unavailable`.
- Invalid importer source now throws `SdkError` with `invalid_source`.
- Provider gates and invalid configuration now throw `SdkError` with `provider_disabled`, `not_ready`, or `invalid_config`.
- Invalid AI request input now throws `SdkError` with `invalid_request` in process; its 422 wire response remains `{ message }` without a code. Codeless AI error responses leave `error.code` undefined except 429, which uses `rate_limited`.
- Import `SdkError` as a value and `SdkErrorOptions` as a type from `@templatical/editor`.
