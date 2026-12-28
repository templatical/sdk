---
"@templatical/template-tools": major
"@templatical/quality": major
---

Breaking changes:

- `--json` output is now `{ ok, version: 1, data?, error? }` (read `data` for what the command printed before). `ok` is `true` exactly when the exit code is 0. `error` is `{ code, message }` with `usage` (exit 2), `missing_dependency` (exit 3), `invalid_input` (exit 1) or `internal` (exit 2), and it never appears beside `data`.
- `validateTemplate(content, definitions)` → `validateTemplate(content, { definitions })`.
- `ValidationResult.errors: string[]` → `issues: ValidationIssue[]`. `valid` is false when any issue has severity `error`.
- `import --out name` → `import --out .templatical/name.json`. `--out` is a path relative to `--cwd` or absolute for every command. The default without `--out` stays `.templatical/<input basename>.json`.
- An empty operand on a flag that takes a value (`--out=`, `--out ""`, and the same form for every other value flag) is a usage error (exit 2, `error.code` `usage`), the same as omitting the operand.
- `import --json` counts → `data.report` is the full `ImportReport` (`entries`, `warnings`, `summary`), plus `data.format`, `data.file` and `data.customFonts`.
- `validate --json` `{ valid, errors, issues }` → `data` `{ valid, issues }` with structural and lint issues in one list.
- `localization.merge-tags-differ` severity `warning` → `error`. `validate` no longer special-cases that rule id; exit 1 follows from error-severity issues only.
- Custom-block ajv issues `ruleId: "schema"` → `schema.<keyword>` (`schema.type`, `schema.required`, …). Hand-written `dataSource` issues stay `ruleId: "schema"`.
