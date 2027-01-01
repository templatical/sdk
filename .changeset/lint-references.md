---
"@templatical/editor": minor
---

`init({ lint: { references } })` controls the "Learn more" links in the Issues panel. `false` hides them, and a function returns your own help URL for each issue, or `null` to hide that issue's link. Without the option each link opens the issue's own `reference`, as before. The editor also exports the `LintIssue` type and the types it uses.
