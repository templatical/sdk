---
"@templatical/core": major
---

Breaking changes:

- `@vue/reactivity` is a required peer of `@templatical/core` instead of a runtime dependency. Install `@vue/reactivity@^3.5.0` next to `@templatical/core`; an app that already has `vue` still adds it, because Vue's own copy doesn't satisfy the peer. `@templatical/editor` users need nothing.
