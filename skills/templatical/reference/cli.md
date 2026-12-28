# Requirements

**Phase island.** Read once per session, before the first command. Every other
playbook assumes it and none repeat it.
**Related:** [working-files.md](working-files.md) — where templates live.

**Every command below runs through one pinned CLI, and the invocation always
starts the same way:**
```
npx -y @templatical/template-tools@0.67.10 validate <file> --json
```
`npx`, then `-y`, then the package name pinned to an exact version, is the
fixed prefix — identical for `validate`, `render`, `edit`, `migrate`, `import`,
`live`, `strings` and `list`; only the subcommand and its own flags change after it. Copy that
prefix exactly: no reordering, no requoting, and never `@latest` in its
place — pinning is what keeps this skill's `reference/schema.json` from ever
disagreeing with the CLI's own block model, since a release moves both
together. `-y` is required: without it, npx's first-fetch confirmation
prompt stalls the turn with no visible cause. If the installed SDK is newer
than this pin, follow [version-awareness.md](version-awareness.md).

**Node 20+ and network access — for everything, not just live mode.** `npx`
fetches the pinned CLI package from npm the first time it's run at that
version, then npm caches it; after that, no network round trip is needed
until the pin changes at a future release. **Nothing is installed into the
user's project** — no `package.json` edit, no lockfile change, no
`node_modules` entry. `npx` runs the package straight from npm's cache. That's
the property to reassure a wary user about first.

Two commands may each ask for **one** additional install, and the CLI prints
the exact command when it does:

- `render --format html` and `validate --html` need the `mjml` package.
- `import` needs the converter for the source format.

**The exit code says which situation you're in — read it, don't guess from
the output:**

| Exit | Meaning |
|---|---|
| `0` | Succeeded. `validate` may still report lint warnings. |
| `1` | The template is invalid, or `strings import` rejected fields (accepted fields are still written). |
| `2` | The command was misused (`usage`), or the tool broke (`internal`). An unreadable file is exit 1, not this row. |
| `3` | An optional package above is missing. Install it, then re-run — not a bug. |

`deliverability.*` and `compat.*` issues are warning or info advice in the default CLI
configuration. They never cause exit 1; structural errors and error-severity
lint issues do. `localization.merge-tags-differ` is severity `error`, so `validate --locale` exits 1 with `data.valid` false. Missing and stale translations alone are advisory; see [localize.md](localize.md).

## JSON

`--json` prints exactly one line on stdout:

`{ "ok": boolean, "version": 1, "data"?: …, "error"?: { "code": string, "message": string } }`

`ok` is `true` exactly when the exit code is 0. Read `data` for the result, including when `validate` found problems (`ok` false, exit 1, no `error`). `error` is present only when there is no result, and `data` and `error` never appear together.

| `error.code` | Exit | When |
|---|---|---|
| `usage` | 2 | Bad flags or arguments |
| `missing_dependency` | 3 | An optional peer such as `mjml` or an importer is missing. `message` keeps the install hint |
| `invalid_input` | 1 | A file the command cannot read, or cannot parse as JSON or as the format it was told |
| `internal` | 2 | Anything else, including an exception inside quality lint. There is no `data` |

Human mode writes the same message on stderr and leaves stdout empty.

