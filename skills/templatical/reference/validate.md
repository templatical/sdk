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
npx -y @templatical/template-tools@0.67.5 validate <file> --json
```

## Reading the result

`--json` is not optional here — structured output is what removes the guesswork
from prose.

| Exit | Means | Do |
|---|---|---|
| `0` | Valid, with no error-severity lint | Report warnings and info without treating them as failure |
| `1` | Invalid structure or any `severity: "error"` lint issue, or `localization.merge-tags-differ` | Fix `errors[]` for structure or error-severity `issues[]` for lint; output can still say `valid: true` |
| `2` | Misuse or a broken tool, including an exception inside quality lint | A file the JSON parser cannot read arrives here too — check it parses before blaming the template |
| `3` | A missing optional dependency | Not a validation result. Install what it names and re-run |

`valid: true` alone does not mean exit 0. Act on the exit code as the command's result. Usage and tool errors (2, 3) go to stderr without a result document, even with `--json`.

## Lint severity

`issues[]` is the quality lint — accessibility, structure, links, deliverability, compatibility, localization — each `{ blockId, ruleId, category, severity, message, suggestion, reference }`, optionally with `excerpt`, `clients` and `fix`, with severity
`error`, `warning` or `info`. Structural failure or any error-severity lint issue
returns exit 1. Warnings and info are advisory except for `localization.merge-tags-differ`, which causes exit 1. A missing preheader
(`info`) is worth one mention; a `warning` is worth fixing before the user sends.
`valid` reports structural validity only; error-severity lint can fail the command
while `valid` remains `true` and `errors[]` stays empty.
`deliverability.*` issues are warning or info advice in this CLI and never
cause exit 1.

For compiled size, run `npx -y @templatical/template-tools@0.67.5 validate <file> --html --json`. Read `htmlBytes` and any `compat.gmail-clipping` warning. This flag needs the optional `mjml` peer; if it is missing, exit `3` with an install hint and no JSON. `compat.*` issues are warning/info for template validation and never cause exit `1` by themselves. Each lint issue supplies `suggestion` and `reference`; use them when repairing the template.

For language versions, follow [localize.md](localize.md). An unknown locale exits 1 with `unknown_locale` on stderr and no result document, including with `--json`; missing/empty `--locale` values exit 2. For custom `text` and `textarea` translations, pass `--definitions definitions.json`, a JSON array of `CustomBlockDefinition`, to `validate` and `render`. The same definitions reach structural validation, quality lint and `validate --html` rendering; invalid definitions exit 2. The library route remains `validateTemplate(content, definitions)` and `lintTemplate(content, { customBlocks: definitions, contentLocale: "de" })`, followed by rendering with `renderCustomBlock` and `getCustomBlockStylesheet`.
