---
"@templatical/types": major
"@templatical/core": major
"@templatical/quality": major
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
- Importers treat an alpha that rounds to zero at three decimals as transparent. Button fills store `"transparent"`; dividers do not draw. Account for this when comparing imported blocks or reports.
- Quality checks `rgb()` and named colours for contrast and adds `structure.color-invalid`, `structure.color-non-canonical`, and `structure.color-alpha`. Review lint severities and apply the canonical spelling fix where appropriate.
