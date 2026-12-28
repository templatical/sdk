---
"@templatical/types": major
"@templatical/media-library": major
"@templatical/editor": major
---

Breaking changes:

- `MediaProvider.importFromUrl(url, folderId?, templateId?)` → `importFromUrl(input)`, where `input` is the new `MediaImportInput` (`{ url: string; folderId?: string | null; templateId?: string }`), exported from `@templatical/types` and `@templatical/editor`. It matches `create`, which already takes `MediaCreateInput`; `false` still hides import. The library leaves `folderId` and `templateId` out when there is no open folder or loaded template, as it does for `create`.
- `MediaFoldersProvider.move(ids, folderId)` → `MediaFoldersProvider.moveAssets(ids, folderId)`. It stays on the folders provider, so `folders: false` still drops it.
