---
"@templatical/types": minor
"@templatical/core": minor
"@templatical/editor": minor
---

`CollaborationProvider.join` now receives `signal: AbortSignal` in its session argument, typed as the new `CollaborationJoinSession` (`{ sessionId, signal }`), exported from `@templatical/types` and `@templatical/editor`. The editor aborts it when it closes the template (it loads another, or is destroyed) before `join` resolves, so a provider still opening its realtime connection can close it and skip its remaining requests; the editor ignores the rejection that follows. A `join` that has resolved is never aborted: `leave()` ends it as before. Providers that ignore `signal` keep working.

Breaking changes:

- Code that calls a `CollaborationProvider`'s `join` itself (a test, or a headless wrapper) must pass `signal` too: `join(templateId, { sessionId, signal: controller.signal }, handlers)` with an `AbortController`. Implementations of `join` need no change.
