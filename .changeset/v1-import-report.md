---
"@templatical/types": major
"@templatical/import-beefree": major
"@templatical/import-chamaileon": major
"@templatical/import-easy-email-pro": major
"@templatical/import-html": major
"@templatical/import-mjml": major
"@templatical/import-stripo": major
"@templatical/import-topol": major
"@templatical/import-unlayer": major
---

Breaking changes:

- `ConversionStatus`, `ImportReportEntry`, `ImportReport` and `ImportResult` now live in `@templatical/types`. Every `@templatical/import-*` package re-exports them, so `import type { ImportResult } from "@templatical/import-unlayer"` (and the same import from the other seven packages) still resolves, to that one definition.
- `ImportReportEntry.beeFreeModuleType` → `sourceType`.
- `ImportReportEntry.unlayerContentType` → `sourceType`.
- `ImportReportEntry.sourceTag` → `sourceType`.
- `ImportReportEntry.templaticalBlockType` → `blockType`.
- `ImportResult.customFonts` is now required (an empty array when the source names none).
- `convertBeeFreeTemplate` and `convertUnlayerTemplate` accept a JSON string. Text that is not JSON throws `SdkError` with code `invalid_source`.
