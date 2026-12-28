---
title: Template versions
description: Every template carries a schemaVersion. Templatical migrates older stored JSON on the way in, so templates saved before 1.0 keep loading unchanged.
---

# Template versions

Every template carries `schemaVersion`, the version of the stored JSON shape. Each SDK entry point that accepts stored content migrates older content to `CURRENT_SCHEMA_VERSION` in memory, so templates saved before 1.0 open, render and lint with no change on your side. They are stored at the current version the next time they are saved.

## The field

| Name | Type | Value |
|---|---|---|
| `TemplateContent.schemaVersion` | `number` (required) | What the SDK writes: `CURRENT_SCHEMA_VERSION` (`1` in 1.0) |
| `SavedBlock.schemaVersion` | `number` (required) | The version a saved block's `content` was written in |

Stored JSON without `schemaVersion` is read as version `0`: every template and saved block written before 1.0. The version changes only when a release changes what a stored field means. A new optional field never changes it.

## Version history {#version-history}

| Version | Stored change | Migration |
|---|---|---|
| `0` | Every template and saved block written before 1.0, which carries no `schemaVersion` | — |
| `1` | A table cell's `content` is inline HTML instead of plain text | Escapes `&`, `<` and `>` in each cell, in the base rows, in translated cell text, in tables a language's replacement `children` holds and in a language's overrides of their rows and cells, so the cell renders the text it showed. A merge-tag or logic-tag span stays a tag when its `data-merge-tag` or `data-logic-merge-tag` attribute has a value and a `</span>` closes it; an unclosed one is escaped like other text. A translation that matched its cell keeps matching it. |
| `1` | A section hero's `verticalAlign` `"middle"` is `"center"` | Rewrites `"middle"` in `hero`, in a language's `hero` and `hero.verticalAlign` overrides, and in sections a language's replacement `children` holds. Other values stay as written. |
| `1` | A countdown's `backgroundColor` is `digitBackgroundColor` | Renames the field in place, and a language's `backgroundColor` override of a countdown. A stored `digitBackgroundColor` wins over the old name. |

## Where migration runs

| Entry point | Package |
|---|---|
| `init({ content, layout })`, `setContent()`, `create({ content })`, `templates.load`, version-history restore | `@templatical/editor` |
| `useEditor({ content })`, `load()`, `create({ content })` | `@templatical/core` |
| Collaboration session start and re-sync | `@templatical/core` |
| `useSavedBlocks` when the list loads | `@templatical/core` |
| `renderToMjml(content, { layout })` | `@templatical/renderer` |
| `lintTemplate` and each per-category linter | `@templatical/quality` |
| `validate`, `render`, `edit`, `strings` | `@templatical/template-tools` |
| `createEditingSession({ content })` | `@templatical/ai-kit` |

`applyOperations` and `applyOperationsInPlace` prepare an older document (missing `schemaVersion` means 0) before applying a batch. Every successful result has `CURRENT_SCHEMA_VERSION`. An explicit `setContent.content.schemaVersion` determines the snapshot's migration starting point, even when the batch itself is current. Without a content version, the batch version determines payload migration. The resulting document keeps its current stamp. The editor also migrates an explicit older snapshot before parsing its HTML.

## Upgrading stored templates

Nothing is required. A template that is never saved again stays at its stored version and is migrated on every load, which costs one copy of the content.

Store the current version yourself when your backend validates stored JSON against the [schema](/api/template-tools#schema-out-file-o-file), which requires `schemaVersion`:

<<< @/snippets/migrate-template.ts

From the command line, one file at a time:

```bash
npx -y @templatical/template-tools migrate emails/welcome.json --write
```

## Collaboration

When a collaboration session opens a template stored at an older version, the editor sends the migrated document back as one `setContent` batch with no undo step, so the backend stores the current shape. A backend that applies batches with `applyOperations` from `@templatical/types` needs no migration code of its own. The batch is a snapshot like any other: if another batch lands first, the backend refuses it, and the re-sync that follows sends it again when the stored shape is still old.

## Content from a newer SDK

Content whose `schemaVersion` is higher than `CURRENT_SCHEMA_VERSION` was written by a newer release. Every SDK function in the table above refuses it with a `TemplateSchemaVersionError` (an `SdkError`); the CLI reports it as an invalid template and exits `1`:

| `code` | When |
|---|---|
| `schema_version_unsupported` | `schemaVersion` is newer than this SDK reads |
| `invalid_schema_version` | `schemaVersion` is not a non-negative integer |
| `invalid_template` | the value has no `blocks` array |

The error carries the `schemaVersion` it found. A saved block from a newer SDK is left out of the library and reported through `onError`; the rest of the library loads.

## Check it

```bash
npx -y @templatical/template-tools validate emails/welcome.json
```

A file stored at an older version is migrated in memory and then validated, and stderr names `templatical migrate`; `--json` adds `migratedFrom`, valid or not. A file without a `blocks` array, or one a migration step can't read, is checked as written, with no `migratedFrom` and no stderr note. A newer or malformed `schemaVersion` exits `1` with a structural error.
