---
"@templatical/types": major
"@templatical/core": major
"@templatical/editor": major
"@templatical/ai-kit": major
"@templatical/quality": major
"@templatical/template-tools": major
"@templatical/import-beefree": major
"@templatical/import-unlayer": major
"@templatical/import-html": major
"@templatical/import-mjml": major
"@templatical/import-topol": major
"@templatical/import-stripo": major
"@templatical/import-chamaileon": major
"@templatical/import-easy-email-pro": major
---

Breaking changes:

- Colour writers store opaque values as lowercase `#rrggbb` and partial alpha as `rgba(r, g, b, a)`. Compare or persist the canonical form instead of the source spelling.
- Core editor updates omit an unset optional colour field and store an unset required colour as `""`; treat both as unset and use `"transparent"` to override inheritance.
- Importers store recognized colours in canonical form: for example, `red` becomes `#ff0000`, `chartreuse` becomes `#7fff00`, and uppercase hex becomes lowercase. The MJML importer now retains partial alpha as `rgba()`. Update comparisons against imported colour strings.
- Easy Email Pro preserves an explicit alpha-zero button fill or divider colour as `"transparent"` instead of using a factory colour. Treat it as transparent in imported templates.
- Importers treat an alpha that rounds to zero at three decimals as transparent. Button fills store `"transparent"`. An undrawn divider (alpha that rounds to 0, a `none` or `hidden` style, or zero width) now imports as a `SpacerBlock` whose height is its vertical padding plus any transparent border width, reported `converted`; at 0px it produces no block and is `skipped`, except in Stripo, whose `es-spacer` keeps its 24px default when no height, padding or border width can be read. Callers match on `SpacerBlock`, not `DividerBlock`.
- Quality checks `rgb()` and named colours for contrast and adds `structure.color-invalid`, `structure.color-non-canonical`, and `structure.color-alpha`. Review lint severities and apply the canonical spelling fix where appropriate.
- `@templatical/template-tools`' `runQualityLint` and the CLI's `validate` report the same three rules. A stored colour that isn't canonical now adds a `structure.color-non-canonical` issue to `validate` output; `structure.color-non-canonical` is info and `structure.color-invalid` a warning, so neither changes the exit code. There is no replacement for the old output: treat the new issues like any other lint result, or store canonical colours. A library caller can apply the fix each `color-non-canonical` issue carries; the CLI applies nothing, so edit the stored colour to the canonical spelling that `validate --json` reports in the issue's `fix.description`.
- `LintPatchContext` gains a required `getBlock`; callers that apply fixes themselves supply it by returning the block with that id from their current content, as the linted language shows it: `resolveLocale(content, contentLocale)` when `lintTemplate` ran with a `contentLocale`. Returning the default-language block makes a fix write default-language text over a translation. The writers must write the same language: for a non-default language, apply fixes through core's `useEditor` after `setActiveLocale(contentLocale)`.
