---
"@templatical/types": major
"@templatical/core": major
"@templatical/editor": major
---

Breaking changes:

- Code that calls a `CollaborationProvider`'s `join` itself (a test, or a headless wrapper) must pass `signal` too: `join(templateId, { sessionId, signal: controller.signal }, handlers)` with an `AbortController`. Implementations of `join` need no change.
- A rejected `join` for the open template now sets the editor's connection to `offline` before it reaches `onError`; it used to leave the connection as it was.

`CollaborationProvider.join` now receives `signal: AbortSignal` in its session argument, typed as the new `CollaborationJoinSession` (`{ sessionId, signal }`), exported from `@templatical/types` and `@templatical/editor`. The editor aborts it when it no longer wants that join's result: it closed the template (it loads another, or is destroyed), or it called `join` again for the same template after a reconnect. A provider still opening its realtime connection can close it and skip its remaining requests; the editor ignores the rejection that follows. A replaced join's late result is discarded, so the newest join's state and `leave()` always win. An abort for a closed template can still arrive just after `join` resolves, and the editor then calls `leave()` as well, so the two must be safe together. Providers that ignore `signal` keep working.
