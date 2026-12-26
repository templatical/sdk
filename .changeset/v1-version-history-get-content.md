---
"@templatical/types": major
"@templatical/core": major
"@templatical/editor": major
---

Breaking changes:

- `VersionHistoryProvider.get(templateId, versionId)` → `VersionHistoryProvider.getContent(templateId, versionId)`. The signature is unchanged and still resolves to `TemplateContent`: rename the method on the provider you pass as `init({ versionHistory })` or to `useVersionHistory`.

The method returns a version's content, not a `TemplateVersion`, and the name now says so.
