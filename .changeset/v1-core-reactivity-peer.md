---
"@templatical/core": major
---

Breaking changes:

- `@vue/reactivity` is a required peer of `@templatical/core` instead of a runtime dependency. Install `@vue/reactivity@^3.5.0` next to `@templatical/core`. In a Vue app, install the version your `vue` uses, so Vue and core share one reactivity instance; Vue's own copy doesn't satisfy the peer by itself. `@templatical/editor` users need nothing.
