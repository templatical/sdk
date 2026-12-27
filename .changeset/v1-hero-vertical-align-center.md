---
"@templatical/types": major
"@templatical/core": major
"@templatical/ai-kit": major
"@templatical/renderer": major
"@templatical/editor": major
"@templatical/import-mjml": major
"@templatical/import-easy-email-pro": major
"@templatical/template-tools": major
---

Breaking changes:

- `HeroVerticalAlign` `"middle"` → `"center"`, matching `BackgroundPositionY`: the type is `"top" | "center" | "bottom"`; write `section.hero.verticalAlign: "center"`. `HERO_VERTICAL_ALIGNS` is removed with no public replacement (keep your own list), and `resolveHero` moved to `@templatical/types/internal`, which isn't covered by semver. An unknown stored value renders as `"center"`.
- During a rolling deploy, a 1.0 backend refuses an older batch's patch that names a section's `hero`, and every language path through a wrapper's `children`, with `schema_version_unsupported`. Rebuild a refused patch from current content and resend it with `schemaVersion: CURRENT_SCHEMA_VERSION`. Other section patches from a 0.x editor pass the version check and are then validated as usual.
- Stored templates and saved blocks migrate automatically: schema step 1 rewrites `"middle"` to `"center"`, language layers included, in every SDK entry point that loads content. Only code that reads or writes `verticalAlign` itself changes.

The renderer still writes `vertical-align="middle"` on `mj-hero`, so the email is unchanged. The MJML and Easy Email Pro importers read `vertical-align="middle"` as `"center"`.
