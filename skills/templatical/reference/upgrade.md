# Upgrading to a newer release

**Read first:** [version-awareness.md](version-awareness.md)
**Consult:** [providers.md](providers.md) when an entry changes a provider
contract · [docs.md](docs.md) for the target release's reference ·
[validate.md](validate.md) for reading the self-check
**Related:** [diagnose.md](diagnose.md) when the app misbehaves after the
upgrade and no changelog entry explains it

Every `@templatical/*` package releases in one fixed group, so an upgrade moves
all of them to the same version. Below 1.0, `minor` can break: a `minor` entry
can remove an export, rename an option or change a default. From 1.0, only
`major` breaks. A range that crosses 1.0 applies each rule to its own side:
every `minor` entry below 1.0 is read as possibly breaking, and above it only
`major` entries break. Breaking changes are applied from the changelog's own
notes, entry by entry, never from memory.

A range from 0.x to 1.x reads the migration guide first:
`https://docs.templatical.com/guide/migrating-to-1.md`. It maps every 1.0
breaking change from old name to new by surface, and gives the order to roll
it out. Then read the `changelog.json` entries in range as per-change detail.

Entries always come from `changelog.json`, which holds every release. Never
read them from the docs changelog page (`/changelog`): from 1.0 it shows only
the current major, and earlier releases move to archive pages.

When the user only asks what an upgrade would involve ("can we take it?",
"what breaks?"), stop after step 4 and report the triage. Edit nothing.

## 1. Installed version

Read the resolved version of every `@templatical/*` dependency from the
lockfile, not the range in `package.json`. When they differ, the oldest is the
installed version, and aligning them is part of the upgrade.

## 2. Target version

The version the user names, or `sdkVersion` from
`https://docs.templatical.com/llms-meta.json` when they ask for the latest.

Compare that `sdkVersion` with the version this skill pins in
[cli.md](cli.md). A pin older than `sdkVersion` means this copy of the skill
predates the latest release: offer `npx skills update templatical` before
anything else. If the user declines, carry on and say in the report that the
self-check ran at an older version than the target. A target the user names
that is older than the pin needs nothing: say the self-check ran at the pin.

## 3. Changelog entries in range

`https://docs.templatical.com/changelog.json` lists every release, newest
first. It runs to several hundred kilobytes, more than a summarizing fetch
tool returns whole, so print only the range with Node (the skill already
requires Node 20+), after the installed version up to and including the
target, oldest first:

```
node -e 'const [from, to] = process.argv.slice(1).map((v) => v.split(".").map(Number));
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
fetch("https://docs.templatical.com/changelog.json").then((r) => r.json()).then(({ versions }) => {
  for (const { version, date, changes } of versions.toReversed()) {
    const v = version.split(".").map(Number);
    if (cmp(v, from) <= 0 || cmp(v, to) > 0) continue;
    for (const c of changes) console.log(`## ${version} (${date}) ${c.level}: ${c.title}\n${c.packages.join(", ")}\n\n${c.body}\n`);
  }
});' <installed> <target>
```

| Field | Holds |
|---|---|
| `versions[].version` | The release |
| `versions[].date` | Its release date, `YYYY-MM-DD` |
| `versions[].changes[].level` | `major`, `minor` or `patch` |
| `versions[].changes[].title` | The entry's first line |
| `versions[].changes[].body` | The rest of the entry, Markdown |
| `versions[].changes[].packages` | The packages whose changelog carries the entry |

## 4. Triage

Read every entry in range. The order below decides what to read first; it
never filters an entry out.

1. In a range that crosses 1.0, the `major` entries of the 1.0 release,
   checked against the migration guide's tables.
2. Entries whose body says `Breaking`, `Removed exports`, removed, renamed,
   now required or no longer. The marker's wording varies from release to
   release, and some breaking entries carry none.
3. The remaining `minor` entries. A category that becomes default-on changes
   what an existing config does without any marker: a `lint` config that turns
   off every category it knew about keeps linting with the new one.
4. The `patch` entries.

For each entry, search the consumer's code for every export, `init()` option,
type, event, CSS class and translation key it names. The entry applies when
its names appear there, or when it changes a default the consumer relies on.
Don't skip an entry because its `packages` are missing from their
`package.json`: the editor installs `@templatical/quality` as an optional
dependency and hands it `init({ lint })`, so an entry filed under quality alone
can change the editor's behaviour. Every other entry is not applicable. List
it as such in the report.

When the range crosses 1.0, or a 1.x service already writes the same template
store: code that reads stored template JSON without the SDK gets no in-memory
migration. Search the consumer's code for the raw keys whose stored form 1.0
changes: `schemaVersion`, a table cell's `content` read as plain text,
`verticalAlign` and `"middle"`, a countdown's `backgroundColor`, a wrapper's
`borderRadius`, and colour values compared as written. Also search for:

- provider code that stores saved blocks or templates (a `savedBlocks` or
  `templates` provider and the backend routes behind it). It must persist
  `schemaVersion` and return it unchanged, and return `0`, never `null`,
  for an entry stored before 1.0; see the saved-blocks entry in
  [providers.md](providers.md). A store that drops it re-runs the migration
  on every load and escapes table cells again;
- URL and query contracts derived from stored fields, such as a countdown
  image URL whose query names `backgroundColor`. Emails already sent keep
  their URLs, so the endpoint keeps accepting the old key next to the new one.

This search is read-only
and part of triage, also when the user only asks what breaks. For each hit
outside an `@templatical/*` call, the proposal carries the guide's fix from
"Code that reads templates without the SDK": read both shapes, or pass the JSON
through `migrateTemplate(json).content` first. No migration rewrites colours,
so a colour comparison normalises both sides whatever the `schemaVersion`. Then
ask which other services, repositories or scripts read the stored templates (a
backend renderer, a countdown image endpoint, search indexing, reports,
exports). You can only search the codebase you run in: name each one they list
in the report as not checked.

When the code imports an export the target moved to an `@templatical/*/internal`
entry, or removed, and the entry names no public replacement, propose copying
the function into the consumer's own code and tell the user to raise it
upstream as an issue on `templatical/sdk`. Never import from
`@templatical/*/internal`: it isn't covered by semver and can change in any
release.

## 5. Proposal

Before editing anything, list:

- one install command, in the consumer's own package manager, that moves every
  `@templatical/*` dependency to the exact target version;
- for each applicable entry, its version and title, the file and line it
  touches, and the replacement its note names, quoted;
- the entries the note alone doesn't resolve, with what is unclear.

Apply entries oldest first. When a later entry changes something an earlier one
introduced, the code ends at the target's API: read the target's source at
`https://raw.githubusercontent.com/templatical/sdk/v<target>/<path>`, or its
docs through [docs.md](docs.md). Never read `main`, which can hold unreleased
source.

Then wait for a go-ahead. An upgrade edits an existing codebase, so the rule in
[scaffold.md](scaffold.md) applies: nothing changes unannounced.

## 6. Stored templates

Fields join the template model with a runtime fallback, so templates saved by
an older release keep loading in the editor and rendering the same. The schema
can still require a field that such a template predates, and `validate` then
exits `1` with `must have required property '<field>'` on an email that
renders fine.

When the template has no `schemaVersion`, or one older than the target's,
run `migrate` on it (below) and validate again; never add a field to it by
hand, because a migration step can rename a field (`backgroundColor` becomes
`digitBackgroundColor`) or rewrite a value, which a hand edit gets wrong.

For a template already at the target's `schemaVersion`, find the entry that
made the field required. When its note
names the value the runtime uses for content stored before the field existed,
add that value and validate again. Use the fallback value, not a factory default
for new templates, which can differ: the fallback keeps the email as it
rendered. Change only the templates the user handed you. Rewriting their stored
templates in bulk needs their go-ahead.

A 0.x → 1.x upgrade changes stored data: the first save by 1.0 code
migrates a template to `schemaVersion` 1, and its table cells become HTML that
a 0.x stack misreads. Say so in the proposal, with the guide's order: back up
stored templates before any 1.0 code writes one, and upgrade the editors of
anyone working on tables before the backend, because a 1.0 backend refuses an
older editor's table patch and the edit is dropped.

A template stored before 1.0 has no `schemaVersion`. Every SDK entry point
migrates it in memory, so it needs no change to keep working, and `validate`
reports that migration in `data.migratedFrom` and on stderr in both modes,
not as an issue. When the host validates stored JSON
against the schema, which requires the field, migrate the files the user
handed you:
```
npx -y @templatical/template-tools@0.67.8 migrate <file> --write
```
Exit `1` means the file can't be migrated; read the message to say why, and change nothing. `schemaVersion N … reads up to M` means a newer SDK wrote it; `Invalid schemaVersion` means the field isn't a non-negative integer; a missing `blocks` array means it isn't template content.

Any other structural error is not covered by this playbook. Report the template
and its `data.issues`, and change nothing. Read `ok`: it is false on exit 1,
and `data` still holds `{ valid, issues }`. An error-severity lint issue is a
finding about the content, not the upgrade: report it with its `suggestion`, as
[validate.md](validate.md) does.

## 7. Self-check

1. **Their typecheck and their build**, through their own scripts. A type error
   that names a symbol from an applied entry means its replacement is
   incomplete.
2. **Stored templates through the target's validator:**
   ```
   npx -y @templatical/template-tools@0.67.8 validate <file> --json
   ```
   Use templates the app actually stores: an export from their database, the
   fixture, seed and preset files, or `editor.getContent()` saved to a file.
   Validate every one of them, not a sample. Act on the exit code as
   [cli.md](cli.md) defines it. Before calling a failure a regression, run the
   same files through the installed version's CLI and compare each error
   finding by file, `ruleId` and `path` or `blockId`, and by its message when
   one rule reports several failures at one place. Only an error that matches
   one the installed version reports was already there and is a finding about
   the content, not the upgrade; a shared `ruleId` alone is no match.
3. **Their dev server**, with its console and network read for errors, as in
   [scaffold.md](scaffold.md).

## 8. Report

For each entry in range: applied, not applicable, or needs the user. Name what
you could not verify, such as a template you had no copy of or a service
that reads stored templates outside this codebase. Don't touch git:
the changes are the user's to review and commit.