When a prerequisite is absent, say so plainly with the fix and fall back to a
mode that works — no Node, too old a version (`node -v`, then
<https://nodejs.org>), or no network blocks everything; no background process
or reachable port (a hosted, server-side sandbox) blocks only [live
mode](live.md), and build mode is unaffected.

`validate <file> --html --json` compiles the rendered email and adds exact UTF-8 `htmlBytes` plus a `compat.gmail-clipping` warning above 90 KiB. It requires `mjml`: a missing peer is exit `3`, `error.code` `missing_dependency`, with the install hint in `message`. Compatibility warning/info never changes a valid template to exit `1`.

If quality lint itself throws during `validate`, the command exits 2 with `error.code` `internal` and no `data`. Human mode writes the diagnostic on stderr.

## Languages

`validate` and `render` take `--locale <tag>` to check or render one language
version; `import` takes `--default-locale <tag>` for a source that declares no
default language (an invalid tag exits 2; a declared language that isn't a tag,
such as `{{lang}}`, is ignored with a warning). A template's default language changes through `edit`, like
every operation:

```bash
npx -y @templatical/template-tools@0.67.10 edit template.json --op '{"op":"setDefaultLocale","locale":"de"}' --json
```

A refused operation exits `2` (`usage`) and writes nothing. Human mode puts `Operation N (op) was refused: <code> — <reason>`
on stderr and leaves stdout empty. With `--json` that message is `error.message` and stderr stays empty. When the engine names a block, the message ends with `Block: "<id>".`
(unless the reason already holds the id in double quotes). `setDefaultLocale` refused for hidden
blocks names the first one, for example
`1 block is hidden in "de". Show it before making it the default. Block: "title_1".`

The workflow, its gap and hidden-block checks, and the `strings` round trip
below are in [localize.md](localize.md).

## Strings

For a saved template with German in `settings.locales`, export its missing/stale fields, edit each entry’s `text`, then import:

```bash
npx -y @templatical/template-tools@0.67.10 strings export template.json --locale de --out strings.de.json --json
npx -y @templatical/template-tools@0.67.10 strings import template.json strings.de.json --json
npx -y @templatical/template-tools@0.67.10 validate template.json --locale de --json
```

The file is `{ "templatical": "strings/1", "sourceLocale": "en", "targetLocale": "de", "strings": [] }`. Its `LocaleString` entries have `id`, `format: "html" | "text"`, masked `source`, `sourceHash` and optional masked `text`. Keep the ids and hashes. An entry without `text` is skipped and listed in `skipped` below; empty `text` is applied only when the source has no placeholders, otherwise it is rejected as `tags_changed`. A stale entry has no `text`: its stored translation is in `previous` (masked like `source`), which import never reads, so write a new `text` from the current `source` or the entry stays stale. Tokens are regenerated from current defaults and are not stored in the file.

Both commands refuse the template's default language: `--locale` naming it, or a file whose `targetLocale` names it, exits `1` as `invalid_input` (the message is `error.message` with `--json` and there is no `data`; human mode writes it on stderr). Import exits `2` (`usage`) and writes nothing when the file's `sourceLocale` isn't the template's default language (for example after `setDefaultLocale`); export again.

- `--only gaps|all` selects export fields (default `gaps`: missing and stale); `--block <id>` restricts export to one block.
- `--syntax liquid|handlebars|mailchimp|ampscript` selects the editor’s preset (default `liquid`).
- `--definitions <file>` loads a JSON array of `CustomBlockDefinition` for custom `text`/`textarea` fields; also supported by `validate`, `render` and `edit`. For `edit` with `setDefaultLocale`, it captures custom text paths in the operation so the former default keeps current copies of custom gaps; without definitions or explicit `customTextFields` metadata, only existing custom text entries identify those fields. Each definition is checked with `validateCustomBlockDefinition`. Render and `validate --html` use each type’s Liquid template and stylesheet. Liquid is a hard dependency; it has no optional-install exit 3.
- `--do-not-translate <file>` loads a JSON array of at most 500 protected terms, each 1–100 characters after trimming. Matching is case-sensitive, longest first, non-overlapping, in text and HTML attribute values; boundaries are characters other than Unicode letters, numbers or `_`.
- `--out <file>` is a path, relative to the working directory or absolute. Export defaults to stdout: human mode prints the strings file, and `--json` puts that file in `data`. With `--out <file> --json`, `data` is `{ file, sourceLocale, targetLocale, count }` and human stdout stays empty. Import defaults to overwriting the template; use `--out` to preserve the input.

Use the same syntax, definitions and protected terms for export/import. Preserve every `<x id="n"/>` (text) and `__xn__` (HTML attributes) exactly once, sharing one sequence per field. Import checks placeholders, unmasks, then rejects unsafe markup as `unsafe_html`:

- `html` strings: allowed tags `p`, `strong`, `b`, `em`, `i`, `u`, `s`, `a`, `br`, `span`, `sub`, `sup`, `mark` (merge/logic chips included). Any `on*` attribute, a string ending inside a tag, and a comment, CDATA section, declaration or processing instruction the field's default doesn't contain byte for byte are refused.
- `style` attributes in `html` strings: every `style` value, on any element, must equal a `style` value in the field's default, byte for byte and as written; unlike Translate in the editor, import doesn't decode character references first, so `AT&#38;T` is refused for a default `AT&amp;T`. A new or changed value is refused as `unsafe_html`; moving, dropping or having no styles passes.
- URL attributes follow the editor sanitizer (`sanitizeHtml`): only `href`, `xlink:href`, `background`, `poster` and `src`, from `HTML_URL_ATTRIBUTES`, are checked as URLs. Decode references, remove tab/LF/CR, strip leading control characters and spaces, and remove trailing whitespace; these attributes may be empty, relative, `#…`, or use `http:`, `https:`, `mailto:`, `tel:`, `ftp:`, `ftps:`, `sms:`, `xmpp:` or `cid:`. Only `src` may also be a `data:image/` URL of type `png`, `jpeg`, `jpg`, `gif`, `webp` or `svg+xml` followed by `;` (for example `data:image/png;base64,…`). Any other scheme is refused, including `javascript:`, `vbscript:`, `data:` and `file:`. `srcdoc`, `ping`, `formaction` and `action`, from `HTML_FORBIDDEN_ATTRIBUTES`, are always refused, even when empty or using `https:`. Tags and `on*` handlers are checked separately.
- `text`-format strings (custom-block `text`/`textarea` included): every tag, comment, CDATA section and declaration must also be in the field's default, byte for byte. A `<` directly before a letter reads as a tag, so `a<b` is refused unless the default has it; write `a < b` with a space. The human output adds that hint under the entry, and the `--json` rejection stays `{ id, reason }`.

Import's `--json` `data` is `{ applied, rejected: [{ id, reason }], skipped: [{ id, reason }], file }`. Read `ok`: it is false when any field was rejected. `skipped` lists every entry without `text`: `reason` is `"stale"` when its field is out of date and `"missing"` otherwise; human output prints a `Skipped <id>: <reason>` line each, and a skip doesn't change the exit code. Rejection reasons: `stale` (default changed after export), `tags_changed`, `unknown_field`, `not_translatable`, `unsafe_html`. Accepted fields are validated and written even with rejections. Exit `0` means nothing was rejected; exit `1` means partial or complete rejection, with the result in `data` and no `error`. Export exits `0`. An unknown locale exits `1` as `invalid_input` (`unknown_locale` in `error.message` with `--json`, on stderr in human mode) with no `data`. The default language exits `1` as `invalid_input` with no `data`. Missing arguments and a file from another default language exit `2` (`usage`). An unreadable or invalid strings file, or invalid definitions or term files, exit `1` (`invalid_input`). Inspect `data.rejected` and run `validate --locale de` afterward; warnings alone can still exit `0`.

Fetch `api/template-tools` through [docs.md](docs.md) for the full contract and [localize.md](localize.md) for the localization workflow.
