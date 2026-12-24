---
"@templatical/core": major
"@templatical/editor": patch
---

Breaking changes:

- `@vue/reactivity` is a required peer of `@templatical/core` instead of a runtime dependency. Install `@vue/reactivity@^3.5.0` next to `@templatical/core`. In a Vue app, install the version your `vue` uses, so Vue and core share one reactivity instance; Vue's own copy doesn't satisfy the peer by itself. `@templatical/editor` users need nothing.

Fixes:

- `@templatical/core` no longer imports `vue` at runtime or in its type declarations. `useComments`, `useSavedBlocks` and `useVersionHistory` imported `vue`, which core never declared, so a headless install without `vue` failed when the module loaded.
- `useCommentListener` re-subscribes after a template change in a microtask, so a `subscribe` that throws or changes the template can't interrupt `load()`. A new optional `onError` option receives an error `subscribe` throws (without it the error is logged), and events from a replaced subscription are ignored. The editor passes its own `onError` to it.
