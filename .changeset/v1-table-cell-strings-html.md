---
"@templatical/types": major
"@templatical/quality": major
"@templatical/template-tools": major
"@templatical/editor": major
---

Breaking changes:

- `TRANSLATABLE_HTML_FIELDS` gains `table: ["rows.*.cells.*.content"]`, so `localeStrings`, `applyLocaleStrings`, Translate and `templatical strings` treat a table cell's `content` as `format: "html"`, as they do a paragraph's. Since 1.0 a cell holds inline HTML: an export now keeps its markup and masks a merge-tag chip as one `<x id="n"/>` placeholder, and `strings import` checks a cell translation with the rich-text safety rules instead of the text rules. A `TranslationProvider` receives table cells as `html` fields: send them with HTML handling (`tag_handling=html` for DeepL).
- The patterns carry element ids (`*`), so matching a concrete path with `TRANSLATABLE_HTML_FIELDS[type].includes(path)` misses every table cell. Match segment by segment, `*` standing for one segment, as `TRANSLATABLE_FIELDS` is matched.
