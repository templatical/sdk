---
title: Versioning policy
description: From 1.0, Templatical follows semantic versioning. Only a major release breaks the public API, a minor adds to it, a patch fixes it, and every package shares one version number.
---

# Versioning policy

From 1.0, Templatical follows [semantic versioning](https://semver.org/): only a major release removes or changes something in the public API listed below, a minor release adds to it, and a patch release fixes bugs. Every `@templatical/*` package is released at the same version number.

## Public API

Everything in this list is covered by semver. Every exported item is public; no part of it is experimental.

| Surface | What is covered |
|---|---|
| Package entries and their types | Every entry listed below (each key in a package's `package.json` `exports` except `./internal`) and every name and type it exports |
| `init()` config and the editor instance | Every `init()` option, its type and default, and every method, property and event of the instance `init()` resolves to ([Editor API](/api/editor), [Events](/api/events)) |
| Stored template JSON | `TemplateContent`, `SavedBlock` and every block type, as described by `@templatical/template-tools/schema.json` and versioned by `schemaVersion` ([Template versions](/api/template-versions)) |
| Operations wire | `OperationBatch`, `RevisionedBatch`, their `schemaVersion` and `origin` (`BatchOrigin`), every operation and its error codes ([Operations](/api/operations)) |
| CLI | `templatical` commands and flags, the `--json` envelope `{ ok, version: 1, data?, error?: { code, message } }`, the shape of each command's `data`, the error codes `usage`, `missing_dependency`, `invalid_input` and `internal`, and exit codes `0`–`3` ([Template Tools](/api/template-tools#exit-codes)) |
| Theme tokens | Every `--tpl-user-*` CSS custom property the editor and the media library read ([Theming](/guide/theming)) |
| Quality rule ids | Every id in `RuleId` (for example `a11y.img-missing-alt`) and its default severity ([Quality](/quality/)) |
| AI wire | The `Templatical-AI-Wire: 1` and `Templatical-Session` headers, every route, request body, response body and SSE event between `@templatical/ai-kit/client` and your backend ([AI wire](/api/ai-kit#the-wire)) |
| Error codes | Every `SdkErrorCode` value an `SdkError` carries |

The package entries are:

| Package | Entries |
|---|---|
| `@templatical/editor` | `.`, `./style.css` |
| `@templatical/core` | `.` |
| `@templatical/types` | `.` |
| `@templatical/renderer` | `.` |
| `@templatical/quality` | `.` |
| `@templatical/media-library` | `.`, `./style.css` |
| `@templatical/template-tools` | `.`, `./live`, `./schema.json`, `./custom-block-schema.json`, and the `templatical` binary |
| `@templatical/ai-kit` | `.`, `./client`, `./server`, `./testing`, `./adapters/anthropic`, `./adapters/openai`, `./adapters/vercel`, `./prompts/*`, `./schema/*`, `./eval/*` |
| `@templatical/import-beefree`, `@templatical/import-chamaileon`, `@templatical/import-easy-email-pro`, `@templatical/import-html`, `@templatical/import-mjml`, `@templatical/import-stripo`, `@templatical/import-topol`, `@templatical/import-unlayer` | `.` |

For `@templatical/ai-kit`'s `./prompts/*`, `./schema/*` and `./eval/*`, the file paths are public. The prompt wording and the evaluation cases inside them can change in any release, because they tune model output and contain no types.

## Not public API

These can change in any release, including a patch. Don't depend on them.

| Surface | Use instead |
|---|---|
| `@templatical/types/internal` and `@templatical/quality/internal` | The package's main entry. These entries serve Templatical's own packages. |
| `tpl-*` CSS classes and any CSS other than the `--tpl-user-*` tokens | `--tpl-user-*` tokens and `themeOverrides` |
| The editor's DOM structure | The instance's methods and events |
| `data-testid` attributes | The instance's methods and events |
| The exact bytes of MJML and HTML the renderer emits | The rendered result. What the email shows and how it behaves in mail clients is public; whitespace, attribute order and class names in the markup are not. |

## Major, minor and patch releases

| Release | What it may contain |
|---|---|
| Major (`2.0.0`) | Removing or renaming anything public. Making a field or parameter required. Narrowing a type you pass in. A changed default or documented behaviour. A CLI exit code changed, or a `--json` field removed or renamed. A theme token or quality rule id removed or renamed. A rule's default severity raised to `error`, or a lint category turned on by default. |
| Minor (`1.1.0`) | New exports, options, methods, events, commands, flags, tokens and block types. New optional fields and parameters. A union you pass in that accepts more members. New quality rules at `warning` or `info`. A deprecation. A migration step for stored data. |
| Patch (`1.0.1`) | Bug fixes and documentation. A fix that changes output to what the documentation already describes is a patch. |

A union the SDK hands back to you, such as `SdkErrorCode`, `BlockType`, `RuleId` or `BatchOrigin`, can gain members in a minor. Code that switches on one handles an unknown value with a `default` branch.

## Lint rule policy

A minor release adds quality rules at `warning` or `info` severity only. `templatical validate` exits `1` only on an `error` issue, so a minor never fails a CI step that passed before.

A rule's default severity rises to `error`, and a new lint category is turned on by default, only in a major. A minor's changelog announces it first ("becomes `error` in the next major"). Set the rule's severity yourself in `LintOptions.rules` to adopt it early or to keep the old severity.

## Deprecation

A minor release deprecates an item with a `@deprecated` tag that names its replacement. The item keeps working until it is removed, no sooner than the next major. The changelog lists every deprecation and every removal with its replacement.

## Stored data

A release that changes what a stored field means ships a migration step, and `CURRENT_SCHEMA_VERSION` goes up by one. Every entry point that loads stored content (the editor, the renderer, the operations engine) migrates older content when it loads it, so templates saved by an earlier release keep loading. Structural validation (`validateTemplate`, `templatical validate`) checks the stored document as written. Once a file passes structural validation, `templatical validate` notes that it's stored at an older `schemaVersion`, and `templatical migrate <file> --write` writes it at the current version. A new optional field doesn't change the version.

Content from a newer SDK, whose `schemaVersion` is above this SDK's `CURRENT_SCHEMA_VERSION`, is refused with `schema_version_unsupported`, never guessed at. A release whose `CURRENT_SCHEMA_VERSION` is lower can't read templates saved after that step, so when an upgrade raises the version, upgrade every place that reads stored templates (your backend, the CLI, server-side rendering) together with the editor. See [Template versions](/api/template-versions).

## One shared version

Every `@templatical/*` package releases at the same version number, even when only one of them changed. Install all of them at the same version. A major release moves every package to the next major.

## Check it

- Every release's breaking changes are listed in the [changelog](/changelog) under `Breaking changes:`, each with its replacement.
- `npm ls --all | grep @templatical/` lists one version for every Templatical package you install.
