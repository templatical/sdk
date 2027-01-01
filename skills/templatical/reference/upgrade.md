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
anything else. If the user declines, carry on with this copy, but never
migrate, validate or export strings at its pin: in every `migrate`, `validate`
and `strings export` command of steps 6 and 7, replace the version after `@templatical/template-tools@` with
the target. The target's migrations and schema decide what a stored template
must look like, and an older CLI reads it by older rules. Say in the report
that the playbook itself predates the target. A target the user names that is
older than the pin also replaces the version: the self-check runs at the
target.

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
  if (!versions.some(({ version }) => cmp(version.split(".").map(Number), to) === 0)) {
    console.error(`No changelog entry for ${process.argv[2]}: stop triage.`); process.exit(1);
  }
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

When the script prints `No changelog entry for <target>`, the target isn't in
`changelog.json` yet (a release still being published, or a version that
doesn't exist). Stop and tell the user. Never triage from an empty or partial
range: no output is not "nothing changed".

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
  their URLs, so the endpoint keeps accepting the old key next to the new one;
- colour validation on those URLs and endpoints. A 1.0 editor stores an edited
  colour as `#rrggbb`, `rgba(r, g, b, a)` or `transparent`, so an endpoint
  that accepts only hex answers 400 for a transparent colour. When the
  target is 1.1 or newer and the code is JavaScript or TypeScript, propose `parseColor` from
  `@templatical/types`. Otherwise propose copying its grammar
  (`packages/types/src/color.ts` at the target's tag), as the countdown
  example's `colors.ts` does.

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

`parseFontFamilies`, `formatFontFamilies`, `isGenericFontFamily`, `parseColor`
and `migrateBlocks` are public on `@templatical/types` from 1.1, whatever the
1.0 entries say: for that target or a newer one, keep or propose that import.

When the code imports any other export the target moved to an `@templatical/*/internal`
entry, or removed, and the entry names no public replacement, propose copying
the function into the consumer's own code and tell the user to raise it
upstream as an issue on `templatical/sdk`. Never import from
`@templatical/*/internal`: it isn't covered by semver and can change in any
release.

## 5. Proposal

Before editing anything, list:

- one install command, in the consumer's own package manager, that moves every
  `@templatical/*` dependency to the exact target version. For packages installed
  from `file:` tarballs, Yarn 1 serves a cached copy when a tarball is replaced
  under the same name, so also list `yarn cache clean` and the removal of their
  lockfile entries, to run before the install once the user agrees;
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

`validate` exiting `0` on such a file, with `data.migratedFrom` set and a
stderr note naming `templatical migrate`, checked the document after an
in-memory migration, not the bytes on disk: the stored JSON still fails the
1.0 schema. When the host validates stored JSON, the stored bytes must be the
output of `migrateTemplate` or `templatical migrate --write`, which rewrites
table cells, `verticalAlign` and `digitBackgroundColor` together. Never store
hand-renamed fields.

For a template already at the target's `schemaVersion`, find the entry that
made the field required. When its note
names the value the runtime uses for content stored before the field existed,
add that value and validate again. Use the fallback value, not a factory default
for new templates, which can differ: the fallback keeps the email as it
rendered. Change only the templates the user handed you. Rewriting their stored
templates in bulk needs their go-ahead.

A 0.x → 1.x upgrade changes stored data: the first save by 1.0 code
migrates a template to `schemaVersion` 1, and its table cells become HTML that
a 0.x stack misreads. Say so in the proposal, with the guide's order:

- back up stored templates and saved blocks before any 1.0 code writes one,
  and before any collaborative open: a 1.0 editor with collaboration sends
  the migration as a `setContent` batch without a user edit;
- when `collaboration` is configured, deploy the backend's operations engine
  and storage together with the editors, at a time when no one edits in a 0.x
  editor. Either order alone loses edits. Editors first: a 0.x engine drops
  the migration batch's `schemaVersion`, so the template is stored escaped but
  unversioned and the next 1.0 load escapes its cells twice. Backend first: a
  1.0 backend reads a 0.x editor's batch as version 0 and refuses its patch to
  a table, to a section's `hero` or to a countdown's `backgroundColor`, and
  any language path through a wrapper's `children`; the editor drops that
  edit;
- during that window the backend reads a batch without `schemaVersion` as
  `0` and one without `origin` as `"edit"`:
  `req.body.schemaVersion ?? 0` and
  `req.body.origin ?? "edit"`. Never pass the missing field on:
  `applyOperations` reads an absent or `undefined` `schemaVersion` as the
  current version and applies a 0.x patch unchecked. Once every editor runs
  1.0, it refuses a batch that misses either;
- a `savedBlocks` store that receives a `content` patch without
  `schemaVersion` (a 0.x editor) stores it as version 0 only while the entry
  is still at version 0, and refuses it when the entry is already at version
  1, or its escaped cells are escaped twice on the next load;
- when `ai` or `translation` is configured, deploy the host's 1.0 AI routes
  together with the editor (the `Templatical-Session` header, the translate
  route, `done` events carrying `kind`) and check the wire once both run.

A template stored before 1.0 has no `schemaVersion`. Every SDK entry point
migrates it in memory, so it needs no change to keep working, and `validate`
reports that migration in `data.migratedFrom` and on stderr in both modes,
not as an issue. Rewrite stored data only when the storage itself needs it:
something reads the JSON without the SDK, such as a backend validator against
the 1.0 schema or a non-SDK renderer. Otherwise validate in memory and leave
stored data alone, so a rollback stays possible. A validating backend either
passes each row through `migrateTemplate(json).content` before it validates,
or enables the validator only after a stored-data migration from a backup has
finished. A backend in another language exports each row to a file, runs the
CLI on it and writes the result back: the CLI takes files, not a database.

When stored data does need rewriting, migrate without `--write` first and
validate what it prints:
```
npx -y @templatical/template-tools@1.0.3 migrate <file> --json
```
Validate `data.content` saved to a scratch file. Write only after it passes
and the user has authorized the write, and only once no 0.x stack (editor,
renderer, CLI, backend) reads these files: `--write` is the one step here that
can't be undone without the backup.
```
npx -y @templatical/template-tools@1.0.3 migrate <file> --write
```
Exit `1` means the file can't be migrated, and change nothing. With `--json`
the output is `{ "ok": false, "version": 1, "error": { "code": "invalid_input",
"message": "…" } }` with no `data`: read `error.message` to say why.
`schemaVersion N … reads up to M` means a newer SDK wrote it;
`Invalid schemaVersion` means the field isn't a non-negative integer; a missing
`blocks` array means it isn't template content, and a saved-block row that
fails this way is a bare `Block[]` that needs the wrapping below.

Saved blocks stored by a `savedBlocks` provider are migrated in memory when
the library loads, like templates. When their rows need rewriting too, wrap
each entry as `{ "schemaVersion": <stored>, "blocks": <content> }` (the CLI
refuses a bare `Block[]`), migrate it the same way and store `data.content.blocks`
with `data.to`; the steps are under "Migrating stored entries yourself" in the
docs' `backend/saved-blocks` page.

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
   npx -y @templatical/template-tools@1.0.3 validate <file> --json
   ```
   Use templates the app actually stores: an export from their database, the
   fixture, seed and preset files, or `editor.getContent()` saved to a file.
   Exit `0` with `data.migratedFrom` set means the template is valid after an
   in-memory migration; when the host validates stored JSON itself, also
   validate the bytes it stores, which must come from `migrateTemplate` or
   `migrate --write` (step 6).
   Validate every one of them, not a sample. Act on the exit code as
   [cli.md](cli.md) defines it. Before calling a failure a regression, run the
   same files through the installed version's CLI and compare each error
   finding by file, `ruleId` and `path` or `blockId`, and by its message when
   one rule reports several failures at one place. Only an error that matches
   one the installed version reports was already there and is a finding about
   the content, not the upgrade; a shared `ruleId` alone is no match. The two
   formats differ for structural failures: a 0.x CLI reports them as
   `errors: string[]`, where 1.0 has `issues` with `ruleId` and `path`. Compare
   those by the location each string names, normalised to the same JSON
   Pointer form as `path`, and by message, and by `ruleId` only where both
   sides have one.
3. **A round trip in the running app.** Open a stored template that has a
   table, save it, reload it, then save one of its blocks as a saved block and
   insert it. Each table cell shows its text escaped once: `Fish & Chips`, not
   `Fish &amp; Chips`. When the app localizes, run `strings export` on a
   template with a table:
   ```
   npx -y @templatical/template-tools@1.0.3 strings export <file> --locale <tag> --json
   ```
   Run it at the target, like `migrate` and `validate` (step 2).
   Each table cell's entry has `format: "html"`, and its `source` shows merge
   tags as `<x id="n"/>` placeholders, never as raw spans. Table-cell placeholders can
   differ between template-tools versions: export and import a strings file
   with the same version, and re-export after upgrading instead of importing
   a file an older version exported.
4. **Their dev server**, with its console and network read for errors, as in
   [scaffold.md](scaffold.md).

## 8. Report

For each entry in range: applied, not applicable, or needs the user. Name what
you could not verify, such as a template you had no copy of or a service
that reads stored templates outside this codebase. Don't touch git:
the changes are the user's to review and commit.
