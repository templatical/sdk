# validate — check a template, and read the result

**Before:** [cli.md](cli.md), for the exit-code contract
**After:** on failure, back to [build.md](build.md) or [edit.md](edit.md) to fix
what it named
**Related:** [export.md](export.md) refuses to be useful on an invalid template,
so this always runs first

Run it on every template before you hand it back, and whenever the user asks
whether one is correct. It reads a file, so the template is on disk first: a
new template is its fresh working file, and a regenerated document for an
existing file is a draft under `.templatical/drafts/` that replaces the working
file only after it passes (see [working-files.md](working-files.md)).

```
npx -y @templatical/template-tools@0.67.10 validate <file> --json
```

## Reading the result

`--json` is not optional here — structured output is what removes the guesswork
from prose.

| Exit | Means | Do |
|---|---|---|
| `0` | Valid, with no error-severity lint | Report warnings and info without treating them as failure |
| `1` | Invalid structure or any `severity: "error"` lint issue, or a file it can't read or parse | With `data`: read `data.issues` and fix every `error`. With `error` (`invalid_input`, no `data`): read `error.message`, fix the file and re-run. `ok` is false either way |
| `2` | Misuse or a broken tool, including an exception inside quality lint | `error.code` is `usage` or `internal` |
| `3` | A missing optional dependency | `error.code` is `missing_dependency`. Install what `message` names and re-run |

`ok` is `true` exactly when the exit code is 0. Read `data` (`data.valid`, `data.issues`, and `data.htmlBytes` with `--html`). `error` is one of `usage`, `missing_dependency`, `invalid_input` or `internal`, and it never appears beside `data`. An exception inside quality lint is `internal` with no `data`.

## Lint severity

`data.issues` holds structural issues when the template is structurally invalid: each `{ ruleId, severity: "error", message, path }`, where `ruleId` starts `schema.` or `localization.` and `path` is a JSON Pointer to the field. Fix those first; lint doesn't run until they are gone. Otherwise `data.issues` is the quality lint — accessibility, structure, links, deliverability, compatibility, localization — each `{ blockId, ruleId, category, severity, message, suggestion, reference }`, optionally with `excerpt`, `clients` and `fix`, with severity
`error`, `warning` or `info`. Structural failure or any error-severity lint issue
returns exit 1. Warnings and info are advisory. `localization.merge-tags-differ` is severity `error`, so it exits 1 with `data.valid` false. A missing preheader
(`info`) is worth one mention; a `warning` is worth fixing before the user sends.
`data.valid` is false when any issue in that list has severity `error`, structural or lint, and that is exit 1.
`deliverability.*` issues are warning or info advice in this CLI and never
cause exit 1.

For compiled size, run `npx -y @templatical/template-tools@0.67.10 validate <file> --html --json`. Read `data.htmlBytes` and any `compat.gmail-clipping` warning. This flag needs the optional `mjml` peer; if it is missing, exit `3` with `error.code` `missing_dependency` and the install hint in `message`. `compat.*` issues are warning/info for template validation and never cause exit `1` by themselves. Each lint issue supplies `suggestion` and `reference`; use them when repairing the template.

For language versions, follow [localize.md](localize.md). An unknown locale exits 1 as `invalid_input` (`unknown_locale` in `error.message` with `--json`, on stderr in human mode) with no `data`. Missing or empty `--locale` values exit 2 (`usage`). For custom `text` and `textarea` translations, pass `--definitions definitions.json`, a JSON array of `CustomBlockDefinition`, to `validate` and `render`. The same definitions reach structural validation, quality lint and `validate --html` rendering; invalid definitions exit 1 (`invalid_input`). The library route remains `validateTemplate(content, { definitions })` and `lintTemplate(content, { customBlocks: definitions, contentLocale: "de" })`, followed by rendering with `renderCustomBlock` and `getCustomBlockStylesheet`.
