---
"@templatical/import-topol": minor
"@templatical/import-chamaileon": minor
"@templatical/import-easy-email-pro": minor
"@templatical/media-library": minor
---

Each importer exports its root input type: `TopolDesign` from `@templatical/import-topol`, `ChamaileonDocument` from `@templatical/import-chamaileon`, and `EasyEmailProDocument` and `EasyEmailProPage` from `@templatical/import-easy-email-pro`, so you can type the JSON you pass to `convert…Template`. `@templatical/media-library` exports `MediaLibraryModalProps` (the props of `MediaLibraryModal`), `MediaLimits` (the `useMediaCategories` override), `MediaTranslations` (the `useI18n` override), and `UseI18nReturn` and `UseMediaPickerReturn`. All were already part of public signatures but couldn't be imported by name.
