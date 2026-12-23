---
"@templatical/quality": major
"@templatical/editor": major
"@templatical/template-tools": major
---

Breaking changes:

- `LintOptions.accessibility` → `LintOptions.a11y`; `AccessibilityLintOptions` → `A11yLintOptions`.
- `LintOptions.links` → `LintOptions.link`; `LinksLintOptions` → `LinkLintOptions`.
- `LintOptions.compatibility` → `LintOptions.compat`; `CompatibilityLintOptions` → `CompatLintOptions`.
- Per-category `<category>.rules` → top-level `LintOptions.rules`, keyed by the exported `RuleId` union. The `runQualityLint` options contract in `@templatical/template-tools` takes this same replacement.
- `LintOptions.locale` → `LintOptions.messageLocale`; `contentLocale` still selects the content language.
- `LintIssue` now requires `category: LintCategory`, where `LintCategory` is the exported union of the six rule prefixes.
- Editor `init({ lint: { disabled: true } })` → `init({ lint: false })`. Use the exported `EditorLintOptions` for editor lint configuration; it omits editor-owned locale, custom-block, and merge-tag fields. Headless `LintOptions.disabled` remains available.
